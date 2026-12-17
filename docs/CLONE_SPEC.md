# Clean-room spec: a visual micro-learning app

This spec describes **behaviour only**. It was produced by studying Imprint
("Imprint: Learn Visually") as a black box, following the REA (Reverse Engineer
Anything) clean-room method: observe, write down behaviour with evidence, then
build from this document alone. No code, artwork, copy, names or branding from
the original are used. Our app is called **Distill**.

Evidence labels:

- **Confirmed**: seen directly in an REA capture or the public store listing.
- **Inferred**: worked out from what was seen.
- **Unknown**: could not be observed without the app binary or an account.

## Evidence collected

| Source | How | What it gave |
| --- | --- | --- |
| imprintapp.com home, /about, /faq, /welcome | REA 7.1.0 `inspect-web-page` and `capture-web-screenshot` over CDP (headless Chrome 157) | Page structure, positioning text, auth provider (Firebase session cookie), analytics (GA, Mixpanel), Next.js site |
| App Store listing (id1482780647) | Public listing text | Feature list, content types, subscription model |
| Google Play listing (com.polywise.lucid) | Public listing text | Same feature list; Android package name |

The iOS/Android binaries were **not** analysed: REA should only open software
you own or are authorised to examine, and pulling an APK from a mirror does
not meet that bar.

## Product behaviour

### Content model

| Requirement | Status | Evidence |
| --- | --- | --- |
| Catalog has three kinds of title: courses, quick reads, visual guides to books | Confirmed | Store listing: "COURSES", "QUICK READS", "VISUAL GUIDES TO BESTSELLING BOOKS" |
| Titles are grouped by topic (psychology, philosophy, history, finance, leadership, business, health, science, technology) | Confirmed | Store listing; homepage hero cycles a topic word ("See *Leadership* in a whole new way") |
| A title is split into chapters; a chapter takes two minutes or less | Confirmed | Store listing: "Complete a chapter in two minutes or less" |
| A chapter is a sequence of tap-through cards, each with a visual and a few lines of text | Confirmed | Store listing ("elegant visuals that clarify key ideas"); review sites describe "tap-through visuals and a few lines of text" |
| Cards animate in | Inferred | Team includes a Director of Animation (/about); Editors' Choice blurb: "beautifully animated visuals" |
| Exact card layouts and animation timing | Unknown | Needs the binary or a signed-in session |

### Learning loop

| Requirement | Status | Evidence |
| --- | --- | --- |
| User can save individual insights/visuals and review them later | Confirmed | Store listing; homepage: "we make it easy to save and review the ideas that matter most to you" |
| Daily quiz drawn from what the user has learned | Confirmed | Store listing: "challenging daily quizzes that help you retain what you've learned" |
| Quiz questions appear along the way inside titles | Confirmed | Editors' Choice blurb: "Take quizzes along the way" |
| Sessions target about 10 minutes a day | Confirmed | /about: "In less than 10 minutes a day" |
| A daily streak / habit mechanic | Inferred | "10 minutes a day", "Replace scrolling with Microlearning" (/welcome) |
| Onboarding asks for interests before showing content | Inferred | /welcome funnel with "Get Started" CTA before any content |

### Accounts and platform

| Requirement | Status | Evidence |
| --- | --- | --- |
| Sign-in uses Firebase Auth | Confirmed | REA capture: `session` cookie described as "Firebase Auth session cookie" |
| Paid subscription unlocks the full catalog | Confirmed | Store listing pricing section |
| Free tier contents | Unknown | Not stated anywhere observed |

## Distill: what we build

Distill keeps the behaviour above and drops the parts that need a backend or
payments. Everything runs on the device; there is no account and no
subscription.

1. **Onboarding**: pick interests (topics). Stored locally; used to order the catalog.
2. **Discover tab**: built-in titles grouped by topic, with type badges (Course, Quick read, Book guide). Shows "Continue" for the title in progress.
3. **Chapter player**: full-screen cards with a segmented progress bar. Tap the right side or swipe left to advance, tap the left side to go back. Each card has an original generated visual (diagram, big figure, list, contrast, quote, keyword) plus one to three short sentences. A bookmark button saves the card as an insight. The chapter ends with two or three quiz questions, then a completion screen.
4. **Daily quiz**: up to five questions drawn from completed chapters, once per day, with instant feedback.
5. **Saved tab**: all saved insights, grouped by title, rendered with their visual. Can be removed.
6. **Progress**: streak (days in a row with a completed chapter or daily quiz), chapters completed, insights saved.
7. **Upload a book** (new feature, not in the original): import a PDF, EPUB or TXT file and Distill turns it into an in-app title.
   - Text is extracted on the device (PDF via pdf.js, EPUB via its spine, TXT as-is).
   - Chapters come from the EPUB table of contents, or from "Chapter N"/heading patterns, falling back to even splits of roughly 1,500 words.
   - Each chapter becomes 4 to 8 cards. Without AI, cards are built from the highest-scoring sentences (word-frequency ranking) and the visual type is picked from the sentence shape (numbers become a big figure, "vs"/"but" becomes a contrast, lists become a list card, and so on). Quiz questions are fill-in-the-blank on key terms, with distractors taken from other key terms in the book.
   - When the Distill summary server is running on a computer with the Cursor CLI logged in (the same `agent -p --mode ask` call Reed uses), the upload becomes one short visual guide: a digest of the book goes to Cursor, which writes about six tap-through lessons. A PDF can be posted straight to `POST /api/pdf`.
   - With an optional OpenAI-compatible API key (stored only on the device, entered in Settings), each chapter is instead summarised by the model into cards and multiple-choice questions.
   - The book is saved in on-device storage, appears in the "My books" shelf and behaves like any built-in title (progress, saving, daily quiz).
   - Errors are shown in plain words: unsupported file, no extractable text (for example a scanned PDF), file too large, or the AI request failing (in which case Distill falls back to the on-device method).

## Test cases

- Upload a TXT with "Chapter 1"/"Chapter 2" headings: two chapters, each with at least 4 cards and at least 1 quiz question.
- Upload a TXT with no headings and about 4,000 words: split into 2 or 3 chapters.
- Upload an EPUB: chapters follow its spine order and titles come from the TOC.
- Upload a PDF with selectable text: text extracted, title taken from metadata or file name.
- Upload a scanned PDF / empty file: friendly "no readable text" error, nothing saved.
- Finish a chapter: it counts as completed, streak becomes at least 1, its questions enter the daily-quiz pool.
- Save a card, restart the app: the insight is still in the Saved tab.
