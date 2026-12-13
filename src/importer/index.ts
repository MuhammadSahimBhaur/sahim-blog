import type { AiSettings, Chapter, Title } from "../types";
import { aiChapter } from "./ai";
import { extractFile, ImportError } from "./extract";
import { bookTerms, generateChapter } from "./generate";
import { detectChapters, hashString, tidyTitle, wordCount } from "./text";

export { ImportError };

export interface ImportProgress {
  stage: "reading" | "chapters" | "lessons" | "done";
  progress: number;
  message: string;
}

const MAX_CHAPTERS = 60;

export async function importBook(
  file: File,
  opts: { ai?: AiSettings; useAi: boolean; onProgress: (p: ImportProgress) => void },
): Promise<Title> {
  const { onProgress } = opts;
  onProgress({ stage: "reading", progress: 0, message: "Reading your book" });
  const extracted = await extractFile(file, (p) => onProgress({ stage: "reading", progress: p * 0.4, message: "Reading pages" }));

  const words = wordCount(extracted.text);
  if (words < 80) {
    throw new ImportError("We couldn't find readable text in this file. Scanned PDFs (photos of pages) aren't supported yet.");
  }

  onProgress({ stage: "chapters", progress: 0.4, message: "Finding chapters" });
  let raws = extracted.chapters && extracted.chapters.length >= 2 ? extracted.chapters : detectChapters(extracted.text);
  if (raws.length > MAX_CHAPTERS) {
    const per = Math.ceil(raws.length / MAX_CHAPTERS);
    raws = Array.from({ length: Math.ceil(raws.length / per) }, (_, i) => {
      const group = raws.slice(i * per, (i + 1) * per);
      return { title: group[0].title, text: group.map((g) => g.text).join("\n\n") };
    });
  }

  const fileTitle = tidyTitle(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  const title = extracted.title && extracted.title.length < 120 ? extracted.title : fileTitle;
  const id = `book-${hashString(title + file.size + Date.now()).toString(36)}`;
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
