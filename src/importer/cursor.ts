import type { Guide } from "../../shared/guide";
import type { GuideChapter } from "../../shared/guide";
import { ImportError } from "./extract";

export interface CursorGuide extends Guide {
  words?: number;
  author?: string;
}

function join(base: string, path: string): string {
  return `${base.replace(/\/$/, "")}${path}`;
}

async function readError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body.error) return body.error;
  } catch {
    /* not json */
  }
  return "Cursor couldn't write that guide.";
}

export async function cursorHealth(base: string): Promise<{ agent: boolean; message?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(join(base, "/api/health"), { signal: controller.signal });
    if (!res.ok) return { agent: false };
    return (await res.json()) as { agent: boolean; message?: string };
  } catch {
    return { agent: false, message: "The Distill summary server isn't running." };
  } finally {
    clearTimeout(timer);
  }
}

export async function cursorGuide(base: string, body: { title?: string; author?: string; chapters: GuideChapter[] }): Promise<CursorGuide> {
  const res = await fetch(join(base, "/api/guide"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new ImportError(await readError(res));
  return (await res.json()) as CursorGuide;
}

export async function cursorPdf(base: string, file: File): Promise<CursorGuide> {
  const res = await fetch(join(base, "/api/pdf"), {
    method: "POST",
    headers: { "content-type": "application/pdf", "x-filename": file.name },
    body: await file.arrayBuffer(),
  });
  if (!res.ok) throw new ImportError(await readError(res));
  return (await res.json()) as CursorGuide;
}
