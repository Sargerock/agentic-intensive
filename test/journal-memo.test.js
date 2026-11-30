import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs, { rmSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { constants } from 'node:buffer';
import { join } from 'node:path';
import { fixtureHome } from './helpers.js';
import { createTempHome } from './temp-home.js';
import { scanSessions } from '../lib/claude/scan.js';
import { loadSummaries, journalReadCount } from '../lib/claude/journal.js';

const setup = (t) => {
  const tmp = createTempHome();
  t.after(() => tmp.cleanup());
  const record = (cwd) => ({ type: 'user', cwd });
  tmp.addSession('-alpha', 's1', { records: [record('/one')], mtime: new Date('2026-08-01T00:00:00Z') });
  tmp.addSession('-alpha', 's2', { records: [record('/two')], mtime: new Date('2026-08-01T00:00:00Z') });
  const scan = () => scanSessions(tmp.projectsDir).sessions.sort((a, b) => a.id.localeCompare(b.id));
  return { tmp, scan, record };
};

const readsDuring = (fn) => {
  const before = journalReadCount();
  const value = fn();
  return { value, reads: journalReadCount() - before };
};

const cwds = (sessions, summaries) => sessions.map((s) => summaries.get(s.path)?.cwd ?? null);

test('a second load of unchanged files reads nothing', () => {
  const sessions = scanSessions(join(fixtureHome, 'projects')).sessions;
  const first = readsDuring(() => loadSummaries(sessions));
  const second = readsDuring(() => loadSummaries(sessions));
  assert.equal(first.reads, sessions.length);
  assert.equal(second.reads, 0);
  assert.deepEqual(second.value, first.value);
});

test('a changed size or mtime makes only that file be read again', (t) => {
  const { tmp, scan, record } = setup(t);
  loadSummaries(scan());

  tmp.addSession('-alpha', 's1', { records: [record('/one-longer')], mtime: new Date('2026-08-01T00:00:00Z') });
  const bigger = readsDuring(() => loadSummaries(scan()));
  assert.equal(bigger.reads, 1);
  assert.deepEqual(cwds(scan(), bigger.value), ['/one-longer', '/two']);

  tmp.addSession('-alpha', 's2', { records: [record('/TWO')], mtime: new Date('2026-08-02T00:00:00Z') });
  const touched = readsDuring(() => loadSummaries(scan()));
  assert.equal(touched.reads, 1);
  assert.deepEqual(cwds(scan(), touched.value), ['/one-longer', '/TWO']);
});

test('a file missing from the current scan is evicted', (t) => {
  const { scan } = setup(t);
  const all = scan();
  loadSummaries(all);
  const without = loadSummaries(all.slice(1));
  assert.deepEqual([...without.keys()], [all[1].path]);
  assert.equal(readsDuring(() => loadSummaries(all)).reads, 1, 'the evicted file is read again');
});

test('a failed read gives null, is not memoized and is tried again (AC-25)', (t) => {
  const { scan } = setup(t);
  const sessions = scan();
  const original = fs.readFileSync;
  const m = mock.method(fs, 'readFileSync', (path, ...rest) => {
    if (path === sessions[0].path) throw new Error('EACCES');
    return original(path, ...rest);
  });
  syncBuiltinESMExports();
  const restore = () => { m.mock.restore(); syncBuiltinESMExports(); };
  t.after(restore);

  assert.deepEqual(cwds(sessions, loadSummaries(sessions)), [null, '/two']);
  assert.equal(loadSummaries(sessions).get(sessions[0].path), null);
  assert.equal(readsDuring(() => loadSummaries(sessions)).reads, 1);

  restore();
  assert.deepEqual(cwds(sessions, loadSummaries(sessions)), ['/one', '/two']);
});

test('a file larger than the longest Node string is not read at all', (t) => {
  const { scan } = setup(t);
  const [first] = scan();
  const huge = { ...first, size: constants.MAX_STRING_LENGTH + 1 };
  const { value, reads } = readsDuring(() => loadSummaries([huge]));
  assert.equal(reads, 0);
  assert.equal(value.get(huge.path), null);
});

test('a file that vanished after the scan gives null', (t) => {
  const { scan } = setup(t);
  const sessions = scan();
  loadSummaries([]);
  rmSync(sessions[0].path);
  assert.equal(loadSummaries(sessions).get(sessions[0].path), null);
});
