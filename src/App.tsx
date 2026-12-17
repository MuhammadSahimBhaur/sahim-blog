import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppState, Title } from "./types";
import { CATALOG } from "./data/catalog";
import { DEFAULT_STATE, deleteBook, loadBooks, loadState, saveBook, saveState, streak as calcStreak, today } from "./store";
import { Player } from "./components/Player";
import { Onboarding } from "./screens/Onboarding";
import { Discover } from "./screens/Discover";
import { TitleDetail } from "./screens/TitleDetail";
import { Upload } from "./screens/Upload";
import { Daily } from "./screens/Daily";
import { Saved } from "./screens/Saved";
import { Profile } from "./screens/Profile";

type Tab = "discover" | "daily" | "saved" | "profile";
type Overlay = { type: "title"; id: string } | { type: "player"; id: string; chapter: number } | null;

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "discover", label: "Discover", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { id: "daily", label: "Daily", icon: "M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" },
  { id: "saved", label: "Saved", icon: "M6 3h12v18l-6-4-6 4z" },
  { id: "profile", label: "You", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6" },
];

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [books, setBooks] = useState<Title[]>([]);
  const [tab, setTab] = useState<Tab>("discover");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  useEffect(() => {
    Promise.all([loadState(), loadBooks()]).then(([s, b]) => {
      setState(s);
      setBooks(b);
    });
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      saveState(next);
      return next;
    });
  }, []);

  const titles = useMemo(() => [...books, ...CATALOG], [books]);
  const findTitle = (id: string) => titles.find((t) => t.id === id);

  if (!state) return <div className="boot" />;
  if (!state.onboarded) return <Onboarding onDone={(interests) => update((s) => ({ ...s, onboarded: true, interests }))} />;

  const streak = calcStreak(state.activity);
  const markActive = (s: AppState): AppState => (s.activity.includes(today()) ? s : { ...s, activity: [...s.activity, today()] });

  let overlayView: ReactNode = null;
  if (overlay?.type === "title") {
    const title = findTitle(overlay.id);
    if (title)
      overlayView = (
        <TitleDetail
          title={title}
          state={state}
          onBack={() => setOverlay(null)}
          onPlay={(chapter) => {
            update((s) => ({ ...s, lastTitleId: title.id }));
            setOverlay({ type: "player", id: title.id, chapter });
          }}
          onDelete={
            title.kind === "upload"
              ? async () => {
                  await deleteBook(title.id);
                  setBooks((b) => b.filter((x) => x.id !== title.id));
                  update((s) => ({ ...s, saved: s.saved.filter((x) => x.titleId !== title.id) }));
                  setOverlay(null);
                }
              : undefined
          }
        />
      );
  } else if (overlay?.type === "player") {
    const title = findTitle(overlay.id);
    const chapter = title?.chapters[overlay.chapter];
    if (title && chapter) {
      const hasNext = overlay.chapter + 1 < title.chapters.length;
      overlayView = (
        <Player
          key={chapter.id}
          title={title}
          chapter={chapter}
          isSaved={(cardId) => state.saved.some((x) => x.cardId === cardId)}
          onToggleSave={(cardId) =>
            update((s) => ({
              ...s,
              saved: s.saved.some((x) => x.cardId === cardId)
                ? s.saved.filter((x) => x.cardId !== cardId)
                : [...s.saved, { titleId: title.id, chapterId: chapter.id, cardId, savedAt: Date.now() }],
            }))
          }
          onComplete={() => update((s) => markActive({ ...s, completed: { ...s.completed, [`${title.id}/${chapter.id}`]: Date.now() } }))}
          onClose={() => setOverlay({ type: "title", id: title.id })}
          onNextChapter={hasNext ? () => setOverlay({ type: "player", id: title.id, chapter: overlay.chapter + 1 }) : undefined}
        />
      );
    }
  }

  return (
    <div className="app">
      <main className="content">
        {tab === "discover" && (
          <Discover
            catalog={CATALOG}
            books={books}
            state={state}
            streak={streak}
            onOpen={(id) => setOverlay({ type: "title", id })}
            onUpload={() => setUploadOpen(true)}
          />
        )}
        {tab === "daily" && (
          <Daily
            titles={titles}
            state={state}
            onFinish={(score, total) => update((s) => markActive({ ...s, dailyQuiz: { date: today(), score, total } }))}
            onBrowse={() => setTab("discover")}
          />
        )}
        {tab === "saved" && (
          <Saved
            titles={titles}
            state={state}
            onRemove={(cardId) => update((s) => ({ ...s, saved: s.saved.filter((x) => x.cardId !== cardId) }))}
            onBrowse={() => setTab("discover")}
          />
        )}
        {tab === "profile" && (
          <Profile
            state={state}
            streak={streak}
            onSaveAi={(ai) => update((s) => ({ ...s, ai }))}
            onSaveServer={(summaryServer) => update((s) => ({ ...s, summaryServer }))}
            onInterests={(interests) => update((s) => ({ ...s, interests }))}
            onReset={() => update((s) => ({ ...DEFAULT_STATE, onboarded: true, interests: s.interests }))}
          />
        )}
      </main>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>
            <svg viewBox="0 0 24 24" width="24" height="24">
              <path d={t.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {overlayView && <div className="overlay">{overlayView}</div>}

      {uploadOpen && (
        <Upload
          ai={state.ai}
          summaryServer={state.summaryServer}
          onClose={() => setUploadOpen(false)}
          onOpenSettings={() => {
            setUploadOpen(false);
            setTab("profile");
          }}
          onImported={async (book) => {
            await saveBook(book);
            setBooks((b) => [book, ...b]);
            setUploadOpen(false);
            setOverlay({ type: "title", id: book.id });
          }}
        />
      )}
    </div>
  );
}
