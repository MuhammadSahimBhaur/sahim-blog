import JSZip from "jszip";
import { mergeTiny, normalise, tidyTitle, wordCount, type RawChapter } from "./text";

export interface Extracted {
  title?: string;
  author?: string;
  /** Present when the file carries its own chapter structure (EPUB spine, PDF outline). */
  chapters?: RawChapter[];
  text: string;
}

export class ImportError extends Error {}

const BLOCKS = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "BLOCKQUOTE", "SECTION", "ARTICLE", "BR", "TR", "PRE"]);

function htmlToText(doc: Document): string {
  const out: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) out.push(node.textContent ?? "");
    else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (["SCRIPT", "STYLE", "HEAD"].includes(el.tagName.toUpperCase())) return;
      const block = BLOCKS.has(el.tagName.toUpperCase());
      if (block) out.push("\n\n");
      el.childNodes.forEach(walk);
      if (block) out.push("\n\n");
    }
  };
  walk(doc.body ?? doc.documentElement);
  return normalise(out.join(""));
}

function resolvePath(base: string, href: string): string {
  const parts = (base.includes("/") ? base.slice(0, base.lastIndexOf("/") + 1) : "").concat(href).split("/");
  const stack: string[] = [];
  for (const p of parts) {
    if (p === "..") stack.pop();
    else if (p && p !== ".") stack.push(p);
  }
  return decodeURIComponent(stack.join("/"));
}

export async function extractEpub(data: ArrayBuffer): Promise<Extracted> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new ImportError("This EPUB file looks damaged and could not be opened.");
  }
  const parser = new DOMParser();
  const readXml = async (path: string) => {
    const file = zip.file(path);
    if (!file) return null;
    return parser.parseFromString(await file.async("string"), "application/xml");
  };

  const container = await readXml("META-INF/container.xml");
  const opfPath = container?.querySelector("rootfile")?.getAttribute("full-path");
  if (!opfPath) throw new ImportError("This EPUB is missing its table of contents.");
  const opf = await readXml(opfPath);
  if (!opf) throw new ImportError("This EPUB is missing its package file.");

  const title = opf.getElementsByTagName("dc:title")[0]?.textContent?.trim();
  const author = opf.getElementsByTagName("dc:creator")[0]?.textContent?.trim();

  const manifest = new Map<string, { href: string; type: string; props: string }>();
  for (const item of Array.from(opf.getElementsByTagName("item"))) {
    manifest.set(item.getAttribute("id") ?? "", {
      href: resolvePath(opfPath, item.getAttribute("href") ?? ""),
      type: item.getAttribute("media-type") ?? "",
      props: item.getAttribute("properties") ?? "",
    });
  }

  const tocTitles = new Map<string, string>();
  const nav = [...manifest.values()].find((m) => m.props.includes("nav"));
  const ncxId = opf.getElementsByTagName("spine")[0]?.getAttribute("toc");
  const ncx = ncxId ? manifest.get(ncxId) : [...manifest.values()].find((m) => m.type === "application/x-dtbncx+xml");
  if (nav) {
    const file = zip.file(nav.href);
    if (file) {
      const doc = parser.parseFromString(await file.async("string"), "application/xhtml+xml");
      for (const a of Array.from(doc.querySelectorAll("nav a[href], a[href]"))) {
        const target = resolvePath(nav.href, (a.getAttribute("href") ?? "").split("#")[0]);
        if (!tocTitles.has(target) && a.textContent?.trim()) tocTitles.set(target, a.textContent.trim());
      }
    }
  } else if (ncx) {
    const doc = await readXml(ncx.href);
    for (const point of Array.from(doc?.getElementsByTagName("navPoint") ?? [])) {
      const label = point.getElementsByTagName("text")[0]?.textContent?.trim();
      const src = point.getElementsByTagName("content")[0]?.getAttribute("src");
      if (label && src) {
        const target = resolvePath(ncx.href, src.split("#")[0]);
        if (!tocTitles.has(target)) tocTitles.set(target, label);
      }
    }
  }

  const chapters: RawChapter[] = [];
  for (const ref of Array.from(opf.getElementsByTagName("itemref"))) {
    const item = manifest.get(ref.getAttribute("idref") ?? "");
    if (!item || !/html|xml/.test(item.type)) continue;
    const file = zip.file(item.href);
    if (!file) continue;
    const doc = parser.parseFromString(await file.async("string"), "text/html");
    const text = htmlToText(doc);
    if (wordCount(text) < 40) continue;
    const heading = doc.querySelector("h1, h2, h3")?.textContent?.trim();
    const label = tocTitles.get(item.href) ?? heading ?? `Section ${chapters.length + 1}`;
    if (/^(cover|copyright|contents|table of contents|title page|dedication)$/i.test(label.trim())) continue;
    const listedTitles = [...tocTitles.values()].filter((t) => t.length > 3 && text.includes(t)).length;
    if (listedTitles >= 5 && wordCount(text) < 800) continue;
    chapters.push({ title: tidyTitle(label), text });
  }

  const merged = mergeTiny(chapters, 150);
  return { title, author, chapters: merged, text: merged.map((c) => c.text).join("\n\n") };
}

export async function extractPdf(data: ArrayBuffer, onProgress?: (p: number) => void): Promise<Extracted> {
  const pdfjs = await import("pdfjs-dist");
  // Bundled as a .js worker: iOS WKWebView may not serve .mjs files with a JavaScript MIME type.
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    const { default: PdfWorker } = await import("pdfjs-dist/build/pdf.worker.min.mjs?worker");
    pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();
  }

  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
  } catch (e) {
    if ((e as Error)?.name === "PasswordException") throw new ImportError("This PDF is password protected.");
    throw new ImportError("This PDF could not be opened.");
  }

  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    let lastY: number | null = null;
    for (const item of content.items as Array<{ str?: string; hasEOL?: boolean; transform?: number[] }>) {
      if (typeof item.str !== "string") continue;
      const y = item.transform?.[5] ?? null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 14) text += "\n";
      text += item.str;
      text += item.hasEOL ? "\n" : "";
      lastY = y;
    }
    pages.push(normalise(text));
    onProgress?.(i / pdf.numPages);
  }

  const meta = (await pdf.getMetadata().catch(() => null))?.info as { Title?: string; Author?: string } | undefined;

  let chapters: RawChapter[] | undefined;
  try {
    const outline = await pdf.getOutline();
    const starts: { title: string; page: number }[] = [];
    for (const entry of outline ?? []) {
      let dest = entry.dest;
      if (typeof dest === "string") dest = await pdf.getDestination(dest);
      if (!Array.isArray(dest) || !dest[0]) continue;
      const pageIndex = await pdf.getPageIndex(dest[0]);
      starts.push({ title: entry.title, page: pageIndex });
    }
    starts.sort((a, b) => a.page - b.page);
    if (starts.length >= 2) {
      chapters = mergeTiny(
        starts.map((s, i) => ({
          title: tidyTitle(s.title),
          text: pages.slice(s.page, i + 1 < starts.length ? Math.max(s.page + 1, starts[i + 1].page) : pages.length).join("\n\n"),
        })),
        150,
      );
    }
  } catch {
    chapters = undefined;
  }

  return { title: meta?.Title?.trim() || undefined, author: meta?.Author?.trim() || undefined, chapters, text: pages.join("\n\n") };
}

export async function extractFile(file: File, onProgress?: (p: number) => void): Promise<Extracted> {
  const name = file.name.toLowerCase();
  if (file.size > 80 * 1024 * 1024) throw new ImportError("That file is over 80 MB. Try a smaller copy of the book.");
  const data = await file.arrayBuffer();
  if (name.endsWith(".epub") || file.type === "application/epub+zip") return extractEpub(data);
  if (name.endsWith(".pdf") || file.type === "application/pdf") return extractPdf(data, onProgress);
  if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) {
    const text = normalise(new TextDecoder("utf-8").decode(data));
    const head = text.slice(0, 4000);
    return {
      title: head.match(/^Title:\s*(.+)$/m)?.[1].trim(),
      author: head.match(/^Author:\s*(.+)$/m)?.[1].trim(),
      text,
    };
  }
  throw new ImportError("Distill can read PDF, EPUB and TXT files.");
}
