import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixtureHome, repoRoot } from './helpers.js';
import { createTempHome } from './temp-home.js';
import { sessionFiles } from './oracle.js';

// The home is always given explicitly: this script must never fall back to a personal one here.
const run = (claudeHome) => spawnSync(process.execPath, [join(repoRoot, 'scripts', 'measure-first-open.mjs')], {
  encoding: 'utf8', env: { ...process.env, CLAUDE_HOME: claudeHome }, timeout: 30000,
});
const OUTPUT = /^sessions: (\d+)\nfirst open: \d+ ms\n$/;

test('on the fixtures it prints the session count and the time, and nothing else', () => {
  const result = run(fixtureHome);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, OUTPUT);
  assert.equal(OUTPUT.exec(result.stdout)[1], String(sessionFiles(join(fixtureHome, 'projects'), { exactDepth: 2 }).length));
});

test('without a projects directory it reports 0 sessions and no path', (t) => {
  const tmp = createTempHome();
  t.after(() => tmp.cleanup());
  const result = run(join(tmp.home, 'nowhere'));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(OUTPUT.exec(result.stdout)?.[1], '0');
  assert.ok(!`${result.stdout}${result.stderr}`.includes(tmp.home));
});

test('a failure is reported without paths or content', (t) => {
  const tmp = createTempHome();
  t.after(() => tmp.cleanup());
  // A file where the projects directory should be.
  rmSync(tmp.projectsDir, { recursive: true });
  writeFileSync(tmp.projectsDir, 'secret content');
  const result = run(tmp.home);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr.trimEnd(), 'measurement failed: the projects directory could not be read');
});
