import React, { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import type { ConfigSummary, ImportConfigRowDto } from '../types';
import { configsApi } from '../api/client';
import { useToast } from './Toast';
import { Download, FileSpreadsheet, RefreshCw, Upload, X } from 'lucide-react';

interface ConfigExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  allConfigs: ConfigSummary[];
  onImportSuccess: () => void;
}

export const ConfigExcelModal: React.FC<ConfigExcelModalProps> = ({
  isOpen,
  onClose,
  allConfigs,
  onImportSuccess,
}) => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedRows, setParsedRows] = useState<ImportConfigRowDto[]>([]);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const sample = [
      {
        'شناسه کانفیگ': '',
        'نام فارسی': 'حداکثر دفعات تلاش ورود',
        'نام انگلیسی': 'Max_Login_Attempts',
        'شرح فارسی': 'حداکثر دفعات تلاش ناموفق قبل از قفل حساب کاربری',
        'شرح انگلیسی': 'Maximum failed login attempts before locking user account',
        'نوع متغیر': 'number',
        'مقدار پیش فرض': '5',
        'محل اثرگذاری سیستم': 'سرویس احراز هویت',
        'ماژول': 'پیکربندی',
        'وضعیت فعال': 'بله',
      },
      {
        'شناسه کانفیگ': '',
        'نام فارسی': 'فعال بودن چاپ مجدد رسید',
        'نام انگلیسی': 'Receipt_Allow_Reprint',
        'شرح فارسی': 'امکان چاپ مجدد فاکتور فروش توسط صندوقدار',
        'شرح انگلیسی': 'Allow cashier to reprint sales receipt',
        'نوع متغیر': 'boolean',
        'مقدار پیش فرض': 'true',
        'محل اثرگذاری سیستم': 'صندوق فروش',
        'ماژول': 'صندوق فروش',
        'وضعیت فعال': 'بله',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ConfigsTemplate');
    XLSX.writeFile(wb, 'K-RPT_Configs_Template.xlsx');
    showToast('فایل نمونه اکسل دانلود شد.', 'info');
  };

  const handleExportAll = () => {
    const exportRows = allConfigs.map((c) => ({
      'شناسه کانفیگ': c.code,
      'نام فارسی': c.nameFa,
      'نام انگلیسی': c.nameEn || '',
      'نوع متغیر': c.variableType,
      'مقدار پیش فرض': c.defaultValue || '',
      'محل اثرگذاری سیستم': c.effectLocation || '',
      'ماژول': c.moduleNames.join('، '),
      'وضعیت فعال': c.isActive ? 'فعال' : 'غیرفعال',
      'وضعیت بازبینی': c.status === 3 ? 'تایید شده' : c.status === 2 ? 'قابل بررسی' : 'در انتظار',
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Configs');
    XLSX.writeFile(wb, `K-RPT_Configs_Export_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast(`${allConfigs.length} کانفیگ در فایل اکسل استخراج شد.`, 'success');
  };

  const getField = (row: Record<string, any>, keys: string[]): string => {
    for (const k of keys) {
      for (const rk of Object.keys(row)) {
        if (rk.trim().toLowerCase().includes(k.toLowerCase())) {
          const val = row[rk];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return String(val).trim();
          }
        }
      }
    }
    return '';
  };

  const handleFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const wb = XLSX.read(data, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw = XLSX.utils.sheet_to_json<Record<string, any>>(ws);

        const mapped: ImportConfigRowDto[] = raw
          .map((row) => {
            const nameFa = getField(row, ['نام فارسی', 'nameFa', 'persian']);
            const nameEn = getField(row, ['نام انگلیسی', 'nameEn', 'english']);
            const code = getField(row, ['شناسه کانفیگ', 'کد', 'code']);
            const descriptionFa = getField(row, ['شرح فارسی', 'توضیحات فارسی', 'descriptionFa']);
            const descriptionEn = getField(row, ['شرح انگلیسی', 'descriptionEn']);
            const variableType = getField(row, ['نوع متغیر', 'variableType', 'type']) || 'string';
            const defaultValue = getField(row, ['مقدار پیش فرض', 'پیش‌فرض', 'defaultValue']);
            const effectLocation = getField(row, ['محل اثرگذاری', 'effectLocation']);
            const moduleName = getField(row, ['ماژول', 'module']);
            const activeStr = getField(row, ['وضعیت فعال', 'فعال', 'isActive', 'status']);
            const isActive =
              activeStr === ''
                ? true
                : !['خیر', 'غیرفعال', 'false', '0', 'no'].includes(activeStr.toLowerCase());

            return {
              code: code || undefined,
              nameFa,
              nameEn: nameEn || undefined,
              descriptionFa: descriptionFa || undefined,
              descriptionEn: descriptionEn || undefined,
              variableType,
              defaultValue: defaultValue || undefined,
              effectLocation: effectLocation || undefined,
              moduleName: moduleName || undefined,
              isActive,
            };
          })
          .filter((r) => r.nameFa);

        setParsedRows(mapped);
        if (mapped.length === 0) {
          showToast('هیچ ردیف معتبری با ستون «نام فارسی» در فایل یافت نشد.', 'error');
        }
      } catch {
        showToast('خطا در خواندن فایل اکسل.', 'error');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleImportSubmit = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    try {
      const res = await configsApi.importExcel(parsedRows);
      showToast(res.message, 'success');
      setParsedRows([]);
      setFileName('');
      onImportSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'خطا در درون‌ریزی اکسل', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-800">ورود و خروج اکسل کانفیگ‌ها</h3>
              <p className="text-[11px] text-slate-400">درون‌ریزی دسته‌جمعی یا دریافت خروجی کامل از کانفیگ‌ها</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* دکمه‌های دانلود قالب و خروجی کل */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={handleDownloadTemplate}
              className="p-3.5 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>دانلود فایل نمونه (Template)</span>
            </button>
            <button
              onClick={handleExportAll}
              className="p-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>خروجی اکسل کل کانفیگ‌ها ({allConfigs.length})</span>
            </button>
          </div>

          {/* ناحیه بارگذاری فایل اکسل */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-violet-400 rounded-2xl p-8 text-center cursor-pointer bg-slate-50/50 transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            <Upload className="w-8 h-8 text-violet-500 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">
              {fileName ? `فایل انتخاب‌شده: ${fileName}` : 'فایل اکسل کانفیگ‌ها را اینجا بکشید یا کلیک کنید'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              فرمت‌های مجاز: .xlsx, .xls — شناسه خالی به صورت خودکار تولید می‌شود
            </p>
          </div>

          {/* پیش‌نمایش ردیف‌های خوانده‌شده */}
          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>پیش‌نمایش داده‌های آماده ثبت ({parsedRows.length} ردیف)</span>
                <button
                  onClick={() => {
                    setParsedRows([]);
                    setFileName('');
                  }}
                  className="text-rose-600 text-[11px]"
                >
                  پاک کردن
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl">
                <table className="w-full text-right text-[11px]">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="p-2">شناسه</th>
                      <th className="p-2">نام فارسی</th>
                      <th className="p-2">نوع</th>
                      <th className="p-2">ماژول</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.slice(0, 30).map((r, i) => (
                      <tr key={i}>
                        <td className="p-2 font-mono text-slate-500">{r.code || 'خودکار'}</td>
                        <td className="p-2 font-bold text-slate-800">{r.nameFa}</td>
                        <td className="p-2 font-mono">{r.variableType}</td>
                        <td className="p-2 text-violet-700">{r.moduleName || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
          >
            بستن
          </button>
          <button
            onClick={handleImportSubmit}
            disabled={parsedRows.length === 0 || importing}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white flex items-center gap-1.5 cursor-pointer"
          >
            {importing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{importing ? 'در حال ثبت...' : `درون‌ریزی ${parsedRows.length} کانفیگ`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
