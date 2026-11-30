import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fixtureHome, repoRoot, startServer } from './helpers.js';
import { createTempHome } from './temp-home.js';
import { countOccurrences } from './oracle.js';
import { readLabels, saveLabel, storeDir } from '../lib/store.js';

const srv = await startServer();
after(() => srv.close());
beforeEach(() => {
  process.env.CLAUDE_HOME = fixtureHome;
  rmSync(storeDir(), { recursive: true, force: true });
});

const own = new URL(srv.base).host;
const post = (path, fields, headers = {}) => fetch(srv.base + path, {
  method: 'POST',
  redirect: 'manual',
  headers: { origin: srv.base, 'content-type': 'application/x-www-form-urlencoded', ...headers },
  body: typeof fields === 'string' ? fields : new URLSearchParams(fields).toString(),
});

const tempHome = (t) => {
  const tmp = createTempHome();
  t.after(() => tmp.cleanup());
  process.env.CLAUDE_HOME = tmp.home;
  tmp.addSession('-a', 's1', { records: [{ type: 'ai-title', aiTitle: 'Agent title' }] });
  tmp.addSession('-a', 's2', { records: [{ type: 'user' }] });
  return tmp;
};
const path = (id, query = '') => `/sessions/${encodeURIComponent(id)}/rename${query}`;
const field = (html) => /<input type="text" id="label" name="label" value="([^"]*)"/.exec(html)?.[1];
const TOO_LONG = /The name must be at most 120 characters\./;

test('the form shows the current own name, the session and a link back with the known parameters', async (t) => {
  tempHome(t);
  const query = '?days=7&project=-a&limit=5&q=agent&back=https%3A%2F%2Fevil.example';
  const res = await srv.get(path('s1', query));
  const html = await res.text();

  assert.equal(res.status, 200);
  assert.equal(field(html), '');
  assert.match(html, /<form class="rename" method="post" action="\/sessions\/s1\/rename\?days=7&amp;project=-a&amp;limit=5&amp;q=agent">/);
  assert.match(html, /<a href="\/\?days=7&amp;project=-a&amp;limit=5&amp;q=agent">Back to the dashboard<\/a>/);
  assert.match(html, /Agent title/);
  assert.doesNotMatch(html, /evil\.example/);
  assert.match(html, /Content-Security-Policy/);

  saveLabel('s1', 'Mine');
  assert.equal(field(await srv.text(path('s1'))), 'Mine');
});

test('saving a name redirects back; the list shows it and search finds it, not the old title (AC-16)', async (t) => {
  tempHome(t);
  const res = await post(path('s1', '?days=7&q=x'), { label: '  Фікс ключів ідемпотентності  ' });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/?days=7&q=x');

  const found = await srv.text(`/?q=${encodeURIComponent('ІДЕМПОТЕНТНОСТІ')}`);
  assert.match(found, />Фікс ключів ідемпотентності</);
  assert.equal(countOccurrences(found, 'class="rename-link"'), 1);
  assert.match(await srv.text('/?q=Agent+title'), /Nothing found\./);
});

test('the saved name is read from the store by a new process (AC-16)', async (t) => {
  tempHome(t);
  await post(path('s1'), { label: 'Survives a restart' });
  const store = pathToFileURL(join(repoRoot, 'lib', 'store.js')).href;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `import { readLabels } from ${JSON.stringify(store)}; process.stdout.write(JSON.stringify(readLabels()));`], { encoding: 'utf8', env: process.env });
  assert.equal(child.status, 0, child.stderr);
  assert.deepEqual(JSON.parse(child.stdout), { s1: 'Survives a restart' });
});

test('an empty or blank name removes the own name (AC-17)', async (t) => {
  tempHome(t);
  for (const blank of ['', '    ']) {
    saveLabel('s1', 'Mine');
    assert.equal((await post(path('s1'), { label: blank })).status, 303);
    assert.deepEqual(readLabels(), {});
    assert.match(await srv.text('/'), />Agent title</);
  }
});

test('121 characters are refused with an explanation and the old name stays (AC-18)', async (t) => {
  tempHome(t);
  saveLabel('s1', 'Old');
  const typed = `${'я'.repeat(120)}!`;
  const res = await post(path('s1', '?days=7'), { label: typed });
  const html = await res.text();

  assert.equal(res.status, 400);
  assert.match(html, TOO_LONG);
  assert.equal(field(html), typed, 'what was typed stays in the field');
  assert.match(html, /href="\/\?days=7"/);
  assert.deepEqual(readLabels(), { s1: 'Old' });
});

test('120 astral characters fit through the request body limit', async (t) => {
  tempHome(t);
  const label = '𝛼'.repeat(120);
  assert.equal((await post(path('s1'), { label })).status, 303);
  assert.deepEqual(readLabels(), { s1: label });
});

test('an oversized body gets the same explanation about length (AC-18)', async (t) => {
  tempHome(t);
  saveLabel('s1', 'Old');
  const res = await post(path('s1'), { label: 'x'.repeat(200000) });
  assert.equal(res.status, 400);
  assert.match(await res.text(), TOO_LONG);
  assert.deepEqual(readLabels(), { s1: 'Old' });
});

test('a foreign or missing Origin changes nothing and reveals nothing (AC-19)', async (t) => {
  tempHome(t);
  saveLabel('s1', 'Old');
  for (const origin of ['http://evil.example', 'null', '']) {
    const res = await post(path('s1'), { label: 'Hijacked' }, { origin });
    assert.equal(res.status, 403);
    assert.equal(await res.text(), 'Forbidden');
  }
  const missing = await new Promise((resolve, reject) => {
    const req = request(srv.base + path('s1'), { method: 'POST', headers: { host: own, 'content-type': 'application/x-www-form-urlencoded' } }, resolve);
    req.on('error', reject);
    req.end('label=Hijacked');
  });
  missing.resume();
  assert.equal(missing.statusCode, 403);
  assert.deepEqual(readLabels(), { s1: 'Old' });
});

test('a session that vanished after the form was opened gets no label (AC-20)', async (t) => {
  const tmp = tempHome(t);
  assert.equal((await srv.get(path('s1'))).status, 200);
  rmSync(join(tmp.projectsDir, '-a', 's1.jsonl'));

  for (const res of [await srv.get(path('s1')), await post(path('s1', '?days=7'), { label: 'Ghost' })]) {
    assert.equal(res.status, 404);
    const html = await res.text();
    assert.match(html, /Session not found\./);
    assert.match(html, /Back to the dashboard/);
  }
  assert.deepEqual(readLabels(), {});
});

test('ids with path elements are just unknown ids', async (t) => {
  tempHome(t);
  for (const id of ['../s1', '..\\..\\s1', '-a/s1', 's1.jsonl', '__proto__', 'constructor']) {
    assert.equal((await post(path(id), { label: 'x' })).status, 404, id);
  }
  assert.deepEqual(readLabels(), {});
});

test('labels of vanished sessions are not shown and do not break the page (AC-20)', async (t) => {
  tempHome(t);
  saveLabel('gone', 'Label of a vanished session');
  const res = await srv.get('/');
  assert.equal(res.status, 200);
  assert.doesNotMatch(await res.text(), /Label of a vanished session/);
});

test('a failed write says the name was not saved', async (t) => {
  tempHome(t);
  const before = process.env.AGENT_OPS_HOME;
  t.after(() => { process.env.AGENT_OPS_HOME = before; });
  const blocker = join(before, '..', `blocker-${process.pid}`);
  writeFileSync(blocker, 'a file where the store directory should be');
  t.after(() => rmSync(blocker, { force: true }));
  process.env.AGENT_OPS_HOME = blocker;

  const res = await post(path('s1'), { label: 'Name' });
  const html = await res.text();

  assert.equal(res.status, 500);
  assert.match(html, /The name was not saved\./);
  assert.equal(field(html), 'Name');
  assert.ok(!html.includes(blocker));
  assert.equal(readFileSync(blocker, 'utf8'), 'a file where the store directory should be');
});

test('a repeated or missing label field removes nothing by accident', async (t) => {
  tempHome(t);
  saveLabel('s1', 'Old');
  for (const body of ['label=a&label=b', 'other=1', '']) {
    assert.equal((await post(path('s1'), body)).status, 400, body);
  }
  assert.deepEqual(readLabels(), { s1: 'Old' });
});

test('markup in a typed name is escaped on both pages', async (t) => {
  tempHome(t);
  const evil = '"><img src=x onerror=alert(1)>';
  await post(path('s1'), { label: evil });
  for (const url of ['/', path('s1')]) assert.ok(!(await srv.text(url)).includes('<img'), url);
});

test('a derived project name keeps its asterisk on the rename page too (AC-06)', async (t) => {
  tempHome(t);
  assert.match(await srv.text(path('s1')), /<dt>Project<\/dt><dd>\/a<span class="derived" title="Derived from the folder name">\*<\/span><\/dd>/);
});
