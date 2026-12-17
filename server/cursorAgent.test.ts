import { EventEmitter } from "node:events";
import type { spawn } from "node:child_process";
import { describe, expect, it } from "vitest";
import { askCursor } from "./cursorAgent";

describe("askCursor", () => {
  it("calls agent in ask mode and returns the text", async () => {
    let args: string[] = [];
    const spawnFn = ((bin: string, commandArgs: readonly string[] = []) => {
      args = [bin, ...commandArgs.map(String)];
      const child = new EventEmitter() as ReturnType<typeof spawn>;
      child.stdout = new EventEmitter() as ReturnType<typeof spawn>["stdout"];
      child.stderr = new EventEmitter() as ReturnType<typeof spawn>["stderr"];
      child.kill = () => true;
      queueMicrotask(() => {
        child.stdout?.emit("data", Buffer.from("hello guide"));
        child.emit("close", 0);
      });
      return child;
    }) as unknown as typeof spawn;

    const text = await askCursor("Write the guide", { bin: "agent", spawnFn, timeoutMs: 1000 });
    expect(text).toBe("hello guide");
    expect(args.slice(0, 8)).toEqual(["agent", "-p", "--mode", "ask", "--output-format", "text", "--trust", "--workspace"]);
    expect(args.at(-1)).toBe("Write the guide");
  });
});
