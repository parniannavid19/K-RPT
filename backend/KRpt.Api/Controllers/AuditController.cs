using KRpt.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuditController : ControllerBase
{
    private readonly AppDbContext _context;

    public AuditController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet("entity/{entityName}/{entityId}")]
    public async Task<IActionResult> GetEntityHistory(string entityName, int entityId, [FromQuery] int limit = 50)
    {
        var logs = await _context.AuditLogs
            .AsNoTracking()
            .Include(l => l.User)
            .Where(l => l.EntityName == entityName && l.EntityId == entityId)
            .OrderByDescending(l => l.CreatedAt)
            .Take(Math.Clamp(limit, 1, 200))
            .Select(l => new
            {
                logId = l.LogId,
                entityName = l.EntityName,
                entityId = l.EntityId,
                actionType = l.ActionType,
                userId = l.UserId,
                userFullName = l.User != null ? l.User.FullName : "سیستم",
                username = l.User != null ? l.User.Username : "system",
                changeDetails = l.ChangeDetails,
                createdAt = l.CreatedAt
            })
            .ToListAsync();

        return Ok(logs);
    }

    [HttpGet("recent")]
    public async Task<IActionResult> GetRecentLogs([FromQuery] string? entityName, [FromQuery] int limit = 50)
    {
        var query = _context.AuditLogs
            .AsNoTracking()
            .Include(l => l.User)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(entityName) && entityName != "all")
        {
            query = query.Where(l => l.EntityName == entityName);
        }

        var logs = await query
            .OrderByDescending(l => l.CreatedAt)
            .Take(Math.Clamp(limit, 1, 200))
            .Select(l => new
            {
                logId = l.LogId,
                entityName = l.EntityName,
                entityId = l.EntityId,
                actionType = l.ActionType,
                userId = l.UserId,
                userFullName = l.User != null ? l.User.FullName : "سیستم",
                username = l.User != null ? l.User.Username : "system",
                changeDetails = l.ChangeDetails,
                createdAt = l.CreatedAt
            })
            .ToListAsync();

        return Ok(logs);
    }
}
