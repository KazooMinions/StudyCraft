/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Countdown } from "../types";
import { Trash2, Trophy, Plus, X } from "lucide-react";

interface LiveCountdownsProps {
  countdowns: Countdown[];
  onDeleteCountdown?: (id: string) => void;
  onAddCountdown?: (name: string, emoji: string, date: string, color?: string) => void;
  siteTheme?: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
}

const formatCountdownTarget = (dateStr: string): string => {
  if (!dateStr) return "";
  const [datePart, timePart] = dateStr.split("T");
  if (!datePart) return dateStr;
  const parts = datePart.split("-");
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}${timePart ? ` ${timePart}` : ""}`;
  }
  return dateStr.replace("T", " ");
};

export const LiveCountdowns: React.FC<LiveCountdownsProps> = ({
  countdowns,
  onDeleteCountdown,
  onAddCountdown,
  siteTheme,
}) => {
  const isMinecraft = siteTheme === "minecraft" || siteTheme === "minecraft_nether" || siteTheme === "minecraft_end";
  const [now, setNow] = useState<number>(Date.now());
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>("");
  const [newDate, setNewDate] = useState<string>("");
  const [newEmoji, setNewEmoji] = useState<string>("📅");
  const [newColor, setNewColor] = useState<string>("#ef4444");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const PRESET_COLORS = [
    { value: "#ef4444", name: "Red", bg: "bg-red-500" },
    { value: "#f59e0b", name: "Amber", bg: "bg-amber-500" },
    { value: "#10b981", name: "Emerald", bg: "bg-emerald-500" },
    { value: "#3b82f6", name: "Blue", bg: "bg-blue-500" },
    { value: "#6366f1", name: "Indigo", bg: "bg-indigo-500" },
    { value: "#ec4899", name: "Pink", bg: "bg-pink-500" },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const containerClass = isMinecraft
    ? "mc-card p-5 space-y-4"
    : siteTheme === "mac"
      ? "bg-white dark:bg-slate-900 border border-slate-200/40 dark:border-slate-850/40 rounded-3xl p-5 shadow-md mac-card space-y-4"
      : "bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 rounded-2xl p-5 shadow-sm space-y-4";

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setErrorMsg("Please enter an exam/deadline name.");
      return;
    }
    if (!newDate) {
      setErrorMsg("Please pick a target date.");
      return;
    }
    if (onAddCountdown) {
      onAddCountdown(newName.trim(), newEmoji, newDate, newColor);
      setNewName("");
      setNewDate("");
      setNewColor("#ef4444");
      setErrorMsg(null);
      setShowAddForm(false);
    }
  };

  if (countdowns.length === 0 && !showAddForm) {
    return (
      <div className={containerClass}>
        {siteTheme === "mac" && (
          <div className="flex gap-1 pb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
          </div>
        )}
        <div className="flex items-center justify-between">
          <div>
            <h3 className={`text-sm font-semibold tracking-tight ${siteTheme === "minecraft" ? "text-black font-mono" : "text-slate-800 dark:text-slate-200"}`}>
              ⏳ Live Exam Countdown
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              No live exams monitored currently. Create one to stay laser-focused!
            </p>
          </div>
          {onAddCountdown && (
            <button
              onClick={() => setShowAddForm(true)}
              className={`p-1.5 rounded-full cursor-pointer transition flex items-center justify-center ${
                siteTheme === "minecraft"
                  ? "border-2 border-black bg-slate-300 text-black font-mono ml-2 text-xs"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs"
              }`}
              title="Create a deadline"
            >
              <Plus size={15} />
            </button>
          )}
        </div>
        <div className={`p-4 rounded-xl text-center border ${
          siteTheme === "minecraft"
            ? "border-dashed border-2 border-black bg-slate-100"
            : "border-dashed border-slate-250 dark:border-slate-800/60 bg-slate-50/40 dark:bg-slate-950/20"
        }`}>
          <span className="text-xl">🎯</span>
          <p className={`text-xs mt-1.5 font-medium ${siteTheme === "minecraft" ? "font-mono text-black" : "text-slate-500 dark:text-slate-400"}`}>
            "Set clear standards for yourself. Create a countdown to stay laser-focused!"
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={containerClass}>
      {siteTheme === "mac" && (
        <div className="flex gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
        </div>
      )}
      
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-sm font-semibold tracking-tight ${siteTheme === "minecraft" ? "text-black font-mono" : "text-slate-800 dark:text-slate-200"}`}>
            ⏳ Active Exam Countdowns
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Realtime ticking motivational countdowns to stay highly competitive
          </p>
        </div>
        {onAddCountdown && (
          <button
            onClick={() => {
              setShowAddForm(!showAddForm);
              setErrorMsg(null);
            }}
            className={`p-1.5 rounded-full cursor-pointer transition flex items-center justify-center ${
              siteTheme === "minecraft"
                ? "border-2 border-black bg-slate-300 text-black font-mono text-xs"
                : showAddForm
                  ? "bg-slate-250 dark:bg-slate-750 text-slate-600 dark:text-slate-400"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs"
            }`}
            title={showAddForm ? "Close Form" : "Create Deadline Countdown"}
          >
            {showAddForm ? <X size={15} /> : <Plus size={15} />}
          </button>
        )}
      </div>

      {/* Toggleable Inline Form for Quick Addition */}
      {showAddForm && (
        <div className={`p-4 rounded-2xl border ${
          isMinecraft
            ? 'border-4 border-black bg-slate-200 text-black font-mono'
            : 'bg-slate-50 dark:bg-slate-950/50 border-slate-100 dark:border-slate-850/50 shadow-xs'
        }`}>
          <div className="flex justify-between items-center mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              🚀 Create New Countdown Target
            </span>
          </div>

          {errorMsg && (
            <p className="text-[10px] text-red-500 font-semibold mb-2 flex items-center gap-1">
              ⚠️ {errorMsg}
            </p>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="flex gap-1.5 sm:col-span-2">
                <select
                  value={newEmoji}
                  onChange={(e) => setNewEmoji(e.target.value)}
                  className={`outline-none px-2 py-1.5 ${
                    isMinecraft
                      ? 'border-2 border-black bg-slate-100 text-black'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-850 dark:text-slate-100 rounded-xl text-xs'
                  }`}
                >
                  {["📅", "📝", "🔥", "🏫", "🔬", "🧮", "🧬", "🧪", "📚", "💻", "🎨", "🎓"].map(emoji => (
                    <option key={emoji} value={emoji}>{emoji}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="E.g., Final Calculus Exam..."
                  value={newName}
                  onChange={(e) => { setNewName(e.target.value.slice(0, 40)); setErrorMsg(null); }}
                  className={`w-full ${
                    isMinecraft
                      ? 'border-2 border-black bg-slate-100 text-black p-1 text-xs'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-850 dark:text-slate-100 px-3 py-1.5 rounded-xl text-xs outline-none focus:border-emerald-500'
                  }`}
                />
              </div>
              
              <input
                type="datetime-local"
                value={newDate}
                onChange={(e) => { setNewDate(e.target.value); setErrorMsg(null); }}
                className={`w-full ${
                  isMinecraft
                    ? 'border-2 border-black bg-slate-100 text-black p-1 text-xs'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-850 dark:text-slate-100 px-2 py-1.5 rounded-xl text-xs outline-none focus:border-emerald-500'
                }`}
              />

              <button
                type="submit"
                className={`px-4 py-1.5 font-bold transition-transform active:scale-95 cursor-pointer ${
                  isMinecraft
                    ? 'mc-btn text-xs border-2 border-black bg-slate-300 text-black'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs shadow-xs font-semibold'
                }`}
              >
                Add Countdown
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-200/40 dark:border-slate-800/40">
              <span className={`text-[10px] font-semibold ${isMinecraft ? 'text-black' : 'text-slate-500 dark:text-slate-400'}`}>
                Calendar & Ring Color:
              </span>
              <div className="flex items-center gap-2">
                {PRESET_COLORS.map(color => (
                  <button
                    key={color.value}
                    type="button"
                    onClick={() => setNewColor(color.value)}
                    className={`w-5 h-5 rounded-full transition-all active:scale-90 relative ${color.bg} ${
                      newColor === color.value 
                        ? 'ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-900 scale-110' 
                        : 'opacity-75 hover:opacity-100 hover:scale-105'
                    }`}
                    title={color.name}
                  >
                    {newColor === color.value && (
                      <span className="absolute inset-0 flex items-center justify-center text-[10px] text-white font-bold">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>
      )}

      {countdowns.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {countdowns.map((cd) => {
            const targetTime = new Date(cd.date).getTime();
            const diff = targetTime - now;
            const isOver = diff <= 0;

            // Days, Hour, Min, Sec
            const days = isOver ? 0 : Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = isOver ? 0 : Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const mins = isOver ? 0 : Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const secs = isOver ? 0 : Math.floor((diff % (1000 * 60)) / 1000);

            return (
              <div
                key={cd.id}
                className={`p-4 relative overflow-hidden flex flex-col justify-between ${
                  siteTheme === "minecraft"
                    ? "border-4 border-black bg-slate-100 font-mono"
                    : "bg-slate-50/70 dark:bg-slate-950/40 border border-slate-100/95 dark:border-slate-850/60 rounded-2xl shadow-xs hover:border-slate-200 dark:hover:border-slate-800 transition-all pl-5"
                }`}
                style={(!isMinecraft && cd.color) ? { borderLeft: `4px solid ${cd.color}` } : undefined}
              >
                {/* Card top details */}
                <div className="flex items-start justify-between mb-3 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl shrink-0">{cd.emoji || "📝"}</span>
                    <div className="min-w-0">
                      <span className={`font-bold block truncate text-xs ${siteTheme === "minecraft" ? "text-black" : "text-slate-800 dark:text-slate-100"}`}>
                        {cd.name}
                      </span>
                      <span className="text-[10px] text-slate-400 block truncate">
                        Target: {formatCountdownTarget(cd.date)}
                      </span>
                    </div>
                  </div>

                  {onDeleteCountdown && (
                    <button
                      onClick={() => onDeleteCountdown(cd.id)}
                      className="p-1 rounded-full text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition hover:bg-slate-100 dark:hover:bg-slate-900 cursor-pointer shrink-0"
                      title="Remove Countdown"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>

                {/* Countdown Ticking Slots */}
                {isOver ? (
                  <div className={`p-2.5 text-center rounded-xl flex items-center justify-center gap-1.5 ${
                    siteTheme === "minecraft"
                      ? "border-2 border-dashed border-red-600 bg-red-100 text-red-700"
                      : "bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-bold border border-red-500/20"
                  }`}>
                    <Trophy size={14} />
                    <span>Exam reached! Good luck! 🎉</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: "Days", val: days, color: "text-rose-500 dark:text-rose-400" },
                      { label: "Hours", val: hours, color: "text-amber-500 dark:text-amber-400" },
                      { label: "Mins", val: mins, color: "text-emerald-500 dark:text-emerald-400" },
                      { label: "Secs", val: secs, color: "text-sky-500 dark:text-sky-400" },
                    ].map((unit, index) => (
                      <div
                        key={index}
                        className={`text-center p-1.5 ${
                          siteTheme === "minecraft"
                            ? "border-2 border-black bg-white"
                            : "bg-white/80 dark:bg-slate-900/60 border border-slate-150/40 dark:border-slate-850/60 rounded-xl"
                        }`}
                      >
                        <div className={`text-base sm:text-lg font-black font-mono tracking-tight leading-none ${unit.color}`}>
                          {String(unit.val).padStart(2, "0")}
                        </div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase mt-1 leading-none tracking-wider scale-95 origin-center">
                          {unit.label}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
