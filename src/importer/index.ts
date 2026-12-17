import type { Guide } from "../../shared/guide";
import type { AiSettings, Chapter, Title } from "../types";
import { aiChapter } from "./ai";
import { cursorGuide, cursorPdf } from "./cursor";
import { extractFile, ImportError } from "./extract";
import { bookTerms, generateChapter } from "./generate";
import { detectChapters, hashString, stripBoilerplate, wordCount } from "./text";

export { ImportError };

export interface ImportProgress {
  stage: "reading" | "chapters" | "lessons" | "done";
  progress: number;
  message: string;
}

const MAX_CHAPTERS = 60;

export async function importBook(
  file: File,
  opts: { ai?: AiSettings; useAi: boolean; useCursor?: boolean; cursorBase?: string; onProgress: (p: ImportProgress) => void },
): Promise<Title> {
  const { onProgress } = opts;
  if (opts.useCursor && file.name.toLowerCase().endsWith(".pdf")) {
    onProgress({ stage: "lessons", progress: 0.15, message: "Reading the PDF and writing the guide with Cursor" });
    try {
      const guide = await cursorPdf(opts.cursorBase ?? "", file);
      onProgress({ stage: "done", progress: 1, message: "Done" });
      return guideToTitle(file, guide, guide.words ?? 0);
    } catch (error) {
      if (!(error instanceof ImportError) || !/readable text|empty|too large/i.test(error.message)) throw error;
      onProgress({ stage: "reading", progress: 0.2, message: "Reading the PDF in the app instead" });
    }
  }
  onProgress({ stage: "reading", progress: 0, message: "Reading your book" });
  const extracted = await extractFile(file, (p) => onProgress({ stage: "reading", progress: p * 0.4, message: "Reading pages" }));

  extracted.text = stripBoilerplate(extracted.text);
  extracted.chapters = extracted.chapters
    ?.map((c) => ({ ...c, text: stripBoilerplate(c.text) }))
    .filter((c) => wordCount(c.text) > 40 && !/gutenberg|licen[cs]e/i.test(c.title));

  const words = wordCount(extracted.text);
  if (words < 80) {
    throw new ImportError("We couldn't find readable text in this file. Scanned PDFs (photos of pages) aren't supported yet.");
  }

  onProgress({ stage: "chapters", progress: 0.4, message: "Finding chapters" });
  let raws =
    extracted.chapters && extracted.chapters.length >= 2
      ? extracted.chapters
      : detectChapters(extracted.text, Math.max(1500, Math.round(words / MAX_CHAPTERS)));
  if (raws.length > MAX_CHAPTERS) {
    const per = Math.ceil(raws.length / MAX_CHAPTERS);
    raws = Array.from({ length: Math.ceil(raws.length / per) }, (_, i) => {
      const group = raws.slice(i * per, (i + 1) * per);
      const title = group.length > 1 ? `${group[0].title} – ${group[group.length - 1].title}` : group[0].title;
      return { title, text: group.map((g) => g.text).join("\n\n") };
    });
  }

  const fileTitle = file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const title = extracted.title && extracted.title.length < 120 ? extracted.title : fileTitle;
  const id = `book-${hashString(title + file.size + Date.now()).toString(36)}`;
  if (opts.useCursor) {
    onProgress({ stage: "lessons", progress: 0.55, message: "Writing the guide with Cursor" });
    const guide = await cursorGuide(opts.cursorBase ?? "", { title, author: extracted.author, chapters: raws });
    onProgress({ stage: "done", progress: 1, message: "Done" });
    return guideToTitle(file, { ...guide, title: guide.title || title, author: guide.author || extracted.author }, words);
  }

  const terms = bookTerms(raws);

  const useAi = opts.useAi && !!opts.ai?.apiKey;
  let aiFailed = false;
  const chapters: Chapter[] = [];
  for (let i = 0; i < raws.length; i++) {
    const chapterId = `${id}-ch${i}`;
    onProgress({
      stage: "lessons",
      progress: 0.45 + (0.55 * i) / raws.length,
      message: `Building lesson ${i + 1} of ${raws.length}${useAi && !aiFailed ? " with AI" : ""}`,
    });
    let chapter: Chapter | null = null;
    if (useAi && !aiFailed) {
      try {
        chapter = await aiChapter(raws[i], chapterId, title, opts.ai!);
      } catch (e) {
        console.warn("AI generation failed, falling back to on-device", e);
        aiFailed = true;
      }
    }
    chapters.push(chapter ?? generateChapter(raws[i], chapterId, terms));
    await new Promise((r) => setTimeout(r, 0));
  }

  onProgress({ stage: "done", progress: 1, message: "Done" });
  const firstText = chapters[0]?.cards[0]?.text ?? "";
  return {
    id,
    kind: "upload",
    title,
    author: extracted.author || "Your upload",
    topic: "My books",
    blurb: firstText.length > 140 ? `${firstText.slice(0, 137)}...` : firstText,
    hue: hashString(title) % 360,
    chapters,
    createdAt: Date.now(),
    source: { fileName: file.name, method: useAi && !aiFailed ? "ai" : "on-device", words },
  };
}

function guideToTitle(file: File, guide: Guide & { author?: string; words?: number }, words: number): Title {
  const fileTitle = file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const title = guide.title && guide.title.length < 120 ? guide.title : fileTitle;
  const id = `book-${hashString(title + file.size + Date.now()).toString(36)}`;
  const chapters: Chapter[] = guide.lessons.map((lesson, index) => ({
    id: `${id}-ch${index}`,
    title: lesson.title,
    cards: lesson.cards.map((card, cardIndex) => ({ ...card, id: `${id}-ch${index}-c${cardIndex}` })),
    quiz: lesson.quiz.map((question, questionIndex) => ({ ...question, id: `${id}-ch${index}-q${questionIndex}` })),
  }));
  const first = chapters[0]?.cards[0]?.text ?? "";
  return {
    id,
    kind: "upload",
    title,
    author: guide.author || "Your upload",
    topic: "My books",
    blurb: guide.blurb || (first.length > 140 ? `${first.slice(0, 137)}...` : first),
    hue: hashString(title) % 360,
    chapters,
    createdAt: Date.now(),
    source: { fileName: file.name, method: "cursor", words: guide.words ?? words },
  };
}
