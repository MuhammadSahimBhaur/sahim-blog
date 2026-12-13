import type { AiSettings, Chapter, Visual, VisualKind } from "../types";
import type { RawChapter } from "./text";

const KINDS: VisualKind[] = ["figure", "list", "contrast", "quote", "keyword", "cycle", "steps", "idea"];

const SYSTEM = `You turn one chapter of a book into a visual micro-lesson for a mobile app.
Return JSON only, shaped like:
{"title": string, "cards": [{"heading": string, "text": string, "visual": {"kind": one of ${KINDS.join("|")}, "label"?: string, "items"?: string[]}}],
 "quiz": [{"prompt": string, "options": [4 strings], "answer": index 0-3, "explanation": string}]}
Rules:
- 4 to 7 cards that follow the chapter's argument in order. Each card text is 1-3 short sentences (max 40 words), in your own words.
- heading: 1-4 words.
- visual: "figure" with label = a key number or short figure; "list"/"steps"/"cycle" with 3-4 items of 1-3 words; "contrast" with exactly 2 items;
  "quote" with label = who said it; "keyword"/"idea" with label = 1-2 words.
- 2 or 3 quiz questions that test understanding, not trivia. Exactly one correct option.`;

interface AiCard {
  heading?: string;
  text?: string;
  visual?: { kind?: string; label?: string; items?: string[] };
}
interface AiQuestion {
  prompt?: string;
  options?: string[];
  answer?: number;
  explanation?: string;
}

function cleanVisual(v: AiCard["visual"]): Visual {
  const kind = (KINDS.includes(v?.kind as VisualKind) ? v?.kind : "idea") as VisualKind;
  const items = Array.isArray(v?.items) ? v.items.map(String).slice(0, 4) : undefined;
  if (kind === "contrast" && (!items || items.length < 2)) return { kind: "idea", label: v?.label };
  if (["list", "steps", "cycle"].includes(kind) && (!items || items.length < 2)) return { kind: "keyword", label: v?.label };
  return { kind, label: v?.label ? String(v.label).slice(0, 40) : undefined, items: kind === "contrast" ? items?.slice(0, 2) : items };
}

export async function aiChapter(raw: RawChapter, chapterId: string, bookTitle: string, settings: AiSettings): Promise<Chapter> {
  const res = await fetch(`${settings.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
    body: JSON.stringify({
      model: settings.model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Book: ${bookTitle}\nChapter: ${raw.title}\n\n${raw.text.slice(0, 14000)}` },
      ],
    }),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status})`);
  const body = await res.json();
  const content: string = body?.choices?.[0]?.message?.content ?? "";
  const parsed = JSON.parse(content.replace(/^```(json)?|```$/g, "").trim()) as { title?: string; cards?: AiCard[]; quiz?: AiQuestion[] };

  const cards = (parsed.cards ?? [])
    .filter((c) => c.text)
    .map((c, i) => ({ id: `${chapterId}-c${i}`, heading: c.heading?.slice(0, 40), text: String(c.text), visual: cleanVisual(c.visual) }));
  if (cards.length < 2) throw new Error("AI returned too few cards");

  const quiz = (parsed.quiz ?? [])
    .filter((q) => q.prompt && Array.isArray(q.options) && q.options.length >= 2 && typeof q.answer === "number" && q.answer < q.options.length)
    .map((q, i) => ({ id: `${chapterId}-q${i}`, prompt: String(q.prompt), options: q.options!.map(String), answer: q.answer!, explanation: q.explanation }));

  const title = /^(Part|Section) \d+$/.test(raw.title) && parsed.title ? parsed.title : raw.title;
  return { id: chapterId, title, cards, quiz };
}
