using KRpt.Core.Entities;
using Microsoft.EntityFrameworkCore;

namespace KRpt.Infrastructure.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Role> Roles => Set<Role>();
    public DbSet<User> Users => Set<User>();
    public DbSet<ReportTreeNode> ReportTreeNodes => Set<ReportTreeNode>();
    public DbSet<Report> Reports => Set<Report>();
    public DbSet<FieldBank> FieldBank => Set<FieldBank>();
    public DbSet<ParameterBank> ParameterBank => Set<ParameterBank>();
    public DbSet<ReportField> ReportFields => Set<ReportField>();
    public DbSet<ReportParameter> ReportParameters => Set<ReportParameter>();
    public DbSet<Tag> Tags => Set<Tag>();
    public DbSet<ReportTag> ReportTags => Set<ReportTag>();
    public DbSet<ReportRelation> ReportRelations => Set<ReportRelation>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<PermissionTreeNode> PermissionTreeNodes => Set<PermissionTreeNode>();
    public DbSet<PermissionItem> Permissions => Set<PermissionItem>();
    public DbSet<ConfigTreeNode> ConfigTreeNodes => Set<ConfigTreeNode>();
    public DbSet<ConfigItem> Configs => Set<ConfigItem>();
    public DbSet<ConfigModule> ConfigModules => Set<ConfigModule>();
    public DbSet<ConfigRelation> ConfigRelations => Set<ConfigRelation>();
    public DbSet<ConfigImage> ConfigImages => Set<ConfigImage>();
    public DbSet<ReportPermission> ReportPermissions => Set<ReportPermission>();
    public DbSet<ReportConfig> ReportConfigs => Set<ReportConfig>();
    public DbSet<ConfigPermission> ConfigPermissions => Set<ConfigPermission>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Composite Key for ReportTags
        modelBuilder.Entity<ReportTag>()
            .HasKey(rt => new { rt.ReportId, rt.TagId });

        modelBuilder.Entity<ReportTag>()
            .HasOne(rt => rt.Report)
            .WithMany(r => r.ReportTags)
            .HasForeignKey(rt => rt.ReportId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ReportTag>()
            .HasOne(rt => rt.Tag)
            .WithMany(t => t.ReportTags)
            .HasForeignKey(rt => rt.TagId)
            .OnDelete(DeleteBehavior.Cascade);

        // Unique Constraint on ReportFields (ReportId, FieldId)
        modelBuilder.Entity<ReportField>()
            .HasIndex(rf => new { rf.ReportId, rf.FieldId })
            .IsUnique();

        modelBuilder.Entity<ReportField>()
            .HasOne(rf => rf.Report)
            .WithMany(r => r.ReportFields)
            .HasForeignKey(rf => rf.ReportId)
            .OnDelete(DeleteBehavior.Cascade);

        // Relations: Restrict delete to avoid multiple cascade paths in SQL Server
        modelBuilder.Entity<ReportRelation>()
            .HasOne(rr => rr.SourceReport)
            .WithMany(r => r.SourceRelations)
            .HasForeignKey(rr => rr.SourceReportId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<ReportRelation>()
            .HasOne(rr => rr.TargetReport)
            .WithMany(r => r.TargetRelations)
            .HasForeignKey(rr => rr.TargetReportId)
            .OnDelete(DeleteBehavior.Restrict);

        // Tree node recursive relationship
        modelBuilder.Entity<ReportTreeNode>()
            .HasOne(n => n.ParentNode)
            .WithMany(n => n.Children)
            .HasForeignKey(n => n.ParentNodeId)
            .OnDelete(DeleteBehavior.Restrict);

        // One-to-one between Report and ReportTreeNode
        modelBuilder.Entity<Report>()
            .HasOne(r => r.Node)
            .WithOne(n => n.Report)
            .HasForeignKey<Report>(r => r.NodeId)
            .OnDelete(DeleteBehavior.Cascade);

        // Permission tree node recursive relationship
        modelBuilder.Entity<PermissionTreeNode>()
            .HasOne(n => n.ParentNode)
            .WithMany(n => n.Children)
            .HasForeignKey(n => n.ParentNodeId)
            .OnDelete(DeleteBehavior.Restrict);

        // One-to-many between PermissionTreeNode and PermissionItem
        modelBuilder.Entity<PermissionItem>()
            .HasOne(p => p.Node)
            .WithMany(n => n.Permissions)
            .HasForeignKey(p => p.NodeId)
            .OnDelete(DeleteBehavior.Cascade);

        // Config tree node recursive relationship
        modelBuilder.Entity<ConfigTreeNode>()
            .HasOne(n => n.ParentNode)
            .WithMany(n => n.Children)
            .HasForeignKey(n => n.ParentNodeId)
            .OnDelete(DeleteBehavior.Restrict);

        // Unique code on ConfigItem
        modelBuilder.Entity<ConfigItem>()
            .HasIndex(c => c.Code)
            .IsUnique();

        // Composite Key for ConfigModules (Many-to-Many)
        modelBuilder.Entity<ConfigModule>()
            .HasKey(cm => new { cm.ConfigId, cm.NodeId });

        modelBuilder.Entity<ConfigModule>()
            .HasOne(cm => cm.Config)
            .WithMany(c => c.ConfigModules)
            .HasForeignKey(cm => cm.ConfigId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ConfigModule>()
            .HasOne(cm => cm.Node)
            .WithMany(n => n.ConfigModules)
            .HasForeignKey(cm => cm.NodeId)
            .OnDelete(DeleteBehavior.Cascade);

        // Composite Key for ConfigRelations (Self-reference Many-to-Many)
        modelBuilder.Entity<ConfigRelation>()
            .HasKey(cr => new { cr.ConfigId, cr.RelatedConfigId });

        modelBuilder.Entity<ConfigRelation>()
            .HasOne(cr => cr.Config)
            .WithMany(c => c.SourceRelations)
            .HasForeignKey(cr => cr.ConfigId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<ConfigRelation>()
            .HasOne(cr => cr.RelatedConfig)
            .WithMany(c => c.TargetRelations)
            .HasForeignKey(cr => cr.RelatedConfigId)
            .OnDelete(DeleteBehavior.Restrict);

        // ConfigImages
        modelBuilder.Entity<ConfigImage>()
            .HasOne(ci => ci.Config)
            .WithMany(c => c.Images)
            .HasForeignKey(ci => ci.ConfigId)
            .OnDelete(DeleteBehavior.Cascade);

        // Cross-Domain: ReportPermissions
        modelBuilder.Entity<ReportPermission>()
            .HasKey(rp => new { rp.ReportId, rp.PermissionId });

        modelBuilder.Entity<ReportPermission>()
            .HasOne(rp => rp.Report)
            .WithMany()
            .HasForeignKey(rp => rp.ReportId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ReportPermission>()
            .HasOne(rp => rp.Permission)
            .WithMany()
            .HasForeignKey(rp => rp.PermissionId)
            .OnDelete(DeleteBehavior.Cascade);

        // Cross-Domain: ReportConfigs
        modelBuilder.Entity<ReportConfig>()
            .HasKey(rc => new { rc.ReportId, rc.ConfigId });

        modelBuilder.Entity<ReportConfig>()
            .HasOne(rc => rc.Report)
            .WithMany()
            .HasForeignKey(rc => rc.ReportId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ReportConfig>()
            .HasOne(rc => rc.Config)
            .WithMany()
            .HasForeignKey(rc => rc.ConfigId)
            .OnDelete(DeleteBehavior.Cascade);

        // Cross-Domain: ConfigPermissions
        modelBuilder.Entity<ConfigPermission>()
            .HasKey(cp => new { cp.ConfigId, cp.PermissionId });

        modelBuilder.Entity<ConfigPermission>()
            .HasOne(cp => cp.Config)
            .WithMany()
            .HasForeignKey(cp => cp.ConfigId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ConfigPermission>()
            .HasOne(cp => cp.Permission)
            .WithMany()
            .HasForeignKey(cp => cp.PermissionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
