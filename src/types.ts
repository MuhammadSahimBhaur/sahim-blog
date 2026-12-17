export type VisualKind =
  | "figure"
  | "list"
  | "contrast"
  | "quote"
  | "keyword"
  | "cycle"
  | "steps"
  | "idea";

export interface Visual {
  kind: VisualKind;
  /** Big number for "figure", the word for "keyword", attribution for "quote". */
  label?: string;
  /** Items for list / cycle / steps; exactly two for contrast. */
  items?: string[];
}

export interface Card {
  id: string;
  heading?: string;
  text: string;
  visual: Visual;
}

export interface Question {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation?: string;
}

export interface Chapter {
  id: string;
  title: string;
  cards: Card[];
  quiz: Question[];
}

export type TitleKind = "course" | "quick" | "book" | "upload";

export interface Title {
  id: string;
  kind: TitleKind;
  title: string;
  author: string;
  topic: string;
  blurb: string;
  /** 0-360, drives the cover and visual palette. */
  hue: number;
  chapters: Chapter[];
  createdAt?: number;
  source?: { fileName: string; method: "on-device" | "ai" | "cursor"; words: number };
}

export interface SavedInsight {
  titleId: string;
  chapterId: string;
  cardId: string;
  savedAt: number;
}

export interface AiSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface AppState {
  onboarded: boolean;
  interests: string[];
  /** key `${titleId}/${chapterId}` -> completion timestamp */
  completed: Record<string, number>;
  lastTitleId?: string;
  saved: SavedInsight[];
  /** Local dates (YYYY-MM-DD) with learning activity. */
  activity: string[];
  dailyQuiz: { date: string; score: number; total: number } | null;
  ai: AiSettings;
  /** Base URL of the Distill server that calls the Cursor CLI. Empty uses this machine. */
  summaryServer: string;
}
