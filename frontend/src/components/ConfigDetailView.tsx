import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ConfigDetail, ConfigSummary, ConfigTreeNode, User } from '../types';
import { configsApi } from '../api/client';
import { useToast } from './Toast';
import { EntityLinksPanel } from './EntityLinksPanel';
import { AuditHistoryPanel } from './AuditHistoryPanel';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  Image as ImageIcon,
  Layers,
  Link as LinkIcon,
  Lock,
  MapPin,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Sliders,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';

interface ConfigDetailViewProps {
  config: ConfigDetail | null;
  isCreatingNew: boolean;
  defaultModuleId?: number;
  treeNodes: ConfigTreeNode[];
  allConfigs: ConfigSummary[];
  currentUser: User | null;
  isLoading: boolean;
  onRefresh: () => void;
  onCreated: (newConfigId: number) => void;
  onCancelCreate: () => void;
  onDeleted: () => void;
  onSelectConfig: (id: number) => void;
  onJumpToReport?: (reportId: number) => void;
  onJumpToPermission?: (permissionId: number) => void;
}

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const ALLOWED_IMAGE_DATA_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/webp;base64,',
  'data:image/gif;base64,',
];

const isSafeImageSrc = (src?: string | null): boolean => {
  if (!src) return false;
  const lower = src.trim().toLowerCase();
  return ALLOWED_IMAGE_DATA_PREFIXES.some((p) => lower.startsWith(p));
};

const VARIABLE_TYPES = [
  { value: 'string', label: 'متنی (string)' },
  { value: 'number', label: 'عددی (number)' },
  { value: 'boolean', label: 'منطقی / بولی (boolean)' },
  { value: 'json', label: 'ساختار JSON (json)' },
  { value: 'list', label: 'لیست مقادیر (list)' },
];

export const ConfigDetailView: React.FC<ConfigDetailViewProps> = ({
  config,
  isCreatingNew,
  defaultModuleId,
  treeNodes,
  allConfigs,
  currentUser,
  isLoading,
  onRefresh,
  onCreated,
  onCancelCreate,
  onDeleted,
  onSelectConfig,
  onJumpToReport,
  onJumpToPermission,
}) => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [lockSessionId, setLockSessionId] = useState<string | null>(null);
  const isEditingRef = useRef(false);
  const sessionRef = useRef<string | null>(null);
  const configIdRef = useRef<number | null>(null);

  // فرم فیلدها
  const [code, setCode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [descriptionFa, setDescriptionFa] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [variableType, setVariableType] = useState('string');
  const [defaultValue, setDefaultValue] = useState('');
  const [effectLocation, setEffectLocation] = useState('');
  const [moduleIds, setModuleIds] = useState<number[]>([]);
  const [relatedConfigIds, setRelatedConfigIds] = useState<number[]>([]);
  const [images, setImages] = useState<string[]>([]);

  const [relatedSearch, setRelatedSearch] = useState('');
  const [moduleSearch, setModuleSearch] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const canEdit = currentUser && (currentUser.roleId === 2 || currentUser.roleId === 3);
  const isAdmin = currentUser?.roleId === 3;

  // لیست تخت ماژول‌ها برای انتخاب چندگانه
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

  // مقداردهی فرم هنگام انتخاب کانفیگ یا ورود به حالت ایجاد جدید
  useEffect(() => {
    // آزادسازی قفل قبلی هنگام تغییر کانفیگ
    if (isEditingRef.current && configIdRef.current && sessionRef.current && config?.configId !== configIdRef.current) {
      configsApi.unlock(configIdRef.current, sessionRef.current).catch(() => {});
      setIsEditing(false);
      isEditingRef.current = false;
      setLockSessionId(null);
      sessionRef.current = null;
    }

    if (isCreatingNew) {
      setIsEditing(true);
      isEditingRef.current = true;
      setIsActive(true);
      setNameFa('');
      setNameEn('');
      setDescriptionFa('');
      setDescriptionEn('');
      setVariableType('string');
      setDefaultValue('');
      setEffectLocation('');
      setModuleIds(defaultModuleId ? [defaultModuleId] : []);
      setRelatedConfigIds([]);
      setImages([]);
      configsApi
        .getNextCode()
        .then((next) => setCode(next))
        .catch(() => setCode(String(Math.floor(1000 + Math.random() * 8999))));
    } else if (config) {
      configIdRef.current = config.configId;
      setCode(config.code);
      setIsActive(config.isActive);
      setNameFa(config.nameFa);
      setNameEn(config.nameEn || '');
      setDescriptionFa(config.descriptionFa || '');
      setDescriptionEn(config.descriptionEn || '');
      setVariableType(config.variableType || 'string');
      setDefaultValue(config.defaultValue || '');
      setEffectLocation(config.effectLocation || '');
      setModuleIds(config.moduleIds || []);
      setRelatedConfigIds(config.relatedConfigIds || []);
      setImages(config.images || []);
      setIsEditing(false);
      isEditingRef.current = false;
    }
  }, [config?.configId, isCreatingNew, defaultModuleId]);

  // ضربان قلب قفل هر ۳۰ ثانیه
  useEffect(() => {
    if (!isEditing || isCreatingNew || !config || !lockSessionId) return;
    const timer = setInterval(() => {
      configsApi.heartbeat(config.configId, lockSessionId).catch(() => {});
    }, 30_000);
    return () => clearInterval(timer);
  }, [isEditing, isCreatingNew, config?.configId, lockSessionId]);

  // آزادسازی قفل در زمان unmount
  useEffect(() => {
    return () => {
      if (isEditingRef.current && configIdRef.current && sessionRef.current) {
        configsApi.unlock(configIdRef.current, sessionRef.current).catch(() => {});
      }
    };
  }, []);

  const handleCopy = async (text: string | undefined, key: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      showToast(`${label} در کلیپ‌بورد کپی شد.`, 'info');
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      showToast('خطا در کپی کردن متن', 'error');
    }
  };

  const handleStartEdit = async () => {
    if (!config) return;
    if (!currentUser) {
      showToast('لطفاً ابتدا وارد سیستم شوید.', 'error');
      return;
    }
    setActionLoading(true);
    try {
      const res = await configsApi.lock(config.configId);
      setLockSessionId(res.sessionId);
      sessionRef.current = res.sessionId;
      setIsEditing(true);
      isEditingRef.current = true;
      showToast('کانفیگ برای شما قفل شد و حالت ویرایش فعال گردید.', 'success');
      onRefresh();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        (err.response?.status === 409
          ? `این کانفیگ توسط «${config.lockedByUserName || 'کاربر دیگر'}» در حال ویرایش است.`
          : 'خطا در فعال‌سازی ویرایش و تخصیص قفل کانفیگ');
      showToast(msg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelEdit = async () => {
    if (isCreatingNew) {
      onCancelCreate();
      return;
    }
    if (config && lockSessionId) {
      try {
        await configsApi.unlock(config.configId, lockSessionId);
      } catch {
        // ignore
      }
    }
    setIsEditing(false);
    isEditingRef.current = false;
    setLockSessionId(null);
    sessionRef.current = null;
    if (config) {
      setCode(config.code);
      setIsActive(config.isActive);
      setNameFa(config.nameFa);
      setNameEn(config.nameEn || '');
      setDescriptionFa(config.descriptionFa || '');
      setDescriptionEn(config.descriptionEn || '');
      setVariableType(config.variableType || 'string');
      setDefaultValue(config.defaultValue || '');
      setEffectLocation(config.effectLocation || '');
      setModuleIds(config.moduleIds || []);
      setRelatedConfigIds(config.relatedConfigIds || []);
      setImages(config.images || []);
    }
    onRefresh();
  };

  const handleForceUnlock = async () => {
    if (!config) return;
    if (!window.confirm(`آیا از شکستن قفل کاربر «${config.lockedByUserName}» اطمینان دارید؟`)) return;
    try {
      await configsApi.unlock(config.configId, undefined, true);
      showToast('قفل کانفیگ توسط ادمین آزاد شد.', 'info');
      onRefresh();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در آزادسازی قفل', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameFa.trim()) {
      showToast('نام فارسی کانفیگ الزامی است.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (isCreatingNew) {
        const res = await configsApi.create({
          code: code.trim() || undefined,
          isActive,
          nameFa: nameFa.trim(),
          nameEn: nameEn.trim() || undefined,
          descriptionFa: descriptionFa.trim() || undefined,
          descriptionEn: descriptionEn.trim() || undefined,
          variableType,
          defaultValue: defaultValue.trim() || undefined,
          effectLocation: effectLocation.trim() || undefined,
          moduleIds,
          relatedConfigIds,
          images,
        });
        showToast(res.message || 'کانفیگ جدید با موفقیت ایجاد شد.', 'success');
        setIsEditing(false);
        isEditingRef.current = false;
        onCreated(res.configId);
      } else if (config) {
        await configsApi.update(config.configId, {
          code: code.trim(),
          isActive,
          nameFa: nameFa.trim(),
          nameEn: nameEn.trim() || undefined,
          descriptionFa: descriptionFa.trim() || undefined,
          descriptionEn: descriptionEn.trim() || undefined,
          variableType,
          defaultValue: defaultValue.trim() || undefined,
          effectLocation: effectLocation.trim() || undefined,
          moduleIds,
          relatedConfigIds,
          images,
        });
        setIsEditing(false);
        isEditingRef.current = false;
        setLockSessionId(null);
        sessionRef.current = null;
        showToast('تغییرات کانفیگ ذخیره و قفل آزاد شد.', 'success');
        onRefresh();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در ذخیره کانفیگ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async () => {
    if (!config) return;
    setActionLoading(true);
    try {
      await configsApi.verify(config.configId);
      setIsEditing(false);
      isEditingRef.current = false;
      setLockSessionId(null);
      sessionRef.current = null;
      showToast('کانفیگ با موفقیت تایید نهایی شد.', 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در تایید کانفیگ', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!config) return;
    if (!window.confirm(`آیا از حذف کامل کانفیگ «${config.nameFa}» اطمینان دارید؟`)) return;
    setActionLoading(true);
    try {
      await configsApi.delete(config.configId);
      showToast('کانفیگ با موفقیت حذف شد.', 'success');
      onDeleted();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در حذف کانفیگ', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleImageUpload = (files: FileList | null) => {
    if (!files) return;
    const remaining = 3 - images.length;
    if (files.length > remaining) {
      showToast(`حداکثر ۳ تصویر مجاز است (ظرفیت باقیمانده: ${remaining}).`, 'error');
      return;
    }
    Array.from(files).forEach((file) => {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        showToast('فرمت تصویر مجاز نیست. فقط فرمت‌های PNG، JPG، WEBP و GIF مجاز هستند (SVG مسدود است).', 'error');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showToast(`حجم تصویر «${file.name}» نباید بیشتر از ۵ مگابایت باشد.`, 'error');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setImages((prev) => [...prev, reader.result as string].slice(0, 3));
        }
      };
      reader.readAsDataURL(file);
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const filteredRelatedOptions = useMemo(() => {
    const q = relatedSearch.trim().toLowerCase();
    return allConfigs
      .filter((c) => !config || c.configId !== config.configId)
      .filter(
        (c) =>
          !q ||
          c.nameFa.toLowerCase().includes(q) ||
          (c.nameEn || '').toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [allConfigs, relatedSearch, config?.configId]);

  const filteredModulesList = useMemo(() => {
    const q = moduleSearch.trim().toLowerCase();
    return flatModules.filter((m) => !q || m.title.toLowerCase().includes(q));
  }, [flatModules, moduleSearch]);

  if (isLoading && !isCreatingNew) {
    return (
      <div className="flex-1 overflow-y-auto p-5 lg:p-6" aria-busy="true" aria-label="در حال بارگذاری شناسنامه کانفیگ">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 h-32 animate-shimmer space-y-3">
            <div className="h-5 w-40 bg-slate-200 rounded-lg" />
            <div className="h-7 w-80 bg-slate-200 rounded-xl" />
          </div>
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 h-72 animate-shimmer grid grid-cols-2 gap-4">
            <div className="h-12 bg-slate-100 rounded-xl" />
            <div className="h-12 bg-slate-100 rounded-xl" />
            <div className="h-12 bg-slate-100 rounded-xl" />
            <div className="h-12 bg-slate-100 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!config && !isCreatingNew) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
        <div className="w-16 h-16 rounded-2xl bg-violet-50 text-violet-400 flex items-center justify-center mb-3">
          <Sliders className="w-8 h-8" />
        </div>
        <h3 className="text-sm font-bold text-slate-700 mb-1">کانفیگی انتخاب نشده است</h3>
        <p className="text-xs text-slate-400 max-w-sm">
          برای مشاهده یا ویرایش جزئیات، یک کانفیگ را از درختواره سمت راست انتخاب کنید یا از تب «جستجوی پیشرفته» استفاده نمایید.
        </p>
      </div>
    );
  }

  const isLockedByOther =
    !isCreatingNew && config && config.isLocked && (!currentUser || config.lockedByUserId !== currentUser.userId);

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6">
      <form onSubmit={handleSave} className="max-w-5xl mx-auto space-y-5">
        {/* بنر قفل توسط کاربر دیگر */}
        {isLockedByOther && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-rose-800 text-xs font-bold">
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
              <span>این کانفیگ هم‌اکنون توسط «{config?.lockedByUserName}» در حال ویرایش است.</span>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={handleForceUnlock}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>شکستن قفل (ادمین)</span>
              </button>
            )}
          </div>
        )}

        {/* کارت هدر شناسنامه */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-xl bg-violet-100 text-violet-800 text-xs font-mono font-black flex items-center gap-1.5">
                  <span>#{code || 'جدید'}</span>
                </span>

                <span
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                  }`}
                >
                  {isActive ? 'فعال' : 'غیرفعال'}
                </span>

                {!isCreatingNew && config && (
                  <span
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 ${
                      config.status === 3
                        ? 'bg-emerald-100 text-emerald-800'
                        : config.status === 2
                        ? 'bg-sky-100 text-sky-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {config.status === 3 ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تایید شده</span>
                      </>
                    ) : config.status === 2 ? (
                      <>
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>قابل بررسی</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        <span>در انتظار بررسی</span>
                      </>
                    )}
                  </span>
                )}

                {!isCreatingNew && config && (
                  <span className="text-[11px] text-slate-400 flex items-center gap-1 mr-1">
                    <Eye className="w-3.5 h-3.5" />
                    <span>{config.viewsCount} بازدید</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black text-slate-900">
                  {isCreatingNew ? 'ثبت کانفیگ جدید در سامانه' : config?.nameFa}
                </h1>
                {!isEditing && config?.nameFa && (
                  <button
                    type="button"
                    onClick={() => handleCopy(config.nameFa, 'nameFa', 'نام فارسی')}
                    className="p-1 text-slate-400 hover:text-violet-600 rounded-lg hover:bg-violet-50"
                    title="کپی نام فارسی"
                  >
                    {copiedField === 'nameFa' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                )}
              </div>

              {!isEditing && config?.nameEn && (
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono" dir="ltr">
                  <span>{config.nameEn}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(config.nameEn, 'nameEn', 'نام انگلیسی')}
                    className="p-1 text-slate-400 hover:text-violet-600 rounded-lg hover:bg-violet-50"
                    title="کپی نام انگلیسی"
                  >
                    {copiedField === 'nameEn' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>

            {/* دکمه‌های عملیات */}
            <div className="flex items-center gap-2 flex-wrap">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>انصراف</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white flex items-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'در حال ذخیره...' : isCreatingNew ? 'ثبت کانفیگ' : 'ذخیره تغییرات'}</span>
                  </button>
                </>
              ) : (
                <>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={handleStartEdit}
                      disabled={Boolean(isLockedByOther) || actionLoading}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>ویرایش کانفیگ</span>
                    </button>
                  )}
                  {currentUser && config && config.status !== 3 && (
                    <button
                      type="button"
                      onClick={handleVerify}
                      disabled={Boolean(isLockedByOther) || actionLoading}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تایید نهایی</span>
                    </button>
                  )}
                  {canEdit && config && (
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={Boolean(isLockedByOther) || actionLoading}
                      className="p-2 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-40 cursor-pointer"
                      title="حذف کانفیگ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {isEditing && !isCreatingNew && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2 flex items-center justify-between text-[11px] text-indigo-800">
              <span className="flex items-center gap-1.5 font-bold">
                <Lock className="w-3.5 h-3.5" />
                قفل اختصاصی ویرایش برای شما فعال است.
              </span>
              <span>با ذخیره یا انصراف، قفل به‌صورت خودکار آزاد می‌شود.</span>
            </div>
          )}
        </div>

        {/* مشخصات اصلی و فنی کانفیگ */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-5">
          <h2 className="text-sm font-black text-slate-800 border-b border-slate-100 pb-3">مشخصات فنی و پیکربندی</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* شناسه کانفیگ */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">شناسه کانفیگ (تولید خودکار)</label>
              {isEditing ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    dir="ltr"
                    className="flex-1 text-xs font-mono border border-slate-200 rounded-xl p-2.5 bg-slate-50 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => configsApi.getNextCode().then(setCode)}
                    title="تولید شناسه خودکار جدید"
                    className="px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="text-xs font-mono font-bold text-slate-800 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                  {config?.code}
                </div>
              )}
            </div>

            {/* وضعیت فعال/غیرفعال */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">وضعیت عملیاتی کانفیگ</label>
              {isEditing ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsActive(true)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    فعال (Active)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsActive(false)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      !isActive
                        ? 'bg-slate-700 text-white border-slate-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    غیرفعال (Inactive)
                  </button>
                </div>
              ) : (
                <div className="text-xs font-bold text-slate-800 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                  {config?.isActive ? 'فعال در سیستم' : 'غیرفعال'}
                </div>
              )}
            </div>

            {/* نام فارسی */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">نام فارسی *</label>
              {isEditing ? (
                <input
                  type="text"
                  required
                  value={nameFa}
                  onChange={(e) => setNameFa(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5"
                />
              ) : (
                <div className="text-xs font-bold text-slate-800 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                  {config?.nameFa}
                </div>
              )}
            </div>

            {/* نام انگلیسی */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">نام انگلیسی / کلید فنی</label>
              {isEditing ? (
                <input
                  type="text"
                  dir="ltr"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="w-full text-xs font-mono border border-slate-200 rounded-xl p-2.5"
                />
              ) : (
                <div className="text-xs font-mono text-slate-700 bg-slate-50 rounded-xl p-2.5 border border-slate-100" dir="ltr">
                  {config?.nameEn || '—'}
                </div>
              )}
            </div>

            {/* نوع متغیر */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">نوع متغیر</label>
              {isEditing ? (
                <select
                  value={variableType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setVariableType(nextType);
                    if (nextType === 'boolean' && defaultValue !== 'true' && defaultValue !== 'false') {
                      setDefaultValue('false');
                    }
                  }}
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5 bg-white"
                >
                  {VARIABLE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="text-xs font-mono font-bold text-violet-700 bg-violet-50 rounded-xl p-2.5 border border-violet-100">
                  {VARIABLE_TYPES.find((t) => t.value === config?.variableType)?.label || config?.variableType}
                </div>
              )}
            </div>

            {/* مقدار پیش‌فرض هوشمند بر اساس نوع متغیر */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">مقدار پیش‌فرض کانفیگ</label>
              {isEditing ? (
                variableType === 'boolean' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDefaultValue('true')}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-mono font-bold border cursor-pointer ${
                        defaultValue.toLowerCase() === 'true'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      true (بله)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDefaultValue('false')}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-mono font-bold border cursor-pointer ${
                        defaultValue.toLowerCase() === 'false'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      false (خیر)
                    </button>
                  </div>
                ) : variableType === 'number' ? (
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={defaultValue}
                    onChange={(e) => setDefaultValue(e.target.value)}
                    className="w-full text-xs font-mono border border-slate-200 rounded-xl p-2.5"
                    placeholder="مقدار عددی..."
                  />
                ) : (
                  <input
                    type="text"
                    dir="ltr"
                    value={defaultValue}
                    onChange={(e) => setDefaultValue(e.target.value)}
                    className="w-full text-xs font-mono border border-slate-200 rounded-xl p-2.5"
                    placeholder={variableType === 'json' ? '{"key": "value"}' : 'مقدار پیش‌فرض...'}
                  />
                )
              ) : (
                <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-800 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                  <span dir="ltr" className="truncate">
                    {config?.defaultValue ?? '—'}
                  </span>
                  {config?.defaultValue && (
                    <button
                      type="button"
                      onClick={() => handleCopy(config.defaultValue, 'defaultValue', 'مقدار پیش‌فرض')}
                      className="text-slate-400 hover:text-violet-600 shrink-0"
                    >
                      {copiedField === 'defaultValue' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* محل اثرگذاری سیستم */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>محل اثرگذاری در سیستم</span>
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={effectLocation}
                  onChange={(e) => setEffectLocation(e.target.value)}
                  placeholder="مثلاً: فرم تسویه صندوق، سرویس محاسبه مالیات، چاپ رسید..."
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5"
                />
              ) : (
                <div className="text-xs text-slate-800 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                  {config?.effectLocation || '—'}
                </div>
              )}
            </div>

            {/* شرح فارسی */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">شرح فارسی</label>
              {isEditing ? (
                <textarea
                  rows={4}
                  value={descriptionFa}
                  onChange={(e) => setDescriptionFa(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5 leading-relaxed"
                />
              ) : (
                <div className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100 min-h-[76px] whitespace-pre-wrap leading-relaxed">
                  {config?.descriptionFa || 'شرحی ثبت نشده است.'}
                </div>
              )}
            </div>

            {/* شرح انگلیسی */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">شرح انگلیسی</label>
              {isEditing ? (
                <textarea
                  rows={4}
                  dir="ltr"
                  value={descriptionEn}
                  onChange={(e) => setDescriptionEn(e.target.value)}
                  className="w-full text-xs font-mono border border-slate-200 rounded-xl p-2.5 leading-relaxed"
                />
              ) : (
                <div
                  dir="ltr"
                  className="text-xs font-mono text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100 min-h-[76px] whitespace-pre-wrap leading-relaxed"
                >
                  {config?.descriptionEn || '—'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* انتساب به ماژول‌ها و کانفیگ‌های مرتبط */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* ماژول‌های منتسب */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-violet-600" />
                <span>انتساب به ماژول‌های سیستم ({moduleIds.length})</span>
              </h3>
            </div>

            {isEditing ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={moduleSearch}
                    onChange={(e) => setModuleSearch(e.target.value)}
                    placeholder="جستجوی ماژول..."
                    className="w-full pr-8 pl-3 py-1.5 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="max-h-48 overflow-y-auto border border-slate-100 rounded-xl p-2 space-y-1 bg-slate-50/60">
                  {filteredModulesList.map((m) => {
                    const checked = moduleIds.includes(m.nodeId);
                    return (
                      <label
                        key={m.nodeId}
                        style={{ paddingRight: `${m.depth * 14 + 8}px` }}
                        className={`flex items-center gap-2 py-1.5 px-2 rounded-lg text-xs cursor-pointer ${
                          checked ? 'bg-violet-50 text-violet-900 font-bold' : 'hover:bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setModuleIds((prev) =>
                              prev.includes(m.nodeId) ? prev.filter((id) => id !== m.nodeId) : [...prev, m.nodeId]
                            )
                          }
                          className="rounded text-violet-600"
                        />
                        <span>{m.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {config?.moduleNames?.length ? (
                  config.moduleNames.map((name, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-xl bg-violet-50 text-violet-800 border border-violet-200 text-xs font-bold"
                    >
                      {name}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">به هیچ ماژولی منتسب نشده است (انتساب‌نیافته).</span>
                )}
              </div>
            )}
          </div>

          {/* کانفیگ‌های مرتبط */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-3">
            <h3 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <LinkIcon className="w-4 h-4 text-blue-600" />
              <span>مرتبط با سایر کانفیگ‌های سیستم ({relatedConfigIds.length})</span>
            </h3>

            {isEditing ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={relatedSearch}
                    onChange={(e) => setRelatedSearch(e.target.value)}
                    placeholder="جستجو در نام یا شناسه کانفیگ مرتبط..."
                    className="w-full pr-8 pl-3 py-1.5 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="max-h-48 overflow-y-auto border border-slate-100 rounded-xl p-2 space-y-1 bg-slate-50/60">
                  {filteredRelatedOptions.map((item) => {
                    const checked = relatedConfigIds.includes(item.configId);
                    return (
                      <label
                        key={item.configId}
                        className={`flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg text-xs cursor-pointer ${
                          checked ? 'bg-blue-50 text-blue-900 font-bold' : 'hover:bg-white text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setRelatedConfigIds((prev) =>
                                prev.includes(item.configId)
                                  ? prev.filter((id) => id !== item.configId)
                                  : [...prev, item.configId]
                              )
                            }
                            className="rounded text-blue-600"
                          />
                          <span className="truncate">{item.nameFa}</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">#{item.code}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {config?.relatedConfigs?.length ? (
                  config.relatedConfigs.map((rel) => (
                    <button
                      key={rel.configId}
                      type="button"
                      onClick={() => onSelectConfig(rel.configId)}
                      className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span className="font-mono text-[10px] bg-white px-1 rounded">#{rel.code}</span>
                      <span>{rel.nameFa}</span>
                    </button>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">کانفیگ مرتبطی ثبت نشده است.</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* بخش تصاویر پیوست (حداکثر ۳ تصویر) */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-emerald-600" />
              <span>تصاویر پیوست و مستندات تصویری ({images.length} / 3)</span>
            </h3>
            {isEditing && images.length < 3 && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => handleImageUpload(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>افزودن تصویر</span>
                </button>
              </>
            )}
          </div>

          {images.filter(isSafeImageSrc).length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {images.filter(isSafeImageSrc).map((img, idx) => (
                <div
                  key={idx}
                  className="relative group rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 aspect-video"
                >
                  <img
                    src={img}
                    alt={`تصویر ${idx + 1}`}
                    onClick={() => setPreviewImage(img)}
                    className="w-full h-full object-cover cursor-zoom-in"
                  />
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-2 left-2 p-1.5 rounded-xl bg-rose-600 text-white shadow-md hover:bg-rose-700 cursor-pointer"
                      title="حذف تصویر"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (isEditing) handleImageUpload(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-400"
            >
              {isEditing
                ? 'تصاویر را اینجا بکشید و رها کنید یا از دکمه «افزودن تصویر» استفاده نمایید (حداکثر ۳ تصویر، هر کدام تا ۵ مگابایت).'
                : 'تصویری برای این کانفیگ پیوست نشده است.'}
            </div>
          )}
        </div>

        {/* تحلیل اثرگذاری و تاریخچه تغییرات (در حالت مشاهده/ویرایش کانفیگ موجود) */}
        {!isCreatingNew && config && (
          <>
            <EntityLinksPanel
              mode="config"
              entityId={config.configId}
              currentUser={currentUser}
              onJumpToReport={onJumpToReport}
              onJumpToPermission={onJumpToPermission}
            />
            <AuditHistoryPanel entityName="Config" entityId={config.configId} />
          </>
        )}
      </form>

      {/* مودال پیش‌نمایش بزرگ تصویر */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs z-50 flex items-center justify-center p-6 cursor-zoom-out"
        >
          <img src={previewImage} alt="پیش‌نمایش" className="max-w-full max-h-full rounded-2xl shadow-2xl" />
        </div>
      )}
    </div>
  );
};
