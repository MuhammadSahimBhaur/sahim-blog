export interface RawChapter {
  title: string;
  text: string;
}

const STOPWORDS = new Set(
  `a about above after again against all also am an and any are aren't as at be because been before being below between both but by
  can can't cannot could couldn't did didn't do does doesn't doing don't down during each even ever every few for from further get gets got
  had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's however i i'd i'll i'm
  i've if in into is isn't it it's its itself just let's like made make many may me might more most much must mustn't my myself never no nor
  not now of off often on once one only or other ought our ours ourselves out over own perhaps rather really said same say says see seem
  seems shall shan't she she'd she'll she's should shouldn't since so some still such than that that's the their theirs them themselves
  then there there's these they they'd they'll they're they've thing things this those though through thus to too two under until up upon
  us very was wasn't way we we'd we'll we're we've well were weren't what what's when when's where where's whether which while who who's
  whom whose why why's will with within without won't would wouldn't yet you you'd you'll you're you've your yours yourself yourselves
  chapter page also back first new know time people come came go going went take took want around always something anything nothing
  three four five yes oh mr mrs ms dr upon shall unto thee thou thy`.split(/\s+/),
);

export function normalise(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u00ad/g, "")
    .replace(/(\w)-\n(\w)/g, "$1$2")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function wordCount(text: string): number {
  return (text.match(/\S+/g) ?? []).length;
}

export function splitSentences(text: string): string[] {
  const flat = text.replace(/\s*\n\s*/g, " ");
  return (
    flat
      .match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g)
      ?.map((s) => s.trim().replace(/^[,;:.!?)\]—–-]+\s*/, ""))
      .filter((s) => s.length > 0) ?? []
  );
}

export function tokens(sentence: string): string[] {
  return (sentence.toLowerCase().match(/[a-z][a-z'’-]+/g) ?? [])
    .map((w) => w.replace(/['’]s$/, ""))
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

const NUMBER_WORDS =
  "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty";
const HEADING = new RegExp(
  `^\\s*(?:chapter|part|book|section)\\s+(?:\\d+|[ivxlcdm]+|${NUMBER_WORDS})\\b[^\\n]{0,80}$`,
  "im",
);

/** Splits plain text on "Chapter N" style headings, falling back to even word-count chunks. */
export function detectChapters(text: string, targetWords = 1500): RawChapter[] {
  const clean = normalise(text);
  const lines = clean.split("\n");
  const marks: { line: number; title: string }[] = [];
  lines.forEach((line, i) => {
    if (line.length < 90 && HEADING.test(line)) {
      let title = line.trim();
      let at = i;
      const nextIdx = lines[i + 1]?.trim() ? i + 1 : i + 2;
      const next = lines[nextIdx]?.trim();
      if (next && next.length < 70 && !/[.!?,;]$/.test(next) && !HEADING.test(next) && !lines[nextIdx + 1]?.trim()) {
        title = `${title}: ${next}`;
        at = nextIdx;
      }
      marks.push({ line: at, title });
    }
  });

  let chapters = marks.length >= 2 ? splitAtMarks(lines, marks) : [];
  if (chapters.length < 2) {
    const toc = tocHeadings(lines);
    if (toc.length >= 3) chapters = splitAtMarks(lines, toc);
  }
  if (chapters.length < 2) return chunkByWords(clean, targetWords);
  return splitOversized(chapters, targetWords);
}

function splitAtMarks(lines: string[], marks: { line: number; title: string }[]): RawChapter[] {
  const chapters: RawChapter[] = marks.map((m, idx) => ({
    title: tidyTitle(m.title),
    text: lines.slice(m.line + 1, idx + 1 < marks.length ? marks[idx + 1].line : lines.length).join("\n").trim(),
  }));
  const preface = lines.slice(0, marks[0].line).join("\n").trim();
  if (wordCount(preface) > 300) chapters.unshift({ title: "Introduction", text: preface });
  return mergeTiny(chapters, 120);
}

function isStandaloneHeading(lines: string[], i: number): boolean {
  const line = lines[i].trim();
  if (line.length < 3 || line.length > 60 || line.split(/\s+/).length > 8) return false;
  if (!/^[A-Z0-9“"]/.test(line) || /[.,;:]$/.test(line)) return false;
  return !lines[i - 1]?.trim() && !lines[i + 1]?.trim();
}

/**
 * Finds headings listed in a contents page near the start and repeated later
 * on their own line, e.g. "Economy" in a contents list and again above its chapter.
 */
function tocHeadings(lines: string[]): { line: number; title: string }[] {
  const counts = new Map<string, number>();
  for (const l of lines) {
    const t = l.trim();
    if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const lastStandalone = new Map<string, number>();
  lines.forEach((l, i) => {
    const t = l.trim();
    if ((counts.get(t) ?? 0) >= 2 && isStandaloneHeading(lines, i)) lastStandalone.set(t, i);
  });
  const marks = [...lastStandalone.entries()].map(([title, line]) => ({ title, line })).sort((a, b) => a.line - b.line);
  if (marks.length < 3) return [];
  const sizes = marks.map((m, i) => wordCount(lines.slice(m.line, marks[i + 1]?.line ?? lines.length).join(" "))).sort((a, b) => a - b);
  return sizes[Math.floor(sizes.length / 2)] >= 300 ? marks : [];
}

function splitOversized(chapters: RawChapter[], targetWords: number): RawChapter[] {
  return chapters.flatMap((ch) => {
    if (wordCount(ch.text) <= targetWords * 2.5) return [ch];
    const parts = chunkByWords(ch.text, targetWords);
    return parts.map((p, i) => ({ title: `${ch.title} (${i + 1}/${parts.length})`, text: p.text }));
  });
}

/** Removes Project Gutenberg style licence header and footer if present. */
export function stripBoilerplate(text: string): string {
  let out = text;
  const start = out.match(/\*{3}\s*START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i);
  if (start?.index !== undefined) out = out.slice(start.index + start[0].length);
  const end = out.match(/\*{3}\s*END OF (THE|THIS) PROJECT GUTENBERG/i);
  if (end?.index !== undefined) out = out.slice(0, end.index);
  return out.trim();
}

export function chunkByWords(text: string, targetWords = 1500): RawChapter[] {
  const total = wordCount(text);
  const parts = Math.max(1, Math.round(total / targetWords));
  const size = total / parts;
  const paragraphs = text.split(/\n\s*\n/);
  const out: RawChapter[] = [];
  let buf: string[] = [];
  let count = 0;
  for (const p of paragraphs) {
    buf.push(p);
    count += wordCount(p);
    if (count >= size && out.length < parts - 1) {
      out.push({ title: `Part ${out.length + 1}`, text: buf.join("\n\n") });
      buf = [];
      count = 0;
    }
  }
  if (buf.length) out.push({ title: `Part ${out.length + 1}`, text: buf.join("\n\n") });
  if (out.length === 1 && total > targetWords * 1.5) {
    const sentences = splitSentences(text);
    const per = Math.ceil(sentences.length / parts);
    return Array.from({ length: parts }, (_, i) => ({
      title: `Part ${i + 1}`,
      text: sentences.slice(i * per, (i + 1) * per).join(" "),
    }));
  }
  return out;
}

export function mergeTiny(chapters: RawChapter[], minWords: number): RawChapter[] {
  const out: RawChapter[] = [];
  for (const ch of chapters) {
    const prev = out[out.length - 1];
    if (prev && wordCount(prev.text) < minWords) {
      if (/^(Part|Section) \d+$/.test(prev.title) || !prev.title || wordCount(prev.text) < 30) prev.title = ch.title;
      prev.text = `${prev.text}\n\n${ch.text}`.trim();
    } else out.push({ ...ch });
  }
  const last = out[out.length - 1];
  if (out.length > 1 && wordCount(last.text) < minWords) {
    out[out.length - 2].text += `\n\n${last.text}`;
    out.pop();
  }
  return out.filter((c) => wordCount(c.text) > 0);
}

export function tidyTitle(title: string): string {
  return title
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(?<!\p{L})\p{Lu}[\p{Lu}'’]+(?!\p{L})/gu, (w) => (/^[IVXLCDM]+$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()));
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRandom(seed: number): () => number {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
