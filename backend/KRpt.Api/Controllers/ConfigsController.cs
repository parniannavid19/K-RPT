using System.Security.Claims;
using KRpt.Api.Hubs;
using KRpt.Core.DTOs;
using KRpt.Core.Entities;
using KRpt.Core.Enums;
using KRpt.Infrastructure.Data;
using KRpt.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ConfigsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IConfigLockService _lockService;
    private readonly IHubContext<ReportLockHub> _hubContext;
    private readonly IAuditService _auditService;

    public ConfigsController(
        AppDbContext context,
        IConfigLockService lockService,
        IHubContext<ReportLockHub> hubContext,
        IAuditService auditService)
    {
        _context = context;
        _lockService = lockService;
        _hubContext = hubContext;
        _auditService = auditService;
    }

    private static string NormalizePersian(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        return input.Replace('ي', 'ی').Replace('ك', 'ک').Trim();
    }

    private static string? NormalizePersianNullable(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return null;
        return input.Replace('ي', 'ی').Replace('ك', 'ک').Trim();
    }

    private static readonly string[] AllowedImagePrefixes =
    {
        "data:image/png;base64,",
        "data:image/jpeg;base64,",
        "data:image/jpg;base64,",
        "data:image/webp;base64,",
        "data:image/gif;base64,"
    };

    private static bool IsSafeRasterImageDataUrl(string? data)
    {
        if (string.IsNullOrWhiteSpace(data)) return false;
        // Max ~7MB base64 (~5MB raw image)
        if (data.Length > 7_000_000) return false;
        return AllowedImagePrefixes.Any(prefix => data.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));
    }

    private int GetCurrentUserId()
    {
        var idClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : 1;
    }

    private async Task<string> GenerateUniqueCodeAsync()
    {
        var existingCodes = await _context.Configs
            .AsNoTracking()
            .Select(c => c.Code)
            .ToListAsync();
        var set = new HashSet<string>(existingCodes, StringComparer.OrdinalIgnoreCase);

        int maxNum = 0;
        foreach (var c in existingCodes)
        {
            if (int.TryParse(c, out var num) && num > maxNum)
                maxNum = num;
        }

        int candidate = maxNum + 1;
        while (set.Contains(candidate.ToString()))
            candidate++;

        return candidate.ToString();
    }

    [HttpGet]
    public async Task<ActionResult<List<ConfigSummaryDto>>> SearchConfigs(
        [FromQuery] string? q,
        [FromQuery] string? code,
        [FromQuery] string? variableType,
        [FromQuery] bool? isActive,
        [FromQuery] int? status,
        [FromQuery] int? nodeId,
        [FromQuery] string? effectLocation,
        [FromQuery] bool? lockedOnly)
    {
        var query = _context.Configs
            .AsNoTracking()
            .Include(c => c.LockedByUser)
            .Include(c => c.ConfigModules)
                .ThenInclude(cm => cm.Node)
            .Include(c => c.Images)
            .Include(c => c.SourceRelations)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = NormalizePersian(q);
            query = query.Where(c =>
                c.NameFa.Contains(term) ||
                (c.NameEn != null && c.NameEn.Contains(term)) ||
                c.Code.Contains(term) ||
                (c.DescriptionFa != null && c.DescriptionFa.Contains(term)) ||
                (c.DescriptionEn != null && c.DescriptionEn.Contains(term)) ||
                (c.EffectLocation != null && c.EffectLocation.Contains(term)) ||
                (c.DefaultValue != null && c.DefaultValue.Contains(term)));
        }

        if (!string.IsNullOrWhiteSpace(code))
        {
            var cTerm = code.Trim();
            query = query.Where(c => c.Code.Contains(cTerm));
        }

        if (!string.IsNullOrWhiteSpace(variableType) && variableType != "all")
        {
            query = query.Where(c => c.VariableType == variableType);
        }

        if (isActive.HasValue)
        {
            query = query.Where(c => c.IsActive == isActive.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(c => (int)c.Status == status.Value);
        }

        if (nodeId.HasValue)
        {
            if (nodeId.Value == -1)
            {
                query = query.Where(c => !c.ConfigModules.Any());
            }
            else
            {
                // Include descendants of selected nodeId
                var allNodes = await _context.ConfigTreeNodes.AsNoTracking().ToListAsync();
                var targetIds = new HashSet<int> { nodeId.Value };
                var queue = new Queue<int>();
                queue.Enqueue(nodeId.Value);
                while (queue.Count > 0)
                {
                    var cur = queue.Dequeue();
                    foreach (var child in allNodes.Where(n => n.ParentNodeId == cur))
                    {
                        if (targetIds.Add(child.NodeId))
                            queue.Enqueue(child.NodeId);
                    }
                }
                query = query.Where(c => c.ConfigModules.Any(cm => targetIds.Contains(cm.NodeId)));
            }
        }

        if (!string.IsNullOrWhiteSpace(effectLocation))
        {
            var eff = NormalizePersian(effectLocation);
            query = query.Where(c => c.EffectLocation != null && c.EffectLocation.Contains(eff));
        }

        if (lockedOnly == true)
        {
            query = query.Where(c => c.LockedByUserId != null);
        }

        var items = await query
            .OrderByDescending(c => c.UpdatedAt)
            .ToListAsync();

        var dtos = items.Select(c => new ConfigSummaryDto
        {
            ConfigId = c.ConfigId,
            Code = c.Code,
            IsActive = c.IsActive,
            NameFa = c.NameFa,
            NameEn = c.NameEn,
            VariableType = c.VariableType,
            DefaultValue = c.DefaultValue,
            EffectLocation = c.EffectLocation,
            Status = c.Status,
            IsLocked = c.LockedByUserId != null,
            LockedByUserId = c.LockedByUserId,
            LockedByUserName = c.LockedByUser?.FullName,
            ModuleIds = c.ConfigModules.Select(cm => cm.NodeId).ToList(),
            ModuleNames = c.ConfigModules.Where(cm => cm.Node != null).Select(cm => cm.Node!.Title).ToList(),
            ImagesCount = c.Images.Count,
            RelatedCount = c.SourceRelations.Count,
            CreatedAt = c.CreatedAt,
            UpdatedAt = c.UpdatedAt
        }).ToList();

        return Ok(dtos);
    }

    [HttpGet("next-code")]
    public async Task<ActionResult<object>> GetNextCode()
    {
        var nextCode = await GenerateUniqueCodeAsync();
        return Ok(new { nextCode });
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ConfigDetailDto>> GetById(int id)
    {
        var config = await _context.Configs
            .Include(c => c.LockedByUser)
            .Include(c => c.VerifiedByUser)
            .Include(c => c.ConfigModules)
                .ThenInclude(cm => cm.Node)
            .Include(c => c.SourceRelations)
                .ThenInclude(sr => sr.RelatedConfig)
            .Include(c => c.Images)
            .FirstOrDefaultAsync(c => c.ConfigId == id);

        if (config == null)
            return NotFound(new { message = "کانفیگ مورد نظر یافت نشد." });

        config.ViewsCount += 1;
        await _context.SaveChangesAsync();

        return Ok(MapToDetail(config));
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateConfigItemDto dto)
    {
        var nameFa = NormalizePersian(dto.NameFa);
        if (string.IsNullOrWhiteSpace(nameFa))
            return BadRequest(new { message = "نام فارسی کانفیگ الزامی است." });

        var code = string.IsNullOrWhiteSpace(dto.Code)
            ? await GenerateUniqueCodeAsync()
            : dto.Code.Trim().ToUpperInvariant();

        if (await _context.Configs.AnyAsync(c => c.Code == code))
            return Conflict(new { message = $"شناسه کانفیگ «{code}» قبلاً در سیستم ثبت شده است." });

        var config = new ConfigItem
        {
            Code = code,
            IsActive = dto.IsActive,
            NameFa = nameFa,
            NameEn = string.IsNullOrWhiteSpace(dto.NameEn) ? null : dto.NameEn.Trim(),
            DescriptionFa = NormalizePersianNullable(dto.DescriptionFa),
            DescriptionEn = string.IsNullOrWhiteSpace(dto.DescriptionEn) ? null : dto.DescriptionEn.Trim(),
            VariableType = string.IsNullOrWhiteSpace(dto.VariableType) ? "string" : dto.VariableType.Trim(),
            DefaultValue = dto.DefaultValue?.Trim(),
            EffectLocation = NormalizePersianNullable(dto.EffectLocation),
            Status = ReportStatus.Pending,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        if (dto.ModuleIds != null && dto.ModuleIds.Count > 0)
        {
            var validNodeIds = await _context.ConfigTreeNodes
                .Where(n => dto.ModuleIds.Contains(n.NodeId))
                .Select(n => n.NodeId)
                .ToListAsync();

            foreach (var nId in validNodeIds.Distinct())
                config.ConfigModules.Add(new ConfigModule { NodeId = nId });
        }

        if (dto.Images != null && dto.Images.Count > 0)
        {
            int order = 1;
            foreach (var img in dto.Images.Take(3))
            {
                if (string.IsNullOrWhiteSpace(img)) continue;
                if (!IsSafeRasterImageDataUrl(img))
                    return BadRequest(new { message = "فرمت تصویر مجاز نیست. فقط تصاویر PNG، JPG، WEBP و GIF (حداکثر ۵ مگابایت) پذیرفته می‌شوند." });
                config.Images.Add(new ConfigImage { ImageData = img, SortOrder = order++ });
            }
        }

        _context.Configs.Add(config);
        await _context.SaveChangesAsync();

        if (dto.RelatedConfigIds != null && dto.RelatedConfigIds.Count > 0)
        {
            var validRelIds = await _context.Configs
                .Where(c => dto.RelatedConfigIds.Contains(c.ConfigId) && c.ConfigId != config.ConfigId)
                .Select(c => c.ConfigId)
                .ToListAsync();

            foreach (var rId in validRelIds.Distinct())
            {
                _context.ConfigRelations.Add(new ConfigRelation
                {
                    ConfigId = config.ConfigId,
                    RelatedConfigId = rId
                });
            }
            await _context.SaveChangesAsync();
        }

        await _auditService.LogAsync("Config", config.ConfigId, "Create", GetCurrentUserId(), $"ایجاد کانفیگ جدید «{config.NameFa}» (#{config.Code})");
        return Ok(new { success = true, configId = config.ConfigId, code = config.Code, message = "کانفیگ جدید با موفقیت ایجاد شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateConfigItemDto dto)
    {
        var config = await _context.Configs
            .Include(c => c.LockedByUser)
            .Include(c => c.ConfigModules)
            .Include(c => c.SourceRelations)
            .Include(c => c.Images)
            .FirstOrDefaultAsync(c => c.ConfigId == id);

        if (config == null)
            return NotFound(new { message = "کانفیگ مورد نظر یافت نشد." });

        int currentUserId = GetCurrentUserId();
        var lastActiveTime = config.LockHeartbeatAt ?? config.LockedAt;
        var isExpired = config.LockedByUserId.HasValue &&
                        (!lastActiveTime.HasValue || lastActiveTime.Value.AddMinutes(30) < DateTime.UtcNow);

        if (config.LockedByUserId.HasValue && !isExpired && config.LockedByUserId != currentUserId)
        {
            var lockedByName = config.LockedByUser?.FullName ?? "کاربر دیگر";
            return Conflict(new { message = $"این کانفیگ هم‌اکنون توسط «{lockedByName}» در حال ویرایش است." });
        }

        var nameFa = NormalizePersian(dto.NameFa);
        if (string.IsNullOrWhiteSpace(nameFa))
            return BadRequest(new { message = "نام فارسی کانفیگ الزامی است." });

        var code = string.IsNullOrWhiteSpace(dto.Code) ? config.Code : dto.Code.Trim().ToUpperInvariant();
        if (!string.Equals(code, config.Code, StringComparison.OrdinalIgnoreCase))
        {
            if (await _context.Configs.AnyAsync(c => c.Code == code && c.ConfigId != id))
                return Conflict(new { message = $"شناسه کانفیگ «{code}» قبلاً در سیستم ثبت شده است." });
        }

        config.Code = code;
        config.IsActive = dto.IsActive;
        config.NameFa = nameFa;
        config.NameEn = string.IsNullOrWhiteSpace(dto.NameEn) ? null : dto.NameEn.Trim();
        config.DescriptionFa = NormalizePersianNullable(dto.DescriptionFa);
        config.DescriptionEn = string.IsNullOrWhiteSpace(dto.DescriptionEn) ? null : dto.DescriptionEn.Trim();
        config.VariableType = string.IsNullOrWhiteSpace(dto.VariableType) ? "string" : dto.VariableType.Trim();
        config.DefaultValue = dto.DefaultValue?.Trim();
        config.EffectLocation = NormalizePersianNullable(dto.EffectLocation);
        config.Status = ReportStatus.InProgress;
        config.UpdatedAt = DateTime.UtcNow;

        // Release lock on save
        config.LockedByUserId = null;
        config.LockedAt = null;
        config.LockHeartbeatAt = null;
        config.LockSessionId = null;

        // Update modules
        _context.ConfigModules.RemoveRange(config.ConfigModules);
        if (dto.ModuleIds != null && dto.ModuleIds.Count > 0)
        {
            var validNodeIds = await _context.ConfigTreeNodes
                .Where(n => dto.ModuleIds.Contains(n.NodeId))
                .Select(n => n.NodeId)
                .ToListAsync();

            foreach (var nId in validNodeIds.Distinct())
                config.ConfigModules.Add(new ConfigModule { ConfigId = id, NodeId = nId });
        }

        // Update related configs
        _context.ConfigRelations.RemoveRange(config.SourceRelations);
        if (dto.RelatedConfigIds != null && dto.RelatedConfigIds.Count > 0)
        {
            var validRelIds = await _context.Configs
                .Where(c => dto.RelatedConfigIds.Contains(c.ConfigId) && c.ConfigId != id)
                .Select(c => c.ConfigId)
                .ToListAsync();

            foreach (var rId in validRelIds.Distinct())
                config.SourceRelations.Add(new ConfigRelation { ConfigId = id, RelatedConfigId = rId });
        }

        // Update images (max 3)
        _context.ConfigImages.RemoveRange(config.Images);
        if (dto.Images != null && dto.Images.Count > 0)
        {
            int order = 1;
            foreach (var img in dto.Images.Take(3))
            {
                if (string.IsNullOrWhiteSpace(img)) continue;
                if (!IsSafeRasterImageDataUrl(img))
                    return BadRequest(new { message = "فرمت تصویر مجاز نیست. فقط تصاویر PNG، JPG، WEBP و GIF (حداکثر ۵ مگابایت) پذیرفته می‌شوند." });
                config.Images.Add(new ConfigImage { ConfigId = id, ImageData = img, SortOrder = order++ });
            }
        }

        await _context.SaveChangesAsync();
        await _auditService.LogAsync("Config", id, "Update", currentUserId, $"ویرایش کانفیگ «{config.NameFa}» (#{config.Code}) — پیش‌فرض: {config.DefaultValue ?? "—"}");

        await _hubContext.Clients.All.SendAsync("ConfigLockChanged", new
        {
            configId = id,
            isLocked = false,
            lockedByUserName = (string?)null
        });

        return Ok(new { success = true, message = "تغییرات کانفیگ با موفقیت ذخیره شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var config = await _context.Configs.FindAsync(id);
        if (config == null)
            return NotFound(new { message = "کانفیگ مورد نظر یافت نشد." });

        // Remove bidirectional relations first (Restrict FK)
        var rels = await _context.ConfigRelations
            .Where(r => r.ConfigId == id || r.RelatedConfigId == id)
            .ToListAsync();
        _context.ConfigRelations.RemoveRange(rels);

        var deletedName = config.NameFa;
        var deletedCode = config.Code;
        _context.Configs.Remove(config);
        await _context.SaveChangesAsync();
        await _auditService.LogAsync("Config", id, "Delete", GetCurrentUserId(), $"حذف کانفیگ «{deletedName}» (#{deletedCode})");

        return Ok(new { success = true, message = "کانفیگ با موفقیت حذف شد." });
    }

    [Authorize]
    [HttpPost("{id}/lock")]
    public async Task<IActionResult> AcquireLock(int id)
    {
        try
        {
            int userId = GetCurrentUserId();
            var (success, message, sessionId) = await _lockService.AcquireLockAsync(id, userId);

            if (!success)
                return Conflict(new { message });

            var user = await _context.Users.FindAsync(userId);
            await _hubContext.Clients.All.SendAsync("ConfigLockChanged", new
            {
                configId = id,
                isLocked = true,
                lockedByUserName = user?.FullName,
                sessionId
            });

            return Ok(new { success = true, sessionId, message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"خطا در تخصیص قفل: {ex.Message}" });
        }
    }

    [Authorize]
    [HttpPost("{id}/unlock")]
    public async Task<IActionResult> ReleaseLock(int id, [FromQuery] Guid? sessionId, [FromQuery] bool force = false)
    {
        int userId = GetCurrentUserId();
        bool isAdmin = User.IsInRole("SystemAdmin");

        var success = await _lockService.ReleaseLockAsync(id, userId, sessionId, force && isAdmin);
        if (!success)
            return BadRequest(new { message = "امکان آزادسازی قفل وجود ندارد." });

        await _hubContext.Clients.All.SendAsync("ConfigLockChanged", new
        {
            configId = id,
            isLocked = false,
            lockedByUserName = (string?)null
        });

        return Ok(new { success = true });
    }

    [Authorize]
    [HttpPost("{id}/heartbeat")]
    public async Task<IActionResult> Heartbeat(int id, [FromQuery] Guid sessionId)
    {
        int userId = GetCurrentUserId();
        var success = await _lockService.HeartbeatAsync(id, userId, sessionId);
        if (!success)
            return Conflict(new { message = "نشست قفل منقضی یا نامعتبر است." });

        return Ok(new { success = true });
    }

    [Authorize]
    [HttpPost("{id}/verify")]
    public async Task<IActionResult> Verify(int id)
    {
        int userId = GetCurrentUserId();
        var config = await _context.Configs.FindAsync(id);
        if (config == null)
            return NotFound(new { message = "کانفیگ مورد نظر یافت نشد." });

        config.Status = ReportStatus.Verified;
        config.VerifiedByUserId = userId;
        config.VerifiedAt = DateTime.UtcNow;
        config.UpdatedAt = DateTime.UtcNow;

        config.LockedByUserId = null;
        config.LockedAt = null;
        config.LockHeartbeatAt = null;
        config.LockSessionId = null;

        await _context.SaveChangesAsync();
        await _auditService.LogAsync("Config", id, "Verify", userId, $"تایید نهایی کانفیگ «{config.NameFa}» (#{config.Code})");

        await _hubContext.Clients.All.SendAsync("ConfigVerified", new
        {
            configId = id,
            status = ReportStatus.Verified
        });

        await _hubContext.Clients.All.SendAsync("ConfigLockChanged", new
        {
            configId = id,
            isLocked = false,
            lockedByUserName = (string?)null
        });

        return Ok(new { success = true, message = "کانفیگ با موفقیت تایید شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost("bulk-move")]
    public async Task<IActionResult> BulkMove([FromBody] BulkMoveConfigsDto dto)
    {
        if (dto.ConfigIds == null || dto.ConfigIds.Count == 0)
            return BadRequest(new { message = "هیچ کانفیگی انتخاب نشده است." });

        var nodeExists = await _context.ConfigTreeNodes.AnyAsync(n => n.NodeId == dto.TargetNodeId);
        if (!nodeExists)
            return BadRequest(new { message = "ماژول مقصد معتبر نیست." });

        var configs = await _context.Configs
            .Include(c => c.ConfigModules)
            .Where(c => dto.ConfigIds.Contains(c.ConfigId))
            .ToListAsync();

        foreach (var cfg in configs)
        {
            if (dto.Mode == "replace")
            {
                _context.ConfigModules.RemoveRange(cfg.ConfigModules);
                cfg.ConfigModules.Add(new ConfigModule { ConfigId = cfg.ConfigId, NodeId = dto.TargetNodeId });
            }
            else
            {
                if (!cfg.ConfigModules.Any(cm => cm.NodeId == dto.TargetNodeId))
                    cfg.ConfigModules.Add(new ConfigModule { ConfigId = cfg.ConfigId, NodeId = dto.TargetNodeId });
            }
            cfg.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
        return Ok(new { success = true, count = configs.Count, message = $"{configs.Count} کانفیگ با موفقیت به ماژول مقصد منتقل شد." });
    }

    [Authorize]
    [HttpPost("bulk-verify")]
    public async Task<IActionResult> BulkVerify([FromBody] BulkConfigIdsDto dto)
    {
        if (dto.ConfigIds == null || dto.ConfigIds.Count == 0)
            return BadRequest(new { message = "هیچ کانفیگی انتخاب نشده است." });

        int userId = GetCurrentUserId();
        var configs = await _context.Configs
            .Where(c => dto.ConfigIds.Contains(c.ConfigId))
            .ToListAsync();

        foreach (var cfg in configs)
        {
            cfg.Status = ReportStatus.Verified;
            cfg.VerifiedByUserId = userId;
            cfg.VerifiedAt = DateTime.UtcNow;
            cfg.UpdatedAt = DateTime.UtcNow;
            cfg.LockedByUserId = null;
            cfg.LockedAt = null;
            cfg.LockHeartbeatAt = null;
            cfg.LockSessionId = null;
        }

        await _context.SaveChangesAsync();
        return Ok(new { success = true, count = configs.Count, message = $"{configs.Count} کانفیگ با موفقیت تایید شدند." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost("bulk-delete")]
    public async Task<IActionResult> BulkDelete([FromBody] BulkConfigIdsDto dto)
    {
        if (dto.ConfigIds == null || dto.ConfigIds.Count == 0)
            return BadRequest(new { message = "هیچ کانفیگی انتخاب نشده است." });

        var rels = await _context.ConfigRelations
            .Where(r => dto.ConfigIds.Contains(r.ConfigId) || dto.ConfigIds.Contains(r.RelatedConfigId))
            .ToListAsync();
        _context.ConfigRelations.RemoveRange(rels);

        var configs = await _context.Configs
            .Where(c => dto.ConfigIds.Contains(c.ConfigId))
            .ToListAsync();
        _context.Configs.RemoveRange(configs);

        await _context.SaveChangesAsync();
        return Ok(new { success = true, count = configs.Count, message = $"{configs.Count} کانفیگ با موفقیت حذف شدند." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost("import")]
    public async Task<IActionResult> ImportExcel([FromBody] List<ImportConfigRowDto> rows)
    {
        if (rows == null || rows.Count == 0)
            return BadRequest(new { message = "هیچ ردیفی برای درون‌ریزی ارسال نشده است." });

        var existingCodes = new HashSet<string>(
            await _context.Configs.AsNoTracking().Select(c => c.Code).ToListAsync(),
            StringComparer.OrdinalIgnoreCase);

        int maxNum = 0;
        foreach (var c in existingCodes)
        {
            if (int.TryParse(c, out var num) && num > maxNum)
                maxNum = num;
        }

        var modulesByTitle = await _context.ConfigTreeNodes
            .ToDictionaryAsync(n => n.Title.Trim(), n => n, StringComparer.OrdinalIgnoreCase);

        int importedCount = 0;
        int skippedCount = 0;

        foreach (var row in rows)
        {
            var nameFa = NormalizePersian(row.NameFa);
            if (string.IsNullOrWhiteSpace(nameFa))
            {
                skippedCount++;
                continue;
            }

            string code;
            if (!string.IsNullOrWhiteSpace(row.Code))
            {
                code = row.Code.Trim().ToUpperInvariant();
                if (existingCodes.Contains(code))
                {
                    skippedCount++;
                    continue;
                }
            }
            else
            {
                do { maxNum++; } while (existingCodes.Contains(maxNum.ToString()));
                code = maxNum.ToString();
            }

            existingCodes.Add(code);

            var varType = string.IsNullOrWhiteSpace(row.VariableType) ? "string" : row.VariableType.Trim().ToLowerInvariant();
            if (varType != "string" && varType != "number" && varType != "boolean" && varType != "json" && varType != "list")
                varType = "string";

            var config = new ConfigItem
            {
                Code = code,
                IsActive = row.IsActive ?? true,
                NameFa = nameFa,
                NameEn = string.IsNullOrWhiteSpace(row.NameEn) ? null : row.NameEn.Trim(),
                DescriptionFa = NormalizePersianNullable(row.DescriptionFa),
                DescriptionEn = string.IsNullOrWhiteSpace(row.DescriptionEn) ? null : row.DescriptionEn.Trim(),
                VariableType = varType,
                DefaultValue = row.DefaultValue?.Trim(),
                EffectLocation = NormalizePersianNullable(row.EffectLocation),
                Status = ReportStatus.Pending,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            if (!string.IsNullOrWhiteSpace(row.ModuleName))
            {
                var modNames = row.ModuleName.Split(new[] { ',', '،', ';' }, StringSplitOptions.RemoveEmptyEntries);
                foreach (var rawMod in modNames)
                {
                    var modTitle = NormalizePersian(rawMod);
                    if (string.IsNullOrWhiteSpace(modTitle)) continue;

                    if (!modulesByTitle.TryGetValue(modTitle, out var modNode))
                    {
                        modNode = new ConfigTreeNode
                        {
                            Title = modTitle,
                            SortOrder = modulesByTitle.Count + 1,
                            CreatedAt = DateTime.UtcNow,
                            UpdatedAt = DateTime.UtcNow
                        };
                        _context.ConfigTreeNodes.Add(modNode);
                        await _context.SaveChangesAsync();
                        modulesByTitle[modTitle] = modNode;
                    }

                    if (!config.ConfigModules.Any(cm => cm.NodeId == modNode.NodeId))
                    {
                        config.ConfigModules.Add(new ConfigModule { NodeId = modNode.NodeId });
                    }
                }
            }

            _context.Configs.Add(config);
            importedCount++;
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            success = true,
            importedCount,
            skippedCount,
            message = $"{importedCount} کانفیگ با موفقیت درون‌ریزی شد." + (skippedCount > 0 ? $" ({skippedCount} ردیف تکراری یا ناقص رد شد)" : "")
        });
    }

    private static ConfigDetailDto MapToDetail(ConfigItem c)
    {
        return new ConfigDetailDto
        {
            ConfigId = c.ConfigId,
            Code = c.Code,
            IsActive = c.IsActive,
            NameFa = c.NameFa,
            NameEn = c.NameEn,
            DescriptionFa = c.DescriptionFa,
            DescriptionEn = c.DescriptionEn,
            VariableType = c.VariableType,
            DefaultValue = c.DefaultValue,
            EffectLocation = c.EffectLocation,
            Status = c.Status,
            VerifiedByUserId = c.VerifiedByUserId,
            VerifiedByUserName = c.VerifiedByUser?.FullName,
            VerifiedAt = c.VerifiedAt,
            IsLocked = c.LockedByUserId != null,
            LockedByUserId = c.LockedByUserId,
            LockedByUserName = c.LockedByUser?.FullName,
            LockedAt = c.LockedAt,
            LockSessionId = c.LockSessionId,
            ViewsCount = c.ViewsCount,
            ModuleIds = c.ConfigModules.Select(cm => cm.NodeId).ToList(),
            ModuleNames = c.ConfigModules.Where(cm => cm.Node != null).Select(cm => cm.Node!.Title).ToList(),
            RelatedConfigIds = c.SourceRelations.Select(sr => sr.RelatedConfigId).ToList(),
            RelatedConfigs = c.SourceRelations
                .Where(sr => sr.RelatedConfig != null)
                .Select(sr => new RelatedConfigBriefDto
                {
                    ConfigId = sr.RelatedConfigId,
                    Code = sr.RelatedConfig!.Code,
                    NameFa = sr.RelatedConfig!.NameFa,
                    NameEn = sr.RelatedConfig!.NameEn
                }).ToList(),
            Images = c.Images.OrderBy(i => i.SortOrder).Select(i => i.ImageData).ToList(),
            CreatedAt = c.CreatedAt,
            UpdatedAt = c.UpdatedAt
        };
    }
}
