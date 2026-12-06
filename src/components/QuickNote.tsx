/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useDragControls } from "motion/react";
import { FileText, X, Edit, CornerDownRight, CheckSquare, List, Table, Paperclip, MoreHorizontal, Sparkles } from "lucide-react";

interface QuickNoteProps {
  quickNote: string;
  onUpdateQuickNote: (text: string) => void;
  siteTheme: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
}

export const QuickNote: React.FC<QuickNoteProps> = ({
  quickNote,
  onUpdateQuickNote,
  siteTheme
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(true);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const dragControls = useDragControls();

  // Position coordinates state
  const [position, setPosition] = useState({ x: 30, y: 150 });

  // Format the current date/time like Apple Notes
  const [formattedDate, setFormattedDate] = useState("");

  const isMinecraft = siteTheme === "minecraft" || siteTheme === "minecraft_nether" || siteTheme === "minecraft_end";

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // Format: "June 9, 2026 at 3:54 PM"
      const dateStr = now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
      const timeStr = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
      setFormattedDate(`${dateStr} at ${timeStr}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setIsSaved(false);
    onUpdateQuickNote(val);

    // Debounce save feedback
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(() => {
      setIsSaved(true);
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, []);

  return (
    <>
      {/* FLOATING ACTION BUTTON TO TRIGGER QUICK NOTE */}
      <div className="fixed bottom-6 right-6 z-40 select-none">
        {isMinecraft ? (
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="mc-btn flex items-center justify-center gap-1 text-[11px] font-mono px-4 py-3 active:translate-y-1"
            title="Open Quick Notes Book"
            id="mc_quick_note_fab"
          >
            <span className="text-sm">📖</span>
            {isOpen ? "Close Note" : "Quick Note"}
          </button>
        ) : siteTheme === "mac" ? (
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#3a3a3c] to-[#1c1c1e] text-white shadow-lg flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-all border border-[#2c2c2e]"
            title="Create/View Quick Note"
            id="mac_quick_note_fab"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-stone-900 font-bold flex items-center justify-center relative overflow-hidden flex-col shadow-inner">
              <span className="text-[10px] font-sans font-bold leading-none tracking-tighter opacity-70">NOTES</span>
              <FileText size={18} className="mt-0.5" />
            </div>
          </button>
        ) : (
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-5 rounded-full shadow-lg text-xs cursor-pointer transition-all hover:-translate-y-0.5 active:translate-y-0 select-none"
            title="Open study notepad"
            id="minimalist_quick_note_fab"
          >
            <FileText size={15} />
            <span>Quick Note</span>
          </button>
        )}
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            drag
            dragListener={false}
            dragControls={dragControls}
            dragMomentum={false}
            dragElastic={0.05}
            initial={{ opacity: 0, scale: 0.9, y: 100 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 50 }}
            style={{
              position: "fixed",
              bottom: "90px",
              right: "40px",
              zIndex: 50,
            }}
            className="drag-container"
          >
            {/* MINECRAFT SKIN THEME */}
            {isMinecraft && (
              <div 
                className="w-[325px] h-[375px] bg-[#f2e6cb] select-none text-black p-5 relative font-mono shadow-2xl overflow-hidden rounded-xs"
                style={{
                  border: "5px solid #432b1d",
                  boxShadow: "0 20px 25px -5px rgba(0,0,0,0.5), inset 0 0 16px rgba(0,0,0,0.25)"
                }}
              >
                {/* Vintage red stitching/loop binder on left edge */}
                <div className="absolute left-1.5 top-0 bottom-0 w-2 flex flex-col justify-space-around items-center py-4 z-10">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <div 
                      key={i} 
                      className="w-4 h-2 rounded-full border border-red-950 bg-red-600 opacity-90 shadow-md"
                      style={{ transform: "rotate(-25deg)", margin: "4px 0" }} 
                    />
                  ))}
                </div>

                {/* Page content section */}
                <div className="pl-5 pr-2 h-full flex flex-col justify-between">
                  
                  {/* Header info */}
                  <div 
                    onPointerDown={(e) => dragControls.start(e)}
                    className="quick-note-drag-header cursor-grab active:cursor-grabbing select-none flex items-start justify-between border-b-2 border-stone-400 pb-1.5 pt-1"
                  >
                    <div className="flex items-center gap-1">
                      <span className="text-xs">📖</span>
                      <h4 className="text-[12px] font-black text-stone-800 uppercase tracking-tight">Study Ideas</h4>
                    </div>
                    <div className="text-[10px] text-stone-500 font-bold pr-5">Page 1 of 1</div>
                  </div>

                  {/* Text editor box */}
                  <div className="flex-1 my-2 overflow-y-auto">
                    <textarea
                      value={quickNote}
                      onChange={handleChange}
                      placeholder="Jot down a study objective or notes..."
                      className="w-full h-full bg-transparent border-none text-[12px] text-stone-900 leading-relaxed font-mono outline-none resize-none placeholder-stone-400/80 p-0"
                    />
                  </div>

                  {/* Sign Here & decoration footer */}
                  <div className="flex items-end justify-between border-t-2 border-stone-400/60 pt-2 pb-1 text-[11px] font-black text-stone-800">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-stone-400 lowercase italic select-none">
                        {isSaved ? "● autosaved" : "✏️ editing..."}
                      </span>
                      <span className="uppercase tracking-tighter">sign here:</span>
                    </div>
                    
                    {/* BENT CORNER ARROW DECORATION */}
                    <button 
                      onClick={() => setIsOpen(false)}
                      className="bg-[#432b1d] hover:bg-[#5f3e2a] text-amber-200 border-2 border-[#1a110a] px-2 py-0.5 text-[9px] active:translate-y-0.5 tracking-wider uppercase font-mono cursor-pointer"
                    >
                      Sign & Close
                    </button>
                  </div>
                </div>

                {/* Corner curls arrow ornament */}
                <div className="absolute bottom-2 right-2 w-3 h-3 bg-stone-300 rounded-tl-sm border-l border-t border-stone-400 select-none opacity-30 cursor-pointer pointer-events-none" />
              </div>
            )}

            {/* APPLE MACNOTES DARK THEME */}
            {siteTheme === "mac" && (
              <div 
                className="w-[330px] h-[350px] bg-[#1e1e1e] rounded-2xl shadow-2xl border border-[#2c2c2e] overflow-hidden flex flex-col text-slate-100"
                style={{ boxShadow: "0 25px 50px -12px rgba(0,0,0,0.6)" }}
              >
                {/* Header title bar */}
                <div 
                  onPointerDown={(e) => dragControls.start(e)}
                  className="quick-note-drag-header bg-[#2a2a2c] px-4 py-3 flex items-center justify-between border-b border-[#2c2c2e] select-none cursor-grab active:cursor-grabbing shrink-0"
                >
                  {/* macOS close dots left group */}
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setIsOpen(false)}
                      className="w-3.5 h-3.5 rounded-full bg-[#ff5f56] border border-[#e0443e] flex items-center justify-center text-[10px] text-red-950 font-bold group"
                      title="Close"
                    >
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity leading-none text-[8px] select-none">×</span>
                    </button>
                    <span className="w-3.5 h-3.5 rounded-full bg-[#ffbd2e] border border-[#dfa224]" />
                    <span className="w-3.5 h-3.5 rounded-full bg-[#27c93f] border border-[#1fa72a]" />
                  </div>

                  {/* Window title */}
                  <span className="text-xs font-bold text-slate-350 tracking-wide">Quick Note</span>

                  {/* Edit icons block */}
                  <div className="flex items-center gap-2 text-[#9a9a9b] select-none">
                    <CheckSquare size={13} className="hover:text-amber-400 cursor-pointer transition" />
                    <List size={13} className="hover:text-amber-400 cursor-pointer transition" />
                    <Table size={13} className="hover:text-amber-400 cursor-pointer transition" />
                    <Paperclip size={13} className="hover:text-amber-400 cursor-pointer transition" />
                  </div>
                </div>

                {/* Subheader: timestamp info inside Apple Notes page */}
                <div className="px-4 pt-3 flex flex-col items-center">
                  <div className="text-[10px] text-slate-500 font-mono tracking-tight text-center">
                    {formattedDate}
                  </div>
                  <div className="w-full h-[1px] bg-slate-800/60 mt-2" />
                </div>

                {/* Content block: styled with custom caret cursor */}
                <div className="flex-1 px-4 pb-4 overflow-y-auto mt-1 flex flex-col">
                  <textarea
                    value={quickNote}
                    onChange={handleChange}
                    placeholder="Start typing your study notes..."
                    style={{ caretColor: "#e2b34a" }}
                    className="w-full flex-1 bg-transparent border-none text-slate-200 text-[13px] leading-relaxed outline-none resize-none placeholder-slate-600 focus:ring-0 p-0"
                  />
                  
                  {/* Bottom details display */}
                  <div className="flex justify-between items-center text-[9px] text-slate-500 pt-2 border-t border-slate-800/40 select-none">
                    <span>{quickNote ? `${quickNote.length} characters` : "Empty Note"}</span>
                    <span className="flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${isSaved ? 'bg-amber-400 animate-pulse' : 'bg-orange-500'}`} />
                      {isSaved ? "Autosaved" : "Saving..."}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* MINIMALIST SKIN DESIGN */}
            {siteTheme === "minimalist" && (
              <div className="w-[320px] h-[340px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-800 dark:text-slate-100">
                {/* Header with simple close */}
                <div 
                  onPointerDown={(e) => dragControls.start(e)}
                  className="quick-note-drag-header bg-slate-50/50 dark:bg-slate-950/20 px-4 py-3 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 cursor-grab active:cursor-grabbing select-none shrink-0"
                >
                  <div className="flex items-center gap-1.5">
                    <FileText size={14} className="text-emerald-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Study Notepad</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-md font-mono select-none">
                      {isSaved ? "Saved" : "Writing..."}
                    </span>
                    <button 
                      onClick={() => setIsOpen(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>

                {/* Inner Text Area content */}
                <div className="flex-1 p-4 flex flex-col min-h-0">
                  <textarea
                    value={quickNote}
                    onChange={handleChange}
                    placeholder="Jot down study steps, definitions, or questions..."
                    className="w-full flex-1 bg-transparent border-none text-slate-800 dark:text-slate-100 placeholder-slate-400 text-xs leading-relaxed outline-none focus:ring-0 resize-none p-0"
                  />
                  
                  <p className="text-[9px] text-slate-400 mt-2 select-none border-t border-slate-100 dark:border-slate-850/50 pt-2 flex items-center gap-1.5">
                    <Sparkles size={9} className="text-emerald-500 animate-pulse" />
                    Saved directly. Access this at the bottom of the Timer panel too!
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
