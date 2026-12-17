import { digestChapters, guidePrompt, parseGuide, type Guide, type GuideChapter } from "../shared/guide";
import { askCursor, type AskOptions } from "./cursorAgent";

export interface SummaryRequest {
  title?: string;
  author?: string;
  chapters: GuideChapter[];
}

export async function summarizeBook(request: SummaryRequest, options: AskOptions = {}): Promise<Guide> {
  const excerpts = digestChapters(request.chapters);
  if (excerpts.length < 80) throw new Error("That file doesn't have enough readable text to summarise.");
  const prompt = guidePrompt(request.title ?? "", request.author ?? "", excerpts);
  const raw = await askCursor(prompt, options);
  const guide = parseGuide(raw);
  return {
    title: guide.title || request.title,
    blurb: guide.blurb,
    lessons: guide.lessons,
  };
}
