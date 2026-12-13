import { describe, expect, it } from "vitest";
import { bookTerms, generateChapter, pickVisual } from "./generate";
import { detectChapters, splitSentences, stripBoilerplate, wordCount } from "./text";

const para = (topic: string, n: number) =>
  Array.from(
    { length: n },
    (_, i) =>
      `The ${topic} habit grows when practice is repeated every morning, and small wins compound into lasting change number ${i}. ` +
      `Researchers found that people who tracked their ${topic} routine kept going far longer than people who relied on motivation alone. ` +
      `Motivation fades quickly, but a clear system keeps the ${topic} routine alive even on difficult days.`,
  ).join("\n\n");

describe("detectChapters", () => {
  it("splits on Chapter headings", () => {
    const text = `Chapter 1\nHabits\n\n${para("reading", 8)}\n\nChapter 2\nSystems\n\n${para("running", 8)}`;
    const chapters = detectChapters(text);
    expect(chapters).toHaveLength(2);
    expect(chapters[0].title).toBe("Chapter 1: Habits");
    expect(chapters[1].text).toContain("running");
  });

  it("falls back to even splits for text without headings", () => {
    const words = Array.from({ length: 4000 }, (_, i) => (i % 12 === 11 ? "end." : "word")).join(" ");
    const chapters = detectChapters(words.replace(/end\. /g, "end.\n\n"));
    expect(chapters.length).toBeGreaterThanOrEqual(2);
    expect(chapters.length).toBeLessThanOrEqual(3);
    expect(wordCount(chapters.map((c) => c.text).join(" "))).toBe(4000);
  });

  it("merges tiny chapters such as a table of contents", () => {
    const text = `Chapter 1\n\nShort.\n\nChapter 2\n\n${para("saving", 6)}\n\nChapter 3\n\n${para("cooking", 6)}`;
    const chapters = detectChapters(text);
    expect(chapters.every((c) => c.text.split(/\s+/).length > 50)).toBe(true);
  });
});

describe("contents-page headings and boilerplate", () => {
  it("uses headings listed in a contents page and repeated in the body", () => {
    const text = `Contents\n\n Economy\n Reading\n Sounds\n\nEconomy\n\n${para("farming", 6)}\n\nReading\n\n${para("study", 6)}\n\nSounds\n\n${para("listening", 6)}`;
    const chapters = detectChapters(text);
    expect(chapters.map((c) => c.title)).toEqual(["Economy", "Reading", "Sounds"]);
  });

  it("splits a very long chapter into parts", () => {
    const text = `Chapter 1\n\n${para("reading", 300)}\n\nChapter 2\n\n${para("running", 10)}`;
    const chapters = detectChapters(text);
    expect(chapters[0].title).toMatch(/^Chapter 1 \(1\/\d+\)$/);
    expect(chapters.length).toBeGreaterThan(3);
  });

  it("strips Project Gutenberg header and footer", () => {
    const text = "Licence stuff\n*** START OF THE PROJECT GUTENBERG EBOOK X ***\nReal book.\n*** END OF THE PROJECT GUTENBERG EBOOK X ***\nMore licence";
    expect(stripBoilerplate(text)).toBe("Real book.");
  });
});

describe("generateChapter", () => {
  const raws = detectChapters(`Chapter 1\n\n${para("reading", 10)}\n\nChapter 2\n\n${para("running", 10)}`);
  const terms = bookTerms(raws);

  it("builds 4-8 cards with headings and visuals", () => {
    const ch = generateChapter(raws[0], "b-ch0", terms);
    expect(ch.cards.length).toBeGreaterThanOrEqual(4);
    expect(ch.cards.length).toBeLessThanOrEqual(8);
    for (const c of ch.cards) {
      expect(c.text.length).toBeGreaterThan(20);
      expect(c.heading).toBeTruthy();
      expect(c.visual.kind).toBeTruthy();
    }
  });

  it("builds fill-in-the-blank questions with one correct option", () => {
    const ch = generateChapter(raws[0], "b-ch0", terms);
    expect(ch.quiz.length).toBeGreaterThanOrEqual(1);
    for (const q of ch.quiz) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.prompt).toContain("_____");
      expect(q.explanation!.toLowerCase()).toContain(q.options[q.answer]);
    }
  });

  it("is deterministic", () => {
    expect(generateChapter(raws[1], "x", terms)).toEqual(generateChapter(raws[1], "x", terms));
  });
});

describe("pickVisual", () => {
  it("uses a figure for numbers", () => {
    expect(pickVisual("Savings grew by 40% over ten years of steady investing.", "savings", 0)).toMatchObject({ kind: "figure", label: "40%" });
  });
  it("uses a contrast for 'but' sentences", () => {
    const v = pickVisual("Motivation fades quickly, but a clear system keeps you going.", "system", 0);
    expect(v.kind).toBe("contrast");
    expect(v.items).toHaveLength(2);
  });
  it("uses a list for comma-separated items", () => {
    const v = pickVisual("Good sleep needs darkness, quiet, cool air, a fixed schedule and no screens.", "sleep", 0);
    expect(["list", "steps"]).toContain(v.kind);
  });
});

describe("splitSentences", () => {
  it("keeps closing quotes with their sentence", () => {
    expect(splitSentences('He said "stop." Then he left.')).toEqual(['He said "stop."', "Then he left."]);
  });
});

describe("pickVisual lists", () => {
  it("ignores ordinary comma clauses", () => {
    const v = pickVisual("One man says, in his despair or indifference to life, take up a handful of the earth at your feet, and paint your house that color.", "house", 1);
    expect(v.kind).not.toBe("list");
  });
});

describe("tidyTitle", () => {
  it("title-cases shouted words but keeps roman numerals", async () => {
    const { tidyTitle } = await import("./text");
    expect(tidyTitle("Chapter VII. MANŒUVERING")).toBe("Chapter VII. Manœuvering");
    expect(tidyTitle("INTRODUCTION Sun Wu")).toBe("Introduction Sun Wu");
  });
});
