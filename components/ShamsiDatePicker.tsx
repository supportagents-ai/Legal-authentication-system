"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { 
  Calendar as CalendarIcon, 
  ChevronRight, 
  ChevronLeft, 
  Check, 
  Clock, 
  RotateCcw, 
  X
} from "lucide-react";
import { shamsiToGregorian, getTodayShamsiString } from "@/lib/utils";

interface ShamsiDatePickerProps {
  value: string;
  onChange: (val: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
  required?: boolean;
  hasError?: boolean;
}

const SHAMSI_MONTHS = [
  { id: 1, name: "فروردین", days: 31 },
  { id: 2, name: "اردیبهشت", days: 31 },
  { id: 3, name: "خرداد", days: 31 },
  { id: 4, name: "تیر", days: 31 },
  { id: 5, name: "مرداد", days: 31 },
  { id: 6, name: "شهریور", days: 31 },
  { id: 7, name: "مهر", days: 30 },
  { id: 8, name: "آبان", days: 30 },
  { id: 9, name: "آذر", days: 30 },
  { id: 10, name: "دی", days: 30 },
  { id: 11, name: "بهمن", days: 30 },
  { id: 12, name: "اسفند", days: 29 },
];

const WEEK_DAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

export default function ShamsiDatePicker({
  value,
  onChange,
  label,
  placeholder = "",
  className = "",
  required = false,
  hasError = false,
}: ShamsiDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Parse initial Shamsi date
  const parsedDate = useMemo(() => {
    const today = getTodayShamsiString();
    const target = (value && value.includes("/")) ? value : today;
    const parts = target.split("/").map(p => parseInt(p, 10));
    const year = parts[0] && !isNaN(parts[0]) ? parts[0] : 1405;
    const month = parts[1] && !isNaN(parts[1]) ? Math.min(12, Math.max(1, parts[1])) : 3;
    const day = parts[2] && !isNaN(parts[2]) ? Math.min(31, Math.max(1, parts[2])) : 4;
    return { year, month, day };
  }, [value]);

  const [viewYear, setViewYear] = useState<number>(parsedDate.year);
  const [viewMonth, setViewMonth] = useState<number>(parsedDate.month);

  // Sync with value changes
  useEffect(() => {
    setViewYear(parsedDate.year);
    setViewMonth(parsedDate.month);
  }, [parsedDate.year, parsedDate.month]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Is leap year in Shamsi calendar (approx 33-year cycle)
  const isLeapYear = (jy: number) => {
    return [1, 5, 9, 13, 17, 22, 26, 30].includes(jy % 33);
  };

  // Total days in the currently viewed month
  const totalDays = useMemo(() => {
    if (viewMonth <= 6) return 31;
    if (viewMonth <= 11) return 30;
    return isLeapYear(viewYear) ? 30 : 29;
  }, [viewYear, viewMonth]);

  // Calculate starting day of week for day 1 (0 = شنبه, 6 = جمعه)
  const startDayOfWeek = useMemo(() => {
    try {
      const gDate = shamsiToGregorian(viewYear, viewMonth, 1);
      // JS: 0 = Sun, 1 = Mon, ..., 6 = Sat
      // Shamsi: 0 = Sat, 1 = Sun, 2 = Mon, 3 = Tue, 4 = Wed, 5 = Thu, 6 = Fri
      return (gDate.getDay() + 1) % 7;
    } catch {
      return 0;
    }
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const formattedMonth = String(viewMonth).padStart(2, "0");
    const formattedDay = String(day).padStart(2, "0");
    const formattedDate = `${viewYear}/${formattedMonth}/${formattedDay}`;
    onChange(formattedDate);
    setIsOpen(false);
  };

  const handleSetToday = () => {
    const today = getTodayShamsiString();
    onChange(today);
    setIsOpen(false);
  };

  const handleSetYesterday = () => {
    const today = getTodayShamsiString();
    const parts = today.split("/").map(Number);
    let y = parts[0];
    let m = parts[1];
    let d = parts[2] - 1;
    if (d < 1) {
      m -= 1;
      if (m < 1) {
        m = 12;
        y -= 1;
      }
      d = (m <= 6) ? 31 : (m <= 11) ? 30 : isLeapYear(y) ? 30 : 29;
    }
    const res = `${y}/${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}`;
    onChange(res);
    setIsOpen(false);
  };

  const currentMonthName = SHAMSI_MONTHS.find(m => m.id === viewMonth)?.name || "فروردین";

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <div className="mb-1">
          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
            {label} {required && <span className="text-rose-500">*</span>}
          </label>
        </div>
      )}

      {/* Clickable Readonly Input Button */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-3 py-2 bg-white dark:bg-slate-900 border ${
          hasError
            ? "border-rose-500 ring-2 ring-rose-500/20"
            : "border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500"
        } rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer shadow-2xs transition-all group select-none min-h-[38px]`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
            <CalendarIcon className="w-3.5 h-3.5" />
          </div>
          {value ? (
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs" dir="ltr">
              {value}
            </span>
          ) : placeholder ? (
            <span className="text-slate-400 dark:text-slate-500 text-xs" dir="ltr">
              {placeholder}
            </span>
          ) : (
            <span className="text-transparent text-xs select-none">
              &nbsp;
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {value && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
              title="پاک کردن تاریخ"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="text-[10px] bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-50 dark:group-hover:bg-blue-950 text-slate-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 px-2 py-0.5 rounded-md font-semibold transition-colors">
            تقویم
          </span>
        </div>
      </div>

      {/* Calendar Popup Dialog */}
      {isOpen && (
        <div 
          className="absolute z-50 top-full mt-1.5 right-0 w-72 sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-3.5 text-slate-800 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150"
          dir="rtl"
        >
          {/* Header: Month and Year selector */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
              title="ماه قبل"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth}
                onChange={e => setViewMonth(Number(e.target.value))}
                className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white cursor-pointer focus:outline-none"
              >
                {SHAMSI_MONTHS.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={e => setViewYear(Number(e.target.value))}
                className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold font-mono text-slate-900 dark:text-white cursor-pointer focus:outline-none"
                dir="ltr"
              >
                {[1401, 1402, 1403, 1404, 1405, 1406, 1407].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
              title="ماه بعد"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Labels (شنبه تا جمعه) */}
          <div className="grid grid-cols-7 gap-1 pt-2.5 pb-1 text-center">
            {WEEK_DAYS.map((day, idx) => (
              <span 
                key={day} 
                className={`text-[11px] font-bold ${idx === 6 ? "text-rose-500" : "text-slate-400"}`}
              >
                {day}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 pt-1">
            {/* Empty slots before first day */}
            {Array.from({ length: startDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-7 w-7" />
            ))}

            {/* Days of month */}
            {Array.from({ length: totalDays }).map((_, idx) => {
              const dayNum = idx + 1;
              const isSelected = 
                parsedDate.year === viewYear && 
                parsedDate.month === viewMonth && 
                parsedDate.day === dayNum;
              const isFriday = (startDayOfWeek + idx) % 7 === 6;

              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() => handleSelectDay(dayNum)}
                  className={`h-7 w-full rounded-lg text-xs font-mono font-bold transition-all flex items-center justify-center cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-xs scale-105"
                      : isFriday
                        ? "text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Quick Shortcuts */}
          <div className="pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1 text-[11px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSetToday}
                className="px-2 py-1 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 rounded-md font-bold transition-colors cursor-pointer"
              >
                امروز
              </button>
              <button
                type="button"
                onClick={handleSetYesterday}
                className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 rounded-md font-medium transition-colors cursor-pointer"
              >
                دیروز
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-2 py-1"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
