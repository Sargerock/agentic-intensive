import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './helpers.js';
import { buildDashboard } from '../lib/dashboard.js';
import { counts, dashboardInput } from './dashboard-data.js';

process.env.TZ = 'Europe/Kyiv';

const build = (specs, options) => buildDashboard(dashboardInput(specs, options));
const day = (date, c = counts(1, 10, 20, 1000)) => ({ [date]: { m: c } });
const dates = (model) => model.daily.map((d) => d.date);
const noActivity = { sessions: 0, activeDays: 0, turns: 0, tokens: 0 };

test('by default the last 30 calendar days up to today are counted, tokens without cache (AC-01)', () => {
  const model = build([
    { id: 'a', days: { ...day('2026-08-23'), ...day('2026-07-25') } },
    { id: 'b', days: day('2026-08-23', counts(3, 1, 2, 500)) },
    { id: 'old', days: day('2026-07-24') },
    { id: 'future', days: day('2026-08-24') },
  ]);
  assert.equal(model.params.days, 30);
  assert.deepEqual(model.notes, []);
  assert.deepEqual(model.totals, { sessions: 2, activeDays: 2, turns: 5, tokens: 63 });
  assert.equal(model.daily.length, 30);
  assert.equal(dates(model)[0], '2026-07-25');
  assert.equal(dates(model)[29], '2026-08-23');
});

test('7 and 90 days can be chosen', () => {
  for (const days of [7, 30, 90]) {
    const model = build([], { query: { days: String(days) } });
    assert.equal(model.params.days, days);
    assert.equal(model.daily.length, days);
    assert.deepEqual(model.notes, []);
  }
});

test('any other period, or a repeated one, gives 30 days and a note (AC-02)', () => {
  for (const days of ['14', 'abc', '', '07', '7.0', ' 7', ['7', '7']]) {
    const model = build([{ id: 'a', days: day('2026-06-01') }], { query: { days } });
    assert.equal(model.params.days, 30, String(days));
    assert.equal(model.daily.length, 30);
    assert.deepEqual(model.totals, noActivity);
    assert.deepEqual(model.notes, ['The period must be 7, 30 or 90 days, so 30 days are shown.']);
  }
});

test('a session counts on each of its active days and once in the total; numbers stay on their day (AC-04)', () => {
  const model = build([
    { id: 'a', project: '-one', days: { '2026-08-17': { m: counts(1, 1, 2, 3) }, '2026-08-19': { m: counts(2, 10, 20, 30), n: counts(1, 5, 5, 5) } } },
    { id: 'b', project: '-two', days: day('2026-08-19', counts(1, 100, 100, 100)) },
    { id: 'c', project: '-one', days: { '2026-08-19': {} } },
  ], { query: { days: '7' } });
  const at = (date) => model.daily.find((d) => d.date === date);

  assert.deepEqual(at('2026-08-17'), { date: '2026-08-17', sessions: [{ projectDir: '-one', count: 1 }], input: 1, output: 2, cache: 3 });
  assert.deepEqual(at('2026-08-18'), { date: '2026-08-18', sessions: [], input: 0, output: 0, cache: 0 });
  assert.deepEqual(at('2026-08-19'), { date: '2026-08-19', sessions: [{ projectDir: '-one', count: 2 }, { projectDir: '-two', count: 1 }], input: 115, output: 125, cache: 135 });
  assert.deepEqual(model.totals, { sessions: 3, activeDays: 2, turns: 5, tokens: 243 });
});

test('only turns and tokens that happened inside the period are counted (AC-04)', () => {
  const model = build([{ id: 'a', days: { ...day('2026-08-16'), ...day('2026-08-17', counts(1, 1, 1, 0)) } }], { query: { days: '7' } });
  assert.deepEqual(model.totals, { sessions: 1, activeDays: 1, turns: 1, tokens: 2 });
});

test('an unreadable file is not part of any number (AC-25)', () => {
  const model = build([{ id: 'a', days: day('2026-08-23') }, { id: 'b', unreadable: true }], { unreadableProjects: 2 });
  assert.equal(model.totals.sessions, 1);
  assert.deepEqual(model.unreadable, { projects: 2, sessions: 1 });
});

test('a project filter narrows numbers and daily series (AC-07)', () => {
  const specs = [
    { id: 'a', project: '-one', days: day('2026-08-23') },
    { id: 'b', project: '-two', days: day('2026-08-22') },
    { id: 'x', project: '-two', unreadable: true },
  ];
  const model = build(specs, { query: { project: '-one' } });
  assert.equal(model.params.project, '-one');
  assert.deepEqual(model.totals, { sessions: 1, activeDays: 1, turns: 1, tokens: 30 });
  assert.deepEqual(model.daily.flatMap((d) => d.sessions), [{ projectDir: '-one', count: 1 }]);
  assert.equal(model.unreadable.sessions, 0);
  assert.deepEqual(model.notes, []);
});

test('an existing project without activity, or even without sessions, shows zeros and no note (AC-07)', () => {
  for (const project of ['-quiet', '-bare']) {
    const model = build([
      { id: 'a', project: '-busy', days: day('2026-08-23') },
      { id: 'q', project: '-quiet', days: day('2025-01-01') },
    ], { query: { project }, projects: ['-bare'] });
    assert.equal(model.params.project, project);
    assert.deepEqual(model.totals, noActivity);
    assert.deepEqual(model.notes, []);
  }
});

test('an unknown or repeated project is not applied and a note says so (AC-08)', () => {
  for (const project of ['-nope', '../-one', '', ['-one', '-one']]) {
    const model = build([{ id: 'a', project: '-one', days: day('2026-08-23') }], { query: { project } });
    assert.equal(model.params.project, null, String(project));
    assert.equal(model.totals.sessions, 1);
    assert.deepEqual(model.notes, ['No such project was found, so the project filter is not applied.']);
  }
});

test('days are stepped by calendar date across a daylight saving change', () => {
  // Kyiv leaves summer time on 2026-10-25; shortly after midnight a 24-hour step would skip or repeat a day.
  const model = build([], { query: { days: '7' }, now: new Date(2026, 9, 27, 0, 30) });
  assert.deepEqual(dates(model), ['2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27']);
});

test('the module never touches the disk', () => {
  const source = readFileSync(join(repoRoot, 'lib', 'dashboard.js'), 'utf8');
  assert.doesNotMatch(source, /node:fs|claude\/|store\.js/);
});
