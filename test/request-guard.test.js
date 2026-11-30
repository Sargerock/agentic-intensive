import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { fixtureHome, startServer } from './helpers.js';
import { app, handleError } from '../server.js';

const srv = await startServer();
after(() => srv.close());
const { port } = new URL(srv.base);
const own = `127.0.0.1:${port}`;

// fetch does not let a caller choose Host, node:http does.
const send = (path, { method = 'GET', headers = {} } = {}) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port, path, method, headers: { host: own, ...headers } }, (res) => {
    let body = '';
    res.setEncoding('utf8');
    res.on('data', (chunk) => { body += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
  });
  req.on('error', reject);
  req.end();
});

const assertRefused = (res) => {
  assert.equal(res.status, 403);
  assert.equal(res.body, 'Forbidden');
  assert.equal(res.headers['x-frame-options'], 'DENY');
};

test('its own Host is accepted by address or localhost, in any case', async () => {
  for (const host of [own, `localhost:${port}`, `LocalHost:${port}`]) {
    assert.equal((await send('/api/health', { headers: { host } })).status, 200, host);
  }
});

test('a foreign Host is refused on every path before any data is produced (AC-19)', async () => {
  for (const path of ['/', '/api/health', '/style.css']) {
    for (const host of [`evil.example:${port}`, '127.0.0.1', `127.0.0.1:${Number(port) + 1}`, `localhost.evil.example:${port}`, `${own}.`]) {
      const res = await send(path, { headers: { host } });
      assertRefused(res);
      assert.ok(!res.body.includes(fixtureHome));
    }
  }
});

test('the port may be omitted only when the connection came in on port 80', async () => {
  const { isOwnHost } = await import('../server.js');
  assert.ok(isOwnHost('127.0.0.1', 80));
  assert.ok(isOwnHost('localhost:80', 80));
  assert.ok(!isOwnHost('localhost', 4180));
  assert.ok(!isOwnHost(undefined, 80));
});

test('a write needs an Origin equal to http:// plus its own Host (AC-19)', async () => {
  const foreign = [
    {},
    { origin: 'null' },
    { origin: 'http://evil.example' },
    { origin: `https://${own}` },
    { origin: `http://localhost:${port}` },
    { origin: `http://${own}/` },
  ];
  for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) {
    for (const headers of foreign) assertRefused(await send('/rename', { method, headers }));
  }
});

test('a write with the right Origin passes the guard', async () => {
  const res = await send('/no-such-route', { method: 'POST', headers: { origin: `http://${own}` } });
  assert.equal(res.status, 404);
});

test('HEAD needs no Origin', async () => {
  assert.equal((await send('/', { method: 'HEAD' })).status, 200);
});

test('every response forbids framing', async () => {
  for (const path of ['/', '/api/health', '/style.css', '/theme.js', '/no-such-route']) {
    assert.equal((await send(path)).headers['x-frame-options'], 'DENY', path);
  }
});

test('the error handler answers shortly, without stack, message or path', async (t) => {
  assert.equal(app.router.stack.at(-1).handle, handleError, 'it must be registered after every route');
  const { default: express } = await import('express');
  const probe = express();
  probe.get('/boom', () => { throw new Error(`secret ${fixtureHome}`); });
  probe.use(handleError);
  const server = await new Promise((resolve) => { const s = probe.listen(0, '127.0.0.1', () => resolve(s)); });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const logged = t.mock.method(console, 'error', () => {});

  const res = await fetch(`http://127.0.0.1:${server.address().port}/boom`);

  assert.equal(res.status, 500);
  assert.equal(await res.text(), 'Something went wrong.');
  assert.equal(logged.mock.callCount(), 0);
});

test('a client error keeps its status and still says nothing about the cause', () => {
  let sent;
  const res = { headersSent: false, status(code) { sent = [code]; return this; }, type() { return this; }, send(body) { sent.push(body); } };
  handleError(Object.assign(new Error('secret'), { status: 413 }), {}, res, () => {});
  assert.deepEqual(sent, [413, 'Something went wrong.']);
});
