import { spawn, type SpawnOptions } from "node:child_process";
import { execFile } from "node:child_process";
import { mkdtemp, rm, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export class CursorCliError extends Error {
  constructor(
    message: string,
    readonly code: "missing" | "failed" | "empty",
  ) {
    super(message);
    this.name = "CursorCliError";
  }
}

async function fileExists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function resolveAgentBin(): Promise<string> {
  const fromEnv = process.env.CURSOR_AGENT_BIN?.trim();
  if (fromEnv) return fromEnv;
  let onPath: string | null = null;
  try {
    const { stdout } = await execFileAsync("which", ["agent"]);
    onPath = stdout.trim().split("\n")[0] || null;
  } catch {
    onPath = null;
  }
  const homeAgent = path.join(os.homedir(), ".local", "bin", "agent");
  const found = onPath ?? ((await fileExists(homeAgent)) ? homeAgent : null);
  if (!found) {
    throw new CursorCliError("Cursor CLI isn't on this machine yet. Install it, run agent login, then try the upload again.", "missing");
  }
  return found;
}

export async function agentAvailable(): Promise<boolean> {
  try {
    await resolveAgentBin();
    return true;
  } catch {
    return false;
  }
}

export type AskOptions = {
  bin?: string;
  spawnFn?: typeof spawn;
  timeoutMs?: number;
};

/** Runs `agent -p --mode ask`, the same call Reed uses for rewrites. */
export async function askCursor(prompt: string, options: AskOptions = {}): Promise<string> {
  const bin = options.bin ?? (await resolveAgentBin());
  const workspace = await mkdtemp(path.join(os.tmpdir(), "distill-agent-"));
  const spawnFn = options.spawnFn ?? spawn;
  try {
    const raw = await runAgent(spawnFn, bin, prompt, workspace, options.timeoutMs ?? 180_000);
    const text = raw.replace(/\u001b\[[0-9;]*m/g, "").trim();
    if (!text) throw new CursorCliError("Cursor CLI returned an empty guide.", "empty");
    return text;
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}

function runAgent(spawnFn: typeof spawn, bin: string, prompt: string, workspace: string, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--mode", "ask", "--output-format", "text", "--trust", "--workspace", workspace, prompt];
    const child = spawnFn(bin, args, {
      cwd: workspace,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    } satisfies SpawnOptions);

    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (error?: Error, value?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value ?? "");
    };
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      finish(new CursorCliError("Cursor CLI took too long. Try a shorter book.", "failed"));
    }, timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") {
        finish(new CursorCliError("Cursor CLI isn't on this machine yet. Install it, run agent login, then try the upload again.", "missing"));
        return;
      }
      finish(new CursorCliError(error.message, "failed"));
    });
    child.on("close", (code) => {
      if (settled) return;
      if (code !== 0) {
        const detail = stderr.trim().split("\n").slice(-4).join(" ").trim();
        finish(new CursorCliError(detail ? `Cursor CLI stopped: ${detail}` : `Cursor CLI exited with code ${code ?? "unknown"}.`, "failed"));
        return;
      }
      finish(undefined, stdout);
    });
  });
}
