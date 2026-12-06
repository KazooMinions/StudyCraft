/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { 
  Camera, CameraOff, ShieldCheck, Activity, 
  AlertTriangle, Maximize2, Minimize2, Layers, 
  Sparkles, Check, UserCheck, Loader2
} from "lucide-react";
import { motion } from "motion/react";
import { FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";

interface CameraStudyDetectorProps {
  isSessionRunning: boolean;
  onPresenceChange: (isPresent: boolean) => void;
  siteTheme?: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
}

export const CameraStudyDetector: React.FC<CameraStudyDetectorProps> = ({
  isSessionRunning,
  onPresenceChange,
  siteTheme = "minimalist",
}) => {
  const isMinecraft = siteTheme === "minecraft" || siteTheme === "minecraft_nether" || siteTheme === "minecraft_end";
  
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  
  // HUD UI and State toggles
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [isCameraClosed, setIsCameraClosed] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"inline" | "floating">("inline");
  const [showTutorial, setShowTutorial] = useState<boolean>(true);
  
  // Detection status states
  const [isPresent, setIsPresent] = useState<boolean>(true);
  const [numFacesDetected, setNumFacesDetected] = useState<number>(0);
  const [detectionScore, setDetectionScore] = useState<number>(100);
  const [fps, setFps] = useState<number>(0);
  const [diagnosticMsg, setDiagnosticMsg] = useState<string>("Initializing face tracker...");
  const [modelLoading, setModelLoading] = useState<boolean>(true);
  const [modelError, setModelError] = useState<boolean>(false);

  // Stale closure guards - Refs that mirror the current state
  const isPresentRef = useRef<boolean>(true);
  const onPresenceChangeRef = useRef(onPresenceChange);
  
  // Hysteresis sticky tracking refs
  const presentConsecutiveSinceRef = useRef<number | null>(null);
  const absentConsecutiveSinceRef = useRef<number | null>(null);
  const lastFaceDetectedAtRef = useRef<number | null>(null);

  // Throttled frame processing timestamp and detections cache
  const lastDetectionTimestampRef = useRef<number>(0);
  const lastDetectionsRef = useRef<any[]>([]);

  // FPS tracking refs
  const lastFpsTimestampRef = useRef<number>(Date.now());
  const frameCountRef = useRef<number>(0);

  // Ref to the actual FaceDetector instance
  const faceDetectorRef = useRef<FaceDetector | null>(null);

  // Keep callback ref updated to prevent stale callbacks
  useEffect(() => {
    onPresenceChangeRef.current = onPresenceChange;
  }, [onPresenceChange]);

  // Sync initial presence state on mount
  useEffect(() => {
    onPresenceChange(isPresentRef.current);
  }, []);

  // Load MediaPipe FaceDetector Model on mount
  useEffect(() => {
    let active = true;
    const initDetector = async () => {
      try {
        setDiagnosticMsg("Loading on-device face AI...");
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
        );
        if (!active) return;
        
        const detector = await FaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
            delegate: "GPU"
          },
          runningMode: "VIDEO"
        });
        
        if (!active) {
          detector.close();
          return;
        }
        
        faceDetectorRef.current = detector;
        setModelLoading(false);
        setDiagnosticMsg("On-device face tracking active.");
      } catch (err) {
        console.error("Failed to load FaceDetector model:", err);
        console.warn("Face detector in fail-open mode: defaulting student presence to true.");
        setModelError(true);
        setModelLoading(false);
        setDiagnosticMsg("Model failed. Fail-open tracking active.");
        
        // Fail-open: default to present if model fails to load
        setIsPresent(true);
        isPresentRef.current = true;
        onPresenceChangeRef.current(true);
      }
    };

    initDetector();

    return () => {
      active = false;
      if (faceDetectorRef.current) {
        faceDetectorRef.current.close();
        faceDetectorRef.current = null;
      }
    };
  }, []);

  // Initialize and stop webcam based on whether the session is running
  useEffect(() => {
    if (isSessionRunning && !isCameraClosed) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isSessionRunning, isCameraClosed]);

  // Proactively resume video if it gets paused by the browser when hidden/revealed
  useEffect(() => {
    if (!isMinimized && isSessionRunning && videoRef.current && videoRef.current.paused) {
      videoRef.current.play().catch(err => {
        console.warn("Video resume on expansion failed:", err);
      });
    }
  }, [isMinimized, isSessionRunning]);

  const startCamera = async () => {
    try {
      setDiagnosticMsg("Requesting camera access...");
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: "user"
        },
        audio: false,
      });
      
      setStream(mediaStream);
      streamRef.current = mediaStream;
      setHasPermission(true);

      // Lock Camera Exposure / White-Balance if supported to stabilize input
      const track = mediaStream.getVideoTracks()[0];
      if (track && typeof track.applyConstraints === "function") {
        track.applyConstraints({
          advanced: [
            { exposureMode: "manual" },
            { whiteBalanceMode: "manual" }
          ]
        } as any).catch(() => {
          // Silent catch: constraints not supported on all cameras/browsers
        });
      }

      setDiagnosticMsg(modelLoading ? "Loading model..." : "Camera active. AI tracking running.");
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.play().then(() => {
              startAnalysisLoop();
            }).catch(playErr => {
              console.warn("Video playback start failed:", playErr);
            });
          }
        };
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setHasPermission(false);
      setDiagnosticMsg("Camera access blocked. Fail-open active.");
      
      // Fail-open: default to present if camera is blocked/denied
      isPresentRef.current = true;
      setIsPresent(true);
      onPresenceChangeRef.current(true);
    }
  };

  const stopCamera = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    
    const activeStream = streamRef.current || stream;
    if (activeStream) {
      activeStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {
          console.warn("Failed to stop track:", e);
        }
      });
      streamRef.current = null;
      setStream(null);
    }

    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch (e) {
        // silent catch
      }
    }

    presentConsecutiveSinceRef.current = null;
    absentConsecutiveSinceRef.current = null;
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        if (containerRef.current.requestFullscreen) {
          await containerRef.current.requestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
      }
    } catch (err) {
      console.warn("Fullscreen toggle failed:", err);
    }
  };

  const startAnalysisLoop = () => {
    const analyze = () => {
      // Proactively ensure video is playing if session is running
      if (videoRef.current && videoRef.current.paused && isSessionRunning) {
        videoRef.current.play().catch(() => {});
      }

      if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) {
        animationFrameRef.current = requestAnimationFrame(analyze);
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");

      let processingCanvas = canvas;
      let processingCtx = ctx;

      // Always ensure we have offscreen rendering capabilities even if minimized
      if (!processingCanvas || !processingCtx) {
        processingCanvas = document.createElement("canvas");
        processingCanvas.width = 320;
        processingCanvas.height = 240;
        processingCtx = processingCanvas.getContext("2d");
      }

      if (processingCtx && processingCanvas) {
        const width = processingCanvas.width;
        const height = processingCanvas.height;

        // Draw current video frames at buttery 60 FPS
        processingCtx.drawImage(video, 0, 0, width, height);

        // Frame rendering rate calculation
        frameCountRef.current += 1;
        const now = Date.now();
        const elapsedFpsTime = now - lastFpsTimestampRef.current;
        if (elapsedFpsTime >= 1000) {
          setFps(Math.round((frameCountRef.current * 1000) / elapsedFpsTime));
          frameCountRef.current = 0;
          lastFpsTimestampRef.current = now;
        }

        // --- THROTTLED AI FACE DETECTION (runs at ~4 FPS/250ms interval) ---
        if (faceDetectorRef.current && now - lastDetectionTimestampRef.current >= 250) {
          lastDetectionTimestampRef.current = now;
          try {
            const results = faceDetectorRef.current.detectForVideo(video, now);
            const detections = results.detections || [];
            lastDetectionsRef.current = detections;

            const faceCount = detections.length;
            setNumFacesDetected(faceCount);

            // Fetch the highest confidence score across all found faces
            const maxScore = detections.reduce((max, d) => {
              const score = d.categories?.[0]?.score ?? 0;
              return score > max ? score : max;
            }, 0);
            
            setDetectionScore(Math.round(maxScore * 100));

            const faceDetected = faceCount > 0;

            // --- HYSTERESIS CONSECUTIVE STICKY SYSTEM ---
            // Only toggle PRESENT after 2.5s consecutive detection; ABSENT after 15s consecutive empty frames.
            if (faceDetected) {
              absentConsecutiveSinceRef.current = null;

              // If the gap since the last detected frame is too large (e.g. background tab), restart tracking
              if (lastFaceDetectedAtRef.current !== null && now - lastFaceDetectedAtRef.current > 1500) {
                presentConsecutiveSinceRef.current = now;
              } else if (presentConsecutiveSinceRef.current === null) {
                presentConsecutiveSinceRef.current = now;
              }

              lastFaceDetectedAtRef.current = now;

              const presenceDuration = now - presentConsecutiveSinceRef.current;
              if (!isPresentRef.current) {
                if (presenceDuration >= 2500) {
                  isPresentRef.current = true;
                  setIsPresent(true);
                  onPresenceChangeRef.current(true);
                  setDiagnosticMsg("Student studying. Tracking active.");
                } else {
                  const countdown = Math.ceil((2500 - presenceDuration) / 1000);
                  setDiagnosticMsg(`Face detected. Confirming in ${countdown}s...`);
                }
              } else {
                setDiagnosticMsg(`Student detected (${Math.round(maxScore * 100)}% fit)`);
              }
            } else {
              presentConsecutiveSinceRef.current = null;
              lastFaceDetectedAtRef.current = null;

              if (absentConsecutiveSinceRef.current === null) {
                absentConsecutiveSinceRef.current = now;
              }

              const absenceDuration = now - absentConsecutiveSinceRef.current;
              if (isPresentRef.current) {
                if (absenceDuration >= 15000) {
                  isPresentRef.current = false;
                  setIsPresent(false);
                  onPresenceChangeRef.current(false);
                  setDiagnosticMsg("Seat vacant. Away timer started.");
                } else {
                  const countdown = Math.ceil((15000 - absenceDuration) / 1000);
                  setDiagnosticMsg(`No face detected. Absent warning in ${countdown}s...`);
                }
              } else {
                setDiagnosticMsg("Seat vacant. Timer standby.");
              }
            }
          } catch (detErr) {
            console.error("On-device face detection run failure:", detErr);
          }
        }

        // --- DRAW NEON HIGH-TECH TARGET BOUNDING BOX OVERLAYS ---
        if (canvas && ctx) {
          const detections = lastDetectionsRef.current;

          detections.forEach((detection, index) => {
            const bbox = detection.boundingBox;
            if (bbox) {
              // Scale coordinates based on native video dimensions to support scaling safely
              const videoW = video.videoWidth || 320;
              const videoH = video.videoHeight || 240;

              const scaleX = width / videoW;
              const scaleY = height / videoH;

              const x = bbox.originX * scaleX;
              const y = bbox.originY * scaleY;
              const w = bbox.width * scaleX;
              const h = bbox.height * scaleY;

              // Assign custom styles matching the user's active theme
              let accentColor = "rgba(16, 185, 129, 0.85)"; // Emerald
              let fillColor = "rgba(16, 185, 129, 0.08)";
              let labelTextCol = "#34d399";

              if (siteTheme === "minecraft_nether") {
                accentColor = "rgba(239, 68, 68, 0.85)";
                fillColor = "rgba(239, 68, 68, 0.08)";
                labelTextCol = "#f87171";
              } else if (siteTheme === "minecraft_end") {
                accentColor = "rgba(168, 85, 247, 0.85)";
                fillColor = "rgba(168, 85, 247, 0.08)";
                labelTextCol = "#c084fc";
              } else if (siteTheme === "mac") {
                accentColor = "rgba(14, 165, 233, 0.85)";
                fillColor = "rgba(14, 165, 233, 0.08)";
                labelTextCol = "#38bdf8";
              }

              // Draw beautiful soft transparent background
              ctx.fillStyle = fillColor;
              ctx.fillRect(x, y, w, h);

              // Draw cybernetic Corner Bracket markers for a gorgeous polished sci-fi look
              ctx.strokeStyle = accentColor;
              ctx.lineWidth = 2.5;
              const lineSize = Math.min(12, w * 0.25, h * 0.25);

              // Top Left Corner Bracket
              ctx.beginPath();
              ctx.moveTo(x + lineSize, y);
              ctx.lineTo(x, y);
              ctx.lineTo(x, y + lineSize);
              ctx.stroke();

              // Top Right Corner Bracket
              ctx.beginPath();
              ctx.moveTo(x + w - lineSize, y);
              ctx.lineTo(x + w, y);
              ctx.lineTo(x + w, y + lineSize);
              ctx.stroke();

              // Bottom Left Corner Bracket
              ctx.beginPath();
              ctx.moveTo(x, y + h - lineSize);
              ctx.lineTo(x, y + h);
              ctx.lineTo(x + lineSize, y + h);
              ctx.stroke();

              // Bottom Right Corner Bracket
              ctx.beginPath();
              ctx.moveTo(x + w, y + h - lineSize);
              ctx.lineTo(x + w, y + h);
              ctx.lineTo(x + w - lineSize, y + h);
              ctx.stroke();

              // Draw fine dotted rectangle framing the face
              ctx.strokeStyle = accentColor;
              ctx.lineWidth = 0.8;
              ctx.setLineDash([3, 3]);
              ctx.strokeRect(x, y, w, h);
              ctx.setLineDash([]); // Reset dashed state

              // Draw tag label on top
              const score = detection.categories?.[0]?.score ?? 0;
              const text = `STUDENT_ID_0${index + 1} // MATCH: ${Math.round(score * 100)}%`;
              ctx.font = "bold 8px monospace";
              const textWidth = ctx.measureText(text).width;

              ctx.fillStyle = "rgba(9, 15, 29, 0.85)";
              ctx.fillRect(x, y - 13, textWidth + 6, 11);

              ctx.fillStyle = labelTextCol;
              ctx.fillText(text, x + 3, y - 5);
            }
          });

          // Smooth scanning radar sweep overlay
          const sweepY = (Date.now() / 15) % height;
          ctx.strokeStyle = siteTheme === "minecraft_nether" 
            ? "rgba(239, 68, 68, 0.2)" 
            : siteTheme === "minecraft_end" 
              ? "rgba(168, 85, 247, 0.2)" 
              : "rgba(16, 185, 129, 0.2)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, sweepY);
          ctx.lineTo(width, sweepY);
          ctx.stroke();

          // Camera target crosshair marks in the center of HUD screen
          ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(width / 2 - 8, height / 2);
          ctx.lineTo(width / 2 + 8, height / 2);
          ctx.moveTo(width / 2, height / 2 - 8);
          ctx.lineTo(width / 2, height / 2 + 8);
          ctx.stroke();
        }
      }

      animationFrameRef.current = requestAnimationFrame(analyze);
    };

    animationFrameRef.current = requestAnimationFrame(analyze);
  };

  // Render standby state when session is not active
  if (!isSessionRunning) {
    return null;
  }

  // Get matching styles based on current selected app theme
  const getThemeClasses = () => {
    switch (siteTheme) {
      case "minecraft":
        return {
          wrapper: "border-4 border-black bg-stone-800 text-stone-100 font-mono shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]",
          header: "bg-stone-700 border-b-4 border-black text-white px-2 py-1.5 font-mono",
          body: "bg-[#2e2e2e]",
          footer: "border-t-4 border-black bg-stone-900 text-stone-400 font-mono px-2 py-1.5",
          stats: "border-t-4 border-black bg-[#2e2e2e] font-mono",
          statsDivider: "border-r-4 border-black",
          textAccent: "text-green-400",
          diagnosticDot: "bg-green-500",
          buttonHover: "hover:bg-stone-600"
        };
      case "minecraft_nether":
        return {
          wrapper: "border-4 border-black bg-stone-900 text-red-200 font-mono shadow-[4px_4px_0px_0px_rgba(150,0,0,0.4)]",
          header: "bg-[#5c1313] border-b-4 border-black text-red-100 px-2 py-1.5 font-mono",
          body: "bg-[#3a0b0b]",
          footer: "border-t-4 border-black bg-[#1f0505] text-red-400 font-mono px-2 py-1.5",
          stats: "border-t-4 border-black bg-[#3a0b0b] font-mono",
          statsDivider: "border-r-4 border-black",
          textAccent: "text-red-500",
          diagnosticDot: "bg-red-500",
          buttonHover: "hover:bg-red-950"
        };
      case "minecraft_end":
        return {
          wrapper: "border-4 border-black bg-[#140f21] text-[#dfd5ec] font-mono shadow-[4px_4px_0px_0px_rgba(168,85,247,0.4)]",
          header: "bg-[#271b3d] border-b-4 border-black text-[#e9d5ff] px-2 py-1.5 font-mono",
          body: "bg-[#181126]",
          footer: "border-t-4 border-black bg-[#0c0814] text-[#a78bfa] font-mono px-2 py-1.5",
          stats: "border-t-4 border-black bg-[#181126] font-mono",
          statsDivider: "border-r-4 border-black",
          textAccent: "text-purple-400",
          diagnosticDot: "bg-purple-500",
          buttonHover: "hover:bg-purple-950"
        };
      case "mac":
        return {
          wrapper: "bg-slate-100/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/80 rounded-xl shadow-2xl backdrop-blur-md mac-card",
          header: "border-b border-slate-200/60 dark:border-slate-800/60 bg-slate-100/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-350 px-3 py-2",
          body: "bg-slate-50 dark:bg-slate-950",
          footer: "border-t border-slate-200/60 dark:border-slate-800/60 bg-slate-100/50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 px-3 py-1.5",
          stats: "border-t border-slate-200/60 dark:border-slate-800/60 bg-slate-50 dark:bg-slate-900/50",
          statsDivider: "border-r border-slate-200/60 dark:border-slate-800/60",
          textAccent: "text-sky-500",
          diagnosticDot: "bg-sky-500",
          buttonHover: "hover:bg-slate-200 dark:hover:bg-slate-800"
        };
      case "minimalist":
      default:
        return {
          wrapper: "bg-white/95 dark:bg-slate-950/95 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl backdrop-blur-md",
          header: "border-b border-slate-150 dark:border-slate-900 bg-slate-50/70 dark:bg-slate-950/70 text-slate-600 dark:text-slate-400 px-3.5 py-2.5",
          body: "bg-white dark:bg-slate-950",
          footer: "border-t border-slate-150 dark:border-slate-900 bg-slate-50/40 dark:bg-slate-950/40 text-slate-400 dark:text-slate-500 px-3 py-2",
          stats: "border-t border-slate-150 dark:border-slate-900 bg-slate-50/50 dark:bg-slate-950/50",
          statsDivider: "border-r border-slate-150 dark:border-slate-900",
          textAccent: "text-emerald-500",
          diagnosticDot: "bg-emerald-500",
          buttonHover: "hover:bg-slate-100 dark:hover:bg-slate-900"
        };
    }
  };

  const themeStyles = getThemeClasses();

  const renderHUDHeader = () => {
    return (
      <div className={`flex items-center justify-between cursor-move ${themeStyles.header}`}>
        <div className="flex items-center gap-1.5 pointer-events-none select-none">
          {siteTheme === "mac" && (
            <div className="flex gap-1.5 mr-2 shrink-0 group/traffic">
              <button 
                onClick={(e) => { 
                  e.stopPropagation(); 
                  setIsCameraClosed(true); 
                  onPresenceChange(true); 
                }}
                className="w-3 h-3 rounded-full bg-[#ff5f56] border border-[#e0443e] cursor-pointer flex items-center justify-center text-[7px] text-red-950 font-bold hover:bg-[#ff4f45] transition-all" 
                title="Close Camera Detector"
              >
                <span className="opacity-0 group-hover/traffic:opacity-100 transition-opacity leading-none select-none">×</span>
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); setIsMinimized(!isMinimized); }}
                className="w-3 h-3 rounded-full bg-[#ffbd2e] border border-[#dfa220] cursor-pointer flex items-center justify-center text-[7px] text-amber-950 font-bold hover:bg-[#ffb01f] transition-all" 
                title="Hide / Minimize Camera"
              >
                <span className="opacity-0 group-hover/traffic:opacity-100 transition-opacity leading-none select-none">-</span>
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }}
                className="w-3 h-3 rounded-full bg-[#27c93f] border border-[#1aab30] cursor-pointer flex items-center justify-center text-[6px] text-green-950 font-bold hover:bg-[#1fbe37] transition-all" 
                title="Fullscreen Camera Feed"
              >
                <span className="opacity-0 group-hover/traffic:opacity-100 transition-opacity leading-none select-none">+</span>
              </button>
            </div>
          )}
          <Activity size={12} className={`${isPresent ? "text-emerald-500 animate-pulse" : "text-amber-500 animate-bounce"} shrink-0`} />
          <span className="text-[9px] font-bold tracking-wider uppercase font-mono">
            {viewMode === "floating" ? "🛸 FLOATING CAMERA HUD" : "📷 STUDY CAMERA HUD"}
          </span>
        </div>
        
        <div className="flex items-center gap-1">
          {/* View mode buttons */}
          <div className="flex items-center gap-0.5 mr-1.5">
            <button
              onClick={() => setViewMode(viewMode === "inline" ? "floating" : "inline")}
              title={viewMode === "inline" ? "Pop out floating panel" : "Dock panel to original sidebar position"}
              className={`p-1 rounded transition cursor-pointer ${themeStyles.buttonHover}`}
            >
              <Layers size={11} className={viewMode === "floating" ? themeStyles.textAccent : "text-slate-400"} />
            </button>
            {/* Minimize / Maximize Feed Toggle */}
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className={`text-[9px] uppercase font-bold font-mono px-1.5 py-0.5 rounded cursor-pointer transition ${themeStyles.buttonHover}`}
            >
              {isMinimized ? "Show" : "Hide"}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderHUDContent = () => {
    return (
      <div className={`flex flex-col ${themeStyles.body}`}>
        {/* Viewport wrapper with exact aspect ratio */}
        <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
          {/* Render canvas overlay which has video frames + HUD tracking metrics */}
          <canvas
            ref={canvasRef}
            className="w-full h-full object-cover block [image-rendering:pixelated]"
            width="320"
            height="240"
          />

          {/* Loading on-device model overlay */}
          {modelLoading && (
            <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-4 text-center">
              <Loader2 size={24} className="text-emerald-500 animate-spin mb-2" />
              <p className="text-[10px] text-slate-300 font-bold mb-1 font-mono">
                INITIALIZING AI DETECTOR
              </p>
              <p className="text-[8px] text-slate-500 max-w-[200px] font-sans">
                Fetching neural network model local binaries. Ready in a few seconds...
              </p>
            </div>
          )}

          {/* Graceful permission missing check */}
          {hasPermission === false && (
            <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center p-4 text-center">
              <CameraOff size={24} className="text-red-500 mb-2" />
              <p className="text-[10px] text-slate-300 font-bold mb-1 font-mono">
                Camera Access Required
              </p>
              <p className="text-[8px] text-slate-500 max-w-[200px] font-sans">
                Please grant camera permissions to unlock 100% automated study detection. Defaulting to present.
              </p>
            </div>
          )}

          {/* Privacy protection stamp floating inside video stream */}
          <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-black/80 border border-slate-800/80 backdrop-blur-xs px-2 py-0.5 rounded text-[7.5px] font-semibold text-slate-300 font-sans pointer-events-none select-none shadow-md">
            <ShieldCheck size={10} className="text-blue-400 shrink-0" />
            Local Analysis Only
          </div>
        </div>

        {/* Diagnostics and HUD telemetry metrics bar */}
        <div className={`p-2 grid grid-cols-3 gap-1 text-left ${themeStyles.stats}`}>
          <div className={`space-y-0.5 pr-1 ${themeStyles.statsDivider}`}>
            <span className="text-[7.5px] uppercase font-bold text-slate-500 font-mono block">Faces Detected</span>
            <p className="text-[9px] font-mono font-bold text-slate-300 truncate">
              {modelLoading ? "Loading..." : `${numFacesDetected}`}
            </p>
          </div>
          <div className={`space-y-0.5 px-1 ${themeStyles.statsDivider}`}>
            <span className="text-[7.5px] uppercase font-bold text-slate-500 font-mono block">Confidence Score</span>
            <p className="text-[9px] font-mono font-bold text-slate-300 truncate">
              {numFacesDetected > 0 ? `${detectionScore}%` : "0%"}
            </p>
          </div>
          <div className="space-y-0.5 pl-1">
            <span className="text-[7.5px] uppercase font-bold text-slate-500 font-mono block">AI Tracking FPS</span>
            <p className="text-[9px] font-mono font-bold text-slate-300 truncate">
              {fps} FPS
            </p>
          </div>
        </div>

        {/* Diagnostic system log string footer */}
        <div className={`px-2.5 py-1.5 border-t flex items-center gap-1.5 text-[8.5px] font-mono ${themeStyles.footer}`}>
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isPresent ? "bg-emerald-500 animate-pulse" : "bg-amber-500 animate-ping"}`} />
          <span className="truncate flex-1 font-bold">{diagnosticMsg}</span>
          <span className="text-[7.5px] text-emerald-500 font-bold px-1 py-0.2 rounded bg-emerald-500/10 font-mono">ON-DEVICE</span>
        </div>

        {/* Dynamic Interactive Calibration Tips banner */}
        {showTutorial && (
          <div className="p-3 bg-blue-500/10 border-t border-blue-500/20 text-[9px] text-slate-400 dark:text-slate-300 font-sans leading-relaxed relative">
            <button 
              onClick={() => setShowTutorial(false)}
              className="absolute top-1.5 right-1.5 text-[8px] hover:text-white uppercase font-mono px-1 border border-slate-700 rounded cursor-pointer"
            >
              ✕
            </button>
            <div className="flex items-start gap-1.5">
              <Sparkles size={11} className="text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-slate-300">💡 Zero-Calibration Neural Tracking Active:</p>
                <p>
                  We are running the <strong>MediaPipe BlazeFace</strong> model in your browser. Unlike traditional camera filters, it reads face structure directly and is entirely immune to changes in room lighting or exposure!
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderHUDWindow = () => {
    return (
      <div ref={containerRef} className={`${themeStyles.wrapper} w-full overflow-hidden`}>
        {renderHUDHeader()}
        <div className={`transition-all duration-300 overflow-hidden ${isMinimized ? "h-0 opacity-0 pointer-events-none" : "h-auto opacity-100"}`}>
          {renderHUDContent()}
        </div>
      </div>
    );
  };

  // Render FLOATING / PORTALED Draggable HUD
  const renderFloatingHUD = () => {
    return createPortal(
      <motion.div
        ref={containerRef}
        drag
        dragMomentum={false}
        dragElastic={0}
        initial={{ x: window.innerWidth - 350, y: 120 }}
        style={{ 
          position: "fixed", 
          zIndex: 9999, 
          left: 0, 
          top: 0 
        }}
        className={`${themeStyles.wrapper} w-72 md:w-80 cursor-grab active:cursor-grabbing overflow-hidden shadow-2xl border border-emerald-500/10`}
      >
        {renderHUDHeader()}
        <div className={`transition-all duration-300 overflow-hidden ${isMinimized ? "h-0 opacity-0 pointer-events-none" : "h-auto opacity-100"}`}>
          {renderHUDContent()}
        </div>
      </motion.div>,
      document.body
    );
  };

  return (
    <>
      {/* Persistently Mounted background video stream node - NEVER unmounted to keep webcam feed and stream analysis fully active! */}
      <div className="hidden">
        <video
          ref={videoRef}
          width="320"
          height="240"
          preload="auto"
          muted
          playsInline
          autoPlay
        />
      </div>

      {isCameraClosed ? (
        <div className={`p-4 text-center flex flex-col items-center justify-center gap-2.5 border rounded-2xl bg-slate-50/45 dark:bg-slate-950/20 text-slate-500 ${
          isMinecraft
            ? "border-4 border-black bg-stone-900 text-stone-400 font-mono"
            : siteTheme === "mac"
              ? "border-slate-200 dark:border-slate-800 rounded-xl"
              : "border-slate-200 dark:border-slate-800 rounded-2xl"
        }`}>
          <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
            <CameraOff size={16} className="text-slate-400 dark:text-slate-500" />
          </div>
          <div className="space-y-1">
            <h5 className="text-[11px] font-bold uppercase tracking-wider font-sans text-slate-700 dark:text-slate-300">Camera Detector Closed</h5>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-normal max-w-[220px]">
              The camera study detector is closed. Manual proof of life check-ins will be used instead.
            </p>
          </div>
          <button
            onClick={() => {
              setIsCameraClosed(false);
              onPresenceChange(true);
            }}
            className={`mt-1 px-3.5 py-1.5 text-xs font-bold rounded-xl cursor-pointer shadow-xs transition hover:opacity-90 ${
              isMinecraft
                ? "border-2 border-black bg-stone-200 text-black hover:bg-white font-mono"
                : "bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-950"
            }`}
          >
            📷 Re-enable Camera Detector
          </button>
        </div>
      ) : viewMode === "floating" ? (
        <>
          {/* A elegant, styled placeholder block in the sidebar informing where the camera is detached */}
          <div className={`p-4 text-center flex flex-col items-center justify-center gap-2 border-2 border-dashed ${
            isMinecraft
              ? "border-black bg-stone-900/40 text-stone-400 font-mono"
              : siteTheme === "mac"
                ? "border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-950/20 text-slate-400"
                : "border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/30 dark:bg-slate-900/10 text-slate-400"
          }`}>
            <Layers size={18} className={`${isPresent ? "text-emerald-500 animate-pulse" : "text-amber-500 animate-bounce"}`} />
            <div className="space-y-0.5">
              <h5 className="text-[10px] font-bold uppercase tracking-wider font-mono text-slate-300">Floating Window Active</h5>
              <p className="text-[9px] text-slate-500 leading-normal max-w-[200px]">
                Camera feed is popped out! Drag it anywhere across your monitor.
              </p>
            </div>
            <button
              onClick={() => setViewMode("inline")}
              className={`mt-1.5 px-3 py-1 text-[9.5px] font-bold rounded-lg cursor-pointer transition ${
                isMinecraft
                  ? "border-2 border-black bg-stone-200 text-black hover:bg-white font-mono"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
              }`}
            >
              Maximize to Original Position
            </button>
          </div>

          {/* Draggable HUD Portal Window */}
          {renderFloatingHUD()}
        </>
      ) : (
        /* Standard inline layout inside sidebar */
        renderHUDWindow()
      )}
    </>
  );
};
