import { detectChapters, stripBoilerplate, wordCount } from "../src/importer/text";
import type { Guide } from "../shared/guide";
import { CursorCliError, agentAvailable } from "./cursorAgent";
import { extractPdf } from "./pdf";
import { summarizeBook, type SummaryRequest } from "./summarize";

export interface ApiDeps {
  agentAvailable: () => Promise<boolean>;
  summarize: (request: SummaryRequest) => Promise<Guide>;
  extractPdf: (data: Uint8Array) => Promise<{ title?: string; author?: string; text: string }>;
}

const defaultDeps: ApiDeps = {
  agentAvailable,
  summarize: (request) => summarizeBook(request),
  extractPdf,
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    },
  });
}

function chaptersFromText(text: string) {
  const clean = stripBoilerplate(text);
  const found = detectChapters(clean).filter((chapter) => wordCount(chapter.text) > 40 && !/gutenberg|licen[cs]e/i.test(chapter.title));
  return { text: clean, chapters: found.length >= 2 ? found : detectChapters(clean) };
}

export async function handleApi(request: Request, deps: ApiDeps = defaultDeps): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return json({});
  if (request.method === "GET" && url.pathname === "/api/health") {
    const agent = await deps.agentAvailable();
    return json({
      ok: true,
      agent,
      message: agent ? undefined : "Cursor CLI isn't on this machine yet. Install it, run agent login, then start Distill again.",
    });
  }

  try {
    if (request.method === "POST" && url.pathname === "/api/guide") {
      const body = (await request.json()) as Partial<SummaryRequest> & { fileName?: string };
      if (!Array.isArray(body.chapters) || body.chapters.some((chapter) => typeof chapter?.text !== "string" || typeof chapter?.title !== "string")) {
        return json({ error: "Send the book's chapters as text." }, 400);
      }
      const guide = await deps.summarize({ title: body.title, author: body.author, chapters: body.chapters.slice(0, 80) });
      const words = body.chapters.reduce((sum, chapter) => sum + wordCount(chapter.text), 0);
      return json({ ...guide, words });
    }

    if (request.method === "POST" && url.pathname === "/api/pdf") {
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (bytes.byteLength < 20) return json({ error: "That PDF was empty." }, 400);
      if (bytes.byteLength > 40 * 1024 * 1024) return json({ error: "That PDF is over 40 MB." }, 413);
      const extracted = await deps.extractPdf(bytes);
      const book = chaptersFromText(extracted.text);
      if (wordCount(book.text) < 80) {
        return json({ error: "We couldn't find readable text in this PDF. Scanned pages aren't supported." }, 422);
      }
      const fileName = request.headers.get("x-filename") || "";
      const title = extracted.title || fileName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");
      const guide = await deps.summarize({ title, author: extracted.author, chapters: book.chapters });
      return json({ ...guide, author: extracted.author, title: guide.title || title, words: wordCount(book.text) });
    }
  } catch (error) {
    if (error instanceof CursorCliError) return json({ error: error.message, code: error.code }, error.code === "missing" ? 424 : 502);
    const message = error instanceof Error ? error.message : "Distill couldn't write that guide.";
    return json({ error: message }, 502);
  }

  return json({ error: "That route does not exist." }, 404);
}
