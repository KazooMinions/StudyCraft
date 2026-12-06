/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, AlertTriangle, AlertCircle, Sparkles, X } from "lucide-react";
import toast, { Toaster } from "react-hot-toast";

export interface Toast {
  id: string;
  message: string;
  title: string;
  type: "info" | "success" | "warning" | "error";
  duration: number;
}

// Keep a static reference to the current siteTheme
let activeSiteTheme = "minimalist";

// Auto-classify alerts into appropriate types & titles
export const classifyAlert = (message: string): { type: "info" | "success" | "warning" | "error"; title: string } => {
  const lower = message.toLowerCase();
  
  let type: "info" | "success" | "warning" | "error" = "info";
  if (
    lower.includes("success") || 
    lower.includes("saved") || 
    lower.includes("well done") || 
    lower.includes("spectacular") || 
    lower.includes("completed") || 
    lower.includes("unlocked") ||
    lower.includes("🌟") ||
    lower.includes("outstanding")
  ) {
    type = "success";
  } else if (
    lower.includes("fail") || 
    lower.includes("error") || 
    lower.includes("cannot") || 
    lower.includes("could not") || 
    lower.includes("invalid") ||
    lower.includes("too many")
  ) {
    type = "error";
  } else if (
    lower.includes("warn") || 
    lower.includes("trim") || 
    lower.includes("away") || 
    lower.includes("proof of life") || 
    lower.includes("attention") || 
    lower.includes("💤") ||
    lower.includes("cap") ||
    lower.includes("pause")
  ) {
    type = "warning";
  }

  // Choose default title based on type
  let title = "Notification";
  if (type === "success") title = "Success";
  else if (type === "warning") title = "System Warning";
  else if (type === "error") title = "Error";

  return { type, title };
};

type ToastCallback = (message: string, type?: "info" | "success" | "warning" | "error", customTitle?: string) => void;

export const showToast: ToastCallback = (message, type, customTitle) => {
  let resolvedType = type;
  let resolvedTitle = customTitle;

  if (!resolvedType || !resolvedTitle) {
    const classified = classifyAlert(message);
    if (!resolvedType) resolvedType = classified.type;
    if (!resolvedTitle) resolvedTitle = classified.title;
  }

  // Choose colors/styling based on activeSiteTheme
  const isMc = activeSiteTheme === "minecraft" || activeSiteTheme === "minecraft_nether" || activeSiteTheme === "minecraft_end";
  
  if (isMc && resolvedType === "success" && resolvedTitle === "Success") {
    resolvedTitle = "Advancement Made!";
  } else if (isMc && resolvedType === "warning" && resolvedTitle === "System Warning") {
    resolvedTitle = "Warning!";
  }

  const duration = resolvedType === "error" || message.length > 80 ? 7000 : 5000;

  toast.custom((t) => {
    const isError = resolvedType === "error";
    const isWarning = resolvedType === "warning";
    const isSuccess = resolvedType === "success";

    const renderIcon = () => {
      const size = isMc ? 18 : 16;
      if (isSuccess) return <CheckCircle2 size={size} className={isMc ? "text-green-400" : "text-emerald-500"} />;
      if (isWarning) return <AlertTriangle size={size} className={isMc ? "text-yellow-400" : "text-amber-500"} />;
      if (isError) return <AlertCircle size={size} className={isMc ? "text-red-400" : "text-rose-500"} />;
      return <Sparkles size={size} className={isMc ? "text-blue-400" : "text-indigo-500"} />;
    };

    // Render Mac OS Toast Theme
    if (activeSiteTheme === "mac") {
      return (
        <motion.div
          layout
          initial={{ opacity: 0, y: -20, scale: 0.9, x: 50 }}
          animate={{ opacity: t.visible ? 1 : 0, y: t.visible ? 0 : -20, scale: t.visible ? 1 : 0.85, x: t.visible ? 0 : 50 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="w-full max-w-sm pointer-events-auto"
        >
          <div className="bg-white/75 dark:bg-slate-900/75 backdrop-blur-xl border border-slate-200/50 dark:border-slate-800/50 rounded-2xl p-3.5 shadow-[0_10px_30px_rgba(0,0,0,0.08),_0_1px_3px_rgba(0,0,0,0.02)] flex gap-3 relative overflow-hidden group">
            {/* Subtle Accent Stripe */}
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${
              isSuccess ? "bg-emerald-500" : isWarning ? "bg-amber-500" : isError ? "bg-rose-500" : "bg-indigo-500"
            }`} />
            
            <div className="flex-1 min-w-0 flex items-start gap-3 pl-1">
              <div className="mt-0.5 shrink-0">
                {renderIcon()}
              </div>
              <div className="flex-1 min-w-0 text-left">
                <h5 className="text-[12px] font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center justify-between">
                  {resolvedTitle}
                </h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal mt-0.5 font-sans whitespace-pre-line break-words">
                  {message}
                </p>
              </div>
            </div>

            <button
              onClick={() => toast.dismiss(t.id)}
              className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 self-start p-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X size={12} />
            </button>
            
            <ToastProgressBar 
              duration={duration} 
              onComplete={() => toast.dismiss(t.id)} 
              colorClass={isSuccess ? "bg-emerald-500/30" : isWarning ? "bg-amber-500/30" : isError ? "bg-rose-500/30" : "bg-indigo-500/30"} 
            />
          </div>
        </motion.div>
      );
    }

    // Render Minecraft Toast Themes
    if (isMc) {
      let subthemeCardClass = "border-4 border-[#3c3c3c] bg-[#c6c6c6] text-[#1c1c1c] outline-4 outline-[#000000] -outline-offset-4 shadow-[inset_-4px_-4px_0px_#555555,inset_4px_4px_0px_#ffffff]";
      let textTitleClass = "text-yellow-600 font-bold uppercase tracking-wider";
      let textBodyClass = "text-[#1c1c1c]";
      let closeBtnClass = "hover:bg-[#a6a6a6] border border-transparent";
      let progBarColor = "bg-[#555555]/30";

      if (activeSiteTheme === "minecraft_nether") {
        subthemeCardClass = "border-4 border-[#1a0202] bg-[#3a1212] text-[#fee2e2] outline-4 outline-[#000000] -outline-offset-4 shadow-[inset_-4px_-4px_0px_#1c0505,inset_4px_4px_0px_#dc2626]";
        textTitleClass = "text-yellow-400 font-bold uppercase tracking-wider";
        textBodyClass = "text-[#fca5a5]";
        closeBtnClass = "hover:bg-[#5c0a0a] text-white";
        progBarColor = "bg-[#dc2626]/30";
      } else if (activeSiteTheme === "minecraft_end") {
        subthemeCardClass = "border-4 border-[#1a0229] bg-[#2b113a] text-[#f5f3ff] outline-4 outline-[#000000] -outline-offset-4 shadow-[inset_-4px_-4px_0px_#14051a,inset_4px_4px_0px_#8a3ffc]";
        textTitleClass = "text-[#fcd34d] font-bold uppercase tracking-wider";
        textBodyClass = "text-[#d8b4fe]";
        closeBtnClass = "hover:bg-[#3b055a] text-white";
        progBarColor = "bg-[#8a3ffc]/30";
      }

      return (
        <motion.div
          layout
          initial={{ opacity: 0, x: 80, scale: 0.9 }}
          animate={{ opacity: t.visible ? 1 : 0, x: t.visible ? 0 : 80, scale: t.visible ? 1 : 0.8 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-sm pointer-events-auto font-mono text-[11px]"
        >
          <div className={`p-4 relative flex gap-3 ${subthemeCardClass}`}>
            <div className="shrink-0 mt-0.5">
              {renderIcon()}
            </div>
            <div className="flex-1 min-w-0 text-left">
              <h5 className={`${textTitleClass} text-[11px] font-bold flex items-center justify-between`}>
                {resolvedTitle}
              </h5>
              <p className={`${textBodyClass} leading-relaxed mt-1 font-mono whitespace-pre-line break-words`}>
                {message}
              </p>
            </div>
            <button
              onClick={() => toast.dismiss(t.id)}
              className={`shrink-0 self-start p-1 cursor-pointer ${closeBtnClass}`}
            >
              <X size={12} />
            </button>

            <ToastProgressBar 
              duration={duration} 
              onComplete={() => toast.dismiss(t.id)} 
              colorClass={progBarColor} 
              isMc={true} 
            />
          </div>
        </motion.div>
      );
    }

    // Render Minimalist Default Toast Theme
    return (
      <motion.div
        layout
        initial={{ opacity: 0, y: -15, scale: 0.95 }}
        animate={{ opacity: t.visible ? 1 : 0, y: t.visible ? 0 : 15, scale: t.visible ? 1 : 0.95 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-sm pointer-events-auto"
      >
        <div className="bg-white dark:bg-slate-900/90 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 shadow-xl dark:shadow-[0_15px_40px_rgba(0,0,0,0.5)] flex gap-3 relative overflow-hidden group">
          <div className="shrink-0 mt-0.5">
            {renderIcon()}
          </div>
          
          <div className="flex-1 min-w-0 text-left">
            <h5 className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {resolvedTitle}
            </h5>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-1 font-sans whitespace-pre-line break-words">
              {message}
            </p>
          </div>

          <button
            onClick={() => toast.dismiss(t.id)}
            className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 self-start p-0.5 rounded-full hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={12} />
          </button>
          
          <ToastProgressBar 
            duration={duration} 
            onComplete={() => toast.dismiss(t.id)} 
            colorClass={isSuccess ? "bg-emerald-500/20" : isWarning ? "bg-amber-500/20" : isError ? "bg-rose-500/20" : "bg-indigo-500/20"} 
          />
        </div>
      </motion.div>
    );
  }, {
    duration,
  });
};

interface ToastProviderProps {
  siteTheme: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
}

export const ToastProvider: React.FC<ToastProviderProps> = ({ siteTheme }) => {
  useEffect(() => {
    activeSiteTheme = siteTheme;
  }, [siteTheme]);

  useEffect(() => {
    // Monkey-patch window.alert
    const nativeAlert = window.alert;
    window.alert = (msg) => {
      if (msg) {
        showToast(msg.toString());
      }
    };

    return () => {
      window.alert = nativeAlert; // restore
    };
  }, []);

  return (
    <Toaster 
      position="top-right" 
      containerClassName="z-[9999]"
      gutter={8}
      toastOptions={{
        className: 'pointer-events-auto',
      }}
    />
  );
};

// Alias for backward compatibility
export const ToastContainer = ToastProvider;

// ToastProgressBar Component
const ToastProgressBar: React.FC<{ duration: number; onComplete: () => void; colorClass: string; isMc?: boolean }> = ({
  duration,
  onComplete,
  colorClass,
  isMc = false
}) => {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remaining);
      
      if (elapsed >= duration) {
        clearInterval(interval);
        onComplete();
      }
    }, 30);

    return () => clearInterval(interval);
  }, [duration, onComplete]);

  return (
    <div className={`absolute bottom-0 left-0 right-0 h-1 overflow-hidden ${isMc ? "mx-2 mb-2" : ""}`}>
      <div 
        className={`h-full transition-all duration-[30ms] ease-linear ${colorClass}`}
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};
