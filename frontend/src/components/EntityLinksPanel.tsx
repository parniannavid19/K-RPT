import React, { useEffect, useState } from 'react';
import type { ConfigLinksResponse, GlobalSearchItem, ImpactedConfigItem, User } from '../types';
import { linksApi, searchApi } from '../api/client';
import { useToast } from './Toast';
import {
  ArrowLeft,
  BarChart3,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';

interface EntityLinksPanelProps {
  mode: 'config' | 'permission';
  entityId: number;
  currentUser: User | null;
  onJumpToReport?: (reportId: number) => void;
  onJumpToPermission?: (permissionId: number) => void;
  onJumpToConfig?: (configId: number) => void;
}

export const EntityLinksPanel: React.FC<EntityLinksPanelProps> = ({
  mode,
  entityId,
  currentUser,
  onJumpToReport,
  onJumpToPermission,
  onJumpToConfig,
}) => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [configLinks, setConfigLinks] = useState<ConfigLinksResponse | null>(null);
  const [impactedConfigs, setImpactedConfigs] = useState<ImpactedConfigItem[]>([]);

  // مودال جستجو و اتصال در بخش کانفیگ‌ها
  const [addingType, setAddingType] = useState<'permission' | 'report' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalSearchItem[]>([]);
  const [searching, setSearching] = useState(false);

  const canManage = currentUser && (currentUser.roleId === 2 || currentUser.roleId === 3);

  const loadLinks = async () => {
    setLoading(true);
    try {
      if (mode === 'config') {
        const res = await linksApi.getConfigLinks(entityId);
        setConfigLinks(res);
      } else {
        const res = await linksApi.getPermissionImpact(entityId);
        setImpactedConfigs(res.impactedConfigs || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLinks();
  }, [mode, entityId]);

  useEffect(() => {
    if (!addingType || !searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchApi.globalSearch(searchQuery.trim(), 12);
        setSearchResults(addingType === 'permission' ? res.permissions : res.reports);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [addingType, searchQuery]);

  const handleAddLink = async (targetId: number) => {
    try {
      if (addingType === 'permission') {
        await linksApi.linkPermissionToConfig(entityId, targetId);
        showToast('دسترسی با موفقیت به کانفیگ متصل شد.', 'success');
      } else if (addingType === 'report') {
        await linksApi.linkReportToConfig(entityId, targetId);
        showToast('گزارش با موفقیت به کانفیگ متصل شد.', 'success');
      }
      setAddingType(null);
      setSearchQuery('');
      loadLinks();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در ثبت ارتباط', 'error');
    }
  };

  const handleRemoveLink = async (type: 'permission' | 'report', targetId: number) => {
    try {
      if (type === 'permission') {
        await linksApi.unlinkPermissionFromConfig(entityId, targetId);
      } else {
        await linksApi.unlinkReportFromConfig(entityId, targetId);
      }
      showToast('ارتباط حذف شد.', 'info');
      loadLinks();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در حذف ارتباط', 'error');
    }
  };

  // نمای معکوس در شناسنامه دسترسی: کدام کانفیگ‌ها به این دسترسی متصلند؟
  if (mode === 'permission') {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black text-slate-800 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-violet-600" />
            <span>تحلیل اثرگذاری: کانفیگ‌های مرتبط با این دسترسی</span>
          </h3>
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg bg-violet-50 text-violet-700 border border-violet-100">
            {impactedConfigs.length} کانفیگ
          </span>
        </div>

        {loading ? (
          <div className="h-12 bg-slate-100 rounded-xl animate-shimmer" />
        ) : impactedConfigs.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
            هنوز هیچ کانفیگی به این دسترسی متصل نشده است. (اتصال از طریق شناسنامه کانفیگ‌ها انجام می‌شود)
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {impactedConfigs.map((cfg) => (
              <button
                key={cfg.configId}
                type="button"
                onClick={() => onJumpToConfig?.(cfg.configId)}
                className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5 text-violet-600" />
                <span className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded">#{cfg.code}</span>
                <span>{cfg.nameFa}</span>
                <ArrowLeft className="w-3.5 h-3.5 text-violet-500" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // نمای اصلی در شناسنامه کانفیگ: اتصال دسترسی‌ها و گزارش‌های مرتبط به این کانفیگ
  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Link2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black text-slate-900">ماتریس ارتباطات بین‌ماژولی کانفیگ (دسترسی‌ها و گزارش‌های مرتبط)</h3>
            <p className="text-[11px] text-slate-500">تعیین دسترسی‌ها و گزارش‌هایی که با این کانفیگ در ارتباط هستند</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-24 bg-slate-100 rounded-2xl animate-shimmer" />
          <div className="h-24 bg-slate-100 rounded-2xl animate-shimmer" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* دسترسی‌های مرتبط با کانفیگ */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/40 border border-emerald-200/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-600" />
                <span>دسترسی‌های مرتبط ({configLinks?.permissions.length ?? 0})</span>
              </span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setAddingType('permission');
                    setSearchQuery('');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>اتصال دسترسی</span>
                </button>
              )}
            </div>

            {configLinks?.permissions.length ? (
              <div className="space-y-1.5">
                {configLinks.permissions.map((p) => (
                  <div
                    key={p.permissionId}
                    className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-emerald-100 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToPermission?.(p.permissionId)}
                      className="text-right min-w-0 flex-1 hover:text-emerald-700 font-bold text-slate-800 truncate cursor-pointer"
                    >
                      {p.persianName}
                      {p.nodeTitle && <span className="text-[10px] text-slate-500 font-normal mr-1.5">({p.nodeTitle})</span>}
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLink('permission', p.permissionId)}
                        aria-label="حذف ارتباط دسترسی"
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">دسترسی مرتبطی برای این کانفیگ ثبت نشده است.</p>
            )}
          </div>

          {/* گزارش‌های مرتبط با کانفیگ */}
          <div className="p-3.5 rounded-2xl bg-blue-50/40 border border-blue-200/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-blue-900 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                <span>گزارش‌های مرتبط ({configLinks?.reports.length ?? 0})</span>
              </span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setAddingType('report');
                    setSearchQuery('');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>اتصال گزارش</span>
                </button>
              )}
            </div>

            {configLinks?.reports.length ? (
              <div className="space-y-1.5">
                {configLinks.reports.map((r) => (
                  <div
                    key={r.reportId}
                    className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-blue-100 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToReport?.(r.reportId)}
                      className="text-right min-w-0 flex-1 hover:text-blue-700 font-bold text-slate-800 truncate cursor-pointer flex items-center gap-1.5"
                    >
                      <span className="font-mono text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded shrink-0">
                        #{r.reportCode}
                      </span>
                      <span className="truncate">{r.title}</span>
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLink('report', r.reportId)}
                        aria-label="حذف ارتباط گزارش"
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">گزارش مرتبطی برای این کانفیگ ثبت نشده است.</p>
            )}
          </div>
        </div>
      )}

      {/* مودال جستجو و اتصال دسترسی یا گزارش به کانفیگ */}
      {addingType && (
        <div
          onClick={() => setAddingType(null)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <h4 className="text-xs font-black text-slate-800">
                {addingType === 'permission' ? 'جستجو و اتصال دسترسی به کانفیگ' : 'جستجو و اتصال گزارش به کانفیگ'}
              </h4>
              <button onClick={() => setAddingType(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="نام فارسی، انگلیسی یا کد را تایپ کنید..."
                  className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1">
                {searching ? (
                  <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>در حال جستجو...</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    {searchQuery.trim() ? 'موردی یافت نشد.' : 'عبارت جستجو را وارد کنید.'}
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleAddLink(item.id)}
                      className="w-full text-right p-2.5 rounded-xl hover:bg-blue-50 border border-slate-100 flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-800 truncate">{item.title}</div>
                        {item.subtitle && <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>}
                      </div>
                      <span className="font-mono text-[10px] bg-slate-100 px-2 py-0.5 rounded shrink-0">#{item.code}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
