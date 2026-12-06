/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { StudySession, Subject } from "../types";
import { CalendarHeatmap } from "./CalendarHeatmap";
import { ToastContainer } from "./ToastNotification";
import { Clock, Calendar, BookOpen, AlertCircle, Copy, Check, ExternalLink } from "lucide-react";

export const EmbedCalendar: React.FC = () => {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Parse query params
  const params = new URLSearchParams(window.location.search);
  const userId = params.get("userId") || params.get("uid") || "";
  const rawTheme = params.get("theme") || "minimalist";
  const forceDarkMode = params.get("mode") === "dark" || params.get("dark") === "true";

  // Match main app themes
  const allowedThemes = ["minimalist", "mac", "minecraft", "minecraft_nether", "minecraft_end"];
  const siteTheme = allowedThemes.includes(rawTheme) 
    ? (rawTheme as "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end")
    : "minimalist";

  useEffect(() => {
    // Add dark mode class if requested
    if (forceDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      // By default, adapt to browser/system preferences or let embedder override
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (prefersDark && rawTheme !== "light") {
        document.documentElement.classList.add("dark");
      }
    }
  }, [forceDarkMode, rawTheme]);

  useEffect(() => {
    if (!userId) {
      setError("No User ID provided. Please supply a valid '?userId=...' query parameter to render your calendar.");
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch subjects
        const subjectsRef = collection(db, "users", userId, "subjects");
        const subjectsSnap = await getDocs(subjectsRef);
        const fetchedSubjects: Subject[] = [];
        subjectsSnap.forEach((doc) => {
          fetchedSubjects.push({ id: doc.id, ...doc.data() } as Subject);
        });
        setSubjects(fetchedSubjects);

        // Fetch study sessions
        const sessionsRef = collection(db, "users", userId, "sessions");
        const sessionsSnap = await getDocs(sessionsRef);
        const fetchedSessions: StudySession[] = [];
        sessionsSnap.forEach((doc) => {
          fetchedSessions.push({ id: doc.id, ...doc.data() } as StudySession);
        });

        // Sort descending by timestamp
        fetchedSessions.sort((a, b) => b.timestamp - a.timestamp);
        setSessions(fetchedSessions);

        // Default to select today's date if sessions exist
        if (fetchedSessions.length > 0) {
          const todayStr = new Date().toISOString().split("T")[0];
          // Check if there are sessions today, otherwise default to most recent session date
          const hasToday = fetchedSessions.some(s => s.date === todayStr);
          setSelectedDate(hasToday ? todayStr : fetchedSessions[0].date);
        }
      } catch (err: any) {
        console.error("Error loading embedded calendar data:", err);
        if (err.code === "permission-denied" || (err.message && err.message.toLowerCase().includes("permission"))) {
          setError("🔒 Access Restricted: This user has disabled public calendar sharing. If you are the owner, go to your Study Tracker app, open Settings, and toggle 'Allow public viewing/embedding of study sessions' to make your calendar visible.");
        } else {
          setError(err.message || "Failed to load study sessions from the server.");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [userId]);

  const handleSelectDay = (date: string) => {
    setSelectedDate(date);
  };

  // Filter sessions for selected day
  const selectedDaySessions = sessions.filter(s => s.date === selectedDate);

  const getSubjectInfo = (subjectId?: string) => {
    if (!subjectId) return null;
    return subjects.find(s => s.id === subjectId) || null;
  };

  const formatSeconds = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    
    if (h > 0) {
      return `${h}h ${m}m ${s}s`;
    }
    if (m > 0) {
      return `${m}m ${s}s`;
    }
    return `${s}s`;
  };

  const isMc = siteTheme === "minecraft" || siteTheme === "minecraft_nether" || siteTheme === "minecraft_end";

  if (loading) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center p-8 ${forceDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-transparent text-slate-700'}`}>
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-4 border-emerald-500/20" />
          <div className="absolute inset-0 rounded-full border-4 border-t-emerald-500 animate-spin" />
        </div>
        <p className="mt-4 text-xs font-mono tracking-wider text-slate-400">LOADING FOCUS SESSIONS...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200">
        <AlertCircle className="w-10 h-10 text-rose-500 mb-3" />
        <h4 className="text-sm font-bold font-sans tracking-tight">Failed to Load Calendar</h4>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
          {error}
        </p>
        <p className="mt-4 text-[10px] text-slate-400 font-mono">
          Usage: ?userId=YOUR_USER_ID&theme=minimalist&mode=dark
        </p>
      </div>
    );
  }

  return (
    <div className={`w-full min-h-screen p-4 select-none ${isMc ? "bg-[#181007] text-white font-mono" : "bg-transparent text-slate-800 dark:text-slate-100"}`}>
      <ToastContainer siteTheme={siteTheme} />
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Heatmap render */}
        <CalendarHeatmap
          sessions={sessions}
          onSelectDay={handleSelectDay}
          selectedDate={selectedDate}
          siteTheme={siteTheme}
        />

        {/* Selected day breakdown logs */}
        <div className={`p-4 transition-all ${
          isMc 
            ? "mc-card bg-[#251610]" 
            : siteTheme === "mac"
              ? "bg-white/80 dark:bg-slate-900/80 border border-slate-200/40 dark:border-slate-800/40 rounded-3xl shadow-sm backdrop-blur-md"
              : "bg-white dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/50 rounded-2xl shadow-xs"
        }`}>
          <div className="flex items-center justify-between border-b border-dashed border-slate-100 dark:border-slate-800/60 pb-3 mb-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-500" />
              <h4 className={`text-xs font-bold tracking-tight ${isMc ? 'uppercase text-yellow-400' : 'text-slate-700 dark:text-slate-300'}`}>
                Logs for {selectedDate ? selectedDate : "Selected Day"}
              </h4>
            </div>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
              isMc 
                ? "bg-yellow-950/40 text-yellow-400 border border-yellow-800/30" 
                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
            }`}>
              {selectedDaySessions.length} session{selectedDaySessions.length !== 1 && "s"}
            </span>
          </div>

          {selectedDaySessions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 dark:text-slate-500 font-sans">
              No study logs recorded for this day. Click another cell to view logs.
            </div>
          ) : (
            <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
              {selectedDaySessions.map((session) => {
                const subject = getSubjectInfo(session.subjectId);
                return (
                  <div 
                    key={session.id} 
                    className={`p-3 text-xs transition-colors flex flex-col gap-2 ${
                      isMc 
                        ? "bg-[#181007]/50 border border-[#3e271a] hover:bg-[#181007]" 
                        : "bg-slate-50/50 dark:bg-slate-950/20 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-950/35 border border-slate-100/50 dark:border-slate-900/20"
                    }`}
                  >
                    {/* Top Row: Time, Subject Pill */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {new Date(session.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className="opacity-40">•</span>
                        <span className="text-emerald-500 font-medium">
                          {formatSeconds(session.duration)}
                        </span>
                      </div>

                      {subject && (
                        <div className="flex items-center gap-1.5">
                          <span 
                            className="w-2 h-2 rounded-full" 
                            style={{ backgroundColor: subject.color }} 
                          />
                          <span className={`text-[11px] font-semibold ${isMc ? 'text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                            {subject.name}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Task and notes */}
                    {(session.task || session.notes) && (
                      <div className="border-t border-slate-100/50 dark:border-slate-800/40 pt-2 flex flex-col gap-1 text-slate-600 dark:text-slate-400 font-sans text-xs">
                        {session.task && (
                          <div className="flex items-start gap-1">
                            <span className="font-semibold text-slate-400 dark:text-slate-500">Task:</span>
                            <span className="italic">{session.task}</span>
                          </div>
                        )}
                        {session.notes && (
                          <div className="flex items-start gap-1">
                            <span className="font-semibold text-slate-400 dark:text-slate-500">Notes:</span>
                            <p className="whitespace-pre-wrap leading-relaxed">{session.notes}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Small Attribution Footer */}
        <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 px-1 font-sans">
          <div className="flex items-center gap-1">
            <span>Powered by</span>
            <span className="font-semibold text-emerald-500 flex items-center gap-0.5">
              Focus Tracker Workstation <ExternalLink size={8} />
            </span>
          </div>
          <span>Updated Live</span>
        </div>
      </div>
    </div>
  );
};
