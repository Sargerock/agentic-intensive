import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixtureHome } from './helpers.js';
import { sessionFiles, dedupUsageSum, jsonlRecords } from './oracle.js';
import { summarizeJournal } from '../lib/claude/journal.js';

// The suite fixes its own zone: UTC+3 in August.
process.env.TZ = 'Europe/Kyiv';

const jsonl = (...records) => records.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n');
const usage = (input, output, read = 0, creation = 0) => ({
  input_tokens: input, output_tokens: output, cache_read_input_tokens: read, cache_creation_input_tokens: creation,
});
const turn = (timestamp, message) => ({ type: 'assistant', timestamp, message });
const counts = (turns, input, output, cache) => ({ turns, input, output, cache });

test('records sharing a message.id are one turn: model and tokens from the last, day from the first (AC-01, AC-04)', () => {
  const summary = summarizeJournal(jsonl(
    turn('2026-08-10T20:59:00.000Z', { id: 'm1', model: 'early', usage: usage(1, 1, 1, 1) }),
    turn('2026-08-10T21:01:00.000Z', { id: 'm1', model: 'late', usage: usage(10, 20, 30, 40) }),
  ));
  // 20:59Z is still the 10th in Kyiv, 21:01Z is already the 11th: the day stays active without a turn.
  assert.deepEqual(summary.days, {
    '2026-08-10': { late: counts(1, 10, 20, 70) },
    '2026-08-11': {},
  });
});

test('a session is active on every local day that has a record of any type (AC-04)', () => {
  const summary = summarizeJournal(jsonl(
    { type: 'user', timestamp: '2026-08-17T09:00:00.000Z' },
    turn('2026-08-19T22:30:00.000Z', { id: 'm1', model: 'a', usage: usage(1, 2) }),
  ));
  assert.deepEqual(Object.keys(summary.days).sort(), ['2026-08-17', '2026-08-20']);
  assert.deepEqual(summary.days['2026-08-17'], {});
});

test('turn rules: an id counts without usage, no id counts only with usage, no model is the "" key', () => {
  const at = '2026-08-10T10:00:00.000Z';
  const summary = summarizeJournal(jsonl(
    turn(at, { id: 'no-usage', model: 'a' }),
    turn(at, { model: 'a', usage: usage(5, 6) }),
    turn(at, { model: 'a', usage: usage(5, 6) }),
    turn(at, { model: 'a' }),
    turn(at, { id: 'no-model', usage: usage(2, 3) }),
    { type: 'user', timestamp: at, message: { id: 'u1', model: 'a', usage: usage(100, 100) } },
  ));
  assert.deepEqual(summary.days['2026-08-10'], { a: counts(3, 10, 12, 0), '': counts(1, 2, 3, 0) });
});

test('token values that are not non-negative numbers count as 0', () => {
  const summary = summarizeJournal(jsonl(
    turn('2026-08-10T10:00:00.000Z', { id: 'm1', model: 'a', usage: { input_tokens: -5, output_tokens: '7', cache_read_input_tokens: null, cache_creation_input_tokens: 4 } }),
    '{"type":"assistant","timestamp":"2026-08-10T10:00:00.000Z","message":{"id":"m3","model":"a","usage":{"input_tokens":1e999}}}',
  ));
  assert.deepEqual(summary.days['2026-08-10'], { a: counts(2, 0, 0, 4) });
});

test('unparsable lines and non-object JSON are skipped, the rest of the file counts (AC-25)', () => {
  const summary = summarizeJournal(jsonl(
    '{"type":"assistant", broken',
    'null', '42', '"text"', '[1,2]', '', '   ',
    { type: 'assistant', timestamp: '2026-08-10T10:00:00.000Z', message: null },
    { type: 'user', timestamp: 'yesterday' },
    { type: 'user', timestamp: 1786356000000 },
    turn('2026-08-10T10:00:00.000Z', { id: 'm1', model: 'a', usage: usage(1, 2) }),
  ));
  assert.deepEqual(summary.days, { '2026-08-10': { a: counts(1, 1, 2, 0) } });
});

test('cwd is the first one in the file, aiTitle the last one from an ai-title record (AC-15)', () => {
  const summary = summarizeJournal(jsonl(
    { type: 'user', cwd: '' },
    { type: 'user', cwd: '/first' },
    { type: 'ai-title', aiTitle: 'Old title' },
    { type: 'ai-title', aiTitle: 'New title' },
    { type: 'ai-title', aiTitle: '' },
    { type: 'user', cwd: '/second', aiTitle: 'not from an ai-title record' },
  ));
  assert.equal(summary.cwd, '/first');
  assert.equal(summary.aiTitle, 'New title');
});

test('a journal without cwd or title gives nulls', () => {
  assert.deepEqual(summarizeJournal(''), { cwd: null, aiTitle: null, days: {} });
});

test('nothing but cwd, aiTitle, model names and numbers leaves the module', () => {
  const M = 'SECRET-MARKER';
  const at = '2026-08-10T10:00:00.000Z';
  const text = jsonl(
    `{"broken": "${M}"`,
    { type: 'user', timestamp: at, uuid: M, sessionId: M, message: { role: 'user', content: M } },
    { type: 'last-prompt', content: M },
    { type: 'summary', summary: M, timestamp: M },
    { type: M, timestamp: at, toolUseResult: M, title: M },
    { type: 'assistant', timestamp: at, requestId: M, message: {
      id: `msg-${M}`, model: 'a', role: M, stop_reason: M,
      content: [{ type: 'thinking', thinking: M }, { type: 'text', text: M }, { type: 'tool_use', name: M, input: { command: M } }],
      usage: { ...usage(1, 2, M, M), service_tier: M },
    } },
  );
  assert.ok(!JSON.stringify(summarizeJournal(text)).includes(M));
});

test('fixtures: totals agree with the oracle', () => {
  const files = sessionFiles(join(fixtureHome, 'projects'), { exactDepth: 2 });
  for (const file of files) {
    const summary = summarizeJournal(readFileSync(file, 'utf8'));
    const total = { turns: 0, input: 0, output: 0, cache: 0 };
    for (const models of Object.values(summary.days)) {
      for (const c of Object.values(models)) for (const key of Object.keys(total)) total[key] += c[key];
    }
    const turnIds = new Set(jsonlRecords([file]).filter((r) => r.type === 'assistant' && r.message?.id).map((r) => r.message.id));
    assert.equal(total.turns, turnIds.size, file);
    // The oracle keeps the first record of a turn; the fixtures repeat the same usage, so both agree.
    assert.equal(total.input, dedupUsageSum([file], 'input_tokens'), file);
    assert.equal(total.output, dedupUsageSum([file], 'output_tokens'), file);
    assert.equal(total.cache, dedupUsageSum([file], 'cache_read_input_tokens') + dedupUsageSum([file], 'cache_creation_input_tokens'), file);
  }
});
