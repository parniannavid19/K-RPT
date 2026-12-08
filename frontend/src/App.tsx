import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { TreeView } from './components/TreeView';
import { ReportDetailView } from './components/ReportDetailView';
import { SearchView } from './components/SearchView';
import { DiffView } from './components/DiffView';
import { FieldBankModal } from './components/FieldBankModal';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { PermissionTreeView } from './components/PermissionTreeView';
import { PermissionDetailView } from './components/PermissionDetailView';
import { StatusDashboard } from './components/StatusDashboard';
import { ConfigTreeView } from './components/ConfigTreeView';
import { ConfigDetailView } from './components/ConfigDetailView';
import { ConfigSearchView } from './components/ConfigSearchView';
import { ConfigExcelModal } from './components/ConfigExcelModal';
import { ConfigDuplicateModal } from './components/ConfigDuplicateModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { LoginPage } from './components/LoginPage';
import { ToastProvider, useToast } from './components/Toast';
import type {
  ConfigDetail,
  ConfigSummary,
  ConfigTreeNode,
  PermissionItem,
  PermissionTreeNode,
  ReportDetail,
  SystemDomain,
  TreeNode,
  User,
} from './types';
import {
  authApi,
  configTreeApi,
  configsApi,
  permissionTreeApi,
  permissionsApi,
  reportsApi,
  treeApi,
} from './api/client';
import * as signalR from '@microsoft/signalr';

function MainApp() {
  const { showToast } = useToast();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  // بخش فعال سامانه: داشبورد وضعیت (dashboard) | گزارش‌ها (reports) | دسترسی‌ها (permissions) | کانفیگ‌ها (configs)
  const [activeDomain, setActiveDomain] = useState<SystemDomain>('dashboard');

  // استیت‌های دامنه گزارش‌ها
  const [activeTab, setActiveTab] = useState<'detail' | 'search' | 'diff'>('detail');
  const [treeNodes, setTreeNodes] = useState<TreeNode[]>([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [reportDetail, setReportDetail] = useState<ReportDetail | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [isFieldBankOpen, setIsFieldBankOpen] = useState(false);
  const [isAdminSettingsOpen, setIsAdminSettingsOpen] = useState(false);
  const [compareReportA, setCompareReportA] = useState<number | null>(null);
  const [compareReportB, setCompareReportB] = useState<number | null>(null);
  const [fieldBankVersion, setFieldBankVersion] = useState(0);

  // استیت‌های دامنه دسترسی‌ها
  const [permissionNodes, setPermissionNodes] = useState<PermissionTreeNode[]>([]);
  const [permissionTreeLoading, setPermissionTreeLoading] = useState(false);
  const [selectedPermissionId, setSelectedPermissionId] = useState<number | null>(null);
  const [permissionDetail, setPermissionDetail] = useState<PermissionItem | null>(null);
  const [permissionLoading, setPermissionLoading] = useState(false);

  // استیت‌های دامنه کانفیگ‌ها
  const [configTab, setConfigTab] = useState<'detail' | 'search'>('detail');
  const [configTreeNodes, setConfigTreeNodes] = useState<ConfigTreeNode[]>([]);
  const [unassignedConfigs, setUnassignedConfigs] = useState<ConfigSummary[]>([]);
  const [allConfigsList, setAllConfigsList] = useState<ConfigSummary[]>([]);
  const [configTreeLoading, setConfigTreeLoading] = useState(false);
  const [selectedConfigId, setSelectedConfigId] = useState<number | null>(null);
  const [configDetail, setConfigDetail] = useState<ConfigDetail | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [isCreatingNewConfig, setIsCreatingNewConfig] = useState(false);
  const [defaultConfigModuleId, setDefaultConfigModuleId] = useState<number | undefined>(undefined);
  const [isConfigExcelOpen, setIsConfigExcelOpen] = useState(false);
  const [isConfigDuplicateOpen, setIsConfigDuplicateOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);

  // بررسی نشست فعال از طریق کوکی HttpOnly و پاکسازی مقادیر قدیمی از localStorage
  useEffect(() => {
    localStorage.removeItem('krpt_token');
    localStorage.removeItem('krpt_user');
    authApi
      .me()
      .then((user) => {
        setCurrentUser(user);
      })
      .catch(() => {
        setCurrentUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  // ۱. بارگذاری درخت گزارش‌ها
  const loadTree = async () => {
    setTreeLoading(true);
    try {
      const data = await treeApi.getTree();
      setTreeNodes(data);

      if (!selectedReportId) {
        const findFirstReport = (list: TreeNode[]): number | null => {
          for (const item of list) {
            if (item.reportId) return item.reportId;
            if (item.children) {
              const found = findFirstReport(item.children);
              if (found) return found;
            }
          }
          return null;
        };
        const firstId = findFirstReport(data);
        if (firstId) {
          setSelectedReportId(firstId);
        }
      }
    } catch (err) {
      console.error('خطا در بارگذاری درخت گزارش‌ها:', err);
    } finally {
      setTreeLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadTree();
    }
  }, [currentUser]);

  // بارگذاری شناسنامه گزارش انتخاب‌شده
  const loadReport = async (id: number) => {
    setReportLoading(true);
    try {
      const data = await reportsApi.getById(id);
      setReportDetail(data);
    } catch (err) {
      console.error('خطا در دریافت شناسنامه گزارش:', err);
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    if (selectedReportId) {
      loadReport(selectedReportId);
    }
  }, [selectedReportId]);

  // ۲. بارگذاری درخت دسترسی‌ها
  const loadPermissionTree = async () => {
    setPermissionTreeLoading(true);
    try {
      const data = await permissionTreeApi.getTree();
      setPermissionNodes(data);

      if (!selectedPermissionId) {
        const findFirstPerm = (list: PermissionTreeNode[]): number | null => {
          for (const item of list) {
            if (item.permissions && item.permissions.length > 0) {
              return item.permissions[0].permissionId;
            }
            if (item.children) {
              const found = findFirstPerm(item.children);
              if (found) return found;
            }
          }
          return null;
        };
        const firstId = findFirstPerm(data);
        if (firstId) {
          setSelectedPermissionId(firstId);
        }
      }
    } catch (err) {
      console.error('خطا در بارگذاری درخت دسترسی‌ها:', err);
    } finally {
      setPermissionTreeLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser && activeDomain === 'permissions') {
      loadPermissionTree();
    }
  }, [activeDomain, currentUser]);

  // بارگذاری شناسنامه دسترسی انتخاب‌شده
  const loadPermission = async (id: number) => {
    setPermissionLoading(true);
    try {
      const data = await permissionsApi.getById(id);
      setPermissionDetail(data);
    } catch (err) {
      console.error('خطا در دریافت شناسنامه دسترسی:', err);
    } finally {
      setPermissionLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPermissionId) {
      loadPermission(selectedPermissionId);
    }
  }, [selectedPermissionId]);

  // ۳. بارگذاری درخت و لیست کانفیگ‌ها
  const loadConfigTree = async () => {
    setConfigTreeLoading(true);
    try {
      const [treeRes, allRes] = await Promise.all([
        configTreeApi.getTree(),
        configsApi.search(),
      ]);
      setConfigTreeNodes(treeRes.nodes);
      setUnassignedConfigs(treeRes.unassignedConfigs);
      setAllConfigsList(allRes);
    } catch (err) {
      console.error('خطا در بارگذاری درخت کانفیگ‌ها:', err);
    } finally {
      setConfigTreeLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser && activeDomain === 'configs') {
      loadConfigTree();
    }
  }, [activeDomain, currentUser]);

  const loadConfigDetail = async (id: number) => {
    setConfigLoading(true);
    try {
      const data = await configsApi.getById(id);
      setConfigDetail(data);
    } catch (err) {
      console.error('خطا در دریافت شناسنامه کانفیگ:', err);
    } finally {
      setConfigLoading(false);
    }
  };

  useEffect(() => {
    if (selectedConfigId && !isCreatingNewConfig) {
      loadConfigDetail(selectedConfigId);
    }
  }, [selectedConfigId, isCreatingNewConfig]);

  // کلیدهای میانبر سراسری: Ctrl+K برای جستجوی سراسری و Esc برای بستن پنجره‌های شناور
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (isGlobalSearchOpen) setIsGlobalSearchOpen(false);
        if (isFieldBankOpen) setIsFieldBankOpen(false);
        if (isAdminSettingsOpen) setIsAdminSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isFieldBankOpen, isAdminSettingsOpen, isGlobalSearchOpen]);

  // اتصال به SignalR برای همگام‌سازی لحظه‌ای گزارش‌ها، دسترسی‌ها و کانفیگ‌ها (صرفاً پس از ورود)
  useEffect(() => {
    if (!currentUser) return;
    const connection = new signalR.HubConnectionBuilder()
      .withUrl('/hubs/lock')
      .withAutomaticReconnect()
      .build();

    connection
      .start()
      .then(() => {
        // رخدادهای قفل و تایید گزارش‌ها
        connection.on('ReportLockChanged', (data) => {
          loadTree();
          if (selectedReportId === data.reportId) {
            loadReport(data.reportId);
          }
        });

        connection.on('ReportVerified', (data) => {
          loadTree();
          if (selectedReportId === data.reportId) {
            loadReport(data.reportId);
          }
        });

        connection.on('ReportDeleted', (reportId) => {
          loadTree();
          if (selectedReportId === reportId) {
            setSelectedReportId(null);
            setReportDetail(null);
          }
        });

        connection.on('FieldBankChanged', () => {
          setFieldBankVersion((v) => v + 1);
          if (selectedReportId) {
            loadReport(selectedReportId);
          }
        });

        // رخدادهای قفل و تایید دسترسی‌ها
        connection.on('PermissionLockChanged', (data) => {
          loadPermissionTree();
          if (selectedPermissionId === data.permissionId) {
            loadPermission(data.permissionId);
          }
        });

        connection.on('PermissionVerified', (data) => {
          loadPermissionTree();
          if (selectedPermissionId === data.permissionId) {
            loadPermission(data.permissionId);
          }
        });

        connection.on('PermissionDeleted', (permissionId) => {
          loadPermissionTree();
          if (selectedPermissionId === permissionId) {
            setSelectedPermissionId(null);
            setPermissionDetail(null);
          }
        });

        // رخدادهای قفل و تایید کانفیگ‌ها
        connection.on('ConfigLockChanged', (data) => {
          loadConfigTree();
          if (selectedConfigId === data.configId) {
            loadConfigDetail(data.configId);
          }
        });

        connection.on('ConfigVerified', (data) => {
          loadConfigTree();
          if (selectedConfigId === data.configId) {
            loadConfigDetail(data.configId);
          }
        });
      })
      .catch((err) => console.log('SignalR Connection Error:', err));

    return () => {
      connection.stop();
    };
  }, [currentUser, selectedReportId, selectedPermissionId, selectedConfigId]);

  const handleSelectReport = (id: number) => {
    setSelectedReportId(id);
    setActiveDomain('reports');
    setActiveTab('detail');
  };

  const handleJumpToPermission = (id: number) => {
    setSelectedPermissionId(id);
    setActiveDomain('permissions');
    loadPermissionTree();
  };

  const handleJumpToConfig = (id: number) => {
    setIsCreatingNewConfig(false);
    setSelectedConfigId(id);
    setActiveDomain('configs');
    setConfigTab('detail');
    loadConfigTree();
  };

  const handleCompareWith = (targetId: number) => {
    if (selectedReportId) {
      setCompareReportA(selectedReportId);
      setCompareReportB(targetId);
      setActiveTab('diff');
    }
  };

  // محاسبه نام ماژول والد برای نمایش در Breadcrumb گزارش
  const getParentModuleTitle = (reportId: number | null): string => {
    if (!reportId) return 'ماژول سیستم';
    for (const root of treeNodes) {
      if (root.children && root.children.some((c) => c.reportId === reportId)) {
        return root.title;
      }
    }
    return 'ماژول سیستم';
  };

  // نمایش صفحه انتظار کوتاه هنگام بررسی نشست فعال
  if (authChecking) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 gap-3 text-slate-500">
        <div className="w-10 h-10 rounded-2xl bg-blue-600/10 border border-blue-200 flex items-center justify-center animate-pulse">
          <div className="w-4 h-4 rounded-full bg-blue-600" />
        </div>
        <span className="text-xs font-bold">در حال بررسی نشست کاربری...</span>
      </div>
    );
  }

  // در صورت عدم احراز هویت، صرفاً صفحه ورود نمایش داده می‌شود
  if (!currentUser) {
    return (
      <LoginPage
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setActiveDomain('dashboard');
          showToast(`خوش آمدید، ${user.fullName}`, 'success');
        }}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-800 overflow-hidden">
      {/* هدر بالایی با سوئیچر بخش‌های سامانه و دکمه تنظیمات ادمین */}
      <Header
        currentUser={currentUser}
        onUserChange={(u) => {
          setCurrentUser(u);
          if (u) showToast(`خوش آمدید، ${u.fullName}`, 'info');
        }}
        onOpenFieldBank={() => setIsFieldBankOpen(true)}
        onOpenAdminSettings={() => setIsAdminSettingsOpen(true)}
        onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
        activeDomain={activeDomain}
        setActiveDomain={(domain) => {
          setActiveDomain(domain);
          if (domain === 'permissions') {
            loadPermissionTree();
          } else if (domain === 'configs') {
            loadConfigTree();
          }
        }}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        configTab={configTab}
        setConfigTab={setConfigTab}
      />

      {/* بدنه اصلی برنامه بر اساس دامنه انتخاب‌شده */}
      <div className="flex-1 flex overflow-hidden">
        {activeDomain === 'dashboard' ? (
          <StatusDashboard
            onNavigateDomain={(domain) => setActiveDomain(domain)}
            currentUser={currentUser}
            onOpenFieldBank={() => setIsFieldBankOpen(true)}
            onOpenAdminSettings={() => setIsAdminSettingsOpen(true)}
          />
        ) : activeDomain === 'reports' ? (
          <>
            {/* درخت ماژول‌ها و گزارش‌ها */}
            <TreeView
              nodes={treeNodes}
              selectedReportId={selectedReportId}
              onSelectReport={handleSelectReport}
              isLoading={treeLoading}
              currentUser={currentUser}
              onTreeChange={loadTree}
            />

            {/* ناحیه محتوای گزارش‌ها بر اساس تب فعال */}
            <main className="flex-1 flex overflow-hidden bg-slate-100/40">
              {activeTab === 'detail' && (
                <ReportDetailView
                  report={reportDetail}
                  currentUser={currentUser}
                  onRefresh={() => selectedReportId && loadReport(selectedReportId)}
                  onCompareWith={handleCompareWith}
                  isLoading={reportLoading}
                  moduleTitle={getParentModuleTitle(selectedReportId)}
                  fieldBankVersion={fieldBankVersion}
                />
              )}

              {activeTab === 'search' && (
                <SearchView onSelectReport={handleSelectReport} fieldBankVersion={fieldBankVersion} />
              )}

              {activeTab === 'diff' && (
                <DiffView
                  initialReportAId={compareReportA || selectedReportId}
                  initialReportBId={compareReportB}
                  fieldBankVersion={fieldBankVersion}
                />
              )}
            </main>
          </>
        ) : activeDomain === 'configs' ? (
          <>
            {/* درخت ماژول‌ها و کانفیگ‌ها */}
            <ConfigTreeView
              nodes={configTreeNodes}
              unassignedConfigs={unassignedConfigs}
              selectedConfigId={selectedConfigId}
              onSelectConfig={(id) => {
                setIsCreatingNewConfig(false);
                setSelectedConfigId(id);
                setConfigTab('detail');
              }}
              onCreateNewConfig={(modId) => {
                setDefaultConfigModuleId(modId);
                setIsCreatingNewConfig(true);
                setConfigTab('detail');
              }}
              onOpenExcelModal={() => setIsConfigExcelOpen(true)}
              onOpenDuplicateModal={() => setIsConfigDuplicateOpen(true)}
              isLoading={configTreeLoading}
              currentUser={currentUser}
              onTreeChange={loadConfigTree}
            />

            {/* ناحیه محتوای کانفیگ‌ها بر اساس تب فعال */}
            <main className="flex-1 flex overflow-hidden bg-slate-100/40">
              {configTab === 'detail' ? (
                <ConfigDetailView
                  config={configDetail}
                  isCreatingNew={isCreatingNewConfig}
                  defaultModuleId={defaultConfigModuleId}
                  treeNodes={configTreeNodes}
                  allConfigs={allConfigsList}
                  currentUser={currentUser}
                  isLoading={configLoading}
                  onRefresh={() => {
                    if (selectedConfigId) loadConfigDetail(selectedConfigId);
                    loadConfigTree();
                  }}
                  onCreated={(newId) => {
                    setIsCreatingNewConfig(false);
                    setSelectedConfigId(newId);
                    loadConfigTree();
                  }}
                  onCancelCreate={() => setIsCreatingNewConfig(false)}
                  onDeleted={() => {
                    setSelectedConfigId(null);
                    setConfigDetail(null);
                    loadConfigTree();
                  }}
                  onSelectConfig={(id) => {
                    setIsCreatingNewConfig(false);
                    setSelectedConfigId(id);
                  }}
                  onJumpToReport={handleSelectReport}
                  onJumpToPermission={handleJumpToPermission}
                />
              ) : (
                <ConfigSearchView
                  treeNodes={configTreeNodes}
                  currentUser={currentUser}
                  onSelectConfig={(id) => {
                    setIsCreatingNewConfig(false);
                    setSelectedConfigId(id);
                    setConfigTab('detail');
                  }}
                  onDataChanged={loadConfigTree}
                />
              )}
            </main>
          </>
        ) : (
          <>
            {/* درخت ماژول‌ها و دسترسی‌ها */}
            <PermissionTreeView
              nodes={permissionNodes}
              selectedPermissionId={selectedPermissionId}
              onSelectPermission={(id) => setSelectedPermissionId(id)}
              isLoading={permissionTreeLoading}
              currentUser={currentUser}
              onTreeChange={loadPermissionTree}
            />

            {/* شناسنامه دسترسی */}
            <main className="flex-1 flex overflow-hidden bg-slate-100/40">
              <PermissionDetailView
                permission={permissionDetail}
                treeNodes={permissionNodes}
                currentUser={currentUser}
                onRefresh={() => {
                  if (selectedPermissionId) loadPermission(selectedPermissionId);
                  loadPermissionTree();
                }}
                onDeleted={() => {
                  setSelectedPermissionId(null);
                  setPermissionDetail(null);
                  loadPermissionTree();
                }}
                onJumpToConfig={handleJumpToConfig}
                isLoading={permissionLoading}
              />
            </main>
          </>
        )}
      </div>

      {/* مدال بانک مرکزی فیلدها */}
      <FieldBankModal
        isOpen={isFieldBankOpen}
        onClose={() => setIsFieldBankOpen(false)}
        currentUser={currentUser}
        onFieldUpdated={() => {
          setFieldBankVersion((v) => v + 1);
          if (selectedReportId) {
            loadReport(selectedReportId);
          }
        }}
      />

      {/* مدال جستجوی سراسری واحد (Ctrl+K) */}
      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={() => setIsGlobalSearchOpen(false)}
        onJumpToReport={handleSelectReport}
        onJumpToPermission={handleJumpToPermission}
        onJumpToConfig={handleJumpToConfig}
      />

      {/* مدال ورود/خروج اکسل کانفیگ‌ها */}
      <ConfigExcelModal
        isOpen={isConfigExcelOpen}
        onClose={() => setIsConfigExcelOpen(false)}
        allConfigs={allConfigsList}
        onImportSuccess={loadConfigTree}
      />

      {/* مدال تشخیص کانفیگ‌های تکراری */}
      <ConfigDuplicateModal
        isOpen={isConfigDuplicateOpen}
        onClose={() => setIsConfigDuplicateOpen(false)}
        allConfigs={allConfigsList}
        canDelete={Boolean(currentUser && (currentUser.roleId === 2 || currentUser.roleId === 3))}
        onSelectConfig={(id) => {
          setIsCreatingNewConfig(false);
          setSelectedConfigId(id);
          setConfigTab('detail');
        }}
        onDeleted={loadConfigTree}
      />

      {/* مدال تنظیمات سیستم و مدیریت کاربران (فقط ادمین) */}
      <AdminSettingsModal
        isOpen={isAdminSettingsOpen}
        onClose={() => setIsAdminSettingsOpen(false)}
        currentUser={currentUser}
        onSystemReset={() => {
          setSelectedReportId(null);
          setReportDetail(null);
          setSelectedPermissionId(null);
          setPermissionDetail(null);
          setSelectedConfigId(null);
          setConfigDetail(null);
          setIsCreatingNewConfig(false);
          loadTree();
          loadPermissionTree();
          loadConfigTree();
        }}
      />
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <MainApp />
    </ToastProvider>
  );
}

export default App;
