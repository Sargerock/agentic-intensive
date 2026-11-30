import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers.js';
import { buildDashboard } from '../lib/dashboard.js';
import { counts, dashboardInput } from './dashboard-data.js';

const build = (specs, options) => buildDashboard(dashboardInput(specs, options));
const ids = (model) => model.list.rows.map((r) => r.id);
const many = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${String(i).padStart(4, '0')}`, mtime: i }));
const LIMIT_NOTE = 'The number of rows must be a whole number from 1 to 1000, so the default of 50 is used.';

test('rows go from the newest change to the oldest and carry what the list shows (AC-10)', () => {
  const model = build([
    { id: 'old', project: '-a', mtime: 100, size: 7, cwd: '/x/alpha' },
    { id: 'new', project: '-b', mtime: 300, size: 9 },
    { id: 'mid', project: '-a', mtime: 200, size: 8 },
  ]);
  assert.deepEqual(ids(model), ['new', 'mid', 'old']);
  assert.deepEqual(model.list.rows[2], {
    id: 'old', projectDir: '-a', project: { dir: '-a', name: 'alpha', path: '/x/alpha', derived: false, mark: 0 },
    title: 'Untitled', titleKind: 'untitled', size: 7, mtimeMs: 100,
  });
  assert.deepEqual([model.list.total, model.list.matched, model.list.limit], [3, 3, 50]);
});

test('by default the 50 newest are shown and the matched count is kept (AC-10)', () => {
  const model = build(many(60));
  assert.equal(model.list.rows.length, 50);
  assert.equal(model.list.rows[0].id, 's0059');
  assert.equal(model.list.rows[49].id, 's0010');
  assert.deepEqual([model.list.total, model.list.matched], [60, 60]);
});

test('the list ignores the period but follows the project filter (AC-10)', () => {
  const specs = [
    { id: 'a', project: '-a', days: { '2020-01-01': { m: counts() } } },
    { id: 'b', project: '-b' },
  ];
  assert.deepEqual(ids(build(specs, { query: { days: '7' } })), ['a', 'b']);
  const filtered = build(specs, { query: { project: '-b' } });
  assert.deepEqual(ids(filtered), ['b']);
  assert.equal(filtered.list.total, 1);
});

test('equal times are ordered by id, then project directory, whatever the scan order (AC-11)', () => {
  const specs = [
    { id: 'b', project: '-a', mtime: 5 },
    { id: 'a', project: '-z', mtime: 5 },
    { id: 'a', project: '-a', mtime: 5 },
    { id: 'c', project: '-a', mtime: 5 },
  ];
  const order = (model) => model.list.rows.map((r) => `${r.id}${r.projectDir}`);
  const expected = ['a-a', 'a-z', 'b-a', 'c-a'];
  assert.deepEqual(order(build(specs)), expected);
  assert.deepEqual(order(build([...specs].reverse())), expected);
  assert.deepEqual(order(build(specs, { query: { limit: '2' } })), ['a-a', 'a-z']);
});

test('a limit from 1 to 1000 is applied after sorting (AC-10)', () => {
  const two = build(many(60), { query: { limit: '2' } });
  assert.deepEqual(ids(two), ['s0059', 's0058']);
  assert.deepEqual(two.notes, []);
  const all = build(many(1001), { query: { limit: '1000' } });
  assert.equal(all.list.rows.length, 1000);
  assert.equal(all.params.limit, 1000);
});

test('any other limit gives 50 rows and a note (AC-12)', () => {
  for (const limit of ['abc', '0', '-5', '2.5', '5000', '1001', '', '007', '1e2', ' 5', ['10', '10']]) {
    const model = build(many(60), { query: { limit } });
    assert.equal(model.list.rows.length, 50, String(limit));
    assert.equal(model.params.limit, 50);
    assert.deepEqual(model.notes, [LIMIT_NOTE]);
  }
});

test('own label wins over the agent title, which wins over "Untitled" (AC-15)', () => {
  const model = build([
    { id: 'own', mtime: 3, aiTitle: 'Agent title' },
    { id: 'agent', mtime: 2, aiTitle: 'Agent title' },
    { id: 'none', mtime: 1 },
    { id: 'constructor', mtime: 0 },
  ], { labels: { own: 'My name', gone: 'Label of a vanished session' } });
  assert.deepEqual(model.list.rows.map((r) => [r.title, r.titleKind]), [
    ['My name', 'own'], ['Agent title', 'agent'], ['Untitled', 'untitled'], ['Untitled', 'untitled'],
  ]);
});

test('an unreadable file stays in the list with its own label or as Untitled (AC-25)', () => {
  const model = build([{ id: 'a', mtime: 2, unreadable: true }, { id: 'b', mtime: 1, unreadable: true }], { labels: { a: 'Mine' } });
  assert.deepEqual(model.list.rows.map((r) => [r.id, r.title, r.titleKind]), [['a', 'Mine', 'own'], ['b', 'Untitled', 'untitled']]);
});

test('search matches the shown title, project name or id, ignoring case (AC-13)', () => {
  const specs = [
    { id: 'aaa-111', project: '-a', mtime: 4, aiTitle: 'Add idempotency keys' },
    { id: 'bbb-222', project: '-b', mtime: 3, cwd: '/x/Idempotency-service' },
    { id: 'ccc-idempotency', project: '-c', mtime: 2 },
    { id: 'ddd-444', project: '-d', mtime: 1, aiTitle: 'Replaced agent words' },
    { id: 'eee-555', project: '-e', mtime: 0, aiTitle: 'Інше', cwd: '/idempotency/not-the-name' },
  ];
  const labels = { 'ddd-444': 'Фікс ключів' };
  const search = (q) => build(specs, { query: { q }, labels });

  assert.deepEqual(ids(search('Idempotency')), ['aaa-111', 'bbb-222', 'ccc-idempotency']);
  assert.equal(search('Idempotency').params.q, 'Idempotency');
  assert.deepEqual(ids(search('ФІКС')), ['ddd-444']);
  assert.deepEqual(ids(search('replaced agent')), []);
  assert.deepEqual(ids(search('BBB-2')), ['bbb-222']);
  assert.deepEqual([search('nothing at all').list.matched, search('nothing at all').list.total], [0, 5]);
});

test('search runs over every session before the limit (AC-13)', () => {
  const specs = many(60).map((s, i) => ({ ...s, aiTitle: i < 3 ? 'needle' : 'hay' }));
  const model = build(specs, { query: { q: 'needle', limit: '2' } });
  assert.deepEqual(ids(model), ['s0002', 's0001']);
  assert.deepEqual([model.list.matched, model.list.total], [3, 60]);
});

test('an absent or repeated search term means no search', () => {
  assert.equal(build(many(3)).params.q, '');
  const model = build(many(3), { query: { q: ['x', 'y'] } });
  assert.equal(model.params.q, '');
  assert.equal(model.list.rows.length, 3);
  assert.deepEqual(model.notes, ['Only one search term can be used, so the search is not applied.']);
});

test('changing the period does not change the list', () => {
  const specs = many(5);
  assert.deepEqual(build(specs, { query: { days: '7' } }).list, build(specs, { query: { days: '90' } }).list);
});
