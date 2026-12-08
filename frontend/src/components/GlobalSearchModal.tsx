import React, { useEffect, useRef, useState } from 'react';
import type { GlobalSearchItem, GlobalSearchResponse } from '../types';
import { searchApi } from '../api/client';
import { ArrowLeft, BarChart3, RefreshCw, Search, Shield, Sliders, X } from 'lucide-react';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToReport: (reportId: number) => void;
  onJumpToPermission: (permissionId: number) => void;
  onJumpToConfig: (configId: number) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onJumpToReport,
  onJumpToPermission,
  onJumpToConfig,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<GlobalSearchResponse | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setData(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (!query.trim()) {
      setData(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchApi.globalSearch(query.trim(), 7);
        setData(res);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const totalFound =
    (data?.totals.reports ?? 0) + (data?.totals.permissions ?? 0) + (data?.totals.configs ?? 0);

  const renderSection = (
    title: string,
    total: number,
    items: GlobalSearchItem[],
    colorClass: string,
    icon: React.ReactNode,
    onSelect: (id: number) => void
  ) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-2">
          <div className={`flex items-center gap-1.5 text-xs font-black ${colorClass}`}>
            {icon}
            <span>{title}</span>
          </div>
          <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
            {total.toLocaleString('fa-IR')} مورد
          </span>
        </div>
        <div className="space-y-1">
          {items.map((item) => (
            <button
              key={`${title}-${item.id}`}
              onClick={() => {
                onSelect(item.id);
                onClose();
              }}
              className="w-full text-right p-2.5 rounded-xl hover:bg-slate-100/90 border border-transparent hover:border-slate-200 flex items-center justify-between gap-3 transition-colors cursor-pointer group"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                    #{item.code}
                  </span>
                  <span className="text-xs font-bold text-slate-800 truncate">{item.title}</span>
                </div>
                {item.subtitle && (
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                )}
              </div>
              <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 transition-colors" />
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-start justify-center pt-16 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[78vh]"
      >
        {/* نوار ورودی جستجو */}
        <div className="p-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50/60">
          <Search className="w-5 h-5 text-blue-600 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی سراسری در گزارش‌ها، دسترسی‌ها و کانفیگ‌ها (نام، کد یا شرح)..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {loading && <RefreshCw className="w-4 h-4 text-blue-600 animate-spin shrink-0" />}
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono bg-slate-200/80 text-slate-600 rounded-md">
            ESC
          </kbd>
          <button
            onClick={onClose}
            aria-label="بستن جستجوی سراسری"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* نتایج */}
        <div className="p-4 overflow-y-auto space-y-5">
          {!query.trim() ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-slate-700">جستجوی یکپارچه در هر ۳ ماژول سیستم کا د گ</p>
              <p className="text-[11px] text-slate-500">
                عبارت مورد نظر را تایپ کنید تا هم‌زمان در گزارش‌ها، دسترسی‌ها و کانفیگ‌ها جستجو شود.
              </p>
            </div>
          ) : data && totalFound === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              هیچ نتیجه‌ای برای «<strong className="text-slate-800">{query}</strong>» یافت نشد.
            </div>
          ) : data ? (
            <>
              {renderSection(
                'گزارش‌ها',
                data.totals.reports,
                data.reports,
                'text-blue-700',
                <BarChart3 className="w-4 h-4" />,
                onJumpToReport
              )}
              {renderSection(
                'دسترسی‌ها',
                data.totals.permissions,
                data.permissions,
                'text-emerald-700',
                <Shield className="w-4 h-4" />,
                onJumpToPermission
              )}
              {renderSection(
                'کانفیگ‌ها',
                data.totals.configs,
                data.configs,
                'text-violet-700',
                <Sliders className="w-4 h-4" />,
                onJumpToConfig
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
