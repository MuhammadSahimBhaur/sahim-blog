import { useState } from "react";
import { TOPICS } from "../data/catalog";

export function Onboarding({ onDone }: { onDone: (interests: string[]) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (t: string) => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]));

  return (
    <div className="onboarding">
      <div className="brand-mark">
        <img src="./icon.svg" alt="" />
      </div>
      <h1>Big ideas, a few taps at a time.</h1>
      <p className="muted">Short visual lessons from books and topics worth knowing. Bring your own books too.</p>
      <h3>What are you curious about?</h3>
      <div className="chips">
        {TOPICS.map((t) => (
          <button key={t} className={`chip ${picked.includes(t) ? "on" : ""}`} onClick={() => toggle(t)}>
            {t}
          </button>
        ))}
      </div>
      <button className="btn primary wide" onClick={() => onDone(picked)}>
        {picked.length ? "Start learning" : "Skip for now"}
      </button>
    </div>
  );
}
