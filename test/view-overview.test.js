import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './helpers.js';
import { countOccurrences } from './oracle.js';
import { buildDashboard } from '../lib/dashboard.js';
import { renderDashboard, renderState } from '../views/session-index.js';
import { counts, dashboardInput } from './dashboard-data.js';

process.env.TZ = 'Europe/Kyiv';

const render = (specs, options) => renderDashboard(buildDashboard(dashboardInput(specs, options)));
const today = (models = { opus: counts(1, 10, 20, 5000) }) => ({ '2026-08-23': models });
const between = (html, from, to) => {
  const start = html.indexOf(from);
  assert.ok(start >= 0, `${from} is on the page`);
  const end = html.indexOf(to, start);
  return html.slice(start, end < 0 ? html.length : end);
};
const stats = (html) => [...html.matchAll(/<span class="stat-value">([^<]*)<\/span><span class="stat-label">(?:<svg.*?<\/svg>)?([^<]*)<\/span>/g)].map((m) => [m[2], m[1]]);
const projectsPanel = (html) => between(html, 'id="projects"', 'id="sessions"');
const modelsPanel = (html) => between(html, 'id="models"', 'class="charts"');

test('four numbers for the period, tokens without cache, thousands separated (AC-01)', () => {
  const html = render([{ id: 'a', days: today({ opus: counts(1500, 1000, 234, 999999) }) }]);
  assert.deepEqual(stats(html), [['Sessions', '1'], ['Active days', '1'], ['Turns', '1,500'], ['Tokens', '1,234']]);
});

test('the period switch marks the current choice and keeps the other known parameters (AC-01, AC-07)', () => {
  const html = render([{ id: 'a', project: '-a b&c' }], { query: { days: '7', project: '-a b&c', limit: '10', q: 'x y', extra: 'nope' } });
  const period = between(html, 'class="segmented"', '</span></div>');
  assert.deepEqual([...period.matchAll(/<a href="([^"]*)"( aria-current="true")?>([^<]*)<\/a>/g)].map((m) => [m[1], Boolean(m[2]), m[3]]), [
    ['/?days=7&amp;project=-a+b%26c&amp;limit=10&amp;q=x+y', true, '7 days'],
    ['/?project=-a+b%26c&amp;limit=10&amp;q=x+y', false, '30 days'],
    ['/?days=90&amp;project=-a+b%26c&amp;limit=10&amp;q=x+y', false, '90 days'],
  ]);
  assert.ok(!html.includes('nope'));
});

test('30 days is marked as current by default and after an unsupported period (AC-01, AC-02)', () => {
  for (const query of [{}, { days: '14' }, { days: ['7', '90'] }]) {
    const period = between(render([{ id: 'a' }], { query }), 'class="segmented"', '</span></div>');
    assert.deepEqual([...period.matchAll(/aria-current="true">([^<]*)</g)].map((m) => m[1]), ['30 days'], JSON.stringify(query));
  }
});

test('unknown project filter shows an explanation (AC-08)', () => {
  const html = render([{ id: 'a', project: '-a', cwd: '/x/alpha' }], { query: { project: '-nope' } });
  assert.match(html, /class="note"[^>]*>No such project was found, so the project filter is not applied\.</);
  assert.doesNotMatch(html, /class="sub filter"|-nope/);
});

test('the chosen project is named above the panels and removed with one link (AC-07)', () => {
  const html = render([{ id: 'a', project: '-a', cwd: '/x/alpha' }], { query: { project: '-a', days: '90' } });
  const chip = between(html, 'class="sub filter"', '</p>');
  assert.match(chip, /alpha/);
  assert.match(chip, /<a href="\/\?days=90">Show all projects<\/a>/);
  assert.ok(html.indexOf('class="sub filter"') < html.indexOf('class="stats"'));
  assert.doesNotMatch(render([{ id: 'a' }]), /Show all projects/);
});

test('notes for ignored parameters and unreadable items (AC-02, AC-25)', () => {
  const html = render([{ id: 'a', unreadable: true }], { query: { days: '14' }, unreadableProjects: 2 });
  assert.match(html, /class="note"[^>]*>The period must be 7, 30 or 90 days, so 30 days are shown\.</);
  assert.match(html, /class="note"[^>]*>Projects that could not be read: 2\.</);
  assert.match(html, /class="note"[^>]*>Session files that could not be read: 1\. They stay in the list but are not counted in the numbers\.</);
  assert.doesNotMatch(render([{ id: 'a' }]), /class="note"/);
});

test('the projects table shows the colored mark, name, path, numbers, sparkline and a filter link (AC-05)', () => {
  const specs = Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, project: `-p${i}`, cwd: `/x/proj${i}`, days: today() }));
  const table = projectsPanel(render(specs, { query: { days: '7' } }));
  assert.equal(countOccurrences(table, '<tr>'), 8);
  assert.match(table, /<a class="project" href="\/\?days=7&amp;project=-p0"><span class="mark mark-0"><\/span><span class="project-name">proj0<\/span><span class="project-path" title="\/x\/proj0">\/x\/proj0<\/span><\/a>/);
  assert.match(table, /<span class="mark mark-other"><\/span><span class="project-name">proj6</);
  assert.match(table, /data-label="Sessions">1</);
  assert.match(table, /data-label="Tokens">30</);
  const spark = /<svg class="spark"[\s\S]*?<\/svg>/.exec(table)[0];
  assert.equal(countOccurrences(spark, '<rect'), 7);
  assert.match(spark, /aria-label="[^"]+"><title>[^<]+<\/title>/);
  assert.equal(countOccurrences(spark, 'class="hot"'), 1);
  assert.equal(countOccurrences(table, '<td'), countOccurrences(table, 'data-label='));
});

test('the neutral mark is not overridden by the base mark color', () => {
  const css = readFileSync(join(repoRoot, 'public', 'style.css'), 'utf8');
  assert.match(css, /\.mark\.mark-other\s*\{\s*background: var\(--line-strong\)/);
});

test('a derived path never appears without its asterisk (AC-06)', () => {
  const specs = [{ id: 'a', project: '-Users-demo-notes', days: today() }];
  for (const query of [{}, { project: '-Users-demo-notes' }]) {
    const html = render(specs, { query });
    const bare = html.match(/\/Users\/demo\/notes(?!\*|<span class="derived")/g);
    assert.equal(bare, null);
    assert.match(html, /\/Users\/demo\/notes<span class="derived" title="Derived from the folder name">\*<\/span>/);
    assert.match(html, /\* path derived from the folder name/);
  }
  assert.doesNotMatch(render([{ id: 'a', cwd: '/x/real', days: today() }]), /class="derived"|path derived/);
});

test('models: one stacked bar, four hue steps, the rest folded into "other" (AC-09)', () => {
  const used = { m1: counts(1, 40), '': counts(2, 30), m3: counts(1, 15), m4: counts(1, 10), m5: counts(3, 3), m6: counts(4, 2) };
  const panel = modelsPanel(render([{ id: 'a', days: today(used) }]));
  const segments = [...panel.matchAll(/<rect class="(model-[^"]+)" x="([\d.]+)" y="0" width="([\d.]+)"/g)];
  assert.deepEqual(segments.map((m) => [m[1], Number(m[2]), Number(m[3])]), [
    ['model-0', 0, 400], ['model-1', 400, 300], ['model-2', 700, 150], ['model-3', 850, 100], ['model-other', 950, 50],
  ]);
  const rows = [...panel.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  assert.deepEqual(rows, [
    'm1 40% 40 tokens, 1 turn', 'unknown model 30% 30 tokens, 2 turns', 'm3 15% 15 tokens, 1 turn', 'm4 10% 10 tokens, 1 turn', 'other (2 models) 5% 5 tokens, 7 turns',
  ]);
});

test('with sessions but no activity: zeros and no model bar, not the empty state (AC-24)', () => {
  const html = render([{ id: 'a', days: { '2020-01-01': {} } }]);
  assert.deepEqual(stats(html).map(([, value]) => value), ['0', '0', '0', '0']);
  assert.match(modelsPanel(html), /No model turns in this period\./);
  assert.match(projectsPanel(html), /No project activity in this period\./);
  assert.doesNotMatch(html, /NaN|no sessions yet/);
});

test('missing and empty states name the folder and show no panels (AC-24)', () => {
  for (const state of ['missing', 'empty']) {
    const html = renderState(state, { home: '/home/<me>/.claude/projects', unreadableProjects: 0 });
    assert.match(html, /class="empty">There are no sessions yet in \/home\/&lt;me&gt;\/\.claude\/projects\.</);
    assert.doesNotMatch(html, /class="stats"|<table|class="note"/);
  }
  assert.match(renderState('empty', { home: '/h', unreadableProjects: 3 }), /Projects that could not be read: 3\./);
});

test('unreadable is an error that names the folder and differs from the empty state (AC-26)', () => {
  const html = renderState('unreadable', { home: '/h/<x>', unreadableProjects: 0 });
  assert.match(html, /class="note" role="alert">Could not read \/h\/&lt;x&gt;\./);
  assert.doesNotMatch(html, /class="empty"|no sessions yet/);
});

test('markup in names, paths, models and parameters is shown as text everywhere', () => {
  const evil = '"><img src=x onerror=alert(1)>';
  const html = render([{ id: evil, project: evil, cwd: `/x/${evil}`, aiTitle: evil, days: today({ [evil]: counts(1, 1, 1) }) }], { query: { project: evil, q: evil } });
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('"><'+'img'));
});

test('the view takes ready data: no lib imports, no inline styles', () => {
  const source = readFileSync(join(repoRoot, 'views', 'session-index.js'), 'utf8');
  assert.doesNotMatch(source, /\.\.\/lib\/|style=/);
});
