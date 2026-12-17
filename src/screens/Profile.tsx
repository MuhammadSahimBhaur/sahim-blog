import { useState } from "react";
import type { AiSettings, AppState } from "../types";
import { TOPICS } from "../data/catalog";

interface Props {
  state: AppState;
  streak: number;
  onSaveAi: (ai: AiSettings) => void;
  onSaveServer: (url: string) => void;
  onInterests: (interests: string[]) => void;
  onReset: () => void;
}

export function Profile({ state, streak, onSaveAi, onSaveServer, onInterests, onReset }: Props) {
  const [ai, setAi] = useState(state.ai);
  const [savedMsg, setSavedMsg] = useState(false);
  const chapters = Object.keys(state.completed).length;

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>You</h1>
      </header>

      <div className="stats-grid">
        <div>
          <strong>{streak}</strong>
          <small>day streak</small>
        </div>
        <div>
          <strong>{chapters}</strong>
          <small>chapters done</small>
        </div>
        <div>
          <strong>{state.saved.length}</strong>
          <small>insights saved</small>
        </div>
      </div>

      <WeekStrip activity={state.activity} />

      <section>
        <div className="section-head">
          <h2>Interests</h2>
        </div>
        <div className="chips">
          {TOPICS.map((t) => (
            <button
              key={t}
              className={`chip ${state.interests.includes(t) ? "on" : ""}`}
              onClick={() => onInterests(state.interests.includes(t) ? state.interests.filter((x) => x !== t) : [...state.interests, t])}
            >
              {t}
            </button>
          ))}
        </div>
      </section>

      <ServerForm value={state.summaryServer} onSave={onSaveServer} />

      <section id="ai-settings">
        <div className="section-head">
          <h2>AI book import</h2>
        </div>
        <p className="muted small">
          Optional. With an OpenAI-compatible API key, uploaded books are summarised by the model instead of on-device. The key is stored only on this phone.
        </p>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveAi({ ...ai, apiKey: ai.apiKey.trim(), baseUrl: ai.baseUrl.trim() || "https://api.openai.com/v1", model: ai.model.trim() || "gpt-4o-mini" });
            setSavedMsg(true);
            setTimeout(() => setSavedMsg(false), 1800);
          }}
        >
          <label>
            API key
            <input type="password" autoComplete="off" placeholder="sk-..." value={ai.apiKey} onChange={(e) => setAi({ ...ai, apiKey: e.target.value })} />
          </label>
          <label>
            Base URL
            <input value={ai.baseUrl} autoCapitalize="off" onChange={(e) => setAi({ ...ai, baseUrl: e.target.value })} />
          </label>
          <label>
            Model
            <input value={ai.model} autoCapitalize="off" onChange={(e) => setAi({ ...ai, model: e.target.value })} />
          </label>
          <button className="btn primary" type="submit">
            {savedMsg ? "Saved" : "Save"}
          </button>
        </form>
      </section>

      <section>
        <button
          className="btn danger wide"
          onClick={() => {
            if (confirm("Reset all progress, saved insights and settings? Uploaded books are kept.")) onReset();
          }}
        >
          Reset progress
        </button>
        <p className="muted small center">Progress stays on this device. A Cursor guide sends the book text to the computer running Distill.</p>
      </section>
    </div>
  );
}

function ServerForm({ value, onSave }: { value: string; onSave: (url: string) => void }) {
  const [url, setUrl] = useState(value);
  const [saved, setSaved] = useState(false);
  return (
    <section>
      <div className="section-head">
        <h2>Cursor server</h2>
      </div>
      <p className="muted small">
        Leave this blank when you open Distill on the same computer. On your iPhone, put the address of that computer, such as http://192.168.1.20:8788. It has to be running npm run server, with the Cursor CLI logged in.
      </p>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(url.trim().replace(/\/$/, ""));
          setSaved(true);
          setTimeout(() => setSaved(false), 1800);
        }}
      >
        <label>
          Server address
          <input value={url} placeholder="http://192.168.1.20:8788" autoCapitalize="off" autoCorrect="off" onChange={(e) => setUrl(e.target.value)} />
        </label>
        <button className="btn primary" type="submit">
          {saved ? "Saved" : "Save"}
        </button>
      </form>
    </section>
  );
}

function WeekStrip({ activity }: { activity: string[] }) {
  const set = new Set(activity);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { key, label: d.toLocaleDateString(undefined, { weekday: "narrow" }), on: set.has(key) };
  });
  return (
    <div className="week">
      {days.map((d) => (
        <div key={d.key} className={d.on ? "day on" : "day"}>
          <span />
          <small>{d.label}</small>
        </div>
      ))}
    </div>
  );
}
