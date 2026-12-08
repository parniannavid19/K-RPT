using KRpt.Core.Enums;
using KRpt.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly AppDbContext _context;

    public DashboardController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet("stats")]
    public async Task<ActionResult<object>> GetStats()
    {
        // آمار گزارش‌ها
        var reportsTotal = await _context.Reports.CountAsync();
        var reportsVerified = await _context.Reports.CountAsync(r => r.Status == ReportStatus.Verified);
        var reportsUnderReview = await _context.Reports.CountAsync(r => r.Status == ReportStatus.InProgress);
        var reportsPending = await _context.Reports.CountAsync(r => r.Status == ReportStatus.Pending);
        var reportsLocked = await _context.Reports.CountAsync(r => r.LockedByUserId != null);
        var reportNodesCount = await _context.ReportTreeNodes.CountAsync();

        // آمار دسترسی‌ها
        var permissionsTotal = await _context.Permissions.CountAsync();
        var permissionsVerified = await _context.Permissions.CountAsync(p => p.Status == ReportStatus.Verified);
        var permissionsUnderReview = await _context.Permissions.CountAsync(p => p.Status == ReportStatus.InProgress);
        var permissionsPending = await _context.Permissions.CountAsync(p => p.Status == ReportStatus.Pending);
        var permissionsLocked = await _context.Permissions.CountAsync(p => p.LockedByUserId != null);
        var permissionNodesCount = await _context.PermissionTreeNodes.CountAsync();

        // آمار کانفیگ‌ها
        var configsTotal = await _context.Configs.CountAsync();
        var configsVerified = await _context.Configs.CountAsync(c => c.Status == ReportStatus.Verified);
        var configsUnderReview = await _context.Configs.CountAsync(c => c.Status == ReportStatus.InProgress);
        var configsPending = await _context.Configs.CountAsync(c => c.Status == ReportStatus.Pending);
        var configsLocked = await _context.Configs.CountAsync(c => c.LockedByUserId != null);
        var configsActive = await _context.Configs.CountAsync(c => c.IsActive);
        var configsInactive = configsTotal - configsActive;
        var configNodesCount = await _context.ConfigTreeNodes.CountAsync();

        // آمار ارتباطات بین‌ماژولی
        var reportPermLinks = await _context.ReportPermissions.CountAsync();
        var reportConfigLinks = await _context.ReportConfigs.CountAsync();

        // تحلیل توزیع ماژول‌های برتر کانفیگ
        var topConfigModules = await _context.ConfigModules
            .AsNoTracking()
            .Include(cm => cm.Node)
            .Include(cm => cm.Config)
            .Where(cm => cm.Node != null && cm.Config != null)
            .GroupBy(cm => cm.Node!.Title)
            .Select(g => new
            {
                moduleName = g.Key,
                total = g.Count(),
                verified = g.Count(x => x.Config!.Status == ReportStatus.Verified)
            })
            .OrderByDescending(x => x.total)
            .Take(6)
            .ToListAsync();

        // تحلیل توزیع ماژول‌های برتر گزارش‌ها (بر اساس والد شاخه)
        var topReportModules = await _context.Reports
            .AsNoTracking()
            .Include(r => r.Node)
                .ThenInclude(n => n!.ParentNode)
            .Where(r => r.Node != null)
            .GroupBy(r => r.Node!.ParentNode != null ? r.Node!.ParentNode.Title : r.Node!.Title)
            .Select(g => new
            {
                moduleName = g.Key,
                total = g.Count(),
                verified = g.Count(x => x.Status == ReportStatus.Verified)
            })
            .OrderByDescending(x => x.total)
            .Take(6)
            .ToListAsync();

        // آخرین فعالیت‌های ثبت‌شده در Audit Trail
        var recentActivity = await _context.AuditLogs
            .AsNoTracking()
            .Include(l => l.User)
            .OrderByDescending(l => l.CreatedAt)
            .Take(8)
            .Select(l => new
            {
                logId = l.LogId,
                entityName = l.EntityName,
                entityId = l.EntityId,
                actionType = l.ActionType,
                userFullName = l.User != null ? l.User.FullName : "سیستم",
                changeDetails = l.ChangeDetails,
                createdAt = l.CreatedAt
            })
            .ToListAsync();

        // خلاصه کل هر ۳ سامانه
        var totalEntities = reportsTotal + permissionsTotal + configsTotal;
        var totalVerified = reportsVerified + permissionsVerified + configsVerified;
        var totalUnderReview = reportsUnderReview + permissionsUnderReview + configsUnderReview;
        var totalPending = reportsPending + permissionsPending + configsPending;
        var totalLocked = reportsLocked + permissionsLocked + configsLocked;
        var verificationRate = totalEntities > 0
            ? Math.Round((double)totalVerified / totalEntities * 100, 1)
            : 0;

        return Ok(new
        {
            reports = new
            {
                total = reportsTotal,
                verified = reportsVerified,
                underReview = reportsUnderReview,
                pending = reportsPending,
                locked = reportsLocked,
                totalNodes = reportNodesCount
            },
            permissions = new
            {
                total = permissionsTotal,
                verified = permissionsVerified,
                underReview = permissionsUnderReview,
                pending = permissionsPending,
                locked = permissionsLocked,
                totalNodes = permissionNodesCount
            },
            configs = new
            {
                total = configsTotal,
                verified = configsVerified,
                underReview = configsUnderReview,
                pending = configsPending,
                locked = configsLocked,
                active = configsActive,
                inactive = configsInactive,
                totalNodes = configNodesCount
            },
            summary = new
            {
                totalEntities,
                totalVerified,
                totalUnderReview,
                totalPending,
                totalLocked,
                verificationRate,
                reportPermissionLinks = reportPermLinks,
                reportConfigLinks = reportConfigLinks
            },
            analytics = new
            {
                topReportModules,
                topConfigModules,
                recentActivity
            }
        });
    }
}
