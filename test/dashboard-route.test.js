import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixtureHome, startServer } from './helpers.js';
import { createTempHome } from './temp-home.js';
import { sessionFiles, countOccurrences } from './oracle.js';
import { app } from '../server.js';
import { journalReadCount } from '../lib/claude/journal.js';
import { saveLabel, storeDir } from '../lib/store.js';

process.env.TZ = 'Europe/Kyiv';
const defaultNow = app.locals.now;
app.locals.now = () => new Date(2026, 7, 23, 23, 0);

const srv = await startServer();
after(() => srv.close());
beforeEach(() => {
  process.env.CLAUDE_HOME = fixtureHome;
  rmSync(storeDir(), { recursive: true, force: true });
});

const tempHome = (t) => {
  const tmp = createTempHome();
  t.after(() => tmp.cleanup());
  process.env.CLAUDE_HOME = tmp.home;
  return tmp;
};
const record = (cwd, id = 'm1') => ({ type: 'assistant', cwd, timestamp: '2026-08-23T10:00:00.000Z', message: { id, model: 'm', usage: { input_tokens: 1, output_tokens: 2 } } });
const rowCount = (html) => countOccurrences(html, 'class="rename-link"');
const stat = (html, label) => new RegExp(`<span class="stat-value">([^<]*)</span><span class="stat-label">(?:<svg(?:(?!</svg>).)*</svg>)?${label}<`).exec(html)?.[1];

test('the real clock is the default time source', () => {
  assert.ok(Math.abs(defaultNow().getTime() - Date.now()) < 5000);
});

test('the fixtures give a dashboard: one row per top-level session file (AC-14)', async () => {
  const res = await srv.get('/');
  const html = await res.text();
  const files = sessionFiles(join(fixtureHome, 'projects'), { exactDepth: 2 });

  assert.equal(res.status, 200);
  assert.equal(rowCount(html), files.length);
  assert.equal(stat(html, 'Sessions'), String(files.length));
  assert.doesNotMatch(html, /agent-deadbeef/);
  assert.match(html, /<span class="source">Claude Code<\/span>/);
  assert.ok(html.includes(`<code>${fixtureHome}</code>`));
  assert.match(html, /<script src="\/chart-tip\.js" defer><\/script>/);
  assert.equal((await srv.get('/chart-tip.js')).status, 200);
});

test('address parameters reach the dashboard', async () => {
  const html = await srv.text('/?days=7&project=-Users-demo-notes&limit=abc&q=weekly');
  assert.match(html, /aria-current="true">7 days/);
  assert.match(html, /Show all projects/);
  assert.match(html, /default of 50/);
  assert.equal(rowCount(html), 1);
});

test('a second opening without changes reads no journal', async () => {
  await srv.text('/');
  const before = journalReadCount();
  await srv.text('/');
  await srv.text('/?days=7&q=a');
  assert.equal(journalReadCount() - before, 0);
});

test('own labels from the store are shown; a corrupt store just means no labels', async () => {
  const id = 'ffffffff-6666-4666-8666-666666666666';
  saveLabel(id, 'My notes run');
  assert.match(await srv.text('/'), /My notes run/);

  mkdirSync(storeDir(), { recursive: true });
  writeFileSync(join(storeDir(), 'labels.json'), '{broken');
  const res = await srv.get('/');
  assert.equal(res.status, 200);
  assert.doesNotMatch(await res.text(), /My notes run/);
});

test('subagent turns are not counted and an outside link is neither shown nor counted (AC-14, AC-22)', async (t) => {
  const outside = createTempHome();
  t.after(() => outside.cleanup());
  outside.addSession('-secret', 'outside-session', { records: [record('/secret/place', 'o1')] });
  const tmp = tempHome(t);
  tmp.addSession('-a', 'inside-session', { records: [record('/x/alpha')] });
  tmp.addFile('-a', 'inside-session/subagents/agent-1.jsonl', { records: [record('/x/alpha', 'sub')] });
  tmp.linkDir(join(outside.projectsDir, '-secret'), '-escape');
  tmp.linkDir(join(tmp.projectsDir, '-a'), '-alias');

  const html = await srv.text('/');

  assert.equal(rowCount(html), 1);
  assert.equal(stat(html, 'Turns'), '1');
  assert.equal(stat(html, 'Tokens'), '3');
  assert.doesNotMatch(html, /outside-session|secret|-escape|-alias/);
});

test('missing and empty homes show the empty state naming the projects directory (AC-24)', async (t) => {
  const tmp = tempHome(t);
  for (const prepare of [() => tmp.addProject('-bare'), () => rmSync(tmp.projectsDir, { recursive: true })]) {
    prepare();
    const res = await srv.get('/');
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.ok(html.includes(`There are no sessions yet in ${tmp.projectsDir}.`));
    assert.doesNotMatch(html, /class="stats"|<table|class="chart"/);
  }
});

test('when nothing but an unreadable project is there, the empty state says how many could not be read (AC-24, AC-25)', async (t) => {
  const tmp = tempHome(t);
  tmp.addSession('-locked', 's1', { records: [record('/x/a')] });
  const { default: fs } = await import('node:fs');
  const { syncBuiltinESMExports } = await import('node:module');
  const original = fs.readdirSync;
  const m = t.mock.method(fs, 'readdirSync', (path, ...rest) => {
    if (String(path).endsWith('-locked')) throw new Error('EACCES');
    return original(path, ...rest);
  });
  syncBuiltinESMExports();
  t.after(() => { m.mock.restore(); syncBuiltinESMExports(); });

  const res = await srv.get('/');
  const html = await res.text();

  assert.equal(res.status, 200);
  assert.ok(html.includes(`There are no sessions yet in ${tmp.projectsDir}.`));
  assert.match(html, /class="note">Projects that could not be read: 1\./);
  assert.doesNotMatch(html, /class="stats"|<table|class="chart"|in this project|EACCES/);
});

test('an unreadable projects directory is an error page and health still answers (AC-26, AC-27)', async (t) => {
  const tmp = tempHome(t);
  rmSync(tmp.projectsDir, { recursive: true });
  writeFileSync(tmp.projectsDir, 'a file where the directory should be');

  const res = await srv.get('/');
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.ok(html.includes(`Could not read ${tmp.projectsDir}.`));
  assert.doesNotMatch(html, /no sessions yet|ENOTDIR|class="stats"/);
  assert.deepEqual(await srv.json('/api/health'), { ok: true, sources: [{ id: 'claude', label: 'Claude Code' }], claudeHome: tmp.home });
});

test('health does not scan or read sessions (AC-27)', async (t) => {
  const tmp = tempHome(t);
  tmp.addSession('-a', 's1', { records: [record('/x/a')] });
  const { default: fs } = await import('node:fs');
  const { syncBuiltinESMExports } = await import('node:module');
  const touched = [];
  // The scan reads under the real path, which differs when the temp directory is behind a link (macOS).
  const roots = [tmp.projectsDir, fs.realpathSync(tmp.projectsDir)];
  const spies = ['statSync', 'lstatSync', 'readdirSync', 'realpathSync', 'readFileSync'].map((name) => {
    const original = fs[name];
    return t.mock.method(fs, name, Object.assign((path, ...rest) => {
      if (roots.some((root) => String(path).startsWith(root))) touched.push(`${name} ${path}`);
      return original(path, ...rest);
    }, original));
  });
  syncBuiltinESMExports();
  t.after(() => { for (const spy of spies) spy.mock.restore(); syncBuiltinESMExports(); });
  const before = journalReadCount();

  await srv.json('/api/health');

  assert.deepEqual(touched, []);
  assert.equal(journalReadCount() - before, 0);
  // The same spies do see a scan, so an empty list above means there was none.
  await srv.text('/');
  assert.ok(touched.some((call) => call.startsWith('readdirSync ')));
});

test('filtering by a project narrows the whole page, and one link brings everything back (AC-07)', async (t) => {
  const tmp = tempHome(t);
  const turn = (cwd, day, model, input, output) => ({
    type: 'assistant', cwd, timestamp: `${day}T10:00:00.000Z`, message: { id: `${model}-${day}`, model, usage: { input_tokens: input, output_tokens: output } },
  });
  tmp.addSession('-one', 'session-one', { records: [turn('/x/alpha', '2026-08-23', 'model-alpha', 1, 2)] });
  tmp.addSession('-two', 'session-two', { records: [turn('/y/beta', '2026-08-22', 'model-beta', 10, 20)] });
  tmp.addSession('-two', 'session-three', { records: [turn('/y/beta', '2026-08-21', 'model-beta', 100, 200)] });
  const main = (html) => html.slice(html.indexOf('<main>'), html.indexOf('</main>'));
  const numbers = (html) => ['Sessions', 'Active days', 'Turns', 'Tokens'].map((label) => stat(html, label));
  const follow = (html, pattern) => srv.text(pattern.exec(html)[1].replaceAll('&amp;', '&'));

  const all = await srv.text('/?days=7');
  assert.deepEqual(numbers(all), ['3', '3', '3', '333']);

  const filtered = await follow(all, /<a class="project" href="([^"]*)"><span class="mark [\w-]+"><\/span><span class="project-name">alpha</);

  assert.deepEqual(numbers(filtered), ['1', '1', '1', '3']);
  assert.equal(rowCount(filtered), 1);
  // Numbers, models, both charts, legend, projects table and list: nothing of the other project.
  assert.doesNotMatch(main(filtered), /beta|-two|session-two|session-three/);
  assert.match(main(filtered), /model-alpha/);
  assert.equal(countOccurrences(main(filtered), '1 session. A session counts'), 2, 'one active column: its tooltip and title');
  assert.equal(countOccurrences(main(filtered), '3 tokens without cache.'), 2);
  assert.doesNotMatch(main(filtered), /30 tokens without cache|300 tokens without cache/);

  const restored = await follow(filtered, /<a href="([^"]*)">Show all projects<\/a>/);

  assert.deepEqual(numbers(restored), numbers(all));
  assert.equal(rowCount(restored), 3);
  assert.match(main(restored), /model-beta/);
  assert.match(main(restored), /class="project-name">beta</);
});

test('dashboard stays usable with an unreadable project next to a readable one (AC-25)', async (t) => {
  const tmp = tempHome(t);
  tmp.addSession('-a', 'good', { records: [record('/x/a')] });
  tmp.addSession('-locked', 'hidden-away', { records: [record('/x/locked', 'm2')] });
  const { default: fs } = await import('node:fs');
  const { syncBuiltinESMExports } = await import('node:module');
  const original = fs.readdirSync;
  const m = t.mock.method(fs, 'readdirSync', (path, ...rest) => {
    if (String(path).endsWith('-locked')) throw new Error('EACCES');
    return original(path, ...rest);
  });
  syncBuiltinESMExports();
  t.after(() => { m.mock.restore(); syncBuiltinESMExports(); });

  const res = await srv.get('/');
  const html = await res.text();

  assert.equal(res.status, 200);
  assert.equal(rowCount(html), 1);
  assert.equal(stat(html, 'Sessions'), '1');
  assert.equal(stat(html, 'Tokens'), '3');
  assert.match(html, /class="note">Projects that could not be read: 1\./);
  assert.doesNotMatch(html, /EACCES|hidden-away/);
});

test('a session that cannot be read stays in the list and is noted (AC-25)', async (t) => {
  const tmp = tempHome(t);
  tmp.addSession('-a', 'good', { records: [record('/x/a')] });
  const locked = tmp.addSession('-a', 'locked', { records: [record('/x/a', 'm2')] });
  const { default: fs } = await import('node:fs');
  const { syncBuiltinESMExports } = await import('node:module');
  const original = fs.readFileSync;
  const m = t.mock.method(fs, 'readFileSync', (path, ...rest) => {
    if (String(path).endsWith('locked.jsonl')) throw new Error(`EACCES ${locked}`);
    return original(path, ...rest);
  });
  syncBuiltinESMExports();
  t.after(() => { m.mock.restore(); syncBuiltinESMExports(); });

  const html = await srv.text('/');

  assert.equal(rowCount(html), 2);
  assert.equal(stat(html, 'Sessions'), '1');
  assert.match(html, /Session files that could not be read: 1\./);
  assert.doesNotMatch(html, /EACCES/);
});

test('a session file whose metadata cannot be read stays listed and is noted, never hidden (AC-24, AC-25)', async (t) => {
  const tmp = tempHome(t);
  tmp.addSession('-a', 'locked', { records: [record('/x/a', 'm2')] });
  const { default: fs } = await import('node:fs');
  const { syncBuiltinESMExports } = await import('node:module');
  const original = fs.lstatSync;
  const m = t.mock.method(fs, 'lstatSync', (path, ...rest) => {
    if (String(path).endsWith('locked.jsonl')) throw Object.assign(new Error('EACCES'), { code: 'EACCES' });
    return original(path, ...rest);
  });
  syncBuiltinESMExports();
  t.after(() => { m.mock.restore(); syncBuiltinESMExports(); });
  const before = journalReadCount();

  const alone = await srv.text('/');

  assert.doesNotMatch(alone, /no sessions yet/);
  assert.equal(rowCount(alone), 1);
  assert.match(alone, /Session files that could not be read: 1\./);
  assert.match(alone, /data-label="Size">unknown</);
  assert.match(alone, /data-label="Changed">unknown</);
  assert.doesNotMatch(alone, /EACCES|null B|1970-01-01|NaN/);
  // Without metadata it could be a link that leads outside, so it is never read (AC-22).
  assert.equal(journalReadCount() - before, 0);

  tmp.addSession('-a', 'zz-good', { records: [record('/x/a')] });
  const mixed = await srv.text('/');

  assert.equal(rowCount(mixed), 2);
  assert.equal(stat(mixed, 'Sessions'), '1');
  assert.match(mixed, /Session files that could not be read: 1\./);
  assert.ok(mixed.indexOf('/sessions/zz-good/rename') < mixed.indexOf('/sessions/locked/rename'), 'an unknown time sorts last');
});

test('the page keeps the same CSP and loads nothing from elsewhere (AC-27)', async () => {
  const html = await srv.text('/');
  assert.ok(html.includes(`content="default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:"`));
  assert.doesNotMatch(html, /(?:src|href)="(?:https?:)?\/\//);
  assert.doesNotMatch(html, /\sstyle="|\son[a-z]+="|<script>/);
});
