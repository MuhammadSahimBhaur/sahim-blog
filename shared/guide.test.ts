import { describe, expect, it } from "vitest";
import { digestChapters, parseGuide } from "./guide";

const lesson = (title: string) => ({
  title,
  cards: [
    { heading: "One", text: "First idea in plain words.", visual: { kind: "keyword", label: "One" } },
    { heading: "Two", text: "Second idea in plain words.", visual: { kind: "contrast", items: ["A", "B"] } },
    { heading: "Three", text: "Third idea in plain words.", visual: { kind: "list", items: ["A"] } },
  ],
  quiz: [{ prompt: "Which idea comes first?", options: ["First", "Second", "Third", "None"], answer: 0, explanation: "The first one." }],
});

describe("parseGuide", () => {
  it("reads a fenced JSON guide and repairs thin visuals", () => {
    const raw = "```json\n" + JSON.stringify({ title: "Walden", blurb: "Live simply.", lessons: [lesson("Economy"), lesson("Solitude"), lesson("Spring")] }) + "\n```";
    const guide = parseGuide(raw);
    expect(guide.title).toBe("Walden");
    expect(guide.lessons).toHaveLength(3);
    expect(guide.lessons[0].cards[2].visual.kind).toBe("keyword");
    expect(guide.lessons[0].quiz[0].answer).toBe(0);
  });

  it("rejects a guide that is too short", () => {
    expect(() => parseGuide(JSON.stringify({ lessons: [lesson("Only one")] }))).toThrow(/too short/);
  });
});

describe("digestChapters", () => {
  it("keeps every chapter inside the budget", () => {
    const chapters = Array.from({ length: 5 }, (_, i) => ({ title: `Chapter ${i + 1}`, text: "word ".repeat(2000) }));
    const digest = digestChapters(chapters, 1000);
    expect(digest.length).toBeLessThanOrEqual(1000);
    expect(digest).toContain("## Chapter 1");
    expect(digest).toContain("## Chapter 5");
  });
});
