import React, { useEffect, useMemo, useState } from 'react';
import type { ConfigSummary, ConfigTreeNode, User } from '../types';
import { configsApi } from '../api/client';
import { useToast } from './Toast';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  FolderInput,
  Lock,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';

interface ConfigSearchViewProps {
  treeNodes: ConfigTreeNode[];
  currentUser: User | null;
  onSelectConfig: (id: number) => void;
  onDataChanged: () => void;
}

export const ConfigSearchView: React.FC<ConfigSearchViewProps> = ({
  treeNodes,
  currentUser,
  onSelectConfig,
  onDataChanged,
}) => {
  const { showToast } = useToast();
  const [results, setResults] = useState<ConfigSummary[]>([]);
  const [loading, setLoading] = useState(false);

  // فیلترها
  const [q, setQ] = useState('');
  const [code, setCode] = useState('');
  const [variableType, setVariableType] = useState('all');
  const [isActiveFilter, setIsActiveFilter] = useState<'all' | 'true' | 'false'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [nodeIdFilter, setNodeIdFilter] = useState<string>('all');
  const [effectLocation, setEffectLocation] = useState('');
  const [lockedOnly, setLockedOnly] = useState(false);

  // صفحه‌بندی و انتخاب گروهی
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkTargetNodeId, setBulkTargetNodeId] = useState<string>('');
  const [bulkMode, setBulkMode] = useState<'add' | 'replace'>('add');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const canManage = currentUser && (currentUser.roleId === 2 || currentUser.roleId === 3);

  const flatModules = useMemo(() => {
    const list: { nodeId: number; title: string; depth: number }[] = [];
    const walk = (items: ConfigTreeNode[], depth = 0) => {
      for (const item of items) {
        list.push({ nodeId: item.nodeId, title: item.title, depth });
        if (item.children?.length) walk(item.children, depth + 1);
      }
    };
    walk(treeNodes);
    return list;
  }, [treeNodes]);

  const executeSearch = async () => {
    setLoading(true);
    try {
      const data = await configsApi.search({
        q: q.trim() || undefined,
        code: code.trim() || undefined,
        variableType: variableType !== 'all' ? variableType : undefined,
        isActive: isActiveFilter === 'all' ? undefined : isActiveFilter === 'true',
        status: statusFilter === 'all' ? undefined : Number(statusFilter),
        nodeId: nodeIdFilter === 'all' ? undefined : Number(nodeIdFilter),
        effectLocation: effectLocation.trim() || undefined,
        lockedOnly: lockedOnly || undefined,
      });
      setResults(data);
      setPage(1);
      setSelectedIds([]);
    } catch {
      showToast('خطا در جستجوی کانفیگ‌ها', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    executeSearch();
  }, [variableType, isActiveFilter, statusFilter, nodeIdFilter, lockedOnly]);

  const handleResetFilters = () => {
    setQ('');
    setCode('');
    setVariableType('all');
    setIsActiveFilter('all');
    setStatusFilter('all');
    setNodeIdFilter('all');
    setEffectLocation('');
    setLockedOnly(false);
  };

  const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
  const pageItems = useMemo(
    () => results.slice((page - 1) * pageSize, page * pageSize),
    [results, page]
  );

  const toggleSelectAllOnPage = () => {
    const pageIds = pageItems.map((i) => i.configId);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleBulkMove = async () => {
    if (!selectedIds.length || !bulkTargetNodeId) return;
    setBulkBusy(true);
    try {
      const res = await configsApi.bulkMove(selectedIds, Number(bulkTargetNodeId), bulkMode);
      showToast(res.message, 'success');
      await executeSearch();
      onDataChanged();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در انتقال گروهی', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkVerify = async () => {
    if (!selectedIds.length) return;
    setBulkBusy(true);
    try {
      const res = await configsApi.bulkVerify(selectedIds);
      showToast(res.message, 'success');
      await executeSearch();
      onDataChanged();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در تایید گروهی', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`آیا از حذف دائمی ${selectedIds.length} کانفیگ انتخاب‌شده اطمینان دارید؟`)) return;
    setBulkBusy(true);
    try {
      const res = await configsApi.bulkDelete(selectedIds);
      showToast(res.message, 'success');
      await executeSearch();
      onDataChanged();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در حذف گروهی', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCopy = async (e: React.MouseEvent, text: string | undefined, key: string) => {
    e.stopPropagation();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* پنل جستجوی پیشرفته */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-slate-900">جستجوی پیشرفته و مدیریت گروهی کانفیگ‌ها</h2>
                <p className="text-[11px] text-slate-400">فیلتر ترکیبی بر اساس نام، شناسه، نوع متغیر، ماژول، محل اثرگذاری و وضعیت</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-violet-700 bg-violet-50 border border-violet-100 px-3 py-1 rounded-xl font-mono">
                {results.length} نتیجه
              </span>
              <button
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>پاکسازی فیلترها</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && executeSearch()}
                placeholder="جستجو در نام فارسی، انگلیسی، شرح یا مقدار پیش‌فرض..."
                className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && executeSearch()}
              placeholder="شناسه کانفیگ (Code)..."
              dir="ltr"
              className="text-xs font-mono border border-slate-200 rounded-xl px-3 py-2"
            />

            <input
              type="text"
              value={effectLocation}
              onChange={(e) => setEffectLocation(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && executeSearch()}
              placeholder="محل اثرگذاری در سیستم..."
              className="text-xs border border-slate-200 rounded-xl px-3 py-2"
            />

            <select
              value={nodeIdFilter}
              onChange={(e) => setNodeIdFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white"
            >
              <option value="all">همه ماژول‌ها</option>
              <option value="-1">بدون ماژول (انتساب‌نیافته)</option>
              {flatModules.map((m) => (
                <option key={m.nodeId} value={m.nodeId}>
                  {'— '.repeat(m.depth)}
                  {m.title}
                </option>
              ))}
            </select>

            <select
              value={variableType}
              onChange={(e) => setVariableType(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white"
            >
              <option value="all">همه انواع متغیر</option>
              <option value="string">متنی (string)</option>
              <option value="number">عددی (number)</option>
              <option value="boolean">بولی (boolean)</option>
              <option value="json">JSON</option>
              <option value="list">لیست (list)</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white"
            >
              <option value="all">همه وضعیت‌های بازبینی</option>
              <option value="3">تایید شده</option>
              <option value="2">قابل بررسی</option>
              <option value="1">در انتظار بررسی</option>
            </select>

            <div className="flex items-center gap-2">
              <select
                value={isActiveFilter}
                onChange={(e) => setIsActiveFilter(e.target.value as any)}
                className="flex-1 text-xs border border-slate-200 rounded-xl px-2.5 py-2 bg-white"
              >
                <option value="all">فعال و غیرفعال</option>
                <option value="true">فقط فعال</option>
                <option value="false">فقط غیرفعال</option>
              </select>
              <button
                onClick={executeSearch}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>جستجو</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={lockedOnly}
                onChange={(e) => setLockedOnly(e.target.checked)}
                className="rounded text-rose-600"
              />
              <span>فقط کانفیگ‌های قفل‌شده</span>
            </label>
          </div>
        </div>

        {/* نوار عملیات گروهی */}
        {selectedIds.length > 0 && (
          <div className="bg-violet-50 border border-violet-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-black text-violet-900">
              {selectedIds.length} کانفیگ انتخاب شده است
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <>
                  <select
                    value={bulkTargetNodeId}
                    onChange={(e) => setBulkTargetNodeId(e.target.value)}
                    className="text-xs border border-violet-200 rounded-xl px-2.5 py-1.5 bg-white"
                  >
                    <option value="">انتخاب ماژول مقصد...</option>
                    {flatModules.map((m) => (
                      <option key={m.nodeId} value={m.nodeId}>
                        {'— '.repeat(m.depth)}
                        {m.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={bulkMode}
                    onChange={(e) => setBulkMode(e.target.value as 'add' | 'replace')}
                    className="text-xs border border-violet-200 rounded-xl px-2 py-1.5 bg-white"
                  >
                    <option value="add">افزودن به ماژول‌ها</option>
                    <option value="replace">جایگزینی ماژول‌ها</option>
                  </select>
                  <button
                    onClick={handleBulkMove}
                    disabled={!bulkTargetNodeId || bulkBusy}
                    className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <FolderInput className="w-3.5 h-3.5" />
                    <span>انتساب</span>
                  </button>
                </>
              )}
              {currentUser && (
                <button
                  onClick={handleBulkVerify}
                  disabled={bulkBusy}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>تایید گروهی</span>
                </button>
              )}
              {canManage && (
                <button
                  onClick={handleBulkDelete}
                  disabled={bulkBusy}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف گروهی</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* جدول نتایج */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>در حال جستجو...</span>
            </div>
          ) : pageItems.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">هیچ کانفیگی با این فیلترها یافت نشد.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="p-3 w-10">
                      <input
                        type="checkbox"
                        checked={pageItems.length > 0 && pageItems.every((i) => selectedIds.includes(i.configId))}
                        onChange={toggleSelectAllOnPage}
                        className="rounded text-violet-600"
                      />
                    </th>
                    <th className="p-3 font-bold">شناسه</th>
                    <th className="p-3 font-bold">نام فارسی / انگلیسی</th>
                    <th className="p-3 font-bold">نوع و پیش‌فرض</th>
                    <th className="p-3 font-bold">ماژول‌ها</th>
                    <th className="p-3 font-bold">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((item) => (
                    <tr
                      key={item.configId}
                      onClick={() => onSelectConfig(item.configId)}
                      className="hover:bg-violet-50/50 cursor-pointer transition-colors"
                    >
                      <td className="p-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.configId)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(item.configId)
                                ? prev.filter((id) => id !== item.configId)
                                : [...prev, item.configId]
                            )
                          }
                          className="rounded text-violet-600"
                        />
                      </td>
                      <td className="p-3 font-mono font-bold text-violet-700 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>#{item.code}</span>
                          <button
                            onClick={(e) => handleCopy(e, item.code, `code-${item.configId}`)}
                            className="text-slate-300 hover:text-violet-600"
                            title="کپی شناسه"
                          >
                            {copiedKey === `code-${item.configId}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      </td>
                      <td className="p-3 max-w-md">
                        <div className="font-bold text-slate-800 flex items-center gap-1.5">
                          <span className="truncate">{item.nameFa}</span>
                          <button
                            onClick={(e) => handleCopy(e, item.nameFa, `fa-${item.configId}`)}
                            className="text-slate-300 hover:text-violet-600 shrink-0"
                            title="کپی نام فارسی"
                          >
                            {copiedKey === `fa-${item.configId}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                        {item.nameEn && (
                          <div className="text-[11px] font-mono text-slate-400 truncate" dir="ltr">
                            {item.nameEn}
                          </div>
                        )}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px]">
                            {item.variableType}
                          </span>
                          <span className="font-mono text-[11px] text-slate-700 max-w-[140px] truncate" dir="ltr">
                            {item.defaultValue ?? '—'}
                          </span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {item.moduleNames.length ? (
                            item.moduleNames.slice(0, 2).map((m, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 rounded-lg bg-violet-50 text-violet-700 text-[10px] font-bold"
                              >
                                {m}
                              </span>
                            ))
                          ) : (
                            <span className="text-[10px] text-amber-600">انتساب‌نیافته</span>
                          )}
                          {item.moduleNames.length > 2 && (
                            <span className="text-[10px] text-slate-400">+{item.moduleNames.length - 2}</span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {item.isLocked ? (
                            <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              قفل
                            </span>
                          ) : item.status === 3 ? (
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-700 text-[10px] font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              تایید شده
                            </span>
                          ) : item.status === 2 ? (
                            <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-700 text-[10px] font-bold flex items-center gap-1">
                              <Edit3 className="w-3 h-3" />
                              قابل بررسی
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 text-[10px] font-bold flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              در انتظار
                            </span>
                          )}
                          {!item.isActive && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px]">غیرفعال</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* صفحه‌بندی */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs text-slate-600">
              <span>
                صفحه {page} از {totalPages} (مجموع {results.length} رکورد)
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 hover:bg-slate-100"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 hover:bg-slate-100"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
