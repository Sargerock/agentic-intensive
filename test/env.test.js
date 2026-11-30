import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, isAbsolute } from 'node:path';

// A personal value that the helpers must override on import.
const personal = join(tmpdir(), 'personal-agent-ops');
process.env.AGENT_OPS_HOME = personal;

const { fixtureHome, repoRoot } = await import('./helpers.js');
const { demoEnvironment, demoNow } = await import('../scripts/demo.mjs');
const { createTempHome } = await import('./temp-home.js');

const isInside = (parent, child) => {
  const rel = relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};

test('importing the test helpers gives this process its own AGENT_OPS_HOME outside CLAUDE_HOME', () => {
  const home = process.env.AGENT_OPS_HOME;
  assert.notEqual(home, personal);
  assert.ok(statSync(home).isDirectory());
  assert.deepEqual(readdirSync(home), []);
  assert.ok(isInside(tmpdir(), home));
  assert.ok(!isInside(fixtureHome, home));
});

test('demo overrides an inherited AGENT_OPS_HOME with a stable directory outside CLAUDE_HOME', () => {
  const first = demoEnvironment({ AGENT_OPS_HOME: personal });
  const second = demoEnvironment({});
  assert.notEqual(first.AGENT_OPS_HOME, personal);
  assert.equal(first.AGENT_OPS_HOME, second.AGENT_OPS_HOME, 'it must survive a demo restart');
  assert.ok(isInside(tmpdir(), first.AGENT_OPS_HOME));
  assert.ok(!isInside(first.CLAUDE_HOME, first.AGENT_OPS_HOME));
  assert.ok(!isInside(repoRoot, first.AGENT_OPS_HOME));
});

test('demo pins the current time to the last day of the fixtures', () => {
  const now = demoNow();
  assert.deepEqual([now.getFullYear(), now.getMonth() + 1, now.getDate()], [2026, 8, 23]);
  assert.match(readFileSync(join(repoRoot, 'scripts', 'demo.mjs'), 'utf8'), /app\.locals\.now = demoNow/);
});

test('createTempHome builds projects and sessions with the given content and mtime, then removes them', (t) => {
  const tmp = createTempHome();
  t.after(() => tmp.cleanup());
  const mtime = new Date('2026-08-01T10:00:00Z');

  tmp.addProject('-empty');
  const records = tmp.addSession('-alpha', 's1', { records: [{ type: 'user' }, { type: 'assistant' }], mtime });
  const raw = tmp.addSession('-alpha', 's2', { content: 'not json\n' });

  assert.equal(tmp.projectsDir, join(tmp.home, 'projects'));
  assert.deepEqual(readdirSync(tmp.projectsDir).sort(), ['-alpha', '-empty']);
  assert.equal(readFileSync(records, 'utf8'), '{"type":"user"}\n{"type":"assistant"}\n');
  assert.equal(statSync(records).mtimeMs, mtime.getTime());
  assert.equal(readFileSync(raw, 'utf8'), 'not json\n');

  tmp.cleanup();
  assert.ok(!existsSync(tmp.home));
});

test('createTempHome links directories and cleanup leaves the link target alone', (t) => {
  const tmp = createTempHome();
  const outside = createTempHome();
  t.after(() => { tmp.cleanup(); outside.cleanup(); });
  outside.addSession('-target', 's1', { content: '' });

  const link = tmp.linkDir(join(outside.projectsDir, '-target'), '-linked');
  assert.deepEqual(readdirSync(link), ['s1.jsonl']);

  tmp.cleanup();
  assert.ok(existsSync(join(outside.projectsDir, '-target', 's1.jsonl')));
});
