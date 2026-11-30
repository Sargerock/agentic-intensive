// Runs the app on the bundled fixtures, regardless of inherited shell settings.
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const fixtureHome = join(repoRoot, 'fixtures', 'claude-home');

// A fixed name, so labels set in the demo survive a restart.
export const demoAgentOpsHome = join(tmpdir(), 'agent-ops-demo');

// The fixtures end on this day; with the real clock every period would be empty.
export function demoNow() {
  return new Date(2026, 7, 23, 23, 59, 59);
}

export function demoEnvironment(inherited = process.env) {
  return { ...inherited, CLAUDE_HOME: fixtureHome, AGENT_OPS_HOME: demoAgentOpsHome, PORT: '4180' };
}

export async function startDemo() {
  const env = demoEnvironment();
  process.env.CLAUDE_HOME = env.CLAUDE_HOME;
  process.env.AGENT_OPS_HOME = env.AGENT_OPS_HOME;
  process.env.PORT = env.PORT;
  // Set the environment before loading the adapter or application.
  const { app } = await import('../server.js');
  app.locals.now = demoNow;
  return app.listen(Number(env.PORT), '127.0.0.1', (error) => {
    if (error) {
      console.error(`Demo failed to listen on 127.0.0.1:${env.PORT}: ${error.code || error.message}`);
      process.exitCode = 1;
      return;
    }
    console.log(`agent-ops on http://127.0.0.1:${env.PORT}  (CLAUDE_HOME=${env.CLAUDE_HOME})`);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await startDemo();
}
