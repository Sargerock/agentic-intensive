// End to end, in a separate process: no conversation text leaves a journal, nothing is written to
// the agent's home, and the shell and health check are unchanged.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { lstatSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { repoRoot } from './helpers.js';
import { createTempHome } from './temp-home.js';
import { countOccurrences } from './oracle.js';

const MARK = 'LEAKMARK-7f3a';
const PREFIX = MARK.slice(0, 8);
const CSP = "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:";
const SESSION = '11111111-aaaa-4aaa-8aaa-111111111111';
const UNTITLED = '22222222-bbbb-4bbb-8bbb-222222222222';

// The marker sits in every text field outside what the pages may show (cwd, aiTitle, model).
function markedRecords(now) {
  const common = { timestamp: now, uuid: MARK, parentUuid: MARK, sessionId: MARK, gitBranch: MARK, version: MARK, slug: MARK, userType: MARK };
  return [
    { ...common, type: 'user', message: { role: 'user', content: MARK } },
    { ...common, type: 'user', toolUseResult: { stdout: MARK, stderr: MARK }, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: MARK, content: MARK }] } },
    { ...common, type: 'assistant', requestId: MARK, message: {
      id: `msg-${MARK}`, role: MARK, model: 'claude-test', stop_reason: MARK,
      content: [{ type: 'thinking', thinking: MARK, signature: MARK }, { type: 'text', text: MARK }, { type: 'tool_use', id: MARK, name: MARK, input: { command: MARK, file_path: MARK } }],
      usage: { input_tokens: 1, output_tokens: 2, service_tier: MARK },
    } },
    { ...common, type: 'system', subtype: MARK, content: MARK, compactMetadata: { trigger: MARK } },
    { type: 'summary', summary: MARK, leafUuid: MARK, title: MARK },
    { type: 'last-prompt', content: MARK, lastPrompt: MARK, timestamp: MARK },
    { ...common, type: MARK },
  ];
}

const home = createTempHome();
const store = mkdtempSync(join(tmpdir(), 'boundaries-store-'));
const records = markedRecords(new Date().toISOString());
const lines = records.map((r) => JSON.stringify(r)).join('\n');
// Broken lines that quote the marker: a parser error would repeat it.
const broken = `{"type":"user","message":{"content":"${MARK}\n${MARK} not json at all\n`;
home.addSession('-work-alpha', SESSION, { content: `${broken}${lines}\n${JSON.stringify({ type: 'ai-title', aiTitle: 'Safe title', cwd: '/work/alpha' })}\n` });
// A parser error quotes a short line whole but cuts a longer one off, so this short one is here
// and the process output is checked for the marker's prefix.
home.addSession('-work-beta', UNTITLED, { content: `${lines}\n${broken}${MARK}\n` });
home.addFile('-work-alpha', `${SESSION}/subagents/agent-1.jsonl`, { content: lines });
home.addFile('-work-alpha', `${SESSION}/tool-results/out.txt`, { content: MARK });

// Every entry of the agent's home with its size and modification time.
function snapshot(dir) {
  return readdirSync(dir, { recursive: true }).sort().map((name) => {
    const st = lstatSync(join(dir, name));
    return `${name} ${st.size} ${st.mtimeMs}`;
  });
}

const server = pathToFileURL(join(repoRoot, 'server.js')).href;
const script = `const { app } = await import(${JSON.stringify(server)});
const s = app.listen(0, '127.0.0.1', () => process.stdout.write('port=' + s.address().port + '\\n'));`;

let child;
let base;
let output = '';
let initial;

before(async () => {
  initial = snapshot(home.home);
  child = spawn(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, CLAUDE_HOME: home.home, AGENT_OPS_HOME: store } });
  base = await new Promise((resolve, reject) => {
    const collect = (chunk) => {
      output += chunk;
      const found = /port=(\d+)/.exec(output);
      if (found) resolve(`http://127.0.0.1:${found[1]}`);
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('exit', () => reject(new Error(`the server exited: ${output}`)));
  });
});

after(() => {
  child.kill();
  home.cleanup();
  rmSync(store, { recursive: true, force: true });
});

const seen = [];
async function visit(path, { status = 200, ...options } = {}) {
  const res = await fetch(base + path, { redirect: 'manual', ...options });
  const body = await res.text();
  seen.push({ path, body, headers: JSON.stringify([...res.headers]) });
  assert.equal(res.status, status, `${options.method ?? 'GET'} ${path}`);
  return body;
}
const save = (path, label, status, origin = base) => visit(path, {
  status, method: 'POST', headers: { origin, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ label }).toString(),
});

test('using the dashboard shows no conversation text and writes nothing to the agent home (AC-23)', async () => {
  const first = await visit('/');
  assert.equal(countOccurrences(first, 'class="rename-link"'), 2);
  assert.match(first, />Safe title</);
  for (const path of ['/?days=7', '/?days=90', '/?project=-work-alpha', '/?project=-work-beta&days=7', '/?q=safe', '/?limit=1', '/?days=bad&limit=bad&project=bad']) {
    await visit(path);
  }
  // The search term is echoed back, so search for a part of the marker and look for the whole.
  assert.match(await visit(`/?q=${PREFIX}`), /Nothing found\./);

  const rename = `/sessions/${SESSION}/rename`;
  await visit(rename);
  await visit(`/sessions/${UNTITLED}/rename`);
  await save(rename, 'My own name', 303);
  assert.match(await visit('/?q=my+own'), />My own name</);
  await save(rename, 'x'.repeat(121), 400);
  await save(rename, 'x'.repeat(50000), 400);
  await save(rename, 'foreign', 403, 'http://evil.example');
  await save('/sessions/unknown/rename', 'x', 404);
  await visit('/sessions/unknown/rename', { status: 404 });
  await visit('/no-such-page', { status: 404 });
  await save(rename, '', 303);
  // A broken request must not make the server quote anything.
  await visit(rename, { status: 415, method: 'POST', headers: { origin: base, 'content-type': 'application/x-www-form-urlencoded; charset=nope' }, body: 'label=x' });

  for (const { path, body, headers } of seen) {
    assert.ok(!`${body}${headers}`.toLowerCase().includes(MARK.toLowerCase()), `conversation text on ${path}`);
  }
  assert.ok(!output.toLowerCase().includes(PREFIX.toLowerCase()), 'conversation text in the process output');
  assert.deepEqual(snapshot(home.home), initial);
});

test('every page keeps the same CSP and loads nothing from other addresses (AC-27)', async () => {
  for (const path of ['/', `/sessions/${SESSION}/rename`, '/sessions/unknown/rename']) {
    const html = await (await fetch(base + path)).text();
    assert.deepEqual([...html.matchAll(/http-equiv="Content-Security-Policy" content="([^"]*)"/g)].map((m) => m[1]), [CSP], path);
    assert.doesNotMatch(html, /(?:src|href|action)="(?:[a-z]+:)?\/\//i, path);
    assert.doesNotMatch(html, /\sstyle="|\son[a-z]+="|<script>/, path);
    // Theme first, so the first frame already has the right colors (AC-21).
    assert.ok(html.indexOf('<script src="/theme.js"></script>') < html.indexOf('<link rel="stylesheet"'), path);
  }
});

test('the health check answers as before, even to a plain request (AC-27)', async () => {
  const { port } = new URL(base);
  const body = await new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: '/api/health' }, (res) => {
      let text = '';
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve(JSON.parse(text)));
    });
    req.on('error', reject);
    req.end();
  });
  assert.deepEqual(body, { ok: true, sources: [{ id: 'claude', label: 'Claude Code' }], claudeHome: home.home });
});

test('an unreadable home gives an error page with nothing from inside it', async () => {
  rmSync(home.projectsDir, { recursive: true });
  writeFileSync(home.projectsDir, MARK);
  const html = await visit('/');
  assert.match(html, /Could not read /);
  assert.ok(!html.includes(MARK) && !output.includes(PREFIX));
});
