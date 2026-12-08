using KRpt.Core.DTOs;
using KRpt.Core.Entities;
using KRpt.Core.Enums;
using KRpt.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ConfigTreeController : ControllerBase
{
    private readonly AppDbContext _context;

    public ConfigTreeController(AppDbContext context)
    {
        _context = context;
    }

    private static string NormalizePersian(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        return input.Replace('ي', 'ی').Replace('ك', 'ک').Trim();
    }

    [HttpGet]
    public async Task<ActionResult<ConfigTreeResponseDto>> GetTree()
    {
        var allNodes = await _context.ConfigTreeNodes
            .AsNoTracking()
            .OrderBy(n => n.SortOrder)
            .ThenBy(n => n.Title)
            .ToListAsync();

        var allConfigs = await _context.Configs
            .AsNoTracking()
            .Include(c => c.LockedByUser)
            .Include(c => c.ConfigModules)
                .ThenInclude(cm => cm.Node)
            .Include(c => c.Images)
            .Include(c => c.SourceRelations)
            .OrderBy(c => c.NameFa)
            .ToListAsync();

        var summaryById = allConfigs.ToDictionary(c => c.ConfigId, c => new ConfigSummaryDto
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
        });

        var configsByNode = new Dictionary<int, List<ConfigSummaryDto>>();
        var unassigned = new List<ConfigSummaryDto>();

        foreach (var cfg in allConfigs)
        {
            var dto = summaryById[cfg.ConfigId];
            if (cfg.ConfigModules.Count == 0)
            {
                unassigned.Add(dto);
            }
            else
            {
                foreach (var cm in cfg.ConfigModules)
                {
                    if (!configsByNode.TryGetValue(cm.NodeId, out var list))
                    {
                        list = new List<ConfigSummaryDto>();
                        configsByNode[cm.NodeId] = list;
                    }
                    list.Add(dto);
                }
            }
        }

        var nodeDtos = allNodes.ToDictionary(n => n.NodeId, n =>
        {
            var direct = configsByNode.TryGetValue(n.NodeId, out var list) ? list : new List<ConfigSummaryDto>();
            return new ConfigTreeNodeDto
            {
                NodeId = n.NodeId,
                ParentNodeId = n.ParentNodeId,
                Title = n.Title,
                Description = n.Description,
                SortOrder = n.SortOrder,
                DirectConfigsCount = direct.Count,
                Configs = direct
            };
        });

        var roots = new List<ConfigTreeNodeDto>();
        foreach (var n in allNodes)
        {
            var dto = nodeDtos[n.NodeId];
            if (n.ParentNodeId.HasValue && nodeDtos.TryGetValue(n.ParentNodeId.Value, out var parent))
            {
                parent.Children.Add(dto);
            }
            else
            {
                roots.Add(dto);
            }
        }

        // Compute aggregate counts recursively
        HashSet<int> ComputeStats(ConfigTreeNodeDto node)
        {
            var uniqueIds = new HashSet<int>(node.Configs.Select(c => c.ConfigId));
            foreach (var child in node.Children)
            {
                var childIds = ComputeStats(child);
                uniqueIds.UnionWith(childIds);
            }

            node.TotalConfigsCount = uniqueIds.Count;
            node.VerifiedCount = uniqueIds.Count(id => summaryById[id].Status == ReportStatus.Verified);
            node.UnderReviewCount = uniqueIds.Count(id => summaryById[id].Status == ReportStatus.InProgress);
            node.PendingCount = uniqueIds.Count(id => summaryById[id].Status == ReportStatus.Pending);
            node.LockedCount = uniqueIds.Count(id => summaryById[id].IsLocked);
            return uniqueIds;
        }

        foreach (var root in roots)
        {
            ComputeStats(root);
        }

        return Ok(new ConfigTreeResponseDto
        {
            Nodes = roots,
            UnassignedConfigs = unassigned
        });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPost]
    public async Task<IActionResult> CreateNode([FromBody] CreateConfigTreeNodeDto dto)
    {
        var title = NormalizePersian(dto.Title);
        if (string.IsNullOrWhiteSpace(title))
            return BadRequest(new { message = "عنوان ماژول الزامی است." });

        if (dto.ParentNodeId.HasValue)
        {
            var parentExists = await _context.ConfigTreeNodes.AnyAsync(n => n.NodeId == dto.ParentNodeId.Value);
            if (!parentExists)
                return BadRequest(new { message = "شاخه والد انتخاب‌شده معتبر نیست." });
        }

        var maxSort = await _context.ConfigTreeNodes
            .Where(n => n.ParentNodeId == dto.ParentNodeId)
            .Select(n => (int?)n.SortOrder)
            .MaxAsync() ?? 0;

        var node = new ConfigTreeNode
        {
            ParentNodeId = dto.ParentNodeId,
            Title = title,
            Description = NormalizePersian(dto.Description),
            SortOrder = maxSort + 1,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.ConfigTreeNodes.Add(node);
        await _context.SaveChangesAsync();

        return Ok(new { success = true, nodeId = node.NodeId, message = "ماژول کانفیگ با موفقیت ایجاد شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateNode(int id, [FromBody] UpdateConfigTreeNodeDto dto)
    {
        var node = await _context.ConfigTreeNodes.FindAsync(id);
        if (node == null)
            return NotFound(new { message = "ماژول مورد نظر یافت نشد." });

        var title = NormalizePersian(dto.Title);
        if (string.IsNullOrWhiteSpace(title))
            return BadRequest(new { message = "عنوان ماژول الزامی است." });

        if (dto.ParentNodeId == id)
            return BadRequest(new { message = "یک ماژول نمی‌تواند والد خودش باشد." });

        // Prevent circular reference
        if (dto.ParentNodeId.HasValue)
        {
            var allNodes = await _context.ConfigTreeNodes.AsNoTracking().ToDictionaryAsync(n => n.NodeId, n => n.ParentNodeId);
            int? cursor = dto.ParentNodeId;
            while (cursor.HasValue)
            {
                if (cursor.Value == id)
                    return BadRequest(new { message = "امکان انتقال ماژول به زیرشاخه خودش وجود ندارد." });
                cursor = allNodes.TryGetValue(cursor.Value, out var p) ? p : null;
            }
        }

        node.Title = title;
        node.Description = NormalizePersian(dto.Description);
        node.ParentNodeId = dto.ParentNodeId;
        node.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return Ok(new { success = true, message = "ماژول با موفقیت ویرایش شد." });
    }

    [Authorize(Roles = "Manager,SystemAdmin")]
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteNode(int id)
    {
        var node = await _context.ConfigTreeNodes.FindAsync(id);
        if (node == null)
            return NotFound(new { message = "ماژول مورد نظر یافت نشد." });

        var hasChildren = await _context.ConfigTreeNodes.AnyAsync(n => n.ParentNodeId == id);
        if (hasChildren)
            return BadRequest(new { message = "ابتدا زیرشاخه‌های این ماژول را حذف یا جابه‌جا کنید." });

        // ConfigModules cascade deletes automatically; configs remain safe as unassigned
        _context.ConfigTreeNodes.Remove(node);
        await _context.SaveChangesAsync();

        return Ok(new { success = true, message = "ماژول با موفقیت حذف شد." });
    }
}
