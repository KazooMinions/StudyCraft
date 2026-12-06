/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Subject, Countdown, StudyGoal, StudySession } from "../types";
import { 
  Plus, Trash2, Calendar, Target, 
  ArrowDownToLine, Trash, PlusCircle, AlertCircle, Clock,
  User, Mail, Lock, LogOut, Cloud, Sparkles, CheckCircle2, Image,
  Code, Copy, Check, ExternalLink, Eye, Upload, Download, RefreshCw, FileJson
} from "lucide-react";
import { motion } from "motion/react";

interface SettingsAndExportProps {
  subjects: Subject[];
  onAddSubject: (name: string, color: string) => void;
  onDeleteSubject: (id: string) => void;

  countdowns: Countdown[];
  onAddCountdown: (name: string, emoji: string, date: string, color?: string) => void;
  onDeleteCountdown: (id: string) => void;

  goal: StudyGoal;
  onUpdateGoal: (goal: StudyGoal) => void;

  onAddManualSession: (durationMinutes: number, date: string, subjectId?: string, task?: string, notes?: string) => void;
  onExportCSV: () => void;
  onExportJSON?: () => void;
  onExportBackupCode?: () => string;
  onImportData?: (raw: string | object) => Promise<{ success: boolean; message: string; count?: number }>;
  onClearAllData: () => void;
  siteTheme: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
  onChangeSiteTheme: (theme: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end") => void;

  sessions: StudySession[];
  user: any;
  weeklyReports: boolean;
  monthlyReports: boolean;
  shareCalendar?: boolean;
  onToggleShareCalendar?: () => void;
  onToggleWeeklyReports: () => void;
  onToggleMonthlyReports: () => void;
  macWallpaper: string;
  onChangeMacWallpaper: (wallpaper: string) => void;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, pass: string) => Promise<void>;
  onEmailSignUp: (email: string, pass: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  enableAiCompanion: boolean;
  onToggleAiCompanion: () => void;
  enableCameraDetection: boolean;
  onToggleCameraDetection: () => void;
  onSendWeeklyGmailReport: () => Promise<void>;
  onSendMonthlyGmailReport: () => Promise<void>;
  googleAccessToken: string | null;
  onOpenLegal: (tab: "privacy" | "terms" | "cookie") => void;
}

const DEFAULT_COLOR_SWATCHES = [
  "#ef4444", // red-500
  "#f97316", // orange-500
  "#f59e0b", // amber-500
  "#10b981", // emerald-500
  "#06b6d4", // cyan-500
  "#3b82f6", // blue-500
  "#6366f1", // indigo-500
  "#8b5cf6", // violet-500
  "#ec4899"  // pink-500
];

const RELEVANT_EMOJIS = ["📅", "📝", "🎓", "🧪", "📖", "💡", "🏃", "🎯", "⚡", "🔬", "📐"];

export const SettingsAndExport: React.FC<SettingsAndExportProps> = ({
  subjects,
  onAddSubject,
  onDeleteSubject,
  countdowns,
  onAddCountdown,
  onDeleteCountdown,
  goal,
  onUpdateGoal,
  onAddManualSession,
  onExportCSV,
  onExportJSON,
  onExportBackupCode,
  onImportData,
  onClearAllData,
  siteTheme,
  onChangeSiteTheme,
  sessions,
  user,
  weeklyReports,
  monthlyReports,
  shareCalendar = false,
  onToggleShareCalendar = () => {},
  onToggleWeeklyReports,
  onToggleMonthlyReports,
  macWallpaper,
  onChangeMacWallpaper,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onSignOut,
  enableAiCompanion,
  onToggleAiCompanion,
  enableCameraDetection,
  onToggleCameraDetection,
  onSendWeeklyGmailReport,
  onSendMonthlyGmailReport,
  googleAccessToken,
  onOpenLegal
}) => {
  const isMinecraft = siteTheme === 'minecraft' || siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end';

  // Theme styling helpers
  const cardClass = isMinecraft
    ? 'mc-card p-5 space-y-4'
    : siteTheme === 'mac'
      ? 'bg-white dark:bg-slate-900 border border-slate-200/40 dark:border-slate-850/40 p-5 rounded-3xl shadow-md mac-card space-y-4'
      : 'bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-5 rounded-3xl shadow-sm space-y-4';

  const btnClass = isMinecraft
    ? 'mc-btn w-full text-xs py-2 px-4'
    : 'w-full bg-[#10b981] hover:bg-emerald-500 text-white font-bold text-xs py-2.5 rounded-xl transition cursor-pointer';

  const inputClass = isMinecraft
    ? 'w-full bg-slate-50 dark:bg-slate-950 border-4 border-[#3c3c3c] text-xs text-slate-800 dark:text-slate-100 p-2 outline-none'
    : 'w-full bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/70 text-slate-800 dark:text-slate-100 px-3.5 py-2 text-xs rounded-xl outline-none focus:border-emerald-500';

  // Goals state
  const [dailyGoalHours, setDailyGoalHours] = useState<number>(goal.dailyHours);
  const [weeklyGoalHours, setWeeklyGoalHours] = useState<number>(goal.weeklyHours);

  // Authentication states
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authSuccessMsg, setAuthSuccessMsg] = useState<string | null>(null);

  // Migration & Data Transfer states
  const [backupCodeInput, setBackupCodeInput] = useState("");
  const [migrationStatus, setMigrationStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const handleCopyBackup = () => {
    if (onExportBackupCode) {
      const code = onExportBackupCode();
      navigator.clipboard.writeText(code);
      setCopiedBackup(true);
      setTimeout(() => setCopiedBackup(false), 3500);
      setMigrationStatus({
        type: "success",
        message: "✅ Transfer code copied to clipboard! Open your new link, paste it in the box below, and click 'Restore All Data'."
      });
    }
  };

  const handleApplyImport = async () => {
    if (!backupCodeInput.trim()) {
      setMigrationStatus({ type: "error", message: "Please paste your transfer code or backup JSON into the box first." });
      return;
    }
    setIsImporting(true);
    setMigrationStatus(null);
    try {
      if (onImportData) {
        const res = await onImportData(backupCodeInput.trim());
        if (res.success) {
          setMigrationStatus({ type: "success", message: res.message });
          setBackupCodeInput("");
        } else {
          setMigrationStatus({ type: "error", message: res.message });
        }
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        if (onImportData) {
          const res = await onImportData(content);
          if (res.success) {
            setMigrationStatus({ type: "success", message: res.message });
          } else {
            setMigrationStatus({ type: "error", message: res.message });
          }
        }
      } catch (err: any) {
        setMigrationStatus({ type: "error", message: "Failed reading backup file." });
      }
    };
    reader.readAsText(file);
  };

  // Email report simulation modal states
  const [showReportPreview, setShowReportPreview] = useState(false);

  // API Integration Copy States
  const [copiedUid, setCopiedUid] = useState(false);
  const [copiedApi, setCopiedApi] = useState(false);
  const [copiedIframe, setCopiedIframe] = useState(false);
  const [copiedHook, setCopiedHook] = useState(false);

  // Subject state
  const [newSubjName, setNewSubjName] = useState("");
  const [selectedSwatchColor, setSelectedSwatchColor] = useState(DEFAULT_COLOR_SWATCHES[0]);

  // Countdown state
  const [countdownName, setCountdownName] = useState("");
  const [countdownEmoji, setCountdownEmoji] = useState(RELEVANT_EMOJIS[0]);
  const [countdownDate, setCountdownDate] = useState("");

  // Manual logging state
  const [manualMinutes, setManualMinutes] = useState<number>(30);
  const [manualDate, setManualDate] = useState<string>(() => {
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  });
  const [manualSubjectId, setManualSubjectId] = useState<string>("");
  const [manualTask, setManualTask] = useState("");
  const [manualNotes, setManualNotes] = useState("");

  // Goal submission handler
  const handleUpdateGoals = (e: React.FormEvent) => {
    e.preventDefault();
    if (dailyGoalHours > 0 && weeklyGoalHours > 0) {
      onUpdateGoal({
        dailyHours: Number(dailyGoalHours),
        weeklyHours: Number(weeklyGoalHours)
      });
      alert("Goals updated successfully!");
    }
  };

  // Subject submission handler
  const handleAddSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubjName.trim();
    if (trimmed) {
      onAddSubject(trimmed, selectedSwatchColor);
      setNewSubjName("");
    }
  };

  // Deadline submission handler
  const handleAddCountdownSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = countdownName.trim();
    if (trimmed && countdownDate) {
      onAddCountdown(trimmed, countdownEmoji, countdownDate);
      setCountdownName("");
    }
  };

  // Manual Session submission handler
  const handleManualSessionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualMinutes > 0 && manualDate) {
      onAddManualSession(
        Number(manualMinutes),
        manualDate,
        manualSubjectId || undefined,
        manualTask.trim() || undefined,
        manualNotes.trim() || undefined
      );
      setManualTask("");
      setManualNotes("");
      alert("Manual study block successfully logged and synced!");
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMsg(null);
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError("Email and password fields are required.");
      return;
    }
    if (authPassword.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }

    setAuthLoading(true);
    try {
      if (isRegisterMode) {
        await onEmailSignUp(authEmail.trim(), authPassword);
        setAuthSuccessMsg("Account successfully registered! A verification email has been sent. Check your inbox.");
        setAuthEmail("");
        setAuthPassword("");
      } else {
        await onEmailSignIn(authEmail.trim(), authPassword);
        setAuthSuccessMsg("Successfully logged in!");
        setAuthEmail("");
        setAuthPassword("");
      }
    } catch (err: any) {
      setAuthError(err.message || "An error occurred during authentication.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleClick = async () => {
    setAuthError(null);
    setAuthSuccessMsg(null);
    setAuthLoading(true);
    try {
      await onGoogleSignIn();
      setAuthSuccessMsg("Successfully logged in with Google!");
    } catch (err: any) {
      if (err?.code === "auth/unauthorized-domain" || err?.message?.includes("unauthorized-domain")) {
        setAuthError("unauthorized-domain");
      } else {
        setAuthError(err.message || "Google Sign-In failed.");
      }
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* CLOUD SECURE ACCOUNT PORTAL */}
      <div className={`p-6 transition-all ${
        isMinecraft 
          ? 'mc-card' 
          : siteTheme === 'mac'
            ? 'bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/40 shadow-md mac-card'
            : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/50 shadow-xs rounded-3xl'
      }`}>
        {siteTheme === 'mac' && (
          <div className="flex gap-1.5 pb-4">
            <span className="w-3 h-3 rounded-full bg-[#ff5f56]" />
            <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
            <span className="w-3 h-3 rounded-full bg-[#27c93f]" />
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Cloud className="text-emerald-500 animate-pulse" size={18} />
              <h3 className={`text-base font-bold tracking-tight ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-800 dark:text-slate-100'}`}>
                ☁️ Firebase Cloud Sync & Reports
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Sync your study periods across devices and receive customized weekly/monthly study analytics reports
            </p>
          </div>
          {user && (
            <button
              onClick={() => {
                if (confirm("Disconnect and sign out of your study account?")) {
                  onSignOut();
                }
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 border border-red-250 bg-red-50 text-red-650 hover:bg-red-100 transition duration-150 cursor-pointer ${
                isMinecraft ? 'mc-btn text-white bg-[#dc2626]' : ''
              }`}
            >
              <LogOut size={13} /> Log Out
            </button>
          )}
        </div>

        {user ? (
          /* Logged In Panel */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 rounded-2xl bg-emerald-50/30 dark:bg-emerald-950/10 border border-emerald-100/50 dark:border-emerald-800/30 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-600 dark:bg-emerald-500/80 text-white flex items-center justify-center font-bold text-sm shrink-0">
                  {user.email?.slice(0, 2).toUpperCase() || "ST"}
                </div>
                <div className="min-w-0">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Signed In Account</h4>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight truncate">{user.email}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    🔓 Cloud Synchronization is active. All focused minutes, goals, and subjects are securely backed up in Firestore.
                  </p>
                  {user.emailVerified ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-2">
                      <CheckCircle2 size={10} /> Verified Academic Account
                    </span>
                  ) : (
                    <div className="mt-2 text-[10px] text-amber-600 dark:text-amber-400 font-semibold bg-amber-50/30 dark:bg-amber-950/10 p-2 rounded-lg border border-amber-100/20">
                      📧 Verification email dispatched. Check your inbox to unlock premium reporting.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Subscriptions */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Study Report Delivery Preferences</h4>
                <p className="text-[10px] text-slate-400">Configure whether you want to receive periodic summary audits via email</p>
              </div>

              <div className="space-y-2.5">
                <label className="flex items-center gap-2.5 cursor-pointer selection:bg-transparent">
                  <input
                    type="checkbox"
                    checked={weeklyReports}
                    onChange={onToggleWeeklyReports}
                    className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 border-slate-300"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Weekly Summary Reports</span>
                    <p className="text-[10px] text-slate-400 leading-tight">Receive a detailed focus, category, and goal completion analysis every Sunday night</p>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer selection:bg-transparent">
                  <input
                    type="checkbox"
                    checked={monthlyReports}
                    onChange={onToggleMonthlyReports}
                    className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 border-slate-300"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Monthly Performance Audits</span>
                    <p className="text-[10px] text-slate-400 leading-tight">Receive a comprehensive review of your month, streak accomplishments, and recommended techniques</p>
                  </div>
                </label>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setShowReportPreview(true)}
                  className="w-full text-left py-2 px-3 border border-dashed border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition duration-150"
                >
                  <Sparkles size={13} /> Open Study Report Mailer Preview
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) {
                        alert("Please log in first with Google to send reports via Gmail.");
                        return;
                      }
                      await onSendWeeklyGmailReport();
                    }}
                    className="py-2.5 px-3 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer transition duration-150"
                  >
                    <Mail size={12} /> Email Weekly Summary
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) {
                        alert("Please log in first with Google to send reports via Gmail.");
                        return;
                      }
                      await onSendMonthlyGmailReport();
                    }}
                    className="py-2.5 px-3 bg-indigo-500 hover:bg-indigo-600 text-white text-[10px] font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer transition duration-150"
                  >
                    <Mail size={12} /> Email Monthly Performance
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Guest/Login Form Panel */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="space-y-3.5 text-xs text-slate-500 leading-relaxed">
              <div className="p-3 bg-indigo-50/20 dark:bg-indigo-950/10 border border-indigo-100/50 dark:border-indigo-900/10 rounded-2xl flex gap-2.5">
                <AlertCircle className="text-indigo-500 shrink-0" size={16} />
                <p className="text-[11px] text-indigo-700 dark:text-indigo-300 leading-normal">
                  <strong>Currently in Offline Guest Mode.</strong> All logs are saved locally in this browser. Registering secures your records in the cloud, integrates devices, and enables summary emails.
                </p>
              </div>
              <ul className="space-y-1.5 list-disc pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                <li>Access your focus logs across mobile, tablet, and desktop</li>
                <li>Prevent loss of streak status during browser cache purges</li>
                <li>Weekly study reports detailing top subjects and focus summaries</li>
                <li>Toggle reporting anytime from settings tab</li>
              </ul>
            </div>

            <div>
              <form onSubmit={handleAuthSubmit} className="space-y-3">
                <div className="space-y-2">
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className={`${inputClass} pl-9`}
                      required
                    />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input
                      type="password"
                      placeholder="Password (minimum 6 chars)"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className={`${inputClass} pl-9`}
                      required
                    />
                  </div>
                </div>

                {authError === "unauthorized-domain" ? (
                  <div className="p-3 text-[11px] rounded-2xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-900/40 space-y-2">
                    <div className="flex items-start gap-1.5 font-bold">
                      <AlertCircle size={14} className="shrink-0 text-amber-500 mt-0.5" />
                      <span>Google Sign-In blocked (unauthorized domain)</span>
                    </div>
                    <p className="leading-relaxed text-[10.5px] text-slate-650 dark:text-slate-350">
                      Firebase requires every website domain to be explicitly whitelisted for Google popup authentication. To enable Google Sign-In on this domain:
                    </p>
                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900 p-2 rounded-xl border border-amber-200/60 dark:border-amber-900/60 font-mono text-[10px]">
                      <span className="flex-1 truncate select-all">{window.location.hostname}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(window.location.hostname);
                          setCopiedBackup(true);
                          setTimeout(() => setCopiedBackup(false), 2500);
                        }}
                        className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 rounded-lg font-sans text-[10px] font-bold shrink-0 cursor-pointer"
                      >
                        {copiedBackup ? "✓ Copied" : "Copy Domain"}
                      </button>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                      <p>
                        <strong>In Firebase Console:</strong> Authentication ➔ Settings ➔ Authorized domains ➔ Add domain ➔ paste.
                      </p>
                      <div className="p-2 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/50 rounded-xl text-emerald-800 dark:text-emerald-300 font-semibold">
                        💡 <strong>No setup needed:</strong> Type your email &amp; password above and click "{isRegisterMode ? "Sign Up & Verify" : "Sign In"}" — Email login works immediately on every domain!
                      </div>
                    </div>
                  </div>
                ) : authError ? (
                  <p className="text-[11px] text-red-500 font-semibold bg-red-50 dark:bg-red-950/25 px-2.5 py-1.5 rounded-lg border border-red-100/50 dark:border-red-900/20">
                    ⚠️ {authError}
                  </p>
                ) : null}

                {authSuccessMsg && (
                  <p className="text-[11px] text-emerald-600 font-semibold bg-emerald-50 dark:bg-emerald-950/25 px-2.5 py-1.5 rounded-lg border border-emerald-100/50 dark:border-emerald-900/20">
                    ✓ {authSuccessMsg}
                  </p>
                )}

                <div className="flex gap-2.5">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="flex-1 bg-[#10b981] hover:bg-emerald-500 text-white font-bold text-xs py-2.5 rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {authLoading ? "Synchronizing..." : isRegisterMode ? "Sign Up & Verify" : "Sign In"}
                  </button>
                  <button
                    type="button"
                    onClick={handleGoogleClick}
                    disabled={authLoading}
                    className="px-3 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 bg-white dark:bg-transparent rounded-xl transition text-xs font-bold text-slate-650 dark:text-slate-350 cursor-pointer shrink-0 flex items-center justify-center gap-1"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.62-.62-1.05-1.37-1.18-2.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    Google Login
                  </button>
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegisterMode(!isRegisterMode);
                      setAuthError(null);
                      setAuthSuccessMsg(null);
                    }}
                    className="text-[11px] font-semibold text-slate-500 hover:text-emerald-500 outline-none transition cursor-pointer"
                  >
                    {isRegisterMode 
                      ? "Already have an account? Sign In" 
                      : "Create Verification-backed Account"
                    }
                  </button>
                </div>

                <div className="text-center mt-3 pt-2.5 border-t border-slate-100/50 dark:border-slate-800/40">
                  <p className="text-[10px] text-slate-400 leading-normal">
                    By launching or registering, you agree to our{" "}
                    <button type="button" onClick={() => onOpenLegal("terms")} className="text-emerald-500 dark:text-emerald-400 hover:underline cursor-pointer font-bold outline-none">Terms of Service</button>
                    ,{" "}
                    <button type="button" onClick={() => onOpenLegal("privacy")} className="text-emerald-500 dark:text-emerald-400 hover:underline cursor-pointer font-bold outline-none">Privacy Policy</button>
                    , and{" "}
                    <button type="button" onClick={() => onOpenLegal("cookie")} className="text-emerald-500 dark:text-emerald-400 hover:underline cursor-pointer font-bold outline-none">Cookie Policy</button>
                    .
                  </p>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* AI COMPANION SETTINGS */}
      <div className={`p-6 transition-all ${
        isMinecraft 
          ? 'mc-card' 
          : siteTheme === 'mac'
            ? 'bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/40 shadow-md mac-card'
            : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/50 shadow-xs rounded-3xl'
      }`}>
        {siteTheme === 'mac' && (
          <div className="flex gap-1.5 pb-4">
            <span className="w-3 h-3 rounded-full bg-[#ff5f56]" />
            <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
            <span className="w-3 h-3 rounded-full bg-[#27c93f]" />
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Sparkles className="text-emerald-500 shrink-0" size={18} />
              <h3 className={`text-base font-bold tracking-tight ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-850 dark:text-slate-100'}`}>
                🧠 AI Study Companion Suite
              </h3>
            </div>
            <p className="text-xs text-slate-400 font-sans leading-relaxed">
              Activate the Interactive Tutor tab for subject-restricted Q&A, active-recall flashcard packages, and multiple-choice quizzes.
            </p>
          </div>

          <div className="flex items-center shrink-0">
            <label className="relative inline-flex items-center cursor-pointer select-none">
              <input
                type="checkbox"
                checked={enableAiCompanion}
                onChange={onToggleAiCompanion}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-350 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              <span className={`ml-3 text-xs font-bold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-700 dark:text-slate-300'}`}>
                {enableAiCompanion ? "🧠 Active" : "✕ Disabled"}
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* STUDY CAMERA PRESENCE DETECTION */}
      <div className={`p-6 transition-all ${
        isMinecraft 
          ? 'mc-card' 
          : siteTheme === 'mac'
            ? 'bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/40 shadow-md mac-card'
            : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/50 shadow-xs rounded-3xl'
      }`}>
        {siteTheme === 'mac' && (
          <div className="flex gap-1.5 pb-4">
            <span className="w-3 h-3 rounded-full bg-[#ff5f56]" />
            <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
            <span className="w-3 h-3 rounded-full bg-[#27c93f]" />
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-base">📷</span>
              <h3 className={`text-base font-bold tracking-tight ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-850 dark:text-slate-100'}`}>
                📷 Camera Study Presence Detection
              </h3>
            </div>
            <p className="text-xs text-slate-400 font-sans leading-relaxed">
              Uses high-efficiency client-side pixel analyses to detect if a student is sitting in front of the camera.
              The camera stream and calculations are 100% private and transient—absolutely zero video or metric data is saved, recorded, or sent to a cloud database.
            </p>
          </div>

          <div className="flex items-center shrink-0">
            <label className="relative inline-flex items-center cursor-pointer select-none">
              <input
                type="checkbox"
                checked={enableCameraDetection}
                onChange={onToggleCameraDetection}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-350 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              <span className={`ml-3 text-xs font-bold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-700 dark:text-slate-300'}`}>
                {enableCameraDetection ? "📷 On-Session" : "✕ Disabled"}
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* PERSONALIZATION AND STYLE ENGINE */}
      <div className={`p-6 transition-all ${
        isMinecraft 
          ? 'mc-card' 
          : siteTheme === 'mac'
            ? 'bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/40 shadow-md mac-card'
            : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/50 shadow-xs rounded-3xl'
      }`}>
        {/* Render macOS Window Traffic dots if macOS style is on */}
        {siteTheme === 'mac' && (
          <div className="flex gap-1.5 pb-4">
            <span className="w-3 h-3 rounded-full bg-[#ff5f56]" />
            <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
            <span className="w-3 h-3 rounded-full bg-[#27c93f]" />
          </div>
        )}

        <div className="space-y-1.5 mb-6">
          <h3 className={`text-base font-bold tracking-tight ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-800 dark:text-slate-100'}`}>
            🎨 Site Workspace Visual Theme
          </h3>
          <p className="text-xs text-slate-400">
            Personalize the UI layout, fonts, borders, and button aesthetics across the entire platform
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              id: "minimalist",
              name: "🌿 Minimalist",
              desc: "A clean layout with generous negative space, smooth line borders, Inter and Space Grotesk elegant typography.",
              badge: "Clean Style"
            },
            {
              id: "mac",
              name: "💻 Mac Style",
              desc: "Glossy glassmorphism shadows, large smooth custom container curves, Apple-style traffic light window controls, and elevated components.",
              badge: "OS Styling"
            },
            {
              id: "minecraft",
              name: "⚔️ Minecraft",
              desc: "Chunky double pixelated borders, retro game-art green headers, fully monospaced pixel styling, and interactive button tactile effects.",
              badge: "8-Bit Retro"
            },
            {
              id: "minecraft_nether",
              name: "🔥 Nether Theme",
              desc: "Fiery netherrack crimson red aesthetics, glowing ruby textures, molten magma buttons, and pixelated high-contrast retro styling.",
              badge: "Netherrack Red"
            },
            {
              id: "minecraft_end",
              name: "🔮 The End Theme",
              desc: "Deep dark portal purple obsidian aesthetics, glowing crying obsidian highlights, amethyst golden retro buttons, and high-contrast monospaced typography.",
              badge: "The End Void"
            }
          ].map((theme) => {
            const isSelected = siteTheme === theme.id;
            const isMcTheme = theme.id === 'minecraft' || theme.id === 'minecraft_nether' || theme.id === 'minecraft_end';
            return (
              <button
                key={theme.id}
                onClick={() => onChangeSiteTheme(theme.id as any)}
                type="button"
                className={`text-left p-4 flex flex-col justify-between transition-all cursor-pointer ${
                  isSelected
                    ? isMcTheme
                      ? 'mc-btn-active pointer-events-none'
                      : 'border-2 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl'
                    : isMcTheme
                      ? 'mc-btn'
                      : 'border border-slate-150 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/20 hover:bg-slate-100/50 dark:hover:bg-slate-900/30 rounded-2xl'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-bold ${
                      isMcTheme
                        ? 'text-black dark:text-white font-mono'
                        : isSelected
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-800 dark:text-slate-200'
                    }`}>
                      {theme.name}
                    </span>
                    <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 ${
                      isMcTheme
                        ? theme.id === 'minecraft_end'
                          ? 'bg-purple-900 text-purple-200 font-mono'
                          : theme.id === 'minecraft_nether'
                            ? 'bg-red-950 text-red-200 font-mono'
                            : 'bg-black text-white font-mono'
                        : isSelected
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 rounded-full'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 rounded-full'
                    }`}>
                      {theme.badge}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${
                    isMcTheme
                      ? 'text-stone-700 dark:text-stone-300 font-mono'
                      : isSelected
                        ? 'text-emerald-900/80 dark:text-slate-300'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}>
                    {theme.desc}
                  </p>
                </div>
                
                {isSelected && (
                  <div className={`mt-3 self-end flex items-center gap-1.5 text-xs font-bold ${
                    isMcTheme ? 'text-green-800 dark:text-purple-300 font-mono' : 'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    ⬤ Active Theme
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* macOS Desktop Wallpaper Selection */}
        {siteTheme === 'mac' && (
          <div className="mt-6 border-t border-slate-100 dark:border-slate-800/80 pt-5 space-y-4">
            <div className="flex items-center gap-2">
              <Image size={16} className="text-emerald-500 animate-pulse" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                 Choose macOS Desktop Background Wallpaper
              </h4>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { id: "sonoma", name: "Sonoma Sunset", desc: "Vibrant sunset blend", colors: "from-orange-500 to-pink-600" },
                { id: "sequoia", name: "Sequoia Green", desc: "Fresh valley woods", colors: "from-emerald-500 to-sky-600" },
                { id: "ventura", name: "Ventura Ocean", desc: "Blue Pacific neon", colors: "from-blue-600 to-indigo-600" },
                { id: "bigsur", name: "Big Sur Abstract", desc: "Warm abstract twilight", colors: "from-yellow-500 to-purple-800" },
                { id: "darkspace", name: "Orion Nebula", desc: "Spacious dark cosmos", colors: "from-slate-900 to-slate-850" }
              ].map((wp) => {
                const isActive = macWallpaper === wp.id;
                return (
                  <button
                    key={wp.id}
                    onClick={() => onChangeMacWallpaper(wp.id)}
                    type="button"
                    className={`text-left p-3 rounded-2xl flex flex-col justify-between border cursor-pointer transition-all ${
                      isActive 
                        ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 ring-2 ring-emerald-500/25' 
                        : 'border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-900/60'
                    }`}
                  >
                    <div>
                      <div className={`w-full h-8 rounded-lg bg-gradient-to-tr ${wp.colors} mb-1.5 shadow-xs border border-white/20`} />
                      <p className={`text-[10px] font-bold leading-tight ${isActive ? 'text-emerald-800 dark:text-emerald-250' : 'text-slate-800 dark:text-slate-200'}`}>{wp.name}</p>
                      <p className={`text-[8px] leading-tight mt-0.5 ${isActive ? 'text-emerald-650/80 dark:text-slate-400' : 'text-slate-400'}`}>{wp.desc}</p>
                    </div>
                    {isActive && (
                      <span className="text-[8px] font-bold text-emerald-600 dark:text-emerald-400 mt-1.5 flex items-center gap-1">
                        ⬤ Active
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2 Grid split */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* EDIT GOALS */}
        <div className={cardClass}>
          {siteTheme === 'mac' && (
            <div className="flex gap-1 pb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
            </div>
          )}
          <div>
            <h4 className={`text-sm font-semibold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-800 dark:text-slate-200'}`}>
              🎯 Study Targets & Goals
            </h4>
            <p className="text-xs text-slate-400">
              Daily and weekly consistency quotas
            </p>
          </div>

          <form onSubmit={handleUpdateGoals} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Daily Quota (Hours)
                </label>
                <input
                  type="number"
                  min="0.1"
                  max="24"
                  step="0.1"
                  value={dailyGoalHours}
                  onChange={(e) => setDailyGoalHours(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Weekly Target (Hours)
                </label>
                <input
                  type="number"
                  min="0.5"
                  max="168"
                  step="0.5"
                  value={weeklyGoalHours}
                  onChange={(e) => setWeeklyGoalHours(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              className={btnClass}
            >
              Update Targets
            </button>
          </form>
        </div>

        {/* CUSTOM SUBJECTS */}
        <div className={cardClass}>
          {siteTheme === 'mac' && (
            <div className="flex gap-1 pb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
            </div>
          )}
          <div>
            <h4 className={`text-sm font-semibold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-800 dark:text-slate-200'}`}>
              🏷 Study Subjects & Tags
            </h4>
            <p className="text-xs text-slate-400">
              Personalized color tags for distribution tracking
            </p>
          </div>

          {/* List existing */}
          <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto pb-1">
            {subjects.map((sub) => (
              <span
                key={sub.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold select-none border"
                style={{
                  borderColor: `${sub.color}40`,
                  backgroundColor: `${sub.color}15`,
                  color: sub.color
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: sub.color }} />
                {sub.name}
                <button
                  onClick={() => onDeleteSubject(sub.id)}
                  className="ml-1 text-[11px] hover:text-red-500 transition cursor-pointer font-bold"
                  title="Delete subject tag"
                >
                  ✕
                </button>
              </span>
            ))}
            {subjects.length === 0 && (
              <span className="text-xs text-slate-400 italic">No custom tags configured yet.</span>
            )}
          </div>

          {/* Form to submit subject */}
          <form onSubmit={handleAddSubjectSubmit} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Subject Name (e.g. Physics, History)"
                value={newSubjName}
                onChange={(e) => setNewSubjName(e.target.value.slice(0, 24))}
                className={`flex-1 ${isMinecraft ? 'bg-slate-50 dark:bg-slate-950 border-4 border-[#3c3c3c] text-xs text-slate-800 dark:text-slate-100 p-2 outline-none' : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/70 text-slate-800 dark:text-slate-100 px-3.5 py-2 text-xs rounded-xl outline-none focus:border-emerald-500'}`}
              />
              <button
                type="submit"
                className={isMinecraft ? 'mc-btn px-3 py-2 text-xs font-bold' : 'bg-slate-850 dark:bg-slate-100 hover:opacity-90 text-white dark:text-slate-850 px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer'}
              >
                <Plus size={14} /> Add
              </button>
            </div>

            {/* Colors picker */}
            <div className="flex gap-1.5 justify-between flex-wrap">
              {DEFAULT_COLOR_SWATCHES.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedSwatchColor(color)}
                  className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                    selectedSwatchColor === color ? "scale-1.25 ring-2 ring-slate-800 dark:ring-white ring-offset-1 dark:ring-offset-slate-900" : ""
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* COUNTDOWNS & DEADLINES */}
        <div className={cardClass}>
          {siteTheme === 'mac' && (
            <div className="flex gap-1 pb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
            </div>
          )}
          <div>
            <h4 className={`text-sm font-semibold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-800 dark:text-slate-200'}`}>
              📅 Exam Countdowns & Deadlines
            </h4>
            <p className="text-xs text-slate-400">
              Timers for school tasks, evaluations, and goals
            </p>
          </div>

          {/* Exist countdown list */}
          <div className="space-y-2 max-h-[160px] overflow-y-auto pb-1 pr-1">
            {countdowns.map((cd) => {
              const diffMs = new Date(cd.date).getTime() - Date.now();
              const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
              const isOver = daysLeft <= 0;

              return (
                <div key={cd.id} className={`flex items-center justify-between p-2.5 text-xs ${isMinecraft ? 'border-2 border-black bg-slate-200 text-stone-900 dark:text-white' : 'bg-slate-50 dark:bg-slate-950/40 border border-slate-150/40 dark:border-slate-800/50 rounded-xl'}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base flex-shrink-0">{cd.emoji}</span>
                    <div className="truncate">
                      <span className={`font-semibold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-800 dark:text-slate-200'}`}>{cd.name}</span>
                      <p className="text-[10px] text-slate-400 mt-0.5">{cd.date.replace("T", " ")}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    <span className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                      isOver 
                        ? "bg-slate-100 dark:bg-slate-800 text-slate-400" 
                        : daysLeft <= 3 
                          ? "bg-red-50 dark:bg-red-950/20 text-red-500" 
                          : "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-500"
                    }`}>
                      {isOver ? "PASSED" : `${daysLeft}d left`}
                    </span>
                    <button
                      onClick={() => onDeleteCountdown(cd.id)}
                      className="text-slate-400 hover:text-red-500 transition cursor-pointer"
                      title="Remove deadline"
                    >
                      <Trash size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
            {countdowns.length === 0 && (
              <span className="text-xs text-slate-400 italic block py-2">No countdowns tracked yet.</span>
            )}
          </div>

          {/* Form to submit countdown */}
          <form onSubmit={handleAddCountdownSubmit} className="space-y-3">
            <div className="flex gap-2">
              {/* Emoji chooser select */}
              <select
                value={countdownEmoji}
                onChange={(e) => setCountdownEmoji(e.target.value)}
                className={`outline-none ${isMinecraft ? 'border-4 border-black bg-slate-200 rounded-none text-black p-1 text-xs' : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/70 text-slate-800 dark:text-slate-100 px-2 py-2 rounded-xl text-xs'}`}
              >
                {RELEVANT_EMOJIS.map(e => <option key={e} value={e}>{e}</option>)}
              </select>

              <input
                type="text"
                placeholder="Deadline (e.g. Biology Exam)"
                value={countdownName}
                onChange={(e) => setCountdownName(e.target.value.slice(0, 40))}
                className={inputClass}
              />
            </div>

            <div className="flex gap-2">
              <input
                type="datetime-local"
                value={countdownDate}
                onChange={(e) => setCountdownDate(e.target.value)}
                className={inputClass}
              />
              <button
                type="submit"
                className={isMinecraft ? 'mc-btn px-4 text-xs font-bold' : 'bg-slate-850 dark:bg-slate-100 text-white dark:text-slate-850 hover:opacity-90 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0'}
              >
                Add deadline
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* LINK MIGRATION & 1-CLICK DATA TRANSFER PANEL */}
      <div className={`${cardClass} border-2 border-indigo-500/30 dark:border-indigo-500/40 bg-gradient-to-br from-indigo-50/50 via-white to-sky-50/50 dark:from-indigo-950/20 dark:via-slate-900 dark:to-slate-900`}>
        {siteTheme === 'mac' && (
          <div className="flex gap-1 pb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <RefreshCw className="text-indigo-600 dark:text-indigo-400" size={18} />
              <h4 className={`text-sm font-bold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-850 dark:text-slate-100'}`}>
                🔗 Transfer Data Between Links (Old Link ↔ New .ai Link)
              </h4>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl">
              Web browsers store local data separately for every URL address. If your previous study logs or exam countdowns were on your old link, you can copy them over to this link in 2 clicks!
            </p>
          </div>
          <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold self-start md:self-auto shrink-0">
            {sessions.length} sessions logged
          </span>
        </div>

        {/* Step-by-Step Instructions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white/70 dark:bg-slate-950/50 p-3.5 rounded-2xl border border-indigo-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <span className="font-bold text-indigo-600 dark:text-indigo-400 text-[11px] uppercase tracking-wider block">
              Step 1: On your OLD link
            </span>
            <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
              Open your old link, go to Settings &gt; Transfer Data, and click <strong>"Copy 1-Click Transfer Code"</strong> (or download the JSON backup).
            </p>
            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={handleCopyBackup}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] rounded-xl flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              >
                {copiedBackup ? <Check size={12} /> : <Copy size={12} />}
                {copiedBackup ? "Copied to Clipboard!" : "Copy 1-Click Transfer Code"}
              </button>
              {onExportJSON && (
                <button
                  type="button"
                  onClick={onExportJSON}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-[11px] rounded-xl flex items-center gap-1.5 transition hover:bg-slate-50 cursor-pointer"
                >
                  <Download size={12} /> Save File
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5 border-t md:border-t-0 md:border-l border-indigo-100 dark:border-slate-800 pt-3 md:pt-0 md:pl-3">
            <span className="font-bold text-emerald-600 dark:text-emerald-400 text-[11px] uppercase tracking-wider block">
              Step 2: On this NEW link
            </span>
            <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
              Paste the code into the box below and click <strong>"Restore All Data"</strong>. All your sessions, countdowns, and subjects will appear instantly!
            </p>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-[11px] rounded-xl hover:bg-slate-50 cursor-pointer mt-1">
              <Upload size={12} /> Or Upload Backup File (.json)
              <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Quick Paste & Restore Box */}
        <div className="space-y-2 pt-1">
          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={backupCodeInput}
              onChange={(e) => setBackupCodeInput(e.target.value)}
              placeholder="Paste your Transfer Code or JSON backup here..."
              className="flex-1 bg-white dark:bg-slate-950 border border-indigo-200 dark:border-indigo-900/60 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 resize-none"
            />
            <button
              type="button"
              disabled={isImporting || !backupCodeInput.trim()}
              onClick={handleApplyImport}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer self-stretch sm:self-auto shrink-0 shadow-sm"
            >
              <RefreshCw size={14} className={isImporting ? "animate-spin" : ""} />
              {isImporting ? "Restoring..." : "Restore All Data"}
            </button>
          </div>

          {migrationStatus && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                migrationStatus.type === "success"
                  ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50"
                  : "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/50"
              }`}
            >
              {migrationStatus.type === "success" ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
              {migrationStatus.message}
            </motion.div>
          )}
        </div>
      </div>

      {/* CLOUD SECURITY & CSV BACKUP EXPORT PANEL */}
      <div className={cardClass}>
        {siteTheme === 'mac' && (
          <div className="flex gap-1 pb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
          </div>
        )}
        <div>
          <h4 className={`text-sm font-semibold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-850 dark:text-slate-200'}`}>
            💾 Safety Backups & Data Portability
          </h4>
          <p className="text-xs text-slate-400">
            Export database spreadsheets or purge records locally
          </p>
        </div>

        <div className="flex gap-3 flex-wrap">
          <button
            onClick={onExportCSV}
            className={`flex-1 min-w-[140px] px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              isMinecraft
                ? 'mc-btn text-black dark:text-white'
                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-50 text-slate-700 dark:text-slate-350 rounded-xl shadow-xs'
            }`}
          >
            <ArrowDownToLine size={14} /> Download CSV Ledger
          </button>
          
          <button
            onClick={() => {
              if (confirm("Are you sure you want to completely erase all local logs and restore the database state? This cannot be undone.")) {
                onClearAllData();
              }
            }}
            className={`flex-1 min-w-[140px] px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              isMinecraft
                ? 'mc-btn text-white bg-[#ef4444] hover:bg-[#dc2626]'
                : 'bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:opacity-90 rounded-xl'
            }`}
          >
            <Trash2 size={14} /> Erase All Logs
          </button>
        </div>
      </div>

      {/* DEVELOPER API & EMBED INTEGRATION PANEL */}
      <div className={cardClass}>
        {siteTheme === 'mac' && (
          <div className="flex gap-1 pb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
          </div>
        )}
        <div>
          <h4 className={`text-sm font-semibold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-850 dark:text-slate-200'}`}>
            🔌 Developer API & Iframe Embed Integration
          </h4>
          <p className="text-xs text-slate-400">
            Expose study stats, dynamic heatmap charts, and focus logs to external sites or custom dashboards
          </p>
        </div>

        {!user ? (
          <div className="p-4 bg-amber-50/20 dark:bg-amber-950/10 border border-amber-100/50 dark:border-amber-900/20 rounded-2xl text-xs text-amber-700 dark:text-amber-300 space-y-1.5 leading-normal">
            <p className="font-semibold flex items-center gap-1">
              <AlertCircle size={14} className="text-amber-500 animate-pulse" />
              Real-time API integrations require a registered account
            </p>
            <p className="text-[11px] opacity-90">
              Please register or sign in with an email account or Google to activate your unique secure database path and unlock personalized JSON REST APIs and live visual heatmap widgets.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Calendar Sharing Privacy Toggle */}
            <div className={`p-4 rounded-2xl border transition-all ${
              shareCalendar
                ? 'bg-emerald-500/5 border-emerald-500/20 dark:border-emerald-500/30'
                : 'bg-rose-500/5 border-rose-500/10 dark:border-rose-500/20'
            }`}>
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    {shareCalendar ? "🔓 Public Calendar Sharing Enabled" : "🔒 Public Calendar Sharing Disabled"}
                  </h5>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Toggle this option to make your study sessions publicly viewable. When disabled, your database records are protected by strict zero-trust access, meaning public embedded calendars and REST API queries will receive a <code className="text-rose-500 dark:text-rose-400 font-mono text-[10px]">Permission Denied</code> block to safeguard your privacy.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleShareCalendar}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    shareCalendar ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                      shareCalendar ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* User ID block */}
            <div className="space-y-1 text-xs">
              <span className="font-bold text-[10px] uppercase tracking-wider text-slate-400">Your Secure Integration User ID:</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={user.uid}
                  className="flex-1 bg-slate-50 dark:bg-slate-950/60 border border-slate-150 dark:border-slate-800 text-slate-800 dark:text-slate-100 px-3 py-1.5 rounded-xl font-mono text-[10px] select-all outline-none"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(user.uid);
                    setCopiedUid(true);
                    setTimeout(() => setCopiedUid(false), 2000);
                  }}
                  className="px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-350 rounded-xl flex items-center gap-1.5 text-[10px] transition font-bold"
                >
                  {copiedUid ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  {copiedUid ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>

            {/* REST API endpoint block */}
            <div className="space-y-1 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold text-[10px] uppercase tracking-wider text-slate-400">1. JSON REST API (GET)</span>
                <a
                  href={`${window.location.origin}/api/external/calendar?userId=${user.uid}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] font-semibold text-emerald-500 hover:underline flex items-center gap-0.5"
                >
                  Test Endpoint <ExternalLink size={10} />
                </a>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/api/external/calendar?userId=${user.uid}`}
                  className="flex-1 bg-slate-50 dark:bg-slate-950/60 border border-slate-150 dark:border-slate-800 text-slate-800 dark:text-slate-100 px-3 py-1.5 rounded-xl font-mono text-[10px] select-all outline-none"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/api/external/calendar?userId=${user.uid}`);
                    setCopiedApi(true);
                    setTimeout(() => setCopiedApi(false), 2000);
                  }}
                  className="px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-350 rounded-xl flex items-center gap-1.5 text-[10px] transition font-bold"
                >
                  {copiedApi ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  {copiedApi ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>

            {/* Visual Frame Code block */}
            <div className="space-y-1 text-xs">
              <span className="font-bold text-[10px] uppercase tracking-wider text-slate-400">2. Responsive Iframe Widget Embed (HTML)</span>
              <div className="flex gap-2">
                <textarea
                  readOnly
                  rows={2}
                  value={`<iframe src="${window.location.origin}/?embed=calendar&userId=${user.uid}&mode=dark" style="width:100%; min-height:480px; border:none; border-radius:16px;" allow="payment; camera;"></iframe>`}
                  className="flex-1 bg-slate-50 dark:bg-slate-950/60 border border-slate-150 dark:border-slate-800 text-slate-800 dark:text-slate-100 px-3 py-1.5 rounded-xl font-mono text-[10px] select-all outline-none leading-relaxed resize-none"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`<iframe src="${window.location.origin}/?embed=calendar&userId=${user.uid}&mode=dark" style="width:100%; min-height:480px; border:none; border-radius:16px;" allow="payment; camera;"></iframe>`);
                    setCopiedIframe(true);
                    setTimeout(() => setCopiedIframe(false), 2000);
                  }}
                  className="px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-350 rounded-xl flex items-center justify-center gap-1.5 text-[10px] transition font-bold shrink-0 self-center h-10"
                >
                  {copiedIframe ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  {copiedIframe ? "Copied!" : "Copy Code"}
                </button>
              </div>
            </div>

            {/* React custom hook snippet */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold text-[10px] uppercase tracking-wider text-slate-400">3. Standalone React Hook Integration</span>
                <span className="text-[10px] font-mono text-slate-400">useStudySessions.ts</span>
              </div>
              <div className="relative">
                <pre className="bg-slate-900/90 text-slate-300 p-3 rounded-2xl font-mono text-[9px] leading-relaxed overflow-x-auto border border-slate-800 max-h-[180px] select-all">
{`import { useState, useEffect } from "react";

export function useStudySessions(userId) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    fetch(\`${window.location.origin}/api/external/calendar?userId=\${userId}\`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setSessions(data.sessions);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  return { sessions, loading };
}`}
                </pre>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`import { useState, useEffect } from "react";

export function useStudySessions(userId) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    fetch(\`${window.location.origin}/api/external/calendar?userId=\${userId}\`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setSessions(data.sessions);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  return { sessions, loading };
}`);
                    setCopiedHook(true);
                    setTimeout(() => setCopiedHook(false), 2000);
                  }}
                  className="absolute right-2 top-2 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 text-white rounded-lg flex items-center gap-1 text-[9px] transition font-bold"
                >
                  {copiedHook ? <Check size={10} className="text-emerald-500" /> : <Copy size={10} />}
                  {copiedHook ? "Copied!" : "Copy Hook"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* simulated report modal */}
      {showReportPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-xl w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-emerald-500 animate-spin" />
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                  Simulated Weekly Study Digest & Audit Report
                </h3>
              </div>
              <button
                onClick={() => setShowReportPreview(false)}
                className="text-xs font-mono px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-500 dark:bg-slate-950 dark:hover:bg-slate-850 dark:text-slate-400 rounded-lg cursor-pointer"
              >
                Close Prev
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-850 space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  <span>To Key Recipient:</span>
                  <span>Report Interval: Weekly Sync</span>
                </div>
                <p className="font-bold text-slate-800 dark:text-slate-200">{user?.email || "academic-focus@recipient.com"}</p>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  ⬤ Delivery simulation active
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs">📊 Weekly Academic Analytics Digest</h4>
                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="p-2 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-100 dark:border-slate-850">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Focus Logged</span>
                    <strong className="text-slate-800 dark:text-slate-200 text-sm block mt-0.5">
                      {(sessions.reduce((acc, s) => acc + s.duration, 0) / 3600).toFixed(1)}h
                    </strong>
                  </div>
                  <div className="p-2 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-100 dark:border-slate-850">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Total Sessions</span>
                    <strong className="text-slate-800 dark:text-slate-200 text-sm block mt-0.5">
                      {sessions.length} Focus
                    </strong>
                  </div>
                  <div className="p-2 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-100 dark:border-slate-850">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Daily Target</span>
                    <strong className="text-slate-800 dark:text-slate-200 text-sm block mt-0.5">
                      {goal.dailyHours}h
                    </strong>
                  </div>
                </div>
              </div>

              {/* Study distribution chart list */}
              <div className="space-y-1.5">
                <h5 className="font-bold text-slate-500 uppercase tracking-wider text-[9px]">Topic Concentration breakdown</h5>
                <div className="space-y-1 max-h-24 overflow-y-auto">
                  {subjects.map(s => {
                    const durationForSubject = sessions.filter(sess => sess.subjectId === s.id).reduce((acc, sess) => acc + sess.duration, 0);
                    const percent = sessions.length > 0 ? (durationForSubject / sessions.reduce((acc, sess) => acc + sess.duration, 0)) * 100 : 0;
                    return (
                      <div key={s.id} className="flex items-center gap-2 justify-between">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-350 min-w-0">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                          <span className="truncate">{s.name}</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          {(durationForSubject / 3600).toFixed(1)}h ({percent.toFixed(0)}%)
                        </span>
                      </div>
                    );
                  })}
                  {subjects.length === 0 && <span className="text-slate-400 italic text-[10px]">No subjects declared.</span>}
                </div>
              </div>

              {/* Study Streak Advice block */}
              <div className="p-3 bg-indigo-50/20 dark:bg-indigo-950/10 border border-indigo-100/50 dark:border-indigo-900/10 rounded-2xl space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                  <Sparkles size={11} className="text-indigo-500 animate-pulse" />
                  <span>AI Academic Advisory Advice</span>
                </div>
                <p className="text-[11px] text-indigo-600 dark:text-indigo-300 leading-relaxed italic">
                  "Based on this week's data, your study patterns show stellar focus. Try splitting your longer study blocks into 25-minute sprints using POMODORO techniques to keep synaptic connections fresh."
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowReportPreview(false)}
              className="w-full bg-slate-850 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-850 dark:hover:opacity-90 font-bold text-xs py-2 px-4 rounded-xl transition duration-150 cursor-pointer"
            >
              Done Previewing Simulator
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
