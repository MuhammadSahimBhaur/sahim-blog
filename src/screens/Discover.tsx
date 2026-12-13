import type { AppState, Title } from "../types";
import { Cover } from "../components/Visual";

const KIND_LABEL: Record<Title["kind"], string> = { course: "Course", quick: "Quick read", book: "Book guide", upload: "My book" };

export function kindLabel(kind: Title["kind"]) {
  return KIND_LABEL[kind];
}

export function progressOf(title: Title, state: AppState) {
  const done = title.chapters.filter((c) => state.completed[`${title.id}/${c.id}`]).length;
  return { done, total: title.chapters.length };
}

function TitleTile({ title, state, onOpen }: { title: Title; state: AppState; onOpen: () => void }) {
  const { done, total } = progressOf(title, state);
  return (
    <button className="tile" onClick={onOpen}>
      <Cover title={title.title} hue={title.hue} />
      <div className="tile-meta">
        <span className="badge">{kindLabel(title.kind)}</span>
        <strong>{title.title}</strong>
        <small>{title.author}</small>
        {done > 0 && (
          <div className="mini-progress">
            <span style={{ width: `${(done / total) * 100}%` }} />
          </div>
        )}
      </div>
    </button>
  );
}

interface Props {
  catalog: Title[];
  books: Title[];
  state: AppState;
  streak: number;
  onOpen: (id: string) => void;
  onUpload: () => void;
}

export function Discover({ catalog, books, state, streak, onOpen, onUpload }: Props) {
  const all = [...books, ...catalog];
  const last = all.find((t) => t.id === state.lastTitleId);
  const lastProgress = last ? progressOf(last, state) : null;

  const topics = [...new Set(catalog.map((t) => t.topic))].sort((a, b) => {
    const ia = state.interests.indexOf(a);
    const ib = state.interests.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <small className="muted">{greeting()}</small>
          <h1>Discover</h1>
        </div>
        <div className="streak" title="Day streak">
          <span>🔥</span>
          {streak}
        </div>
      </header>

      {last && lastProgress && lastProgress.done < lastProgress.total && (
        <button className="continue" onClick={() => onOpen(last.id)} style={{ ["--hue" as string]: last.hue }}>
          <Cover title={last.title} hue={last.hue} small />
          <div>
            <small>Continue</small>
            <strong>{last.title}</strong>
            <span className="muted">
              Chapter {lastProgress.done + 1} of {lastProgress.total}
            </span>
          </div>
          <span className="arrow">›</span>
        </button>
      )}

      <section>
        <div className="section-head">
          <h2>My books</h2>
          <button className="link" onClick={onUpload}>
            + Upload
          </button>
        </div>
        <div className="row-scroll">
          <button className="upload-tile" onClick={onUpload}>
            <span className="plus">+</span>
            <strong>Upload a book</strong>
            <small>PDF, EPUB or TXT</small>
          </button>
          {books.map((b) => (
            <TitleTile key={b.id} title={b} state={state} onOpen={() => onOpen(b.id)} />
          ))}
        </div>
      </section>

      {topics.map((topic) => (
        <section key={topic}>
          <div className="section-head">
            <h2>{topic}</h2>
          </div>
          <div className="row-scroll">
            {catalog
              .filter((t) => t.topic === topic)
              .map((t) => (
                <TitleTile key={t.id} title={t} state={state} onOpen={() => onOpen(t.id)} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
