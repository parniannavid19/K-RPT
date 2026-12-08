using KRpt.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Infrastructure.Services;

public interface IConfigLockService
{
    Task<(bool Success, string? Message, Guid? SessionId)> AcquireLockAsync(int configId, int userId);
    Task<bool> ReleaseLockAsync(int configId, int userId, Guid? sessionId = null, bool force = false);
    Task<bool> HeartbeatAsync(int configId, int userId, Guid sessionId);
}

public class ConfigLockService : IConfigLockService
{
    private readonly AppDbContext _context;

    public ConfigLockService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<(bool Success, string? Message, Guid? SessionId)> AcquireLockAsync(int configId, int userId)
    {
        var config = await _context.Configs
            .Include(c => c.LockedByUser)
            .FirstOrDefaultAsync(c => c.ConfigId == configId);

        if (config == null)
            return (false, "کانفیگ مورد نظر یافت نشد.", null);

        var lastActiveTime = config.LockHeartbeatAt ?? config.LockedAt;
        var isExpired = config.LockedByUserId.HasValue &&
                        (!lastActiveTime.HasValue || lastActiveTime.Value.AddMinutes(30) < DateTime.UtcNow);

        if (config.LockedByUserId.HasValue && !isExpired && config.LockedByUserId != userId)
        {
            var lockedByName = config.LockedByUser?.FullName ?? "کاربر دیگر";
            return (false, $"این کانفیگ هم‌اکنون توسط «{lockedByName}» در حال ویرایش است.", null);
        }

        var sessionId = Guid.NewGuid();
        config.LockedByUserId = userId;
        config.LockedAt = DateTime.UtcNow;
        config.LockHeartbeatAt = DateTime.UtcNow;
        config.LockSessionId = sessionId;

        await _context.SaveChangesAsync();
        return (true, "قفل با موفقیت تخصیص یافت.", sessionId);
    }

    public async Task<bool> ReleaseLockAsync(int configId, int userId, Guid? sessionId = null, bool force = false)
    {
        var config = await _context.Configs.FirstOrDefaultAsync(c => c.ConfigId == configId);
        if (config == null || !config.LockedByUserId.HasValue)
            return true;

        if (!force && config.LockedByUserId != userId)
            return false;

        if (!force && sessionId.HasValue && config.LockSessionId.HasValue && config.LockSessionId != sessionId)
            return false;

        config.LockedByUserId = null;
        config.LockedAt = null;
        config.LockHeartbeatAt = null;
        config.LockSessionId = null;

        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> HeartbeatAsync(int configId, int userId, Guid sessionId)
    {
        var config = await _context.Configs.FirstOrDefaultAsync(c => c.ConfigId == configId);
        if (config == null || config.LockedByUserId != userId || config.LockSessionId != sessionId)
            return false;

        config.LockHeartbeatAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
        return true;
    }
}
