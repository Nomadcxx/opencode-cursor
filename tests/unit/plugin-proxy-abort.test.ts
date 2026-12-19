import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ensureCursorProxyServer } from "../../src/plugin.js";
import { getProxyToken } from "../../src/proxy/auth.js";

// The mock cursor-agent writes its pid, emits one assistant event and then
// stays alive until killed, like a long-running agent turn.
const MOCK_AGENT = `#!/bin/sh
echo $$ > "$MOCK_AGENT_PID_FILE"
printf '%s\\n' '{"type":"system","session_id":"abort-test"}'
printf '%s\\n' '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"partial"}]}}'
exec sleep 60
`;

const dir = mkdtempSync(join(tmpdir(), "open-cursor-abort-"));
const pidFile = join(dir, "agent.pid");
const agentPath = join(dir, "cursor-agent");
const spawned: number[] = [];
const saved = {
  home: process.env.CURSOR_ACP_HOME_DIR,
  exe: process.env.CURSOR_AGENT_EXECUTABLE,
  pidFile: process.env.MOCK_AGENT_PID_FILE,
  backend: process.env.CURSOR_ACP_BACKEND,
  pool: process.env.CURSOR_ACP_AGENT_POOL,
};

function restore(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitFor(condition: () => boolean, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (condition()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return condition();
}

describe.skipIf(process.platform === "win32")("proxy client abort", () => {
  let baseURL = "";

  beforeAll(async () => {
    writeFileSync(agentPath, MOCK_AGENT);
    chmodSync(agentPath, 0o755);
    process.env.CURSOR_ACP_HOME_DIR = dir;
    process.env.CURSOR_AGENT_EXECUTABLE = agentPath;
    process.env.MOCK_AGENT_PID_FILE = pidFile;
    process.env.CURSOR_ACP_BACKEND = "cursor-agent";
    delete process.env.CURSOR_ACP_AGENT_POOL;
    baseURL = await ensureCursorProxyServer(dir, undefined, { private: true });
  });

  afterAll(() => {
    for (const pid of spawned) {
      if (alive(pid)) process.kill(pid, "SIGKILL");
    }
    restore("CURSOR_ACP_HOME_DIR", saved.home);
    restore("CURSOR_AGENT_EXECUTABLE", saved.exe);
    restore("MOCK_AGENT_PID_FILE", saved.pidFile);
    restore("CURSOR_ACP_BACKEND", saved.backend);
    restore("CURSOR_ACP_AGENT_POOL", saved.pool);
    rmSync(dir, { recursive: true, force: true });
  });

  // OpenCode aborts the request when the user presses Esc mid-turn; the
  // cursor-agent turn must stop with it instead of running (and billing) on.
  for (const stream of [true, false]) {
    test(`stops cursor-agent when the client aborts a ${stream ? "streaming" : "non-streaming"} request`, async () => {
      rmSync(pidFile, { force: true });
      const controller = new AbortController();
      const pending = fetch(`${baseURL}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-opencode-directory": encodeURIComponent(dir),
          "x-open-cursor-token": getProxyToken(),
        },
        body: JSON.stringify({ model: "auto", stream, messages: [{ role: "user", content: "hi" }] }),
      }).catch(() => null);

      expect(await waitFor(() => existsSync(pidFile) && readFileSync(pidFile, "utf8").trim() !== "", 5000)).toBe(true);
      const pid = Number(readFileSync(pidFile, "utf8").trim());
      spawned.push(pid);
      expect(alive(pid)).toBe(true);

      controller.abort();
      await pending;

      expect(await waitFor(() => !alive(pid), 3000)).toBe(true);
    });
  }
});
