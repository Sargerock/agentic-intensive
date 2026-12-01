// The only module that reads what is inside a session journal (ADR-0001).
//
// Each parsed record is reduced to the allowed values at once and never leaves the function.
// Fields read: type, timestamp, cwd, aiTitle, message.id, message.model, message.usage.
// Parse errors are neither logged nor passed on: they may quote conversation text.
import { constants } from 'node:buffer';
import { readFileSync } from 'node:fs';

const text = (value) => (typeof value === 'string' && value ? value : null);
const count = (value) => (Number.isFinite(value) && value >= 0 ? value : 0);

// The calendar day on this machine, as YYYY-MM-DD, or null for an unusable timestamp.
function localDay(timestamp) {
  if (typeof timestamp !== 'string') return null;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseRecord(line) {
  try {
    const record = JSON.parse(line);
    return record !== null && typeof record === 'object' ? record : null;
  } catch {
    return null;
  }
}

function tokens(usage) {
  return {
    input: count(usage?.input_tokens),
    output: count(usage?.output_tokens),
    cache: count(usage?.cache_read_input_tokens) + count(usage?.cache_creation_input_tokens),
  };
}

// → { cwd, aiTitle, days: { "YYYY-MM-DD": { [model]: { turns, input, output, cache } } } }
export function summarizeJournal(content) {
  let cwd = null;
  let aiTitle = null;
  const days = new Map();
  const turnsById = new Map();
  const turns = [];

  for (const line of content.split('\n')) {
    const record = parseRecord(line);
    if (!record) continue;
    cwd ??= text(record.cwd);
    if (record.type === 'ai-title') aiTitle = text(record.aiTitle) ?? aiTitle;
    const day = localDay(record.timestamp);
    if (day && !days.has(day)) days.set(day, new Map());

    if (record.type !== 'assistant') continue;
    const id = text(record.message?.id);
    const usage = record.message?.usage;
    if (!id && !usage) continue;
    let turn = id ? turnsById.get(id) : undefined;
    if (!turn) {
      turn = { day };
      turns.push(turn);
      if (id) turnsById.set(id, turn);
    }
    // A later record of the same turn wins for model and tokens; the day stays with the first.
    turn.day ??= day;
    turn.model = text(record.message?.model) ?? '';
    turn.tokens = tokens(usage);
  }

  for (const { day, model, tokens: used } of turns) {
    if (!day) continue;
    const models = days.get(day);
    const total = models.get(model) ?? { turns: 0, input: 0, output: 0, cache: 0 };
    total.turns += 1;
    total.input += used.input;
    total.output += used.output;
    total.cache += used.cache;
    models.set(model, total);
  }

  return {
    cwd,
    aiTitle,
    days: Object.fromEntries([...days].map(([day, models]) => [day, Object.fromEntries(models)])),
  };
}

// In-memory only (ADR-0006): path → { size, mtimeMs, summary }.
const memo = new Map();
let reads = 0;

export function journalReadCount() {
  return reads;
}

function readSummary(path) {
  reads += 1;
  try {
    return summarizeJournal(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

// Takes every session of the current scan and returns Map(path → summary, or null if unreadable).
// Entries for files that left the scan are dropped; a failure is never remembered.
export function loadSummaries(sessions) {
  const summaries = new Map();
  for (const { path, size, mtimeMs } of sessions) {
    const known = memo.get(path);
    if (known && known.size === size && known.mtimeMs === mtimeMs) {
      summaries.set(path, known.summary);
      continue;
    }
    // A file of unknown size is never read, and one longer than the longest possible string
    // cannot be read whole.
    const summary = size === null || size > constants.MAX_STRING_LENGTH ? null : readSummary(path);
    if (summary) memo.set(path, { size, mtimeMs, summary });
    else memo.delete(path);
    summaries.set(path, summary);
  }
  for (const path of memo.keys()) {
    if (!summaries.has(path)) memo.delete(path);
  }
  return summaries;
}
