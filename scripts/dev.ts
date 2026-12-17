import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsx = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");

function waitForPort(port: number): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const socket = net.connect(port, "127.0.0.1", () => {
        socket.end();
        resolve();
      });
      socket.on("error", () => {
        if (Date.now() - start > 15_000) reject(new Error("The summary server did not start."));
        else setTimeout(tryOnce, 200);
      });
    };
    tryOnce();
  });
}

const server = spawn(process.execPath, [tsx, "server/index.ts"], { cwd: root, stdio: "inherit" });
await waitForPort(8788);
const vite = spawn(process.execPath, [path.join(root, "node_modules", "vite", "bin", "vite.js")], { cwd: root, stdio: "inherit" });

const stop = () => {
  server.kill("SIGTERM");
  vite.kill("SIGTERM");
};
process.on("SIGINT", () => {
  stop();
  process.exit(0);
});
process.on("SIGTERM", () => {
  stop();
  process.exit(0);
});
vite.on("exit", (code) => {
  server.kill("SIGTERM");
  process.exit(code ?? 0);
});
