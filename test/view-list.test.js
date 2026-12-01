import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers.js';
import { countOccurrences } from './oracle.js';
import { buildDashboard } from '../lib/dashboard.js';
import { renderDashboard } from '../views/session-index.js';
import { counts, dashboardInput } from './dashboard-data.js';

process.env.TZ = 'Europe/Kyiv';

const render = (specs, options) => renderDashboard(buildDashboard(dashboardInput(specs, options)));
const listPanel = (html) => {
  const start = html.indexOf('id="sessions"');
  assert.ok(start >= 0, 'the session list is on the page');
  return html.slice(start, html.indexOf('</section>', start));
};
const bodyRows = (panel) => [...(panel.split('<tbody>')[1] ?? '').matchAll(/<tr>(.*?)<\/tr>/gs)].map((m) => m[1]);
const cells = (row) => Object.fromEntries([...row.matchAll(/<td[^>]*data-label="([^"]+)"[^>]*>(.*?)<\/td>/gs)]
  .map((m) => [m[1], m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()]));
const many = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${String(i).padStart(4, '0')}`, mtime: i }));
const at = (y, m, d, h, min) => new Date(y, m - 1, d, h, min).getTime();

test('each row has the title, project, size and local date with hours and minutes (AC-10)', () => {
  const panel = listPanel(render([
    { id: 'a', project: '-a', cwd: '/x/alpha', mtime: at(2026, 8, 3, 9, 5), size: 512, aiTitle: 'First' },
    { id: 'b', project: '-a', mtime: at(2026, 8, 2, 23, 59), size: 20480, aiTitle: 'Second' },
    { id: 'c', project: '-a', mtime: at(2026, 8, 1, 0, 0), size: 5 * 1024 * 1024 + 300000 },
  ]));
  const rows = bodyRows(panel).map(cells);
  assert.deepEqual(rows.map((r) => [r.Session.replace(/ Rename$/, ''), r.Size, r.Changed]), [
    ['First', '512 B', '2026-08-03 09:05'],
    ['Second', '20.0 KB', '2026-08-02 23:59'],
    ['Untitled · c', '5.3 MB', '2026-08-01 00:00'],
  ]);
  assert.match(rows[0].Project, /^alpha/);
  assert.match(bodyRows(panel)[0], /class="project" href="\/\?project=-a"/);
  assert.equal(countOccurrences(panel, '<td'), countOccurrences(panel, 'data-label='));
});

test('own, agent and missing titles look different; a missing one shows a short id (AC-15)', () => {
  const rows = bodyRows(listPanel(render(
    [{ id: 'own', mtime: 3 }, { id: 'agent', mtime: 2, aiTitle: 'From the agent' }, { id: '0123456789abcdef', mtime: 1 }],
    { labels: { own: 'My own name' } },
  )));
  assert.match(rows[0], /<span class="title named" title="Named by you">My own name<\/span>/);
  assert.match(rows[1], /<span class="title">From the agent<\/span>/);
  assert.match(rows[2], /<span class="untitled">Untitled<\/span> · <code title="0123456789abcdef">01234567<\/code>/);
});

test('a derived project keeps its asterisk in a row (AC-06)', () => {
  const [row] = bodyRows(listPanel(render([{ id: 'a', project: '-Users-demo' }])));
  assert.match(row, /\/Users\/demo<span class="derived" title="Derived from the folder name">\*<\/span>/);
  assert.match(render([{ id: 'a', project: '-Users-demo' }]), /\* path derived from the folder name/);
});

test('the rename link carries the encoded id and the known parameters', () => {
  const [row] = bodyRows(listPanel(render([{ id: 'a b?#', project: '-p', aiTitle: 'T' }], { query: { days: '7', project: '-p', limit: '5', q: 't', back: '//evil' } })));
  assert.match(row, /<a class="rename-link" href="\/sessions\/a%20b%3F%23\/rename\?days=7&amp;project=-p&amp;limit=5&amp;q=t"[^>]*>Rename<\/a>/);
});

test('search is a GET form that keeps the period, project and limit (AC-13)', () => {
  const panel = listPanel(render([{ id: 'abc', project: '-p' }], { query: { days: '7', project: '-p', limit: '5', q: 'abc' } }));
  const form = /<form[^>]*>.*?<\/form>/s.exec(panel)[0];
  assert.match(form, /<form class="search" method="get" action="\/" role="search">/);
  assert.deepEqual([...form.matchAll(/type="hidden" name="([^"]+)" value="([^"]*)"/g)].map((m) => [m[1], m[2]]), [['days', '7'], ['project', '-p'], ['limit', '5']]);
  assert.match(form, /<input type="search" name="q" value="abc" aria-label="Search sessions"/);
  assert.match(form, /<button type="submit">/);
  assert.match(form, /<a class="clear" href="\/\?days=7&amp;project=-p&amp;limit=5">Clear<\/a>/);

  const plain = /<form[^>]*>.*?<\/form>/s.exec(listPanel(render([{ id: 'abc' }])))[0];
  assert.doesNotMatch(plain, /type="hidden"|class="clear"/);
});

test('no matches: "Nothing found" with a link that resets only the search (AC-13)', () => {
  const panel = listPanel(render(many(3), { query: { q: 'zzz', days: '90' } }));
  assert.match(panel, /class="empty">Nothing found\./);
  assert.match(panel, /<a href="\/\?days=90">Clear the search<\/a>/);
  assert.doesNotMatch(panel, /<table/);
});

test('a project without sessions says so instead of "Nothing found"', () => {
  const panel = listPanel(render(many(1), { query: { project: '-bare' }, projects: ['-bare'] }));
  assert.match(panel, /class="empty">No sessions in this project\./);
});

test('with more than 50 matches: a counter and an "All N" link to 1000 rows (AC-10)', () => {
  const panel = listPanel(render(many(60), { query: { days: '7' } }));
  assert.equal(bodyRows(panel).length, 50);
  assert.match(panel, /<span class="dim">50 of 60<\/span>/);
  assert.match(panel, /<a href="\/\?days=7&amp;limit=1000">All 60<\/a>/);
  const all = listPanel(render(many(60), { query: { limit: '1000' } }));
  assert.equal(bodyRows(all).length, 60);
  assert.match(all, /<span class="dim">60<\/span>/);
  assert.doesNotMatch(all, />All \d/);
  assert.doesNotMatch(listPanel(render(many(50))), />All \d/);
});

test('over 1000 sessions the link shows at most 1000', () => {
  const panel = listPanel(render(many(1005), { query: { limit: '1000' } }));
  assert.equal(bodyRows(panel).length, 1000);
  assert.match(panel, /<span class="dim">1,000 of 1,005<\/span>/);
  assert.doesNotMatch(panel, />All /);
});

test('invalid row limit shows an explanation (AC-12)', () => {
  const html = render(many(60), { query: { limit: '5000' } });
  assert.match(html, /class="note"[^>]*>The number of rows must be a whole number from 1 to 1000, so the default of 50 is used\.</);
  assert.equal(bodyRows(listPanel(html)).length, 50);
});

test('partial read failure is reported without hiding the rest (AC-25)', () => {
  const html = render(
    [{ id: 'fine', mtime: 3, aiTitle: 'Readable' }, { id: 'broken-own', mtime: 2, unreadable: true }, { id: 'broken-bare', mtime: 1, unreadable: true }],
    { labels: { 'broken-own': 'My own name' }, unreadableProjects: 4 },
  );
  assert.match(html, /class="note"[^>]*>Projects that could not be read: 4\.</);
  assert.match(html, /class="note"[^>]*>Session files that could not be read: 2\./);
  assert.deepEqual(bodyRows(listPanel(html)).map((row) => cells(row).Session.replace(/ Rename$/, '')), ['Readable', 'My own name', 'Untitled · broken-b']);
});

test('the list is shown even when the period has no activity', () => {
  const html = render([{ id: 'a', days: { '2020-01-01': { m: counts() } } }], { query: { days: '7' } });
  assert.equal(bodyRows(listPanel(html)).length, 1);
});

test('markup in titles, ids and the search term is escaped, in the input value too', () => {
  const evil = '"><script>alert(1)</script>';
  for (const html of [
    render([{ id: evil, aiTitle: evil }], { query: { q: evil } }),
    render([{ id: evil }]),
    render([{ id: 'a' }], { labels: { a: evil } }),
  ]) {
    assert.ok(!html.includes('<script'));
  }
  assert.match(render([{ id: 'a' }], { query: { q: evil } }), /name="q" value="&quot;&gt;&lt;script&gt;/);
});
