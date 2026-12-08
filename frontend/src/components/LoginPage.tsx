import React, { useState } from 'react';
import type { User } from '../types';
import { authApi } from '../api/client';
import { APP_VERSION_LABEL } from '../config/version';
import {
  AlertCircle,
  BarChart3,
  Database,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  RefreshCw,
  Shield,
  Sliders,
  User as UserIcon,
} from 'lucide-react';

interface LoginPageProps {
  onLoginSuccess: (user: User) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('لطفاً نام کاربری و کلمه عبور را وارد نمایید.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.login(username.trim(), password);
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.response?.data?.message || 'نام کاربری یا کلمه عبور نادرست است.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row overflow-hidden">
      {/* ستون راست: معرفی برند و هر ۳ زیرسیستم سامانه کا د گ */}
      <section className="lg:w-7/12 xl:w-3/5 bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        {/* افکت نوری پس‌زمینه */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-violet-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-8">
          {/* هویت برند */}
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
              <Database className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-2xl font-black tracking-tight text-white">K-RPT</span>
                <span className="text-xs font-bold bg-white/15 border border-white/20 text-blue-100 px-2.5 py-0.5 rounded-full">
                  {APP_VERSION_LABEL}
                </span>
              </div>
              <p className="text-xs text-blue-200 font-medium mt-0.5">سیستم کا د گ</p>
            </div>
          </div>

          {/* تیتر اصلی */}
          <div className="space-y-3 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-black leading-snug text-white">
              پلتفرم یکپارچه مدیریت، مستندسازی و پایش زیرسیستم‌های سازمان
            </h1>
            <p className="text-sm text-blue-100/85 leading-relaxed">
              تمامی ساختارهای کلیدی نرم‌افزار در یک سامانه متمرکز با قفل هم‌زمان، تایید کارشناسی، جستجوی سراسری و ثبت تاریخچه تغییرات گردآوری شده‌اند.
            </p>
          </div>

          {/* کارت‌های معرفی هر ۳ سیستم */}
          <div className="grid grid-cols-1 gap-4 pt-2 max-w-2xl">
            {/* سیستم ۱: گزارش‌ها */}
            <div className="p-4 rounded-2xl bg-white/8 hover:bg-white/12 border border-white/15 backdrop-blur-xs transition-colors flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-300 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-black text-white">۱. سامانه مدیریت و تبارشناسی گزارش‌ها</h2>
                <p className="text-xs text-blue-100/80 leading-relaxed">
                  درختواره جامع گزارش‌های سازمانی، بانک مرکزی فیلدها و پارامترها، مستندسازی فرمول‌های محاسباتی، موتور مقایسه هوشمند گزارش‌ها و پیش‌نمایش ساختاری.
                </p>
              </div>
            </div>

            {/* سیستم ۲: دسترسی‌ها */}
            <div className="p-4 rounded-2xl bg-white/8 hover:bg-white/12 border border-white/15 backdrop-blur-xs transition-colors flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-black text-white">۲. سامانه درختواره و سطوح دسترسی‌ها</h2>
                <p className="text-xs text-blue-100/80 leading-relaxed">
                  سازمان‌دهی سلسله‌مراتبی و نامحدود سطوح دسترسی ماژول‌ها، شناسنامه کامل هر دسترسی، کنترل وضعیت تایید کارشناسی و ورود و خروج اکسل.
                </p>
              </div>
            </div>

            {/* سیستم ۳: کانفیگ‌ها */}
            <div className="p-4 rounded-2xl bg-white/8 hover:bg-white/12 border border-white/15 backdrop-blur-xs transition-colors flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-violet-500/20 border border-violet-400/30 text-violet-300 flex items-center justify-center shrink-0">
                <Sliders className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-black text-white">۳. سامانه مدیریت کانفیگ‌ها و پیکربندی</h2>
                <p className="text-xs text-blue-100/80 leading-relaxed">
                  مستندسازی پارامترها و تنظیمات سیستمی، تعریف نوع متغیر و مقدار پیش‌فرض، ماتریس ارتباط بین کانفیگ‌ها، دسترسی‌ها و گزارش‌ها، مستندات تصویری و تشخیص موارد تکراری.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* فوتر ستون معرفی */}
        <div className="relative z-10 pt-8 mt-8 border-t border-white/10 flex items-center justify-between text-[11px] text-blue-200/80">
          <span>سامانه جامع کا د گ (K-RPT)</span>
          <span>دسترسی مجاز صرفاً برای کاربران احرازهویت‌شده</span>
        </div>
      </section>

      {/* ستون چپ: فرم ورود به سامانه */}
      <main className="lg:w-5/12 xl:w-2/5 flex items-center justify-center p-6 sm:p-10 bg-slate-50">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-200/50 p-7 sm:p-9 space-y-6">
          <div className="space-y-1.5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-black text-slate-900">ورود به حساب کاربری</h2>
            <p className="text-xs text-slate-500">
              برای مشاهده داشبورد و مدیریت ماژول‌ها، اطلاعات کاربری خود را وارد کنید.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-username" className="block text-xs font-bold text-slate-700">
                نام کاربری
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="نام کاربری خود را وارد کنید"
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-xs font-bold text-slate-700">
                کلمه عبور
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="کلمه عبور خود را وارد کنید"
                  className="w-full pr-10 pl-10 py-2.5 text-sm bg-slate-50 focus:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'مخفی کردن کلمه عبور' : 'نمایش کلمه عبور'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 transition-all active:scale-99 cursor-pointer mt-2"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>در حال احراز هویت...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>ورود به سامانه</span>
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
