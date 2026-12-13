import { useMemo, useState } from "react";
import type { AppState, Question, Title } from "../types";
import { QuestionView } from "../components/QuestionView";
import { hashString, seededRandom, shuffle } from "../importer/text";
import { today } from "../store";

interface Props {
  titles: Title[];
  state: AppState;
  onFinish: (score: number, total: number) => void;
  onBrowse: () => void;
}

export function Daily({ titles, state, onFinish, onBrowse }: Props) {
  const date = today();
  const [round, setRound] = useState(0);
  const pool = useMemo(() => {
    const qs: { q: Question; hue: number; from: string }[] = [];
    for (const t of titles)
      for (const c of t.chapters)
        if (state.completed[`${t.id}/${c.id}`]) for (const q of c.quiz) qs.push({ q, hue: t.hue, from: t.title });
    return qs;
  }, [titles, state.completed]);

  const questions = useMemo(
    () => shuffle(pool, seededRandom(hashString(date + round))).slice(0, 5),
    [pool, date, round],
  );
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const doneToday = state.dailyQuiz?.date === date;

  if (pool.length === 0) {
    return (
      <div className="screen">
        <header className="screen-head">
          <h1>Daily quiz</h1>
        </header>
        <div className="empty">
          <div className="empty-art">?</div>
          <h3>Your quiz builds as you learn</h3>
          <p className="muted">Finish a chapter and its questions show up here to help you remember them.</p>
          <button className="btn primary" onClick={onBrowse}>
            Find something to read
          </button>
        </div>
      </div>
    );
  }

  if ((doneToday && !finished && idx === 0 && round === 0) || finished) {
    const result = finished ? { score, total: questions.length } : state.dailyQuiz!;
    return (
      <div className="screen">
        <header className="screen-head">
          <h1>Daily quiz</h1>
        </header>
        <div className="empty">
          <div className="empty-art done">✓</div>
          <h3>
            {result.score} / {result.total} today
          </h3>
          <p className="muted">Come back tomorrow for a fresh set. Want more practice now?</p>
          <button
            className="btn primary"
            onClick={() => {
              setRound((r) => r + 1);
              setIdx(0);
              setScore(0);
              setFinished(false);
            }}
          >
            Practice again
          </button>
        </div>
      </div>
    );
  }

  const current = questions[idx];
  return (
    <div className="screen daily">
      <header className="screen-head">
        <div>
          <small className="muted">
            Question {idx + 1} of {questions.length} · from {current.from}
          </small>
          <h1>Daily quiz</h1>
        </div>
      </header>
      <QuestionView
        key={`${round}-${idx}`}
        question={current.q}
        hue={current.hue}
        onAnswered={(ok) => ok && setScore((s) => s + 1)}
        onNext={() => {
          if (idx + 1 >= questions.length) {
            setFinished(true);
            if (round === 0 && !doneToday) onFinish(score, questions.length);
          } else setIdx(idx + 1);
        }}
        nextLabel={idx + 1 >= questions.length ? "See score" : "Next"}
      />
    </div>
  );
}
