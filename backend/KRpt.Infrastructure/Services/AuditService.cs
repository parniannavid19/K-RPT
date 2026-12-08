using KRpt.Core.Entities;
using KRpt.Infrastructure.Data;

namespace KRpt.Infrastructure.Services;

public interface IAuditService
{
    Task LogAsync(string entityName, int entityId, string actionType, int? userId, string? changeDetails = null);
}

public class AuditService : IAuditService
{
    private readonly AppDbContext _context;

    public AuditService(AppDbContext context)
    {
        _context = context;
    }

    public async Task LogAsync(string entityName, int entityId, string actionType, int? userId, string? changeDetails = null)
    {
        try
        {
            _context.AuditLogs.Add(new AuditLog
            {
                EntityName = entityName,
                EntityId = entityId,
                ActionType = actionType,
                UserId = userId,
                ChangeDetails = changeDetails,
                CreatedAt = DateTime.UtcNow
            });
            await _context.SaveChangesAsync();
        }
        catch
        {
            // Never break primary business action if audit logging fails
        }
    }
}
