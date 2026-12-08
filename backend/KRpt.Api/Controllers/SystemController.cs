using KRpt.Core.Entities;
using KRpt.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "SystemAdmin")]
public class SystemController : ControllerBase
{
    private readonly AppDbContext _context;

    public SystemController(AppDbContext context)
    {
        _context = context;
    }

    [HttpPost("reset")]
    public Task<IActionResult> ResetSystem() => ResetModule("all");

    [HttpPost("reset/{module}")]
    public async Task<IActionResult> ResetModule(string module)
    {
        try
        {
            var target = (module ?? "all").Trim().ToLowerInvariant();
            string message;

            switch (target)
            {
                case "reports":
                    await ResetReportsInternalAsync();
                    message = "تمامی داده‌های ماژول گزارش‌ها (گزارش‌ها، درختواره، فیلدها، پارامترها، تگ‌ها و روابط) با موفقیت پاکسازی شدند.";
                    break;

                case "permissions":
                    await ResetPermissionsInternalAsync();
                    message = "تمامی داده‌های ماژول دسترسی‌ها (درختواره و شناسنامه دسترسی‌ها) با موفقیت پاکسازی شدند.";
                    break;

                case "configs":
                    await ResetConfigsInternalAsync();
                    message = "تمامی داده‌های ماژول کانفیگ‌ها (کانفیگ‌ها، درخت ماژول‌ها، روابط و تصاویر پیوست) با موفقیت پاکسازی شدند.";
                    break;

                case "all":
                    _context.AuditLogs.RemoveRange(_context.AuditLogs);
                    await ResetReportsInternalAsync();
                    await ResetPermissionsInternalAsync();
                    await ResetConfigsInternalAsync();

                    var nonAdminUsers = await _context.Users.Where(u => u.Username != "admin").ToListAsync();
                    _context.Users.RemoveRange(nonAdminUsers);
                    await _context.SaveChangesAsync();

                    await EnsureBaseRolesAndAdminAsync();
                    message = "تمامی داده‌های هر ۳ ماژول (گزارش‌ها، دسترسی‌ها و کانفیگ‌ها) با موفقیت پاکسازی شدند و سامانه آماده شروع مجدد است.";
                    break;

                default:
                    return BadRequest(new { message = "نام ماژول نامعتبر است. مقادیر مجاز: reports, permissions, configs, all" });
            }

            return Ok(new { success = true, module = target, message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = "خطا در پاکسازی داده‌ها: " + ex.Message });
        }
    }

    private async Task ResetReportsInternalAsync()
    {
        _context.ReportRelations.RemoveRange(_context.ReportRelations);
        _context.ReportTags.RemoveRange(_context.ReportTags);
        _context.ReportFields.RemoveRange(_context.ReportFields);
        _context.ReportParameters.RemoveRange(_context.ReportParameters);
        _context.Reports.RemoveRange(_context.Reports);
        await _context.SaveChangesAsync();

        // Clear parent references before deleting self-referencing ReportTreeNodes
        await _context.Database.ExecuteSqlRawAsync("UPDATE ReportTreeNodes SET ParentNodeId = NULL;");
        _context.ReportTreeNodes.RemoveRange(_context.ReportTreeNodes);
        _context.FieldBank.RemoveRange(_context.FieldBank);
        _context.ParameterBank.RemoveRange(_context.ParameterBank);
        _context.Tags.RemoveRange(_context.Tags);
        await _context.SaveChangesAsync();
    }

    private async Task ResetPermissionsInternalAsync()
    {
        _context.Permissions.RemoveRange(_context.Permissions);
        await _context.SaveChangesAsync();

        await _context.Database.ExecuteSqlRawAsync("UPDATE PermissionTreeNodes SET ParentNodeId = NULL;");
        _context.PermissionTreeNodes.RemoveRange(_context.PermissionTreeNodes);
        await _context.SaveChangesAsync();
    }

    private async Task ResetConfigsInternalAsync()
    {
        _context.ConfigImages.RemoveRange(_context.ConfigImages);
        _context.ConfigRelations.RemoveRange(_context.ConfigRelations);
        _context.ConfigModules.RemoveRange(_context.ConfigModules);
        _context.Configs.RemoveRange(_context.Configs);
        await _context.SaveChangesAsync();

        await _context.Database.ExecuteSqlRawAsync("UPDATE ConfigTreeNodes SET ParentNodeId = NULL;");
        _context.ConfigTreeNodes.RemoveRange(_context.ConfigTreeNodes);
        await _context.SaveChangesAsync();
    }

    private async Task EnsureBaseRolesAndAdminAsync()
    {
        if (!await _context.Roles.AnyAsync(r => r.RoleId == 1))
            _context.Roles.Add(new Role { RoleId = 1, RoleName = "Analyst", TitleFa = "کارشناس", Description = "مشاهده، جستجو، قفل‌گذاری و تایید نهایی" });

        if (!await _context.Roles.AnyAsync(r => r.RoleId == 2))
            _context.Roles.Add(new Role { RoleId = 2, RoleName = "Manager", TitleFa = "مدیر", Description = "مدیریت و ویرایش ساختارها، گزارش‌ها، دسترسی‌ها و کانفیگ‌ها" });

        if (!await _context.Roles.AnyAsync(r => r.RoleId == 3))
            _context.Roles.Add(new Role { RoleId = 3, RoleName = "SystemAdmin", TitleFa = "مدیر سیستم", Description = "مدیریت کامل سیستم، درختواره‌ها و کاربران" });

        var adminUser = await _context.Users.FirstOrDefaultAsync(u => u.Username == "admin");
        if (adminUser == null)
        {
            _context.Users.Add(new User
            {
                Username = "admin",
                FullName = "مدیر ارشد سامانه",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("admin123"),
                RoleId = 3,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            });
        }
        else
        {
            adminUser.PasswordHash = BCrypt.Net.BCrypt.HashPassword("admin123");
            adminUser.IsActive = true;
        }

        await _context.SaveChangesAsync();
    }
}
