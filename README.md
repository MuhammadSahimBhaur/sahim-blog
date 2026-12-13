# Distill

A visual micro-learning app for iPhone: short, tap-through illustrated lessons from books and topics, with quizzes, saved insights and a daily streak. You can also upload your own book (PDF, EPUB or TXT) and Distill turns it into an in-app book with chapters, visual cards and quizzes.

The behaviour was reverse engineered from Imprint as a black box using REA (Reverse Engineer Anything) and a clean-room spec. See [`docs/CLONE_SPEC.md`](docs/CLONE_SPEC.md). No code, art or copy from the original is used.

The previous blog project lives in [`backup/`](backup/).

## Install on your iPhone with AltStore

1. Every push builds an unsigned IPA on GitHub Actions (`.github/workflows/ios-ipa.yml`).
2. Open the repo's **Releases** page on your iPhone and download `Distill.ipa` from the newest "Distill build" release (or download the `Distill-ipa` artifact from the workflow run and unzip it).
3. In AltStore, go to **My Apps**, tap **+**, and pick `Distill.ipa`. AltStore signs it with your Apple ID.
4. With a free Apple ID, AltStore needs to refresh the app every 7 days.

## Uploading books

- Tap **Upload a book** on Discover and pick a file from Files / iCloud Drive.
- EPUB chapters come from the book's table of contents. PDFs use their outline when they have one. TXT files use "Chapter N" headings or a contents list; otherwise the text is split into roughly 2-minute parts.
- By default lessons are built on the device: the most important sentences become cards, the visual type is picked from each sentence's shape, and quizzes are fill-in-the-blank on key terms.
- For better lessons, add an OpenAI-compatible API key under **You → AI book import**. The key is stored only on the phone. If an AI request fails, Distill falls back to on-device generation.
- Scanned PDFs (images of pages) have no text to read and are rejected with a message.

## Develop

Requires Node 24+.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # importer unit tests
npm run build    # type-check and build to dist/
npx cap sync ios # copy the web build into the Xcode project (macOS to build locally)
```

Stack: React + TypeScript + Vite, Capacitor 9 for the iOS shell, pdf.js and JSZip for reading books, IndexedDB for on-device storage.
