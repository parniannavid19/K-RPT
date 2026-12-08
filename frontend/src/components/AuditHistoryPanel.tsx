import React, { useEffect, useState } from 'react';
import type { AuditLogItem } from '../types';
import { auditApi } from '../api/client';
import { ChevronDown, ChevronUp, History, User as UserIcon } from 'lucide-react';

interface AuditHistoryPanelProps {
  entityName: 'Report' | 'Permission' | 'Config';
  entityId: number;
  refreshKey?: number;
}

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  Create: { label: 'ایجاد', color: 'bg-emerald-100 text-emerald-800' },
  Update: { label: 'ویرایش', color: 'bg-blue-100 text-blue-800' },
  Verify: { label: 'تایید نهایی', color: 'bg-emerald-600 text-white' },
  Delete: { label: 'حذف', color: 'bg-rose-100 text-rose-800' },
  LinkPermission: { label: 'اتصال دسترسی', color: 'bg-indigo-100 text-indigo-800' },
  UnlinkPermission: { label: 'قطع دسترسی', color: 'bg-amber-100 text-amber-800' },
  LinkConfig: { label: 'اتصال کانفیگ', color: 'bg-violet-100 text-violet-800' },
  UnlinkConfig: { label: 'قطع کانفیگ', color: 'bg-amber-100 text-amber-800' },
  LinkReport: { label: 'اتصال به گزارش', color: 'bg-sky-100 text-sky-800' },
  UnlinkReport: { label: 'قطع از گزارش', color: 'bg-amber-100 text-amber-800' },
};

export const AuditHistoryPanel: React.FC<AuditHistoryPanelProps> = ({
  entityName,
  entityId,
  refreshKey = 0,
}) => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    auditApi
      .getEntityHistory(entityName, entityId, 30)
      .then(setLogs)
      .catch(() => setLogs([]));
  }, [entityName, entityId, refreshKey]);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/80 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <span className="text-xs font-black text-slate-800">تاریخچه تغییرات و لاگ ممیزی (Audit Trail)</span>
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            {logs.length} رویداد
          </span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>

      {open && (
        <div className="px-5 pb-4 pt-1 border-t border-slate-100 space-y-2 max-h-72 overflow-y-auto">
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">هنوز تغییری برای این رکورد ثبت نشده است.</p>
          ) : (
            logs.map((log) => {
              const badge = ACTION_LABELS[log.actionType] || {
                label: log.actionType,
                color: 'bg-slate-100 text-slate-700',
              };
              return (
                <div
                  key={log.logId}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${badge.color}`}>
                        {badge.label}
                      </span>
                      <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                        <UserIcon className="w-3 h-3 text-slate-400" />
                        {log.userFullName}
                      </span>
                    </div>
                    {log.changeDetails && (
                      <p className="text-[11px] text-slate-600 leading-relaxed">{log.changeDetails}</p>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0" dir="ltr">
                    {new Date(log.createdAt).toLocaleString('fa-IR')}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
