/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { X, ShieldCheck, Scale, Cookie, Printer, Check, Copy } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface LegalCenterProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: "privacy" | "terms" | "cookie";
  siteTheme: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
}

export const LegalCenter: React.FC<LegalCenterProps> = ({
  isOpen,
  onClose,
  defaultTab = "privacy",
  siteTheme
}) => {
  const [activeTab, setActiveTab] = useState<"privacy" | "terms" | "cookie">(defaultTab);
  const [copied, setCopied] = useState(false);

  const isMinecraft = siteTheme === 'minecraft' || siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end';

  if (!isOpen) return null;

  // Style helper classes based on theme
  const overlayClass = "fixed inset-0 bg-black/65 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto";
  
  const modalClass = isMinecraft
    ? "mc-card w-full max-w-3xl my-8 relative flex flex-col max-h-[85vh] text-left"
    : siteTheme === 'mac'
      ? "bg-slate-900/90 dark:bg-slate-900/95 border border-slate-700/50 backdrop-blur-xl w-full max-w-3xl my-8 rounded-[28px] shadow-2xl relative flex flex-col max-h-[85vh] text-slate-100 overflow-hidden text-left"
      : "bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800 w-full max-w-3xl my-8 rounded-3xl shadow-xl relative flex flex-col max-h-[85vh] text-slate-800 dark:text-slate-100 overflow-hidden text-left";

  const headerClass = isMinecraft
    ? "border-b-4 border-stone-800 p-4 flex items-center justify-between bg-stone-700"
    : siteTheme === 'mac'
      ? "border-b border-slate-800 p-5 flex items-center justify-between bg-slate-900/50"
      : "border-b border-slate-100 dark:border-slate-900 p-5 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50";

  const bodyClass = "p-6 overflow-y-auto flex-1 space-y-6 text-sm leading-relaxed scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800";

  const textHeadingClass = isMinecraft
    ? "text-sm font-bold font-mono text-yellow-400 mt-4 mb-2 uppercase tracking-wide"
    : "text-base font-bold text-slate-900 dark:text-white mt-6 mb-3 tracking-tight";

  const textParagraphClass = isMinecraft
    ? "font-mono text-xs text-stone-300 mb-4"
    : "text-slate-600 dark:text-slate-350 mb-4 font-sans";

  const bulletListClass = isMinecraft
    ? "list-disc pl-5 mb-4 font-mono text-xs text-stone-300 space-y-2"
    : "list-disc pl-5 mb-4 font-sans text-slate-600 dark:text-slate-350 space-y-2";

  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = () => {
    let textToCopy = "";
    if (activeTab === "privacy") {
      textToCopy = privacyPolicyText;
    } else if (activeTab === "terms") {
      textToCopy = termsOfServiceText;
    } else {
      textToCopy = cookiePolicyText;
    }

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={overlayClass} onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.2 }}
        className={modalClass}
        onClick={(e) => e.stopPropagation()}
      >
        {/* macOS Windows Header Buttons Style */}
        {siteTheme === 'mac' && (
          <div className="absolute top-4 left-5 flex gap-1.5 z-25">
            <button onClick={onClose} className="w-3 h-3 rounded-full bg-[#ff5f56] hover:brightness-75 transition-all outline-none" title="Close" />
            <span className="w-3 h-3 rounded-full bg-[#ffbd2e] opacity-40" />
            <span className="w-3 h-3 rounded-full bg-[#27c93f] opacity-40" />
          </div>
        )}

        {/* Header Title */}
        <div className={headerClass}>
          <div className={siteTheme === 'mac' ? "pl-14" : ""}>
            <h2 className={`text-base font-bold tracking-tight ${
              isMinecraft 
                ? "text-white font-mono" 
                : siteTheme === 'mac'
                  ? "text-white font-sans"
                  : "text-slate-900 dark:text-white"
            }`}>
              ⚖️ Legal Center & Agreements
            </h2>
            <p className={`text-[10px] ${isMinecraft ? "text-stone-300 font-mono" : "text-slate-400 font-sans"}`}>
              Review our Privacy Policy, Terms of Service, and Cookie Policy before launching.
            </p>
          </div>

          {/* Close Action (non-mac or standard minecraft close) */}
          {siteTheme !== 'mac' && (
            <button
              onClick={onClose}
              className={`p-1.5 rounded-lg transition-colors ${
                isMinecraft
                  ? "mc-btn p-1 text-white"
                  : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900"
              }`}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Tabs Control Row */}
        <div className={`px-6 py-2.5 border-b flex items-center justify-between flex-wrap gap-2 ${
          isMinecraft
            ? "border-stone-800 bg-stone-800/50"
            : siteTheme === 'mac'
              ? "border-slate-800 bg-slate-950/40"
              : "border-slate-100 dark:border-slate-900 bg-slate-50/50 dark:bg-slate-950/20"
        }`}>
          <div className="flex gap-2">
            {[
              { id: "privacy", label: "Privacy Policy", icon: <ShieldCheck size={13} /> },
              { id: "terms", label: "Terms of Service", icon: <Scale size={13} /> },
              { id: "cookie", label: "Cookie Policy", icon: <Cookie size={13} /> }
            ].map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
                    isMinecraft
                      ? isSelected
                        ? "mc-btn-active text-yellow-400 font-mono"
                        : "mc-btn text-stone-300 font-mono"
                      : siteTheme === 'mac'
                        ? isSelected
                          ? "bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-sm"
                          : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 rounded-xl"
                        : isSelected
                          ? "bg-emerald-500 text-white rounded-xl shadow-xs"
                          : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-xl"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Quick copy / print tools */}
          <div className="flex gap-1.5">
            <button
              onClick={handleCopyText}
              className={`p-1.5 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
                isMinecraft
                  ? "mc-btn text-white"
                  : siteTheme === 'mac'
                    ? "text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded-lg"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 px-2 py-1 rounded-lg"
              }`}
              title="Copy active legal text to clipboard"
            >
              {copied ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
              {copied ? "Copied!" : "Copy Raw"}
            </button>
            <button
              onClick={handlePrint}
              className={`p-1.5 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
                isMinecraft
                  ? "mc-btn text-white"
                  : siteTheme === 'mac'
                    ? "text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded-lg"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 px-2 py-1 rounded-lg"
              }`}
              title="Print Policy"
            >
              <Printer size={11} />
              Print
            </button>
          </div>
        </div>

        {/* Content Panel */}
        <div className={bodyClass}>
          {activeTab === "privacy" && (
            <div>
              <h3 className={textHeadingClass}>🔒 Privacy Policy</h3>
              <p className="text-[10px] text-slate-400 mb-4 font-mono">Last Updated: July 1, 2026</p>
              
              <p className={textParagraphClass}>
                This Privacy Policy describes how our Academic Study Tracker & AI Companion ("we", "us", or "the App") collects, uses, and protects your information when you use our application, sync logs with our secure Firebase cloud features, or interact with our built-in AI companion and camera features.
              </p>

              <h4 className={textHeadingClass}>1. Information We Collect</h4>
              <p className={textParagraphClass}>
                To provide you with high-utility academic organization tools, we collect the following categories of data:
              </p>
              <ul className={bulletListClass}>
                <li><strong>Account Information:</strong> If you register for an account via our Firebase Authentication service, we collect your email address and secure password hashes to identify your session and permit secure cross-device syncs.</li>
                <li><strong>Study Tracking Metrics:</strong> We log focused study durations, timestamps, associated academic subjects, customizable tag colors, manually recorded study logs, and user-input goals/targets.</li>
                <li><strong>AI Tutoring Inputs:</strong> Conversations, prompts, and study materials you submit to the AI Companion are transmitted securely to process your learning assistant actions.</li>
              </ul>

              <h4 className={textHeadingClass}>2. Important Camera & Video Privacy Guarantee</h4>
              <p className={textParagraphClass}>
                The App includes a "Camera Study Presence Detection" feature. We hold a strict zero-recording, zero-collection policy for your camera feed:
              </p>
              <ul className={bulletListClass}>
                <li>All video framing and computer-vision presence calculations are executed <strong>100% locally on your own browser device</strong> using highly optimized canvas pixel manipulation.</li>
                <li>Absolutely <strong>zero camera video feed, images, snapshots, or raw video streams are saved, stored, or sent across the network</strong> to our server, database, or any third party.</li>
                <li>The camera stream is used purely as a transient input to determine if a student is actively at their workstation. Closing the timer or toggling the camera off completely terminates the process immediately.</li>
              </ul>

              <h4 className={textHeadingClass}>3. AI Processing and Data Third Parties</h4>
              <p className={textParagraphClass}>
                We use top-tier, compliant third-party infrastructure to power advanced services:
              </p>
              <ul className={bulletListClass}>
                <li><strong>Google Cloud Firebase (Firestore & Auth):</strong> Serves as our primary relational backend to store your account metrics, study blocks, and personalized settings securely.</li>
                <li><strong>Google Gemini API:</strong> Powers our intelligent AI Study Companion Suite. Prompt queries, flashcard generations, and quiz requests are proxy-submitted to Gemini. User prompts are not used to train global public models.</li>
              </ul>

              <h4 className={textHeadingClass}>4. Data Security & Storage Controls</h4>
              <p className={textParagraphClass}>
                If you operate in <strong>Guest Offline Mode</strong>, all metrics are stored exclusively in your browser's local sandbox storage (`localStorage`) and can be cleared instantly via the "Clear All Data" action. If you register, metrics are protected using modern Firestore Security Rules allowing only verified users to query, edit, or delete their own data records.
              </p>

              <h4 className={textHeadingClass}>5. Your Rights and Deletion</h4>
              <p className={textParagraphClass}>
                You maintain complete authority over your study logs. You can delete individual study sessions from the "History Log Ledger", clear your subject classifications, or wipe all records completely through the Settings panel at any time.
              </p>
            </div>
          )}

          {activeTab === "terms" && (
            <div>
              <h3 className={textHeadingClass}>⚖️ Terms of Service</h3>
              <p className="text-[10px] text-slate-400 mb-4 font-mono">Last Updated: July 1, 2026</p>

              <p className={textParagraphClass}>
                Welcome to our Academic Study Tracker ("the Service"). By accessing our app, creating an account, or deploying our local features, you agree to comply with and be bound by the following Terms of Service. Please review them carefully.
              </p>

              <h4 className={textHeadingClass}>1. Description of Service</h4>
              <p className={textParagraphClass}>
                The Service provides an academic tracking interface equipped with focal pomodoro-style timers, category subject tags, performance analytics, customized email report options, Google/Firebase database synchronization, and Gemini-based AI tutoring and flashcard generators.
              </p>

              <h4 className={textHeadingClass}>2. Account Registration and Responsibility</h4>
              <p className={textParagraphClass}>
                When creating an account to synchronize study blocks, you agree to:
              </p>
              <ul className={bulletListClass}>
                <li>Provide a valid and accessible email address.</li>
                <li>Maintain the confidentiality of your credentials and account password.</li>
                <li>Accept full responsibility for all activities, study sessions, and notes entered under your authenticated credentials.</li>
              </ul>

              <h4 className={textHeadingClass}>3. Permitted and Prohibited Conduct</h4>
              <p className={textParagraphClass}>
                The Service is provided strictly for individual academic learning, productivity, and study optimization purposes. You agree not to:
              </p>
              <ul className={bulletListClass}>
                <li>Input malicious scripts, SQL injections, or security exploits to alter Firebase storage or query limits.</li>
                <li>Saturate the AI Study Companion Suite with abusive, illegal, or automated bot prompts.</li>
                <li>Reverse-engineer or attempt to compromise authentication guards in our database layers.</li>
              </ul>

              <h4 className={textHeadingClass}>4. AI Tutor Usage Disclaimer</h4>
              <p className={textParagraphClass}>
                Our AI Companion provides active-recall flashcards, practice quizzes, and explanatory tutoring powered by artificial intelligence models. While designed to enhance productivity, the output is generated by third-party language processing models and may occasionally contain inaccuracies. Users should verify critical educational formulas or academic dates with official syllabus guidelines.
              </p>

              <h4 className={textHeadingClass}>5. Limitation of Liability</h4>
              <p className={textParagraphClass}>
                The Service is provided on an "as is" and "as available" basis without warranties of any kind. We shall not be liable for any study streaks lost due to local browser storage clears, unexpected network interruptions, or server-side sync delays.
              </p>

              <h4 className={textHeadingClass}>6. Termination of Accounts</h4>
              <p className={textParagraphClass}>
                We reserve the right to temporarily suspend or permanently terminate study accounts that violate these guidelines, execute denial-of-service queries against our databases, or compromise other academic user accounts.
              </p>
            </div>
          )}

          {activeTab === "cookie" && (
            <div>
              <h3 className={textHeadingClass}>🍪 Cookie & Local Storage Policy</h3>
              <p className="text-[10px] text-slate-400 mb-4 font-mono">Last Updated: July 1, 2026</p>

              <p className={textParagraphClass}>
                Our application utilizes browser Cookies and local storage engines (`localStorage`) to provide you with a high-fidelity, responsive, and personalized study workstation. This Cookie Policy explains the type and purpose of the technologies we apply.
              </p>

              <h4 className={textHeadingClass}>1. What are Cookies and Local Storage?</h4>
              <p className={textParagraphClass}>
                Cookies are small files placed on your device by websites, whereas local storage (`localStorage`) is a secure client-side storage database built directly inside your browser. Both technologies allow us to remember information about your settings and sessions to keep the application functioning seamlessly.
              </p>

              <h4 className={textHeadingClass}>2. Essential Cookies We Use</h4>
              <p className={textParagraphClass}>
                We use secure, essential session-handling technologies for core systems:
              </p>
              <ul className={bulletListClass}>
                <li><strong>Firebase Authentication Tokens:</strong> Secure cookies and session storage elements are maintained to keep you securely signed in to your study profile. This prevents you from needing to re-authenticate every time you refresh your study dashboard.</li>
              </ul>

              <h4 className={textHeadingClass}>3. Local Storage Preferences (Offline-First Design)</h4>
              <p className={textParagraphClass}>
                Because our app is engineered with high-efficiency offline capabilities, we store local configuration parameters within your browser's persistent sandbox (`localStorage`):
              </p>
              <ul className={bulletListClass}>
                <li><strong>Study Session Logs (`st_sessions`):</strong> Stores your historical study segments so you can track logs immediately even when offline.</li>
                <li><strong>Custom Subjects and Deadlines (`st_subjects`, `st_countdowns`):</strong> Retains your academic course listings and exam countdown dates.</li>
                <li><strong>Aesthetic Settings (`st_site_theme`, `st_dark_mode`):</strong> Remembers your preferred study environment theme (Minimalist, macOS style, or Minecraft-inspired) and high-contrast dark mode toggle state.</li>
              </ul>

              <h4 className={textHeadingClass}>4. How to Manage and Clear Storage</h4>
              <p className={textParagraphClass}>
                You can configure your browser to decline all cookies or notify you when a cookie is dispatched. However, disabling all cookies will disrupt Firebase account log-ins. You can purge all local storage configurations and cached records safely at any time by navigating to our Settings tab and clicking the red "Reset/Clear All Data" action.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions / Close Button */}
        <div className={`p-4 border-t flex items-center justify-end gap-3 ${
          isMinecraft
            ? "border-stone-800 bg-stone-700"
            : siteTheme === 'mac'
              ? "border-slate-800 bg-slate-900/50"
              : "border-slate-100 dark:border-slate-900 bg-slate-50/50 dark:bg-slate-950/50"
        }`}>
          <button
            onClick={onClose}
            className={`px-4 py-2 text-xs font-bold transition duration-150 cursor-pointer ${
              isMinecraft
                ? "mc-btn text-white bg-[#10b981]"
                : siteTheme === 'mac'
                  ? "bg-slate-850 hover:bg-slate-800 text-white rounded-xl px-5"
                  : "bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-900 rounded-xl px-5"
            }`}
          >
            I Understand & Accept
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// Raw Text Exports for Copy Clipboard Support
const privacyPolicyText = `Privacy Policy - Academic Study Tracker
Last Updated: July 1, 2026

This Privacy Policy describes how our Academic Study Tracker & AI Companion ("we", "us", or "the App") collects, uses, and protects your information when you use our application, sync logs with our secure Firebase cloud features, or interact with our built-in AI companion and camera features.

1. Information We Collect
To provide you with high-utility academic organization tools, we collect the following categories of data:
- Account Information: If you register for an account via our Firebase Authentication service, we collect your email address and secure password hashes to identify your session and permit secure cross-device syncs.
- Study Tracking Metrics: We log focused study durations, timestamps, associated academic subjects, customizable tag colors, manually recorded study logs, and user-input goals/targets.
- AI Tutoring Inputs: Conversations, prompts, and study materials you submit to the AI Companion are transmitted securely to process your learning assistant actions.

2. Important Camera & Video Privacy Guarantee
The App includes a "Camera Study Presence Detection" feature. We hold a strict zero-recording, zero-collection policy for your camera feed:
- All video framing and computer-vision presence calculations are executed 100% locally on your own browser device using highly optimized canvas pixel manipulation.
- Absolutely zero camera video feed, images, snapshots, or raw video streams are saved, stored, or sent across the network to our server, database, or any third party.
- The camera stream is used purely as a transient input to determine if a student is actively at their workstation. Closing the timer or toggling the camera off completely terminates the process immediately.

3. AI Processing and Data Third Parties
We use top-tier, compliant third-party infrastructure to power advanced services:
- Google Cloud Firebase (Firestore & Auth): Serves as our primary relational backend to store your account metrics, study blocks, and personalized settings securely.
- Google Gemini API: Powers our intelligent AI Study Companion Suite. Prompt queries, flashcard generations, and quiz requests are proxy-submitted to Gemini. User prompts are not used to train global public models.

4. Data Security & Storage Controls
If you operate in Guest Offline Mode, all metrics are stored exclusively in your browser's local sandbox storage (localStorage) and can be cleared instantly via the "Clear All Data" action. If you register, metrics are protected using modern Firestore Security Rules allowing only verified users to query, edit, or delete their own data records.

5. Your Rights and Deletion
You maintain complete authority over your study logs. You can delete individual study sessions from the "History Log Ledger", clear your subject classifications, or wipe all records completely through the Settings panel at any time.`;

const termsOfServiceText = `Terms of Service - Academic Study Tracker
Last Updated: July 1, 2026

Welcome to our Academic Study Tracker ("the Service"). By accessing our app, creating an account, or deploying our local features, you agree to comply with and be bound by the following Terms of Service. Please review them carefully.

1. Description of Service
The Service provides an academic tracking interface equipped with focal pomodoro-style timers, category subject tags, performance analytics, customized email report options, Google/Firebase database synchronization, and Gemini-based AI tutoring and flashcard generators.

2. Account Registration and Responsibility
When creating an account to synchronize study blocks, you agree to:
- Provide a valid and accessible email address.
- Maintain the confidentiality of your credentials and account password.
- Accept full responsibility for all activities, study sessions, and notes entered under your authenticated credentials.

3. Permitted and Prohibited Conduct
The Service is provided strictly for individual academic learning, productivity, and study optimization purposes. You agree not to:
- Input malicious scripts, SQL injections, or security exploits to alter Firebase storage or query limits.
- Saturate the AI Study Companion Suite with abusive, illegal, or automated bot prompts.
- Reverse-engineer or attempt to compromise authentication guards in our database layers.

4. AI Tutor Usage Disclaimer
Our AI Companion provides active-recall flashcards, practice quizzes, and explanatory tutoring powered by artificial intelligence models. While designed to enhance productivity, the output is generated by third-party language processing models and may occasionally contain inaccuracies. Users should verify critical educational formulas or academic dates with official syllabus guidelines.

5. Limitation of Liability
The Service is provided on an "as is" and "as available" basis without warranties of any kind. We shall not be liable for any study streaks lost due to local browser storage clears, unexpected network interruptions, or server-side sync delays.

6. Termination of Accounts
We reserve the right to temporarily suspend or permanently terminate study accounts that violate these guidelines, execute denial-of-service queries against our databases, or compromise other academic user accounts.`;

const cookiePolicyText = `Cookie & Local Storage Policy - Academic Study Tracker
Last Updated: July 1, 2026

Our application utilizes browser Cookies and local storage engines (localStorage) to provide you with a high-fidelity, responsive, and personalized study workstation. This Cookie Policy explains the type and purpose of the technologies we apply.

1. What are Cookies and Local Storage?
Cookies are small files placed on your device by websites, whereas local storage (localStorage) is a secure client-side storage database built directly inside your browser. Both technologies allow us to remember information about your settings and sessions to keep the application functioning seamlessly.

2. Essential Cookies We Use
We use secure, essential session-handling technologies for core systems:
- Firebase Authentication Tokens: Secure cookies and session storage elements are maintained to keep you securely signed in to your study profile. This prevents you from needing to re-authenticate every time you refresh your study dashboard.

3. Local Storage Preferences (Offline-First Design)
Because our app is engineered with high-efficiency offline capabilities, we store local configuration parameters within your browser's persistent sandbox (localStorage):
- Study Session Logs (st_sessions): Stores your historical study segments so you can track logs immediately even when offline.
- Custom Subjects and Deadlines (st_subjects, st_countdowns): Retains your academic course listings and exam countdown dates.
- Aesthetic Settings (st_site_theme, st_dark_mode): Remembers your preferred study environment theme (Minimalist, macOS style, or Minecraft-inspired) and high-contrast dark mode toggle state.

4. How to Manage and Clear Storage
You can configure your browser to decline all cookies or notify you when a cookie is dispatched. However, disabling all cookies will disrupt Firebase account log-ins. You can purge all local storage configurations and cached records safely at any time by navigating to our Settings tab and clicking the red "Reset/Clear All Data" action.`;
