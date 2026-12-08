using KRpt.Core.DTOs;
using KRpt.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SearchController : ControllerBase
{
    private readonly AppDbContext _context;

    public SearchController(AppDbContext context)
    {
        _context = context;
    }

    // جستجوی سراسری واحد در هر ۳ ماژول (گزارش‌ها، دسترسی‌ها، کانفیگ‌ها)
    [HttpGet("global")]
    public async Task<IActionResult> GlobalSearch([FromQuery] string? q, [FromQuery] int limit = 8)
    {
        if (string.IsNullOrWhiteSpace(q))
        {
            return Ok(new
            {
                reports = Array.Empty<object>(),
                permissions = Array.Empty<object>(),
                configs = Array.Empty<object>(),
                totals = new { reports = 0, permissions = 0, configs = 0 }
            });
        }

        var term = q.Replace('ي', 'ی').Replace('ك', 'ک').Trim();
        int take = Math.Clamp(limit, 1, 25);

        var repQuery = _context.Reports
            .AsNoTracking()
            .Where(r =>
                r.Title.Contains(term) ||
                r.ReportCode.Contains(term) ||
                (r.FunctionalDescription != null && r.FunctionalDescription.Contains(term)));

        var permQuery = _context.Permissions
            .AsNoTracking()
            .Include(p => p.Node)
            .Where(p =>
                p.PersianName.Contains(term) ||
                (p.EnglishName != null && p.EnglishName.Contains(term)) ||
                p.ResourceNumber.Contains(term) ||
                (p.Description != null && p.Description.Contains(term)));

        var cfgQuery = _context.Configs
            .AsNoTracking()
            .Where(c =>
                c.NameFa.Contains(term) ||
                (c.NameEn != null && c.NameEn.Contains(term)) ||
                c.Code.Contains(term) ||
                (c.EffectLocation != null && c.EffectLocation.Contains(term)) ||
                (c.DescriptionFa != null && c.DescriptionFa.Contains(term)));

        var repTotal = await repQuery.CountAsync();
        var permTotal = await permQuery.CountAsync();
        var cfgTotal = await cfgQuery.CountAsync();

        var reports = await repQuery
            .OrderByDescending(r => r.UpdatedAt)
            .Take(take)
            .Select(r => new
            {
                id = r.ReportId,
                code = r.ReportCode,
                title = r.Title,
                subtitle = r.FunctionalDescription,
                status = r.Status
            })
            .ToListAsync();

        var permissions = await permQuery
            .OrderBy(p => p.PersianName)
            .Take(take)
            .Select(p => new
            {
                id = p.PermissionId,
                code = p.ResourceNumber,
                title = p.PersianName,
                subtitle = p.Node != null ? p.Node.Title : p.EnglishName,
                status = p.Status
            })
            .ToListAsync();

        var configs = await cfgQuery
            .OrderByDescending(c => c.UpdatedAt)
            .Take(take)
            .Select(c => new
            {
                id = c.ConfigId,
                code = c.Code,
                title = c.NameFa,
                subtitle = c.NameEn ?? c.EffectLocation,
                variableType = c.VariableType,
                isActive = c.IsActive,
                status = c.Status
            })
            .ToListAsync();

        return Ok(new
        {
            reports,
            permissions,
            configs,
            totals = new { reports = repTotal, permissions = permTotal, configs = cfgTotal }
        });
    }

    [HttpPost]
    public async Task<ActionResult<List<ReportSearchResultDto>>> SearchReports([FromBody] ReportSearchRequestDto req)
    {
        var query = _context.Reports
            .Include(r => r.Node)
            .Include(r => r.ReportFields)
            .Include(r => r.ReportTags)
                .ThenInclude(rt => rt.Tag)
            .AsQueryable();

        // فیلتر متنی
        if (!string.IsNullOrWhiteSpace(req.Query))
        {
            var q = req.Query.Trim();
            query = query.Where(r => r.Title.Contains(q) || 
                                     r.ReportCode.Contains(q) || 
                                     (r.FunctionalDescription != null && r.FunctionalDescription.Contains(q)));
        }

        // فیلتر وضعیت
        if (req.Status.HasValue)
        {
            query = query.Where(r => r.Status == req.Status.Value);
        }

        // فیلتر شاخه درختی
        if (req.NodeId.HasValue)
        {
            query = query.Where(r => r.NodeId == req.NodeId.Value || 
                                     (r.Node != null && r.Node.ParentNodeId == req.NodeId.Value));
        }

        // فیلتر تگ‌ها
        if (req.TagIds != null && req.TagIds.Count > 0)
        {
            query = query.Where(r => r.ReportTags.Any(rt => req.TagIds.Contains(rt.TagId)));
        }

        // فیلتر فیلدها با منطق AND یا OR
        if (req.FieldIds != null && req.FieldIds.Count > 0)
        {
            if (req.MatchAllFields)
            {
                // حالت AND: گزارش باید تمام فیلدهای انتخاب شده را داشته باشد
                foreach (var fid in req.FieldIds)
                {
                    query = query.Where(r => r.ReportFields.Any(rf => rf.FieldId == fid));
                }
            }
            else
            {
                // حالت OR: گزارش حداقل یکی از فیلدهای انتخاب شده را داشته باشد
                query = query.Where(r => r.ReportFields.Any(rf => req.FieldIds.Contains(rf.FieldId)));
            }
        }

        var results = await query
            .OrderBy(r => r.ReportCode)
            .Select(r => new ReportSearchResultDto
            {
                ReportId = r.ReportId,
                ReportCode = r.ReportCode,
                Title = r.Title,
                Status = r.Status,
                ModuleTitle = r.Node != null && r.Node.ParentNode != null ? r.Node.ParentNode.Title : (r.Node != null ? r.Node.Title : string.Empty),
                TagNames = r.ReportTags.Select(rt => rt.Tag!.TagName).ToList(),
                FieldCount = r.ReportFields.Count,
                MatchedFieldCount = req.FieldIds != null ? r.ReportFields.Count(rf => req.FieldIds.Contains(rf.FieldId)) : r.ReportFields.Count
            })
            .ToListAsync();

        return Ok(results);
    }
}
