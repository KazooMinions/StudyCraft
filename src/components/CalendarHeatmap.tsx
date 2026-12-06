/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState } from "react";
import { StudySession, Countdown } from "../types";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";

interface CalendarHeatmapProps {
  sessions: StudySession[];
  onSelectDay: (date: string) => void;
  selectedDate: string | null;
  siteTheme?: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
  countdowns?: Countdown[];
}

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun", 
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

// Determine activity levels (0 to 5) based on study duration (in seconds)
// 0: 0s, 1: 1s-30m, 2: 30m-1h, 3: 1h-1.5h, 4: 1.5h-2h, 5: >2h
const getActivityLevel = (seconds: number): number => {
  if (seconds <= 0) return 0;
  if (seconds < 1800) return 1;    // < 30 min
  if (seconds < 3600) return 2;    // < 1 hour
  if (seconds < 5400) return 3;    // < 1.5 hours
  if (seconds < 7200) return 4;    // < 2 hours
  return 5;                        // >= 2 hours
};

// Help helper for visual descriptions of duration
const formatDurationSimple = (seconds: number): string => {
  if (seconds <= 0) return "0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) {
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${m}m`;
};

const formatFullDate = (dateStr: string): string => {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  return `${day} ${monthNames[month] || parts[1]} ${year}`;
};

export const CalendarHeatmap: React.FC<CalendarHeatmapProps> = ({
  sessions,
  onSelectDay,
  selectedDate,
  siteTheme,
  countdowns
}) => {
  const isMinecraft = siteTheme === 'minecraft' || siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end';
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [currentRangeLabel, setCurrentRangeLabel] = useState("");
  const [tooltip, setTooltip] = useState<{
    date: string;
    durationLabel: string;
    x: number;
    y: number;
    exams?: string[];
  } | null>(null);

  useEffect(() => {
    if (!tooltip) return;
    const handleDismiss = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement;
      if (target && target.closest(".day-cell")) {
        return;
      }
      setTooltip(null);
    };
    const timer = setTimeout(() => {
      document.addEventListener("click", handleDismiss);
      document.addEventListener("touchstart", handleDismiss);
    }, 50);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", handleDismiss);
      document.removeEventListener("touchstart", handleDismiss);
    };
  }, [tooltip]);

  // Create date-to-seconds map for easy lookup
  const dateMap = React.useMemo(() => {
    const map: { [key: string]: number } = {};
    sessions.forEach((s) => {
      map[s.date] = (map[s.date] || 0) + s.duration;
    });
    return map;
  }, [sessions]);

  const todayStr = React.useMemo(() => {
    const today = new Date();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    return `${today.getFullYear()}-${mm}-${dd}`;
  }, []);

  // Generate the list of last 12 months (potentially extended into the future based on countdowns)
  const monthsData = React.useMemo(() => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();

    let endMonth = currentMonth;
    let endYear = currentYear;

    if (countdowns && countdowns.length > 0) {
      let maxDate: Date | null = null;
      countdowns.forEach((c) => {
        if (c.date) {
          const d = new Date(c.date);
          if (!isNaN(d.getTime())) {
            if (!maxDate || d > maxDate) {
              maxDate = d;
            }
          }
        }
      });

      if (maxDate) {
        const targetEnd = new Date(maxDate.getTime());
        // Extend to at least a month after the furthest exam countdown
        targetEnd.setMonth(targetEnd.getMonth() + 1);

        if (
          targetEnd.getFullYear() > currentYear ||
          (targetEnd.getFullYear() === currentYear && targetEnd.getMonth() > currentMonth)
        ) {
          endMonth = targetEnd.getMonth();
          endYear = targetEnd.getFullYear();
        }
      }
    }

    // Determine starting month (historically 11 months ago from today)
    let startMonth = currentMonth - 11;
    let startYear = currentYear;
    if (startMonth < 0) {
      startMonth += 12;
      startYear -= 1;
    }

    // Calculate total months to render
    const totalMonths = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;

    const data = [];
    for (let i = 0; i < totalMonths; i++) {
      let targetMonth = startMonth + i;
      let targetYear = startYear;
      while (targetMonth >= 12) {
        targetMonth -= 12;
        targetYear += 1;
      }

      // First day of month
      const firstDay = new Date(targetYear, targetMonth, 1);
      const startDayOfWeek = firstDay.getDay(); // 0: Sunday, etc.

      // Total days in month
      const totalDays = new Date(targetYear, targetMonth + 1, 0).getDate();

      data.push({
        year: targetYear,
        monthIndex: targetMonth,
        monthName: MONTHS_SHORT[targetMonth],
        startDayOfWeek,
        totalDays,
      });
    }
    return data;
  }, [countdowns]);

  // Update current visible month label on scroll
  const handleScroll = () => {
    setTooltip(null);
    const el = scrollContainerRef.current;
    if (!el) return;

    const scrollLeft = el.scrollLeft;
    const scrollWidth = el.scrollWidth;
    const clientWidth = el.clientWidth;
    const maxScroll = scrollWidth - clientWidth;

    if (maxScroll <= 0) {
      if (monthsData.length > 0) {
        const first = monthsData[0];
        const last = monthsData[monthsData.length - 1];
        setCurrentRangeLabel(`${first.monthName} ${String(first.year).slice(-2)} – ${last.monthName} ${String(last.year).slice(-2)}`);
      }
      return;
    }

    const pct = scrollLeft / maxScroll;
    const idx = Math.min(
      monthsData.length - 1,
      Math.max(0, Math.round(pct * (monthsData.length - 1)))
    );

    // Show label centered around selected month
    const startIdx = Math.max(0, idx - 1);
    const endIdx = Math.min(monthsData.length - 1, idx + 1);
    const start = monthsData[startIdx];
    const end = monthsData[endIdx];
    
    setCurrentRangeLabel(`${start.monthName} – ${end.monthName}`);
  };

  // Scroll calendar
  const scrollCalendar = (direction: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollWidth = el.clientWidth * 0.75;
    el.scrollBy({
      left: direction * scrollWidth,
      behavior: "smooth"
    });
  };

  // Auto scroll to the end (most recent month) on mount
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
    handleScroll();
  }, [monthsData]);

  // Color classes for cells (using emerald variations matching standard modern theme)
  const getCellColorClass = (level: number, isSelected: boolean): string => {
    const isMc = siteTheme === 'minecraft' || siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end';
    const baseClasses = isMc 
      ? "day-cell w-3 h-3 rounded-none transition-all cursor-pointer relative duration-100 hover:scale-[1.2] hover:z-10"
      : "day-cell w-3 h-3 rounded-[2.5px] transition-all cursor-pointer relative duration-100 hover:scale-[1.25] hover:z-10";
    
    const selectedRing = isSelected 
      ? isMc 
        ? " ring-2 ring-yellow-400" 
        : " ring-1.5 ring-slate-800 dark:ring-white ring-offset-1 dark:ring-offset-slate-900" 
      : "";

    if (isMc) {
      if (siteTheme === 'minecraft_end') {
        switch (level) {
          case 1:
            return `${baseClasses} bg-[#31144c] border border-purple-950/45 ${selectedRing}`;
          case 2:
            return `${baseClasses} bg-[#582485] border border-purple-950/45 ${selectedRing}`;
          case 3:
            return `${baseClasses} bg-[#8a44c7] border border-purple-950/45 ${selectedRing}`;
          case 4:
            return `${baseClasses} bg-[#be7ef2] border border-purple-950/45 ${selectedRing}`;
          case 5:
            return `${baseClasses} bg-[#e9ccff] border border-purple-950/50 ${selectedRing}`;
          default:
            return `${baseClasses} bg-[#13091c] border border-purple-950/40 ${selectedRing}`;
        }
      } else if (siteTheme === 'minecraft_nether') {
        switch (level) {
          case 1:
            return `${baseClasses} bg-[#3d1111] border border-red-950/45 ${selectedRing}`;
          case 2:
            return `${baseClasses} bg-[#6e1b1b] border border-red-950/45 ${selectedRing}`;
          case 3:
            return `${baseClasses} bg-[#b33232] border border-red-950/45 ${selectedRing}`;
          case 4:
            return `${baseClasses} bg-[#e66767] border border-red-950/45 ${selectedRing}`;
          case 5:
            return `${baseClasses} bg-[#ffc4c4] border border-red-950/50 ${selectedRing}`;
          default:
            return `${baseClasses} bg-[#160808] border border-red-950/40 ${selectedRing}`;
        }
      } else {
        switch (level) {
          case 1:
            return `${baseClasses} bg-[#234227] border border-green-950/45 ${selectedRing}`;
          case 2:
            return `${baseClasses} bg-[#3a6b3d] border border-green-950/45 ${selectedRing}`;
          case 3:
            return `${baseClasses} bg-[#5ca160] border border-green-950/45 ${selectedRing}`;
          case 4:
            return `${baseClasses} bg-[#8cd491] border border-green-950/45 ${selectedRing}`;
          case 5:
            return `${baseClasses} bg-[#c2f2c5] border border-green-950/50 ${selectedRing}`;
          default:
            return `${baseClasses} bg-[#111d13] border border-green-950/40 ${selectedRing}`;
        }
      }
    }

    switch (level) {
      case 1:
        return `${baseClasses} bg-emerald-100/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 ${selectedRing}`;
      case 2:
        return `${baseClasses} bg-emerald-200 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200 ${selectedRing}`;
      case 3:
        return `${baseClasses} bg-emerald-400/80 dark:bg-emerald-800/80 text-white ${selectedRing}`;
      case 4:
        return `${baseClasses} bg-emerald-500 dark:bg-emerald-600 text-white ${selectedRing}`;
      case 5:
        return `${baseClasses} bg-emerald-600 dark:bg-emerald-400 text-white ${selectedRing}`;
      default:
        return `${baseClasses} bg-slate-100 dark:bg-slate-800/60 ${selectedRing}`;
    }
  };

  const containerClass = isMinecraft
    ? 'relative-heatmap-container relative mc-card p-5'
    : siteTheme === 'mac'
      ? 'relative-heatmap-container relative bg-white dark:bg-slate-900 border border-slate-200/40 dark:border-slate-850/40 rounded-3xl p-5 shadow-md mac-card'
      : 'relative-heatmap-container relative bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 rounded-2xl p-5 shadow-sm';

  return (
    <div className={containerClass}>
      {siteTheme === 'mac' && (
        <div className="flex gap-1 pb-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
        </div>
      )}
      {/* Title & Scroll controls */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className={`text-sm font-semibold tracking-tight ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-800 dark:text-slate-200'}`}>
            Study Consistency
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Heatmap of study blocks across the last 12 months
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => scrollCalendar(-1)}
            className={isMinecraft ? 'mc-btn px-2 py-0.5 text-xs font-bold' : 'w-7 h-7 flex items-center justify-center rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-600 transition'}
          >
            <ChevronLeft size={14} />
          </button>
          <span className={`text-xs font-semibold min-w-[100px] text-center px-1 ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-500 dark:text-slate-400'}`}>
            {currentRangeLabel}
          </span>
          <button
            onClick={() => scrollCalendar(1)}
            className={isMinecraft ? 'mc-btn px-2 py-0.5 text-xs font-bold' : 'w-7 h-7 flex items-center justify-center rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-600 transition'}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Grid Container */}
      <div 
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-slate-250 dark:scrollbar-thumb-slate-850 scrollbar-track-transparent select-none"
      >
        {monthsData.map((m, mIdx) => {
          // Render prepending empty blocks for calendar offset
          const emptyCells = Array.from({ length: m.startDayOfWeek });
          const dayCells = Array.from({ length: m.totalDays }, (_, i) => i + 1);

          return (
            <div key={`${m.year}-${m.monthIndex}`} className="flex-shrink-0">
              {/* Month Header */}
              <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                {m.monthName} <span className="opacity-60 text-[9px]">{m.year}</span>
              </div>

              {/* 7 Columns Grid */}
              <div className="grid grid-cols-7 gap-1">
                {emptyCells.map((_, i) => (
                  <div key={`empty-${i}`} className="w-3 h-3 bg-transparent pointer-events-none" />
                ))}
                {dayCells.map((dayNum) => {
                  const mm = String(m.monthIndex + 1).padStart(2, "0");
                  const dd = String(dayNum).padStart(2, "0");
                  const dateStr = `${m.year}-${mm}-${dd}`;
                  const dailySeconds = dateMap[dateStr] || 0;
                  const level = getActivityLevel(dailySeconds);
                  const isSelected = selectedDate === dateStr;

                  const dayCountdowns = (countdowns || []).filter(
                    (c) => c.date && c.date.startsWith(dateStr)
                  );
                  const hasCountdown = dayCountdowns.length > 0;
                  const ringColor = hasCountdown ? (dayCountdowns[0].color || "#ef4444") : null;
                  const examsList = dayCountdowns.map(cd => `${cd.emoji || "📅"} ${cd.name}`);

                  const customStyle: React.CSSProperties = ringColor ? {
                    outline: `2.5px solid ${ringColor}`,
                    outlineOffset: "1px",
                    borderRadius: isMinecraft ? "0px" : "2px",
                    zIndex: 2,
                  } : {};

                  const isToday = dateStr === todayStr;

                  return (
                    <div
                      key={dateStr}
                      onClick={() => onSelectDay(dateStr)}
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const pContainer = e.currentTarget.closest(".relative-heatmap-container");
                        const parentRect = pContainer?.getBoundingClientRect();
                        if (parentRect) {
                          setTooltip({
                            date: dateStr,
                            durationLabel: formatDurationSimple(dailySeconds),
                            x: rect.left - parentRect.left + rect.width / 2,
                            y: rect.top - parentRect.top,
                            exams: examsList,
                          });
                        }
                      }}
                      onMouseLeave={() => setTooltip(null)}
                      onTouchStart={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const pContainer = e.currentTarget.closest(".relative-heatmap-container");
                        const parentRect = pContainer?.getBoundingClientRect();
                        if (parentRect) {
                          setTooltip({
                            date: dateStr,
                            durationLabel: formatDurationSimple(dailySeconds),
                            x: rect.left - parentRect.left + rect.width / 2,
                            y: rect.top - parentRect.top,
                            exams: examsList,
                          });
                        }
                      }}
                      className={`${getCellColorClass(level, isSelected)} flex items-center justify-center`}
                      style={customStyle}
                      title={`${dateStr}: ${formatDurationSimple(dailySeconds)} studied${
                        hasCountdown ? ` - Exam: ${dayCountdowns[0].name}` : ""
                      }${isToday ? " (Today)" : ""}`}
                    >
                      {isToday && (
                        <span className={`w-1 h-1 rounded-full absolute ${
                          isMinecraft 
                            ? 'bg-yellow-400' 
                            : 'bg-indigo-500 dark:bg-amber-400 shadow-[0_0_3px_rgba(245,158,11,0.8)]'
                        }`} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend & Help Info */}
      <div className="flex flex-wrap items-center justify-between border-t border-slate-50 dark:border-slate-800/40 pt-3 mt-1 text-[11px] text-slate-400 dark:text-slate-500">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span>Less</span>
          {siteTheme === 'minecraft_end' ? (
            <>
              <div className="w-2.5 h-2.5 rounded-none bg-[#13091c] border border-purple-950/40" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#31144c] border border-purple-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#582485] border border-purple-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#8a44c7] border border-purple-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#be7ef2] border border-purple-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#e9ccff] border border-purple-950/50" />
            </>
          ) : siteTheme === 'minecraft_nether' ? (
            <>
              <div className="w-2.5 h-2.5 rounded-none bg-[#160808] border border-red-950/40" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#3d1111] border border-red-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#6e1b1b] border border-red-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#b33232] border border-red-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#e66767] border border-red-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#ffc4c4] border border-red-950/50" />
            </>
          ) : siteTheme === 'minecraft' ? (
            <>
              <div className="w-2.5 h-2.5 rounded-none bg-[#111d13] border border-green-950/40" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#234227] border border-green-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#3a6b3d] border border-green-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#5ca160] border border-green-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#8cd491] border border-green-950/45" />
              <div className="w-2.5 h-2.5 rounded-none bg-[#c2f2c5] border border-green-950/50" />
            </>
          ) : (
            <>
              <div className="w-2.5 h-2.5 rounded-[1.5px] bg-slate-100 dark:bg-slate-800/60" />
              <div className="w-2.5 h-2.5 rounded-[1.5px] bg-emerald-100 dark:bg-emerald-950/40" />
              <div className="w-2.5 h-2.5 rounded-[1.5px] bg-emerald-250 dark:bg-emerald-900/50" />
              <div className="w-2.5 h-2.5 rounded-[1.5px] bg-emerald-400/80 dark:bg-emerald-800/80" />
              <div className="w-2.5 h-2.5 rounded-[1.5px] bg-emerald-500 dark:bg-emerald-600" />
              <div className="w-2.5 h-2.5 rounded-[1.5px] bg-emerald-600 dark:bg-emerald-400" />
            </>
          )}
          <span>More</span>
          <span className="opacity-60 ml-2">
            (0 · 30m · 1h · 1.5h · 2h+)
          </span>
          <span className="mx-2 opacity-30 select-none">|</span>
          <span className="flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full inline-block ${
              isMinecraft ? 'bg-yellow-400' : 'bg-indigo-500 dark:bg-amber-400 shadow-[0_0_2px_rgba(245,158,11,0.8)]'
            }`} />
            <span>Today</span>
          </span>
        </div>
        <div className="flex items-center gap-1 opacity-75 mt-1 sm:mt-0">
          <Info size={11} />
          <span>Click a day cell to see session logs</span>
        </div>
      </div>

      {tooltip && (
        <div
          className="absolute z-50 pointer-events-none transition-all duration-150 ease-out"
          style={{
            left: `${tooltip.x}px`,
            top: `${tooltip.y - 8}px`,
            transform: "translate(-50%, -100%)",
          }}
        >
          <div className={`${
            isMinecraft
              ? siteTheme === 'minecraft_end'
                ? 'mc-card px-3 py-1.5 text-xs text-white border-2 border-[#5c035c] bg-[#1a0523] font-mono shadow-md relative'
                : siteTheme === 'minecraft_nether'
                  ? 'mc-card px-3 py-1.5 text-xs text-white border-2 border-[#5c0d0d] bg-[#240505] font-mono shadow-md relative'
                  : 'mc-card px-3 py-1.5 text-xs text-black border-2 border-black bg-[#cfc7b9] font-mono shadow-md relative'
              : 'bg-slate-900/95 dark:bg-slate-950 text-white text-xs px-3 py-1.5 rounded-xl shadow-lg border border-slate-750 backdrop-blur-xs flex flex-col gap-0.5 relative'
          }`}>
            <span className={isMinecraft ? 'font-bold' : 'font-semibold text-slate-300 text-[10px] uppercase tracking-wider block'}>
              {formatFullDate(tooltip.date)}
            </span>
            <span className={`${
              isMinecraft 
                ? siteTheme === 'minecraft_end' 
                  ? 'text-purple-400 font-bold' 
                  : siteTheme === 'minecraft_nether' 
                    ? 'text-red-400 font-bold' 
                    : 'text-green-800 font-bold' 
                : 'text-emerald-400 font-medium font-mono text-[11px] block'
            }`}>
              ⚡ {tooltip.durationLabel} studied
            </span>
            {tooltip.exams && tooltip.exams.length > 0 && (
              <div className={`mt-1.5 pt-1.5 border-t ${
                isMinecraft 
                  ? 'border-dashed border-stone-400' 
                  : 'border-slate-800/80 dark:border-slate-800'
              } flex flex-col gap-1`}>
                {tooltip.exams.map((exam, i) => (
                  <span key={i} className={`flex items-center gap-1 text-[10px] ${
                    isMinecraft
                      ? siteTheme === 'minecraft_end'
                        ? 'text-purple-300 font-bold'
                        : siteTheme === 'minecraft_nether'
                          ? 'text-red-300 font-bold'
                          : 'text-stone-800 font-bold'
                      : 'text-rose-400 dark:text-rose-300 font-semibold'
                  }`}>
                    🎯 {exam}
                  </span>
                ))}
              </div>
            )}
            {/* Direct triangle tip indicator */}
            <div className={`w-2 h-2 absolute left-1/2 -translate-x-1/2 top-full -mt-1 rotate-45 ${
              isMinecraft
                ? siteTheme === 'minecraft_end'
                  ? 'bg-[#1a0523] border-r-2 border-b-2 border-[#5c035c]'
                  : siteTheme === 'minecraft_nether'
                    ? 'bg-[#240505] border-r-2 border-b-2 border-[#5c0d0d]'
                    : 'bg-[#cfc7b9] border-r-2 border-b-2 border-black'
                : 'bg-slate-900/95 dark:bg-slate-950 border-r border-b border-slate-750'
            }`} />
          </div>
        </div>
      )}
    </div>
  );
};
