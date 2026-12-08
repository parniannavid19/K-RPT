import React, { useEffect, useMemo, useState } from 'react';
import type { ConfigSummary, ConfigTreeNode, User } from '../types';
import { configTreeApi } from '../api/client';
import { useToast } from './Toast';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  CopyX,
  Edit2,
  FileSpreadsheet,
  Folder,
  FolderOpen,
  FolderPlus,
  Inbox,
  Lock,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';

interface ConfigTreeViewProps {
  nodes: ConfigTreeNode[];
  unassignedConfigs: ConfigSummary[];
  selectedConfigId: number | null;
  onSelectConfig: (id: number) => void;
  onCreateNewConfig: (defaultModuleId?: number) => void;
  onOpenExcelModal: () => void;
  onOpenDuplicateModal: () => void;
  isLoading: boolean;
  currentUser: User | null;
  onTreeChange: () => void;
}

export const ConfigTreeView: React.FC<ConfigTreeViewProps> = ({
  nodes,
  unassignedConfigs,
  selectedConfigId,
  onSelectConfig,
  onCreateNewConfig,
  onOpenExcelModal,
  onOpenDuplicateModal,
  isLoading,
  currentUser,
  onTreeChange,
}) => {
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<number | 'locked' | null>(null);
  // وضعیت پیش‌فرض: تمام شاخه‌ها بسته هستند
  const [expandedNodes, setExpandedNodes] = useState<Set<number>>(new Set());
  const [unassignedExpanded, setUnassignedExpanded] = useState(false);

  // عرض پویا و نمای عریض
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = localStorage.getItem('k_rpt_config_tree_width');
    return saved ? Math.max(320, Math.min(850, parseInt(saved, 10))) : 420;
  });
  const [isResizing, setIsResizing] = useState(false);

  // مودال ایجاد/ویرایش ماژول
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [editingNode, setEditingNode] = useState<ConfigTreeNode | null>(null);
  const [modTitle, setModTitle] = useState('');
  const [modDesc, setModDesc] = useState('');
  const [modParentId, setModParentId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canManage = currentUser && (currentUser.roleId === 2 || currentUser.roleId === 3);

  useEffect(() => {
    if (!isResizing) return;
    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth >= 300 && newWidth <= 850) setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => {
      setIsResizing(false);
      localStorage.setItem('k_rpt_config_tree_width', sidebarWidth.toString());
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, sidebarWidth]);

  const togglePresetWidth = () => {
    setSidebarWidth((prev) => {
      const next = prev < 480 ? 620 : 380;
      localStorage.setItem('k_rpt_config_tree_width', next.toString());
      return next;
    });
  };

  const handleCollapseAll = () => {
    setExpandedNodes(new Set());
    setUnassignedExpanded(false);
    showToast('تمامی شاخه‌ها بسته شدند.', 'info');
  };

  const toggleExpand = (nodeId: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const flatNodes = useMemo(() => {
    const list: { nodeId: number; title: string; depth: number }[] = [];
    const walk = (items: ConfigTreeNode[], depth = 0) => {
      for (const item of items) {
        list.push({ nodeId: item.nodeId, title: item.title, depth });
        if (item.children?.length) walk(item.children, depth + 1);
      }
    };
    walk(nodes);
    return list;
  }, [nodes]);

  const normalize = (s?: string) => (s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();

  const matchesConfig = (cfg: ConfigSummary): boolean => {
    if (statusFilter === 'locked' && !cfg.isLocked) return false;
    if (typeof statusFilter === 'number' && cfg.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = normalize(searchTerm.trim());
      return (
        normalize(cfg.nameFa).includes(q) ||
        normalize(cfg.nameEn).includes(q) ||
        normalize(cfg.code).includes(q) ||
        normalize(cfg.effectLocation).includes(q)
      );
    }
    return true;
  };

  const filterTree = (items: ConfigTreeNode[]): ConfigTreeNode[] => {
    const q = normalize(searchTerm.trim());
    const result: ConfigTreeNode[] = [];
    for (const node of items) {
      const filteredChildren = filterTree(node.children || []);
      const filteredConfigs = (node.configs || []).filter(matchesConfig);
      const nodeTitleMatch = q !== '' && normalize(node.title).includes(q);
      if (
        (!q && statusFilter === null) ||
        nodeTitleMatch ||
        filteredChildren.length > 0 ||
        filteredConfigs.length > 0
      ) {
        result.push({
          ...node,
          children: filteredChildren,
          configs: nodeTitleMatch && statusFilter === null ? node.configs : filteredConfigs,
        });
      }
    }
    return result;
  };

  const filteredNodes = useMemo(() => filterTree(nodes), [nodes, searchTerm, statusFilter]);
  const filteredUnassigned = useMemo(
    () => unassignedConfigs.filter(matchesConfig),
    [unassignedConfigs, searchTerm, statusFilter]
  );

  const openCreateModule = (parentId: number | null = null) => {
    setEditingNode(null);
    setModTitle('');
    setModDesc('');
    setModParentId(parentId);
    setShowModuleModal(true);
  };

  const openEditModule = (node: ConfigTreeNode, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingNode(node);
    setModTitle(node.title);
    setModDesc(node.description || '');
    setModParentId(node.parentNodeId);
    setShowModuleModal(true);
  };

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTitle.trim()) return;
    setSubmitting(true);
    try {
      if (editingNode) {
        await configTreeApi.updateNode(editingNode.nodeId, {
          parentNodeId: modParentId,
          title: modTitle.trim(),
          description: modDesc.trim() || undefined,
        });
        showToast('ماژول با موفقیت ویرایش شد.', 'success');
      } else {
        await configTreeApi.createNode({
          parentNodeId: modParentId,
          title: modTitle.trim(),
          description: modDesc.trim() || undefined,
        });
        showToast('ماژول جدید با موفقیت ایجاد شد.', 'success');
      }
      setShowModuleModal(false);
      onTreeChange();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در ذخیره ماژول', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteModule = async (node: ConfigTreeNode, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`آیا از حذف ماژول «${node.title}» اطمینان دارید؟ (کانفیگ‌های داخل آن حذف نمی‌شوند و به بخش انتساب‌نیافته منتقل می‌گردند)`)) {
      return;
    }
    try {
      await configTreeApi.deleteNode(node.nodeId);
      showToast('ماژول با موفقیت حذف شد.', 'success');
      onTreeChange();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در حذف ماژول', 'error');
    }
  };

  const renderStatusDot = (cfg: ConfigSummary) => {
    if (cfg.isLocked) {
      return <span title={`قفل توسط ${cfg.lockedByUserName || 'کاربر'}`} className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />;
    }
    if (cfg.status === 3) return <span title="تایید شده" className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />;
    if (cfg.status === 2) return <span title="قابل بررسی" className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />;
    return <span title="در انتظار" className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />;
  };

  const renderNode = (node: ConfigTreeNode, depth = 0) => {
    const isExpanded = searchTerm.trim() !== '' || statusFilter !== null || expandedNodes.has(node.nodeId);
    const hasContent = (node.children?.length || 0) > 0 || (node.configs?.length || 0) > 0;

    return (
      <div key={node.nodeId} className="select-none">
        <div
          onClick={() => toggleExpand(node.nodeId)}
          style={{ paddingRight: `${depth * 14 + 8}px` }}
          className="group flex items-center justify-between gap-1.5 py-1.5 px-2 rounded-xl hover:bg-slate-100/90 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span className="text-slate-400 w-4 h-4 flex items-center justify-center shrink-0">
              {hasContent ? (
                isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              )}
            </span>
            {isExpanded ? (
              <FolderOpen className="w-4 h-4 text-violet-500 shrink-0" />
            ) : (
              <Folder className="w-4 h-4 text-violet-400 shrink-0" />
            )}
            <span className="text-xs font-bold text-slate-700 truncate">{node.title}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {canManage && (
              <div className="hidden group-hover:flex items-center gap-0.5 bg-white/90 rounded-lg px-1 py-0.5 shadow-2xs border border-slate-200">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateNewConfig(node.nodeId);
                  }}
                  title="افزودن کانفیگ در این ماژول"
                  className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    openCreateModule(node.nodeId);
                  }}
                  title="افزودن زیرماژول"
                  className="p-0.5 text-violet-600 hover:bg-violet-50 rounded"
                >
                  <FolderPlus className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => openEditModule(node, e)}
                  title="ویرایش ماژول"
                  className="p-0.5 text-blue-600 hover:bg-blue-50 rounded"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => handleDeleteModule(node, e)}
                  title="حذف ماژول"
                  className="p-0.5 text-rose-600 hover:bg-rose-50 rounded"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
              {node.totalConfigsCount}
            </span>
          </div>
        </div>

        {isExpanded && (
          <div className="space-y-0.5">
            {node.children?.map((child) => renderNode(child, depth + 1))}
            {node.configs?.map((cfg) => (
              <button
                key={`${node.nodeId}-${cfg.configId}`}
                onClick={() => onSelectConfig(cfg.configId)}
                style={{ paddingRight: `${(depth + 1) * 14 + 14}px` }}
                className={`w-full text-right flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                  selectedConfigId === cfg.configId
                    ? 'bg-violet-600 text-white font-bold shadow-xs'
                    : 'text-slate-700 hover:bg-violet-50/70'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {renderStatusDot(cfg)}
                  <span className={`truncate ${!cfg.isActive && selectedConfigId !== cfg.configId ? 'line-through opacity-60' : ''}`}>
                    {cfg.nameFa}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                    selectedConfigId === cfg.configId
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {cfg.variableType}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      style={{ width: `${sidebarWidth}px` }}
      className="bg-white border-l border-slate-200 flex flex-col shrink-0 relative h-full select-none"
    >
      {/* هدر درختواره کانفیگ‌ها */}
      <div className="p-3 border-b border-slate-100 space-y-2.5 bg-slate-50/50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-black text-slate-800">درختواره کانفیگ‌ها</h2>
              <p className="text-[10px] text-slate-400">ماژول‌ها و تنظیمات سیستم</p>
            </div>
          </div>

          {/* دکمه‌های آیکونی بستن همه و نمای عریض + ابزارها */}
          <div className="flex items-center gap-1">
            <button
              onClick={onOpenDuplicateModal}
              title="تشخیص کانفیگ‌های تکراری"
              aria-label="تشخیص کانفیگ‌های تکراری"
              className="p-1.5 rounded-lg text-slate-600 hover:text-amber-600 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-colors cursor-pointer"
            >
              <CopyX className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenExcelModal}
              title="ورود و خروج اکسل کانفیگ‌ها"
              aria-label="ورود و خروج اکسل کانفیگ‌ها"
              className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
            </button>
            <button
              onClick={handleCollapseAll}
              title="بستن همه شاخه‌ها"
              aria-label="بستن همه شاخه‌ها"
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              onClick={togglePresetWidth}
              title={sidebarWidth >= 480 ? 'نمای استاندارد' : 'نمای عریض'}
              aria-label={sidebarWidth >= 480 ? 'تغییر به نمای استاندارد' : 'تغییر به نمای عریض'}
              className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* دکمه‌های افزودن ماژول و کانفیگ جدید */}
        {canManage && (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => onCreateNewConfig()}
              className="py-1.5 px-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>کانفیگ جدید</span>
            </button>
            <button
              onClick={() => openCreateModule(null)}
              className="py-1.5 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1.5 border border-slate-200 transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>ماژول جدید</span>
            </button>
          </div>
        )}

        {/* کادر جستجو */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="جستجو در نام فارسی، انگلیسی یا شناسه..."
            className="w-full pr-8 pl-7 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* فیلتر وضعیت */}
        <div className="grid grid-cols-4 gap-1">
          <button
            onClick={() => setStatusFilter((p) => (p === 3 ? null : 3))}
            className={`py-1 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
              statusFilter === 3
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>تایید</span>
          </button>
          <button
            onClick={() => setStatusFilter((p) => (p === 2 ? null : 2))}
            className={`py-1 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
              statusFilter === 2
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-white text-sky-700 border-sky-200 hover:bg-sky-50'
            }`}
          >
            <Edit2 className="w-3 h-3" />
            <span>بررسی</span>
          </button>
          <button
            onClick={() => setStatusFilter((p) => (p === 1 ? null : 1))}
            className={`py-1 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
              statusFilter === 1
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>انتظار</span>
          </button>
          <button
            onClick={() => setStatusFilter((p) => (p === 'locked' ? null : 'locked'))}
            className={`py-1 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
              statusFilter === 'locked'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
            }`}
          >
            <Lock className="w-3 h-3" />
            <span>قفل</span>
          </button>
        </div>
      </div>

      {/* بدنه درخت */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {isLoading ? (
          <div className="p-2 space-y-2" aria-busy="true" aria-label="در حال بارگذاری درختواره کانفیگ‌ها">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-8 rounded-xl bg-slate-100 animate-shimmer" />
            ))}
          </div>
        ) : (
          <>
            {filteredNodes.map((node) => renderNode(node, 0))}

            {/* بخش کانفیگ‌های بدون ماژول (انتساب‌نیافته) */}
            {(filteredUnassigned.length > 0 || (!searchTerm && statusFilter === null && unassignedConfigs.length > 0)) && (
              <div className="pt-2 mt-2 border-t border-slate-100">
                <div
                  onClick={() => setUnassignedExpanded((p) => !p)}
                  className="flex items-center justify-between gap-1.5 py-1.5 px-2 rounded-xl hover:bg-amber-50/80 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-slate-400 w-4 h-4 flex items-center justify-center">
                      {unassignedExpanded || searchTerm.trim() !== '' || statusFilter !== null ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronLeft className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <Inbox className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="text-xs font-bold text-amber-800 truncate">بدون ماژول (انتساب‌نیافته)</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800">
                    {filteredUnassigned.length}
                  </span>
                </div>

                {(unassignedExpanded || searchTerm.trim() !== '' || statusFilter !== null) && (
                  <div className="space-y-0.5 mt-1">
                    {filteredUnassigned.map((cfg) => (
                      <button
                        key={`unassigned-${cfg.configId}`}
                        onClick={() => onSelectConfig(cfg.configId)}
                        className={`w-full text-right flex items-center justify-between gap-2 py-1.5 pr-7 pl-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                          selectedConfigId === cfg.configId
                            ? 'bg-violet-600 text-white font-bold shadow-xs'
                            : 'text-slate-700 hover:bg-violet-50/70'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {renderStatusDot(cfg)}
                          <span className="truncate">{cfg.nameFa}</span>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                            selectedConfigId === cfg.configId ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {cfg.variableType}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {filteredNodes.length === 0 && filteredUnassigned.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-400">موردی یافت نشد.</div>
            )}
          </>
        )}
      </div>

      {/* دستگیره تغییر عرض سایدبار */}
      <div
        onMouseDown={() => setIsResizing(true)}
        className="w-1.5 hover:bg-violet-400/50 cursor-col-resize absolute top-0 left-0 bottom-0 transition-colors z-10"
        title="تغییر عرض درختواره"
      />

      {/* مودال ایجاد / ویرایش ماژول */}
      {showModuleModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <h3 className="font-bold text-sm text-slate-800">
                {editingNode ? 'ویرایش ماژول کانفیگ' : 'ایجاد ماژول جدید کانفیگ'}
              </h3>
              <button onClick={() => setShowModuleModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveModule} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">عنوان ماژول *</label>
                <input
                  type="text"
                  required
                  value={modTitle}
                  onChange={(e) => setModTitle(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400"
                  placeholder="مثلاً: صندوق فروش"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ماژول والد (اختیاری)</label>
                <select
                  value={modParentId ?? ''}
                  onChange={(e) => setModParentId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5 bg-white"
                >
                  <option value="">بدون والد (شاخه اصلی)</option>
                  {flatNodes
                    .filter((n) => !editingNode || n.nodeId !== editingNode.nodeId)
                    .map((n) => (
                      <option key={n.nodeId} value={n.nodeId}>
                        {'— '.repeat(n.depth)}
                        {n.title}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">توضیحات</label>
                <textarea
                  rows={2}
                  value={modDesc}
                  onChange={(e) => setModDesc(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModuleModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-50"
                >
                  {submitting ? 'در حال ذخیره...' : 'ذخیره ماژول'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
};
