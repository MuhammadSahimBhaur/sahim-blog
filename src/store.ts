import { createStore, get, set, del } from "idb-keyval";
import type { AppState, Title } from "./types";

const db = createStore("distill", "kv");

export const DEFAULT_STATE: AppState = {
  onboarded: false,
  interests: [],
  completed: {},
  saved: [],
  activity: [],
  dailyQuiz: null,
  ai: { apiKey: "", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  summaryServer: "",
};

export async function loadState(): Promise<AppState> {
  const stored = await get<Partial<AppState>>("state", db);
  return { ...DEFAULT_STATE, ...stored, ai: { ...DEFAULT_STATE.ai, ...stored?.ai } };
}

export function saveState(state: AppState): Promise<void> {
  return set("state", state, db);
}

export async function loadBooks(): Promise<Title[]> {
  const ids = (await get<string[]>("books", db)) ?? [];
  const books = await Promise.all(ids.map((id) => get<Title>(`book:${id}`, db)));
  return books.filter((b): b is Title => !!b);
}

export async function saveBook(book: Title): Promise<void> {
  const ids = (await get<string[]>("books", db)) ?? [];
  await set(`book:${book.id}`, book, db);
  if (!ids.includes(book.id)) await set("books", [book.id, ...ids], db);
}

export async function deleteBook(id: string): Promise<void> {
  const ids = (await get<string[]>("books", db)) ?? [];
  await del(`book:${id}`, db);
  await set("books", ids.filter((x) => x !== id), db);
}

export function today(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function streak(activity: string[], now = new Date()): number {
  const days = new Set(activity);
  const d = new Date(now);
  if (!days.has(today(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(today(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
