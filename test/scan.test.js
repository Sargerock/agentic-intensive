import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs, { readFileSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename, join } from 'node:path';
import { fixtureHome } from './helpers.js';
import { createTempHome } from './temp-home.js';
import { sessionFiles } from './oracle.js';
import { scanSessions } from '../lib/claude/scan.js';

const home = (t) => {
  const tmp = createTempHome();
  t.after(() => tmp.cleanup());
  return tmp;
};

// Replaces one fs function for the module under test, ESM named imports included.
const patchFs = (t, name, impl) => {
  const original = fs[name];
  const m = mock.method(fs, name, (...args) => impl(original, ...args));
  syncBuiltinESMExports();
  t.after(() => { m.mock.restore(); syncBuiltinESMExports(); });
  return m;
};

const ids = (result) => result.sessions.map((s) => s.id).sort();
const dirs = (result) => result.projects.map((p) => p.dir).sort();

test('fixtures: one session per top-level .jsonl file, nested transcripts ignored (AC-14)', () => {
  const projectsDir = join(fixtureHome, 'projects');
  const result = scanSessions(projectsDir);
  const expected = sessionFiles(projectsDir, { exactDepth: 2 });

  assert.equal(result.state, 'ok');
  assert.equal(result.unreadableProjects, 0);
  assert.deepEqual(ids(result), expected.map((p) => basename(p, '.jsonl')).sort());
  assert.ok(sessionFiles(projectsDir).length > expected.length, 'the fixtures must hold nested transcripts');
  assert.equal(result.projects.length, 3);
});

test('a session carries its project, real path, size and mtime from metadata only', (t) => {
  const tmp = home(t);
  const mtime = new Date('2026-08-02T03:04:05Z');
  const path = tmp.addSession('-alpha', 's1', { content: 'abc', mtime });
  tmp.addFile('-alpha', 'notes.txt', { content: 'x' });
  tmp.addFile('-alpha', 's1/subagents/agent-1.jsonl', { content: 'x' });
  tmp.addFile('-alpha', 'folder.jsonl/inner.txt', { content: 'x' });
  writeFileSync(join(tmp.projectsDir, 'stray.jsonl'), 'x');
  const reads = ['readFileSync', 'openSync', 'readSync', 'createReadStream']
    .map((name) => patchFs(t, name, () => { throw new Error(`${name} must not be called`); }));

  const result = scanSessions(tmp.projectsDir);

  assert.deepEqual(result.sessions, [
    { id: 's1', projectDir: '-alpha', path: realpathSync(path), size: 3, mtimeMs: mtime.getTime() },
  ]);
  for (const m of reads) assert.equal(m.mock.callCount(), 0);
});

test('state is "missing" when there is no projects directory (AC-24)', (t) => {
  const tmp = home(t);
  assert.deepEqual(scanSessions(join(tmp.home, 'nope')), { state: 'missing', projects: [], sessions: [], unreadableProjects: 0 });
});

test('state is "empty" for an empty directory and for projects without session files (AC-24)', (t) => {
  const tmp = home(t);
  assert.equal(scanSessions(tmp.projectsDir).state, 'empty');
  tmp.addProject('-bare');
  tmp.addFile('-nested', 'x/subagents/agent-1.jsonl', { content: 'x' });
  const result = scanSessions(tmp.projectsDir);
  assert.equal(result.state, 'empty');
  assert.deepEqual(dirs(result), ['-bare', '-nested']);
});

test('state is "unreadable" when a file sits in place of the projects directory (AC-26)', (t) => {
  const tmp = home(t);
  const file = join(tmp.home, 'file');
  writeFileSync(file, 'x');
  assert.equal(scanSessions(file).state, 'unreadable');
});

test('state is "unreadable" when access is denied to stat or to listing (AC-26)', async (t) => {
  for (const name of ['statSync', 'readdirSync']) {
    await t.test(name, (sub) => {
      const tmp = home(sub);
      tmp.addSession('-alpha', 's1', { content: '' });
      patchFs(sub, name, () => { throw new Error('EACCES'); });
      assert.equal(scanSessions(tmp.projectsDir).state, 'unreadable');
    });
  }
});

test('one unreadable project is counted and the rest are returned (AC-25)', (t) => {
  const tmp = home(t);
  tmp.addSession('-good', 's1', { content: '' });
  tmp.addSession('-locked', 's2', { content: '' });
  patchFs(t, 'readdirSync', (original, path, ...rest) => {
    if (basename(String(path)) === '-locked') throw new Error('EACCES');
    return original(path, ...rest);
  });

  const result = scanSessions(tmp.projectsDir);

  assert.equal(result.state, 'ok');
  assert.equal(result.unreadableProjects, 1);
  assert.deepEqual(ids(result), ['s1']);
  assert.deepEqual(dirs(result), ['-good']);
});

test('a file that vanished between listing and metadata is skipped without a trace', (t) => {
  const tmp = home(t);
  tmp.addSession('-alpha', 's1', { content: '' });
  patchFs(t, 'readdirSync', (original, path, ...rest) => {
    const names = original(path, ...rest);
    return basename(String(path)) === '-alpha' ? [...names, 'gone.jsonl'] : names;
  });

  const result = scanSessions(tmp.projectsDir);

  assert.deepEqual(ids(result), ['s1']);
  assert.equal(result.unreadableProjects, 0);
});

test('with no session file to show, the state is "empty" and keeps the unreadable count (sad.md §6)', (t) => {
  const tmp = home(t);
  tmp.addSession('-locked', 's1', { content: '' });
  patchFs(t, 'readdirSync', (original, path, ...rest) => {
    if (basename(String(path)) === '-locked') throw new Error('EACCES');
    return original(path, ...rest);
  });
  const result = scanSessions(tmp.projectsDir);
  assert.equal(result.state, 'empty');
  assert.equal(result.unreadableProjects, 1);
});

test('directory links: a target inside gives one row in its real project, a target outside is ignored (AC-22)', (t) => {
  const tmp = home(t);
  const outside = home(t);
  tmp.addSession('-real', 'inside', { content: '' });
  outside.addSession('-secret', 'outside', { content: '' });
  tmp.linkDir(join(tmp.projectsDir, '-real'), '-alias');
  tmp.linkDir(join(outside.projectsDir, '-secret'), '-escape');
  const listed = [];
  patchFs(t, 'readdirSync', (original, path, ...rest) => {
    listed.push(String(path));
    return original(path, ...rest);
  });

  const result = scanSessions(tmp.projectsDir);

  assert.deepEqual(result.sessions.map((s) => [s.id, s.projectDir]), [['inside', '-real']]);
  assert.deepEqual(dirs(result), ['-real']);
  assert.equal(result.unreadableProjects, 0);
  assert.ok(listed.every((p) => !p.includes('-escape') && !p.includes('-secret')), 'an outside target is not even listed');
});

test('a projects directory that is itself a link is resolved to its real path', (t) => {
  const tmp = home(t);
  const other = home(t);
  const path = tmp.addSession('-alpha', 's1', { content: '' });
  other.linkDir(tmp.projectsDir, 'via');
  const result = scanSessions(join(other.projectsDir, 'via'));
  assert.deepEqual(result.sessions.map((s) => s.path), [realpathSync(path)]);
});

test('file links add no rows: neither an inside target twice nor an outside target at all (AC-22)', (t) => {
  const tmp = home(t);
  const outside = home(t);
  const inside = tmp.addSession('-real', 'inside', { content: '' });
  const secret = outside.addSession('-secret', 'outside', { content: '' });
  tmp.addProject('-other');
  try {
    symlinkSync(inside, join(tmp.projectsDir, '-other', 'alias.jsonl'), 'file');
    symlinkSync(secret, join(tmp.projectsDir, '-other', 'escape.jsonl'), 'file');
  } catch {
    t.skip('file symlinks need extra rights on this machine');
    return;
  }
  assert.ok(statSync(join(tmp.projectsDir, '-other', 'escape.jsonl')).isFile());
  assert.equal(readFileSync(secret, 'utf8'), '');

  const result = scanSessions(tmp.projectsDir);

  assert.deepEqual(result.sessions.map((s) => [s.id, s.projectDir]), [['inside', '-real']]);
});
