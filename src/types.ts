/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  duration: number; // in seconds
  timestamp: number; // epoch ms
  subjectId?: string;
  notes?: string;
  task?: string;
}

export interface Subject {
  id: string;
  name: string;
  color: string; // hex or Tailwind color class
}

export interface Countdown {
  id: string;
  name: string;
  emoji: string;
  date: string; // YYYY-MM-DDTHH:MM
  color?: string; // Optional Hex color or tailwind color class
}

export interface StudyGoal {
  dailyHours: number;
  weeklyHours: number;
}

export interface NotebookSource {
  id: string;
  subjectId: string;
  title: string;
  content: string;
  createdAt: number;
}

