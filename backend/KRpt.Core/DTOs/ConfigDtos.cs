using KRpt.Core.Enums;

namespace KRpt.Core.DTOs;

public class ConfigTreeNodeDto
{
    public int NodeId { get; set; }
    public int? ParentNodeId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int SortOrder { get; set; }
    public int DirectConfigsCount { get; set; }
    public int TotalConfigsCount { get; set; }
    public int VerifiedCount { get; set; }
    public int UnderReviewCount { get; set; }
    public int PendingCount { get; set; }
    public int LockedCount { get; set; }
    public List<ConfigTreeNodeDto> Children { get; set; } = new();
    public List<ConfigSummaryDto> Configs { get; set; } = new();
}

public class ConfigTreeResponseDto
{
    public List<ConfigTreeNodeDto> Nodes { get; set; } = new();
    public List<ConfigSummaryDto> UnassignedConfigs { get; set; } = new();
}

public class ConfigSummaryDto
{
    public int ConfigId { get; set; }
    public string Code { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public string NameFa { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string VariableType { get; set; } = "string";
    public string? DefaultValue { get; set; }
    public string? EffectLocation { get; set; }
    public ReportStatus Status { get; set; }
    public bool IsLocked { get; set; }
    public int? LockedByUserId { get; set; }
    public string? LockedByUserName { get; set; }
    public List<int> ModuleIds { get; set; } = new();
    public List<string> ModuleNames { get; set; } = new();
    public int ImagesCount { get; set; }
    public int RelatedCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class ConfigDetailDto
{
    public int ConfigId { get; set; }
    public string Code { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public string NameFa { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? DescriptionFa { get; set; }
    public string? DescriptionEn { get; set; }
    public string VariableType { get; set; } = "string";
    public string? DefaultValue { get; set; }
    public string? EffectLocation { get; set; }
    public ReportStatus Status { get; set; }
    public int? VerifiedByUserId { get; set; }
    public string? VerifiedByUserName { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public bool IsLocked { get; set; }
    public int? LockedByUserId { get; set; }
    public string? LockedByUserName { get; set; }
    public DateTime? LockedAt { get; set; }
    public Guid? LockSessionId { get; set; }
    public int ViewsCount { get; set; }
    public List<int> ModuleIds { get; set; } = new();
    public List<string> ModuleNames { get; set; } = new();
    public List<int> RelatedConfigIds { get; set; } = new();
    public List<RelatedConfigBriefDto> RelatedConfigs { get; set; } = new();
    public List<string> Images { get; set; } = new();
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class RelatedConfigBriefDto
{
    public int ConfigId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string NameFa { get; set; } = string.Empty;
    public string? NameEn { get; set; }
}

public class CreateConfigTreeNodeDto
{
    public int? ParentNodeId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class UpdateConfigTreeNodeDto
{
    public int? ParentNodeId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class CreateConfigItemDto
{
    public string? Code { get; set; }
    public bool IsActive { get; set; } = true;
    public string NameFa { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? DescriptionFa { get; set; }
    public string? DescriptionEn { get; set; }
    public string VariableType { get; set; } = "string";
    public string? DefaultValue { get; set; }
    public string? EffectLocation { get; set; }
    public List<int>? ModuleIds { get; set; }
    public List<int>? RelatedConfigIds { get; set; }
    public List<string>? Images { get; set; }
}

public class UpdateConfigItemDto
{
    public string Code { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public string NameFa { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? DescriptionFa { get; set; }
    public string? DescriptionEn { get; set; }
    public string VariableType { get; set; } = "string";
    public string? DefaultValue { get; set; }
    public string? EffectLocation { get; set; }
    public List<int>? ModuleIds { get; set; }
    public List<int>? RelatedConfigIds { get; set; }
    public List<string>? Images { get; set; }
}

public class BulkMoveConfigsDto
{
    public List<int> ConfigIds { get; set; } = new();
    public int TargetNodeId { get; set; }
    public string Mode { get; set; } = "add"; // "add" or "replace"
}

public class BulkConfigIdsDto
{
    public List<int> ConfigIds { get; set; } = new();
}

public class ImportConfigRowDto
{
    public string? Code { get; set; }
    public string NameFa { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? DescriptionFa { get; set; }
    public string? DescriptionEn { get; set; }
    public string? VariableType { get; set; }
    public string? DefaultValue { get; set; }
    public string? EffectLocation { get; set; }
    public bool? IsActive { get; set; }
    public string? ModuleName { get; set; }
}
