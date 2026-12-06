/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import confetti from "canvas-confetti";
import minecraftBg from "./assets/images/minecraft_background_1781698442282.jpg";
import overworldBg from "./assets/images/overworld_1783004544382.jpg";
import netherBg from "./assets/images/nether_pic_1783004564618.jpg";
import endBg from "./assets/images/end_pic_1783004593677.jpg";
import minecraftClock from "./assets/images/minecraft_clock_1781698458040.jpg";
import chatbotLogo from "./assets/images/chatbot_logo_1781698472776.jpg";
import analyticsLogo from "./assets/images/analytics_logo_1781698485531.jpg";
import studyLogLogo from "./assets/images/study_log_logo_1781698502964.jpg";
import settingsLogo from "./assets/images/settings_logo_1781698516018.jpg";
import { StudySession, Subject, Countdown, StudyGoal, NotebookSource } from "./types";
import { CalendarHeatmap } from "./components/CalendarHeatmap";
import { EmbedCalendar } from "./components/EmbedCalendar";
import { ToastContainer, showToast } from "./components/ToastNotification";
import { LiveCountdowns } from "./components/LiveCountdowns";
import { FocusTimer } from "./components/FocusTimer";
import { StatsDashboard } from "./components/StatsDashboard";
import { SettingsAndExport } from "./components/SettingsAndExport";
import { AiCompanion } from "./components/AiCompanion";
import { QuickNote } from "./components/QuickNote";
import { LegalCenter } from "./components/LegalCenter";
import { 
  BookOpen, Calendar, BarChart3, 
  Settings, Moon, Sun, Trash, ArrowUpRight, Check, Sparkles,
  User, Camera, CameraOff, LogOut, Lock, Mail, Upload, ChevronDown, CheckCircle, AlertTriangle,
  Menu, Play, Pause, RotateCcw, Timer, Clock, Compass, Laptop, Plus, X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// Firebase features
import { auth, db, handleFirestoreError, OperationType, cleanForFirestore } from "./firebase";
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  sendEmailVerification
} from "firebase/auth";
import { doc, getDoc, setDoc, collection, getDocs, deleteDoc } from "firebase/firestore";

// Helper to convert YYYY-MM-DD to DD/MM/YYYY d/m/y format
const formatToDMY = (dateStr: string): string => {
  if (!dateStr) return "";
  const parts = dateStr.trim().split(/[-T ]/);
  if (parts.length >= 3) {
    const year = parts[0];
    const month = parts[1];
    const day = parts[2];
    if (year.length === 4 && month.length === 2 && day.length === 2) {
      return `${day}/${month}/${year}`;
    }
  }
  return dateStr;
};

// Helper to compute daily streaks
const calculateStreak = (sessions: StudySession[]): number => {
  if (sessions.length === 0) return 0;
  
  const studyDates = new Set(sessions.map(s => s.date));
  let streak = 0;
  const today = new Date();
  
  const padNum = (n: number) => String(n).padStart(2, '0');
  const getLocalDateKey = (d: Date) => `${d.getFullYear()}-${padNum(d.getMonth() + 1)}-${padNum(d.getDate())}`;
  
  const todayStr = getLocalDateKey(today);
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const yesterdayStr = getLocalDateKey(yesterday);

  let startCheckDate = today;
  if (!studyDates.has(todayStr)) {
    if (studyDates.has(yesterdayStr)) {
      startCheckDate = yesterday;
    } else {
      return 0; // broken streak
    }
  }

  const currentCheck = new Date(startCheckDate);
  while (true) {
    const key = getLocalDateKey(currentCheck);
    if (studyDates.has(key)) {
      streak++;
      currentCheck.setDate(currentCheck.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
};

// Helper to merge lists of objects by unique ID
const mergeById = <T extends { id: string }>(local: T[], remote: T[]): T[] => {
  const map = new Map<string, T>();
  (remote || []).forEach(item => {
    if (item && item.id) map.set(item.id, item);
  });
  (local || []).forEach(item => {
    if (item && item.id) map.set(item.id, item);
  });
  return Array.from(map.values());
};

// Initializing beautiful default starting subjects
const DEFAULT_SUBJECTS: Subject[] = [
  { id: "subj-1", name: "Calculus", color: "#3b82f6" },
  { id: "subj-2", name: "Biology", color: "#10b981" },
  { id: "subj-3", name: "World History", color: "#f59e0b" }
];

// Initializing visual starting deadlines
const getDefaultCountdowns = (): Countdown[] => {
  const pad = (n: number) => String(n).padStart(2, '0');
  
  // 14 days from now
  const date1 = new Date();
  date1.setDate(date1.getDate() + 14);
  date1.setHours(9, 0, 0, 0);
  const date1Str = `${date1.getFullYear()}-${pad(date1.getMonth() + 1)}-${pad(date1.getDate())}T09:00`;

  // 7 days from now
  const date2 = new Date();
  date2.setDate(date2.getDate() + 7);
  date2.setHours(23, 59, 0, 0);
  const date2Str = `${date2.getFullYear()}-${pad(date2.getMonth() + 1)}-${pad(date2.getDate())}T23:59`;

  return [
    { id: "cd-1", name: "Final Examinations", emoji: "🎓", date: date1Str },
    { id: "cd-2", name: "Term Biology Paper", emoji: "🧪", date: date2Str }
  ];
};

export default function App() {
  // Check if we are in embed mode
  const isEmbedMode = window.location.search.includes("embed=calendar") || window.location.pathname.includes("/embed/calendar");
  if (isEmbedMode) {
    return <EmbedCalendar />;
  }

  // State variables loaded from localStorage with premium fallbacks
  const [sessions, setSessions] = useState<StudySession[]>(() => {
    const saved = localStorage.getItem("st_sessions");
    return saved ? JSON.parse(saved) : [];
  });

  const [subjects, setSubjects] = useState<Subject[]>(() => {
    const saved = localStorage.getItem("st_subjects");
    return saved ? JSON.parse(saved) : DEFAULT_SUBJECTS;
  });

  const [countdowns, setCountdowns] = useState<Countdown[]>(() => {
    const saved = localStorage.getItem("st_countdowns");
    return saved ? JSON.parse(saved) : getDefaultCountdowns();
  });

  const [goal, setGoal] = useState<StudyGoal>(() => {
    const saved = localStorage.getItem("st_goal");
    return saved ? JSON.parse(saved) : { dailyHours: 2, weeklyHours: 12 };
  });

  const [activeTab, setActiveTab] = useState<"tracker" | "stats" | "history" | "settings" | "ai">("tracker");
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [showMenuDropdown, setShowMenuDropdown] = useState<boolean>(false);
  
  // Date filter to see historical records dynamically when clicking heatmapcells
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  // Dark mode trigger
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem("st_dark_mode");
    if (saved) return JSON.parse(saved);
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  // Site style theme customization state
  const [siteTheme, setSiteTheme] = useState<"minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end">(() => {
    const saved = localStorage.getItem("st_site_theme");
    return (saved as "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end") || "minimalist";
  });

  // State to trigger streak pulse animation when saving a study session
  const [pulseTrigger, setPulseTrigger] = useState<number>(0);

  // State for synchronization with bottom focus timer
  const [syncedTimer, setSyncedTimer] = useState<any>(null);

  // Legal Center modals state
  const [legalCenterOpen, setLegalCenterOpen] = useState<boolean>(false);
  const [legalCenterTab, setLegalCenterTab] = useState<"privacy" | "terms" | "cookie">("privacy");

  const handleOpenLegal = (tab: "privacy" | "terms" | "cookie") => {
    setLegalCenterTab(tab);
    setLegalCenterOpen(true);
  };

  const formatStopwatchTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    const parts = [];
    if (h > 0) parts.push(h.toString().padStart(2, "0"));
    parts.push(m.toString().padStart(2, "0"));
    parts.push(s.toString().padStart(2, "0"));
    return parts.join(":");
  };

  const rendersThemedIcon = (id: string, theme: "minimalist" | "mac" | "minecraft", size: number = 14) => {
    if (theme === "minecraft") {
      switch (id) {
        case "tracker":
          return (
            <img 
              src={minecraftClock} 
              alt="Clock" 
              className="w-full h-full object-contain p-1 [image-rendering:pixelated]" 
              referrerPolicy="no-referrer" 
            />
          );
        case "ai":
          return (
            <img 
              src={chatbotLogo} 
              alt="Companion" 
              className="w-full h-full object-contain p-1 [image-rendering:pixelated]" 
              referrerPolicy="no-referrer" 
            />
          );
        case "stats":
          return (
            <img 
              src={analyticsLogo} 
              alt="Analytics" 
              className="w-full h-full object-contain p-1 [image-rendering:pixelated]" 
              referrerPolicy="no-referrer" 
            />
          );
        case "history":
          return (
            <img 
              src={studyLogLogo} 
              alt="Logs" 
              className="w-full h-full object-contain p-1 [image-rendering:pixelated]" 
              referrerPolicy="no-referrer" 
            />
          );
        case "settings":
          return (
            <img 
              src={settingsLogo} 
              alt="Settings" 
              className="w-full h-full object-contain p-1 [image-rendering:pixelated]" 
              referrerPolicy="no-referrer" 
            />
          );
        default:
          return <Settings size={size} />;
      }
    }

    if (theme === "mac") {
      switch (id) {
        case "tracker":
          return (
            <div style={{ width: `${size+8}px`, height: `${size+8}px` }} className="relative rounded-full bg-white dark:bg-black border border-slate-350 dark:border-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.15)] flex items-center justify-center overflow-hidden shrink-0">
              <div className="absolute inset-px rounded-full bg-slate-50 dark:bg-neutral-900 flex items-center justify-center">
                <span className="absolute top-0.5 w-[1px] h-0.5 bg-slate-400 dark:bg-slate-600 rounded-full" />
                <span className="absolute bottom-0.5 w-[1px] h-0.5 bg-slate-400 dark:bg-slate-600 rounded-full" />
                <span className="absolute left-0.5 h-[1px] w-0.5 bg-slate-400 dark:bg-slate-600 rounded-full" />
                <span className="absolute right-0.5 h-[1px] w-0.5 bg-slate-400 dark:bg-slate-600 rounded-full" />
                <div className="absolute top-[3.5px] left-1/2 w-[1.2px] h-[3.5px] origin-bottom -translate-x-1/2 bg-slate-850 dark:bg-slate-200" style={{ transform: 'rotate(120deg)' }} />
                <div className="absolute top-[2.5px] left-1/2 w-[1.5px] h-[5px] origin-bottom -translate-x-1/2 bg-slate-850 dark:bg-slate-200" style={{ transform: 'rotate(340deg)' }} />
                <div className="absolute top-[2px] left-1/2 w-[0.5px] h-[6px] origin-bottom -translate-x-1/2 bg-red-500" style={{ transform: 'rotate(210deg)' }} />
                <div className="absolute w-[2px] h-[2px] rounded-full bg-red-600" />
              </div>
            </div>
          );
        case "ai":
          return (
            <div style={{ width: `${size+8}px`, height: `${size+8}px` }} className="relative rounded-full bg-gradient-to-tr from-indigo-500 via-pink-500 to-amber-300 flex items-center justify-center opacity-90 shadow-md shrink-0">
              <div className="absolute inset-[1.5px] rounded-full bg-slate-900/10 flex items-center justify-center backdrop-blur-[2px]">
                <Sparkles size={size - 2} className="text-white filter drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)] animate-pulse" />
              </div>
            </div>
          );
        case "stats":
          return (
            <svg viewBox="0 0 36 36" style={{ width: `${size+8}px`, height: `${size+8}px` }} className="shrink-0">
              <circle cx="18" cy="18" r="14" fill="none" stroke="#db2777" strokeWidth="3.2" strokeDasharray="80 100" strokeLinecap="round" className="opacity-85" />
              <circle cx="18" cy="18" r="10" fill="none" stroke="#10b981" strokeWidth="3.2" strokeDasharray="65 100" strokeLinecap="round" className="opacity-85" />
              <circle cx="18" cy="18" r="6" fill="none" stroke="#3b82f6" strokeWidth="3.2" strokeDasharray="50 100" strokeLinecap="round" className="opacity-85" />
            </svg>
          );
        case "history":
          return (
            <div style={{ width: `${size+8}px`, height: `${size+8}px` }} className="relative rounded-lg bg-white dark:bg-neutral-850 border border-slate-350 dark:border-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.1)] flex flex-col overflow-hidden text-center justify-start shrink-0">
              <div className="bg-red-500 h-2.5 w-full flex items-center justify-center">
                <span className="text-[5.5px] font-black text-white uppercase tracking-wider leading-none">THU</span>
              </div>
              <div className="flex-1 flex items-center justify-center bg-slate-50 dark:bg-zinc-900 w-full">
                <span className="text-[9px] font-extrabold text-slate-800 dark:text-slate-100 leading-none">04</span>
              </div>
            </div>
          );
        case "settings":
          return (
            <div style={{ width: `${size+8}px`, height: `${size+8}px` }} className="relative rounded-xl bg-gradient-to-b from-slate-200 to-slate-400 dark:from-neutral-700 dark:to-neutral-900 flex items-center justify-center border border-slate-350 dark:border-slate-800 shadow-sm shrink-0">
              <Settings size={size - 2} className="text-slate-700 dark:text-slate-100" />
            </div>
          );
        default:
          return <Settings size={size} />;
      }
    }

    // Minimalist theme icons matching focus selectors
    switch (id) {
      case "tracker":
        return <Clock size={size} className="text-slate-800 dark:text-slate-100 placeholder-icon" />;
      case "ai":
        return <Sparkles size={size} className="text-slate-800 dark:text-slate-100 placeholder-icon" />;
      case "stats":
        return <BarChart3 size={size} className="text-slate-800 dark:text-slate-100 placeholder-icon" />;
      case "history":
        return <Calendar size={size} className="text-slate-800 dark:text-slate-100 placeholder-icon" />;
      case "settings":
        return <Settings size={size} className="text-slate-800 dark:text-slate-100 placeholder-icon" />;
      default:
        return <Settings size={size} />;
    }
  };

  // Effects to synchronize state to localStorage
  useEffect(() => {
    localStorage.setItem("st_sessions", JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    localStorage.setItem("st_subjects", JSON.stringify(subjects));
  }, [subjects]);

  useEffect(() => {
    localStorage.setItem("st_countdowns", JSON.stringify(countdowns));
  }, [countdowns]);

  useEffect(() => {
    localStorage.setItem("st_goal", JSON.stringify(goal));
  }, [goal]);

  useEffect(() => {
    localStorage.setItem("st_site_theme", siteTheme);
  }, [siteTheme]);

  useEffect(() => {
    localStorage.setItem("st_dark_mode", JSON.stringify(isDarkMode));
    const root = window.document.documentElement;
    if (isDarkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [isDarkMode]);

  // --- USER PROFILE & REPORTS STATE MAPS ---
  const [user, setUser] = useState<any>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [isInitialLoadComplete, setIsInitialLoadComplete] = useState<boolean>(false);

  const [weeklyReports, setWeeklyReports] = useState<boolean>(() => {
    const saved = localStorage.getItem("st_weekly_reports");
    return saved ? JSON.parse(saved) : false;
  });

  const [monthlyReports, setMonthlyReports] = useState<boolean>(() => {
    const saved = localStorage.getItem("st_monthly_reports");
    return saved ? JSON.parse(saved) : false;
  });

  const [shareCalendar, setShareCalendar] = useState<boolean>(() => {
    const saved = localStorage.getItem("st_share_calendar");
    return saved ? JSON.parse(saved) : false;
  });

  const [macWallpaper, setMacWallpaper] = useState<string>(() => {
    const saved = localStorage.getItem("st_mac_wallpaper");
    return saved || "sequoia";
  });

  const [enableAiCompanion, setEnableAiCompanion] = useState<boolean>(() => {
    const saved = localStorage.getItem("st_enable_ai_companion");
    return saved ? JSON.parse(saved) : true;
  });

  const [enableCameraDetection, setEnableCameraDetection] = useState<boolean>(() => {
    const saved = localStorage.getItem("st_enable_camera_detection");
    return saved ? JSON.parse(saved) : false;
  });

  const [notebookSources, setNotebookSources] = useState<NotebookSource[]>(() => {
    const saved = localStorage.getItem("st_notebook_sources");
    return saved ? JSON.parse(saved) : [];
  });

  const [quickNote, setQuickNote] = useState<string>(() => {
    return localStorage.getItem("st_quick_note") || "";
  });

  // Profile management and header dropdown auth states
  const [displayName, setDisplayName] = useState<string>(() => {
    return localStorage.getItem("st_display_name") || "";
  });

  const [profilePhoto, setProfilePhoto] = useState<string>(() => {
    return localStorage.getItem("st_profile_photo") || "";
  });

  const [showProfileDropdown, setShowProfileDropdown] = useState<boolean>(false);
  const [headerEmail, setHeaderEmail] = useState<string>("");
  const [headerPassword, setHeaderPassword] = useState<string>("");
  const [headerRegMode, setHeaderRegMode] = useState<boolean>(false);
  const [headerAuthError, setHeaderAuthError] = useState<string | null>(null);
  const [headerAuthSuccess, setHeaderAuthSuccess] = useState<string | null>(null);
  const [headerAuthLoading, setHeaderAuthLoading] = useState<boolean>(false);
  const [copiedDomain, setCopiedDomain] = useState<boolean>(false);

  // States for Front-Page Widgets (Manual Session Logger & Exam Countdown Form)
  const [frontManualMinutes, setFrontManualMinutes] = useState<string>("");
  const [frontManualDate, setFrontManualDate] = useState<string>(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });
  const [frontManualSubject, setFrontManualSubject] = useState<string>("");
  const [frontManualTask, setFrontManualTask] = useState<string>("");
  const [frontManualNotes, setFrontManualNotes] = useState<string>("");
  const [frontManualSuccess, setFrontManualSuccess] = useState<string | null>(null);

  const [sessionSearchQuery, setSessionSearchQuery] = useState<string>("");
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const [frontCDName, setFrontCDName] = useState<string>("");
  const [frontCDDate, setFrontCDDate] = useState<string>("");
  const [frontCDEmoji, setFrontCDEmoji] = useState<string>("📅");
  const [frontCDError, setFrontCDError] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem("st_display_name", displayName);
  }, [displayName]);

  useEffect(() => {
    localStorage.setItem("st_profile_photo", profilePhoto);
  }, [profilePhoto]);

  useEffect(() => {
    localStorage.setItem("st_weekly_reports", JSON.stringify(weeklyReports));
  }, [weeklyReports]);

  useEffect(() => {
    localStorage.setItem("st_monthly_reports", JSON.stringify(monthlyReports));
  }, [monthlyReports]);

  useEffect(() => {
    localStorage.setItem("st_share_calendar", JSON.stringify(shareCalendar));
  }, [shareCalendar]);

  useEffect(() => {
    localStorage.setItem("st_mac_wallpaper", macWallpaper);
  }, [macWallpaper]);

  useEffect(() => {
    localStorage.setItem("st_enable_ai_companion", JSON.stringify(enableAiCompanion));
  }, [enableAiCompanion]);

  useEffect(() => {
    localStorage.setItem("st_enable_camera_detection", JSON.stringify(enableCameraDetection));
  }, [enableCameraDetection]);

  useEffect(() => {
    localStorage.setItem("st_notebook_sources", JSON.stringify(notebookSources));
  }, [notebookSources]);

  useEffect(() => {
    if (quickNote !== undefined) {
      localStorage.setItem("st_quick_note", quickNote);
    }
  }, [quickNote]);

  // Auth observer
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsInitialLoadComplete(false);
        // Fetch values from Firestore
        try {
          const userDocPath = `users/${currentUser.uid}`;
          const userDoc = await getDoc(doc(db, "users", currentUser.uid)).catch(err => {
            handleFirestoreError(err, OperationType.GET, userDocPath);
          });
          
          if (userDoc && userDoc.exists()) {
            const data = userDoc.data();
            if (data.weeklyReports !== undefined) setWeeklyReports(data.weeklyReports);
            if (data.monthlyReports !== undefined) setMonthlyReports(data.monthlyReports);
            if (data.shareCalendar !== undefined) setShareCalendar(data.shareCalendar);
            if (data.macWallpaper !== undefined) setMacWallpaper(data.macWallpaper);
            if (data.enableAiCompanion !== undefined) setEnableAiCompanion(data.enableAiCompanion);
            if (data.enableCameraDetection !== undefined) setEnableCameraDetection(data.enableCameraDetection);
            if (data.goal !== undefined) setGoal(data.goal);
            if (data.displayName !== undefined) setDisplayName(data.displayName);
            if (data.profilePhoto !== undefined) setProfilePhoto(data.profilePhoto);
            if (data.notebookSources !== undefined && data.notebookSources.length > 0) {
              setNotebookSources(prev => mergeById(prev, data.notebookSources || []));
            }
            if (data.quickNote !== undefined) {
              setQuickNote(data.quickNote);
            }
          } else {
            // First time login user setup
            await setDoc(doc(db, "users", currentUser.uid), cleanForFirestore({
              email: currentUser.email || null,
              weeklyReports,
              monthlyReports,
              shareCalendar,
              macWallpaper,
              enableAiCompanion,
              enableCameraDetection,
              notebookSources,
              goal,
              displayName: currentUser.displayName || displayName || "",
              profilePhoto: currentUser.photoURL || profilePhoto || "",
              quickNote
            })).catch(err => {
              handleFirestoreError(err, OperationType.CREATE, `users/${currentUser.uid}`);
            });
            if (currentUser.displayName) setDisplayName(currentUser.displayName);
            if (currentUser.photoURL) setProfilePhoto(currentUser.photoURL);
          }

          // Load sessions subcollection
          const sessionsPath = `users/${currentUser.uid}/sessions`;
          const sessionsSnap = await getDocs(collection(db, "users", currentUser.uid, "sessions")).catch(err => {
            handleFirestoreError(err, OperationType.LIST, sessionsPath);
          });
          
          const dbSessions: StudySession[] = [];
          if (sessionsSnap) {
            sessionsSnap.forEach((docSnap) => {
              dbSessions.push(docSnap.data() as StudySession);
            });
          }

          setSessions(prev => {
            const merged = mergeById(prev, dbSessions);
            merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
            // Sync local-only sessions that aren't on remote db (migration / offline backup)
            const localOnly = prev.filter(p => !dbSessions.some(dbS => dbS.id === p.id));
            if (localOnly.length > 0) {
              localOnly.forEach(async (sess) => {
                const sPath = `users/${currentUser.uid}/sessions/${sess.id}`;
                await setDoc(doc(db, "users", currentUser.uid, "sessions", sess.id), cleanForFirestore(sess)).catch(err => {
                  handleFirestoreError(err, OperationType.CREATE, sPath);
                });
              });
            }
            return merged;
          });

          // Load subjects subcollection
          const subjectsPath = `users/${currentUser.uid}/subjects`;
          const subjectsSnap = await getDocs(collection(db, "users", currentUser.uid, "subjects")).catch(err => {
            handleFirestoreError(err, OperationType.LIST, subjectsPath);
          });

          const dbSubjects: Subject[] = [];
          if (subjectsSnap) {
            subjectsSnap.forEach((docSnap) => {
              dbSubjects.push(docSnap.data() as Subject);
            });
          }

          setSubjects(prev => {
            const merged = mergeById(prev, dbSubjects);
            // Sync local-only subjects
            const localOnly = prev.filter(p => !dbSubjects.some(dbSub => dbSub.id === p.id));
            if (localOnly.length > 0) {
              localOnly.forEach(async (subj) => {
                const subPath = `users/${currentUser.uid}/subjects/${subj.id}`;
                await setDoc(doc(db, "users", currentUser.uid, "subjects", subj.id), cleanForFirestore(subj)).catch(err => {
                  handleFirestoreError(err, OperationType.CREATE, subPath);
                });
              });
            }
            return merged;
          });

          // Load countdowns subcollection
          const countdownsPath = `users/${currentUser.uid}/countdowns`;
          const countdownsSnap = await getDocs(collection(db, "users", currentUser.uid, "countdowns")).catch(err => {
            handleFirestoreError(err, OperationType.LIST, countdownsPath);
          });

          const dbCountdowns: Countdown[] = [];
          if (countdownsSnap) {
            countdownsSnap.forEach((docSnap) => {
              dbCountdowns.push(docSnap.data() as Countdown);
            });
          }

          setCountdowns(prev => {
            const merged = mergeById(prev, dbCountdowns);
            // Sync local-only countdowns
            const localOnly = prev.filter(p => !dbCountdowns.some(dbCd => dbCd.id === p.id));
            if (localOnly.length > 0) {
              localOnly.forEach(async (cd) => {
                const cdPath = `users/${currentUser.uid}/countdowns/${cd.id}`;
                await setDoc(doc(db, "users", currentUser.uid, "countdowns", cd.id), cleanForFirestore(cd)).catch(err => {
                  handleFirestoreError(err, OperationType.CREATE, cdPath);
                });
              });
            }
            return merged;
          });

        } catch (err) {
          console.error("Firestore sync error on load:", err);
        } finally {
          setIsInitialLoadComplete(true);
        }
      } else {
        setIsInitialLoadComplete(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Sync state to Firestore on modifications
  useEffect(() => {
    if (user && isInitialLoadComplete) {
      const timer = setTimeout(async () => {
        try {
          const userDocPath = `users/${user.uid}`;
          await setDoc(doc(db, "users", user.uid), cleanForFirestore({
            email: user.email || null,
            weeklyReports,
            monthlyReports,
            shareCalendar,
            macWallpaper,
            enableAiCompanion,
            enableCameraDetection,
            notebookSources,
            goal,
            displayName,
            profilePhoto,
            quickNote
          }), { merge: true }).catch(err => {
            handleFirestoreError(err, OperationType.UPDATE, userDocPath);
          });
        } catch (err) {
          console.error("Firestore auto-sync error:", err);
        }
      }, 800); // debounce updates
      return () => clearTimeout(timer);
    }
  }, [user, isInitialLoadComplete, weeklyReports, monthlyReports, shareCalendar, macWallpaper, enableAiCompanion, enableCameraDetection, notebookSources, goal, displayName, profilePhoto, quickNote]);

  // Automatic periodic check for weekly/monthly Gmail reports
  useEffect(() => {
    if (user && googleAccessToken) {
      const processAutoReports = async () => {
        try {
          const today = new Date();
          const currentWeek = getISOWeekString(today);
          const currentMonth = getISOMonthString(today);

          const lastWeekly = localStorage.getItem("st_last_weekly_sent");
          const lastMonthly = localStorage.getItem("st_last_monthly_sent");

          if (weeklyReports && lastWeekly !== currentWeek) {
            console.log("Triggering auto weekly report");
            await sendEmailReport("weekly");
            localStorage.setItem("st_last_weekly_sent", currentWeek);
          }

          if (monthlyReports && lastMonthly !== currentMonth) {
            console.log("Triggering auto monthly report");
            await sendEmailReport("monthly");
            localStorage.setItem("st_last_monthly_sent", currentMonth);
          }
        } catch (e) {
          console.error("Auto report sender error:", e);
        }
      };

      const timeout = setTimeout(processAutoReports, 6000);
      return () => clearTimeout(timeout);
    }
  }, [user, googleAccessToken, weeklyReports, monthlyReports, sessions]);

  // Auth submission functions
  const handleGoogleSignIn = async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope("https://www.googleapis.com/auth/gmail.send");
      provider.addScope("https://www.googleapis.com/auth/calendar.events");
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
      }
    } catch (err) {
      console.error("Google Sign-In Error:", err);
      throw err;
    }
  };

  const getOrRequestAccessToken = async (): Promise<string | null> => {
    if (googleAccessToken) return googleAccessToken;
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope("https://www.googleapis.com/auth/gmail.send");
      provider.addScope("https://www.googleapis.com/auth/calendar.events");
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
        return credential.accessToken;
      }
    } catch (err) {
      console.error("Error refreshing Google Access Token:", err);
      alert("Please authenticate with your Google account to authorize Calendar/Gmail operations.");
    }
    return null;
  };

  const addEventToGoogleCalendar = async (name: string, emoji: string, dateStr: string) => {
    const token = await getOrRequestAccessToken();
    if (!token) {
      alert("No Google access token found. Event was created locally, but could not be added to Google Calendar.");
      return;
    }

    try {
      const dateObj = new Date(dateStr);
      if (isNaN(dateObj.getTime())) {
        console.error("Invalid date string for Google Calendar event:", dateStr);
        return;
      }

      const endDateObj = new Date(dateObj.getTime() + 60 * 60 * 1000);

      const eventBody = {
        summary: `${emoji} Exam/Deadline: ${name}`,
        description: `Tracked via Study Tracker dashboard. Let's make sure to prepare well!`,
        start: {
          dateTime: dateObj.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
        },
        end: {
          dateTime: endDateObj.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
        },
        reminders: {
          useDefault: true
        }
      };

      const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(eventBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText);
      }

      alert("Successfully added event to your Google Calendar!");
    } catch (err: any) {
      console.error("Failed to add event to Google Calendar:", err);
      alert(`Could not add event to Google Calendar: ${err.message || err}`);
    }
  };

  const makeEmail = (to: string, subject: string, htmlBody: string) => {
    const emailParts = [
      `To: ${to}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=utf-8',
      '',
      htmlBody
    ];
    return btoa(unescape(encodeURIComponent(emailParts.join('\r\n'))))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  };

  const sendEmailReport = async (interval: "weekly" | "monthly") => {
    const token = await getOrRequestAccessToken();
    if (!token) {
      alert(`Connect your Google Account to send the ${interval} study summary via Gmail.`);
      return;
    }

    try {
      const summaryRes = await fetch("/api/ai/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interval,
          sessions,
          subjects,
          goalPlan: goal
        })
      });

      if (!summaryRes.ok) {
        let errMsg = "Could not generate summary with AI";
        try {
          const errJson = await summaryRes.json();
          if (errJson && errJson.error) {
            errMsg = errJson.error;
          }
        } catch (e) {}
        throw new Error(errMsg);
      }
      const summaryData = await summaryRes.json();
      const generatedHtml = summaryData.text;

      const emailTo = user?.email;
      if (!emailTo) throw new Error("User email is not available");

      const mimeMessage = makeEmail(
        emailTo,
        `Academic Digest: Your ${interval.charAt(0).toUpperCase() + interval.slice(1)} Performance Audit`,
        generatedHtml
      );

      const gmailResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ raw: mimeMessage })
      });

      if (!gmailResponse.ok) {
        const errorText = await gmailResponse.text();
        throw new Error(`Gmail API failure: ${errorText}`);
      }

      alert(`Your custom ${interval} summary report has been sent to ${emailTo}! Check your inbox.`);
    } catch (err: any) {
      console.error(err);
      alert(`Failed to send report: ${err.message || err}`);
    }
  };

  const getISOWeekString = (date: Date): string => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  };

  const getISOMonthString = (date: Date): string => {
    return `${date.getUTCFullYear()}-M${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  };

  const handleEmailSignIn = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const handleEmailSignUp = async (email: string, pass: string) => {
    const userCred = await createUserWithEmailAndPassword(auth, email, pass);
    if (userCred.user) {
      await sendEmailVerification(userCred.user);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setUser(null);
  };

  const getBackgroundStyle = () => {
    if (siteTheme === 'minecraft') {
      return { 
        backgroundImage: `url(${overworldBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed'
      };
    }
    if (siteTheme === 'minecraft_end') {
      return { 
        backgroundImage: `url(${endBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed'
      };
    }
    if (siteTheme === 'minecraft_nether') {
      return { 
        backgroundImage: `url(${netherBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed'
      };
    }
    if (siteTheme === 'mac') {
      switch (macWallpaper) {
        case "sonoma":
          return { backgroundImage: 'radial-gradient(ellipse at bottom left, #ea580c, transparent 60%), radial-gradient(ellipse at top right, #db2777, transparent 65%), linear-gradient(135deg, #f97316 0%, #be185d 100%)' };
        case "sequoia":
          return { backgroundImage: 'radial-gradient(ellipse at bottom right, #059669, transparent 55%), radial-gradient(ellipse at top left, #0e7490, transparent 60%), linear-gradient(135deg, #10b981 0%, #0369a1 100%)' };
        case "ventura":
          return { backgroundImage: 'radial-gradient(ellipse at bottom, #2563eb, transparent 60%), radial-gradient(ellipse at top left, #4f46e5, transparent 60%), linear-gradient(135deg, #3b82f6 0%, #c084fc 100%)' };
        case "bigsur":
          return { backgroundImage: 'radial-gradient(ellipse at bottom left, #eab308, transparent 40%), radial-gradient(ellipse at top right, #6b21a8, transparent 70%), linear-gradient(135deg, #facc15 0%, #4c1d95 100%)' };
        case "darkspace":
          return { backgroundImage: 'radial-gradient(ellipse at top, #1e1b4b, transparent 60%), radial-gradient(ellipse at bottom right, #311042, transparent 60%), linear-gradient(135deg, #0f172a 0%, #020617 100%)' };
        default:
          return { backgroundImage: 'radial-gradient(ellipse at bottom left, #ea580c, transparent 60%), radial-gradient(ellipse at top right, #db2777, transparent 65%), linear-gradient(135deg, #f97316 0%, #be185d 100%)' };
      }
    }
    return {};
  };

  // --- ACTIONS ---

  // Trigger celebratory confetti cascade when user reaches daily study goal
  const triggerDailyGoalCelebration = () => {
    const duration = 3.5 * 1000;
    const end = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.8 },
        colors: ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6"]
      });
      confetti({
        particleCount: 5,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.8 },
        colors: ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6"]
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    frame();
  };

  // Commit a new study block session
  const handleSaveSession = async (seconds: number, notes: string, task: string, subjectId?: string) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const formatDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - seconds * 1000);

    const startDateStr = formatDate(startTime);
    const endDateStr = formatDate(endTime);
    const goalSeconds = goal.dailyHours * 3600;

    if (startDateStr !== endDateStr) {
      // Midnight crossing session! Split it into two sessions.
      const midnight = new Date(endTime.getFullYear(), endTime.getMonth(), endTime.getDate(), 0, 0, 0, 0).getTime();
      const durationBefore = Math.round((midnight - startTime.getTime()) / 1000);
      const durationAfter = seconds - durationBefore;

      if (durationBefore > 0 && durationAfter > 0) {
        const sess1: StudySession = {
          id: `sess-${Date.now()}-1`,
          date: startDateStr,
          duration: durationBefore,
          timestamp: startTime.getTime(),
          subjectId,
          notes: notes ? `${notes} (Part 1 - Split at midnight)` : "Split study session (Part 1)",
          task: task ? `${task} (Part 1)` : task
        };

        const sess2: StudySession = {
          id: `sess-${Date.now()}-2`,
          date: endDateStr,
          duration: durationAfter,
          timestamp: midnight,
          subjectId,
          notes: notes ? `${notes} (Part 2 - Split at midnight)` : "Split study session (Part 2)",
          task: task ? `${task} (Part 2)` : task
        };

        // Check goals for part 1
        const before1 = sessions
          .filter(s => s.date === startDateStr)
          .reduce((acc, s) => acc + s.duration, 0);
        const after1 = before1 + durationBefore;
        if (before1 < goalSeconds && after1 >= goalSeconds) {
          setTimeout(() => {
            triggerDailyGoalCelebration();
            showToast(`🌟 Spectacular work! You reached your daily study goal of ${goal.dailyHours} hour(s) for ${startDateStr}! Keep up the brilliant momentum!`, "success", "Daily Goal Met!");
          }, 600);
        }

        // Check goals for part 2
        const before2 = sessions
          .filter(s => s.date === endDateStr)
          .reduce((acc, s) => acc + s.duration, 0);
        const after2 = before2 + durationAfter;
        if (before2 < goalSeconds && after2 >= goalSeconds) {
          setTimeout(() => {
            triggerDailyGoalCelebration();
            showToast(`🌟 Spectacular work! You reached your daily study goal of ${goal.dailyHours} hour(s) for ${endDateStr}! Keep up the brilliant momentum!`, "success", "Daily Goal Met!");
          }, 800);
        }

        setSessions(prev => [sess1, sess2, ...prev]);
        setPulseTrigger(prev => prev + 1);

        if (user) {
          const sPath1 = `users/${user.uid}/sessions/${sess1.id}`;
          await setDoc(doc(db, "users", user.uid, "sessions", sess1.id), cleanForFirestore(sess1)).catch(err => {
            handleFirestoreError(err, OperationType.CREATE, sPath1);
          });
          const sPath2 = `users/${user.uid}/sessions/${sess2.id}`;
          await setDoc(doc(db, "users", user.uid, "sessions", sess2.id), cleanForFirestore(sess2)).catch(err => {
            handleFirestoreError(err, OperationType.CREATE, sPath2);
          });
        }
        return;
      }
    }

    // Standard single-session flow
    const newSession: StudySession = {
      id: `sess-${Date.now()}`,
      date: endDateStr,
      duration: seconds,
      timestamp: Date.now(),
      subjectId,
      notes,
      task
    };

    const todaySecondsBefore = sessions
      .filter(s => s.date === endDateStr)
      .reduce((acc, s) => acc + s.duration, 0);

    const todaySecondsAfter = todaySecondsBefore + seconds;

    if (todaySecondsBefore < goalSeconds && todaySecondsAfter >= goalSeconds) {
      setTimeout(() => {
        triggerDailyGoalCelebration();
        showToast(`🌟 Spectacular work! You have reached your daily study goal of ${goal.dailyHours} hour(s) for today! Keep up the brilliant momentum!`, "success", "Daily Goal Met!");
      }, 600);
    }

    setSessions(prev => [newSession, ...prev]);
    setPulseTrigger(prev => prev + 1);

    if (user) {
      const sPath = `users/${user.uid}/sessions/${newSession.id}`;
      await setDoc(doc(db, "users", user.uid, "sessions", newSession.id), cleanForFirestore(newSession)).catch(err => {
        handleFirestoreError(err, OperationType.CREATE, sPath);
      });
    }
  };

  // Delete a study session from historical files
  const handleDeleteSession = async (id: string) => {
    if (confirm("Delete this focus log record from your dashboard history?")) {
      setSessions(prev => prev.filter(s => s.id !== id));
      if (user) {
        const sPath = `users/${user.uid}/sessions/${id}`;
        await deleteDoc(doc(db, "users", user.uid, "sessions", id)).catch(err => {
          handleFirestoreError(err, OperationType.DELETE, sPath);
        });
      }
    }
  };

  // Subject configurations
  const handleAddSubject = async (name: string, color: string) => {
    const newSub: Subject = {
      id: `subj-${Date.now()}`,
      name,
      color
    };
    setSubjects(prev => [...prev, newSub]);

    if (user) {
      const sPath = `users/${user.uid}/subjects/${newSub.id}`;
      await setDoc(doc(db, "users", user.uid, "subjects", newSub.id), cleanForFirestore(newSub)).catch(err => {
        handleFirestoreError(err, OperationType.CREATE, sPath);
      });
    }
  };

  const handleDeleteSubject = async (id: string) => {
    if (confirm("Remove this subject? Your existing session stats for it will return to 'Uncategorized'.")) {
      setSubjects(prev => prev.filter(s => s.id !== id));
      if (activeSubjectId === id) setActiveSubjectId(null);

      if (user) {
        const sPath = `users/${user.uid}/subjects/${id}`;
        await deleteDoc(doc(db, "users", user.uid, "subjects", id)).catch(err => {
          handleFirestoreError(err, OperationType.DELETE, sPath);
        });
      }
    }
  };

  // Deadline configurations
  const handleAddCountdown = async (name: string, emoji: string, date: string, color?: string) => {
    const newCD: Countdown = {
      id: `cd-${Date.now()}`,
      name,
      emoji,
      date,
      color: color || "#ef4444"
    };
    setCountdowns(prev => [...prev, newCD]);

    if (user) {
      const sPath = `users/${user.uid}/countdowns/${newCD.id}`;
      await setDoc(doc(db, "users", user.uid, "countdowns", newCD.id), cleanForFirestore(newCD)).catch(err => {
        handleFirestoreError(err, OperationType.CREATE, sPath);
      });

      // Sync to Google Calendar with user confirmation prompt
      const isGoogleAcct = user.providerData?.some((p: any) => p.providerId === "google.com") || googleAccessToken;
      if (isGoogleAcct) {
        const wantCalendar = confirm(`Would you like to sync this countdown "${emoji} ${name}" to your Google Calendar as an event?`);
        if (wantCalendar) {
          await addEventToGoogleCalendar(name, emoji, date);
        }
      }
    }
  };

  const handleDeleteCountdown = async (id: string) => {
    setCountdowns(prev => prev.filter(c => c.id !== id));

    if (user) {
      const sPath = `users/${user.uid}/countdowns/${id}`;
      await deleteDoc(doc(db, "users", user.uid, "countdowns", id)).catch(err => {
        handleFirestoreError(err, OperationType.DELETE, sPath);
      });
    }
  };

  // Log a manual session
  const handleAddManualSession = async (
    durationMinutes: number,
    date: string,
    subjectId?: string,
    task?: string,
    notes?: string
  ) => {
    const newSession: StudySession = {
      id: `sess-manual-${Date.now()}`,
      date,
      duration: durationMinutes * 60,
      timestamp: new Date(date).getTime(),
      subjectId,
      notes,
      task
    };

    // Check if daily study goal is met
    const todaySecondsBefore = sessions
      .filter(s => s.date === date)
      .reduce((acc, s) => acc + s.duration, 0);

    const todaySecondsAfter = todaySecondsBefore + (durationMinutes * 60);
    const goalSeconds = goal.dailyHours * 3600;

    if (todaySecondsBefore < goalSeconds && todaySecondsAfter >= goalSeconds) {
      setTimeout(() => {
        triggerDailyGoalCelebration();
        alert(`🌟 Spectacular work! You have reached your daily study goal of ${goal.dailyHours} hour(s) for ${date}! Keep up the brilliant momentum!`);
      }, 600);
    }

    setSessions(prev => [newSession, ...prev]);
    setPulseTrigger(prev => prev + 1);

    if (user) {
      const sPath = `users/${user.uid}/sessions/${newSession.id}`;
      await setDoc(doc(db, "users", user.uid, "sessions", newSession.id), cleanForFirestore(newSession)).catch(err => {
        handleFirestoreError(err, OperationType.CREATE, sPath);
      });
    }
  };

  // Notebook Sources Actions
  const handleAddNotebookSource = (subjectId: string, title: string, content: string) => {
    const newSrc: NotebookSource = {
      id: `src-${Date.now()}`,
      subjectId,
      title,
      content,
      createdAt: Date.now()
    };
    setNotebookSources(prev => [...prev, newSrc]);
  };

  const handleDeleteNotebookSource = (id: string) => {
    setNotebookSources(prev => prev.filter(s => s.id !== id));
  };

  // Header quick profile photo upload and authentication actions
  const handleProfilePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert("Please upload a profile photo smaller than 2MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProfilePhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleHeaderAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHeaderAuthError(null);
    setHeaderAuthSuccess(null);

    if (!headerEmail.trim() || !headerPassword.trim()) {
      setHeaderAuthError("Email and password fields are required.");
      return;
    }

    setHeaderAuthLoading(true);
    try {
      if (headerRegMode) {
        const userCred = await createUserWithEmailAndPassword(auth, headerEmail, headerPassword);
        if (userCred.user) {
          await sendEmailVerification(userCred.user);
          setHeaderAuthSuccess("Academic profile registered! Verification email sent.");
          setHeaderPassword("");
          setHeaderRegMode(false);
        }
      } else {
        await signInWithEmailAndPassword(auth, headerEmail, headerPassword);
        setHeaderAuthSuccess("Successfully connected!");
        setHeaderEmail("");
        setHeaderPassword("");
        setShowProfileDropdown(false);
      }
    } catch (err: any) {
      console.error(err);
      setHeaderAuthError(err?.message || "Cloud identification verification failed.");
    } finally {
      setHeaderAuthLoading(false);
    }
  };

  const handleHeaderGoogleSignIn = async () => {
    setHeaderAuthError(null);
    setHeaderAuthLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope("https://www.googleapis.com/auth/gmail.send");
      provider.addScope("https://www.googleapis.com/auth/calendar.events");
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
      }
      setShowProfileDropdown(false);
    } catch (err: any) {
      console.error(err);
      if (err?.code === "auth/unauthorized-domain" || err?.message?.includes("unauthorized-domain")) {
        setHeaderAuthError("unauthorized-domain");
      } else {
        setHeaderAuthError(err?.message || "Google Cloud sync authorization failed.");
      }
    } finally {
      setHeaderAuthLoading(false);
    }
  };

  // Export spreadsheet log ledger
  const handleExportCSV = () => {
    const rows = [["ID", "Date", "Duration (Minutes)", "Subject", "Goal Task", "Personal Notes"]];
    sessions.forEach(s => {
      const subjectObj = subjects.find(sub => sub.id === s.subjectId);
      rows.push([
        s.id,
        s.date,
        (s.duration / 60).toFixed(1),
        subjectObj ? subjectObj.name : "Uncategorized",
        s.task || "N/A",
        s.notes || ""
      ]);
    });

    const csvContent = "data:text/csv;charset=utf-8," 
      + rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `study_tracker_ledger_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Full backup JSON exporter
  const handleExportJSON = (): string => {
    const backup = {
      version: 1,
      source: "StudyTracker",
      exportedAt: new Date().toISOString(),
      sessions,
      subjects,
      countdowns,
      goal,
      siteTheme,
      quickNote,
      displayName
    };
    const jsonStr = JSON.stringify(backup, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `study_tracker_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return jsonStr;
  };

  const handleExportBackupCode = (): string => {
    const backup = {
      version: 1,
      source: "StudyTracker",
      exportedAt: new Date().toISOString(),
      sessions,
      subjects,
      countdowns,
      goal,
      siteTheme,
      quickNote,
      displayName
    };
    return JSON.stringify(backup);
  };

  // Full backup importer (from JSON or raw string)
  const handleImportData = async (rawInput: string | object): Promise<{ success: boolean; message: string; count?: number }> => {
    try {
      let data: any = typeof rawInput === "string" ? JSON.parse(rawInput.trim()) : rawInput;
      if (!data || typeof data !== "object") {
        return { success: false, message: "Invalid backup format. Please check the backup code or JSON file." };
      }

      let importedSessionsCount = 0;
      if (Array.isArray(data.sessions) && data.sessions.length > 0) {
        setSessions(prev => {
          const merged = mergeById(prev, data.sessions);
          merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
          return merged;
        });
        importedSessionsCount = data.sessions.length;
      }

      if (Array.isArray(data.subjects) && data.subjects.length > 0) {
        setSubjects(prev => mergeById(prev, data.subjects));
      }

      if (Array.isArray(data.countdowns) && data.countdowns.length > 0) {
        setCountdowns(prev => mergeById(prev, data.countdowns));
      }

      if (data.goal && typeof data.goal.dailyHours === "number" && typeof data.goal.weeklyHours === "number") {
        setGoal(data.goal);
      }

      if (data.siteTheme) {
        setSiteTheme(data.siteTheme);
      }

      if (data.quickNote) {
        setQuickNote(data.quickNote);
      }

      if (data.displayName) {
        setDisplayName(data.displayName);
      }

      // If signed in, sync immediately to Firestore
      if (user) {
        if (Array.isArray(data.sessions)) {
          data.sessions.forEach(async (s: any) => {
            await setDoc(doc(db, "users", user.uid, "sessions", s.id), cleanForFirestore(s)).catch(() => {});
          });
        }
        if (Array.isArray(data.subjects)) {
          data.subjects.forEach(async (sub: any) => {
            await setDoc(doc(db, "users", user.uid, "subjects", sub.id), cleanForFirestore(sub)).catch(() => {});
          });
        }
        if (Array.isArray(data.countdowns)) {
          data.countdowns.forEach(async (cd: any) => {
            await setDoc(doc(db, "users", user.uid, "countdowns", cd.id), cleanForFirestore(cd)).catch(() => {});
          });
        }
      }

      return {
        success: true,
        message: `Restored successfully! ${importedSessionsCount} study sessions, ${data.subjects?.length || 0} subjects, and ${data.countdowns?.length || 0} countdowns loaded.`,
        count: importedSessionsCount
      };
    } catch (err: any) {
      return { success: false, message: `Import failed: ${err.message || "Invalid JSON format"}` };
    }
  };

  // Erase database records
  const handleClearAllData = () => {
    setSessions([]);
    setSubjects(DEFAULT_SUBJECTS);
    setCountdowns(getDefaultCountdowns());
    setGoal({ dailyHours: 2, weeklyHours: 12 });
    setActiveSubjectId(null);
    setSelectedCalendarDate(null);
  };

  // Filter logs list based on calendar selection date
  const filteredSessions = selectedCalendarDate 
    ? sessions.filter(s => s.date === selectedCalendarDate)
    : sessions;

  const isMinecraft = siteTheme === 'minecraft' || siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end';

  return (
    <div className={`theme-${siteTheme} min-h-screen text-slate-800 dark:text-slate-100 transition-colors duration-500`}>
      <ToastContainer siteTheme={siteTheme} />
      {/* Background soft cross-fade transition overlay layers */}
      <AnimatePresence mode="popLayout">
        <motion.div
          key={`${siteTheme}_${macWallpaper}_${isDarkMode}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
          className={`fixed inset-0 z-0 pointer-events-none ${
            siteTheme === 'minecraft' 
              ? 'bg-[#312117]' 
              : (siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end')
                ? 'bg-neutral-950'
                : siteTheme === 'mac'
                  ? 'bg-cover bg-center bg-no-repeat bg-fixed'
                  : 'bg-slate-50 dark:bg-slate-950'
          }`}
          style={getBackgroundStyle()}
        />
      </AnimatePresence>

      {/* Actual content wrapper which lies on top of background layer */}
      <div className="relative z-10 max-w-full min-h-screen">
       {/* HEADER SECTION - macOS DOCK LAYOUT */}
      <header className={`sticky top-0 z-30 px-4 py-3 border-b max-w-full backdrop-blur-md transition-all duration-300 ${
        siteTheme === 'minecraft' 
          ? 'mc-header bg-[#2c2016]' 
          : siteTheme === 'minecraft_end'
            ? 'mc-header bg-[#1c002e]/90 border-purple-950'
            : siteTheme === 'minecraft_nether'
              ? 'mc-header bg-[#3a0c0c]/90 border-red-950'
              : siteTheme === 'mac'
                ? 'border-slate-200/40 dark:border-slate-850/40 bg-slate-100/90 dark:bg-slate-900/90 shadow-md'
                : 'border-slate-200/50 dark:border-slate-800/40 bg-white/95 dark:bg-slate-950/95 shadow-sm'
      }`}>
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* LOGO BRAND PILL */}
          <div className="flex items-center gap-2 select-none">
            {isMinecraft ? (
              <div className="flex items-center gap-1.5">
                <svg viewBox="0 0 16 16" className="w-[18px] h-[18px] md:w-5 md:h-5 [image-rendering:pixelated]" fill="none">
                  {/* Pickaxe pixel art - Purple for End, Fiery Gold for nether, and Cyan for Overworld */}
                  <rect x="13" y="1" width="2" height="2" fill={siteTheme === 'minecraft_end' ? "#c084fc" : siteTheme === 'minecraft_nether' ? "#fbbf24" : "#55ffff"} />
                  <rect x="11" y="2" width="2" height="1" fill="#000000" />
                  <rect x="14" y="3" width="1" height="2" fill="#000000" />
                  <rect x="12" y="3" width="2" height="1" fill="#75471f" />
                  <rect x="10" y="4" width="2" height="2" fill="#75471f" />
                  <rect x="8" y="6" width="2" height="2" fill="#75471f" />
                  <rect x="6" y="8" width="2" height="2" fill="#75471f" />
                  <rect x="4" y="10" width="2" height="2" fill="#603715" />
                  <rect x="2" y="12" width="2" height="2" fill="#603715" />
                  <rect x="1" y="14" width="2" height="2" fill="#000000" />
                </svg>
                <span className={`font-mono text-[11px] font-bold uppercase tracking-widest [text-shadow:2px_2px_0px_#111] ${
                  siteTheme === 'minecraft_end' 
                    ? 'text-purple-400' 
                    : siteTheme === 'minecraft_nether' 
                      ? 'text-red-500' 
                      : 'text-yellow-400'
                }`}>
                  {siteTheme === 'minecraft_end' 
                    ? 'EndCraft' 
                    : siteTheme === 'minecraft_nether' 
                      ? 'NetherCraft' 
                      : 'studyCraft'}
                </span>
              </div>
            ) : siteTheme === 'mac' ? (
              <div className="flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" fill="none">
                  {/* Studio Display Screen */}
                  <rect x="2" y="3" width="20" height="12" rx="1.5" fill="#1e293b" stroke="#475569" strokeWidth="1" />
                  <rect x="3" y="4" width="18" height="10" rx="0.5" fill="url(#macScreenGrad)" />
                  {/* Stand */}
                  <path d="M10 15h4l1.2 5h-6.4L10 15z" fill="#94a3b8" />
                  <path d="M7 20h10" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" />
                  <defs>
                    <linearGradient id="macScreenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#ec4899" />
                      <stop offset="50%" stopColor="#f97316" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="font-sans text-[13px] font-black tracking-tight text-slate-800 dark:text-slate-100">
                  studyDock
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-5 h-5 text-slate-600 dark:text-slate-400">
                  <rect x="5" y="5" width="14" height="10" rx="1" />
                  <path d="M3 18h18M9 15v3M15 15v3" />
                </svg>
                <span className="font-sans text-[11px] font-medium text-slate-600 dark:text-slate-350 tracking-[0.2em] uppercase">
                  STUDY TRACKER
                </span>
              </div>
            )}
            <span className="text-[7px] md:text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-slate-150 dark:bg-slate-850 text-slate-400 dark:text-slate-400 border border-slate-200/40 dark:border-slate-800/20">
              OS v2.5
            </span>
          </div>

          {/* DOCK BAR EMBED CONTAINER */}
          <div className="relative flex flex-wrap items-center justify-center">
            <div className={`flex flex-wrap items-center gap-2 md:gap-3 p-1.5 rounded-2xl border transition-all duration-300 ${
              isMinecraft
                ? 'mc-card text-white'
                : siteTheme === 'mac'
                  ? 'bg-white/80 dark:bg-slate-900/80 border-slate-200/50 dark:border-slate-800/60 shadow-2xl backdrop-blur-xl'
                  : 'bg-white dark:bg-slate-900/90 border-slate-200/60 dark:border-slate-850/65 shadow-xl shadow-slate-100/50 dark:shadow-none'
            }`}>
              
              {/* INTERFACES/SHORTCUTS GROUP */}
              <div className="flex items-center gap-1 md:gap-1.5">
                {[
                  { id: "tracker", label: "Focus Timer", gradient: "from-sky-500 to-indigo-600" },
                  ...(enableAiCompanion ? [{ id: "ai", label: "AI Study Partner", gradient: "from-fuchsia-500 to-purple-600" }] : []),
                  { id: "stats", label: "Analytics Display", gradient: "from-amber-400 to-orange-500" },
                  { id: "history", label: "Daily Study Logs", gradient: "from-rose-400 to-red-500" },
                  { id: "settings", label: "Settings & Customizer", gradient: "from-slate-400 to-slate-600" },
                ].map((item) => {
                  const isSelected = activeTab === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id as any);
                        if (item.id !== "history") setSelectedCalendarDate(null);
                      }}
                      whileHover={{ scale: 1.12 }}
                      whileTap={{ scale: 0.95 }}
                      transition={{ type: "spring", stiffness: 400, damping: 17 }}
                      className="group relative flex flex-col items-center justify-center cursor-pointer outline-none"
                    >
                      {/* App container container adaptively styled per active site theme */}
                      {isMinecraft ? (
                        <div className={`w-8 h-8 md:w-10 md:h-10 flex items-center justify-center relative select-none cursor-pointer transition-transform duration-75 active:scale-95 ${
                          isSelected ? 'mc-btn-active' : 'mc-btn'
                        }`}>
                          {rendersThemedIcon(item.id, 'minecraft', 12)}
                        </div>
                      ) : siteTheme === 'mac' ? (
                        <div className={`w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-xl bg-gradient-to-tr ${item.gradient} text-white shadow-md relative overflow-hidden transition-all duration-200 active:scale-95`}>
                          <div className="absolute inset-0 bg-gradient-to-t from-white/0 to-white/10 hover:from-white/15" />
                          <div className="filter drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.3)]">
                            {rendersThemedIcon(item.id, 'mac', 14)}
                          </div>
                        </div>
                      ) : (
                        <div className={`w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-lg transition-all duration-200 ${
                          isSelected 
                            ? 'bg-slate-900/10 dark:bg-slate-100/10 border border-slate-300 dark:border-slate-800' 
                            : 'hover:bg-slate-100/50 dark:hover:bg-slate-900/50 border border-transparent'
                        }`}>
                          {rendersThemedIcon(item.id, 'minimalist', 15)}
                        </div>
                      )}
                      
                      {/* Tooltip on Icon hover */}
                      <span className="pointer-events-none absolute -bottom-9 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 dark:bg-slate-800 text-white text-[8px] font-bold px-1.5 py-0.5 rounded shadow-md z-50 whitespace-nowrap uppercase tracking-wider">
                        {item.label}
                      </span>

                      {/* Classic active dot underneath */}
                      {isSelected ? (
                        <div className={`w-1 h-1 rounded-full mt-1 ${
                          isMinecraft ? 'bg-yellow-400' : 'bg-emerald-500 dark:bg-emerald-400 shadow-[0_0_4px_rgba(16,185,129,0.8)]'
                        }`} />
                      ) : (
                        <div className="w-1 h-1 mt-1 border border-transparent" />
                      )}
                    </motion.button>
                  );
                })}

                {/* CAMERA ON/OFF QUICK TOGGLE BUTTON */}
                <motion.button
                  id="toggle-camera-dock-btn"
                  onClick={() => {
                    setEnableCameraDetection(prev => {
                      const next = !prev;
                      if (syncedTimer) {
                        if (!next) {
                          if (syncedTimer.state === "running") {
                            syncedTimer.pauseTimer();
                          }
                        } else {
                          if (syncedTimer.state !== "running") {
                            syncedTimer.startTimer();
                          }
                        }
                      }
                      return next;
                    });
                  }}
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                  className="group relative flex flex-col items-center justify-center cursor-pointer outline-none animate-none"
                  title={enableCameraDetection ? "Disable Study Camera" : "Enable Study Camera"}
                >
                  {isMinecraft ? (
                    <div className={`w-8 h-8 md:w-10 md:h-10 flex items-center justify-center relative select-none cursor-pointer transition-transform duration-75 active:scale-95 ${
                      enableCameraDetection ? 'mc-btn-active' : 'mc-btn'
                    }`}>
                      <Camera size={12} className={enableCameraDetection ? "text-yellow-400" : "text-neutral-400"} />
                    </div>
                  ) : siteTheme === 'mac' ? (
                    <div className={`w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-xl bg-gradient-to-tr ${
                      enableCameraDetection ? 'from-emerald-400 to-teal-500' : 'from-slate-400 to-slate-500'
                    } text-white shadow-md relative overflow-hidden transition-all duration-200 active:scale-95`}>
                      <div className="absolute inset-0 bg-gradient-to-t from-white/0 to-white/10 hover:from-white/15" />
                      <div className="filter drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.3)]">
                        {enableCameraDetection ? <Camera size={14} /> : <CameraOff size={14} />}
                      </div>
                    </div>
                  ) : (
                    <div className={`w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-lg transition-all duration-200 ${
                      enableCameraDetection 
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400' 
                        : 'hover:bg-slate-100/50 dark:hover:bg-slate-900/50 border border-transparent text-slate-400 dark:text-slate-500'
                    }`}>
                      {enableCameraDetection ? <Camera size={15} /> : <CameraOff size={15} />}
                    </div>
                  )}
                  
                  {/* Tooltip on Icon hover */}
                  <span className="pointer-events-none absolute -bottom-9 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 dark:bg-slate-800 text-white text-[8px] font-bold px-1.5 py-0.5 rounded shadow-md z-50 whitespace-nowrap uppercase tracking-wider">
                    {enableCameraDetection ? "Camera: Active" : "Camera: Off"}
                  </span>

                  {/* Classic active dot underneath */}
                  {enableCameraDetection ? (
                    <div className={`w-1 h-1 rounded-full mt-1 ${
                      isMinecraft ? 'bg-yellow-400' : 'bg-emerald-500 dark:bg-emerald-400 shadow-[0_0_4px_rgba(16,185,129,0.8)]'
                    }`} />
                  ) : (
                    <div className="w-1 h-1 mt-1 border border-transparent" />
                  )}
                </motion.button>
              </div>

              {/* DOCK SEPARATOR LINE */}
              <div className="w-px h-6 bg-slate-200 dark:bg-slate-800 shrink-0 self-center" />

              {/* SYNCED MASTER TIMER UNIT */}
              <div className={`flex items-center gap-2 px-2 py-1 rounded-xl transition-colors duration-200 ${
                isMinecraft
                  ? 'bg-neutral-900 border border-neutral-700'
                  : syncedTimer?.state === 'running'
                    ? 'bg-emerald-500/10 dark:bg-emerald-500/5 border border-emerald-500/15'
                    : 'bg-slate-50 dark:bg-slate-900/60 border border-slate-200/40 dark:border-slate-800/40'
              }`}>
                <div className="flex flex-col items-center justify-center leading-none select-none min-w-[42px] px-0.5">
                  <span className={`font-mono text-xs md:text-sm font-black tracking-tight ${
                    syncedTimer?.state === 'running'
                      ? 'text-emerald-500 animate-pulse'
                      : isMinecraft
                        ? 'text-neutral-300'
                        : 'text-slate-750 dark:text-slate-200'
                  }`}>
                    {syncedTimer ? (
                      syncedTimer.mode === "stopwatch"
                        ? formatStopwatchTime(syncedTimer.elapsed)
                        : formatStopwatchTime(Math.max(0, syncedTimer.limitSeconds - syncedTimer.elapsed))
                    ) : (
                      "25:00"
                    )}
                  </span>
                  <span className="text-[6.5px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500 mt-0.5">
                    {syncedTimer ? syncedTimer.mode : "Focus"}
                  </span>
                </div>

                {/* Direct quick-actions interface to bottom clock components */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      if (syncedTimer) {
                        if (syncedTimer.state === "running") {
                          syncedTimer.pauseTimer();
                        } else {
                          syncedTimer.startTimer();
                        }
                      }
                    }}
                    disabled={!syncedTimer}
                    className={`w-5 h-5 flex items-center justify-center rounded-md cursor-pointer transition disabled:opacity-45 ${
                      isMinecraft
                        ? 'mc-btn font-bold p-0 text-[8px]'
                        : syncedTimer?.state === "running"
                          ? 'bg-amber-500/15 text-amber-600 hover:bg-amber-500/25'
                          : 'bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25'
                    }`}
                    title={syncedTimer?.state === "running" ? "Pause study focus block" : "Start/Resume study focus block"}
                  >
                    {syncedTimer?.state === "running" ? <Pause size={8} fill="currentColor" /> : <Play size={8} fill="currentColor" />}
                  </button>

                  <button
                    onClick={() => {
                      if (syncedTimer) {
                        syncedTimer.resetTimer();
                      }
                    }}
                    disabled={!syncedTimer || syncedTimer.state === "idle"}
                    className={`w-5 h-5 flex items-center justify-center rounded-md cursor-pointer transition disabled:opacity-45 ${
                      isMinecraft
                        ? 'mc-btn'
                        : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title="Reset Focus Timer"
                  >
                    <RotateCcw size={8} />
                  </button>
                </div>
              </div>

              {/* DOCK SEPARATOR LINE */}
              <div className="w-px h-6 bg-slate-200 dark:bg-slate-800 shrink-0 self-center" />

              {/* PREMIUM WORKSPACE THEME SELECTOR PILLS */}
              <div className="flex items-center gap-1 exclude-theme-reset">
                {[
                  { id: "minimalist", label: "🌿 Min" },
                  { id: "mac", label: "💻 Mac" },
                  { id: "minecraft", label: "⚔️ MC" },
                  { id: "minecraft_nether", label: "🔥 Nether" },
                  { id: "minecraft_end", label: "🔮 End" }
                ].map((t) => {
                  const isActive = siteTheme === t.id;
                  let themeButtonClass = "exclude-theme-reset ";

                  if (t.id === "minimalist") {
                    themeButtonClass += isActive 
                      ? "!bg-emerald-500 !text-white !font-sans !rounded-lg hover:!bg-emerald-600 shadow-md border-2 !border-emerald-300 ring-2 ring-emerald-400/50" 
                      : "!bg-emerald-100/80 dark:!bg-emerald-950/60 !text-emerald-800 dark:!text-emerald-300 !font-sans !rounded-lg !border !border-emerald-200/50 hover:!bg-emerald-200";
                  } else if (t.id === "mac") {
                    themeButtonClass += isActive
                      ? "!bg-[#2a2a2c] !text-white !border-2 !border-amber-400 !rounded-lg !font-sans shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
                      : "!bg-[#1c1c1e] !text-slate-350 hover:!bg-[#2a2a2c] hover:!text-slate-100 !border !border-[#3c3c3e] !rounded-lg !font-sans shadow-sm";
                  } else if (t.id === "minecraft") {
                    themeButtonClass += isActive
                      ? "!bg-[#4e9a3b] !text-white !font-mono !text-[8.5px] !border-2 !border-black uppercase !rounded-none shadow-[inset_-2px_-2px_0px_#2d6523,inset_2px_2px_0px_#8be173] text-shadow-sm scale-102"
                      : "!bg-[#8c8c8c] !text-[#dddddd] !font-mono !text-[8.5px] !border-2 !border-black uppercase !rounded-none shadow-[inset_-2px_-2px_0px_#555555,inset_2px_2px_0px_#bdbdbd] hover:!bg-[#9a9a9a] hover:!text-white";
                  } else if (t.id === "minecraft_nether") {
                    themeButtonClass += isActive
                      ? "!bg-[#b91c1c] !text-white !font-mono !text-[8.5px] !border-2 !border-black uppercase !rounded-none shadow-[inset_-2px_-3px_0px_#7f1d1d,inset_2px_2px_0px_#fca5a5] text-shadow-sm scale-102 ring-1 ring-red-500"
                      : "!bg-[#5c0a0a] !text-[#fcd34d] !font-mono !text-[8.5px] !border-2 !border-black uppercase !rounded-none shadow-[inset_-2px_-2px_0px_#2d0000,inset_2px_2px_0px_#dc2626] hover:!bg-[#7f1d1d] hover:!text-white";
                  } else if (t.id === "minecraft_end") {
                    themeButtonClass += isActive
                      ? "!bg-[#7c3aed] !text-white !font-mono !text-[8.5px] !border-2 !border-black uppercase !rounded-none shadow-[inset_-2px_-3px_0px_#4c1d95,inset_2px_2px_0px_#a78bfa] text-shadow-sm scale-102 ring-1 ring-purple-450"
                      : "!bg-[#390d5c] !text-[#fcd34d] !font-mono !text-[8.5px] !border-2 !border-black uppercase !rounded-none shadow-[inset_-2px_-2px_0px_#1f0436,inset_2px_2px_0px_#a855f7] hover:!bg-[#491475] hover:!text-white";
                  }

                  return (
                    <button
                      key={t.id}
                      onClick={() => {
                        setSiteTheme(t.id as any);
                        localStorage.setItem("st_site_theme", t.id);
                      }}
                      className={`px-2 py-1 text-[9px] font-bold rounded-lg text-center cursor-pointer transition-all duration-200 whitespace-nowrap shrink-0 ${themeButtonClass}`}
                      title={`Switch layout style to ${t.label}`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* DOCK SEPARATOR LINE */}
              <div className="w-px h-6 bg-slate-200 dark:bg-slate-800 shrink-0 self-center" />

              {/* DARK MODE & PROFILE SUITE CONTROLLER */}
              <div className="flex items-center gap-1 shrink-0 relative">
                
                {/* Illumination toggle switch */}
                <button
                  onClick={() => setIsDarkMode(prev => !prev)}
                  className={`w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition shrink-0 ${
                    isMinecraft
                      ? 'mc-btn'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                  title="Switch theme illumination mode"
                >
                  {isDarkMode ? <Sun size={13} /> : <Moon size={13} />}
                </button>

                {/* PROFILE BUTTON CONTAINER BLOCK WITH ANCHORED dropdown DROPDOWN */}
                <div className="relative">
                  {showProfileDropdown && (
                    <div 
                      className="fixed inset-0 z-40 bg-transparent cursor-default" 
                      onClick={() => setShowProfileDropdown(false)}
                    />
                  )}

                  {/* Profile thumbnail app-styled bubble */}
                  <button
                    onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                    className={`w-7 h-7 flex items-center justify-center rounded-full overflow-hidden border cursor-pointer shrink-0 transition relative z-50 hover:scale-105 active:scale-95 ${
                      isMinecraft
                        ? 'rounded-none border-neutral-700'
                        : 'border-slate-200 dark:border-slate-750 shadow-sm'
                    }`}
                    title="Display Name, Avatar Photo, cloud backups sync"
                  >
                    {profilePhoto ? (
                      <img src={profilePhoto} alt="User Avatar" className="w-full h-full object-cover animate-fade-in" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-emerald-600 text-white font-black text-[10px]">
                        {displayName ? displayName.charAt(0).toUpperCase() : (user?.email ? user.email.charAt(0).toUpperCase() : 'U')}
                      </div>
                    )}
                    <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-500 border border-white dark:border-slate-900 rounded-full animate-pulse z-20" />
                  </button>

                  {/* Absolute profile dropdown panel attached beneath the Dock avatar */}
                  {showProfileDropdown && (
                    <div className={`absolute right-0 mt-3.5 w-80 z-50 border shadow-2xl rounded-3xl p-5 text-left transform origin-top-right transition-all animate-down ${
                      isMinecraft
                        ? 'mc-card text-white font-mono'
                        : siteTheme === 'mac'
                          ? 'bg-white/95 dark:bg-slate-950/95 border-slate-200/55 dark:border-slate-850/60 backdrop-blur-xl mac-card'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                    style={{ top: "100%" }}>
                      <div className="space-y-4">
                        
                        {/* Title bar */}
                        <div className="flex items-center justify-between border-b pb-3 border-slate-100 dark:border-slate-800/80">
                          <h3 className={`text-[10px] font-black tracking-wider uppercase ${
                            isMinecraft ? 'text-yellow-300' : 'text-slate-400'
                          }`}>
                            👤 Cloud Sync & Profile
                          </h3>
                          <span className={`px-2 py-0.5 rounded-full text-[8.5px] font-bold uppercase tracking-wider ${
                            user 
                              ? "bg-emerald-50 dark:bg-emerald-950/35 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-950" 
                              : "bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-950"
                          }`}>
                            {user ? "Cloud Active" : "Local Modus"}
                          </span>
                        </div>

                        {/* Profile Picture Uploader Component */}
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            <div className={`w-14 h-14 overflow-hidden flex items-center justify-center bg-slate-50 dark:bg-slate-900 border ${
                              isMinecraft ? 'rounded-none border-2 border-white' : 'rounded-2xl border-slate-200 dark:border-slate-800'
                            }`}>
                              {profilePhoto ? (
                                <img src={profilePhoto} alt="Avatar Upload" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              ) : (
                                <User size={20} className="text-slate-400" />
                              )}
                            </div>
                            <label className={`absolute inset-0 flex items-center justify-center bg-black/65 opacity-0 hover:opacity-100 cursor-pointer transition-opacity duration-150 ${
                              isMinecraft ? 'rounded-none' : 'rounded-2xl'
                            }`}>
                              <Camera size={14} className="text-white" />
                              <input type="file" accept="image/*" onChange={handleProfilePhotoUpload} className="hidden" />
                            </label>
                          </div>

                          <div className="space-y-1 min-w-0 flex-1">
                            <p className={`text-[9px] font-bold uppercase tracking-wider ${isMinecraft ? 'text-white' : 'text-slate-400'}`}>
                              Profile Avatar Picture
                            </p>
                            <label className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold border rounded-lg cursor-pointer transition ${
                              isMinecraft ? 'mc-btn' : 'bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-950/50'
                            }`}>
                              <Upload size={9} />
                              <span>Upload Picture</span>
                              <input type="file" accept="image/*" onChange={handleProfilePhotoUpload} className="hidden" />
                            </label>
                            {profilePhoto && (
                              <button onClick={() => setProfilePhoto("")} className="block text-[9px] font-extrabold text-rose-500 hover:underline">
                                Remove picture
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Display User Nickname Field */}
                        <div className="space-y-1">
                          <label className={`text-[9px] font-bold uppercase tracking-wider ${isMinecraft ? 'text-white' : 'text-slate-400'}`}>
                            📝 Username
                          </label>
                          <input
                            type="text"
                            placeholder="Alex Learner"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            className={`w-full px-2.5 py-1.5 text-xs outline-none focus:ring-1 focus:ring-emerald-500 ${
                              isMinecraft
                                ? 'bg-neutral-900 border-2 border-[#3c3c3c] font-mono text-white'
                                : 'bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/60 dark:border-slate-800'
                            }`}
                          />
                        </div>

                        {/* Authentication Cloud Backup sync status and forms */}
                        <div className="border-t pt-3 border-slate-100 dark:border-slate-800/80 space-y-3">
                          {user ? (
                            <div className="space-y-2">
                              <div className={`p-2.5 space-y-1 border ${
                                isMinecraft
                                  ? 'bg-neutral-900 border-2 border-[#3c3c3c]'
                                  : 'bg-slate-50 dark:bg-slate-950/50 rounded-xl border-slate-100 dark:border-slate-850/60'
                              }`}>
                                <p className="text-[8px] text-slate-400 font-extrabold uppercase tracking-wider">Academic Identity</p>
                                <p className="text-xs text-slate-750 dark:text-slate-350 truncate font-semibold leading-relaxed">{user.email}</p>
                                {user.emailVerified ? (
                                  <span className="inline-flex items-center gap-1 text-[9px] text-emerald-600 dark:text-emerald-400 font-extrabold uppercase tracking-wider">
                                    <CheckCircle size={9} /> Verified Sync Account
                                  </span>
                                ) : (
                                  <div className="flex items-center justify-between pt-0.5">
                                    <span className="text-[9px] text-amber-500 font-bold uppercase">Unverified email</span>
                                    <button
                                      onClick={async () => {
                                        try {
                                          await sendEmailVerification(auth.currentUser!);
                                          alert("Verification email resent to study mailbox!");
                                        } catch (err) {
                                          alert("Too many actions. Re-check study inbox first.");
                                        }
                                      }}
                                      className="text-[9px] font-bold text-emerald-600 hover:underline"
                                    >
                                      Send link
                                    </button>
                                  </div>
                                )}
                              </div>

                              <button
                                onClick={handleSignOut}
                                className={`w-full flex items-center justify-center gap-1.5 py-2 text-[11px] font-bold rounded-xl border transition cursor-pointer ${
                                  isMinecraft
                                    ? 'mc-btn'
                                    : 'bg-rose-50 hover:bg-rose-100/80 dark:bg-rose-955/20 dark:hover:bg-rose-950/50 text-rose-600 border-rose-100 dark:border-rose-950/50'
                                }`}
                              >
                                <LogOut size={11} />
                                <span>Logout Backup Sync</span>
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <div className={`flex p-0.5 text-[10px] font-extrabold tracking-wide ${
                                isMinecraft ? 'bg-neutral-900' : 'bg-slate-100 dark:bg-slate-950 rounded-lg'
                              }`}>
                                <button
                                  type="button"
                                  onClick={() => { setHeaderRegMode(false); setHeaderAuthError(null); }}
                                  className={`flex-1 py-1 transition text-center cursor-pointer ${
                                    !headerRegMode 
                                      ? isMinecraft ? 'bg-[#999] text-white' : 'bg-white dark:bg-slate-800 shadow-xs text-slate-800 dark:text-slate-100 rounded-md' 
                                      : 'text-slate-400 hover:text-slate-600'
                                  }`}
                                >
                                  Sign In
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setHeaderRegMode(true); setHeaderAuthError(null); }}
                                  className={`flex-1 py-1 transition text-center cursor-pointer ${
                                    headerRegMode 
                                      ? isMinecraft ? 'bg-[#999] text-white' : 'bg-white dark:bg-slate-800 shadow-xs text-slate-800 dark:text-slate-100 rounded-md' 
                                      : 'text-slate-400 hover:text-slate-600'
                                  }`}
                                >
                                  Sign Up
                                </button>
                              </div>

                              <form onSubmit={handleHeaderAuthSubmit} className="space-y-2">
                                <div className="relative">
                                  <Mail size={11} className="absolute left-3 top-2.5 text-slate-400" />
                                  <input
                                    type="email"
                                    placeholder="Academic Email Address"
                                    value={headerEmail}
                                    onChange={(e) => setHeaderEmail(e.target.value)}
                                    className={`w-full pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-emerald-500 ${
                                      isMinecraft
                                        ? 'bg-neutral-900 border-2 border-[#3c3c3c] font-mono text-white'
                                        : 'bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/50 dark:border-slate-800/80'
                                    }`}
                                  />
                                </div>

                                <div className="relative">
                                  <Lock size={11} className="absolute left-3 top-2.5 text-slate-400" />
                                  <input
                                    type="password"
                                    placeholder="Study Secret Password"
                                    value={headerPassword}
                                    onChange={(e) => setHeaderPassword(e.target.value)}
                                    className={`w-full pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-emerald-500 ${
                                      isMinecraft
                                        ? 'bg-neutral-900 border-2 border-[#3c3c3c] font-mono text-white'
                                        : 'bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/50 dark:border-slate-800/80'
                                    }`}
                                  />
                                </div>

                                {headerAuthError === "unauthorized-domain" ? (
                                  <div className="p-2.5 text-[10px] rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-900/40 space-y-2">
                                    <div className="flex items-start gap-1.5 font-bold">
                                      <AlertTriangle size={13} className="shrink-0 text-amber-500 mt-0.5" />
                                      <span>Google Sign-In blocked (unauthorized domain)</span>
                                    </div>
                                    <p className="leading-relaxed text-[9.5px] text-slate-600 dark:text-slate-300">
                                      Firebase restricts Google popup sign-in to verified domains. To enable Google Sign-In on this domain, add it in Firebase Console:
                                    </p>
                                    <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-amber-200/60 dark:border-amber-900/60 font-mono text-[9px]">
                                      <span className="flex-1 truncate select-all">{window.location.hostname}</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(window.location.hostname);
                                          setCopiedDomain(true);
                                          setTimeout(() => setCopiedDomain(false), 2500);
                                        }}
                                        className="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 rounded font-sans text-[9px] font-bold shrink-0 cursor-pointer"
                                      >
                                        {copiedDomain ? "✓ Copied" : "Copy"}
                                      </button>
                                    </div>
                                    <div className="text-[9px] text-slate-500 dark:text-slate-400 space-y-1">
                                      <p>
                                        <strong>Firebase Console:</strong> Authentication ➔ Settings ➔ Authorized domains ➔ Add domain.
                                      </p>
                                      <div className="p-1.5 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/50 rounded-lg text-emerald-800 dark:text-emerald-300 font-semibold">
                                        💡 <strong>Instant Alternative:</strong> Sign in with Email &amp; Password above! It works right now on every domain without any setup.
                                      </div>
                                    </div>
                                  </div>
                                ) : headerAuthError ? (
                                  <div className="p-2 text-[9.5px] rounded-lg bg-red-50 dark:bg-red-950/20 text-red-650 dark:text-red-400 flex items-start gap-1.5 leading-relaxed border border-red-100 dark:border-red-950/50">
                                    <AlertTriangle size={10} className="shrink-0 mt-0.5" />
                                    <span>{headerAuthError}</span>
                                  </div>
                                ) : null}

                                {headerAuthSuccess && (
                                  <div className="p-2 text-[9.5px] rounded-lg bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 flex items-start gap-1.5 border border-emerald-100 dark:border-emerald-950">
                                    <CheckCircle size={10} className="shrink-0 mt-0.5" />
                                    <span>{headerAuthSuccess}</span>
                                  </div>
                                )}

                                <button
                                  type="submit"
                                  disabled={headerAuthLoading}
                                  className={`w-full py-2 text-[11px] font-bold text-white transition rounded-xl flex items-center justify-center hover:shadow bg-emerald-600 hover:bg-emerald-500 cursor-pointer disabled:opacity-50`}
                                >
                                  {headerAuthLoading ? "Syncing..." : (headerRegMode ? "Create Account" : "Login Cloud Sync")}
                                </button>
                              </form>

                              <div className="flex items-center gap-2 py-0.5">
                                <span className="h-px bg-slate-100 dark:bg-slate-800 flex-1" />
                                <span className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest leading-none">or Authenticate SSO</span>
                                <span className="h-px bg-slate-100 dark:bg-slate-800 flex-1" />
                              </div>

                              <button
                                type="button"
                                onClick={handleHeaderGoogleSignIn}
                                disabled={headerAuthLoading}
                                className={`w-full flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-bold rounded-xl border transition bg-white hover:bg-slate-50 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200/70 dark:border-slate-800 cursor-pointer disabled:opacity-55`}
                              >
                                <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24">
                                  <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.64 14.98 1 12 1 7.35 1 3.37 3.65 1.5 7.5l3.97 3.08C6.39 7.62 8.94 5.04 12 5.04z" />
                                  <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.34H12v4.58h6.46c-.28 1.47-1.11 2.72-2.36 3.56l3.66 2.84c2.14-1.97 3.37-4.87 3.37-8.64z" />
                                  <path fill="#FBBC05" d="M5.47 14.71a7.22 7.22 0 0 1-.38-2.29c0-.8.14-1.58.38-2.29L1.5 7.05A11.94 11.94 0 0 0 0 12c0 1.76.38 3.42 1.05 4.95l4.42-3.24z" />
                                  <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.92l-3.66-2.84c-1.01.68-2.3 1.08-3.96 1.08-3.06 0-5.61-2.58-6.53-5.54L1.44 16.02C3.3 19.85 7.29 22.5 12 23z" />
                                </svg>
                                <span>Connect with Google</span>
                              </button>
                            </div>
                          )}
                        </div>

                      </div>
                    </div>
                  )}
                </div>

              </div>
              
            </div>
          </div>

        </div>
      </header>

      {/* CORE CONTAINER */}
      <main className="max-w-4xl mx-auto px-6 py-8 space-y-8 pb-32">
        
        {/* HEATMAP CALENDAR (Always visible on Home tab to track consistency) */}
        {activeTab === "tracker" && (
          <>
            <motion.section
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <CalendarHeatmap 
                sessions={sessions} 
                onSelectDay={(date) => {
                  setSelectedCalendarDate(prev => prev === date ? null : date);
                  setActiveTab("history");
                }}
                selectedDate={selectedCalendarDate}
                siteTheme={siteTheme}
                countdowns={countdowns}
              />
            </motion.section>

            <motion.section
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
            >
              <LiveCountdowns
                countdowns={countdowns}
                onDeleteCountdown={handleDeleteCountdown}
                onAddCountdown={handleAddCountdown}
                siteTheme={siteTheme}
              />
            </motion.section>
          </>
        )}

        {/* COMPONENT ROUTER PANEL */}
        <div className="space-y-6">
          
          {/* ACTIVE TAB DISPLAY COMPONENT */}
          <div className="min-h-96">
            
            {/* TIMER ZONE TAB WITH DASHBOARD SIDEBAR FOR REMINDERS & MOTIVATORS */}
            <div className={activeTab === "tracker" ? "block" : "hidden"}>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                
                {/* Main timer column takes 2/3 space on large view */}
                <div className="lg:col-span-2 space-y-6">

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3 }}
                  >
                    <FocusTimer
                      subjects={subjects}
                      activeSubjectId={activeSubjectId}
                      onSelectSubject={setActiveSubjectId}
                      onSaveSession={handleSaveSession}
                      onTimerSync={setSyncedTimer}
                      quickNote={quickNote}
                      onUpdateQuickNote={setQuickNote}
                      siteTheme={siteTheme}
                      enableCameraDetection={enableCameraDetection}
                    />
                  </motion.div>
                </div>

                {/* Sidebar Column: Reminders, Motivation & Manual Session Logging */}
                <div className="space-y-6">
                  
                  {/* QUICK MANUAL FOCUS LOGGER */}
                  <div className={`p-5 space-y-4 ${
                    isMinecraft
                      ? 'border-4 border-black bg-slate-200 text-black font-mono'
                      : siteTheme === 'mac'
                        ? 'bg-white dark:bg-slate-900 border border-slate-200/40 dark:border-slate-850/40 rounded-3xl shadow-md mac-card'
                        : 'bg-white dark:bg-slate-900/45 border border-slate-100/80 dark:border-slate-800/50 rounded-3xl shadow-xs'
                  }`}>
                    {siteTheme === 'mac' && (
                      <div className="flex gap-1 pb-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
                      </div>
                    )}
                    <div>
                      <h4 className={`text-xs font-black uppercase tracking-wider ${
                        isMinecraft ? 'text-black' : 'text-slate-800 dark:text-slate-200'
                      }`}>
                        📝 Log Manual Past Session
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Log completed focus hours to update your streak!
                      </p>
                    </div>

                    {frontManualSuccess && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="p-2 text-[10px] text-emerald-800 bg-emerald-100/80 border border-emerald-200 rounded-lg dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/30"
                      >
                        {frontManualSuccess}
                      </motion.div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const parsedMins = parseInt(frontManualMinutes);
                        if (isNaN(parsedMins) || parsedMins <= 0) {
                          setFrontManualSuccess("Please specify positive minutes.");
                          return;
                        }
                        if (!frontManualDate) {
                          setFrontManualSuccess("Please provide a session date.");
                          return;
                        }

                        // Determine standard subject
                        const activeSub = frontManualSubject || (subjects.length > 0 ? subjects[0].id : undefined);

                        handleAddManualSession(
                          parsedMins,
                          frontManualDate,
                          activeSub,
                          frontManualTask.trim() || undefined,
                          frontManualNotes.trim() || undefined
                        );

                        // Reset input blocks
                        setFrontManualMinutes("");
                        setFrontManualTask("");
                        setFrontManualNotes("");
                        setFrontManualSuccess(`Logged ${parsedMins}m on ${formatToDMY(frontManualDate)}!`);
                        setTimeout(() => setFrontManualSuccess(null), 4000);
                      }}
                      className="space-y-2.5 text-xs"
                    >
                      {/* Minutes and Date row */}
                      <div className="flex gap-1.5">
                        <div className="w-1/2">
                          <label className="text-[9px] font-bold text-slate-400 block mb-1">MINUTES</label>
                          <input
                            type="number"
                            min="1"
                            max="600"
                            placeholder="Duration"
                            value={frontManualMinutes}
                            onChange={(e) => { setFrontManualMinutes(e.target.value); setFrontManualSuccess(null); }}
                            className={`w-full ${
                              isMinecraft
                                ? 'border-2 border-black bg-slate-100 text-black p-1 text-[11px]'
                                : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/80 text-slate-850 dark:text-slate-100 px-2 py-1.5 rounded-lg text-[11px] outline-none'
                            }`}
                            required
                          />
                        </div>
                        <div className="w-1/2">
                          <label className="text-[9px] font-bold text-slate-400 block mb-1 font-mono">DATE</label>
                          <input
                            type="date"
                            value={frontManualDate}
                            onChange={(e) => { setFrontManualDate(e.target.value); setFrontManualSuccess(null); }}
                            className={`w-full ${
                              isMinecraft
                                ? 'border-2 border-black bg-slate-100 text-black p-1 text-[11px]'
                                : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/80 text-slate-850 dark:text-slate-100 px-2 py-1.5 rounded-lg text-[11px] outline-none'
                            }`}
                            required
                          />
                        </div>
                      </div>

                      {/* Subject select dropdown */}
                      <div>
                        <label className="text-[9px] font-bold text-slate-400 block mb-1 font-mono uppercase">Subject</label>
                        <select
                          value={frontManualSubject}
                          onChange={(e) => setFrontManualSubject(e.target.value)}
                          className={`w-full ${
                            isMinecraft
                              ? 'border-2 border-black bg-slate-100 text-black p-1 text-[11px]'
                              : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/80 text-slate-850 dark:text-slate-100 px-2 py-1.5 rounded-lg text-[11px] outline-none'
                          }`}
                        >
                          {subjects.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>

                      {/* Optional Task field */}
                      <div>
                        <input
                          type="text"
                          placeholder="Goal/Task (e.g. Calculus Practice)"
                          value={frontManualTask}
                          onChange={(e) => setFrontManualTask(e.target.value.slice(0, 60))}
                          className={`w-full ${
                            isMinecraft
                              ? 'border-2 border-black bg-slate-100 text-black p-1 text-[11px]'
                              : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/80 text-slate-850 dark:text-slate-100 px-2 py-1.5 rounded-lg text-[11px] outline-none'
                          }`}
                        />
                      </div>

                      {/* Optional Notes field */}
                      <div>
                        <textarea
                          placeholder="Notes (optional)"
                          rows={1}
                          value={frontManualNotes}
                          onChange={(e) => setFrontManualNotes(e.target.value)}
                          className={`w-full leading-normal ${
                            isMinecraft
                              ? 'border-2 border-black bg-slate-100 text-black p-1 text-[11px]'
                              : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/80 text-slate-850 dark:text-slate-100 px-2 py-1.5 rounded-lg text-[11px] outline-none resize-none'
                          }`}
                        />
                      </div>

                      {/* Submit manual action */}
                      <button
                        type="submit"
                        className={`w-full py-2 font-bold select-none cursor-pointer transition-colors ${
                          isMinecraft
                            ? 'mc-btn border-2 border-black bg-slate-300 text-black'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-xs'
                        }`}
                      >
                        Post Session Record
                      </button>
                    </form>
                  </div>

                  {/* PAST SESSION SEARCH & SAVED NOTES ACCESS PANEL */}
                  <div className={`p-5 space-y-4 ${
                    siteTheme === 'minecraft'
                      ? 'border-4 border-black bg-slate-200 text-black font-mono'
                      : siteTheme === 'mac'
                        ? 'bg-white dark:bg-slate-900 border border-slate-200/40 dark:border-slate-850/40 rounded-3xl shadow-md mac-card'
                        : 'bg-white dark:bg-slate-900/45 border border-slate-100/80 dark:border-slate-800/50 rounded-3xl shadow-xs'
                  }`}>
                    {siteTheme === 'mac' && (
                      <div className="flex gap-1 pb-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className={`text-xs font-black uppercase tracking-wider ${
                          isMinecraft ? 'text-black' : 'text-slate-800 dark:text-slate-200'
                        }`}>
                          📓 Saved Notes & History
                        </h4>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Access historical session logs and study annotations
                        </p>
                      </div>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                        isMinecraft ? 'bg-neutral-300 text-black' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}>
                        {sessions.length} recorded
                      </span>
                    </div>

                    {/* Search & Filter Inputs within Sidecard */}
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="🔍 Search notes or tasks..."
                        value={sessionSearchQuery}
                        onChange={(e) => setSessionSearchQuery(e.target.value)}
                        className={`w-full text-xs px-2.5 py-1.5 ${
                          isMinecraft
                            ? 'border-2 border-black bg-slate-100 text-black font-mono'
                            : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/80 text-slate-850 dark:text-slate-100 rounded-lg outline-none'
                        }`}
                      />
                      {sessionSearchQuery && (
                        <button
                          onClick={() => setSessionSearchQuery("")}
                          className={`text-[10px] px-2 py-1.5 font-bold cursor-pointer transition ${
                            isMinecraft
                              ? 'mc-btn border-2 border-black bg-stone-300 text-black'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {/* List of Sessions */}
                    <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                      {sessions
                        .filter(s => {
                          if (!sessionSearchQuery) return true;
                          const q = sessionSearchQuery.toLowerCase();
                          const taskMatch = s.task?.toLowerCase().includes(q) || false;
                          const notesMatch = s.notes?.toLowerCase().includes(q) || false;
                          const dateMatch = s.date?.includes(q) || false;
                          const subjectObj = subjects.find(sub => sub.id === s.subjectId);
                          const subjectMatch = subjectObj?.name.toLowerCase().includes(q) || false;
                          return taskMatch || notesMatch || dateMatch || subjectMatch;
                        })
                        .slice(0, 8)
                        .map((s) => {
                          const subjectObj = subjects.find(sub => sub.id === s.subjectId);
                          const isExpanded = expandedSessionId === s.id;
                          
                          const durHours = Math.floor(s.duration / 3600);
                          const durMins = Math.round((s.duration % 3600) / 60);
                          const formattedDuration = durHours > 0 ? `${durHours}h ${durMins}m` : `${durMins}m`;

                          return (
                            <div
                              key={s.id}
                              className={`p-3 text-xs transition border cursor-pointer select-none ${
                                isMinecraft
                                  ? 'border-2 border-black bg-[#faf3dd] text-black font-mono'
                                  : isExpanded 
                                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-500/60 rounded-2xl'
                                    : 'bg-slate-50/50 dark:bg-slate-950/20 border-slate-100/80 dark:border-slate-850/50 hover:bg-slate-100/50 dark:hover:bg-slate-950/40 rounded-2xl'
                              }`}
                              onClick={() => setExpandedSessionId(isExpanded ? null : s.id)}
                            >
                              <div className="flex items-start justify-between">
                                <div className="space-y-0.5">
                                  {/* Subject Tag */}
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full inline-block shrink-0"
                                      style={{ backgroundColor: subjectObj?.color || "#10b981" }}
                                    />
                                    <span className={`text-[10px] font-bold uppercase tracking-tight ${
                                      isMinecraft ? 'text-black font-mono' : 'text-slate-500 dark:text-slate-400'
                                    }`}>
                                      {subjectObj?.name || "Independent"}
                                    </span>
                                  </div>

                                  {/* Task Name */}
                                  <h5 className={`font-semibold ${
                                    isMinecraft ? 'text-black' : 'text-slate-800 dark:text-slate-100'
                                  }`}>
                                    {s.task || "Study block Session"}
                                  </h5>

                                  {/* Date and duration */}
                                  <div className="text-[10px] text-slate-400 flex items-center gap-2">
                                    <span>{formatToDMY(s.date)}</span>
                                    <span>•</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formattedDuration}</span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                                  {/* Note indicators */}
                                  {s.notes && (
                                    <span 
                                      className="p-1 text-slate-400 hover:text-emerald-500 cursor-pointer transition-colors" 
                                      title="This session has active study notes!"
                                      onClick={() => setExpandedSessionId(isExpanded ? null : s.id)}
                                    >
                                      📝
                                    </span>
                                  )}
                                  
                                  {/* Delete past log option right next to record */}
                                  <button
                                    onClick={() => handleDeleteSession(s.id)}
                                    className={`p-1 hover:text-red-500 cursor-pointer transition-all ${
                                      isMinecraft ? 'bg-[#ff5f56] text-white px-1 font-bold' : 'text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md'
                                    }`}
                                    title="Delete session log"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>

                              {/* Expanded Notes visual drawer */}
                              {isExpanded && s.notes && (
                                <motion.div 
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: "auto" }}
                                  className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-[11px] leading-relaxed cursor-text select-text"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className={`p-2.5 whitespace-pre-wrap rounded-xl overflow-x-auto ${
                                    isMinecraft
                                      ? 'bg-stone-300 text-black border border-black font-mono text-[9px]'
                                      : 'bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 text-slate-650 dark:text-slate-300'
                                  }`}>
                                    {s.notes}
                                  </div>

                                  <div className="mt-1.5 flex justify-end">
                                    <button
                                      onClick={() => {
                                        navigator.clipboard.writeText(s.notes || "");
                                        alert("Study notes copied to clipboard!");
                                      }}
                                      className={`text-[9px] px-2 py-1 font-bold flex items-center gap-1 cursor-pointer transition-all ${
                                        isMinecraft
                                          ? 'mc-btn border-2 border-black bg-stone-300'
                                          : 'bg-emerald-50 dark:bg-emerald-950/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg'
                                      }`}
                                    >
                                      📋 Copy Notes
                                    </button>
                                  </div>
                                </motion.div>
                              )}
                            </div>
                          );
                        })}

                      {sessions.length === 0 && (
                        <div className="text-center py-6 text-slate-400 italic">
                          No logged past sessions yet. Complete focus blocks or post a manual session above to generate records!
                        </div>
                      )}

                      {sessions.length > 0 && sessions.filter(s => {
                        if (!sessionSearchQuery) return true;
                        const q = sessionSearchQuery.toLowerCase();
                        const taskMatch = s.task?.toLowerCase().includes(q) || false;
                        const notesMatch = s.notes?.toLowerCase().includes(q) || false;
                        const dateMatch = s.date?.includes(q) || false;
                        const subjectObj = subjects.find(sub => sub.id === s.subjectId);
                        const subjectMatch = subjectObj?.name.toLowerCase().includes(q) || false;
                        return taskMatch || notesMatch || dateMatch || subjectMatch;
                      }).length === 0 && (
                        <div className="text-center py-6 text-slate-400 italic">
                          No sessions match "{sessionSearchQuery}"
                        </div>
                      )}
                    </div>
                  </div>

                </div>

              </div>
            </div>

            {/* AI STUDY PARTNER TAB */}
            {enableAiCompanion && (
              <div className={activeTab === "ai" ? "block" : "hidden"}>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <AiCompanion
                    subjects={subjects}
                    siteTheme={siteTheme}
                    notebookSources={notebookSources}
                    onAddSource={handleAddNotebookSource}
                    onDeleteSource={handleDeleteNotebookSource}
                    quickNote={quickNote}
                    onUpdateQuickNote={setQuickNote}
                    sessions={sessions}
                    onSetTheme={setSiteTheme}
                    isDarkMode={isDarkMode}
                    onSetDarkMode={setIsDarkMode}
                    enableCameraDetection={enableCameraDetection}
                    onSetCameraDetection={setEnableCameraDetection}
                    syncedTimer={syncedTimer}
                    onSetActiveTab={setActiveTab}
                  />
                </motion.div>
              </div>
            )}

            {/* STATISTICS VIEW TAB */}
            {activeTab === "stats" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
              >
                <StatsDashboard
                  sessions={sessions}
                  subjects={subjects}
                />
              </motion.div>
            )}

            {/* GRAPH LOGS HISTORY TAB */}
            {activeTab === "history" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="space-y-4"
              >
                {/* Visual date filter header */}
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-slate-200">
                      📜 Focus Logs Ledger
                    </h3>
                    <p className="text-xs text-slate-400">
                      {selectedCalendarDate 
                        ? `Displaying sessions completed on ${formatToDMY(selectedCalendarDate)}`
                        : "Consolidated catalog of completed study durations"
                      }
                    </p>
                  </div>
                  {selectedCalendarDate && (
                    <button
                      onClick={() => setSelectedCalendarDate(null)}
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 p-1 bg-emerald-50 dark:bg-emerald-950/20 rounded-md cursor-pointer transition-colors"
                    >
                      Clear Date Filter [Show All]
                    </button>
                  )}
                </div>

                {/* Study block records loop */}
                <div className="space-y-3">
                  {filteredSessions.map((s) => {
                    const subjectObj = subjects.find(sub => sub.id === s.subjectId);
                    const durHours = Math.floor(s.duration / 3600);
                    const durMins = Math.round((s.duration % 3600) / 60);
                    const labelDuration = durHours > 0 
                      ? `${durHours}h ${durMins}m`
                      : `${durMins}m`;

                    return (
                      <div
                        key={s.id}
                        className="bg-white dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/50 rounded-2xl p-4 flex gap-4 items-start justify-between shadow-xs"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                              {labelDuration} Study Circle
                            </span>
                            
                            {/* Subject badge indicator */}
                            {subjectObj ? (
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                                style={{
                                  borderColor: `${subjectObj.color}40`,
                                  backgroundColor: `${subjectObj.color}15`,
                                  color: subjectObj.color
                                }}
                              >
                                {subjectObj.name}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-50 dark:bg-slate-950/45 border border-slate-100 dark:border-slate-850/60 text-slate-400">
                                Uncategorized
                              </span>
                            )}

                            <span className="text-[11px] text-slate-400">
                              • {formatToDMY(s.date)}
                            </span>
                          </div>

                          {/* Quick review content summary */}
                          {s.task && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold italic">
                              Goal focus: "{s.task}"
                            </p>
                          )}
                          {s.notes && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 rounded-lg p-2 leading-relaxed">
                              📝 Notes: {s.notes}
                            </p>
                          )}
                        </div>

                        {/* Actions block side */}
                        <button
                          onClick={() => handleDeleteSession(s.id)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-red-50 hover:text-red-600 text-slate-400 dark:hover:bg-red-950/20 transition cursor-pointer"
                          title="Purge session from log ledger"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    );
                  })}

                  {filteredSessions.length === 0 && (
                    <div className="bg-white dark:bg-slate-900/10 border border-dashed border-slate-200 dark:border-slate-850 rounded-2xl py-12 text-center text-slate-400">
                      <p className="text-xs mb-1">No completed study records logged.</p>
                      <button
                        onClick={() => setActiveTab("tracker")}
                        className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        Start study block now →
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* SETTINGS AND GENERAL PREFERENCES TAB */}
            {activeTab === "settings" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
              >
                <SettingsAndExport
                  subjects={subjects}
                  onAddSubject={handleAddSubject}
                  onDeleteSubject={handleDeleteSubject}
                  countdowns={countdowns}
                  onAddCountdown={handleAddCountdown}
                  onDeleteCountdown={handleDeleteCountdown}
                  goal={goal}
                  onUpdateGoal={setGoal}
                  onAddManualSession={handleAddManualSession}
                  onExportCSV={handleExportCSV}
                  onExportJSON={handleExportJSON}
                  onExportBackupCode={handleExportBackupCode}
                  onImportData={handleImportData}
                  onClearAllData={handleClearAllData}
                  siteTheme={siteTheme}
                  onChangeSiteTheme={setSiteTheme}
                  sessions={sessions}
                  user={user}
                  weeklyReports={weeklyReports}
                  monthlyReports={monthlyReports}
                  shareCalendar={shareCalendar}
                  onToggleShareCalendar={() => setShareCalendar(!shareCalendar)}
                  onToggleWeeklyReports={() => setWeeklyReports(!weeklyReports)}
                  onToggleMonthlyReports={() => setMonthlyReports(!monthlyReports)}
                  macWallpaper={macWallpaper}
                  onChangeMacWallpaper={setMacWallpaper}
                  onGoogleSignIn={handleGoogleSignIn}
                  onEmailSignIn={handleEmailSignIn}
                  onEmailSignUp={handleEmailSignUp}
                  onSignOut={handleSignOut}
                  enableAiCompanion={enableAiCompanion}
                  onToggleAiCompanion={() => setEnableAiCompanion(!enableAiCompanion)}
                  enableCameraDetection={enableCameraDetection}
                  onToggleCameraDetection={() => setEnableCameraDetection(!enableCameraDetection)}
                  onSendWeeklyGmailReport={() => sendEmailReport("weekly")}
                  onSendMonthlyGmailReport={() => sendEmailReport("monthly")}
                  googleAccessToken={googleAccessToken}
                  onOpenLegal={handleOpenLegal}
                />
              </motion.div>
            )}

          </div>
        </div>
      </main>

      {/* FOOTER STATS RAIL */}
      <footer className="fixed bottom-0 left-0 right-0 py-3 bg-white dark:bg-slate-950 border-t border-slate-200/50 dark:border-slate-850 px-6 backdrop-blur-md bg-opacity-95 dark:bg-opacity-95 z-20">
        <div className="max-w-4xl mx-auto flex items-center justify-between text-[11px] text-slate-400 font-mono tracking-wider">
          <div className="flex gap-4">
            <span className="flex items-center gap-1">TODAY: <strong className="text-slate-800 dark:text-slate-200 font-bold">{((sessions.filter(s => s.date === `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`).reduce((a, s) => a + s.duration, 0)) / 3600).toFixed(1)}h</strong></span>
            <span className="flex items-center gap-1">STREAK: 
              <motion.strong
                key={pulseTrigger}
                animate={pulseTrigger > 0 ? {
                  scale: [1, 1.3, 0.9, 1.1, 1],
                  color: ["#10b981", "#34d399", "#059669", "#10b981"]
                } : {}}
                transition={{ duration: 0.6, ease: "easeInOut" }}
                className="text-emerald-600 dark:text-emerald-400 font-semibold inline-block origin-center"
              >
                🔥 {calculateStreak(sessions)}d
              </motion.strong>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => handleOpenLegal("privacy")} className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline cursor-pointer transition outline-none">Privacy</button>
            <span className="opacity-50">•</span>
            <button onClick={() => handleOpenLegal("terms")} className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline cursor-pointer transition outline-none">Terms</button>
            <span className="opacity-50">•</span>
            <button onClick={() => handleOpenLegal("cookie")} className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline cursor-pointer transition outline-none">Cookies</button>
            <span className="opacity-50 hidden sm:inline">|</span>
            <span className="hidden sm:inline">STUDY TRACKER v1.2</span>
          </div>
        </div>
      </footer>

      {/* FLOATING DRAGGABLE QUICK NOTE COMPONENT */}
      <QuickNote
        quickNote={quickNote}
        onUpdateQuickNote={setQuickNote}
        siteTheme={siteTheme}
      />

      {/* LEGAL AGREEMENTS MODAL CENTER */}
      <AnimatePresence>
        {legalCenterOpen && (
          <LegalCenter
            isOpen={legalCenterOpen}
            onClose={() => setLegalCenterOpen(false)}
            defaultTab={legalCenterTab}
            siteTheme={siteTheme}
          />
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}
