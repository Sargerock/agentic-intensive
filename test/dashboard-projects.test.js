import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers.js';
import { buildDashboard } from '../lib/dashboard.js';
import { counts, dashboardInput } from './dashboard-data.js';

process.env.TZ = 'Europe/Kyiv';

const build = (specs, options) => buildDashboard(dashboardInput(specs, options));
const today = (models = { m: counts(1, 1, 1, 0) }) => ({ '2026-08-23': models });
const project = (model, dir) => model.projects.find((p) => p.dir === dir);

test('a project is named after the last part of the cwd from its freshest session that has one (AC-05)', () => {
  const model = build([
    { id: 'old', project: '-p', mtime: 1, cwd: '/home/dev/old-name', days: today() },
    { id: 'new', project: '-p', mtime: 2, cwd: '/home/dev/new-name', days: today() },
    { id: 'newest-without-cwd', project: '-p', mtime: 3, days: today() },
    { id: 'w', project: '-w', cwd: 'C:\\Users\\dev\\web shop\\', days: today() },
    { id: 'r', project: '-r', cwd: '/', days: today() },
  ]);
  const pick = (dir) => { const { name, path, derived } = project(model, dir); return { name, path, derived }; };
  assert.deepEqual(pick('-p'), { name: 'new-name', path: '/home/dev/new-name', derived: false });
  assert.deepEqual(pick('-w'), { name: 'web shop', path: 'C:\\Users\\dev\\web shop\\', derived: false });
  assert.deepEqual(pick('-r'), { name: '/', path: '/', derived: false });
});

test('without any cwd the path is rebuilt from the directory name and marked derived (AC-06)', () => {
  const model = build([
    { id: 'a', project: '-Users-demo-checkout-api', days: today() },
    { id: 'b', project: 'D--Projects-kit', days: today(), unreadable: true },
    { id: 'c', project: 'D--Projects-kit', days: today() },
  ]);
  assert.deepEqual(
    model.projects.map((p) => [p.name, p.path, p.derived]).sort(),
    [
      ['/Users/demo/checkout/api', '/Users/demo/checkout/api', true],
      ['D:\\Projects\\kit', 'D:\\Projects\\kit', true],
    ],
  );
});

test('the table has sessions, tokens and a per-day sparkline, only for projects active in the period (AC-05)', () => {
  const model = build([
    { id: 'a', project: '-a', days: { '2026-08-21': { m: counts(1, 1, 2, 99) }, '2026-08-23': { m: counts(1, 3, 4, 99) } } },
    { id: 'b', project: '-a', days: today() },
    { id: 'c', project: '-b', days: today({ m: counts(1, 100, 100, 0) }) },
    { id: 'old', project: '-old', days: { '2026-01-01': {} } },
  ], { query: { days: '7' } });

  assert.deepEqual(model.projects.map((p) => [p.dir, p.sessions, p.tokens, p.spark]), [
    ['-a', 2, 12, [0, 0, 0, 0, 1, 0, 2]],
    ['-b', 1, 200, [0, 0, 0, 0, 0, 0, 1]],
  ]);
});

test('the six projects with most sessions of all time get colors, ties broken by directory name (AC-05)', () => {
  const sizes = { '-h': 1, '-g': 2, '-f': 2, '-e': 3, '-d': 4, '-c': 5, '-b': 6, '-a': 7 };
  const specs = Object.entries(sizes).flatMap(([dir, n]) =>
    Array.from({ length: n }, (_, i) => ({ id: `${dir}${i}`, project: dir, days: i === 0 ? today() : { '2026-01-01': {} } })));
  const marks = (model) => Object.fromEntries(model.projects.map((p) => [p.dir, p.mark]));
  const expected = { '-a': 0, '-b': 1, '-c': 2, '-d': 3, '-e': 4, '-f': 5, '-g': null, '-h': null };

  assert.deepEqual(marks(build(specs)), expected);
  assert.deepEqual(marks(build(specs, { query: { days: '90' } })), expected);
  assert.deepEqual(marks(build([...specs].reverse(), { query: { days: '7' } })), expected);
  assert.deepEqual(marks(build(specs, { query: { project: '-f' } })), { '-f': 5 });
});

test('the chosen project is described even without activity, and leaves the table empty (AC-07)', () => {
  const model = build([{ id: 'q', project: '-quiet', cwd: '/x/quiet', days: { '2025-01-01': {} } }], { query: { project: '-quiet' } });
  assert.deepEqual(model.filter, { dir: '-quiet', name: 'quiet', path: '/x/quiet', derived: false, mark: 0 });
  assert.deepEqual(model.projects, []);
  assert.equal(build([]).filter, null);
  assert.deepEqual(build([], { query: { project: '-bare' }, projects: ['-bare'] }).filter,
    { dir: '-bare', name: '/bare', path: '/bare', derived: true, mark: null });
});

test('four largest models take four steps in share order, the unknown one competing equally (AC-09)', () => {
  const model = build([
    { id: 'a', days: today({ big: counts(1, 40, 0, 0), '': counts(2, 20, 10, 5000), small: counts(1, 1, 0, 9000) }) },
    { id: 'b', days: { '2026-08-22': { big: counts(1, 0, 0, 0), third: counts(1, 15, 0, 0), fourth: counts(1, 10, 0, 0), tiny: counts(5, 4, 0, 0) } } },
  ]);
  assert.deepEqual(model.models, [
    { model: 'big', tokens: 40, turns: 2, share: 0.4, step: 0 },
    { model: 'unknown model', tokens: 30, turns: 2, share: 0.3, step: 1 },
    { model: 'third', tokens: 15, turns: 1, share: 0.15, step: 2 },
    { model: 'fourth', tokens: 10, turns: 1, share: 0.1, step: 3 },
    { model: 'tiny', tokens: 4, turns: 5, share: 0.04, step: null },
    { model: 'small', tokens: 1, turns: 1, share: 0.01, step: null },
  ]);
});

test('with no tokens in the period the shares are 0, never NaN', () => {
  const model = build([{ id: 'a', days: today({ b: counts(1), a: counts(1) }) }]);
  assert.deepEqual(model.models.map((m) => [m.model, m.share, m.step]), [['a', 0, 0], ['b', 0, 1]]);
  assert.deepEqual(build([]).models, []);
});

test('only models with turns inside the period and filter are listed', () => {
  const model = build([
    { id: 'a', project: '-a', days: { ...today({ in: counts(1, 1, 1) }), '2026-01-01': { before: counts(1, 9, 9) } } },
    { id: 'b', project: '-b', days: today({ elsewhere: counts(1, 9, 9) }) },
  ], { query: { project: '-a' } });
  assert.deepEqual(model.models.map((m) => m.model), ['in']);
});
