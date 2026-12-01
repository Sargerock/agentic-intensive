import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './helpers.js';
import { countOccurrences } from './oracle.js';
import { buildDashboard } from '../lib/dashboard.js';
import { renderDashboard, DASHBOARD_HEAD } from '../views/session-index.js';
import { counts, dashboardInput } from './dashboard-data.js';

process.env.TZ = 'Europe/Kyiv';

const render = (specs, options) => renderDashboard(buildDashboard(dashboardInput(specs, options)));
const unescape = (text) => text.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const chart = (html, id) => {
  const start = html.indexOf(`id="${id}"`);
  assert.ok(start >= 0, `${id} is on the page`);
  return html.slice(start, html.indexOf('</section>', start));
};
const columns = (section) => [...section.matchAll(/<g class="col" tabindex="0" role="img" data-tip="([^"]*)"><title>([^<]*)<\/title>(.*?)<\/g>/gs)]
  .map(([, tip, title, body]) => ({ tip: JSON.parse(unescape(tip)), title: unescape(title), body }));
const segments = (column) => [...column.body.matchAll(/<rect class="(seg-[^"]+)"/g)].map((m) => m[1]);

const specs = [
  { id: 'a', project: '-a', cwd: '/x/alpha', days: { '2026-08-23': { m: counts(1, 10, 20, 70) } } },
  { id: 'b', project: '-b', cwd: '/x/beta', days: { '2026-08-23': {} } },
  { id: 'a2', project: '-a', days: { '2026-08-21': { m: counts(1, 1, 0, 0) } } },
];

test('two charts side by side with one focusable, labelled column per day of the period (AC-03)', () => {
  for (const days of [7, 30, 90]) {
    const html = render(specs, { query: { days: String(days) } });
    assert.equal(countOccurrences(html, 'class="charts"'), 1);
    for (const id of ['chart-sessions', 'chart-tokens']) {
      const cols = columns(chart(html, id));
      assert.equal(cols.length, days, `${id} over ${days} days`);
      for (const col of cols) {
        assert.ok(col.title.length > 0);
        assert.ok(col.title.includes(col.tip.title), 'the script-free label names the day');
        assert.ok(col.title.includes(col.tip.subtitle));
      }
    }
  }
});

test('a sessions column is stacked by project and its tooltip lists them (AC-03, AC-04)', () => {
  const section = chart(render(specs, { query: { days: '7' } }), 'chart-sessions');
  const [last] = columns(section).slice(-1);
  assert.equal(last.tip.title, 'Sun, Aug 23, 2026');
  assert.match(last.tip.subtitle, /^2 sessions\. A session counts on each active day, so the bars can add up to more than the total above\.$/);
  assert.deepEqual(last.tip.rows, [{ label: 'alpha', value: '1', mark: 'mark-0' }, { label: 'beta', value: '1', mark: 'mark-1' }]);
  assert.deepEqual(segments(last), ['seg-0', 'seg-1']);
  assert.match(last.title, /alpha 1, beta 1/);
  assert.match(section, /class="chart-note dim">A session counts on each active day/);
});

test('a tokens column has all three types; cache is separate and the height is explained (AC-03)', () => {
  const section = chart(render(specs, { query: { days: '7' } }), 'chart-tokens');
  const [last] = columns(section).slice(-1);
  assert.equal(last.tip.subtitle, '30 tokens without cache. The bar also includes cache, so it is taller than this total.');
  assert.deepEqual(last.tip.rows, [
    { label: 'Input', value: '10', mark: 'swatch-in' },
    { label: 'Output', value: '20', mark: 'swatch-out' },
    { label: 'Cache', value: '70', mark: 'swatch-cache' },
  ]);
  assert.deepEqual(segments(last), ['seg-in', 'seg-out', 'seg-cache']);
  assert.match(section, /class="chart-note dim">[^<]*cache/);
});

test('a day without activity keeps an empty column; all zeros draw without NaN (AC-03)', () => {
  const html = render([{ id: 'a', days: { '2020-01-01': {} } }], { query: { days: '7' } });
  for (const id of ['chart-sessions', 'chart-tokens']) {
    const cols = columns(chart(html, id));
    assert.equal(cols.length, 7);
    for (const col of cols) {
      assert.deepEqual(segments(col), []);
      assert.match(col.body, /<rect class="hit"/);
    }
  }
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test('bars are at most 24 wide, stacked with a 2 unit gap, and fit the plot', () => {
  const section = chart(render(specs, { query: { days: '7' } }), 'chart-tokens');
  const rects = [...columns(section).at(-1).body.matchAll(/<rect class="seg-[^"]+" x="[\d.]+" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)]
    .map((m) => ({ y: Number(m[1]), width: Number(m[2]), height: Number(m[3]) }));
  for (const rect of rects) assert.ok(rect.width <= 24 && rect.y >= 0 && rect.height > 0);
  const [first, second] = rects;
  assert.ok(Math.abs(first.y - (second.y + second.height) - 2) < 0.02);
  assert.equal(countOccurrences(section, 'class="grid"'), 1);
});

test('the axis is labelled with dates and the legend uses the project colors', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, project: `-p${i}`, cwd: `/x/proj${i}`, days: { '2026-08-23': {} } }));
  const html = render(many, { query: { days: '7' } });
  const section = chart(html, 'chart-sessions');
  assert.match(section, /<text[^>]*>Aug 17<\/text>/);
  assert.match(section, /<text[^>]*>Aug 23<\/text>/);
  const legend = section.slice(section.indexOf('class="legend"'));
  assert.equal(countOccurrences(legend, 'class="legend-item"'), 7);
  assert.match(legend, /mark mark-0"><\/span>proj0/);
  assert.match(legend, /mark mark-other"><\/span>Other projects/);
  assert.deepEqual(segments(columns(section).at(-1)).filter((s) => s === 'seg-other'), ['seg-other']);
  assert.equal(columns(section).at(-1).tip.rows.length, 8);
});

test('project table and chart use the same project identity (AC-05)', () => {
  // Each project is active on its own day. The older sessions make the all-time rank, which gives
  // the color, differ from the order of the table.
  const active = Array.from({ length: 7 }, (_, i) => ({ id: `now${i}`, project: `-p${i}`, cwd: `/x/proj${i}`, days: { [`2026-08-${17 + i}`]: {} } }));
  const old = Array.from({ length: 7 }, (_, i) => Array.from({ length: i }, (_, n) => ({ id: `old${i}-${n}`, project: `-p${i}`, days: { '2020-01-01': {} } }))).flat();
  const html = render([...active, ...old], { query: { days: '7' } });
  const marksByName = (section, pattern) => Object.fromEntries([...section.matchAll(pattern)].map((m) => [m[2], m[1]]));

  const table = marksByName(chart(html, 'projects'), /<span class="mark (mark-\w+)"><\/span><span class="project-name">(proj\d)</g);
  assert.deepEqual(table, { proj6: 'mark-0', proj5: 'mark-1', proj4: 'mark-2', proj3: 'mark-3', proj2: 'mark-4', proj1: 'mark-5', proj0: 'mark-other' });

  const section = chart(html, 'chart-sessions');
  const legend = marksByName(section.slice(section.indexOf('class="legend"')), /<span class="mark (mark-\w+)"><\/span>(proj\d)/g);
  const { proj0, ...marked } = table;
  assert.deepEqual(legend, marked);

  columns(section).forEach((column, i) => {
    const mark = table[`proj${i}`];
    assert.deepEqual(column.tip.rows.map((row) => [row.label, row.mark]), [[`proj${i}`, mark]]);
    assert.deepEqual(segments(column), [mark.replace('mark-', 'seg-')]);
  });
});

test('the two charts stand side by side, and stack only on a narrow screen (AC-03)', () => {
  const html = render(specs);
  const order = ['class="charts"', 'id="chart-sessions"', 'id="chart-tokens"', 'id="projects"'].map((part) => html.indexOf(part));
  assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), `both charts are in the shared row: ${order}`);
  const css = readFileSync(join(repoRoot, 'public', 'style.css'), 'utf8');
  const [wide, ...narrow] = css.split('@media (max-width: 720px)');
  assert.match(wide, /^\.charts \{ display: grid; grid-template-columns: 1fr 1fr;/m);
  assert.equal(countOccurrences(wide, 'grid-template-columns: 1fr 1fr; gap'), 1);
  assert.match(narrow.join(''), /\.charts \{ grid-template-columns: 1fr; \}/);
});

test('a derived name keeps its asterisk in tooltips, titles and legend (AC-06)', () => {
  const section = chart(render([{ id: 'a', project: '-Users-demo', days: { '2026-08-23': {} } }], { query: { days: '7' } }), 'chart-sessions');
  assert.equal(columns(section).at(-1).tip.rows[0].label, '/Users/demo*');
  assert.doesNotMatch(section, /\/Users\/demo(?!\*|<span class="derived")/);
});

test('markup in a project name cannot run from data-tip or the SVG title', () => {
  const evil = '<img src=x onerror=alert(1)>"';
  const html = render([{ id: 'a', cwd: `/x/${evil}`, days: { '2026-08-23': {} } }], { query: { days: '7' } });
  assert.ok(!html.includes('<img'));
  assert.equal(columns(chart(html, 'chart-sessions')).at(-1).tip.rows[0].label, evil);
});

test('the tooltip script is a static file that only inserts text', () => {
  assert.match(DASHBOARD_HEAD, /<script src="\/chart-tip\.js" defer><\/script>/);
  const path = join(repoRoot, 'public', 'chart-tip.js');
  assert.ok(existsSync(path));
  const source = readFileSync(path, 'utf8');
  assert.match(source, /textContent/);
  assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML|outerHTML|document\.write|eval\(|setAttribute\('style'/);
  assert.match(source, /focusin/);
  assert.match(source, /pointerover/);
  assert.doesNotThrow(() => new Function(source));
});
