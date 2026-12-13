import { useRef, useState } from "react";
import type { AiSettings, Title } from "../types";
import { importBook, ImportError, type ImportProgress } from "../importer";

interface Props {
  ai: AiSettings;
  onClose: () => void;
  onImported: (book: Title) => Promise<void>;
  onOpenSettings: () => void;
}

export function Upload({ ai, onClose, onImported, onOpenSettings }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [useAi, setUseAi] = useState(!!ai.apiKey);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null && progress.stage !== "done";

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setProgress({ stage: "reading", progress: 0, message: "Reading your book" });
    try {
      const book = await importBook(file, { ai, useAi, onProgress: setProgress });
      await onImported(book);
    } catch (e) {
      console.error(e);
      setError(e instanceof ImportError ? e.message : "Something went wrong while reading that file. Try another copy or format.");
      setProgress(null);
    } finally {
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="sheet-backdrop" onClick={busy ? undefined : onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h2>Turn a book into lessons</h2>
        <p className="muted">
          Pick a PDF, EPUB or TXT. Distill finds the chapters and builds visual cards and quizzes for each one. Your file never leaves your phone
          {ai.apiKey && useAi ? " except the text sent to your AI provider" : ""}.
        </p>

        <input
          ref={input}
          type="file"
          accept=".pdf,.epub,.txt,.md,application/pdf,application/epub+zip,text/plain"
          hidden
          onChange={(e) => handle(e.target.files?.[0])}
        />

        {busy ? (
          <div className="import-progress">
            <div className="spinner" />
            <strong>{progress!.message}</strong>
            <div className="bar">
              <span style={{ width: `${Math.round(progress!.progress * 100)}%` }} />
            </div>
          </div>
        ) : (
          <>
            <button className="drop" onClick={() => input.current?.click()}>
              <span className="plus">↑</span>
              <strong>Choose a file</strong>
              <small>From Files, iCloud Drive or Downloads</small>
            </button>

            <label className={`toggle-row ${ai.apiKey ? "" : "disabled"}`}>
              <div>
                <strong>Use AI for better lessons</strong>
                <small className="muted">
                  {ai.apiKey ? `Uses ${ai.model} with your API key.` : "Add an API key in Settings to enable."}
                </small>
              </div>
              <input type="checkbox" checked={useAi && !!ai.apiKey} disabled={!ai.apiKey} onChange={(e) => setUseAi(e.target.checked)} />
            </label>
            {!ai.apiKey && (
              <button className="link" onClick={onOpenSettings}>
                Open settings
              </button>
            )}
          </>
        )}

        {error && <div className="error">{error}</div>}

        {!busy && (
          <button className="btn ghost wide" onClick={onClose}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
