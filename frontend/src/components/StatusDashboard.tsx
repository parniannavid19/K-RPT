import React, { useEffect, useState } from 'react';
import type { DashboardStats, SystemDomain, User } from '../types';
import { dashboardApi } from '../api/client';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Database,
  Edit3,
  Lock,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';

interface StatusDashboardProps {
  onNavigateDomain: (domain: SystemDomain) => void;
  currentUser: User | null;
  onOpenFieldBank?: () => void;
  onOpenAdminSettings?: () => void;
}

export const StatusDashboard: React.FC<StatusDashboardProps> = ({
  onNavigateDomain,
}) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchStats = async () => {
    setIsLoading(true);
    try {
      const data = await dashboardApi.getStats();
      setStats(data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Failed to fetch dashboard stats', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const calcRate = (verified: number, total: number) =>
    total > 0 ? Math.round((verified / total) * 1000) / 10 : 0;

  const reportsRate = stats ? calcRate(stats.reports.verified, stats.reports.total) : 0;
  const permissionsRate = stats ? calcRate(stats.permissions.verified, stats.permissions.total) : 0;
  const configsRate = stats ? calcRate(stats.configs.verified, stats.configs.total) : 0;

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-4 sm:p-6 space-y-6 select-none">
      {/* ۱. بنر خوش‌آمدگویی و هدر داشبورد */}
      <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 rounded-3xl p-6 text-white shadow-lg relative overflow-hidden">
        <div className="absolute left-0 top-0 bottom-0 w-96 bg-white/5 blur-3xl rounded-full pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="bg-white/15 border border-white/20 text-white text-xs px-3 py-1 rounded-full font-bold flex items-center gap-1.5 backdrop-blur-xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>داشبورد وضعیت یکپارچه</span>
              </span>
              <span className="text-blue-200 text-xs font-mono">سیستم کا د گ</span>
            </div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight text-white">
              پایش جامع وضعیت گزارش‌ها، دسترسی‌ها و کانفیگ‌ها
            </h1>
            <p className="text-xs text-blue-100/90 leading-relaxed max-w-2xl">
              خلاصه برخط وضعیت اعتبارسنجی، گزارش‌های در دست بررسی، درختواره دسترسی‌ها و کانفیگ‌های زیرسیستم‌های نرم‌افزار.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={fetchStats}
              disabled={isLoading}
              aria-label="تازه‌سازی آمار داشبورد"
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer backdrop-blur-xs"
              title="تازه‌سازی آمار"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>تازه‌سازی</span>
            </button>
            <div className="text-[11px] text-blue-100 bg-white/10 border border-white/15 px-3 py-2 rounded-xl flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-200" />
              <span>به‌روزرسانی: {lastUpdated.toLocaleTimeString('fa-IR')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* اسکلتون بارگذاری اولیه برای جلوگیری از پرش صفحه (CLS) */}
      {isLoading && !stats ? (
        <div className="space-y-6" aria-busy="true" aria-label="در حال بارگذاری داشبورد">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-2xl p-4 border border-slate-200/90 h-44 animate-shimmer space-y-3">
                <div className="h-4 w-28 bg-slate-200 rounded-lg" />
                <div className="h-8 w-24 bg-slate-200 rounded-xl" />
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="h-3 w-full bg-slate-100 rounded" />
                  <div className="h-3 w-4/5 bg-slate-100 rounded" />
                  <div className="h-3 w-3/4 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-3xl p-5 border border-slate-200/90 h-80 animate-shimmer space-y-4">
                <div className="h-6 w-40 bg-slate-200 rounded-xl" />
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="h-16 bg-slate-100 rounded-2xl" />
                  <div className="h-16 bg-slate-100 rounded-2xl" />
                  <div className="h-16 bg-slate-100 rounded-2xl" />
                  <div className="h-16 bg-slate-100 rounded-2xl" />
                </div>
                <div className="h-10 bg-slate-200 rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      ) : (
      <>

      {/* ۲. کارت‌های شاخص کلیدی بالا (Top Key Metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* کل موارد ثبت‌شده */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">کل موارد ثبت‌شده</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <Database className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900 font-mono">
                {stats ? stats.summary.totalEntities.toLocaleString('fa-IR') : '—'}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">موجودیت فعال</span>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
            <div className="flex items-center justify-between text-slate-600">
              <span>گزارش‌ها</span>
              <span className="font-mono font-bold text-blue-700">{(stats?.reports.total ?? 0).toLocaleString('fa-IR')}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>دسترسی‌ها</span>
              <span className="font-mono font-bold text-emerald-700">{(stats?.permissions.total ?? 0).toLocaleString('fa-IR')}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>کانفیگ‌ها</span>
              <span className="font-mono font-bold text-violet-700">{(stats?.configs.total ?? 0).toLocaleString('fa-IR')}</span>
            </div>
          </div>
        </div>

        {/* نرخ تایید نهایی */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">نرخ تایید نهایی</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-600 font-mono">
                {stats ? `${stats.summary.verificationRate}٪` : '—'}
              </span>
              <span className="text-[11px] text-emerald-700 font-bold">
                ({stats ? stats.summary.totalVerified.toLocaleString('fa-IR') : 0} تایید شده)
              </span>
            </div>
            {/* نوار پیشرفت */}
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${stats?.summary.verificationRate ?? 0}%` }}
              />
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
            <div className="flex items-center justify-between text-slate-600">
              <span>گزارش‌ها</span>
              <span className="font-mono font-bold text-blue-700">
                {stats && stats.reports.total > 0
                  ? `${Math.round((stats.reports.verified / stats.reports.total) * 1000) / 10}٪`
                  : '0٪'}{' '}
                <span className="text-[10px] text-slate-400 font-normal">({stats?.reports.verified ?? 0})</span>
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>دسترسی‌ها</span>
              <span className="font-mono font-bold text-emerald-700">
                {stats && stats.permissions.total > 0
                  ? `${Math.round((stats.permissions.verified / stats.permissions.total) * 1000) / 10}٪`
                  : '0٪'}{' '}
                <span className="text-[10px] text-slate-400 font-normal">({stats?.permissions.verified ?? 0})</span>
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>کانفیگ‌ها</span>
              <span className="font-mono font-bold text-violet-700">
                {stats && stats.configs.total > 0
                  ? `${Math.round((stats.configs.verified / stats.configs.total) * 1000) / 10}٪`
                  : '0٪'}{' '}
                <span className="text-[10px] text-slate-400 font-normal">({stats?.configs.verified ?? 0})</span>
              </span>
            </div>
          </div>
        </div>

        {/* در انتظار بررسی و اقدام */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">در انتظار بررسی و اقدام</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-amber-600 font-mono">
                {stats ? (stats.summary.totalPending + stats.summary.totalUnderReview).toLocaleString('fa-IR') : '—'}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">مورد بازبینی</span>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
            <div className="flex items-center justify-between text-slate-600">
              <span>گزارش‌ها</span>
              <span className="font-mono font-bold text-blue-700">
                {((stats?.reports.pending ?? 0) + (stats?.reports.underReview ?? 0)).toLocaleString('fa-IR')}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>دسترسی‌ها</span>
              <span className="font-mono font-bold text-emerald-700">
                {((stats?.permissions.pending ?? 0) + (stats?.permissions.underReview ?? 0)).toLocaleString('fa-IR')}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>کانفیگ‌ها</span>
              <span className="font-mono font-bold text-violet-700">
                {((stats?.configs.pending ?? 0) + (stats?.configs.underReview ?? 0)).toLocaleString('fa-IR')}
              </span>
            </div>
          </div>
        </div>

        {/* نشست‌های قفل و ویرایش هم‌زمان */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">نشست‌های فعال ویرایش</span>
              <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                <Lock className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-rose-600 font-mono">
                {stats ? stats.summary.totalLocked.toLocaleString('fa-IR') : '۰'}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">قفل همروندی</span>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
            <div className="flex items-center justify-between text-slate-600">
              <span>گزارش‌ها</span>
              <span className="font-mono font-bold text-blue-700">{(stats?.reports.locked ?? 0).toLocaleString('fa-IR')}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>دسترسی‌ها</span>
              <span className="font-mono font-bold text-emerald-700">{(stats?.permissions.locked ?? 0).toLocaleString('fa-IR')}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>کانفیگ‌ها</span>
              <span className="font-mono font-bold text-violet-700">{(stats?.configs.locked ?? 0).toLocaleString('fa-IR')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ۳. کارت‌های تفصیلی دامنه‌های اصلی (گزارش‌ها | دسترسی‌ها | کانفیگ‌ها) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* پنل ۱: گزارش‌ها (Reports Domain) */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between space-y-5 hover:border-blue-300 transition-all">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">وضعیت گزارش‌ها</h3>
                  <span className="text-[11px] text-slate-400">کاتالوگ و درختواره گزارش‌های سامانه</span>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200">
                {stats?.reports.total ?? 0} گزارش
              </span>
            </div>

            {/* کارت‌های ۴ وضعیت گزارش */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                <div className="flex items-center justify-between text-emerald-800 text-[11px] font-bold">
                  <span>تایید شده</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <div className="text-lg font-black text-emerald-700 font-mono">
                  {stats?.reports.verified ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-1">
                <div className="flex items-center justify-between text-blue-800 text-[11px] font-bold">
                  <span>قابل بررسی</span>
                  <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <div className="text-lg font-black text-blue-700 font-mono">
                  {stats?.reports.underReview ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1">
                <div className="flex items-center justify-between text-amber-800 text-[11px] font-bold">
                  <span>در انتظار</span>
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="text-lg font-black text-amber-700 font-mono">
                  {stats?.reports.pending ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-100 space-y-1">
                <div className="flex items-center justify-between text-rose-800 text-[11px] font-bold">
                  <span>قفل / ویرایش</span>
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                </div>
                <div className="text-lg font-black text-rose-700 font-mono">
                  {stats?.reports.locked ?? 0}
                </div>
              </div>
            </div>

            {/* نوار پیشرفت تایید گزارش‌ها */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 font-medium">پیشرفت تایید نهایی</span>
                <span className="font-mono font-bold text-blue-700">{reportsRate}٪</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div className="bg-blue-600 h-1.5 rounded-full transition-all duration-500" style={{ width: `${reportsRate}%` }} />
              </div>
            </div>

            {/* توضیحات تکمیلی */}
            <div className="text-[11px] text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              تعداد ماژول‌ها و شاخه‌های سازمانی: <strong className="text-slate-800 font-mono">{stats?.reports.totalNodes ?? 0}</strong> سطح.
              تمامی گزارش‌ها با پارامترها و فرمول‌های محاسباتی آماده بهره‌برداری هستند.
            </div>
          </div>

          {/* دکمه ورود به بخش گزارش‌ها */}
          <button
            onClick={() => onNavigateDomain('reports')}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98 cursor-pointer"
          >
            <span>ورود به مدیریت گزارش‌ها</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        {/* پنل ۲: دسترسی‌ها (Permissions Domain) */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between space-y-5 hover:border-emerald-300 transition-all">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">وضعیت دسترسی‌ها</h3>
                  <span className="text-[11px] text-slate-400">درختواره سلسله‌مراتبی و ماتریس امنیت</span>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                {stats?.permissions.total ?? 0} دسترسی
              </span>
            </div>

            {/* کارت‌های ۴ وضعیت دسترسی */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                <div className="flex items-center justify-between text-emerald-800 text-[11px] font-bold">
                  <span>تایید شده</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <div className="text-lg font-black text-emerald-700 font-mono">
                  {stats?.permissions.verified ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-1">
                <div className="flex items-center justify-between text-blue-800 text-[11px] font-bold">
                  <span>قابل بررسی</span>
                  <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <div className="text-lg font-black text-blue-700 font-mono">
                  {stats?.permissions.underReview ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1">
                <div className="flex items-center justify-between text-amber-800 text-[11px] font-bold">
                  <span>در انتظار</span>
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="text-lg font-black text-amber-700 font-mono">
                  {stats?.permissions.pending ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-100 space-y-1">
                <div className="flex items-center justify-between text-rose-800 text-[11px] font-bold">
                  <span>قفل / ویرایش</span>
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                </div>
                <div className="text-lg font-black text-rose-700 font-mono">
                  {stats?.permissions.locked ?? 0}
                </div>
              </div>
            </div>

            {/* نوار پیشرفت تایید دسترسی‌ها */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 font-medium">پیشرفت تایید نهایی</span>
                <span className="font-mono font-bold text-emerald-700">{permissionsRate}٪</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div className="bg-emerald-600 h-1.5 rounded-full transition-all duration-500" style={{ width: `${permissionsRate}%` }} />
              </div>
            </div>

            {/* توضیحات تکمیلی */}
            <div className="text-[11px] text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              تعداد کل سطوح و ماژول‌های درختی: <strong className="text-slate-800 font-mono">{stats?.permissions.totalNodes ?? 0}</strong> سطح.
              تمامی ۲۱ شاخه اصلی بر اساس چیدمان اختصاصی سازمان مرتب‌سازی شده‌اند.
            </div>
          </div>

          {/* دکمه ورود به بخش دسترسی‌ها */}
          <button
            onClick={() => onNavigateDomain('permissions')}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98 cursor-pointer"
          >
            <span>ورود به مدیریت دسترسی‌ها</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        {/* پنل ۳: کانفیگ‌ها (Configs Domain) */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between space-y-5 hover:border-violet-200 transition-all">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center font-bold">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">وضعیت کانفیگ‌ها</h3>
                  <span className="text-[11px] text-slate-400">پیکربندی پارامترها و تنظیمات سیستمی</span>
                </div>
              </div>
              <span className="text-xs font-black text-violet-700 bg-violet-50 px-2.5 py-1 rounded-xl border border-violet-100 font-mono">
                {stats?.configs.total ?? 0} کانفیگ
              </span>
            </div>

            {/* ۴ کارت وضعیت کانفیگ‌ها */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                <div className="flex items-center justify-between text-emerald-800 text-[11px] font-bold">
                  <span>تایید شده</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <div className="text-lg font-black text-emerald-700 font-mono">
                  {stats?.configs.verified ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-100 space-y-1">
                <div className="flex items-center justify-between text-sky-800 text-[11px] font-bold">
                  <span>قابل بررسی</span>
                  <Edit3 className="w-3.5 h-3.5 text-sky-600" />
                </div>
                <div className="text-lg font-black text-sky-700 font-mono">
                  {stats?.configs.underReview ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1">
                <div className="flex items-center justify-between text-amber-800 text-[11px] font-bold">
                  <span>در انتظار</span>
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="text-lg font-black text-amber-700 font-mono">
                  {stats?.configs.pending ?? 0}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-100 space-y-1">
                <div className="flex items-center justify-between text-rose-800 text-[11px] font-bold">
                  <span>قفل / ویرایش</span>
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                </div>
                <div className="text-lg font-black text-rose-700 font-mono">
                  {stats?.configs.locked ?? 0}
                </div>
              </div>
            </div>

            {/* نوار پیشرفت تایید کانفیگ‌ها */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 font-medium">پیشرفت تایید نهایی</span>
                <span className="font-mono font-bold text-violet-700">{configsRate}٪</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div className="bg-violet-600 h-1.5 rounded-full transition-all duration-500" style={{ width: `${configsRate}%` }} />
              </div>
            </div>

            {/* توضیحات تکمیلی */}
            <div className="text-[11px] text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between">
              <span>
                ماژول‌های درختی: <strong className="text-slate-800 font-mono">{stats?.configs.totalNodes ?? 0}</strong>
              </span>
              <span className="flex items-center gap-2">
                <span className="text-emerald-700 font-bold">فعال: {stats?.configs.active ?? 0}</span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-600 font-bold">غیرفعال: {stats?.configs.inactive ?? 0}</span>
              </span>
            </div>
          </div>

          {/* دکمه ورود به بخش کانفیگ‌ها */}
          <button
            onClick={() => onNavigateDomain('configs')}
            className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98 cursor-pointer"
          >
            <span>ورود به مدیریت کانفیگ‌ها</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ۴. بخش تحلیلی داشبورد: توزیع ماژول‌ها و آخرین فعالیت‌ها */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* توزیع گزارش‌ها بر اساس ماژول */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h4 className="text-xs font-black text-slate-900">توزیع گزارش‌ها در ماژول‌های برتر</h4>
            <span className="text-[10px] font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg">Top 6</span>
          </div>
          <div className="space-y-2.5">
            {(stats?.analytics?.topReportModules || []).map((m, idx) => {
              const maxVal = Math.max(1, ...(stats?.analytics?.topReportModules || []).map((x) => x.total));
              const pct = Math.round((m.total / maxVal) * 100);
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-700 font-bold truncate max-w-[70%]">{m.moduleName}</span>
                    <span className="font-mono text-slate-600">
                      {m.total.toLocaleString('fa-IR')} <span className="text-[10px] text-emerald-700">({m.verified} تایید)</span>
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* توزیع کانفیگ‌ها بر اساس ماژول */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h4 className="text-xs font-black text-slate-900">توزیع کانفیگ‌ها در ماژول‌های برتر</h4>
            <span className="text-[10px] font-mono text-violet-700 bg-violet-50 px-2 py-0.5 rounded-lg">Top 6</span>
          </div>
          <div className="space-y-2.5">
            {stats?.analytics?.topConfigModules?.length ? (
              stats.analytics.topConfigModules.map((m, idx) => {
                const maxVal = Math.max(1, ...(stats?.analytics?.topConfigModules || []).map((x) => x.total));
                const pct = Math.round((m.total / maxVal) * 100);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-700 font-bold truncate max-w-[70%]">{m.moduleName}</span>
                      <span className="font-mono text-slate-600">
                        {m.total.toLocaleString('fa-IR')} <span className="text-[10px] text-emerald-700">({m.verified} تایید)</span>
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-violet-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 py-6 text-center">
                هنوز ماژول درختی به کانفیگ‌ها منتسب نشده است.
              </p>
            )}
          </div>
        </div>

        {/* آخرین فعالیت‌ها (Audit Trail) + ماتریس ارتباطات */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h4 className="text-xs font-black text-slate-900">آخرین رویدادهای ممیزی (Audit Trail)</h4>
              <span className="text-[10px] font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg">
                {((stats?.summary.reportPermissionLinks ?? 0) + (stats?.summary.reportConfigLinks ?? 0)).toLocaleString('fa-IR')} ارتباط بین‌ماژولی
              </span>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {stats?.analytics?.recentActivity?.length ? (
                stats.analytics.recentActivity.map((act) => (
                  <div key={act.logId} className="p-2 rounded-xl bg-slate-50 border border-slate-100 text-[11px] space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800">{act.userFullName}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {new Date(act.createdAt).toLocaleTimeString('fa-IR')}
                      </span>
                    </div>
                    <p className="text-slate-600 truncate">{act.changeDetails || act.actionType}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 py-6 text-center">
                  با اولین ویرایش، تایید یا اتصال بین‌ماژولی، رویدادها اینجا ثبت می‌شوند.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
};
