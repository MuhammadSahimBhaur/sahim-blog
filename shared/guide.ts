import type { Visual, VisualKind } from "../src/types";

const KINDS: VisualKind[] = ["figure", "list", "contrast", "quote", "keyword", "cycle", "steps", "idea"];

export interface GuideCard {
  heading?: string;
  text: string;
  visual: Visual;
}

export interface GuideQuestion {
  prompt: string;
  options: string[];
  answer: number;
  explanation?: string;
}

export interface GuideLesson {
  title: string;
  cards: GuideCard[];
  quiz: GuideQuestion[];
}

export interface Guide {
  title?: string;
  blurb?: string;
  lessons: GuideLesson[];
}

export interface GuideChapter {
  title: string;
  text: string;
}

/** Keeps a fair slice of every chapter so one Cursor call can cover the whole book. */
export function digestChapters(chapters: GuideChapter[], budget = 14_000): string {
  const usable = chapters.map((c) => ({ title: c.title.trim() || "Section", text: c.text.replace(/\s+/g, " ").trim() })).filter((c) => c.text.length > 40);
  if (usable.length === 0) return "";
  const share = Math.max(40, Math.floor(budget / usable.length) - 24);
  const parts = usable.map((chapter) => `## ${chapter.title}\n${chapter.text.slice(0, share)}`);
  let text = parts.join("\n\n");
  if (text.length <= budget) return text;
  const overflow = text.length - budget;
  const last = parts[parts.length - 1];
  parts[parts.length - 1] = last.slice(0, Math.max(12, last.length - overflow));
  text = parts.join("\n\n");
  return text.length <= budget ? text : text.slice(0, budget);
}

export function guidePrompt(bookTitle: string, author: string, excerpts: string): string {
  return [
    "You write visual micro-lessons, the kind a person taps through on a phone: one idea per card, a simple diagram, and a few short sentences.",
    "Read the book excerpts and write a guide of 6 lessons that follows the book's argument. Use your own words. Do not copy long phrases from the excerpts.",
    "Reply with one JSON object only. No title outside the JSON, no markdown, and no explanation.",
    "Do not read files. Do not edit files. Do not use tools.",
    "",
    '{"title":"book title","blurb":"one sentence","lessons":[{"title":"lesson title","cards":[{"heading":"1-4 words","text":"1-3 sentences, 40 words max","visual":{"kind":"keyword","label":"1-2 words","items":[]}}],"quiz":[{"prompt":"question","options":["a","b","c","d"],"answer":0,"explanation":"why"}]}]}',
    "",
    "visual.kind is one of: keyword, idea, figure, list, steps, cycle, contrast, quote.",
    "figure: label is a number or short figure from the book.",
    "list, steps, and cycle: 3 or 4 items, each 1-3 words.",
    "contrast: exactly 2 items.",
    "quote: label is who said it, and the card text is the idea rather than a long quotation.",
    "keyword and idea: label is 1-2 words.",
    "Each lesson has 4 to 6 cards and 2 quiz questions. Questions test the idea. Exactly one option is correct.",
    "",
    `Book title: ${bookTitle || "Untitled"}`,
    `Author: ${author || "Unknown"}`,
    "",
    "Excerpts:",
    excerpts,
  ].join("\n");
}

function cleanVisual(raw: { kind?: unknown; label?: unknown; items?: unknown } | undefined): Visual {
  const kind = (KINDS.includes(raw?.kind as VisualKind) ? raw?.kind : "idea") as VisualKind;
  const items = Array.isArray(raw?.items) ? raw.items.map((item) => String(item).trim()).filter(Boolean).slice(0, 4) : undefined;
  const label = typeof raw?.label === "string" ? raw.label.trim().slice(0, 40) : undefined;
  if (kind === "contrast" && (!items || items.length < 2)) return { kind: "idea", label };
  if ((kind === "list" || kind === "steps" || kind === "cycle") && (!items || items.length < 2)) return { kind: "keyword", label };
  return { kind, label, items: kind === "contrast" ? items?.slice(0, 2) : items };
}

export function parseGuide(raw: string): Guide {
  let text = raw.replace(/\u001b\[[0-9;]*m/g, "").replace(/\r\n/g, "\n").trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Cursor did not return a guide.");
  let data: { title?: unknown; blurb?: unknown; lessons?: unknown };
  try {
    data = JSON.parse(text.slice(start, end + 1)) as typeof data;
  } catch {
    throw new Error("Cursor returned a guide Distill could not read.");
  }
  if (!Array.isArray(data.lessons) || data.lessons.length === 0) throw new Error("Cursor returned a guide with no lessons.");

  const lessons: GuideLesson[] = [];
  for (const lesson of data.lessons) {
    if (!lesson || typeof lesson !== "object") continue;
    const row = lesson as { title?: unknown; cards?: unknown; quiz?: unknown };
    const cards: GuideCard[] = [];
    if (Array.isArray(row.cards)) {
      for (const card of row.cards) {
        if (!card || typeof card !== "object" || typeof (card as { text?: unknown }).text !== "string") continue;
        const item = card as { heading?: unknown; text: string; visual?: { kind?: unknown; label?: unknown; items?: unknown } };
        const body = item.text.trim();
        if (!body) continue;
        cards.push({
          heading: typeof item.heading === "string" ? item.heading.trim().slice(0, 40) : undefined,
          text: body,
          visual: cleanVisual(item.visual),
        });
      }
    }
    const quiz: GuideQuestion[] = [];
    if (Array.isArray(row.quiz)) {
      for (const question of row.quiz) {
        if (!question || typeof question !== "object") continue;
        const item = question as { prompt?: unknown; options?: unknown; answer?: unknown; explanation?: unknown };
        const options = Array.isArray(item.options) ? item.options.map((option) => String(option).trim()).filter(Boolean) : [];
        if (typeof item.prompt !== "string" || options.length < 2 || typeof item.answer !== "number" || item.answer < 0 || item.answer >= options.length) continue;
        quiz.push({
          prompt: item.prompt.trim(),
          options,
          answer: item.answer,
          explanation: typeof item.explanation === "string" ? item.explanation.trim() : undefined,
        });
      }
    }
    if (cards.length < 3) continue;
    lessons.push({ title: typeof row.title === "string" && row.title.trim() ? row.title.trim().slice(0, 80) : `Lesson ${lessons.length + 1}`, cards: cards.slice(0, 8), quiz: quiz.slice(0, 3) });
  }
  if (lessons.length < 3) throw new Error("Cursor returned a guide that was too short to save.");
  return {
    title: typeof data.title === "string" ? data.title.trim().slice(0, 120) : undefined,
    blurb: typeof data.blurb === "string" ? data.blurb.trim().slice(0, 240) : undefined,
    lessons: lessons.slice(0, 8),
  };
}
