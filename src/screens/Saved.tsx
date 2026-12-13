import type { AppState, Title } from "../types";
import { Visual } from "../components/Visual";

interface Props {
  titles: Title[];
  state: AppState;
  onRemove: (cardId: string) => void;
  onBrowse: () => void;
}

export function Saved({ titles, state, onRemove, onBrowse }: Props) {
  const byTitle = new Map(titles.map((t) => [t.id, t]));
  const groups = new Map<string, { title: Title; items: { cardId: string; chapterTitle: string; card: Title["chapters"][0]["cards"][0] }[] }>();
  for (const s of [...state.saved].sort((a, b) => b.savedAt - a.savedAt)) {
    const title = byTitle.get(s.titleId);
    const chapter = title?.chapters.find((c) => c.id === s.chapterId);
    const card = chapter?.cards.find((c) => c.id === s.cardId);
    if (!title || !chapter || !card) continue;
    if (!groups.has(title.id)) groups.set(title.id, { title, items: [] });
    groups.get(title.id)!.items.push({ cardId: card.id, chapterTitle: chapter.title, card });
  }

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>Saved</h1>
      </header>
      {groups.size === 0 ? (
        <div className="empty">
          <div className="empty-art">
            <svg viewBox="0 0 24 24" width="40" height="40">
              <path d="M6 3h12v18l-6-4-6 4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </div>
          <h3>Nothing saved yet</h3>
          <p className="muted">Tap the bookmark on any card to keep that insight here for review.</p>
          <button className="btn primary" onClick={onBrowse}>
            Start a lesson
          </button>
        </div>
      ) : (
        [...groups.values()].map(({ title, items }) => (
          <section key={title.id}>
            <div className="section-head">
              <h2>{title.title}</h2>
              <small className="muted">{items.length}</small>
            </div>
            <div className="saved-list">
              {items.map(({ cardId, chapterTitle, card }) => (
                <article key={cardId} className="saved-card" style={{ ["--hue" as string]: title.hue }}>
                  <Visual visual={card.visual} hue={title.hue} seed={card.id} compact />
                  <div>
                    <small className="muted">{chapterTitle}</small>
                    {card.heading && <h3>{card.heading}</h3>}
                    <p>{card.text}</p>
                  </div>
                  <button className="icon-btn save on" aria-label="Remove" onClick={() => onRemove(cardId)}>
                    <svg viewBox="0 0 24 24" width="20" height="20">
                      <path d="M6 3h12v18l-6-4-6 4z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    </svg>
                  </button>
                </article>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
