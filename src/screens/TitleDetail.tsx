import type { AppState, Title } from "../types";
import { Cover } from "../components/Visual";
import { kindLabel, progressOf } from "./Discover";

interface Props {
  title: Title;
  state: AppState;
  onBack: () => void;
  onPlay: (chapterIndex: number) => void;
  onDelete?: () => void;
}

export function TitleDetail({ title, state, onBack, onPlay, onDelete }: Props) {
  const { done, total } = progressOf(title, state);
  const nextIdx = Math.max(0, title.chapters.findIndex((c) => !state.completed[`${title.id}/${c.id}`]));
  const cardCount = title.chapters.reduce((n, c) => n + c.cards.length, 0);

  return (
    <div className="detail" style={{ ["--hue" as string]: title.hue }}>
      <div className="detail-hero">
        <button className="icon-btn back" aria-label="Back" onClick={onBack}>
          ‹
        </button>
        <Cover title={title.title} hue={title.hue} />
        <span className="badge">{kindLabel(title.kind)}</span>
        <h1>{title.title}</h1>
        <p className="muted">{title.author}</p>
      </div>
      <p className="blurb">{title.blurb}</p>
      <div className="stats-row">
        <div>
          <strong>{total}</strong>
          <small>chapters</small>
        </div>
        <div>
          <strong>{cardCount}</strong>
          <small>insights</small>
        </div>
        <div>
          <strong>~{Math.max(1, Math.round(cardCount * 0.35))}m</strong>
          <small>total</small>
        </div>
      </div>
      <button className="btn primary wide" onClick={() => onPlay(done >= total ? 0 : nextIdx)}>
        {done === 0 ? "Start" : done >= total ? "Read again" : `Continue: chapter ${nextIdx + 1}`}
      </button>

      <ol className="chapter-list">
        {title.chapters.map((c, i) => {
          const complete = !!state.completed[`${title.id}/${c.id}`];
          return (
            <li key={c.id}>
              <button onClick={() => onPlay(i)}>
                <span className={`num ${complete ? "done" : ""}`}>{complete ? "✓" : i + 1}</span>
                <span className="ch-title">{c.title}</span>
                <small className="muted">{c.cards.length} cards</small>
              </button>
            </li>
          );
        })}
      </ol>

      {title.source && (
        <p className="muted small center">
          Made from {title.source.fileName} ({title.source.words.toLocaleString()} words) with{" "}
          {title.source.method === "cursor" ? "Cursor" : title.source.method === "ai" ? "AI" : "on-device summarising"}.
        </p>
      )}
      {onDelete && (
        <button
          className="btn danger wide"
          onClick={() => {
            if (confirm(`Delete "${title.title}" from your library?`)) onDelete();
          }}
        >
          Delete book
        </button>
      )}
    </div>
  );
}
