import axios from 'axios';
import type {
  AuditLogItem,
  ConfigDetail,
  ConfigLinksResponse,
  ConfigSummary,
  ConfigTreeResponse,
  CreateConfigItemDto,
  CreatePermissionItemDto,
  CreatePermissionTreeNodeDto,
  CreateUserDto,
  DashboardStats,
  DiffResponse,
  FieldBankItem,
  GlobalSearchResponse,
  ImpactedConfigItem,
  ImpactedReportItem,
  ImportConfigRowDto,
  MultiReportDiffResponse,
  ParameterBankItem,
  PermissionItem,
  PermissionTreeNode,
  ReportDetail,
  SearchResultItem,
  Tag,
  TreeNode,
  UpdateConfigItemDto,
  UpdatePermissionItemDto,
  UpdatePermissionTreeNodeDto,
  UpdateUserDto,
  User,
  UserDto,
} from '../types';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authApi = {
  login: async (username: string, password: string): Promise<{ user: User }> => {
    const res = await api.post('/auth/login', { username, password });
    return { user: res.data };
  },
  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },
  me: async (): Promise<User | null> => {
    try {
      const res = await api.get<User>('/auth/me');
      return res.data;
    } catch {
      return null;
    }
  },
};

export const usersApi = {
  getAll: async (): Promise<UserDto[]> => {
    const res = await api.get<UserDto[]>('/users');
    return res.data;
  },
  create: async (data: CreateUserDto): Promise<UserDto> => {
    const res = await api.post<UserDto>('/users', data);
    return res.data;
  },
  update: async (id: number, data: UpdateUserDto): Promise<void> => {
    await api.put(`/users/${id}`, data);
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/users/${id}`);
  },
};

export const treeApi = {
  getTree: async (): Promise<TreeNode[]> => {
    const res = await api.get<TreeNode[]>('/tree');
    return res.data;
  },
  getNextReportCode: async (): Promise<string> => {
    const res = await api.get<{ nextCode: string }>('/tree/next-code');
    return res.data.nextCode;
  },
  createNode: async (data: {
    parentNodeId?: number | null;
    title: string;
    nodeType: 1 | 2;
    reportCode?: string;
    functionalDescription?: string;
    calculationFormula?: string;
  }): Promise<TreeNode> => {
    const res = await api.post<TreeNode>('/tree/node', data);
    return res.data;
  },
  updateNode: async (id: number, data: { title: string; reportCode?: string; parentNodeId?: number | null }): Promise<void> => {
    await api.put(`/tree/node/${id}`, data);
  },
  moveNode: async (id: number, direction: 'up' | 'down'): Promise<void> => {
    await api.post(`/tree/node/${id}/move?direction=${direction}`);
  },
  swapNodes: async (data: {
    sourceNodeId: number;
    targetNodeId: number;
    swapCodes?: boolean;
    swapPositions?: boolean;
  }): Promise<void> => {
    await api.post('/tree/swap', data);
  },
  deleteNode: async (id: number): Promise<void> => {
    await api.delete(`/tree/node/${id}`);
  },
};

export const reportsApi = {
  getById: async (id: number): Promise<ReportDetail> => {
    const res = await api.get<ReportDetail>(`/reports/${id}`);
    return res.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/reports/${id}`);
  },
  lock: async (id: number): Promise<{ success: boolean; sessionId: string; message: string }> => {
    const res = await api.post(`/reports/${id}/lock`);
    return res.data;
  },
  unlock: async (id: number, sessionId?: string, force = false): Promise<void> => {
    await api.post(`/reports/${id}/unlock`, null, {
      params: { sessionId, force },
    });
  },
  heartbeat: async (id: number, sessionId: string): Promise<void> => {
    await api.post(`/reports/${id}/heartbeat`, null, {
      params: { sessionId },
    });
  },
  verify: async (id: number): Promise<void> => {
    await api.post(`/reports/${id}/verify`);
  },
  update: async (id: number, data: Partial<ReportDetail>): Promise<void> => {
    await api.put(`/reports/${id}`, {
      title: data.title,
      functionalDescription: data.functionalDescription,
      calculationFormula: data.calculationFormula,
      sqlQuery: data.sqlQuery,
      fields: data.fields,
      parameters: data.parameters,
      tagIds: data.tags?.map((t) => t.tagId) || [],
    });
  },
};

export const fieldBankApi = {
  getAll: async (search?: string): Promise<FieldBankItem[]> => {
    const res = await api.get<FieldBankItem[]>('/fieldbank', {
      params: { search },
    });
    return res.data;
  },
  create: async (data: Partial<FieldBankItem>): Promise<FieldBankItem> => {
    const res = await api.post<FieldBankItem>('/fieldbank', data);
    return res.data;
  },
  update: async (id: number, data: Partial<FieldBankItem>): Promise<void> => {
    await api.put(`/fieldbank/${id}`, data);
  },
  delete: async (id: number, force = false): Promise<void> => {
    await api.delete(`/fieldbank/${id}`, {
      params: { force },
    });
  },
};

export const parameterBankApi = {
  getAll: async (search?: string): Promise<ParameterBankItem[]> => {
    const res = await api.get<ParameterBankItem[]>('/parameterbank', {
      params: { search },
    });
    return res.data;
  },
  create: async (data: Partial<ParameterBankItem>): Promise<ParameterBankItem> => {
    const res = await api.post<ParameterBankItem>('/parameterbank', data);
    return res.data;
  },
  update: async (id: number, data: Partial<ParameterBankItem>): Promise<void> => {
    await api.put(`/parameterbank/${id}`, data);
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/parameterbank/${id}`);
  },
};

export const tagsApi = {
  getAll: async (): Promise<Tag[]> => {
    const res = await api.get<Tag[]>('/tags');
    return res.data;
  },
  create: async (data: { tagName: string; colorHex?: string }): Promise<Tag> => {
    const res = await api.post<Tag>('/tags', data);
    return res.data;
  },
  update: async (id: number, data: { tagName: string; colorHex?: string }): Promise<void> => {
    await api.put(`/tags/${id}`, data);
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/tags/${id}`);
  },
};

export const searchApi = {
  search: async (params: {
    query?: string;
    fieldIds?: number[];
    matchAllFields: boolean;
    tagIds?: number[];
    nodeId?: number;
    status?: number;
  }): Promise<SearchResultItem[]> => {
    const res = await api.post<SearchResultItem[]>('/search', params);
    return res.data;
  },
  globalSearch: async (q: string, limit = 8): Promise<GlobalSearchResponse> => {
    const res = await api.get<GlobalSearchResponse>('/search/global', { params: { q, limit } });
    return res.data;
  },
};

export const linksApi = {
  getConfigLinks: async (configId: number): Promise<ConfigLinksResponse> => {
    const res = await api.get<ConfigLinksResponse>(`/links/config/${configId}`);
    return res.data;
  },
  linkPermissionToConfig: async (configId: number, targetId: number, note?: string): Promise<void> => {
    await api.post(`/links/config/${configId}/permissions`, { targetId, note });
  },
  unlinkPermissionFromConfig: async (configId: number, permissionId: number): Promise<void> => {
    await api.delete(`/links/config/${configId}/permissions/${permissionId}`);
  },
  linkReportToConfig: async (configId: number, targetId: number, note?: string): Promise<void> => {
    await api.post(`/links/config/${configId}/reports`, { targetId, note });
  },
  unlinkReportFromConfig: async (configId: number, reportId: number): Promise<void> => {
    await api.delete(`/links/config/${configId}/reports/${reportId}`);
  },
  getPermissionImpact: async (permissionId: number): Promise<{
    permissionId: number;
    impactedConfigs: ImpactedConfigItem[];
    impactedReports: ImpactedReportItem[];
  }> => {
    const res = await api.get(`/links/permission/${permissionId}/impact`);
    return res.data;
  },
};

export const auditApi = {
  getEntityHistory: async (entityName: 'Report' | 'Permission' | 'Config', entityId: number, limit = 50): Promise<AuditLogItem[]> => {
    const res = await api.get<AuditLogItem[]>(`/audit/entity/${entityName}/${entityId}`, { params: { limit } });
    return res.data;
  },
  getRecent: async (entityName?: string, limit = 50): Promise<AuditLogItem[]> => {
    const res = await api.get<AuditLogItem[]>('/audit/recent', { params: { entityName, limit } });
    return res.data;
  },
};

export const diffApi = {
  compare: async (reportAId: number, reportBId: number): Promise<DiffResponse> => {
    const res = await api.get<DiffResponse>('/diff', {
      params: { reportAId, reportBId },
    });
    return res.data;
  },
  compareMultiple: async (reportIds: number[]): Promise<MultiReportDiffResponse> => {
    const res = await api.post<MultiReportDiffResponse>('/diff/multi', { reportIds });
    return res.data;
  },
};

export const systemApi = {
  reset: async (): Promise<{ success: boolean; message: string }> => {
    const res = await api.post('/system/reset');
    return res.data;
  },
  resetModule: async (
    module: 'reports' | 'permissions' | 'configs' | 'all'
  ): Promise<{ success: boolean; module: string; message: string }> => {
    const res = await api.post(`/system/reset/${module}`);
    return res.data;
  },
};

export const permissionTreeApi = {
  getTree: async (): Promise<PermissionTreeNode[]> => {
    const res = await api.get<PermissionTreeNode[]>('/permissiontree');
    return res.data;
  },
  getNextResourceCode: async (parentNodeId?: number | null): Promise<string> => {
    const res = await api.get<{ nextCode: string }>('/permissiontree/next-resource-code', {
      params: { parentNodeId },
    });
    return res.data.nextCode;
  },
  createNode: async (data: CreatePermissionTreeNodeDto): Promise<PermissionTreeNode> => {
    const res = await api.post<PermissionTreeNode>('/permissiontree', data);
    return res.data;
  },
  updateNode: async (id: number, data: UpdatePermissionTreeNodeDto): Promise<void> => {
    await api.put(`/permissiontree/${id}`, data);
  },
  deleteNode: async (id: number): Promise<void> => {
    await api.delete(`/permissiontree/${id}`);
  },
  moveNode: async (id: number, targetParentId?: number | null): Promise<void> => {
    await api.post(`/permissiontree/${id}/move`, null, {
      params: { targetParentId },
    });
  },
};

export const permissionsApi = {
  getByNodeId: async (nodeId: number): Promise<PermissionItem[]> => {
    const res = await api.get<PermissionItem[]>(`/permissions/by-node/${nodeId}`);
    return res.data;
  },
  getById: async (id: number): Promise<PermissionItem> => {
    const res = await api.get<PermissionItem>(`/permissions/${id}`);
    return res.data;
  },
  getNextCode: async (): Promise<string> => {
    const res = await api.get<{ nextCode: string }>('/permissions/next-code');
    return res.data.nextCode;
  },
  create: async (data: CreatePermissionItemDto): Promise<PermissionItem> => {
    const res = await api.post<PermissionItem>('/permissions', data);
    return res.data;
  },
  update: async (id: number, data: UpdatePermissionItemDto): Promise<void> => {
    await api.put(`/permissions/${id}`, data);
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/permissions/${id}`);
  },
  move: async (id: number, targetNodeId: number): Promise<void> => {
    await api.post(`/permissions/${id}/move`, null, {
      params: { targetNodeId },
    });
  },
  lock: async (id: number): Promise<{ success: boolean; sessionId: string; message: string }> => {
    const res = await api.post(`/permissions/${id}/lock`);
    return res.data;
  },
  unlock: async (id: number, sessionId?: string, force = false): Promise<void> => {
    await api.post(`/permissions/${id}/unlock`, null, {
      params: { sessionId, force },
    });
  },
  heartbeat: async (id: number, sessionId: string): Promise<void> => {
    await api.post(`/permissions/${id}/heartbeat`, null, {
      params: { sessionId },
    });
  },
  verify: async (id: number): Promise<void> => {
    await api.post(`/permissions/${id}/verify`);
  },
};

export const dashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    const res = await api.get<DashboardStats>('/dashboard/stats');
    return res.data;
  },
};

export const configTreeApi = {
  getTree: async (): Promise<ConfigTreeResponse> => {
    const res = await api.get<ConfigTreeResponse>('/configtree');
    return res.data;
  },
  createNode: async (data: { parentNodeId?: number | null; title: string; description?: string }): Promise<{ success: boolean; nodeId: number; message: string }> => {
    const res = await api.post('/configtree', data);
    return res.data;
  },
  updateNode: async (id: number, data: { parentNodeId?: number | null; title: string; description?: string }): Promise<void> => {
    await api.put(`/configtree/${id}`, data);
  },
  deleteNode: async (id: number): Promise<void> => {
    await api.delete(`/configtree/${id}`);
  },
};

export const configsApi = {
  search: async (params?: {
    q?: string;
    code?: string;
    variableType?: string;
    isActive?: boolean;
    status?: number;
    nodeId?: number;
    effectLocation?: string;
    lockedOnly?: boolean;
  }): Promise<ConfigSummary[]> => {
    const res = await api.get<ConfigSummary[]>('/configs', { params });
    return res.data;
  },
  getById: async (id: number): Promise<ConfigDetail> => {
    const res = await api.get<ConfigDetail>(`/configs/${id}`);
    return res.data;
  },
  getNextCode: async (): Promise<string> => {
    const res = await api.get<{ nextCode: string }>('/configs/next-code');
    return res.data.nextCode;
  },
  create: async (data: CreateConfigItemDto): Promise<{ success: boolean; configId: number; code: string; message: string }> => {
    const res = await api.post('/configs', data);
    return res.data;
  },
  update: async (id: number, data: UpdateConfigItemDto): Promise<void> => {
    await api.put(`/configs/${id}`, data);
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/configs/${id}`);
  },
  lock: async (id: number): Promise<{ success: boolean; sessionId: string; message: string }> => {
    const res = await api.post(`/configs/${id}/lock`);
    return res.data;
  },
  unlock: async (id: number, sessionId?: string, force = false): Promise<void> => {
    await api.post(`/configs/${id}/unlock`, null, {
      params: { sessionId, force },
    });
  },
  heartbeat: async (id: number, sessionId: string): Promise<void> => {
    await api.post(`/configs/${id}/heartbeat`, null, {
      params: { sessionId },
    });
  },
  verify: async (id: number): Promise<void> => {
    await api.post(`/configs/${id}/verify`);
  },
  bulkMove: async (configIds: number[], targetNodeId: number, mode: 'add' | 'replace' = 'add'): Promise<{ success: boolean; count: number; message: string }> => {
    const res = await api.post('/configs/bulk-move', { configIds, targetNodeId, mode });
    return res.data;
  },
  bulkVerify: async (configIds: number[]): Promise<{ success: boolean; count: number; message: string }> => {
    const res = await api.post('/configs/bulk-verify', { configIds });
    return res.data;
  },
  bulkDelete: async (configIds: number[]): Promise<{ success: boolean; count: number; message: string }> => {
    const res = await api.post('/configs/bulk-delete', { configIds });
    return res.data;
  },
  importExcel: async (rows: ImportConfigRowDto[]): Promise<{ success: boolean; importedCount: number; skippedCount: number; message: string }> => {
    const res = await api.post('/configs/import', rows);
    return res.data;
  },
};


