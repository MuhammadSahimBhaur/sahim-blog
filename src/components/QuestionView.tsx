import { useState } from "react";
import type { Question } from "../types";

interface Props {
  question: Question;
  hue: number;
  onAnswered: (correct: boolean) => void;
  onNext: () => void;
  nextLabel?: string;
}

export function QuestionView({ question, hue, onAnswered, onNext, nextLabel = "Continue" }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const correct = picked === question.answer;

  return (
    <div className="question" style={{ ["--hue" as string]: hue }}>
      <div className="q-tag">Quick check</div>
      <h2 className="q-prompt">{question.prompt}</h2>
      <div className="q-options">
        {question.options.map((opt, i) => {
          const state = !answered ? "" : i === question.answer ? "right" : i === picked ? "wrong" : "dim";
          return (
            <button
              key={i}
              className={`q-option ${state}`}
              disabled={answered}
              onClick={(e) => {
                e.stopPropagation();
                setPicked(i);
                onAnswered(i === question.answer);
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className={`q-feedback ${correct ? "right" : "wrong"}`}>
          <strong>{correct ? "Nice, that's right." : "Not quite."}</strong>
          {question.explanation && !question.prompt.includes(question.explanation) && <p>{question.explanation}</p>}
          <button
            className="btn primary"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
          >
            {nextLabel}
          </button>
        </div>
      )}
    </div>
  );
}
