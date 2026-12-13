import { useRef, useState, type MouseEvent, type TouchEvent } from "react";
import type { Chapter, Title } from "../types";
import { Visual } from "./Visual";
import { QuestionView } from "./QuestionView";

interface Props {
  title: Title;
  chapter: Chapter;
  isSaved: (cardId: string) => boolean;
  onToggleSave: (cardId: string) => void;
  onComplete: () => void;
  onClose: () => void;
  onNextChapter?: () => void;
}

export function Player({ title, chapter, isSaved, onToggleSave, onComplete, onClose, onNextChapter }: Props) {
  const cards = chapter.cards;
  const total = cards.length + chapter.quiz.length;
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const inQuiz = step >= cards.length;
  const advance = () => {
    if (step + 1 >= total) {
      if (!done) onComplete();
      setDone(true);
    } else setStep(step + 1);
  };
  const back = () => setStep(Math.max(0, step - 1));

  const onTap = (e: MouseEvent<HTMLDivElement>) => {
    if (inQuiz || done) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width * 0.3) back();
    else advance();
  };

  const onTouchEnd = (e: TouchEvent) => {
    if (!touch.current || inQuiz || done) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      e.preventDefault();
      if (dx < 0) advance();
      else back();
    }
  };

  const card = cards[step];

  return (
    <div className="player" style={{ ["--hue" as string]: title.hue }}>
      <div className="player-top">
        <div className="segments">
          {Array.from({ length: total }).map((_, i) => (
            <span key={i} className={i < step || done ? "seg full" : i === step ? "seg active" : "seg"} />
          ))}
        </div>
        <div className="player-bar">
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
          <div className="player-title">
            <small>{title.title}</small>
            <span>{chapter.title}</span>
          </div>
          {!inQuiz && !done && card ? (
            <button
              className={`icon-btn save ${isSaved(card.id) ? "on" : ""}`}
              aria-label={isSaved(card.id) ? "Remove from saved" : "Save insight"}
              onClick={() => onToggleSave(card.id)}
            >
              <svg viewBox="0 0 24 24" width="22" height="22">
                <path d="M6 3h12v18l-6-4-6 4z" fill={isSaved(card.id) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </button>
          ) : (
            <span className="icon-btn" />
          )}
        </div>
      </div>

      <div
        className="player-stage"
        onClick={onTap}
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={onTouchEnd}
      >
        {done ? (
          <div className="complete">
            <div className="complete-badge">✓</div>
            <h2>Chapter complete</h2>
            <p>{chapter.title}</p>
            {chapter.quiz.length > 0 && (
              <p className="muted">
                Quiz: {score} / {chapter.quiz.length} correct
              </p>
            )}
            <div className="complete-actions">
              {onNextChapter && (
                <button className="btn primary" onClick={onNextChapter}>
                  Next chapter
                </button>
              )}
              <button className="btn ghost" onClick={onClose}>
                Back to {title.kind === "upload" ? "book" : "title"}
              </button>
            </div>
          </div>
        ) : inQuiz ? (
          <QuestionView
            key={step}
            question={chapter.quiz[step - cards.length]}
            hue={title.hue}
            onAnswered={(ok) => ok && setScore((s) => s + 1)}
            onNext={advance}
            nextLabel={step + 1 >= total ? "Finish" : "Next question"}
          />
        ) : (
          <div className="card" key={card.id}>
            <div className="card-visual">
              <Visual visual={card.visual} hue={title.hue} seed={card.id} />
            </div>
            <div className="card-text">
              {card.heading && <h3>{card.heading}</h3>}
              <p>{card.text}</p>
            </div>
            <div className="tap-hint">{step === 0 ? "Tap to continue" : ""}</div>
          </div>
        )}
      </div>
    </div>
  );
}
