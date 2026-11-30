import express from 'express';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claude, claudeHome, projectsDir } from './lib/claude/index.js';
import { loadSummaries } from './lib/claude/journal.js';
import { scanSessions } from './lib/claude/scan.js';
import { buildDashboard } from './lib/dashboard.js';
import { listSources } from './lib/sources.js';
import { readLabels } from './lib/store.js';
import { layout } from './views/layout.js';
import { renderDashboard, renderState, DASHBOARD_HEAD } from './views/session-index.js';

const here = dirname(fileURLToPath(import.meta.url));
export const app = express();

// Tests and the demo replace the clock; every "today" comes from here.
app.locals.now = () => new Date();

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

// The shell around every dashboard page.
const page = (res, body, options = {}) => res.type('html').send(layout({
  title: 'agent-ops', body, source: claude.label, home: claudeHome(), ...options,
}));

app.get('/', (req, res) => {
  const directory = projectsDir();
  const scan = scanSessions(directory);
  // Called for every scan, so entries of files that disappeared leave the memo.
  const summaries = loadSummaries(scan.sessions);
  if (scan.state !== 'ok') {
    page(res, renderState(scan.state, { home: directory, unreadableProjects: scan.unreadableProjects }));
    return;
  }
  const model = buildDashboard({ scan, summaries, labels: readLabels(), query: req.query, now: app.locals.now() });
  page(res, renderDashboard(model), { head: DASHBOARD_HEAD });
});

app.use(handleError);

const PORT = Number(process.env.PORT || 4180);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`agent-ops on http://127.0.0.1:${PORT}  (CLAUDE_HOME=${claudeHome()})`);
  });
}
