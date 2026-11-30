// Shared test plumbing: point every suite at the fixture tree, and start the app on a free port.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
export const fixtureHome = join(repoRoot, 'fixtures', 'claude-home');

// Tests must never inherit a caller's personal Claude directory.
process.env.CLAUDE_HOME = fixtureHome;

// Nor their label store: every test process gets an empty one and removes it on exit.
const agentOpsHome = mkdtempSync(join(tmpdir(), 'agent-ops-test-'));
process.env.AGENT_OPS_HOME = agentOpsHome;
process.on('exit', () => rmSync(agentOpsHome, { recursive: true, force: true }));

export async function startServer() {
  const { app } = await import('../server.js');
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    get: (path) => fetch(base + path),
    json: async (path) => (await fetch(base + path)).json(),
    text: async (path) => (await fetch(base + path)).text(),
    close: () => new Promise((r) => server.close(r)),
  };
}
