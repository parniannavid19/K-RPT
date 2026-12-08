import React, { useMemo } from 'react';
import type { ConfigSummary } from '../types';
import { configsApi } from '../api/client';
import { useToast } from './Toast';
import { CopyX, Eye, Trash2, X } from 'lucide-react';

interface ConfigDuplicateModalProps {
  isOpen: boolean;
  onClose: () => void;
  allConfigs: ConfigSummary[];
  canDelete: boolean;
  onSelectConfig: (id: number) => void;
  onDeleted: () => void;
}

interface DuplicateGroup {
  key: string;
  reason: string;
  items: ConfigSummary[];
}

export const ConfigDuplicateModal: React.FC<ConfigDuplicateModalProps> = ({
  isOpen,
  onClose,
  allConfigs,
  canDelete,
  onSelectConfig,
  onDeleted,
}) => {
  const { showToast } = useToast();

  const groups = useMemo<DuplicateGroup[]>(() => {
    const norm = (s?: string) => (s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim().toLowerCase();
    const byFa = new Map<string, ConfigSummary[]>();
    const byEn = new Map<string, ConfigSummary[]>();

    for (const c of allConfigs) {
      const faKey = norm(c.nameFa);
      if (faKey) {
        const list = byFa.get(faKey) || [];
        list.push(c);
        byFa.set(faKey, list);
      }
      const enKey = norm(c.nameEn);
      if (enKey) {
        const list = byEn.get(enKey) || [];
        list.push(c);
        byEn.set(enKey, list);
      }
    }

    const res: DuplicateGroup[] = [];
    for (const [k, items] of byFa.entries()) {
      if (items.length > 1) res.push({ key: `fa-${k}`, reason: `نام فارسی تکراری: «${items[0].nameFa}»`, items });
    }
    for (const [k, items] of byEn.entries()) {
      if (items.length > 1) res.push({ key: `en-${k}`, reason: `نام انگلیسی تکراری: «${items[0].nameEn}»`, items });
    }
    return res;
  }, [allConfigs]);

  if (!isOpen) return null;

  const handleDelete = async (cfg: ConfigSummary) => {
    if (!window.confirm(`آیا از حذف کانفیگ «${cfg.nameFa}» (#${cfg.code}) اطمینان دارید؟`)) return;
    try {
      await configsApi.delete(cfg.configId);
      showToast('کانفیگ تکراری حذف شد.', 'success');
      onDeleted();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در حذف کانفیگ', 'error');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-amber-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <CopyX className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-800">تشخیص خودکار کانفیگ‌های تکراری</h3>
              <p className="text-[11px] text-slate-500">
                {groups.length > 0
                  ? `${groups.length} گروه تکراری بر اساس نام فارسی یا انگلیسی شناسایی شد`
                  : 'هیچ کانفیگ تکراری در سامانه یافت نشد'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3">
          {groups.length === 0 ? (
            <div className="p-10 text-center text-xs text-emerald-700 font-bold bg-emerald-50 rounded-2xl border border-emerald-100">
              تمامی کانفیگ‌های ثبت‌شده یکتا هستند و مورد تکراری مشاهده نشد.
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.key} className="border border-amber-200 rounded-2xl overflow-hidden bg-white">
                <div className="px-4 py-2 bg-amber-50/80 border-b border-amber-100 text-xs font-bold text-amber-900 flex items-center justify-between">
                  <span>{g.reason}</span>
                  <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded-lg border border-amber-200">
                    {g.items.length} مورد
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {g.items.map((item) => (
                    <div key={item.configId} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-violet-700">#{item.code}</span>
                          <span className="font-bold text-slate-800 truncate">{item.nameFa}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono truncate" dir="ltr">
                          {item.nameEn || '—'} | default: {item.defaultValue || '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            onSelectConfig(item.configId);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>مشاهده</span>
                        </button>
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(item)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                            title="حذف این مورد"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
