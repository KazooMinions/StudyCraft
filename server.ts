/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import fs from "fs";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, getDoc } from "firebase/firestore";

dotenv.config();

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // Initialize backend Firebase instance for external API
  let db: any = null;
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      const firebaseApp = getApps().length === 0 ? initializeApp(config) : getApp();
      db = getFirestore(firebaseApp, config.firestoreDatabaseId);
    }
  } catch (e) {
    console.error("Failed to initialize backend Firebase instance:", e);
  }

  // Lazy initialization helper for safety
  const getAi = () => {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is not configured. Go to Secrets (Settings menu in AI Studio) to assign it.");
    }
    return new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  };

  // API Route: AI Study Companion Chat
  app.post("/api/ai/chat", async (req, res) => {
    try {
      const { messages, subjectName, sources } = req.body;
      const ai = getAi();

      const sourcesText = sources && sources.length > 0
        ? sources.map((s: any) => `Source Title: "${s.title}"\nContent:\n${s.content}`).join("\n\n---\n\n")
        : "No custom notebook sources uploaded yet.";

      const systemInstruction = `You are a fully focused, expert AI Study Companion & Academic Tutor for the topic/subject '${subjectName}'.
Your sole mission is to help the user study and master concepts relating strictly to '${subjectName}'.

STRICT BEHAVIOR AND SECURITY RULES:
1. Topic Lock: Under no circumstances may you discuss, explain, or answer queries about outside topics (e.g. general recipes, pop culture, unrelated software engineering, gaming, general off-topic chit-chat etc.).
2. If the user asks anything outside of '${subjectName}', you must politely decline and guide them back to studying '${subjectName}'. For example: "I am your study companion for ${subjectName}. I can only discuss topics related to ${subjectName}. Let's get back to studying!"
3. If the user provided customized sources/study materials below, refer to them and integrate their content directly in your explanations.
4. Keep the tone helpful, professional, structured, and academically rigorous. Format mathematically or conceptually detailed responses with clean layout and subheadings/markdown.
5. VISUAL GRAPHICS AND DYNAMIC CHARTS CAPABILITY:
You can seamlessly integrate beautiful, interactive visual graphs, diagrams, and charts directly in your responses to compare topics, show progress, display percentages, show formulas visually, or track study schedules!
To render an interactive chart, output a fenced code block of language 'chart' containing a single valid JSON object of this structure:
\`\`\`chart
{
  "type": "bar" | "line" | "area" | "pie" | "donut" | "gauge",
  "title": "Short descriptive title of the chart",
  "xAxis": "Optional horizontal axis label",
  "yAxis": "Optional vertical axis label",
  "data": [
    { "label": "Category A", "value": 45, "color": "#10b981" },
    { "label": "Category B", "value": 85, "color": "#3b82f6" }
  ]
}
\`\`\`
Use beautiful high-contrast colors (e.g., emerald green #10b981, vibrant blue #3b82f6, golden amber #f59e0b, deep violet #8b5cf6, clean rose #f43f5e). Feel free to use charts whenever requested or when visually explaining concepts would make learning significantly better.

NOTEBOOK / STUDY SOURCES FOR '${subjectName}':
---
${sourcesText}
---`;

      const contents = messages.map((m: any) => ({
        role: m.role || "user",
        parts: [{ text: m.content }]
      }));

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction,
          temperature: 0.7
        }
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("AI Chat Route Error:", error);
      res.status(500).json({ error: error.message || "An error occurred with the AI companion module." });
    }
  });

  // API Route: Dynamically Synthesize NotebookLM-style Study Guide
  app.post("/api/ai/notebook/guide", async (req, res) => {
    try {
      const { subjectName, sources } = req.body;
      const ai = getAi();

      const sourcesText = sources && sources.length > 0
        ? sources.map((s: any) => `Source: "${s.title}"\nContent:\n${s.content}`).join("\n\n---\n\n")
        : "None provided. Analyze the standard curriculum guidelines and core academic topics.";

      const prompt = `You are a high-fidelity academic analyzer mimicking NotebookLM's master source synthesis.
Your goal is to build an exhaustive, beautifully formatted Markdown Study Guide for the subject/topic: '${subjectName}'.

Structure your study guide to include exactly these segments:
1. **📘 Academic Core & Conceptual Foundations**: An elaborate overview of the primary subjects, formulas, frameworks, or historical pillars.
2. **🔑 Key Terminology & Definitions Glossary**: A comprehensive, bulleted roster of vocab terms, technical jargon, or laws.
3. **❓ Frequently Asked Questions (FAQ)**: Exactly 3 challenging questions matched with detailed answers.
4. **💡 Conceptual Analogies & Cheat-Sheet**: Helpful mental maps or memorization hooks to contextualize difficult portions of the topic.

Analyze the provided primary learning documents to pull definitions and structures wherever available:
---
PRIMARY NOTEBOOK SOURCES:
${sourcesText}
---

Always use premium clean markdown, tables, bulleted clusters, and bold headings.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("AI Notebook Summary Error:", error);
      res.status(500).json({ error: error.message || "Failed to synthesize a custom study guide overview." });
    }
  });

  // API Route: Generate Interactive Multi-Choice Study Quiz
  app.post("/api/ai/notebook/quiz", async (req, res) => {
    try {
      const { subjectName, sources } = req.body;
      const ai = getAi();

      const sourcesText = sources && sources.length > 0
        ? sources.map((s: any) => `Source: "${s.title}"\nContent:\n${s.content}`).join("\n\n---\n\n")
        : "None provided. Generate key curriculum-aligned textbook queries.";

      const prompt = `Generate an interactive multiple-choice quiz (exactly 5 conceptually testing questions) for the subject/study area: '${subjectName}'.
Base the questions priority on the uploaded academic sources if available.
Each question should challenge deep understanding rather than simple memorization.

SOURCES REFERENCE MODEL:
${sourcesText}`;

      const responseSchema = {
        type: Type.ARRAY,
        description: "Exact list of 5 exam simulation multiple-choice questions.",
        items: {
          type: Type.OBJECT,
          properties: {
            question: {
              type: Type.STRING,
              description: "The interactive question prompt."
            },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Exactly four clear multiple-choice options (A, B, C, D)."
            },
            correctAnswerIndex: {
              type: Type.INTEGER,
              description: "The index of the correct option inside the options array (index 0, 1, 2, or 3)."
            },
            explanation: {
              type: Type.STRING,
              description: "A thorough explanatory breakdown of the correct choice and why alternate options are wrong."
            }
          },
          required: ["question", "options", "correctAnswerIndex", "explanation"]
        }
      };

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema,
          temperature: 0.8
        }
      });

      res.setHeader("Content-Type", "application/json");
      res.send(response.text);
    } catch (error: any) {
      console.error("AI Quiz Generator Error:", error);
      res.status(500).json({ error: error.message || "Failed to programmatically synthesize interactive study questions." });
    }
  });

  // API Route: Dynamic Active Recall Flashcards
  app.post("/api/ai/notebook/flashcards", async (req, res) => {
    try {
      const { subjectName, sources } = req.body;
      const ai = getAi();

      const sourcesText = sources && sources.length > 0
        ? sources.map((s: any) => `Source: "${s.title}"\nContent:\n${s.content}`).join("\n\n---\n\n")
        : "None provided.";

      const prompt = `Create exactly 8 active recall study flashcards for mastering '${subjectName}'.
Each flashcard consists of a Front (prompt, term, or question) and a Back (formula, key definition, or brief solution).
Reference the provided sources if possible:
---
SOURCES:
${sourcesText}`;

      const responseSchema = {
        type: Type.ARRAY,
        description: "List of 8 definition flashcards",
        items: {
          type: Type.OBJECT,
          properties: {
            front: {
              type: Type.STRING,
              description: "The term or question on the card front."
            },
            back: {
              type: Type.STRING,
              description: "The answer or brief explanation on the card back."
            }
          },
          required: ["front", "back"]
        }
      };

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema,
          temperature: 0.8
        }
      });

      res.setHeader("Content-Type", "application/json");
      res.send(response.text);
    } catch (error: any) {
      console.error("AI Flashcards Creator Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate dynamic active-recall cards." });
    }
  });

  // API Route: Generate study weekly/monthly academic performance summary for email reports
  app.post("/api/ai/summarize", async (req, res) => {
    try {
      const { interval, sessions, subjects, goalPlan } = req.body;
      const ai = getAi();

      const durationTotal = sessions.reduce((acc: number, s: any) => acc + s.duration, 0);
      const sessionCount = sessions.length;

      const subjectBreakdowns = subjects.map((sub: any) => {
        const matchingSess = sessions.filter((s: any) => s.subjectId === sub.id);
        const sec = matchingSess.reduce((acc: number, s: any) => acc + s.duration, 0);
        return `- ${sub.name}: ${(sec / 3600).toFixed(1)}h logged across ${matchingSess.length} session(s)`;
      }).join("\n");

      const prompt = `You are a high-level academic success mentor. Prepare a comprehensive ${interval} study performance report.
      
DATA HIGHLIGHTS:
- Total focus time: ${(durationTotal / 3600).toFixed(1)}h
- Completed focus blocks: ${sessionCount}
- Dual Target goals context: Daily ${goalPlan?.dailyHours || 2}h, Weekly ${goalPlan?.weeklyHours || 15}h
- Subject distribution:
${subjectBreakdowns || "No subjects specified."}

Create an elegant, highly motivating, and analytically rich academic summary. Structure it exactly like this in HTML format suitable for inline email viewing (use clean styling, padding, and layout - do not use raw visual markdown since this will render in their email client):
- Clean, welcoming Header saying: "Your Custom ${interval.toUpperCase()} Academic Performance Digest"
- **📊 Focus Summary**: High level insights about their achievements during this ${interval}.
- **💡 Subject Distribution & Alignment**: Comment on which subjects they spent the most/least time on.
- **🏆 Actionable Academic Recommendations**: 2-3 custom cognitive prep techniques, revision strategies, or pomodoro targets based on their stats to maximize retention.
- **🌅 Encouraging Mentor's Note**: A supportive line from their automated AI study tutor to fuel their passion.

Keep it structured, visual with simple spacing, and optimized to render elegantly in an email container.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("AI Summarizer Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate study summary." });
    }
  });

  // API Route: External Study Calendar Integration API (CORS enabled)
  app.options("/api/external/calendar", (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.sendStatus(200);
  });

  app.get("/api/external/calendar", async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    try {
      const { userId } = req.query;
      if (!userId || typeof userId !== "string") {
        return res.status(400).json({ error: "Missing required query parameter: userId" });
      }

      if (!db) {
        return res.status(500).json({ error: "Database integration is not initialized on the server." });
      }

      // 1. Fetch user document to verify calendar sharing configuration
      const userRef = doc(db, "users", userId);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        return res.status(404).json({ error: "User profile not found." });
      }

      const userData = userSnap.data();
      if (!userData || userData.shareCalendar !== true) {
        return res.status(403).json({
          error: "Permission Denied: This user has disabled public calendar sharing. To enable, go to Study Tracker settings and toggle 'Allow public viewing/embedding of study sessions'."
        });
      }

      // Fetch study sessions for the requested user
      const sessionsRef = collection(db, "users", userId, "sessions");
      const snap = await getDocs(sessionsRef);
      const sessions: any[] = [];
      snap.forEach((doc) => {
        const data = doc.data();
        sessions.push({
          id: doc.id,
          ...data,
        });
      });

      // Sort sessions by date/timestamp descending
      sessions.sort((a: any, b: any) => b.timestamp - a.timestamp);

      res.json({
        success: true,
        userId,
        totalSessions: sessions.length,
        totalDurationSeconds: sessions.reduce((acc: number, s: any) => acc + (s.duration || 0), 0),
        sessions
      });
    } catch (error: any) {
      console.error("External Calendar API Error:", error);
      res.status(500).json({ error: error.message || "Failed to retrieve external calendar sessions." });
    }
  });

  // Static site delivery & Vite dev server proxy
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
