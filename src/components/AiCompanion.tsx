/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import chatbotLogo from "../assets/images/chatbot_logo_1781698472776.jpg";
import { Subject, NotebookSource, StudySession } from "../types";
import { 
  Sparkles, BookOpen, Send, Plus, Trash2, 
  HelpCircle, RefreshCw, ChevronRight, HelpCircle as QuizIcon, 
  Layers, CheckCircle, XCircle, AlertCircle, FileText, Download
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { InteractiveChart } from "./InteractiveChart";

const padNum = (num: number) => num.toString().padStart(2, "0");

interface MarkdownRendererProps {
  content: string;
  isUser?: boolean;
  siteTheme: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, isUser, siteTheme }) => {
  const isMinecraft = siteTheme === "minecraft" || siteTheme === "minecraft_nether" || siteTheme === "minecraft_end";
  
  const textClass = isUser
    ? "text-white"
    : isMinecraft
      ? "text-black dark:text-[#dfdfdf]"
      : "text-slate-800 dark:text-slate-100";

  const strongClass = isUser
    ? "font-extrabold text-white"
    : isMinecraft
      ? "font-extrabold text-black dark:text-white"
      : "font-semibold text-slate-900 dark:text-white";

  const codeClass = isUser
    ? "bg-emerald-800 border border-emerald-950 px-1 py-0.5 rounded font-mono text-[11px] text-emerald-100"
    : "bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-1 py-0.5 rounded text-rose-600 dark:text-rose-400 font-mono text-[11px]";

  const listClass = isUser
    ? "list-disc pl-5 mb-2-5 mt-1 space-y-1 text-white"
    : isMinecraft
      ? "list-disc pl-5 mb-2-5 mt-1 space-y-1 text-black dark:text-[#dfdfdf]"
      : "list-disc pl-5 mb-2-5 mt-1 space-y-1 text-slate-800 dark:text-slate-100";

  const olClass = isUser
    ? "list-decimal pl-5 mb-2-5 mt-1 space-y-1 text-white"
    : isMinecraft
      ? "list-decimal pl-5 mb-2-5 mt-1 space-y-1 text-black dark:text-[#dfdfdf]"
      : "list-decimal pl-5 mb-2-5 mt-1 space-y-1 text-slate-800 dark:text-slate-100";

  return (
    <ReactMarkdown
      remarkPlugins={[remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        p: ({ children }) => <p className={`mb-1.5 last:mb-0 leading-relaxed ${textClass}`}>{children}</p>,
        strong: ({ children }) => <strong className={strongClass}>{children}</strong>,
        code: ({ className, children, ...props }) => {
          const match = /language-(\w+)/.exec(className || "");
          const isChart = match && (match[1] === "chart" || match[1] === "graph");
          if (isChart && children) {
            try {
              const codeString = String(children).replace(/\n$/, "");
              const chartConfig = JSON.parse(codeString);
              return (
                <InteractiveChart
                  type={chartConfig.type}
                  title={chartConfig.title}
                  xAxisLabel={chartConfig.xAxis}
                  yAxisLabel={chartConfig.yAxis}
                  data={chartConfig.data}
                  siteTheme={siteTheme}
                />
              );
            } catch (e) {
              console.error("Failed to parse chart JSON:", e);
            }
          }
          return <code className={codeClass} {...props}>{children}</code>;
        },
        ol: ({ children }) => <ol className={olClass}>{children}</ol>,
        ul: ({ children }) => <ul className={listClass}>{children}</ul>,
        li: ({ children }) => <li className="leading-relaxed mb-0.5">{children}</li>,
        h1: ({ children }) => <h1 className={`text-xs font-black mt-3 mb-1.5 uppercase tracking-wide ${isUser ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{children}</h1>,
        h2: ({ children }) => <h2 className={`text-[11px] font-bold mt-2.5 mb-1 ${isUser ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{children}</h2>,
        h3: ({ children }) => <h3 className={`text-[10px] font-bold mt-2 mb-1 ${isUser ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{children}</h3>,
        blockquote: ({ children }) => <blockquote className={`border-l-2 pl-2 italic ${isUser ? 'border-white/30 text-emerald-100' : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>{children}</blockquote>,
      }}
    >
      {content}
    </ReactMarkdown>
  );
};

interface AiCompanionProps {
  subjects: Subject[];
  siteTheme: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
  notebookSources: NotebookSource[];
  onAddSource: (subjectId: string, title: string, content: string) => void;
  onDeleteSource: (id: string) => void;
  quickNote?: string;
  onUpdateQuickNote?: (text: string) => void;
  sessions?: StudySession[];
  onSetTheme?: (theme: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end") => void;
  isDarkMode?: boolean;
  onSetDarkMode?: (val: boolean) => void;
  enableCameraDetection?: boolean;
  onSetCameraDetection?: (val: boolean) => void;
  syncedTimer?: any;
  onSetActiveTab?: (tab: any) => void;
}

interface Message {
  role: "user" | "model";
  content: string;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

interface Flashcard {
  front: string;
  back: string;
}

export const AiCompanion: React.FC<AiCompanionProps> = ({
  subjects,
  siteTheme,
  notebookSources,
  onAddSource,
  onDeleteSource,
  quickNote = "",
  onUpdateQuickNote,
  sessions = [],
  onSetTheme,
  isDarkMode,
  onSetDarkMode,
  enableCameraDetection,
  onSetCameraDetection,
  syncedTimer,
  onSetActiveTab
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [activeTool, setActiveTool] = useState<"chat" | "guide" | "quiz" | "flashcard">("chat");

  // Chat States
  const [messages, setMessages] = useState<Message[]>([]);
  const messagesSubjectRef = useRef<string>("");
  const [inputVal, setInputVal] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Notebook Sources form states
  const [newSourceTitle, setNewSourceTitle] = useState("");
  const [newSourceContent, setNewSourceContent] = useState("");
  const [showSourcesForm, setShowSourcesForm] = useState(false);

  // Guide Synthesis States
  const [synthesizedGuide, setSynthesizedGuide] = useState<string>("");
  const [guideLoading, setGuideLoading] = useState(false);

  // Quiz States
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizLoading, setQuizLoading] = useState(false);
  const [currentQuizIdx, setCurrentQuizIdx] = useState<number>(0);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(null);
  const [quizAnswered, setQuizAnswered] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);

  // Flashcards States
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [flashcardLoading, setFlashcardLoading] = useState(false);
  const [currentCardIdx, setCurrentCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Error messages
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Themes Helpers
  const isMinecraft = siteTheme === 'minecraft' || siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end';

  const cardClass = isMinecraft
    ? 'mc-card p-5 space-y-4'
    : siteTheme === 'mac'
      ? 'bg-white dark:bg-slate-900 border border-slate-200/40 dark:border-slate-850/40 p-5 rounded-3xl shadow-md mac-card space-y-4'
      : 'bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 p-5 rounded-3xl shadow-sm space-y-4';

  const btnClass = isMinecraft
    ? 'mc-btn text-xs py-2 px-4 font-mono'
    : 'bg-[#10b981] hover:bg-emerald-500 text-white font-semibold text-xs py-2 px-4 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5';

  const inputClass = isMinecraft
    ? 'w-full bg-slate-50 dark:bg-slate-950 border-4 border-[#3c3c3c] text-xs font-mono p-2 text-black dark:text-white outline-none'
    : 'w-full bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/70 text-slate-800 dark:text-slate-100 px-3.5 py-2 text-xs rounded-xl outline-none focus:border-emerald-500';

  const tabBtnClass = (active: boolean) => {
    if (isMinecraft) {
      return active 
        ? 'mc-btn-active text-xs font-mono px-3 py-1.5 grow' 
        : 'mc-btn text-xs font-mono px-3 py-1.5 grow text-white';
    }
    return active
      ? 'grow py-2 px-3 text-xs font-bold rounded-xl bg-emerald-600 dark:bg-emerald-500/80 text-white shadow-xs'
      : 'grow py-2 px-3 text-xs font-semibold rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 bg-slate-50 dark:bg-slate-950/40 border border-transparent dark:border-slate-850/30';
  };

  // Find active subject details
  const activeSubject = subjects.find(s => s.id === selectedSubjectId);
  const activeSubjectName = activeSubject ? activeSubject.name : "General Academia";

  // Filter sources for active topic
  const subjectSources = notebookSources.filter(s => s.subjectId === selectedSubjectId);
  const promptSources = [
    ...subjectSources,
    ...(quickNote ? [{ id: "quick-notes-idx", title: "Notebook Quick Notes", content: quickNote, subjectId: selectedSubjectId, createdAt: Date.now() }] : [])
  ];

  // Initialize selected subject with first subject in list if available
  useEffect(() => {
    if (subjects.length > 0 && !selectedSubjectId) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  // Reset tool outputs on subject swap to ensure relevance or load history
  useEffect(() => {
    if (!selectedSubjectId) return;
    const saved = localStorage.getItem("st_chat_messages_" + selectedSubjectId);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setMessages(parsed);
        messagesSubjectRef.current = selectedSubjectId;
      } catch (e) {
        console.error("Error parsing saved messages:", e);
        setDefaultGreeting();
      }
    } else {
      setDefaultGreeting();
    }
    setSynthesizedGuide("");
    setQuizQuestions([]);
    setFlashcards([]);
    setErrorMsg(null);

    function setDefaultGreeting() {
      setMessages([
        {
          role: "model",
          content: `Greetings! I am your Study Partner for **${activeSubjectName}**. Ask me any conceptual question about this subject!\n\n*Note: I am restricted to ${activeSubjectName} and cannot answer outside topics. Type \`/help\` to view all custom visual and utility command shortcuts!*`
        }
      ]);
      messagesSubjectRef.current = selectedSubjectId;
    }
  }, [selectedSubjectId, activeSubjectName]);

  // Persist messages to localStorage on change
  useEffect(() => {
    if (selectedSubjectId && messages.length > 0 && messagesSubjectRef.current === selectedSubjectId) {
      localStorage.setItem("st_chat_messages_" + selectedSubjectId, JSON.stringify(messages));
    }
  }, [messages, selectedSubjectId]);

  // Handle scrolling of chat
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatLoading]);

  // Handle Form Submission of notebook source
  const handleAddSourceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) {
      alert("Please select or add a subject first.");
      return;
    }
    const titleTrimmed = newSourceTitle.trim();
    const contentTrimmed = newSourceContent.trim();
    if (titleTrimmed && contentTrimmed) {
      onAddSource(selectedSubjectId, titleTrimmed, contentTrimmed);
      setNewSourceTitle("");
      setNewSourceContent("");
      setShowSourcesForm(false);
    }
  };

  const handleExportChat = () => {
    if (messages.length === 0) return;
    const headerStr = `# Study Partner Chat Transcript\nSubject: ${activeSubjectName}\nDate: ${new Date().toLocaleDateString()}\n\n`;
    const historyStr = messages.map(m => m.role === 'user' ? `### 👤 Student:\n${m.content}\n` : `### 🤖 Study Partner:\n${m.content}\n`).join("\n---\n\n");
    const blob = new Blob([headerStr + historyStr], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `study_partner_chat_${activeSubjectName.toLowerCase().replace(/\s+/g, "_")}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 1. Q&A Tutor Chat Function
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = inputVal.trim();
    if (!trimmedInput || chatLoading) return;

    setErrorMsg(null);

    // Dynamic Client-side Command Router (Frenzy Mode!)
    if (trimmedInput.startsWith("/")) {
      const parts = trimmedInput.slice(1).split(" ");
      const cmd = parts[0].toLowerCase();
      const args = parts.slice(1).join(" ");
      
      let replyContent = "";
      const padNum = (n: number) => String(n).padStart(2, '0');

      if (cmd === "help" || cmd === "commands") {
        replyContent = `### 🛠️ AI Companion Chat Commands
Here is a list of interactive shortcuts you can run directly from the chat:

*   \`/help\` or \`/commands\`: Show this help directory.
*   \`/studytime\`: View a beautiful breakdown chart of study duration by subject.
*   \`/history\`: Visualize your study habits over the last 7 days.
*   \`/stats\` or \`/streak\`: View comprehensive study statistics, milestones, and streaks.
*   \`/topics\` or \`/sources\`: Examine a list of academic subjects and custom sources.
*   \`/joke\`: Get a nerdy math, science, or productivity joke.
*   \`/quicknote [optional text]\`: View or append to your notebook quick notes instantly!
*   \`/theme [minimalist|mac|minecraft|nether|end]\`: Set the visual atmosphere of the workspace!
*   \`/dark [on|off]\`: Toggle eye-safe dark mode.
*   \`/camera [on|off]\`: Enable or disable the Study Camera (which auto-pauses/resumes the study block!).
*   \`/timer [start|pause|reset]\`: Remotely control your study focus block.
*   \`/go [dashboard|ai|stats|notebook]\`: Navigate between different website features instantly.
*   \`/save\` or \`/export\`: Download a Markdown chat transcript of this active study partner session!
*   \`/clear\`: Reset the conversation history.

*Type any of these commands to trigger instant, dynamic visual feedback and workspace control!*`;
      } else if (cmd === "clear") {
        setMessages([
          {
            role: "model",
            content: `Chat history cleared! I am your Study Partner for **${activeSubjectName}**. What topic are we reviewing next?`
          }
        ]);
        if (selectedSubjectId) {
          localStorage.removeItem("st_chat_messages_" + selectedSubjectId);
        }
        setInputVal("");
        return;
      } else if (cmd === "save" || cmd === "export") {
        handleExportChat();
        replyContent = `### 📥 Chat Transcript Exported!
Your full chat transcript with your Study Partner for **${activeSubjectName}** has been downloaded as a beautiful Markdown document! Check your browser downloads directory.`;
      } else if (cmd === "theme" || cmd === "style") {
        if (!onSetTheme) {
          replyContent = `⚠️ Theme controller is currently inactive.`;
        } else {
          const targetTheme = args.trim().toLowerCase();
          if (targetTheme.includes("min") || targetTheme.includes("clean")) {
            onSetTheme("minimalist");
            replyContent = `🎨 **Theme changed to Minimalist!** Enjoy a super clean, distaction-free learning dashboard.`;
          } else if (targetTheme.includes("mac") || targetTheme.includes("apple") || targetTheme.includes("os")) {
            onSetTheme("mac");
            replyContent = `🎨 **Theme changed to macOS Slate!** Beautiful widgets, frosted-glass header, and responsive dock action.`;
          } else if (targetTheme.includes("mine") || targetTheme.includes("craft") || targetTheme === "block") {
            onSetTheme("minecraft");
            replyContent = `🎨 **Theme changed to Minecraft Overworld!** Blocky retro styling, pixelated icons, and vintage fonts active.`;
          } else if (targetTheme.includes("nether") || targetTheme.includes("hell") || targetTheme.includes("red")) {
            onSetTheme("minecraft_nether");
            replyContent = `🎨 **Theme changed to Minecraft Nether!** Immersive brimstone red environment loaded.`;
          } else if (targetTheme.includes("end") || targetTheme.includes("purple") || targetTheme.includes("dragon")) {
            onSetTheme("minecraft_end");
            replyContent = `🎨 **Theme changed to Minecraft End Dimension!** Eerie obsidian purple workspace initialized.`;
          } else {
            replyContent = `⚠️ **Invalid Theme.** Please choose one of: \`/theme minimalist\`, \`/theme mac\`, \`/theme minecraft\`, \`/theme nether\`, \`/theme end\`.`;
          }
        }
      } else if (cmd === "dark" || cmd === "darkmode") {
        if (!onSetDarkMode) {
          replyContent = `⚠️ Dark mode controller is currently inactive.`;
        } else {
          const option = args.trim().toLowerCase();
          if (option === "on" || option === "true" || option === "enable") {
            onSetDarkMode(true);
            replyContent = `🌗 **Dark Mode Enabled.** Relax your eyes and focus on the screen.`;
          } else if (option === "off" || option === "false" || option === "disable") {
            onSetDarkMode(false);
            replyContent = `🌗 **Light Mode Enabled.** Crisp contrast and high visibility activated.`;
          } else {
            if (isDarkMode !== undefined) {
              onSetDarkMode(!isDarkMode);
              replyContent = `🌗 **Dark Mode Toggled!** Now set to **${!isDarkMode ? "Enabled" : "Disabled"}**.`;
            } else {
              replyContent = `⚠️ Specify \`/dark on\` or \`/dark off\`.`;
            }
          }
        }
      } else if (cmd === "camera" || cmd === "cam") {
        if (!onSetCameraDetection) {
          replyContent = `⚠️ Camera detection controller is currently inactive.`;
        } else {
          const option = args.trim().toLowerCase();
          if (option === "on" || option === "true" || option === "enable") {
            onSetCameraDetection(true);
            // Resume timer if exists and running
            if (syncedTimer && syncedTimer.state !== "running") {
              syncedTimer.startTimer();
            }
            replyContent = `📷 **Study Camera Active.** We'll track your attendance and ensure focus. Timer resumed automatically!`;
          } else if (option === "off" || option === "false" || option === "disable") {
            onSetCameraDetection(false);
            // Pause timer if exists
            if (syncedTimer && syncedTimer.state === "running") {
              syncedTimer.pauseTimer();
            }
            replyContent = `📷 **Study Camera Deactivated.** Privacy mode active. Focus timer paused safely!`;
          } else {
            const next = !enableCameraDetection;
            onSetCameraDetection(next);
            if (syncedTimer) {
              if (next && syncedTimer.state !== "running") syncedTimer.startTimer();
              if (!next && syncedTimer.state === "running") syncedTimer.pauseTimer();
            }
            replyContent = `📷 **Study Camera Toggled.** Attendance tracking is now **${next ? "Enabled" : "Disabled"}**. Focus timer synced!`;
          }
        }
      } else if (cmd === "timer" || cmd === "focus") {
        if (!syncedTimer) {
          replyContent = `⚠️ Focus study timer is currently offline or uninitialized.`;
        } else {
          const option = args.trim().toLowerCase();
          if (option === "start" || option === "resume" || option === "go" || option === "play") {
            syncedTimer.startTimer();
            replyContent = `⏱️ **Focus Timer Started!** Keep up the fantastic mental concentration block!`;
          } else if (option === "pause" || option === "stop" || option === "hold") {
            syncedTimer.pauseTimer();
            replyContent = `⏱️ **Focus Timer Paused.** Deep breath, write down quick notes, and resume when ready.`;
          } else if (option === "reset" || option === "clear" || option === "restart") {
            syncedTimer.resetTimer();
            replyContent = `⏱️ **Focus Timer Reset!** Focus block set back to starting position.`;
          } else {
            replyContent = `⚠️ Specify \`/timer start\`, \`/timer pause\`, or \`/timer reset\`.`;
          }
        }
      } else if (cmd === "go" || cmd === "tab" || cmd === "nav") {
        if (!onSetActiveTab) {
          replyContent = `⚠️ Page navigation router is currently inactive.`;
        } else {
          const dest = args.trim().toLowerCase();
          if (dest.includes("dash") || dest === "home" || dest === "timer") {
            onSetActiveTab("dashboard");
            replyContent = `✈️ **Redirecting to Focus Dashboard!** Let's get right into our interactive timer, tasks, and camera logs.`;
          } else if (dest.includes("ai") || dest === "partner" || dest === "tutor" || dest === "chat") {
            onSetActiveTab("ai");
            replyContent = `✈️ **You are already on the AI Study Partner panel!** Ask questions or review syntheses here.`;
          } else if (dest.includes("stat") || dest === "analytics" || dest === "history" || dest === "charts") {
            onSetActiveTab("stats");
            replyContent = `✈️ **Redirecting to Statistics View!** Explore your completed study velocity, subject focus durations, and milestones.`;
          } else if (dest.includes("notebook") || dest === "source" || dest === "notes" || dest === "materials") {
            onSetActiveTab("notebook");
            replyContent = `✈️ **Redirecting to Notebook Materials!** Manage your academic topics, source files, and customized learning materials.`;
          } else {
            replyContent = `⚠️ **Unknown destination.** Try \`/go dashboard\`, \`/go stats\`, or \`/go notebook\`.`;
          }
        }
      } else if (cmd === "studytime") {
        const sessionsList = sessions || [];
        const durationBySubject: { [key: string]: number } = {};
        
        sessionsList.forEach(session => {
          if (session.subjectId) {
            durationBySubject[session.subjectId] = (durationBySubject[session.subjectId] || 0) + session.duration;
          }
        });
        
        const chartData = subjects.map((subj) => {
          const secs = durationBySubject[subj.id] || 0;
          const mins = Math.round(secs / 60);
          return {
            label: subj.name,
            value: mins,
            color: subj.color || undefined
          };
        }).filter(item => item.value > 0);
        
        if (chartData.length === 0) {
          replyContent = `### 📊 Study Time Analysis
No study sessions have been completed yet! Go start a session with the study timer to populate this graph!`;
        } else {
          const jsonString = JSON.stringify({
            type: "donut",
            title: "Study Focus Distribution (Minutes)",
            xAxis: "Subject",
            yAxis: "Minutes",
            data: chartData
          }, null, 2);
          
          replyContent = `### 📊 Study Focus Distribution
Here is a breakdown of your study focus per subject (in minutes):

\`\`\`chart
${jsonString}
\`\`\`

You have spent a total of **${Math.round(sessionsList.reduce((acc, s) => acc + s.duration, 0) / 60)} minutes** studying across **${chartData.length} active subject(s)**!`;
        }
      } else if (cmd === "history") {
        const sessionsList = sessions || [];
        const days = 7;
        const historyData: { label: string; value: number }[] = [];
        
        for (let i = days - 1; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const dateStr = `${d.getFullYear()}-${padNum(d.getMonth() + 1)}-${padNum(d.getDate())}`;
          
          const daySecs = sessionsList
            .filter(s => s.date === dateStr)
            .reduce((sum, s) => sum + s.duration, 0);
          const dayMins = Math.round(daySecs / 60);
          
          const monthLabel = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
          historyData.push({
            label: monthLabel,
            value: dayMins
          });
        }
        
        const jsonString = JSON.stringify({
          type: "area",
          title: "7-Day Study Velocity (Minutes)",
          xAxis: "Day",
          yAxis: "Minutes",
          data: historyData.map((item) => ({ ...item, color: "#3b82f6" }))
        }, null, 2);
        
        replyContent = `### 📈 7-Day Study Velocity
Here is your study time chart for the past week:

\`\`\`chart
${jsonString}
\`\`\`

Regular daily studying helps build strong neuro-connections and long-term memory. Keep it up!`;
      } else if (cmd === "stats" || cmd === "streak") {
        const sessionsList = sessions || [];
        const totalSecs = sessionsList.reduce((sum, s) => sum + s.duration, 0);
        const totalMins = Math.round(totalSecs / 60);
        const totalHrs = (totalSecs / 3600).toFixed(1);
        
        const calculateStreak = (sess: StudySession[]): number => {
          if (!sess || sess.length === 0) return 0;
          
          const studyDates = new Set<string>();
          sess.forEach(s => {
            if (s && typeof s.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.date)) {
              studyDates.add(s.date);
            }
          });
          
          if (studyDates.size === 0) return 0;
          
          let streak = 0;
          const checkDate = new Date();
          
          const getLocalDateStr = (date: Date) => {
            const y = date.getFullYear();
            const m = date.getMonth() + 1;
            const d = date.getDate();
            if (isNaN(y) || isNaN(m) || isNaN(d)) return "";
            return `${y}-${padNum(m)}-${padNum(d)}`;
          };
          
          let dateStr = getLocalDateStr(checkDate);
          if (!dateStr) return 0;
          
          if (!studyDates.has(dateStr)) {
            checkDate.setDate(checkDate.getDate() - 1);
            dateStr = getLocalDateStr(checkDate);
          }
          
          let safetyCounter = 0;
          const maxDays = Math.min(studyDates.size + 1, 365);
          
          while (dateStr && studyDates.has(dateStr) && safetyCounter < maxDays) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
            dateStr = getLocalDateStr(checkDate);
            safetyCounter++;
          }
          return streak;
        };
        const streakValue = calculateStreak(sessionsList);
        const avgSessionMins = sessionsList.length > 0 
          ? Math.round(totalMins / sessionsList.length) 
          : 0;

        const jsonString = JSON.stringify({
          type: "gauge",
          title: "Current Day Streak Progress",
          data: [{ label: "Days Active", value: Math.min(streakValue * 10, 100), color: "#10b981" }]
        }, null, 2);

        replyContent = `### 🏆 Academic Stats & Performance
*   **Total Time Studied:** ${totalMins} minutes (~${totalHrs} hours)
*   **Study Sessions Logged:** ${sessionsList.length} sessions
*   **Average Session Duration:** ${avgSessionMins} minutes
*   **Current Streak:** 🔥 **${streakValue} days** in a row!

\`\`\`chart
${jsonString}
\`\`\`

*Consistent study practice is the secret to mastering any topic! Keep going!*`;
      } else if (cmd === "topics" || cmd === "sources") {
        const totalSources = notebookSources.length;
        const sourceCountsBySubject: { [key: string]: number } = {};
        notebookSources.forEach(s => {
          sourceCountsBySubject[s.subjectId] = (sourceCountsBySubject[s.subjectId] || 0) + 1;
        });

        const chartData = subjects.map((subj) => {
          const count = sourceCountsBySubject[subj.id] || 0;
          return {
            label: subj.name,
            value: count,
            color: subj.color || undefined
          };
        });

        const jsonString = JSON.stringify({
          type: "bar",
          title: "Notebook Materials by Topic",
          xAxis: "Subject",
          yAxis: "Sources",
          data: chartData
        }, null, 2);

        replyContent = `### 📚 Academic Topics & Materials
You have **${subjects.length} academic subject(s)** configured with **${totalSources} total study materials** in your notebook!

\`\`\`chart
${jsonString}
\`\`\`

#### Topic List:
${subjects.map(s => `- **${s.name}**: ${sourceCountsBySubject[s.id] || 0} reference materials`).join("\n")}

Add more reference materials to feed your AI Tutor under the custom source forms!`;
      } else if (cmd === "joke") {
        const jokes = [
          "Why did the student wear glasses in math class? To improve division! 🤓",
          "There are three kinds of people in this world. Those who can count, and those who can't! 🧮",
          "Why was the fraction apprehensive about marrying the decimal? Because she would have to convert! 💍",
          "What did the triangle say to the circle? 'You are pointless!' 🔺",
          "Why did the computer go to school? To improve its web-sites! 💻",
          "Why is the obtuse triangle always so frustrated? Because it is never right! 📐",
          "Are monsters good at math? Not unless you count Dracula! 🧛‍♂️",
          "What did the student say to the clock on the wall? 'Don't worry, I'm just passing time!' ⏰",
          "Parallel lines have so much in common. It’s a shame they’ll never meet. 🛣️",
          "Why was the algebra teacher so frustrated? Because they spent all day looking for their X and didn't know Y! 🔍"
        ];
        const randomJoke = jokes[Math.floor(Math.random() * jokes.length)];
        replyContent = `### 🧠 Study Break Joke!
Here's a quick nerdy break joke:

> *${randomJoke}*

Remember to take dynamic short breaks to keep your cognitive capacity high!`;
      } else if (cmd === "quicknote") {
        if (!onUpdateQuickNote) {
          replyContent = `### 📝 Quick Note
Notebook Quick Notes interface is not active in this view.`;
        } else if (args.trim() === "") {
          replyContent = `### 📝 Notebook Quick Notes
Current Quick Note Content:
> ${quickNote ? quickNote : "*No notes written yet. Add some content!*"}

To append text, use: \`/quicknote [your note text]\``;
        } else {
          const updated = quickNote ? `${quickNote}\n${args}` : args;
          onUpdateQuickNote(updated);
          replyContent = `### 📝 Quick Note Updated!
Appended to your Notebook Quick Notes:
> *"${args}"*

Your AI Companion has instant access to this quick note information!`;
        }
      } else {
        replyContent = `⚠️ **Unknown command \`/${cmd}\`**
Type \`/help\` to view all interactive chat shortcuts.`;
      }

      setMessages(prev => [
        ...prev,
        { role: "user", content: trimmedInput },
        { role: "model", content: replyContent }
      ]);
      setInputVal("");
      return;
    }

    const userMessage: Message = { role: "user", content: trimmedInput };
    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    setInputVal("");
    setChatLoading(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updatedMessages,
          subjectName: activeSubjectName,
          sources: promptSources
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Could not connect to Gemini API.");
      }

      const data = await response.json();
      setMessages(prev => [...prev, { role: "model", content: data.text }]);
    } catch (err: any) {
      console.error("Chat error:", err);
      setErrorMsg(err.message || "An unexpected issue occurred while chatting.");
    } finally {
      setChatLoading(false);
    }
  };

  // 2. Synthesize Study Guide overview
  const handleSynthesizeGuide = async () => {
    setGuideLoading(true);
    setErrorMsg(null);
    try {
      const response = await fetch("/api/ai/notebook/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectName: activeSubjectName,
          sources: promptSources
        })
      });

      if (!response.ok) throw new Error("Could not compute guide summary.");
      const data = await response.json();
      setSynthesizedGuide(data.text);
    } catch (err: any) {
      setErrorMsg(err.message || "Could not generate Study Guide.");
    } finally {
      setGuideLoading(false);
    }
  };

  // 3. Generate Evaluation Multiple Choice Quiz
  const handleSynthesizeQuiz = async () => {
    setQuizLoading(true);
    setErrorMsg(null);
    setQuizQuestions([]);
    setCurrentQuizIdx(0);
    setQuizAnswered(false);
    setSelectedOptionIdx(null);
    setQuizScore(0);

    try {
      const response = await fetch("/api/ai/notebook/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectName: activeSubjectName,
          sources: promptSources
        })
      });

      if (!response.ok) throw new Error("Could not fetch quiz parameters.");
      const questions = await response.json();
      if (Array.isArray(questions)) {
        setQuizQuestions(questions);
      } else {
        throw new Error("Unable to parse a structured Quiz from the AI response.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Could not generate Practice Quiz. Try again.");
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSelectOption = (idx: number) => {
    if (quizAnswered) return;
    setSelectedOptionIdx(idx);
  };

  const handleSubmitAnswer = () => {
    if (selectedOptionIdx === null || quizAnswered) return;
    setQuizAnswered(true);
    const correctIdx = quizQuestions[currentQuizIdx].correctAnswerIndex;
    if (selectedOptionIdx === correctIdx) {
      setQuizScore(prev => prev + 1);
    }
  };

  const handleNextQuizQuestion = () => {
    setSelectedOptionIdx(null);
    setQuizAnswered(false);
    setCurrentQuizIdx(prev => prev + 1);
  };

  // 4. Generate Flashcards active recall card pack
  const handleSynthesizeFlashcards = async () => {
    setFlashcardLoading(true);
    setErrorMsg(null);
    setFlashcards([]);
    setCurrentCardIdx(0);
    setCardFlipped(false);

    try {
      const response = await fetch("/api/ai/notebook/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectName: activeSubjectName,
          sources: promptSources
        })
      });

      if (!response.ok) throw new Error("Could not retrieve flashcard deck.");
      const deck = await response.json();
      if (Array.isArray(deck)) {
        setFlashcards(deck);
      } else {
        throw new Error("Invalid deck configuration returned.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to create dynamic flashcard set.");
    } finally {
      setFlashcardLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Subject Controller Row */}
      <div className={`p-4 ${isMinecraft ? 'mc-card' : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4'}`}>
        <div className="flex items-center gap-2">
          <Sparkles className="text-emerald-500 shrink-0" size={18} />
          <div>
            <h4 className={`text-sm font-bold ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-850 dark:text-slate-100'}`}>
              🧠 Select Study Subject Focus
            </h4>
            <p className="text-[10px] text-slate-400">Lock the AI Companion scope to support your customized target area</p>
          </div>
        </div>

        <select
          value={selectedSubjectId}
          onChange={(e) => setSelectedSubjectId(e.target.value)}
          className={`outline-none min-w-[200px] cursor-pointer ${
            isMinecraft 
              ? 'mc-card p-1 text-xs text-black dark:text-white font-mono' 
              : 'bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 text-slate-700 dark:text-slate-350 px-3.5 py-1.5 text-xs rounded-xl focus:border-emerald-500'
          }`}
        >
          {subjects.map(sub => (
            <option key={sub.id} value={sub.id}>
              📚 {sub.name}
            </option>
          ))}
          <option value="">🏫 General Academic Support</option>
        </select>
      </div>

      {/* Main Grid: Left side Notebook Sources, Right side AI dynamic layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Notebook context/Reference files */}
        <div className="lg:col-span-4 space-y-4">
          <div className={cardClass}>
            {siteTheme === 'mac' && (
              <div className="flex gap-1.5 pb-2">
                <span className="w-3 h-3 rounded-full bg-[#ff5f56]" />
                <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
                <span className="w-3 h-3 rounded-full bg-[#27c93f]" />
              </div>
            )}
            
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[9px] font-bold tracking-wider uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                  NotebookLM Source Area
                </span>
                <h4 className={`text-xs font-bold leading-none ${isMinecraft ? 'text-black dark:text-white font-mono' : 'text-slate-800 dark:text-slate-200'}`}>
                  📖 Relevant Study Sources ({subjectSources.length})
                </h4>
              </div>
              <button
                onClick={() => setShowSourcesForm(!showSourcesForm)}
                className={`w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer ${
                  isMinecraft ? 'mc-btn' : 'hover:bg-slate-100 dark:hover:bg-slate-950 border border-slate-150 dark:border-slate-800 text-slate-500'
                }`}
                title="Attach new learning source material"
              >
                <Plus size={14} />
              </button>
            </div>

            <p className="text-[10px] text-slate-400 leading-normal">
              Inject custom textbook chapters, notes, or essays under this topic. The AI uses these attached sources to construct study guide files, draft quizzes, and customize chat tutors.
            </p>

            {showSourcesForm && (
              <motion.form 
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleAddSourceSubmit} 
                className="p-3 bg-slate-50 dark:bg-slate-950/20 border border-slate-150 dark:border-slate-850 rounded-2xl space-y-2.5"
              >
                <input
                  type="text"
                  placeholder="Source Title (e.g., Photosynthesis Chapter)"
                  value={newSourceTitle}
                  onChange={(e) => setNewSourceTitle(e.target.value.slice(0, 40))}
                  required
                  className={inputClass}
                />
                <textarea
                  placeholder="Paste raw textbook text, lecture slides content, or personal study logs here..."
                  value={newSourceContent}
                  onChange={(e) => setNewSourceContent(e.target.value)}
                  required
                  rows={5}
                  className={`${inputClass} font-sans leading-relaxed`}
                />
                <div className="flex gap-2">
                  <button type="submit" className={btnClass}>Save Material</button>
                  <button 
                    type="button" 
                    onClick={() => setShowSourcesForm(false)}
                    className="flex-1 py-1 px-3 text-xs border border-slate-200 dark:border-slate-800 text-slate-500 rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              </motion.form>
            )}

            <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
              {subjectSources.map((source) => (
                <div 
                  key={source.id} 
                  className={`p-2.5 text-xs flex gap-2 justify-between items-start ${
                    isMinecraft 
                      ? 'border-2 border-black bg-slate-200 text-black dark:bg-[#342a22] dark:text-[#dfdfdf] font-mono' 
                      : 'bg-slate-50 dark:bg-slate-950/30 border border-slate-150/40 dark:border-slate-850/50 rounded-xl'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold mb-0.5 text-slate-800 dark:text-slate-200 text-[11px]">
                      <FileText size={11} className="text-slate-400 shrink-0" />
                      <span className="truncate">{source.title}</span>
                    </div>
                    <p className="text-[9px] text-slate-400 truncate tracking-wide">
                      {source.content.slice(0, 80)}...
                    </p>
                  </div>
                  <button
                    onClick={() => onDeleteSource(source.id)}
                    className="text-slate-405 hover:text-red-500 transition cursor-pointer"
                    title="Remove study material source"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}

              {subjectSources.length === 0 && (
                <div className="text-center py-6 border border-dashed border-slate-200 dark:border-slate-850 rounded-xl text-slate-400 text-xs">
                  <BookOpen size={18} className="mx-auto mb-1 opacity-40 text-emerald-500 animate-pulse" />
                  <p className="text-[10px]">No active materials uploaded yet.</p>
                </div>
              )}
            </div>

            {/* Quick Notes section in notebooks */}
            <div className={`p-4 mt-6 ${
              isMinecraft 
                ? 'border-2 border-black bg-amber-50 text-black font-mono' 
                : 'bg-indigo-50/50 dark:bg-indigo-950/25 border border-indigo-100/40 dark:border-indigo-900/40 rounded-2xl'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <h5 className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isMinecraft ? 'text-black' : 'text-indigo-900 dark:text-indigo-200'
                }`}>
                  🗒️ Notebook Quick Notes
                </h5>
                <span className={`text-[9px] ${
                  isMinecraft ? 'text-stone-500' : 'text-slate-400 dark:text-slate-500'
                }`}>
                  Autosaved
                </span>
              </div>
              <textarea
                value={quickNote}
                onChange={(e) => onUpdateQuickNote?.(e.target.value)}
                placeholder="Type general study ideas, formulas, or sudden flashes of inspiration here..."
                rows={3}
                className={isMinecraft 
                  ? 'w-full bg-white text-black text-xs font-mono p-2 border-2 border-black outline-none resize-none'
                  : 'w-full bg-white dark:bg-slate-950/60 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 rounded-xl px-3 py-2 border border-indigo-150 dark:border-indigo-950/60 outline-none focus:border-indigo-500 resize-none shadow-inner'
                }
              />
              <p className="text-[9px] text-slate-400 mt-1.5">
                These notes synchronize in real-time with your Floating Note and the bottom of your Focus Timer.
              </p>
            </div>

          </div>
        </div>

        {/* AI Learning suite UI panel */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex border-b border-slate-150 dark:border-slate-850 gap-2 overflow-x-auto pb-1">
            {[
              { id: "chat", label: "🗣 Interactive Tutor", icon: BookOpen },
              { id: "guide", label: "📘 Synthesis Guide", icon: FileText },
              { id: "quiz", label: "❓ Study Quiz", icon: HelpCircle },
              { id: "flashcard", label: "🃏 recall Flashcards", icon: Layers }
            ].map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  onClick={() => {
                    setActiveTool(tool.id as any);
                    setErrorMsg(null);
                  }}
                  className={tabBtnClass(active)}
                >
                  <span className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <Icon size={12} />
                    {tool.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* AI Output Panels block */}
          <div className={`${cardClass} h-[560px] flex flex-col justify-between min-h-0`}>
            {siteTheme === 'mac' && (
              <div className="flex gap-1.5 pb-2">
                <span className="w-3 h-3 rounded-full bg-[#ff5f56]" />
                <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
                <span className="w-3 h-3 rounded-full bg-[#27c93f]" />
              </div>
            )}

            {/* Error Indicator */}
            {errorMsg && (
              <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 text-red-550 dark:text-red-400 text-xs rounded-2xl flex gap-2.5 items-start mb-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">AI Operation Error</p>
                  <p className="mt-0.5 leading-relaxed">{errorMsg}</p>
                </div>
              </div>
            )}

            <div className="flex-1 flex flex-col justify-between min-h-0">
              
              {/* INTERACTIVE STUDY TUTOR */}
              {activeTool === "chat" && (
                <div className="flex-1 flex flex-col justify-between h-full min-h-0">
                  {/* Subtle Action Utilities Bar */}
                  <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b border-slate-150/40 dark:border-slate-850/60 text-[10px]">
                    <span className="text-slate-400 font-medium shrink-0">Subject: <strong className="text-emerald-500 font-bold">{activeSubjectName}</strong></span>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <button
                        onClick={handleExportChat}
                        disabled={messages.length === 0}
                        className="flex items-center gap-1 text-slate-500 hover:text-emerald-550 dark:text-slate-400 dark:hover:text-emerald-400 disabled:opacity-40 transition cursor-pointer"
                        title="Download Markdown conversation history"
                      >
                        <Download size={10} />
                        <span>Save Chat</span>
                      </button>
                      <span className="text-slate-200 dark:text-slate-800">|</span>
                      <button
                        onClick={() => {
                          if (confirm("Are you sure you want to clear your conversation history for this subject?")) {
                            setMessages([
                              {
                                role: "model",
                                content: `Chat history cleared! I am your Study Partner for **${activeSubjectName}**. What topic are we reviewing next?`
                              }
                            ]);
                            if (selectedSubjectId) {
                              localStorage.removeItem("st_chat_messages_" + selectedSubjectId);
                            }
                          }
                        }}
                        className="flex items-center gap-1 text-slate-500 hover:text-red-500 dark:text-slate-400 dark:hover:text-red-400 transition cursor-pointer"
                        title="Clear conversation"
                      >
                        <Trash2 size={10} />
                        <span>Clear</span>
                      </button>
                      <span className="text-slate-200 dark:text-slate-800">|</span>
                      <button
                        onClick={() => {
                          setInputVal("/help");
                        }}
                        className="flex items-center gap-1 text-slate-500 hover:text-blue-500 dark:text-slate-400 dark:hover:text-blue-400 transition cursor-pointer"
                        title="View list of available companion commands"
                      >
                        <Sparkles size={10} />
                        <span>Commands</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 h-0 overflow-y-auto space-y-3.5 mb-4 pr-1 scrollbar-thin">
                    {messages.map((m, idx) => (
                      <div 
                        key={idx} 
                        className={`flex gap-2 items-start ${m.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        {m.role !== "user" && (
                          <div className={`w-6 h-6 flex-shrink-0 rounded-full border overflow-hidden bg-white ${isMinecraft ? 'border-black border-2' : 'border-slate-200'}`}>
                            <img 
                              src={chatbotLogo} 
                              alt="Companion" 
                              className="w-full h-full object-contain [image-rendering:pixelated]" 
                              referrerPolicy="no-referrer" 
                            />
                          </div>
                        )}
                        <div className={`max-w-[85%] text-xs scale-98 rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                          m.role === "user"
                            ? isMinecraft
                              ? 'border-2 border-black bg-emerald-700 text-white font-mono'
                              : 'bg-emerald-600 dark:bg-emerald-700 text-white font-semibold'
                            : isMinecraft
                              ? 'border-2 border-black bg-[#cfcfcf] text-black dark:bg-[#3d3d3d] dark:text-[#dfdfdf] font-mono'
                              : 'bg-slate-50 dark:bg-slate-950/60 border border-slate-150/40 dark:border-slate-850/40 text-slate-800 dark:text-slate-100'
                        }`}>
                          <MarkdownRenderer content={m.content} isUser={m.role === "user"} siteTheme={siteTheme} />
                        </div>
                      </div>
                    ))}

                    {chatLoading && (
                      <div className="flex justify-start gap-2 items-center">
                        <div className={`w-6 h-6 flex-shrink-0 rounded-full border overflow-hidden bg-white flex items-center justify-center ${isMinecraft ? 'border-black border-2' : 'border-slate-150'}`}>
                          <img 
                            src={chatbotLogo} 
                            alt="Companion" 
                            className="w-full h-full object-contain [image-rendering:pixelated]" 
                            referrerPolicy="no-referrer" 
                          />
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-150/40 dark:border-slate-850/40 rounded-2xl px-3.5 py-2 text-xs flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
                          <RefreshCw size={12} className="animate-spin text-emerald-500" />
                          <span>Gemini Tutor thinking... (restricted topic of {activeSubjectName})</span>
                        </div>
                      </div>
                    )}
                    <div ref={chatBottomRef} />
                  </div>

                  <form onSubmit={handleSendChatMessage} className="flex gap-2">
                    <input
                      type="text"
                      placeholder={`Ask me any homework/concept regarding ${activeSubjectName}...`}
                      value={inputVal}
                      onChange={(e) => setInputVal(e.target.value)}
                      className={inputClass}
                      disabled={chatLoading}
                    />
                    <button 
                      type="submit" 
                      disabled={chatLoading || !inputVal.trim()} 
                      className={`${btnClass} px-4 py-2.5 shrink-0`}
                    >
                      <Send size={13} />
                    </button>
                  </form>
                </div>
              )}

              {/* NOTEBOOKLM STUDY GUIDE */}
              {activeTool === "guide" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-850 pb-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        📘 Synthetic Notebook Guide
                      </h4>
                      <p className="text-[10px] text-slate-400">Synthesizes key concepts and terminology from sources</p>
                    </div>

                    <button
                      onClick={handleSynthesizeGuide}
                      disabled={guideLoading}
                      className={btnClass}
                    >
                      <RefreshCw size={12} className={guideLoading ? "animate-spin" : ""} />
                      {synthesizedGuide ? "Regenerate Overview" : "Synthesize Study Guide"}
                    </button>
                  </div>

                  {guideLoading ? (
                    <div className="py-20 text-center space-y-3">
                      <RefreshCw size={24} className="animate-spin text-emerald-500 mx-auto" />
                      <p className="text-xs text-slate-500 dark:text-slate-400 animate-pulse font-medium">Synthesizing reference notes, materials, and concepts...</p>
                    </div>
                  ) : synthesizedGuide ? (
                    <div className="text-xs text-slate-850 dark:text-slate-200 prose dark:prose-invert max-w-none max-h-[350px] overflow-y-auto border border-slate-100 dark:border-slate-850 rounded-2xl p-4 bg-slate-50/50 dark:bg-slate-950/25 leading-relaxed overflow-x-hidden scrollbar-thin">
                      <MarkdownRenderer content={synthesizedGuide} siteTheme={siteTheme} />
                    </div>
                  ) : (
                    <div className="py-12 text-center text-slate-400 border border-dashed border-slate-150 dark:border-slate-850 rounded-2xl space-y-2">
                      <HelpCircle size={28} className="mx-auto text-slate-300 dark:text-slate-700 animate-bounce" />
                      <p className="text-xs">No Guide synthesized yet for {activeSubjectName}.</p>
                      <button onClick={handleSynthesizeGuide} className="text-xs font-bold text-emerald-500 hover:underline">
                        Synthesize Now →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* EXAM QUIZ */}
              {activeTool === "quiz" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-850 pb-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        ❓ Interactive Knowledge Quiz
                      </h4>
                      <p className="text-[10px] text-slate-400">5 conceptually testing quiz items based on topics</p>
                    </div>

                    <button
                      onClick={handleSynthesizeQuiz}
                      disabled={quizLoading}
                      className={btnClass}
                    >
                      <RefreshCw size={12} className={quizLoading ? "animate-spin" : ""} />
                      {quizQuestions.length > 0 ? "Restart Quiz" : "Generate Custom Quiz"}
                    </button>
                  </div>

                  {quizLoading ? (
                    <div className="py-20 text-center space-y-3">
                      <RefreshCw size={24} className="animate-spin text-emerald-500 mx-auto" />
                      <p className="text-xs text-slate-500 dark:text-slate-400 animate-pulse font-medium">Drafting multi-choice conceptually rigorous questions...</p>
                    </div>
                  ) : quizQuestions.length > 0 ? (
                    <div className="space-y-4">
                      {/* Score Tracker */}
                      <div className="flex justify-between items-center text-xs text-slate-400">
                        <span>Question {currentQuizIdx + 1} of {quizQuestions.length}</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">Score: {quizScore}/{quizQuestions.length}</span>
                      </div>

                      <div className="p-4 bg-slate-50 dark:bg-slate-950/20 border border-slate-150/40 dark:border-slate-850 rounded-2xl space-y-3">
                        <p className="text-xs text-slate-800 dark:text-slate-100 font-bold leading-normal">
                          {quizQuestions[currentQuizIdx].question}
                        </p>

                        <div className="space-y-2">
                          {quizQuestions[currentQuizIdx].options.map((option, oIdx) => {
                            const isSelected = selectedOptionIdx === oIdx;
                            const isCorrect = quizQuestions[currentQuizIdx].correctAnswerIndex === oIdx;
                            
                            let optionClass = "w-full text-left p-3 text-xs leading-normal cursor-pointer rounded-2xl border transition-all duration-150 ";
                            
                            if (quizAnswered) {
                              if (isCorrect) {
                                optionClass += "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold";
                              } else if (isSelected) {
                                optionClass += "bg-red-500/10 border-red-500 text-red-700 dark:text-red-300 font-bold";
                              } else {
                                optionClass += "border-slate-150 dark:border-slate-850 opacity-50";
                              }
                            } else {
                              if (isSelected) {
                                optionClass += "border-emerald-500 bg-emerald-500/5 text-slate-800 dark:text-slate-100 font-semibold shadow-xs";
                              } else {
                                optionClass += "border-slate-150 dark:border-slate-850 bg-white dark:bg-slate-950/40 hover:bg-slate-50 text-slate-650 dark:text-slate-350";
                              }
                            }

                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => handleSelectOption(oIdx)}
                                className={optionClass}
                                disabled={quizAnswered}
                              >
                                {option}
                              </button>
                            );
                          })}
                        </div>

                        {quizAnswered && (
                          <motion.div 
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="p-3 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-slate-100/50 dark:bg-slate-955 text-xs text-slate-600 dark:text-slate-400 leading-normal"
                          >
                            <p className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                              {selectedOptionIdx === quizQuestions[currentQuizIdx].correctAnswerIndex ? (
                                <span className="text-emerald-500 flex items-center gap-1"><CheckCircle size={14} /> Correct answer!</span>
                              ) : (
                                <span className="text-red-500 flex items-center gap-1"><XCircle size={14} /> Incorrect choice!</span>
                              )}
                            </p>
                            <p className="mt-1 leading-relaxed">{quizQuestions[currentQuizIdx].explanation}</p>
                          </motion.div>
                        )}
                      </div>

                      <div className="flex justify-end gap-2">
                        {!quizAnswered ? (
                          <button
                            onClick={handleSubmitAnswer}
                            disabled={selectedOptionIdx === null}
                            className={btnClass}
                          >
                            Confirm Definition Answer
                          </button>
                        ) : currentQuizIdx < quizQuestions.length - 1 ? (
                          <button onClick={handleNextQuizQuestion} className={btnClass}>
                            Next Question <ChevronRight size={13} />
                          </button>
                        ) : (
                          <div className="text-center w-full p-2 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-800 rounded-2xl flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">🎉 Congratulations! Completed quiz score: {quizScore}/5</span>
                            <button onClick={handleSynthesizeQuiz} className="text-xs font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-250 hover:bg-emerald-100/10 px-3 py-1.5 rounded-xl">Try New Quiz</button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-slate-400 border border-dashed border-slate-150 dark:border-slate-850 rounded-2xl space-y-2">
                      <QuizIcon size={28} className="mx-auto text-slate-300 dark:text-slate-700" />
                      <p className="text-xs">No active Quiz synthesized yet for topic {activeSubjectName}.</p>
                      <button onClick={handleSynthesizeQuiz} className="text-xs font-bold text-emerald-500 hover:underline">
                        Generate MCQ Quiz Now →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* FLASHCARDS RECALL */}
              {activeTool === "flashcard" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-850 pb-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        🃏 Recall Flashcard Pack
                      </h4>
                      <p className="text-[10px] text-slate-400">8 active-recall card prompts with visual flips</p>
                    </div>

                    <button
                      onClick={handleSynthesizeFlashcards}
                      disabled={flashcardLoading}
                      className={btnClass}
                    >
                      <RefreshCw size={12} className={flashcardLoading ? "animate-spin" : ""} />
                      {flashcards.length > 0 ? "Resynthesize Cards" : "synthesize Flashcards"}
                    </button>
                  </div>

                  {flashcardLoading ? (
                    <div className="py-20 text-center space-y-3">
                      <RefreshCw size={24} className="animate-spin text-emerald-500 mx-auto" />
                      <p className="text-xs text-slate-500 dark:text-slate-400 animate-pulse font-medium">Formulating definition cards for retrieval practice...</p>
                    </div>
                  ) : flashcards.length > 0 ? (
                    <div className="space-y-4 flex flex-col items-center">
                      <div className="text-xs text-slate-400 w-full flex justify-between max-w-sm">
                        <span>Card {currentCardIdx + 1} of {flashcards.length}</span>
                        <span>Click card to reveal standard answers</span>
                      </div>

                      {/* Interactive Fliping card */}
                      <div 
                        onClick={() => setCardFlipped(!cardFlipped)}
                        className="w-full max-w-sm h-48 cursor-pointer relative perspective-600 rounded-3xl"
                      >
                        <motion.div
                          animate={{ rotateY: cardFlipped ? 180 : 0 }}
                          transition={{ duration: 0.4, ease: "easeInOut" }}
                          style={{ transformStyle: "preserve-3d" }}
                          className={`w-full h-full relative border flex flex-col items-center justify-center text-center p-6 rounded-3xl ${
                            isMinecraft
                              ? 'border-4 border-black bg-stone-200 text-black dark:bg-[#3c291c] dark:text-white font-mono'
                              : 'bg-white dark:bg-slate-950 border-slate-150 dark:border-slate-850 shadow-md'
                          }`}
                        >
                          {/* FRONT SIDE */}
                          <div 
                            style={{ backfaceVisibility: "hidden" }}
                            className="absolute inset-0 flex flex-col justify-between p-6"
                          >
                            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 self-start">Prompt Front</span>
                            <div className="flex-1 flex items-center justify-center">
                              <p className="text-xs font-bold text-slate-850 dark:text-slate-100 uppercase tracking-wide leading-normal">
                                {flashcards[currentCardIdx].front}
                              </p>
                            </div>
                            <span className="text-[9px] text-emerald-600 font-bold self-end shrink-0">Click to flip ↺</span>
                          </div>

                          {/* BACK SIDE */}
                          <div 
                            style={{ 
                              backfaceVisibility: "hidden",
                              transform: "rotateY(180deg)"
                            }}
                            className="absolute inset-0 flex flex-col justify-between p-6 bg-slate-50 dark:bg-slate-900 rounded-3xl"
                          >
                            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 self-start">Definition Back</span>
                            <div className="flex-1 flex items-center justify-center">
                              <p className="text-xs text-slate-700 dark:text-slate-200 leading-normal">
                                {flashcards[currentCardIdx].back}
                              </p>
                            </div>
                            <span className="text-[9px] text-emerald-600 font-bold self-end shrink-0">Click to flip ↺</span>
                          </div>
                        </motion.div>
                      </div>

                      <div className="flex gap-4 w-full justify-center max-w-sm">
                        <button
                          disabled={currentCardIdx === 0}
                          onClick={() => {
                            setCardFlipped(false);
                            setCurrentCardIdx(prev => prev - 1);
                          }}
                          className="flex-1 text-xs font-bold py-2 border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-950 transition cursor-pointer text-slate-600 dark:text-slate-300 disabled:opacity-30"
                        >
                          Previous Card
                        </button>
                        <button
                          disabled={currentCardIdx === flashcards.length - 1}
                          onClick={() => {
                            setCardFlipped(false);
                            setCurrentCardIdx(prev => prev + 1);
                          }}
                          className={`${btnClass} flex-1`}
                        >
                          Next Card <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-slate-400 border border-dashed border-slate-150 dark:border-slate-850 rounded-2xl space-y-2">
                      <Layers size={28} className="mx-auto text-slate-300 dark:text-slate-700" />
                      <p className="text-xs">No active flashcards formulated yet for {activeSubjectName}.</p>
                      <button onClick={handleSynthesizeFlashcards} className="text-xs font-bold text-emerald-500 hover:underline">
                        formulate Flashcards Now →
                      </button>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
