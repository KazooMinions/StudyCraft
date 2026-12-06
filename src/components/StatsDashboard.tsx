/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { StudySession, Subject } from "../types";
import { toPng } from "html-to-image";
import { 
  Trophy, Flame, Clock, BarChart3, 
  Calendar, RotateCcw, Award, CheckCircle2,
  PieChart, History, Download
} from "lucide-react";
import { motion } from "motion/react";

interface StatsDashboardProps {
  sessions: StudySession[];
  subjects: Subject[];
}

const SECONDS_IN_HOUR = 3600;

// Helper to double digit pad
const pad = (n: number) => String(n).padStart(2, '0');

// Local Date formatter
const getLocalDateString = (date: Date) => {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// Help helper for visual descriptions of duration
const formatDuration = (seconds: number): string => {
  if (seconds <= 0) return "0m";
  const h = Math.floor(seconds / SECONDS_IN_HOUR);
  const m = Math.floor((seconds % SECONDS_IN_HOUR) / 60);
  if (h > 0) {
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${m}m`;
};

// Calculate Streak
const calculateStreak = (sessions: StudySession[]): number => {
  if (sessions.length === 0) return 0;
  
  const studyDates = new Set(sessions.map(s => s.date));
  let streak = 0;
  const today = new Date();
  const todayStr = getLocalDateString(today);
  
  // Yesterday representation
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const yesterdayStr = getLocalDateString(yesterday);

  // Check if active today or yesterday
  let startCheckDate = today;
  if (!studyDates.has(todayStr)) {
    if (studyDates.has(yesterdayStr)) {
      startCheckDate = yesterday;
    } else {
      return 0; // broken
    }
  }

  // Iterate backward
  const currentCheck = new Date(startCheckDate);
  while (true) {
    const key = getLocalDateString(currentCheck);
    if (studyDates.has(key)) {
      streak++;
      currentCheck.setDate(currentCheck.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
};

export const StatsDashboard: React.FC<StatsDashboardProps> = ({ sessions, subjects }) => {
  const [activeTab, setActiveTab] = useState<"recap" | "records">("recap");
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const chartsRef = useRef<HTMLDivElement>(null);

  const exportChartsAsPng = async () => {
    if (!chartsRef.current) return;
    setIsExporting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const dataUrl = await toPng(chartsRef.current, {
        backgroundColor: document.documentElement.classList.contains("dark") ? "#020617" : "#ffffff",
        style: {
          padding: "20px",
          borderRadius: "24px",
        },
        cacheBust: true,
      });

      const link = document.createElement("a");
      link.download = `academic-focus-report-${getLocalDateString(new Date())}.png`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error("Error exporting focus report charts as PNG:", error);
      alert("Failed to export charts. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  // --- DERIVED METRICS ---
  
  // 1. All-time stats
  const totalSeconds = sessions.reduce((acc, s) => acc + s.duration, 0);
  const totalHoursStr = (totalSeconds / SECONDS_IN_HOUR).toFixed(1);
  const currentStreak = calculateStreak(sessions);
  const totalSessionsCount = sessions.length;

  const todayStr = getLocalDateString(new Date());
  const todaySeconds = sessions
    .filter(s => s.date === todayStr)
    .reduce((acc, s) => acc + s.duration, 0);

  // 2. Personal Records
  const records = React.useMemo(() => {
    if (sessions.length === 0) return { bestDay: 0, bestDayDate: "—", longestSession: 0, bestWeek: 0 };

    // Best Day
    const dayMap: { [key: string]: number } = {};
    sessions.forEach(s => {
      dayMap[s.date] = (dayMap[s.date] || 0) + s.duration;
    });
    let bestDay = 0;
    let bestDayDate = "—";
    Object.entries(dayMap).forEach(([date, sec]) => {
      if (sec > bestDay) {
        bestDay = sec;
        bestDayDate = date;
      }
    });

    // Longest Single Session
    const longestSession = Math.max(...sessions.map(s => s.duration), 0);

    // Best Week (Monday-Sunday)
    const weekMap: { [key: string]: number } = {};
    sessions.forEach(s => {
      const d = new Date(s.date + "T12:00:00");
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Monday start
      const firstDayOfWeek = new Date(d.setDate(diff));
      const weekKey = getLocalDateString(firstDayOfWeek);
      weekMap[weekKey] = (weekMap[weekKey] || 0) + s.duration;
    });
    const bestWeek = Math.max(...Object.values(weekMap), 0);

    return { bestDay, bestDayDate, longestSession, bestWeek };
  }, [sessions]);

  // 3. Weekly Recap view (computes based on weekOffset)
  const weeklyRecap = React.useMemo(() => {
    const today = new Date();
    // Monday start of the week
    const currentDay = today.getDay();
    const distanceToMonday = currentDay === 0 ? 6 : currentDay - 1;
    
    const monday = new Date();
    monday.setDate(today.getDate() - distanceToMonday + (weekOffset * 7));
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const mondayStr = getLocalDateString(monday);
    const sundayStr = getLocalDateString(sunday);

    // Filter sessions in this week range
    const weekSessions = sessions.filter(s => {
      return s.date >= mondayStr && s.date <= sundayStr;
    });

    const weeklyTotalSeconds = weekSessions.reduce((acc, s) => acc + s.duration, 0);

    // Map days
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateKey = getLocalDateString(d);
      const daySeconds = weekSessions
        .filter(s => s.date === dateKey)
        .reduce((acc, s) => acc + s.duration, 0);
      return {
        label: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
        date: dateKey,
        seconds: daySeconds,
      };
    });

    const activeDaysCount = weekDays.filter(d => d.seconds > 0).length;
    const maxDaySeconds = Math.max(...weekDays.map(d => d.seconds), 1);

    // Subject breakdown for this week
    const subjectBreakdown: { [subjId: string]: number } = {};
    weekSessions.forEach(s => {
      const id = s.subjectId || "untagged";
      subjectBreakdown[id] = (subjectBreakdown[id] || 0) + s.duration;
    });

    const subjectList = Object.entries(subjectBreakdown)
      .map(([id, sec]) => {
        const subjectObj = subjects.find(sub => sub.id === id);
        return {
          id,
          name: subjectObj ? subjectObj.name : "Uncategorized",
          color: subjectObj ? subjectObj.color : "#94a3b8", // slate-400
          seconds: sec,
          percentage: weeklyTotalSeconds > 0 ? Math.round((sec / weeklyTotalSeconds) * 100) : 0,
        };
      })
      .sort((a, b) => b.seconds - a.seconds);

    // Focus Score Formulation (combination of study volume, consistency, streak)
    // - Active days contribution: max 40 pts (approx 6 pts per active day)
    // - study volume contribution: max 35 pts (caps at 14 hours per week)
    // - current streak contribution: max 25 pts (caps at 10-day streak)
    const activeScore = activeDaysCount * (40 / 7);
    const volumeScore = Math.min(35, (weeklyTotalSeconds / (14 * SECONDS_IN_HOUR)) * 35);
    const streakScore = Math.min(25, (currentStreak / 10) * 25);
    const focusScore = Math.min(100, Math.round(activeScore + volumeScore + streakScore));

    return {
      monday,
      sunday,
      mondayStr,
      sundayStr,
      weeklyTotalSeconds,
      weekDays,
      activeDaysCount,
      maxDaySeconds,
      subjectList,
      focusScore,
    };
  }, [sessions, subjects, weekOffset, currentStreak]);

  const copyWeeklyRecapText = () => {
    const { mondayStr, sundayStr, weeklyTotalSeconds, weekDays } = weeklyRecap;
    let text = `📚 STUDY RECUP - WEEKLY SUMMARY (${mondayStr} to ${sundayStr})\n`;
    text += `Total Study Time: ${formatDuration(weeklyTotalSeconds)}\n\n`;
    weekDays.forEach(wd => {
      if (wd.seconds > 0) {
        text += `- ${wd.label}: ${formatDuration(wd.seconds)}\n`;
      }
    });

    navigator.clipboard.writeText(text);
    alert("Weekly summary copied to clipboard!");
  };

  return (
    <div className="space-y-6">
      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-4 rounded-2xl shadow-sm"
        >
          <div className="flex justify-between items-center text-slate-400 dark:text-slate-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Total Time</span>
            <Clock size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-light text-slate-800 dark:text-slate-100 tracking-tight">
            {totalHoursStr}<span className="text-xs font-normal text-slate-400 ml-0.5">h</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Over {totalSessionsCount} recorded blocks
          </p>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-4 rounded-2xl shadow-sm"
        >
          <div className="flex justify-between items-center text-slate-400 dark:text-slate-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Daily Streak</span>
            <Flame size={16} className={currentStreak > 0 ? "text-orange-500" : "text-slate-350"} />
          </div>
          <div className="text-2xl font-light text-slate-800 dark:text-slate-100 tracking-tight">
            {currentStreak}<span className="text-xs font-normal text-slate-400 ml-0.5">days</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {currentStreak > 0 ? "🔥 Consistency is key!" : "⏱ Start a session to build a streak"}
          </p>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-4 rounded-2xl shadow-sm"
        >
          <div className="flex justify-between items-center text-slate-400 dark:text-slate-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Today</span>
            <CheckCircle2 size={16} className="text-emerald-400" />
          </div>
          <div className="text-2xl font-light text-slate-800 dark:text-slate-100 tracking-tight">
            {formatDuration(todaySeconds)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Completed on {todayStr.slice(5)}
          </p>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-4 rounded-2xl shadow-sm"
        >
          <div className="flex justify-between items-center text-slate-400 dark:text-slate-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Avg Session</span>
            <Award size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-light text-slate-800 dark:text-slate-100 tracking-tight">
            {formatDuration(totalSessionsCount > 0 ? Math.round(totalSeconds / totalSessionsCount) : 0)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Focus duration per block
          </p>
        </motion.div>
      </div>

      {/* Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/40 pb-px">
        <div className="flex">
          <button
            onClick={() => setActiveTab("recap")}
            className={`px-4 py-2 text-xs font-semibold tracking-wider uppercase border-b-2 transition-all cursor-pointer ${
              activeTab === "recap"
                ? "border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold"
                : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400"
            }`}
          >
            📈 Weekly Recap
          </button>
          <button
            onClick={() => setActiveTab("records")}
            className={`px-4 py-2 text-xs font-semibold tracking-wider uppercase border-b-2 transition-all cursor-pointer ${
              activeTab === "records"
                ? "border-emerald-500 text-emerald-600 dark:text-emerald-400"
                : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400"
            }`}
          >
            🏆 Personal Bests
          </button>
        </div>

        {activeTab === "recap" && (
          <button
            onClick={exportChartsAsPng}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-3 py-1.5 mb-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition-all rounded-xl shadow-xs cursor-pointer mr-2"
          >
            <Download size={13} className={isExporting ? "animate-pulse" : ""} />
            <span>{isExporting ? "Exporting PNG..." : "Download Report PNG"}</span>
          </button>
        )}
      </div>

      {/* CONTENT FOR TAB: RECAP */}
      {activeTab === "recap" && (
        <div ref={chartsRef} className="rounded-3xl bg-transparent">
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          >
          {/* Main Recap Grid Item (2 Columns wide in desktop) */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-5 rounded-3xl shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                <div>
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Weekly Focus Time
                  </h4>
                  <p className="text-xs text-slate-400">
                    Daily study session density
                  </p>
                </div>

                <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800 rounded-lg p-0.5">
                  <button
                    onClick={() => setWeekOffset(prev => prev - 1)}
                    className="px-2 py-1 text-xs font-medium rounded-md hover:bg-white dark:hover:bg-slate-800 hover:shadow-xs transition"
                  >
                    Prev
                  </button>
                  <span className="text-[10px] font-bold text-slate-500 px-2 uppercase tracking-wide">
                    {weekOffset === 0 ? "This Week" : `${weekOffset}w ago`}
                  </span>
                  <button
                    onClick={() => setWeekOffset(prev => Math.min(0, prev + 1))}
                    disabled={weekOffset === 0}
                    className="px-2 py-1 text-xs font-medium rounded-md hover:bg-white dark:hover:bg-slate-800 hover:shadow-xs transition disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>

              {/* Big Stat total */}
              <div className="mb-6">
                <div className="text-4xl font-light text-slate-850 dark:text-slate-100 tracking-tight">
                  {formatDuration(weeklyRecap.weeklyTotalSeconds)}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-1">
                  Total Focus (Week of {weeklyRecap.mondayStr.slice(5)} to {weeklyRecap.sundayStr.slice(5)})
                </div>
              </div>

              {/* Weekly Bar Chart */}
              <div className="flex gap-4 items-end justify-between h-44 border-b border-slate-100 dark:border-slate-800/40 pb-2 mb-2 pt-4">
                {weeklyRecap.weekDays.map((day) => {
                  const pct = Math.max(3, (day.seconds / weeklyRecap.maxDaySeconds) * 100);
                  const isActive = day.seconds > 0;
                  const isToday = day.date === todayStr;

                  return (
                    <div key={day.date} className="flex-1 flex flex-col items-center group relative cursor-pointer">
                      {/* Tooltip */}
                      <div className="absolute bottom-full mb-2 bg-slate-850 dark:bg-slate-800 border border-slate-750 dark:border-slate-700 text-white text-[10px] px-2 py-1 rounded shadow-md opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-150 z-20 whitespace-nowrap">
                        {formatDuration(day.seconds)} 
                      </div>

                      {/* Bar filler */}
                      <div className="w-full max-w-[28px] rounded-t-lg overflow-hidden flex flex-col justify-end bg-slate-50 dark:bg-slate-900/30 h-32">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${pct}%` }}
                          transition={{ duration: 0.5, type: "spring", stiffness: 100 }}
                          className={`w-full rounded-t-md ${
                            isToday 
                              ? "bg-emerald-600 dark:bg-emerald-400" 
                              : isActive 
                                ? "bg-emerald-400/80 dark:bg-emerald-800/80" 
                                : "bg-slate-100 dark:bg-slate-800/45"
                          }`}
                        />
                      </div>

                      {/* Bottom labels */}
                      <span className={`text-[10px] mt-2 font-medium ${
                        isToday ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-slate-400 dark:text-slate-505"
                      }`}>
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-[10px] text-slate-400">
                  {weeklyRecap.activeDaysCount} active days this week
                </span>
                <button
                  onClick={copyWeeklyRecapText}
                  className="text-[11px] font-bold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 transition cursor-pointer"
                >
                  📋 Copy recap note
                </button>
              </div>
            </div>

            {/* SUBJECT BREAKDOWN SECTION */}
            <div className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-5 rounded-3xl shadow-sm">
              <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">
                Subject Time Distribution
              </h4>
              {weeklyRecap.subjectList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No subject tags tracked during this period.
                </div>
              ) : (
                <div className="space-y-4">
                  {weeklyRecap.subjectList.map((subj) => (
                    <div key={subj.id} className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-slate-750 dark:text-slate-300 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: subj.color }} />
                          {subj.name}
                        </span>
                        <span className="text-slate-400">
                          {formatDuration(subj.seconds)} ({subj.percentage}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-50 dark:bg-slate-800/50 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${subj.percentage}%` }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: subj.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Productivity Side Card (1 Column wide) */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-5 rounded-3xl shadow-sm flex flex-col justify-between h-full min-h-[300px]">
              <div>
                <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Focus Score
                </h4>
                <p className="text-xs text-slate-400 mb-6">
                  Weekly performance based on frequency & streak
                </p>

                {/* Big gauge */}
                <div className="relative flex justify-center items-center py-6">
                  {/* Circular indicator (native SVG) */}
                  <svg width="140" height="140" className="transform rotate-[-90deg]">
                    <circle
                      cx="70"
                      cy="70"
                      r="58"
                      fill="none"
                      stroke="var(--color-slate-100)"
                      strokeWidth="8"
                      className="stroke-slate-50 dark:stroke-slate-800"
                    />
                    <motion.circle
                      cx="70"
                      cy="70"
                      r="58"
                      fill="none"
                      stroke="var(--color-emerald-500)"
                      strokeWidth="8"
                      strokeDasharray="364.42"
                      initial={{ strokeDashoffset: 364.42 }}
                      animate={{ strokeDashoffset: 364.42 * (1 - weeklyRecap.focusScore / 100) }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-light text-slate-800 dark:text-slate-100 tracking-tight">
                      {weeklyRecap.focusScore}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                      Points
                    </span>
                  </div>
                </div>
              </div>

              {/* Progress feedback */}
              <div className="border-t border-slate-50 dark:border-slate-800/50 pt-4 mt-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 size={15} className="mt-0.5 text-emerald-500 flex-shrink-0" />
                  <div className="text-xs">
                    <span className="font-bold text-slate-755 dark:text-slate-300">
                      {weeklyRecap.focusScore >= 85 
                        ? "Exceptional! 🔥" 
                        : weeklyRecap.focusScore >= 70 
                          ? "Strong Pace 💪" 
                          : weeklyRecap.focusScore >= 50 
                            ? "Steady Consistency 📈" 
                            : weeklyRecap.focusScore >= 30 
                              ? "Starting Point 🌱" 
                              : "Taking steps 🚶"
                      }
                    </span>
                    <p className="text-slate-400 text-[11px] mt-0.5">
                      {weeklyRecap.focusScore >= 70 
                        ? "You are maintaining excellent daily momentum. Keep pushing!" 
                        : "Consistency makes study blocks easier. Try studying at the same hour."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    )}

      {/* CONTENT FOR TAB: RECORDS */}
      {activeTab === "records" && (
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <div className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-5 rounded-2xl shadow-sm text-center">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/20 text-amber-500 mx-auto mb-3">
              <Trophy size={20} />
            </div>
            <h5 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-505 mb-11">
              Best Productive Day
            </h5>
            <div className="text-2xl font-light text-slate-800 dark:text-slate-100">
              {formatDuration(records.bestDay)}
            </div>
            <span className="text-[10px] font-medium text-slate-400 mt-1 block">
              Achieved on {records.bestDayDate}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-5 rounded-2xl shadow-sm text-center">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-950/20 text-orange-500 mx-auto mb-3">
              <Flame size={20} />
            </div>
            <h5 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 mb-11">
              All-Time Best Week
            </h5>
            <div className="text-2xl font-light text-slate-800 dark:text-slate-100">
              {formatDuration(records.bestWeek)}
            </div>
            <span className="text-[10px] font-medium text-slate-400 mt-1 block">
              7-day study high volume
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-5 rounded-2xl shadow-sm text-center">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/20 text-emerald-500 mx-auto mb-3">
              <Clock size={20} />
            </div>
            <h5 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 mb-11">
              Longest Session Block
            </h5>
            <div className="text-2xl font-light text-slate-800 dark:text-slate-100">
              {formatDuration(records.longestSession)}
            </div>
            <span className="text-[10px] font-medium text-slate-400 mt-1 block">
              Single continuous check-in
            </span>
          </div>
        </motion.div>
      )}
    </div>
  );
};
