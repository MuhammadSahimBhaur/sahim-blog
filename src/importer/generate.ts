import type { Card, Chapter, Question, Visual } from "../types";
import { hashString, seededRandom, shuffle, splitSentences, tokens, type RawChapter } from "./text";

const CONTRAST = /\b(but|however|whereas|instead of|rather than|unlike|versus|vs\.?|on the other hand)\b/i;
const NUMBER = /(\$|£|€)?\d[\d,.]*\s?(%|percent|per cent|million|billion|thousand|years?|days?|hours?|times)?/i;
const SEQUENCE = /\b(first|second|third|then|next|finally|step|stages?|phases?)\b/i;

export interface BookTerms {
  /** Document frequency rank of meaningful words across the whole book. */
  ranked: string[];
  freq: Map<string, number>;
}

export function bookTerms(chapters: RawChapter[]): BookTerms {
  const freq = new Map<string, number>();
  for (const ch of chapters) for (const w of tokens(ch.text)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const ranked = [...freq.entries()]
    .filter(([w, n]) => n >= 2 && w.length > 3)
    .sort((a, b) => b[1] - a[1])
    .map(([w]) => w);
  return { ranked, freq };
}

interface Scored {
  sentence: string;
  index: number;
  score: number;
  words: string[];
}

function rankSentences(text: string, terms: BookTerms): Scored[] {
  const sentences = splitSentences(text);
  const local = new Map<string, number>();
  for (const s of sentences) for (const w of tokens(s)) local.set(w, (local.get(w) ?? 0) + 1);
  return sentences
    .map((sentence, index) => {
      const words = tokens(sentence);
      const len = sentence.split(/\s+/).length;
      if (len < 7 || len > 45 || /^[^a-zA-Z]*$/.test(sentence)) return { sentence, index, score: -1, words };
      const uniq = [...new Set(words)];
      let score = uniq.reduce((sum, w) => sum + (local.get(w) ?? 0) + 0.25 * Math.log1p(terms.freq.get(w) ?? 0), 0);
      score /= Math.pow(len, 0.6);
      if (index < 3) score *= 1.15;
      if (/[?]$/.test(sentence) || /^["“]/.test(sentence)) score *= 0.85;
      if (/^\p{Ll}/u.test(sentence)) score *= 0.4;
      return { sentence, index, score, words };
    })
    .filter((s) => s.score > 0);
}

function titleCase(w: string): string {
  return w.charAt(0).toUpperCase() + w.slice(1);
}

function shortPhrase(s: string, maxWords = 4): string {
  return s
    .replace(/^[\s,;:-]*(and|or|the|a|an)\s+/i, "")
    .replace(/[.;:!?]+$/, "")
    .split(/\s+/)
    .slice(0, maxWords)
    .join(" ");
}

export function pickVisual(sentence: string, keyword: string, i: number): Visual {
  const num = sentence.match(NUMBER);
  if (num && (num[1] || num[2] || num[0].replace(/\D/g, "").length >= 3)) {
    return { kind: "figure", label: num[0].trim() };
  }
  const contrast = sentence.split(CONTRAST);
  if (contrast.length >= 3) {
    const left = shortPhrase(contrast[0].split(/[,;]/).pop() ?? contrast[0]);
    const right = shortPhrase(contrast[2]);
    if (left && right) return { kind: "contrast", items: [left, right] };
  }
  const items = enumeration(sentence);
  if (items) return { kind: SEQUENCE.test(sentence) ? "steps" : "list", items };
  const quote = sentence.match(/["“]([^"”]{12,120})["”]/);
  if (quote) return { kind: "quote", label: titleCase(keyword) };
  const rotation: Visual["kind"][] = ["keyword", "idea", "keyword", "cycle"];
  const kind = rotation[i % rotation.length];
  if (kind === "cycle") {
    const words = [...new Set(tokens(sentence))].slice(0, 4).map(titleCase);
    if (words.length >= 3) return { kind: "cycle", items: words };
    return { kind: "keyword", label: titleCase(keyword) };
  }
  return { kind, label: titleCase(keyword) };
}

/** Finds a real list such as "darkness, quiet, cool air and no screens"; ignores ordinary comma clauses. */
function enumeration(sentence: string): string[] | null {
  const parts = sentence.replace(/[.!?]+$/, "").split(/[,;]/).map((p) => p.trim());
  if (parts.length < 3) return null;
  const middle = parts.slice(1, -1);
  if (middle.some((p) => p.split(/\s+/).length > 4 || p.length < 2)) return null;
  const first = parts[0].split(/\s+/).slice(-2).join(" ");
  const tail = parts[parts.length - 1].replace(/^(and|or)\s+/i, "");
  const lastItems = tail.split(/\s+(?:and|or)\s+/i);
  if (lastItems.some((p) => p.split(/\s+/).length > 4)) return null;
  const items = [first, ...middle, ...lastItems].map((p) => shortPhrase(p, 3)).filter(Boolean);
  return items.length >= 3 ? items.slice(0, 4) : null;
}

function distinctiveTerms(text: string, terms: BookTerms, n: number): string[] {
  const local = new Map<string, number>();
  for (const w of tokens(text)) local.set(w, (local.get(w) ?? 0) + 1);
  return [...local.entries()]
    .filter(([w, c]) => c >= 3 && w.length > 3 && !/ly$/.test(w) && !["none", "refer", "whole", "part"].includes(w))
    .sort((a, b) => b[1] / Math.sqrt(terms.freq.get(b[0]) ?? 1) - a[1] / Math.sqrt(terms.freq.get(a[0]) ?? 1))
    .slice(0, n)
    .map(([w]) => titleCase(w));
}

function topKeyword(words: string[], terms: BookTerms, used: Set<string>): string {
  const rank = new Map(terms.ranked.map((w, i) => [w, i]));
  const sorted = [...new Set(words)].sort((a, b) => (rank.get(a) ?? 1e9) - (rank.get(b) ?? 1e9));
  return sorted.find((w) => !used.has(w)) ?? sorted[0] ?? "idea";
}

function makeQuestions(chapterId: string, picked: Scored[], terms: BookTerms, count: number): Question[] {
  const rand = seededRandom(hashString(chapterId));
  const pool = terms.ranked.slice(0, 80);
  const questions: Question[] = [];
  const usedAnswers = new Set<string>();
  for (const s of picked) {
    if (questions.length >= count) break;
    const candidates = s.words.filter((w) => pool.includes(w) && !usedAnswers.has(w) && w.length > 3);
    const answer = candidates[0];
    if (!answer) continue;
    const re = new RegExp(`\\b${answer}(s|es|'s|’s)?\\b`, "i");
    if (!re.test(s.sentence)) continue;
    const distractors = shuffle(
      pool.filter((w) => w !== answer && !s.words.includes(w) && Math.abs(w.length - answer.length) < 5),
      rand,
    ).slice(0, 3);
    if (distractors.length < 3) continue;
    usedAnswers.add(answer);
    const options = shuffle([answer, ...distractors], rand);
    questions.push({
      id: `${chapterId}-q${questions.length}`,
      prompt: `Fill the gap: "${s.sentence.replace(re, "_____")}"`,
      options,
      answer: options.indexOf(answer),
      explanation: s.sentence,
    });
  }
  return questions;
}

/** Turns a raw chapter into cards and quiz questions using extractive summarisation. */
export function generateChapter(raw: RawChapter, chapterId: string, terms: BookTerms): Chapter {
  const ranked = rankSentences(raw.text, terms);
  const words = raw.text.split(/\s+/).length;
  const target = Math.max(4, Math.min(8, Math.round(words / 350)));
  const picked = [...ranked]
    .sort((a, b) => b.score - a.score)
    .slice(0, target)
    .sort((a, b) => a.index - b.index);

  const all = splitSentences(raw.text);
  const used = new Set<string>();
  const cards: Card[] = picked.map((s, i) => {
    const keyword = topKeyword(s.words, terms, used);
    used.add(keyword);
    let text = s.sentence;
    const follow = all[s.index + 1];
    if (text.split(/\s+/).length < 16 && follow && follow.split(/\s+/).length < 22 && !picked.some((p) => p.index === s.index + 1)) {
      text = `${text} ${follow}`;
    }
    return { id: `${chapterId}-c${i}`, heading: titleCase(keyword), text, visual: pickVisual(s.sentence, keyword, i) };
  });

  if (cards.length === 0) {
    const fallback = all.slice(0, 3).join(" ") || raw.text.slice(0, 280);
    cards.push({ id: `${chapterId}-c0`, heading: raw.title, text: fallback, visual: { kind: "idea", label: raw.title } });
  }

  const quizSource = [...ranked].sort((a, b) => b.score - a.score).slice(0, target * 3);
  let title = raw.title;
  if (/^Part \d+$/.test(title)) {
    const named = distinctiveTerms(raw.text, terms, 2);
    if (named.length) title = `${title}: ${named.join(" & ")}`;
  }
  return { id: chapterId, title, cards, quiz: makeQuestions(chapterId, quizSource, terms, 3) };
}
