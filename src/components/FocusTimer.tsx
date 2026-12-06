/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { Subject } from "../types";
import { 
  Play, Pause, RotateCcw, Volume2, 
  VolumeX, Maximize2, Minimize2, CheckSquare, 
  Tag, Info, Coffee, RefreshCw, Layers, CameraOff, AlertTriangle
} from "lucide-react";
import { audioEngine } from "../utils/audio";
import { motion, AnimatePresence } from "motion/react";
import { auth, db, handleFirestoreError, OperationType } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { CameraStudyDetector } from "./CameraStudyDetector";
import { showToast } from "./ToastNotification";

const SESSION_ID = Math.random().toString(36).substring(2, 10);

interface FocusTimerProps {
  subjects: Subject[];
  activeSubjectId: string | null;
  onSelectSubject: (id: string | null) => void;
  onSaveSession: (seconds: number, notes: string, task: string, subjectId?: string) => void;
  onTimerSync?: (data: {
    mode: "timer" | "stopwatch" | "pomodoro";
    state: "idle" | "running" | "paused";
    elapsed: number;
    presetSeconds: number;
    pomoPhase: "work" | "break";
    pomoRoundsDone: number;
    limitSeconds: number;
    taskInput: string;
    startTimer: () => void;
    pauseTimer: () => void;
    resetTimer: () => void;
  }) => void;
  quickNote?: string;
  onUpdateQuickNote?: (text: string) => void;
  siteTheme?: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
  enableCameraDetection?: boolean;
}

type TimerMode = "timer" | "stopwatch" | "pomodoro";
type TimerState = "idle" | "running" | "paused";

const PRESETS = [
  { label: "25m (Focus)", seconds: 1500 },
  { label: "50m (Standard)", seconds: 3000 },
  { label: "90m (Mastery)", seconds: 5400 },
  { label: "15m (Short)", seconds: 900 },
  { label: "2h (Extreme)", seconds: 7200 }
];

const AMBIENT_SOUNDS = [
  { id: "off", label: "🔇 Sound Off" },
  { id: "rain", label: "🌧 Rain" },
  { id: "cafe", label: "☕ Café" },
  { id: "forest", label: "🌿 Forest" },
  { id: "white", label: "〰 White Noise" }
] as const;

const MOTIVATIONAL_QUOTES = [
  { quote: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { quote: "Deep work is the superpower of the 21st century.", author: "Cal Newport" },
  { quote: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
  { quote: "Discipline is the bridge between goals and accomplishment.", author: "Jim Rohn" },
  { quote: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
  { quote: "It always seems impossible until it's done.", author: "Nelson Mandela" }
];

const BREAK_TIPS = [
  "Stand up and do a quick body stretch.",
  "Drink a refreshing glass of water.",
  "Look 20 feet away from your screen for 20 seconds to rest your eyes.",
  "Take 5 slow, deep diaphragmatic breaths.",
  "Walk around briefly to get blood flowing."
];

export const FocusTimer: React.FC<FocusTimerProps> = ({
  subjects,
  activeSubjectId,
  onSelectSubject,
  onSaveSession,
  onTimerSync,
  quickNote = "",
  onUpdateQuickNote,
  siteTheme = "minimalist",
  enableCameraDetection = false
}) => {
  const isMinecraft = siteTheme === 'minecraft' || siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end';
  
  // Camera-based student presence state
  const [personStudying, setPersonStudying] = useState<boolean>(true);
  const wentAwayAtRef = useRef<number | null>(null);
  const elapsedAtAwayRef = useRef<number>(0);
  const [cameraAwaySecondsRemaining, setCameraAwaySecondsRemaining] = useState<number>(60);

  // Timer settings
  const [mode, setMode] = useState<TimerMode>(() => {
    return (localStorage.getItem("st_timer_mode") as TimerMode) || "timer";
  });
  const [state, setState] = useState<TimerState>(() => {
    return (localStorage.getItem("st_timer_state") as TimerState) || "idle";
  });
  const [presetSeconds, setPresetSeconds] = useState<number>(() => {
    const saved = localStorage.getItem("st_timer_preset_seconds");
    return saved ? Number(saved) : 1500;
  });

  // Calculate clean initialization data from localStorage to enable solid persistence
  const initialData = (() => {
    const savedState = localStorage.getItem("st_timer_state") || "idle";
    const elap = Number(localStorage.getItem("st_timer_elapsed") || "0");
    const base = Number(localStorage.getItem("st_timer_base") || "0");
    const runStartedAt = localStorage.getItem("st_timer_run_started_at");

    if (savedState === "running" && runStartedAt) {
      const runTime = Number(runStartedAt);
      const diff = Math.max(0, Math.floor((Date.now() - runTime) / 1000));
      return {
        elapsed: base + diff,
        base: base,
        runStartedAt: runTime
      };
    }
    return {
      elapsed: elap,
      base: savedState === "paused" ? elap : 0,
      runStartedAt: null
    };
  })();

  const [elapsed, setElapsed] = useState<number>(initialData.elapsed);
  const [taskInput, setTaskInput] = useState<string>(() => {
    return localStorage.getItem("st_timer_task_input") || "";
  });
  const [ambientSound, setAmbientSound] = useState<'off' | 'white' | 'rain' | 'cafe' | 'forest'>(() => {
    return (localStorage.getItem("st_timer_ambient_sound") as any) || "off";
  });

  const [notificationSound, setNotificationSound] = useState<string>(() => {
    return localStorage.getItem("st_timer_notification_sound") || "chime";
  });
  const [notificationVolume, setNotificationVolume] = useState<number>(() => {
    return Number(localStorage.getItem("st_timer_notification_volume") || "70");
  });

  // Pomodoro status
  const [pomoPhase, setPomoPhase] = useState<"work" | "break">(() => {
    return (localStorage.getItem("st_timer_pomo_phase") as any) || "work";
  });
  const [pomoRoundsDone, setPomoRoundsDone] = useState<number>(() => {
    return Number(localStorage.getItem("st_timer_pomo_rounds") || "0");
  });
  const pomoTotalRounds = 4;
  const pomoBreakSeconds = 300; // 5 mins

  // Monitor camera presence changes and capture exact moment they stepped away
  useEffect(() => {
    if (enableCameraDetection && state === "running") {
      if (!personStudying) {
        if (wentAwayAtRef.current === null) {
          wentAwayAtRef.current = Date.now();
          elapsedAtAwayRef.current = elapsed;
          setCameraAwaySecondsRemaining(60);
        }
      } else {
        wentAwayAtRef.current = null;
        setCameraAwaySecondsRemaining(60);
      }
    } else {
      wentAwayAtRef.current = null;
      setCameraAwaySecondsRemaining(60);
    }
  }, [personStudying, enableCameraDetection, state, elapsed]);

  // Interactive UI triggers
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [activeQuote, setActiveQuote] = useState(MOTIVATIONAL_QUOTES[0]);
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);
  const [saveNotes, setSaveNotes] = useState<string>("");
  
  // Ref tracking for exact wall-clock time in background tabs
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const runStartedAtRef = useRef<number | null>(initialData.runStartedAt);
  const elapsedBaseRef = useRef<number>(initialData.base);

  // Dead Man's Switch configuration and tracking
  const [deadManFrequency, setDeadManFrequency] = useState<number>(() => {
    return Number(localStorage.getItem("st_timer_deadman_frequency") || "45");
  });
  
  // Track proof of life
  const lastProofOfLifeElapsedRef = useRef<number>(
    Number(localStorage.getItem("st_timer_last_proof_of_life_elapsed") || "0")
  );

  const updateLastProofOfLife = (val: number) => {
    lastProofOfLifeElapsedRef.current = val;
    localStorage.setItem("st_timer_last_proof_of_life_elapsed", String(val));
  };

  const [showDeadManPrompt, setShowDeadManPrompt] = useState<boolean>(false);
  const deadManPromptElapsedRef = useRef<number>(0);
  const deadManPromptTriggeredAtTimeRef = useRef<number>(0);

  // Editable duration state for Anomaly Cap & Trim
  const [editableDurationSeconds, setEditableDurationSeconds] = useState<number>(0);
  const [isEditingDuration, setIsEditingDuration] = useState<boolean>(false);
  const [customDurationMinutes, setCustomDurationMinutes] = useState<string>("");

  // Synchronized Firestore Timer variables
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [confettiParticles, setConfettiParticles] = useState<any[]>([]);

  // Track the authenticated user
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setCurrentUserId(u.uid);
      } else {
        setCurrentUserId(null);
      }
    });
    return () => unsub();
  }, []);

  const triggerConfetti = () => {
    const colors = ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#ffed4a"];
    const shapes = ['circle', 'square', 'triangle'];
    const newParticles = Array.from({ length: 65 }).map((_, i) => {
      const angle = Math.random() * 360;
      const speed = 10 + Math.random() * 25;
      const rotationSpeed = (Math.random() - 0.5) * 720;
      const size = 6 + Math.random() * 10;
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      return {
        id: Date.now() + i + "-" + Math.random(),
        color: colors[Math.floor(Math.random() * colors.length)],
        angle,
        speed,
        rotationSpeed,
        size,
        shape
      };
    });

    setConfettiParticles(newParticles);

    setTimeout(() => {
      setConfettiParticles([]);
    }, 4500);
  };

  // Helper: Synchronize state to Firestore
  const syncToFirestore = async (override?: Partial<{
    state: TimerState;
    elapsed: number;
    mode: TimerMode;
    presetSeconds: number;
    pomoPhase: "work" | "break";
    pomoRoundsDone: number;
    taskInput: string;
    runStartedAt: number | null;
  }>) => {
    const activeUid = auth.currentUser?.uid || currentUserId;
    if (!activeUid) return;

    const currentMode = override?.mode ?? mode;
    const currentState = override?.state ?? state;
    const currentElapsed = override?.elapsed ?? elapsed;
    const currentPreset = override?.presetSeconds ?? presetSeconds;
    const currentPhase = override?.pomoPhase ?? pomoPhase;
    const currentRounds = override?.pomoRoundsDone ?? pomoRoundsDone;
    const currentTask = override?.taskInput ?? taskInput;
    const currentRunStarted = override?.runStartedAt !== undefined ? override.runStartedAt : runStartedAtRef.current;

    try {
      await setDoc(doc(db, "users", activeUid, "liveTimer", "currentState"), {
        mode: currentMode,
        state: currentState,
        elapsed: currentElapsed,
        presetSeconds: currentPreset,
        pomoPhase: currentPhase,
        pomoRoundsDone: currentRounds,
        taskInput: currentTask,
        runStartedAt: currentRunStarted,
        clientId: SESSION_ID,
        updatedAt: Date.now()
      }).catch(err => {
        handleFirestoreError(err, OperationType.WRITE, `users/${activeUid}/liveTimer/currentState`);
      });
    } catch (err) {
      console.warn("Failed syncing timer to Firestore:", err);
    }
  };

  // Listen for real-time timer updates from Firestore (on other devices)
  useEffect(() => {
    if (!currentUserId) return;

    const unsub = onSnapshot(doc(db, "users", currentUserId, "liveTimer", "currentState"), (docSnap) => {
      if (!docSnap.exists()) return;
      const data = docSnap.data();
      
      const localUpdatedAt = Number(localStorage.getItem("st_timer_updated_at") || "0");
      const firestoreUpdatedAt = data?.updatedAt || 0;

      // If of a different client/device AND firestore has a brand new updated record, adjust our timers to match
      if (data && data.clientId !== SESSION_ID && firestoreUpdatedAt > localUpdatedAt) {
        if (data.mode !== undefined) setMode(data.mode);
        if (data.state !== undefined) setState(data.state);
        if (data.presetSeconds !== undefined) setPresetSeconds(data.presetSeconds);
        if (data.pomoPhase !== undefined) setPomoPhase(data.pomoPhase);
        if (data.pomoRoundsDone !== undefined) setPomoRoundsDone(data.pomoRoundsDone);
        if (data.taskInput !== undefined) setTaskInput(data.taskInput);

        if (data.state === "running" && data.runStartedAt) {
          const tickDrift = Math.floor((Date.now() - data.runStartedAt) / 1000);
          const computedElapsed = data.elapsed + Math.max(0, tickDrift);
          setElapsed(computedElapsed);
          elapsedBaseRef.current = data.elapsed;
          runStartedAtRef.current = data.runStartedAt;
          
          localStorage.setItem("st_timer_base", String(data.elapsed));
          localStorage.setItem("st_timer_run_started_at", String(data.runStartedAt));
          localStorage.setItem("st_timer_state", data.state);
          localStorage.setItem("st_timer_elapsed", String(computedElapsed));
          localStorage.setItem("st_timer_updated_at", String(firestoreUpdatedAt));
        } else {
          setElapsed(data.elapsed);
          elapsedBaseRef.current = data.elapsed;
          runStartedAtRef.current = null;

          localStorage.setItem("st_timer_base", String(data.elapsed));
          localStorage.removeItem("st_timer_run_started_at");
          localStorage.setItem("st_timer_state", data.state);
          localStorage.setItem("st_timer_elapsed", String(data.elapsed));
          localStorage.setItem("st_timer_updated_at", String(firestoreUpdatedAt));
        }
      }
    }, (error) => {
      console.warn("Firestore timer subscription notice:", error);
    });

    return () => unsub();
  }, [currentUserId]);

  // Sync state values back to localStorage when they undergo state mutations
  useEffect(() => {
    localStorage.setItem("st_timer_mode", mode);
    localStorage.setItem("st_timer_updated_at", String(Date.now()));
  }, [mode]);

  useEffect(() => {
    localStorage.setItem("st_timer_state", state);
    localStorage.setItem("st_timer_updated_at", String(Date.now()));
  }, [state]);

  useEffect(() => {
    localStorage.setItem("st_timer_preset_seconds", String(presetSeconds));
    localStorage.setItem("st_timer_updated_at", String(Date.now()));
  }, [presetSeconds]);

  useEffect(() => {
    localStorage.setItem("st_timer_elapsed", String(elapsed));
    localStorage.setItem("st_timer_updated_at", String(Date.now()));
  }, [elapsed]);

  useEffect(() => {
    localStorage.setItem("st_timer_task_input", taskInput);
    localStorage.setItem("st_timer_updated_at", String(Date.now()));
  }, [taskInput]);

  useEffect(() => {
    localStorage.setItem("st_timer_ambient_sound", ambientSound);
  }, [ambientSound]);

  useEffect(() => {
    localStorage.setItem("st_timer_notification_sound", notificationSound);
  }, [notificationSound]);

  useEffect(() => {
    localStorage.setItem("st_timer_notification_volume", String(notificationVolume));
  }, [notificationVolume]);

  useEffect(() => {
    localStorage.setItem("st_timer_pomo_phase", pomoPhase);
  }, [pomoPhase]);

  useEffect(() => {
    localStorage.setItem("st_timer_pomo_rounds", String(pomoRoundsDone));
  }, [pomoRoundsDone]);

  useEffect(() => {
    localStorage.setItem("st_timer_deadman_frequency", String(deadManFrequency));
  }, [deadManFrequency]);

  useEffect(() => {
    if (showSaveModal) {
      setEditableDurationSeconds(elapsed);
      setCustomDurationMinutes(String(Math.floor(elapsed / 60)));
      setIsEditingDuration(false);
    }
  }, [showSaveModal, elapsed]);

  // Sync state to parent app header/dock
  useEffect(() => {
    if (onTimerSync) {
      onTimerSync({
        mode,
        state,
        elapsed,
        presetSeconds,
        pomoPhase,
        pomoRoundsDone,
        limitSeconds: getLimitSeconds(),
        taskInput,
        startTimer,
        pauseTimer,
        resetTimer
      });
    }
  }, [mode, state, elapsed, presetSeconds, pomoPhase, pomoRoundsDone, taskInput, onTimerSync]);

  // Adjustments on component loading are pre-handled by state and ref initializations

  // Sound selection controller
  const handleAmbientChange = (id: 'off' | 'white' | 'rain' | 'cafe' | 'forest') => {
    setAmbientSound(id);
    audioEngine.setSound(id);
  };

  // Convert seconds to readable stopwatch formatting
  const formatTime = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;

    const padZero = (n: number) => String(n).padStart(2, "0");

    if (hrs > 0) {
      return `${padZero(hrs)}:${padZero(mins)}:${padZero(secs)}`;
    }
    return `${padZero(mins)}:${padZero(secs)}`;
  };

  const getLimitSeconds = (): number => {
    if (mode === "stopwatch") return 0;
    if (mode === "pomodoro") {
      return pomoPhase === "work" ? presetSeconds : pomoBreakSeconds;
    }
    return presetSeconds;
  };

  const syncElapsed = (): number => {
    if (state === "running" && runStartedAtRef.current) {
      const liveElapsed = elapsedBaseRef.current + Math.floor((Date.now() - runStartedAtRef.current) / 1000);
      setElapsed(liveElapsed);
      return liveElapsed;
    }
    return elapsed;
  };

  // Timer Lifecycle Start
  const startTimer = () => {
    if (state === "running") return;

    // Reset presence state to default true when session starts
    setPersonStudying(true);

    let preElapsed = 0;
    if (state === "idle") {
      setElapsed(0);
      elapsedBaseRef.current = 0;
    } else {
      // Pause restore
      elapsedBaseRef.current = elapsed;
      preElapsed = elapsed;
    }

    const startTimestamp = Date.now();
    runStartedAtRef.current = startTimestamp;
    localStorage.setItem("st_timer_base", String(elapsedBaseRef.current));
    localStorage.setItem("st_timer_run_started_at", String(runStartedAtRef.current));
    setState("running");

    // Initialize/update last proof of life reference base
    updateLastProofOfLife(preElapsed);

    // Randomize quote for inspiration
    const randomQuote = MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)];
    setActiveQuote(randomQuote);

    // Sync real-time state
    syncToFirestore({
      state: "running",
      elapsed: preElapsed,
      runStartedAt: startTimestamp
    });
  };

  // Pause Timer
  const pauseTimer = () => {
    if (state !== "running") return;
    const currentElapsed = syncElapsed();
    elapsedBaseRef.current = currentElapsed;
    runStartedAtRef.current = null;
    localStorage.setItem("st_timer_base", String(currentElapsed));
    localStorage.removeItem("st_timer_run_started_at");
    setState("paused");

    // Sync real-time state
    syncToFirestore({
      state: "paused",
      elapsed: currentElapsed,
      runStartedAt: null
    });
  };

  // Reset Timer to Idle
  const resetTimer = () => {
    setState("idle");
    setElapsed(0);
    setPersonStudying(true);
    elapsedBaseRef.current = 0;
    runStartedAtRef.current = null;
    localStorage.setItem("st_timer_base", "0");
    localStorage.removeItem("st_timer_run_started_at");
    localStorage.setItem("st_timer_elapsed", "0");
    if (mode === "pomodoro") {
      setPomoPhase("work");
      setPomoRoundsDone(0);
    }
    updateLastProofOfLife(0);

    // Sync real-time state
    syncToFirestore({
      state: "idle",
      elapsed: 0,
      runStartedAt: null,
      pomoPhase: mode === "pomodoro" ? "work" : pomoPhase,
      pomoRoundsDone: mode === "pomodoro" ? 0 : pomoRoundsDone
    });
  };

  // Open save dialog manual or trigger auto-save
  const requestSave = () => {
    const finalSeconds = syncElapsed();
    pauseTimer();

    if (finalSeconds <= 5) {
      // Too short to record
      showToast("Study session must be longer than 5 seconds to register!", "warning");
      resetTimer();
      return;
    }

    setSaveNotes("");
    setShowSaveModal(true);
  };

  // Discard active progress
  const discardTimer = () => {
    if (confirm("Discard this study block? Your accumulated progress will be cleared.")) {
      resetTimer();
      setShowSaveModal(false);
    }
  };

  // Complete and commit session to heatmap and history
  const confirmSaveTimer = () => {
    onSaveSession(editableDurationSeconds, saveNotes, taskInput, activeSubjectId || undefined);
    triggerConfetti();
    
    // Play notification sound
    if (notificationSound !== "none") {
      audioEngine.playNotification(notificationSound, notificationVolume);
    }
    
    // Handle pomodoro workflow progression
    if (mode === "pomodoro" && pomoPhase === "work") {
      // Trigger break step
      setPomoPhase("break");
      setElapsed(0);
      elapsedBaseRef.current = 0;
      runStartedAtRef.current = null;
      setState("idle");
      setPomoRoundsDone(prev => {
        const next = prev + 1;
        return next >= pomoTotalRounds ? 0 : next;
      });
    } else if (mode === "pomodoro" && pomoPhase === "break") {
      setPomoPhase("work");
      resetTimer();
    } else {
      resetTimer();
    }

    updateLastProofOfLife(0);
    setShowSaveModal(false);
  };

  // Fire when timer runs to completion
  const handleTimerComplete = (limSecs: number) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (notificationSound !== "none") {
      audioEngine.playNotification(notificationSound, notificationVolume);
    }

    if (mode === "pomodoro") {
      if (pomoPhase === "work") {
        // Auto show save session to record the work block
        setSaveNotes("");
        setShowSaveModal(true);
      } else {
        // Break is over, restart work cycle
        showToast("Break is over! Time to focus.", "info", "Break Completed");
        setPomoPhase("work");
        resetTimer();
      }
    } else {
      // Regular countdown timer complete -> save immediately
      onSaveSession(limSecs, "Auto-saved countdown block", taskInput, activeSubjectId || undefined);
      triggerConfetti();
      showToast(`Well done! Your ${formatTime(limSecs)} study block is completed and saved.`, "success");
      resetTimer();
    }
  };

  // Skip break mode in pomodoro
  const skipBreak = () => {
    setPomoPhase("work");
    resetTimer();
  };

  // Watch Timer cycle ticks
  useEffect(() => {
    if (state === "running") {
      intervalRef.current = setInterval(() => {
        const currentElapsed = syncElapsed();
        const limit = getLimitSeconds();

        // 1. Activity Checks: Camera-based presence or Dead Man's Switch manual prompts
        if (enableCameraDetection) {
          // Camera Presence Auto-Save Check (60 seconds away limit)
          if (!personStudying && wentAwayAtRef.current !== null) {
            const secondsAway = Math.floor((Date.now() - wentAwayAtRef.current) / 1000);
            const remaining = Math.max(0, 60 - secondsAway);
            setCameraAwaySecondsRemaining(remaining);

            if (secondsAway >= 60) {
              // Stepped away for more than 1 minute (60 seconds) -> Auto-save session!
              const trimmedSeconds = elapsedAtAwayRef.current;

              if (intervalRef.current) clearInterval(intervalRef.current);

              setState("idle");
              setElapsed(trimmedSeconds);
              elapsedBaseRef.current = trimmedSeconds;
              runStartedAtRef.current = null;
              localStorage.removeItem("st_timer_run_started_at");
              localStorage.setItem("st_timer_elapsed", String(trimmedSeconds));

              onSaveSession(
                trimmedSeconds,
                `Auto-saved (Camera Presence Tracker - student stepped away)`,
                taskInput || "Study block",
                activeSubjectId || undefined
              );

              resetTimer();
              wentAwayAtRef.current = null;

              if (notificationSound !== "none") {
                audioEngine.playNotification("gong", 100);
              }

              showToast(`💤 Auto-Saved & Trimmed: You were away from the camera for more than 1 minute, so your study session was auto-saved at exactly the moment you left (${Math.floor(trimmedSeconds / 60)} minutes total).`, "warning", "Auto-Saved & Trimmed");
              return;
            }
          }
        } else {
          // Dead Man's Switch proof of life checks
          const effectiveFreqSecs = Math.min(deadManFrequency, 90) * 60;
          const secondsSinceProofOfLife = currentElapsed - lastProofOfLifeElapsedRef.current;

          if (secondsSinceProofOfLife >= effectiveFreqSecs) {
            if (!showDeadManPrompt) {
              setShowDeadManPrompt(true);
              deadManPromptElapsedRef.current = lastProofOfLifeElapsedRef.current + effectiveFreqSecs;
              deadManPromptTriggeredAtTimeRef.current = Date.now();
              
              // Sound notification chime
              if (notificationSound !== "none") {
                audioEngine.playNotification("chime", notificationVolume);
              }
            } else {
              // Proof of life is already displayed. Check grace period: 3 minutes (180 seconds)
              const secondsInGrace = Math.floor((Date.now() - deadManPromptTriggeredAtTimeRef.current) / 1000);
              if (secondsInGrace >= 180) {
                // Grace period has elapsed! Pause timer instantly and retroactively roll back to switch trigger time
                const trimmedSeconds = deadManPromptElapsedRef.current;
                
                if (intervalRef.current) clearInterval(intervalRef.current);
                
                setState("idle");
                setElapsed(trimmedSeconds);
                elapsedBaseRef.current = trimmedSeconds;
                runStartedAtRef.current = null;
                localStorage.removeItem("st_timer_run_started_at");
                localStorage.setItem("st_timer_elapsed", String(trimmedSeconds));
                
                // Automatically save trimmed focus log
                onSaveSession(
                  trimmedSeconds,
                  `Auto-saved (Dead Man's Switch - inactive and retroactively trimmed)`,
                  taskInput || "Study block",
                  activeSubjectId || undefined
                );
                
                // Reset and clean state
                resetTimer();
                setShowDeadManPrompt(false);
                updateLastProofOfLife(0);
                
                if (notificationSound !== "none") {
                  audioEngine.playNotification("gong", 100);
                }
                showToast(`💤 Auto-Saved & Trimmed: We didn't receive a proof of life check-in within the 3-minute grace period, so your timer was auto-saved and retroactively trimmed to exactly ${Math.floor(trimmedSeconds / 60)} minutes to secure your logs.`, "warning", "Auto-Saved & Trimmed");
                return;
              }
            }
          }
        }

        // 2. Count-Up Stopwatch Cap
        if (mode === "stopwatch" && currentElapsed >= 7200) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          
          setState("idle");
          setElapsed(7200);
          elapsedBaseRef.current = 7200;
          runStartedAtRef.current = null;
          localStorage.removeItem("st_timer_run_started_at");
          localStorage.setItem("st_timer_elapsed", "7200");
          updateLastProofOfLife(0);
          
          if (notificationSound !== "none") {
            audioEngine.playNotification("gong", 100);
          }
          showToast("Wow, mega stopwatch session! We've paused the timer at the 2-hour cap to let you rest and prevent forgotten hours. Save your progress below!", "info", "Stopwatch Capped");
          
          // Open save dialog
          setSaveNotes("Mega stopwatch session capped at 2 hours limit");
          setShowSaveModal(true);
          return;
        }

        // Suggest a quick physical/hydration posture break trigger every 90 minutes
        if (mode !== "pomodoro" && currentElapsed >= 5400 && currentElapsed % 5400 === 0) {
          if (notificationSound !== "none") {
            audioEngine.playNotification(notificationSound, notificationVolume);
          }
          showToast("Outstanding progress! You have been studying for 90 minutes. Remember to stretch and hydrate.", "success", "Stretch & Hydration Reminder");
        }

        if (mode !== "stopwatch" && currentElapsed >= limit) {
          handleTimerComplete(limit);
        }
      }, 500);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [state, mode, presetSeconds, pomoPhase, showDeadManPrompt, deadManFrequency, taskInput, activeSubjectId, notificationSound, notificationVolume, enableCameraDetection, personStudying]);

  // Clean ambient audio on unmount
  useEffect(() => {
    return () => {
      audioEngine.stop();
    };
  }, []);

  // HTML5 Browser Fullscreen API integration with fallback orchestration
  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
          setIsFullscreen(true);
        } else {
          setIsFullscreen(true);
        }
      } catch (err) {
        console.warn("Fullscreen toggle failed, falling back to overlay state:", err);
        setIsFullscreen(true);
      }
    } else {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
          setIsFullscreen(false);
        }
      } catch (err) {
        console.warn("Exit fullscreen failed:", err);
        setIsFullscreen(false);
      }
    }
  };

  useEffect(() => {
    const handleNativeFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleNativeFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleNativeFullscreenChange);
    };
  }, []);

  // Keyboard shortcut listener (Space = pause/resume, F = Fullscreen, Esc = Exit Fullscreen)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Block keyboard triggers when user is focused inside a text block
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        if (state === "running") {
          pauseTimer();
        } else {
          startTimer();
        }
      }

      if (e.code === "KeyF") {
        toggleFullscreen();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [state, elapsed, activeSubjectId, taskInput]);

  // SVG calculations for circle animation
  const limitSecondsForCircle = getLimitSeconds();
  const circleProgressPct = mode === "stopwatch" 
    ? 0 
    : Math.min(1, elapsed / (limitSecondsForCircle || 1));

  const radius = 60;
  const strokeDash = 2 * Math.PI * radius;
  const strokeOffset = strokeDash * (1 - circleProgressPct);

  return (
    <>
      {/* CONFETTI SUCCESS CELEBRATION */}
      <AnimatePresence>
        {confettiParticles.length > 0 && (
          <div className="fixed inset-0 pointer-events-none z-[100] overflow-hidden">
            {confettiParticles.map((p) => {
              const rad = (p.angle * Math.PI) / 180;
              const targetX = Math.cos(rad) * p.speed * 20;
              const targetY = -450 + Math.sin(rad) * p.speed * 10;
              
              return (
                <motion.div
                  key={p.id}
                  initial={{ 
                    x: "50vw", 
                    y: "90vh", 
                    scale: 0, 
                    rotate: 0, 
                    opacity: 1 
                  }}
                  animate={{ 
                    x: `calc(50vw + ${targetX}px)`, 
                    y: `calc(40vh + ${targetY}px)`, 
                    scale: [0, 1.3, 0.7, 0],
                    rotate: p.rotationSpeed * 3,
                    opacity: [1, 1, 0.8, 0]
                  }}
                  transition={{ 
                    duration: 3 + Math.random() * 1.5, 
                    ease: "easeOut" 
                  }}
                  style={{
                    position: "absolute",
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    backgroundColor: p.color,
                    borderRadius: p.shape === 'circle' ? '50%' : p.shape === 'triangle' ? '0' : '2px',
                    clipPath: p.shape === 'triangle' ? 'polygon(50% 0%, 0% 100%, 100% 100%)' : undefined,
                    boxShadow: "0 1px 3px rgba(0,0,0,0.15)"
                  }}
                />
              );
            })}
          </div>
        )}
      </AnimatePresence>

      <div className="bg-white dark:bg-slate-900/45 border border-slate-100 dark:border-slate-800/50 rounded-3xl p-6 shadow-sm relative overflow-hidden">
        {/* Toggle Mode Panel */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex gap-1.5 p-1 bg-slate-50 dark:bg-slate-950 border border-slate-200/50 dark:border-slate-800 rounded-xl">
            {(["timer", "stopwatch", "pomodoro"] as TimerMode[]).map((m) => (
              <button
                key={m}
                disabled={state !== "idle"}
                onClick={() => {
                  setMode(m);
                  setElapsed(0);
                  elapsedBaseRef.current = 0;
                  syncToFirestore({
                    mode: m,
                    elapsed: 0,
                    state: "idle",
                    runStartedAt: null
                  });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition disabled:opacity-40 disabled:cursor-not-allowed ${
                  mode === m
                    ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-xs"
                    : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            onClick={toggleFullscreen}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition"
            title="Entrance Immersive Focus Mode"
          >
            <Maximize2 size={15} />
          </button>
        </div>

        {/* Input box: Focus area */}
        <div className="space-y-4 mb-6">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">
              Active Task Study topic
            </label>
            <input
              type="text"
              value={taskInput}
              onChange={(e) => setTaskInput(e.target.value.slice(0, 80))}
              placeholder="What are you studying right now? (e.g. Calculus Practice, Chemistry notes)"
              className="w-full bg-slate-50 dark:bg-slate-950/55 border border-slate-150 dark:border-slate-800/70 text-slate-850 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-505 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-emerald-500 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950 transition-all shadow-inner"
            />
          </div>

          {/* Subject tagging tag block */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-505 block mb-1.5">
              Tag Subject
            </label>
            <div className="flex flex-wrap gap-1.5">
              {subjects.map((sub) => {
                const isSelected = activeSubjectId === sub.id;
                return (
                  <button
                    key={sub.id}
                    onClick={() => onSelectSubject(isSelected ? null : sub.id)}
                    className="px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer"
                    style={{
                      borderColor: isSelected ? sub.color : "transparent",
                      backgroundColor: isSelected ? `${sub.color}22` : "var(--color-slate-50)",
                      color: isSelected ? sub.color : "var(--color-slate-500)"
                    }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: sub.color }} />
                    {sub.name}
                  </button>
                );
              })}
              {subjects.length === 0 && (
                <span className="text-xs text-slate-400 italic">
                  No subjects created yet. Create subjects on Settings below.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Big visual timer */}
        <div className="flex flex-col items-center py-6">
          <div className="relative flex items-center justify-center">
            {/* SVG Progress Circle */}
            <svg width="180" height="180" className="transform rotate-[-90deg]">
              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="var(--color-slate-50)"
                strokeWidth="4"
                className="stroke-slate-50 dark:stroke-slate-800/50"
              />
              <motion.circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={mode === "pomodoro" && pomoPhase === "break" ? "#d97706" : "#10b981"}
                strokeWidth="4"
                strokeDasharray={strokeDash}
                animate={{ strokeDashoffset: mode === "stopwatch" ? 0 : strokeOffset }}
                transition={{ duration: 0.5, ease: "linear" }}
                strokeLinecap="round"
              />
            </svg>

            {/* Absolute labels */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-light text-slate-800 dark:text-slate-100 tracking-tight font-mono tabular-nums leading-none mb-1 z-10">
                {formatTime(mode === "stopwatch" ? elapsed : Math.max(0, limitSecondsForCircle - elapsed))}
              </span>
              <span className="text-[9px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500 z-10">
                {mode === "stopwatch" ? "Elapsed" : pomoPhase === "work" ? "Focus" : "Break"}
              </span>
            </div>
          </div>

          {/* Pomodoro Round Markers */}
          {mode === "pomodoro" && (
            <div className="flex gap-1.5 mt-3">
              {Array.from({ length: pomoTotalRounds }).map((_, i) => {
                let dotClass = "w-2 h-2 rounded-full transition ";
                if (i < pomoRoundsDone) {
                  dotClass += "bg-emerald-500";
                } else if (i === pomoRoundsDone && pomoPhase === "work") {
                  dotClass += "bg-amber-500 animate-pulse";
                } else {
                  dotClass += "bg-slate-150 dark:bg-slate-800";
                }
                return <div key={i} className={dotClass} />;
              })}
            </div>
          )}
        </div>

        {/* Camera Presence Stepped Away Alert Banner */}
        {enableCameraDetection && state === "running" && !personStudying && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`w-full max-w-xs mx-auto mb-5 p-3 flex items-center gap-2.5 rounded-xl border ${
              isMinecraft
                ? "border-4 border-black bg-yellow-300 text-black font-mono animate-pulse"
                : "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 shadow-xs"
            }`}
          >
            <AlertTriangle className="text-amber-500 shrink-0 animate-bounce" size={18} />
            <div className="text-left leading-normal">
              <h5 className="text-xs font-bold font-sans">Study Session Standby</h5>
              <p className="text-[10px] opacity-90 font-sans leading-normal">
                No student detected. Auto-saving study block in <strong className="text-amber-600 dark:text-amber-400 font-mono text-[11px]">{cameraAwaySecondsRemaining}s</strong>...
              </p>
            </div>
          </motion.div>
        )}

        {/* Regular Timer Presets Selector */}
        {mode === "timer" && state === "idle" && (
          <div className="flex flex-wrap justify-center gap-1.5 mb-6">
            {PRESETS.map((p) => (
              <button
                key={p.seconds}
                onClick={() => {
                  setPresetSeconds(p.seconds);
                  syncToFirestore({
                    presetSeconds: p.seconds,
                    elapsed: 0,
                    state: "idle",
                    runStartedAt: null
                  });
                }}
                className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer ${
                  presetSeconds === p.seconds
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "border-slate-150 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-500 hover:border-slate-400"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        {/* Pomodoro Special controls if resting on break */}
        {mode === "pomodoro" && pomoPhase === "break" && state === "idle" && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <Coffee className="text-amber-600 dark:text-amber-400" size={20} />
              <div className="text-xs">
                <span className="font-bold text-amber-700 dark:text-amber-300">
                  Time for a short rest break!
                </span>
                <p className="text-slate-500 text-[11px] mt-0.5">
                  {BREAK_TIPS[pomoRoundsDone % BREAK_TIPS.length]}
                </p>
              </div>
            </div>
            <button
              onClick={skipBreak}
              className="px-3 py-1.5 text-xs font-semibold bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition"
            >
              Skip break
            </button>
          </div>
        )}

        {/* Audio ambient sound selector */}
        <div className="border-t border-slate-50 dark:border-slate-800/40 pt-4 mt-2 mb-4">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-505 block mb-2 flex items-center gap-1">
            <Volume2 size={11} />
            Study Noise Generator (Offline Synth)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {AMBIENT_SOUNDS.map((sound) => (
              <button
                key={sound.id}
                onClick={() => handleAmbientChange(sound.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-full cursor-pointer transition ${
                  ambientSound === sound.id
                    ? "bg-slate-850 dark:bg-slate-100 text-white dark:text-slate-850 border border-slate-850 dark:border-slate-100"
                    : "bg-slate-50 dark:bg-slate-950 hover:bg-slate-10 border border-slate-200/50 dark:border-slate-800/80 text-slate-400 hover:text-slate-600 dark:text-slate-400"
                }`}
              >
                {sound.label}
              </button>
            ))}
          </div>
        </div>

        {/* Timer Completed Sound Notifications */}
        <div className="border-t border-slate-50 dark:border-slate-800/40 pt-4 mt-2 mb-6 space-y-3">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-505 block flex items-center justify-between gap-1">
            <span className="flex items-center gap-1">
              <span className="text-xs">🔊</span>
              Timer Celebration Tone
            </span>
            <span className="text-[8px] text-slate-400 dark:text-slate-500 font-mono">Custom Synth</span>
          </label>
          
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "chime", label: "🎵 Chime" },
              { id: "bell", label: "🔔 Bell" },
              { id: "bowl", label: "🥣 Singing Bowl" },
              { id: "digital", label: "📟 Bloop" },
              { id: "gong", label: "🏮 Zen Gong" },
              { id: "none", label: "🔇 Silent" }
            ].map((snd) => (
              <button
                key={snd.id}
                id={`snd-btn-${snd.id}`}
                onClick={() => {
                  setNotificationSound(snd.id);
                  if (snd.id !== "none") {
                    audioEngine.playNotification(snd.id, notificationVolume);
                  }
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-full cursor-pointer transition flex items-center gap-1 ${
                  notificationSound === snd.id
                    ? isMinecraft
                      ? "bg-stone-800 border-2 border-white text-white font-mono p-1"
                      : "bg-emerald-600 dark:bg-emerald-500 text-white border border-emerald-600 dark:border-emerald-500 shadow-xs"
                    : isMinecraft
                      ? "bg-[#faf3dd] border-2 border-black text-black font-mono"
                      : "bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
                title="Click to preview tone"
              >
                {snd.label}
              </button>
            ))}
          </div>

          {notificationSound !== "none" && (
            <div className="flex items-center gap-3 bg-slate-50/50 dark:bg-slate-950/25 p-2 rounded-xl border border-slate-150/40 dark:border-slate-800/60 font-sans">
              <span className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase shrink-0">Volume</span>
              <input
                type="range"
                min="0"
                max="100"
                id="alert-volume-slider"
                value={notificationVolume}
                onChange={(e) => setNotificationVolume(Number(e.target.value))}
                onMouseUp={() => audioEngine.playNotification(notificationSound, notificationVolume)}
                onTouchEnd={() => audioEngine.playNotification(notificationSound, notificationVolume)}
                className="w-full h-1 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-505"
              />
              <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0 min-w-[28px] text-right">
                {notificationVolume}%
              </span>
            </div>
          )}
        </div>

        {/* Dead Man's Switch Configuration Controls */}
        <div className="border-t border-slate-50 dark:border-slate-800/40 pt-4 mt-2 mb-6 space-y-3 font-sans">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-505 block flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5">
              <span>⏳</span>
              Proof of Life Check-ins (Dead Man's Switch)
            </span>
            <span className="text-[8px] text-amber-500 font-mono font-bold px-1.5 py-0.5 rounded-md bg-amber-500/10">Safety Guard</span>
          </label>
          
          {enableCameraDetection ? (
            <div className={`p-3 rounded-xl border flex items-start gap-2 ${
              isMinecraft
                ? "border-4 border-black bg-[#faf3dd] text-black font-mono text-[10px]"
                : "bg-emerald-500/5 border-emerald-500/20 text-emerald-800 dark:text-emerald-400 text-[10px]"
            }`}>
              <span className="text-emerald-500 text-xs shrink-0 mt-0.5">✓</span>
              <p className="leading-normal">
                <strong>Camera Presence Tracker active</strong>. Manual proof of life check-ins are auto-disabled because your webcam will automatically track activity and save your progress!
              </p>
            </div>
          ) : (
            <>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-normal">
                To prevent forgotten running timers, select how often we should check that you're still studying. If you don't respond inside 3 minutes, we'll auto-pause and retroactively slice back the wasted time!
              </p>
              
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 30, label: "Every 30 mins" },
                  { id: 45, label: "Every 45 mins" },
                  { id: 60, label: "Every 60 mins" },
                  { id: 90, label: "90 mins (Hard Max)" }
                ].map((freq) => (
                  <button
                    key={freq.id}
                    type="button"
                    onClick={() => setDeadManFrequency(freq.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-full cursor-pointer transition flex items-center gap-1 ${
                      deadManFrequency === freq.id
                        ? isMinecraft
                          ? "bg-stone-800 border-2 border-white text-white font-mono p-1"
                          : "bg-emerald-600 dark:bg-emerald-500 text-white border border-emerald-600 dark:border-emerald-500 shadow-xs"
                        : isMinecraft
                          ? "bg-[#faf3dd] border-2 border-black text-black font-mono"
                          : "bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 text-slate-500 hover:text-slate-700 dark:text-slate-400"
                    }`}
                  >
                    {freq.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* State Interactive Actions */}
        <div className="flex justify-center gap-3">
          {state === "idle" && (
            <button
              onClick={startTimer}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3 rounded-2xl cursor-pointer text-xs shadow-sm shadow-emerald-600/10 transition"
            >
              <Play size={14} fill="white" />
              Start Study Block
            </button>
          )}

          {state === "running" && (
            <>
              <button
                onClick={pauseTimer}
                className="flex items-center gap-1.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-bold px-5 py-3 rounded-2xl hover:bg-slate-50 transition cursor-pointer text-xs"
              >
                <Pause size={14} fill="currentColor" />
                Pause
              </button>
              <button
                onClick={requestSave}
                className="flex items-center gap-1.5 bg-slate-850 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-850 font-bold px-5 py-3 rounded-2xl transition cursor-pointer text-xs shadow-sm hover:translate-y-[-1px]"
              >
                💾 Log Session
              </button>
            </>
          )}

          {state === "paused" && (
            <>
              <button
                onClick={startTimer}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-505 text-white font-bold px-5 py-3 rounded-2xl transition cursor-pointer text-xs"
              >
                <Play size={14} fill="white" />
                Resume
              </button>
              <button
                onClick={requestSave}
                className="flex items-center gap-1.5 bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 font-bold px-5 py-3 rounded-2xl hover:opacity-90 transition cursor-pointer text-xs"
              >
                💾 Log Session
              </button>
              <button
                onClick={resetTimer}
                className="flex items-center justify-center p-3 border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-2xl transition cursor-pointer"
                title="Discard study session progress"
              >
                <RotateCcw size={14} />
              </button>
            </>
          )}
        </div>

        {/* CAMERA HUD DETECTOR */}
        {enableCameraDetection && state === "running" && (
          <div className="mt-5">
            <CameraStudyDetector
              isSessionRunning={state === "running"}
              onPresenceChange={(isPresent) => setPersonStudying(isPresent)}
              siteTheme={siteTheme}
            />
          </div>
        )}

      </div>

      {/* FULLSCREEN IMMERSIVE OVERLAY */}
      <AnimatePresence>
        {isFullscreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950 text-white z-50 flex flex-col justify-between p-8"
          >
            {/* Top exit rail */}
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-mono tracking-widest text-slate-400 uppercase">
                  Immersive Focus Mode
                </span>
              </div>
              <button
                onClick={toggleFullscreen}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl cursor-pointer transition"
              >
                <Minimize2 size={13} />
                Exit Overlay [Esc]
              </button>
            </div>

            {/* Immersive Center Area */}
            <div className="text-center space-y-6 max-w-xl mx-auto flex flex-col items-center">
              {/* Task Tag Indicator */}
              {taskInput && (
                <div className="bg-slate-900/60 border border-slate-800 px-4 py-2 rounded-2xl text-xs max-w-md truncate">
                  📚 {taskInput}
                </div>
              )}

              {/* Big Display Counter */}
              <div className="text-[100px] leading-none font-extralight tracking-tighter text-slate-100 font-mono tabular-nums select-none">
                {formatTime(mode === "stopwatch" ? elapsed : Math.max(0, limitSecondsForCircle - elapsed))}
              </div>

              {/* Immersive Mini Controls */}
              <div className="flex items-center gap-4">
                {state === "running" ? (
                  <button
                    onClick={pauseTimer}
                    className="w-14 h-14 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 border border-white/10 text-white transition cursor-pointer"
                  >
                    <Pause size={20} fill="white" />
                  </button>
                ) : (
                  <button
                    onClick={startTimer}
                    className="w-14 h-14 rounded-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                  >
                    <Play size={20} fill="white" />
                  </button>
                )}

                {(state === "running" || state === "paused") && (
                  <button
                    onClick={requestSave}
                    className="px-5 py-3 rounded-full bg-white text-slate-950 font-bold hover:bg-white/90 transition text-xs cursor-pointer"
                  >
                    Log Session
                  </button>
                )}
              </div>
            </div>

            {/* Immersive Quote panel at bottom */}
            <div className="text-center max-w-lg mx-auto mb-4 border-t border-slate-900 pt-6">
              <p className="text-sm font-light text-slate-300 italic mb-1.5">
                "{activeQuote.quote}"
              </p>
              <span className="text-[10px] font-mono tracking-wider text-slate-500 uppercase">
                — {activeQuote.author}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* COMPACT DIALOG MODAL: CONFIRM LOGGING DETAILS */}
      <AnimatePresence>
        {showSaveModal && (
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-xl"
            >
              <h3 className="text-base font-semibold text-slate-800 dark:text-slate-150 mb-2 flex items-center gap-2">
                💾 Save Study Block
              </h3>
              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                Confirm your logged session details below and add notes to track your progress and insights.
              </p>

              {/* ANOMALY CAP & TRIM TRIGGER PANEL */}
              {elapsed > 10800 && (
                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-200 rounded-2xl p-3.5 text-xs mb-4 space-y-3 leading-relaxed">
                  <div className="flex items-start gap-2">
                    <span className="text-base select-none">⚠️</span>
                    <div>
                      <strong className="block font-bold">Anomaly Flagged (&gt;3 hours)</strong>
                      Looks like this timer ran a bit long! Did you really study for {formatTime(elapsed)}, or did you forget to turn it off?
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditableDurationSeconds(elapsed);
                        setIsEditingDuration(false);
                      }}
                      className={`px-2 py-1.5 text-[10px] font-semibold rounded-lg transition text-center shrink-0 ${
                        editableDurationSeconds === elapsed
                          ? "bg-amber-600 text-white"
                          : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750"
                      }`}
                    >
                      💪 Keep all {Math.floor(elapsed / 3600)}h
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditableDurationSeconds(2700); // 45m
                        setCustomDurationMinutes("45");
                        setIsEditingDuration(false);
                      }}
                      className={`px-2 py-1.5 text-[10px] font-semibold rounded-lg transition text-center shrink-0 ${
                        editableDurationSeconds === 2700
                          ? "bg-amber-600 text-white"
                          : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750"
                      }`}
                    >
                      ✂️ Trim to 45m
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditableDurationSeconds(5400); // 90m
                        setCustomDurationMinutes("90");
                        setIsEditingDuration(false);
                      }}
                      className={`px-2 py-1.5 text-[10px] font-semibold rounded-lg transition text-center shrink-0 ${
                        editableDurationSeconds === 5400
                          ? "bg-amber-600 text-white"
                          : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750"
                      }`}
                    >
                      ✂️ Trim to 90m
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingDuration(true);
                      }}
                      className={`px-2 py-1.5 text-[10px] font-semibold rounded-lg transition text-center shrink-0 ${
                        isEditingDuration
                          ? "bg-amber-600 text-white"
                          : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750"
                      }`}
                    >
                      ✏️ Edit Exact
                    </button>
                  </div>
                </div>
              )}

              {/* Editable details */}
              <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3.5 space-y-2 text-xs mb-4">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Duration:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-755 dark:text-slate-200 font-mono">
                      {formatTime(editableDurationSeconds)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingDuration(prev => !prev)}
                      className="text-[10px] text-emerald-600 dark:text-emerald-400 underline font-medium cursor-pointer"
                    >
                      {isEditingDuration ? "Close" : "Edit"}
                    </button>
                  </div>
                </div>

                {isEditingDuration && (
                  <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-200/50 dark:border-slate-800/50 mt-1">
                    <span className="text-[10px] text-slate-400 shrink-0">Minutes studied:</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="1"
                        value={customDurationMinutes}
                        onChange={(e) => {
                          setCustomDurationMinutes(e.target.value);
                          const val = Math.max(1, Number(e.target.value)) * 60;
                          if (!isNaN(val)) {
                            setEditableDurationSeconds(val);
                          }
                        }}
                        className="w-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-850 dark:text-slate-100 rounded-lg px-2 py-0.5 text-right text-xs"
                      />
                      <span className="text-[10px] text-slate-400 font-mono">m</span>
                    </div>
                  </div>
                )}

                {taskInput && (
                  <div className="flex justify-between">
                    <span className="text-slate-400 flex-shrink-0">Task description:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200 truncate ml-4">{taskInput}</span>
                  </div>
                )}
                {activeSubjectId && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Tagged:</span>
                    <span 
                      className="font-bold flex items-center gap-1"
                      style={{ color: subjects.find(s => s.id === activeSubjectId)?.color }}
                    >
                      {subjects.find(s => s.id === activeSubjectId)?.name}
                    </span>
                  </div>
                )}
              </div>

              {/* Text note box */}
              <div className="mb-4">
                <label className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">
                  Notes / Review (Optional)
                </label>
                <textarea
                  value={saveNotes}
                  onChange={(e) => setSaveNotes(e.target.value.slice(0, 300))}
                  placeholder="What did you cover or accomplish?"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 text-slate-850 text-slate-850 dark:text-slate-100 placeholder-slate-400 rounded-xl p-3 text-xs outline-none focus:border-emerald-500 min-h-[64px] resize-none"
                />
              </div>

              {/* Footer action buttons */}
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="px-4 py-2 border border-slate-150 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 text-slate-500 dark:text-slate-400 font-semibold text-xs rounded-xl transition cursor-pointer mr-auto"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={discardTimer}
                  className="px-4 py-2 border border-slate-150 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 text-red-500 dark:text-red-400 font-semibold text-xs rounded-xl transition cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={confirmSaveTimer}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Save Session
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DEAD MAN'S SWITCH PROOF OF LIFE DIALOG MODAL */}
      <AnimatePresence>
        {showDeadManPrompt && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in-95 duration-200">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`max-w-md w-full p-6 shadow-2xl transition border ${
                isMinecraft
                  ? "bg-[#faf3dd] border-4 border-black text-black font-mono"
                  : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 rounded-3xl"
              }`}
            >
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-14 w-14 rounded-full bg-amber-50 dark:bg-amber-955/45 text-amber-500 mb-4 items-center">
                  <span className="text-2xl animate-bounce">⏳</span>
                </div>
                <h3 className={`text-base font-bold ${isMinecraft ? "text-black" : "text-slate-850 dark:text-slate-50"}`}>
                  Are you still studying?
                </h3>
                <p className={`text-xs mt-2 leading-relaxed ${isMinecraft ? "text-stone-700" : "text-slate-500 dark:text-slate-400"}`}>
                  It's time for a quick proof of life check to keep your statistics accurate and avoid forgotten timers!
                </p>

                {/* Grace period countdown timer */}
                <div className="my-5 p-4 rounded-2xl bg-amber-50/65 dark:bg-amber-950/15 border border-amber-100 dark:border-amber-900/40">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1">
                    Grace Period Countdown
                  </span>
                  <span className="text-3xl font-mono font-bold tracking-tight text-amber-700 dark:text-amber-400">
                    {(() => {
                      const limitGrace = 180;
                      const secondsPassed = Math.floor((Date.now() - deadManPromptTriggeredAtTimeRef.current) / 1000);
                      const remainingSecs = Math.max(0, limitGrace - secondsPassed);
                      const mins = Math.floor(remainingSecs / 60);
                      const secs = remainingSecs % 60;
                      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
                    })()}
                  </span>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1.5 leading-normal">
                    If you don't respond, we'll automatically pause your timer at the moment this prompt appeared and retroactively trim the wasted time.
                  </p>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      // Save and cap session at the dead man timer display trigger
                      onSaveSession(
                        deadManPromptElapsedRef.current,
                        "Saved (Checked out early during focus check-in)",
                        taskInput || "Study block",
                        activeSubjectId || undefined
                      );
                      resetTimer();
                      setShowDeadManPrompt(false);
                      updateLastProofOfLife(0);
                    }}
                    className={`flex-1 px-4 py-2.5 text-xs font-semibold border transition cursor-pointer ${
                      isMinecraft
                        ? "bg-[#faf3dd] border-2 border-stone-800 text-stone-850 hover:bg-stone-100"
                        : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 text-slate-500 dark:text-slate-400 rounded-xl"
                    }`}
                  >
                    No, log & stop
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      // Confirm still studying, set proof of life tracking back to current timer
                      updateLastProofOfLife(elapsed);
                      setShowDeadManPrompt(false);
                      if (notificationSound !== "none") {
                        audioEngine.playNotification(notificationSound, notificationVolume);
                      }
                    }}
                    className={`flex-1 px-4 py-2.5 text-xs font-bold text-white transition cursor-pointer shadow-xs ${
                      isMinecraft
                        ? "bg-green-700 hover:bg-green-600 border-2 border-white"
                        : "bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 rounded-xl"
                    }`}
                  >
                    Yes, I'm still studying!
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
