import { Codex } from "@openai/codex-sdk";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
const exec = promisify(execFile);

const dir = await mkdtemp(path.join(tmpdir(), "codex-auth-"));
await writeFile(path.join(dir, "note.txt"), "hello");
await exec("git", ["init", "--quiet"], { cwd: dir });
await exec("git", ["config", "user.email", "t@t.local"], { cwd: dir });
await exec("git", ["config", "user.name", "t"], { cwd: dir });
await exec("git", ["add", "."], { cwd: dir });
await exec("git", ["commit", "--quiet", "-m", "seed"], { cwd: dir });

console.log("OPENAI_API_KEY set?", Boolean(process.env.OPENAI_API_KEY));
const codex = new Codex({ apiKey: process.env.OPENAI_API_KEY });
const thread = codex.startThread({ workingDirectory: dir, sandboxMode: "read-only", approvalPolicy: "never" });
try {
  const { events } = await thread.runStreamed("Reply with exactly: AUTH_OK", { signal: AbortSignal.timeout(90_000) });
  for await (const e of events) {
    if (e.type === "turn.failed") { console.log("TURN_FAILED:", e.error.message); break; }
    if (e.type === "error") { console.log("ERROR:", e.message); break; }
    if (e.type === "item.completed" && e.item.type === "agent_message") console.log("RESULT:", e.item.text?.slice(0,80));
  }
} catch (err) { console.log("THREW:", String(err).slice(0,200)); }
