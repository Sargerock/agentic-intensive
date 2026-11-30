import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs, { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import './helpers.js';
import { createTempHome } from './temp-home.js';
import { storeDir, readLabels, saveLabel } from '../lib/store.js';

const keepEnv = (t, name) => {
  const before = process.env[name];
  t.after(() => {
    if (before === undefined) delete process.env[name];
    else process.env[name] = before;
  });
};

// A store directory that does not exist yet.
const freshStore = (t) => {
  const root = mkdtempSync(join(tmpdir(), 'store-'));
  keepEnv(t, 'AGENT_OPS_HOME');
  process.env.AGENT_OPS_HOME = join(root, 'agent-ops');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return { root, dir: process.env.AGENT_OPS_HOME, file: join(root, 'agent-ops', 'labels.json') };
};

const breakFs = (t, name, when = () => true) => {
  const original = fs[name];
  const m = mock.method(fs, name, (...args) => {
    if (when(...args)) throw new Error(`${name} failed`);
    return original(...args);
  });
  syncBuiltinESMExports();
  const restore = () => { m.mock.restore(); syncBuiltinESMExports(); };
  t.after(restore);
  return restore;
};

test('storeDir is AGENT_OPS_HOME, by default ~/.agent-ops', (t) => {
  const { dir } = freshStore(t);
  assert.equal(storeDir(), dir);
  delete process.env.AGENT_OPS_HOME;
  assert.equal(storeDir(), join(homedir(), '.agent-ops'));
});

test('a missing file means no labels and reading creates nothing', (t) => {
  const { dir } = freshStore(t);
  assert.deepEqual(readLabels(), {});
  assert.ok(!existsSync(dir));
});

test('a saved label is trimmed, written in the agreed shape and read back (AC-16)', (t) => {
  const { dir, file } = freshStore(t);
  assert.deepEqual(saveLabel('s1', '  Фікс ключів ідемпотентності \n'), { ok: true });
  assert.deepEqual(saveLabel('s2', 'Other'), { ok: true });
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { s1: { label: 'Фікс ключів ідемпотентності' }, s2: { label: 'Other' } });
  assert.deepEqual(readLabels(), { s1: 'Фікс ключів ідемпотентності', s2: 'Other' });
  assert.deepEqual(readdirSync(dir), ['labels.json'], 'no temporary file is left behind');
});

test('ids that collide with object internals are ordinary ids', (t) => {
  freshStore(t);
  saveLabel('__proto__', 'a');
  saveLabel('constructor', 'b');
  assert.deepEqual(Object.entries(readLabels()), [['__proto__', 'a'], ['constructor', 'b']]);
});

test('an empty or blank label removes it (AC-17)', (t) => {
  freshStore(t);
  for (const blank of ['', '   ', undefined]) {
    saveLabel('s1', 'Name');
    assert.deepEqual(saveLabel('s1', blank), { ok: true });
    assert.deepEqual(readLabels(), {});
  }
});

test('the limit is 120 code points after trimming; a longer label changes nothing (AC-18)', (t) => {
  freshStore(t);
  const astral = '𝛼'.repeat(120);
  assert.equal(astral.length, 240);
  assert.deepEqual(saveLabel('s1', ` ${astral} `), { ok: true });
  assert.deepEqual(saveLabel('s1', 'x'.repeat(121)), { ok: false, reason: 'too-long' });
  assert.deepEqual(readLabels(), { s1: astral });
});

test('corrupt content reads as no labels and is copied aside before being overwritten', async (t) => {
  for (const corrupt of ['{"s1": ', '[1]', 'null', '{"s1":{"label":"kept"},"s2":"wrong shape"}']) {
    await t.test(corrupt, (sub) => {
      const { dir, file } = freshStore(sub);
      mkdirSync(dir, { recursive: true });
      writeFileSync(file, corrupt);
      const readable = readLabels();
      assert.ok(Object.keys(readable).every((id) => id === 's1'));
      assert.equal(readFileSync(file, 'utf8'), corrupt, 'reading never rewrites');

      assert.deepEqual(saveLabel('s3', 'New'), { ok: true });

      const copies = readdirSync(dir).filter((n) => n !== 'labels.json');
      assert.equal(copies.length, 1);
      assert.equal(readFileSync(join(dir, copies[0]), 'utf8'), corrupt);
      assert.deepEqual(readLabels(), { ...readable, s3: 'New' });
    });
  }
});

test('an existing file that cannot be read means no labels and refuses the write', (t) => {
  const { file } = freshStore(t);
  saveLabel('s1', 'Old');
  const before = readFileSync(file, 'utf8');
  const restore = breakFs(t, 'readFileSync', (path) => String(path).endsWith('labels.json'));
  assert.deepEqual(readLabels(), {});
  assert.deepEqual(saveLabel('s2', 'New'), { ok: false, reason: 'write-failed' });
  restore();
  assert.equal(readFileSync(file, 'utf8'), before);
  assert.deepEqual(readdirSync(storeDir()), ['labels.json']);
});

test('a failure before rename leaves the old file whole and no temporary file', async (t) => {
  for (const name of ['writeFileSync', 'renameSync']) {
    await t.test(name, (sub) => {
      const { dir, file } = freshStore(sub);
      saveLabel('s1', 'Old');
      const before = readFileSync(file, 'utf8');
      breakFs(sub, name);
      assert.deepEqual(saveLabel('s1', 'New'), { ok: false, reason: 'write-failed' });
      assert.equal(readFileSync(file, 'utf8'), before);
      assert.deepEqual(readdirSync(dir), ['labels.json']);
    });
  }
});

test('a store inside CLAUDE_HOME is refused and nothing is created, links included', async (t) => {
  const cases = {
    'the home itself': (home) => home,
    'a nested directory': (home) => join(home, 'new', 'agent-ops'),
    'through a link': (home, root) => {
      symlinkSync(home, join(root, 'link'), 'junction');
      return join(root, 'link', 'agent-ops');
    },
  };
  for (const [name, pick] of Object.entries(cases)) {
    await t.test(name, (sub) => {
      const tmp = createTempHome();
      const root = mkdtempSync(join(tmpdir(), 'store-'));
      keepEnv(sub, 'CLAUDE_HOME');
      keepEnv(sub, 'AGENT_OPS_HOME');
      sub.after(() => { rmSync(root, { recursive: true, force: true }); tmp.cleanup(); });
      process.env.CLAUDE_HOME = tmp.home;
      process.env.AGENT_OPS_HOME = pick(tmp.home, root);

      assert.deepEqual(saveLabel('s1', 'Name'), { ok: false, reason: 'write-failed' });
      assert.deepEqual(readdirSync(tmp.home), ['projects']);
    });
  }
});

test('a sibling whose name only starts like CLAUDE_HOME is allowed', (t) => {
  const { root } = freshStore(t);
  keepEnv(t, 'CLAUDE_HOME');
  process.env.CLAUDE_HOME = join(root, 'claude');
  process.env.AGENT_OPS_HOME = join(root, 'claude-ops');
  assert.deepEqual(saveLabel('s1', 'Name'), { ok: true });
});
