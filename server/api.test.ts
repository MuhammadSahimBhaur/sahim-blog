import { describe, expect, it } from "vitest";
import type { Guide } from "../shared/guide";
import { handleApi, type ApiDeps } from "./api";

const guide: Guide = {
  title: "Walden",
  blurb: "A shorter life, on purpose.",
  lessons: [
    {
      title: "Economy",
      cards: [
        { heading: "Cost", text: "The cost of a thing is the life you trade for it.", visual: { kind: "contrast", items: ["Money", "Life"] } },
        { heading: "Needs", text: "Food, shelter, clothing and fuel cover the basics.", visual: { kind: "list", items: ["Food", "Shelter", "Clothing", "Fuel"] } },
        { heading: "Work", text: "Extra labor buys things that do not make a life.", visual: { kind: "keyword", label: "Enough" } },
      ],
      quiz: [{ prompt: "What does Thoreau count as the cost?", options: ["Dollars", "Life", "Land", "Time saved"], answer: 1 }],
    },
    {
      title: "Solitude",
      cards: [
        { heading: "Alone", text: "Being alone is not the same as being lonely.", visual: { kind: "idea", label: "Solitude" } },
        { heading: "Company", text: "The woods keep their own company.", visual: { kind: "keyword", label: "Woods" } },
        { heading: "Near", text: "A neighbor a mile off is close enough.", visual: { kind: "figure", label: "1 mile" } },
      ],
      quiz: [],
    },
    {
      title: "Spring",
      cards: [
        { heading: "Thaw", text: "The thaw is the year starting over.", visual: { kind: "cycle", items: ["Freeze", "Thaw", "Grow"] } },
        { heading: "Sand", text: "Sand flowing in the bank looks like leaves.", visual: { kind: "idea", label: "Thaw" } },
        { heading: "Return", text: "He leaves the pond when the experiment is done.", visual: { kind: "steps", items: ["Arrive", "Live", "Leave"] } },
      ],
      quiz: [],
    },
  ],
};

function deps(partial: Partial<ApiDeps> = {}): ApiDeps {
  return {
    agentAvailable: async () => true,
    summarize: async () => guide,
    extractPdf: async () => ({ title: "Walden", author: "Henry David Thoreau", text: "Chapter 1\n\n" + "He lived by the pond and counted the cost of each thing. ".repeat(30) }),
    ...partial,
  };
}

describe("summary API", () => {
  it("reports whether the Cursor CLI is installed", async () => {
    const res = await handleApi(new Request("http://localhost/api/health"), deps({ agentAvailable: async () => false }));
    expect(await res.json()).toMatchObject({ ok: true, agent: false });
  });

  it("turns chapter text into a guide", async () => {
    let seen = "";
    const res = await handleApi(
      new Request("http://localhost/api/guide", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Walden",
          chapters: [
            { title: "Economy", text: "The cost of a thing is the amount of life required to be exchanged for it. ".repeat(20) },
            { title: "Solitude", text: "I find it wholesome to be alone the greater part of the time. ".repeat(20) },
          ],
        }),
      }),
      deps({
        summarize: async (request) => {
          seen = request.chapters.map((chapter) => chapter.title).join(",");
          return guide;
        },
      }),
    );
    expect(res.status).toBe(200);
    expect(seen).toBe("Economy,Solitude");
    const body = (await res.json()) as { lessons: unknown[]; words: number };
    expect(body.lessons).toHaveLength(3);
    expect(body.words).toBeGreaterThan(20);
  });

  it("ingests a PDF and sends its chapters to Cursor", async () => {
    let titles: string[] = [];
    const res = await handleApi(new Request("http://localhost/api/pdf", { method: "POST", body: "%PDF-1.4 this body is long enough to pass the empty-file check", headers: { "x-filename": "walden.pdf" } }), deps({
      summarize: async (request) => {
        titles = request.chapters.map((chapter) => chapter.title);
        return guide;
      },
    }));
    expect(res.status).toBe(200);
    expect(titles.length).toBeGreaterThan(0);
    const body = (await res.json()) as { title: string; author: string };
    expect(body.title).toBe("Walden");
    expect(body.author).toBe("Henry David Thoreau");
  });
});
