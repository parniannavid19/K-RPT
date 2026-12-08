using System.Security.Claims;
using KRpt.Core.Entities;
using KRpt.Infrastructure.Data;
using KRpt.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LinksController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IAuditService _auditService;

    public LinksController(AppDbContext context, IAuditService auditService)
    {
        _context = context;
        _auditService = auditService;
    }

    private int GetCurrentUserId()
    {
        var idClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : 1;
    }

    public class LinkNoteDto
    {
        public int TargetId { get; set; }
        public string? Note { get; set; }
    }

    // ۱. دریافت دسترسی‌ها و کانفیگ‌های متصل به یک گزارش
    [HttpGet("report/{reportId}")]
    public async Task<IActionResult> GetReportLinks(int reportId)
    {
        var permissions = await _context.ReportPermissions
            .AsNoTracking()
            .Include(rp => rp.Permission)
                .ThenInclude(p => p!.Node)
            .Where(rp => rp.ReportId == reportId && rp.Permission != null)
            .Select(rp => new
            {
                permissionId = rp.PermissionId,
                persianName = rp.Permission!.PersianName,
                englishName = rp.Permission!.EnglishName,
                resourceNumber = rp.Permission!.ResourceNumber,
                nodeTitle = rp.Permission!.Node != null ? rp.Permission!.Node.Title : null,
                status = rp.Permission!.Status,
                note = rp.Note,
                createdAt = rp.CreatedAt
            })
            .ToListAsync();

        var configs = await _context.ReportConfigs
            .AsNoTracking()
            .Include(rc => rc.Config)
            .Where(rc => rc.ReportId == reportId && rc.Config != null)
            .Select(rc => new
            {
                configId = rc.ConfigId,
                code = rc.Config!.Code,
                nameFa = rc.Config!.NameFa,
                nameEn = rc.Config!.NameEn,
                variableType = rc.Config!.VariableType,
                defaultValue = rc.Config!.DefaultValue,
                isActive = rc.Config!.IsActive,
                status = rc.Config!.Status,
                note = rc.Note,
                createdAt = rc.CreatedAt
            })
            .ToListAsync();

        return Ok(new { permissions, configs });
    }

    // ۲. اتصال دسترسی به گزارش
    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost("report/{reportId}/permissions")]
    public async Task<IActionResult> LinkPermissionToReport(int reportId, [FromBody] LinkNoteDto dto)
    {
        var report = await _context.Reports.FindAsync(reportId);
        var perm = await _context.Permissions.FindAsync(dto.TargetId);
        if (report == null || perm == null)
            return NotFound(new { message = "گزارش یا دسترسی مورد نظر یافت نشد." });

        var exists = await _context.ReportPermissions.AnyAsync(x => x.ReportId == reportId && x.PermissionId == dto.TargetId);
        if (exists)
            return Conflict(new { message = "این دسترسی قبلاً به گزارش متصل شده است." });

        _context.ReportPermissions.Add(new ReportPermission
        {
            ReportId = reportId,
            PermissionId = dto.TargetId,
            Note = dto.Note?.Trim(),
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        int userId = GetCurrentUserId();
        await _auditService.LogAsync("Report", reportId, "LinkPermission", userId, $"اتصال دسترسی «{perm.PersianName}» (#{perm.ResourceNumber})");
        await _auditService.LogAsync("Permission", perm.PermissionId, "LinkReport", userId, $"اتصال به گزارش «{report.Title}» ({report.ReportCode})");

        return Ok(new { success = true, message = "دسترسی با موفقیت به گزارش متصل شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpDelete("report/{reportId}/permissions/{permissionId}")]
    public async Task<IActionResult> UnlinkPermissionFromReport(int reportId, int permissionId)
    {
        var link = await _context.ReportPermissions
            .Include(x => x.Permission)
            .Include(x => x.Report)
            .FirstOrDefaultAsync(x => x.ReportId == reportId && x.PermissionId == permissionId);

        if (link == null)
            return NotFound(new { message = "ارتباط مورد نظر یافت نشد." });

        var permName = link.Permission?.PersianName ?? permissionId.ToString();
        var repTitle = link.Report?.Title ?? reportId.ToString();

        _context.ReportPermissions.Remove(link);
        await _context.SaveChangesAsync();

        int userId = GetCurrentUserId();
        await _auditService.LogAsync("Report", reportId, "UnlinkPermission", userId, $"قطع ارتباط دسترسی «{permName}»");
        await _auditService.LogAsync("Permission", permissionId, "UnlinkReport", userId, $"قطع ارتباط از گزارش «{repTitle}»");

        return Ok(new { success = true, message = "ارتباط با موفقیت حذف شد." });
    }

    // ۳. اتصال کانفیگ به گزارش
    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost("report/{reportId}/configs")]
    public async Task<IActionResult> LinkConfigToReport(int reportId, [FromBody] LinkNoteDto dto)
    {
        var report = await _context.Reports.FindAsync(reportId);
        var config = await _context.Configs.FindAsync(dto.TargetId);
        if (report == null || config == null)
            return NotFound(new { message = "گزارش یا کانفیگ مورد نظر یافت نشد." });

        var exists = await _context.ReportConfigs.AnyAsync(x => x.ReportId == reportId && x.ConfigId == dto.TargetId);
        if (exists)
            return Conflict(new { message = "این کانفیگ قبلاً به گزارش متصل شده است." });

        _context.ReportConfigs.Add(new ReportConfig
        {
            ReportId = reportId,
            ConfigId = dto.TargetId,
            Note = dto.Note?.Trim(),
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        int userId = GetCurrentUserId();
        await _auditService.LogAsync("Report", reportId, "LinkConfig", userId, $"اتصال کانفیگ «{config.NameFa}» (#{config.Code})");
        await _auditService.LogAsync("Config", config.ConfigId, "LinkReport", userId, $"اتصال به گزارش «{report.Title}» ({report.ReportCode})");

        return Ok(new { success = true, message = "کانفیگ با موفقیت به گزارش متصل شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpDelete("report/{reportId}/configs/{configId}")]
    public async Task<IActionResult> UnlinkConfigFromReport(int reportId, int configId)
    {
        var link = await _context.ReportConfigs
            .Include(x => x.Config)
            .Include(x => x.Report)
            .FirstOrDefaultAsync(x => x.ReportId == reportId && x.ConfigId == configId);

        if (link == null)
            return NotFound(new { message = "ارتباط مورد نظر یافت نشد." });

        var cfgName = link.Config?.NameFa ?? configId.ToString();
        var repTitle = link.Report?.Title ?? reportId.ToString();

        _context.ReportConfigs.Remove(link);
        await _context.SaveChangesAsync();

        int userId = GetCurrentUserId();
        await _auditService.LogAsync("Report", reportId, "UnlinkConfig", userId, $"قطع ارتباط کانفیگ «{cfgName}»");
        await _auditService.LogAsync("Config", configId, "UnlinkReport", userId, $"قطع ارتباط از گزارش «{repTitle}»");

        return Ok(new { success = true, message = "ارتباط با موفقیت حذف شد." });
    }

    // ۴. دریافت دسترسی‌ها و گزارش‌های متصل به یک کانفیگ
    [HttpGet("config/{configId}")]
    public async Task<IActionResult> GetConfigLinks(int configId)
    {
        var permissions = await _context.ConfigPermissions
            .AsNoTracking()
            .Include(cp => cp.Permission)
                .ThenInclude(p => p!.Node)
            .Where(cp => cp.ConfigId == configId && cp.Permission != null)
            .Select(cp => new
            {
                permissionId = cp.PermissionId,
                persianName = cp.Permission!.PersianName,
                englishName = cp.Permission!.EnglishName,
                resourceNumber = cp.Permission!.ResourceNumber,
                nodeTitle = cp.Permission!.Node != null ? cp.Permission!.Node.Title : null,
                status = cp.Permission!.Status,
                note = cp.Note,
                createdAt = cp.CreatedAt
            })
            .ToListAsync();

        var reports = await _context.ReportConfigs
            .AsNoTracking()
            .Include(rc => rc.Report)
            .Where(rc => rc.ConfigId == configId && rc.Report != null)
            .Select(rc => new
            {
                reportId = rc.ReportId,
                reportCode = rc.Report!.ReportCode,
                title = rc.Report!.Title,
                status = rc.Report!.Status,
                note = rc.Note,
                createdAt = rc.CreatedAt
            })
            .ToListAsync();

        return Ok(new { permissions, reports });
    }

    // ۵. اتصال دسترسی به کانفیگ
    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost("config/{configId}/permissions")]
    public async Task<IActionResult> LinkPermissionToConfig(int configId, [FromBody] LinkNoteDto dto)
    {
        var config = await _context.Configs.FindAsync(configId);
        var perm = await _context.Permissions.FindAsync(dto.TargetId);
        if (config == null || perm == null)
            return NotFound(new { message = "کانفیگ یا دسترسی مورد نظر یافت نشد." });

        var exists = await _context.ConfigPermissions.AnyAsync(x => x.ConfigId == configId && x.PermissionId == dto.TargetId);
        if (exists)
            return Conflict(new { message = "این دسترسی قبلاً به کانفیگ متصل شده است." });

        _context.ConfigPermissions.Add(new ConfigPermission
        {
            ConfigId = configId,
            PermissionId = dto.TargetId,
            Note = dto.Note?.Trim(),
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        int userId = GetCurrentUserId();
        await _auditService.LogAsync("Config", configId, "LinkPermission", userId, $"اتصال دسترسی «{perm.PersianName}»");
        await _auditService.LogAsync("Permission", perm.PermissionId, "LinkConfig", userId, $"اتصال به کانفیگ «{config.NameFa}» (#{config.Code})");

        return Ok(new { success = true, message = "دسترسی با موفقیت به کانفیگ متصل شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpDelete("config/{configId}/permissions/{permissionId}")]
    public async Task<IActionResult> UnlinkPermissionFromConfig(int configId, int permissionId)
    {
        var link = await _context.ConfigPermissions
            .Include(x => x.Permission)
            .Include(x => x.Config)
            .FirstOrDefaultAsync(x => x.ConfigId == configId && x.PermissionId == permissionId);

        if (link == null)
            return NotFound(new { message = "ارتباط مورد نظر یافت نشد." });

        var permName = link.Permission?.PersianName ?? permissionId.ToString();
        var cfgName = link.Config?.NameFa ?? configId.ToString();

        _context.ConfigPermissions.Remove(link);
        await _context.SaveChangesAsync();

        int userId = GetCurrentUserId();
        await _auditService.LogAsync("Config", configId, "UnlinkPermission", userId, $"قطع ارتباط دسترسی «{permName}»");
        await _auditService.LogAsync("Permission", permissionId, "UnlinkConfig", userId, $"قطع ارتباط از کانفیگ «{cfgName}»");

        return Ok(new { success = true, message = "ارتباط با موفقیت حذف شد." });
    }

    // ۶. اتصال گزارش به کانفیگ
    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost("config/{configId}/reports")]
    public async Task<IActionResult> LinkReportToConfig(int configId, [FromBody] LinkNoteDto dto)
    {
        var config = await _context.Configs.FindAsync(configId);
        var report = await _context.Reports.FindAsync(dto.TargetId);
        if (config == null || report == null)
            return NotFound(new { message = "کانفیگ یا گزارش مورد نظر یافت نشد." });

        var exists = await _context.ReportConfigs.AnyAsync(x => x.ConfigId == configId && x.ReportId == dto.TargetId);
        if (exists)
            return Conflict(new { message = "این گزارش قبلاً به کانفیگ متصل شده است." });

        _context.ReportConfigs.Add(new ReportConfig
        {
            ConfigId = configId,
            ReportId = dto.TargetId,
            Note = dto.Note?.Trim(),
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        int userId = GetCurrentUserId();
        await _auditService.LogAsync("Config", configId, "LinkReport", userId, $"اتصال گزارش «{report.Title}»");
        await _auditService.LogAsync("Report", report.ReportId, "LinkConfig", userId, $"اتصال کانفیگ «{config.NameFa}» (#{config.Code})");

        return Ok(new { success = true, message = "گزارش با موفقیت به کانفیگ متصل شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpDelete("config/{configId}/reports/{reportId}")]
    public async Task<IActionResult> UnlinkReportFromConfig(int configId, int reportId)
    {
        return await UnlinkConfigFromReport(reportId, configId);
    }

    // ۷. تحلیل اثرگذاری معکوس: کدام کانفیگ‌ها و گزارش‌ها به این دسترسی متصلند؟
    [HttpGet("permission/{permissionId}/impact")]
    public async Task<IActionResult> GetPermissionImpact(int permissionId)
    {
        var configs = await _context.ConfigPermissions
            .AsNoTracking()
            .Include(cp => cp.Config)
            .Where(cp => cp.PermissionId == permissionId && cp.Config != null)
            .Select(cp => new
            {
                configId = cp.ConfigId,
                code = cp.Config!.Code,
                nameFa = cp.Config!.NameFa,
                nameEn = cp.Config!.NameEn,
                variableType = cp.Config!.VariableType,
                isActive = cp.Config!.IsActive,
                status = cp.Config!.Status,
                note = cp.Note,
                createdAt = cp.CreatedAt
            })
            .ToListAsync();

        var reports = await _context.ReportPermissions
            .AsNoTracking()
            .Include(rp => rp.Report)
            .Where(rp => rp.PermissionId == permissionId && rp.Report != null)
            .Select(rp => new
            {
                reportId = rp.ReportId,
                reportCode = rp.Report!.ReportCode,
                title = rp.Report!.Title,
                status = rp.Report!.Status,
                note = rp.Note,
                createdAt = rp.CreatedAt
            })
            .ToListAsync();

        return Ok(new { permissionId, impactedConfigs = configs, impactedReports = reports });
    }

    // ۵. تحلیل اثرگذاری معکوس: کدام گزارش‌ها از این کانفیگ متاثرند؟
    [HttpGet("config/{configId}/impact")]
    public async Task<IActionResult> GetConfigImpact(int configId)
    {
        var reports = await _context.ReportConfigs
            .AsNoTracking()
            .Include(rc => rc.Report)
            .Where(rc => rc.ConfigId == configId && rc.Report != null)
            .Select(rc => new
            {
                reportId = rc.ReportId,
                reportCode = rc.Report!.ReportCode,
                title = rc.Report!.Title,
                status = rc.Report!.Status,
                note = rc.Note,
                createdAt = rc.CreatedAt
            })
            .ToListAsync();

        return Ok(new { configId, impactedReports = reports });
    }
}
