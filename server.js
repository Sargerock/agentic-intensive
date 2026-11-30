import express from 'express';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claudeHome } from './lib/claude/index.js';
import { listSources } from './lib/sources.js';
import { layout, empty, esc } from './views/layout.js';

const here = dirname(fileURLToPath(import.meta.url));
export const app = express();

// Only the dashboard's own pages may talk to it (ADR-0002). The port is the one the connection
// came in on; Host may leave it out only for port 80.
export function isOwnHost(host, port) {
  const value = String(host ?? '').toLowerCase();
  return ['127.0.0.1', 'localhost'].some((name) => value === `${name}:${port}` || (port === 80 && value === name));
}

function guardRequest(req, res, next) {
  res.set('X-Frame-Options', 'DENY');
  const { host, origin } = req.headers;
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  if (!isOwnHost(host, req.socket.localPort) || (!isRead && origin !== `http://${host}`)) {
    res.status(403).type('text').send('Forbidden');
    return;
  }
  next();
}

// Errors can quote paths or file content, so nothing about them is sent or logged.
export function handleError(error, req, res, next) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  const status = error?.status >= 400 && error.status < 500 ? error.status : 500;
  res.status(status).type('text').send('Something went wrong.');
}

// The guard comes first: before static files and every route.
app.use(guardRequest);
app.use(express.static(join(here, 'public')));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, sources: listSources(), claudeHome: claudeHome() });
});

app.get('/', (req, res) => {
  res.type('html').send(layout({
    title: 'agent-ops',
    body: `<h1>agent-ops</h1>
<p class="sub">Reading ${esc(claudeHome())}</p>
${empty('No slice is wired up yet.')}`,
  }));
});

app.use(handleError);

const PORT = Number(process.env.PORT || 4180);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`agent-ops on http://127.0.0.1:${PORT}  (CLAUDE_HOME=${claudeHome()})`);
  });
}
