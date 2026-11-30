// The dashboard's own label store, and the only thing the app ever writes.
// It lives in AGENT_OPS_HOME, never inside the agent's home directory.
import { copyFileSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { claudeHome } from './claude/index.js';

const FILE = 'labels.json';
export const MAX_LABEL_LENGTH = 120;

export function storeDir() {
  return process.env.AGENT_OPS_HOME || join(homedir(), '.agent-ops');
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// → { entries: Map(id → label), corrupt }
function parse(content) {
  let data;
  try { data = JSON.parse(content); } catch { return { entries: new Map(), corrupt: true }; }
  if (!isObject(data)) return { entries: new Map(), corrupt: true };
  const all = Object.entries(data);
  const valid = all.filter(([, value]) => typeof value?.label === 'string' && value.label);
  return { entries: new Map(valid.map(([id, value]) => [id, value.label])), corrupt: valid.length !== all.length };
}

// An unreadable store means "no labels", never a page error. Look ids up with Object.hasOwn.
export function readLabels() {
  try {
    return Object.fromEntries(parse(readFileSync(join(storeDir(), FILE), 'utf8')).entries);
  } catch {
    return {};
  }
}

// The real path of a directory that may not exist yet: resolve its nearest existing ancestor.
function realTarget(path) {
  let current = resolve(path);
  const missing = [];
  for (;;) {
    if (statSync(current, { throwIfNoEntry: false }) || dirname(current) === current) {
      return join(realpathSync.native(current), ...missing);
    }
    missing.unshift(basename(current));
    current = dirname(current);
  }
}

function isInsideClaudeHome(dir) {
  const rel = relative(realTarget(claudeHome()), realTarget(dir));
  return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}

function writeEntries(dir, entries, corrupt) {
  const file = join(dir, FILE);
  const stamp = `${process.pid}-${Date.now()}`;
  if (corrupt) copyFileSync(file, `${file}.corrupt-${stamp}`);
  const temp = `${file}.${stamp}.tmp`;
  const data = Object.fromEntries([...entries].map(([id, label]) => [id, { label }]));
  try {
    // "wx" never writes through a file or link that is already there.
    writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' });
    renameSync(temp, file);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

// A blank label removes the entry. → { ok: true } or { ok: false, reason: "too-long" | "write-failed" }
export function saveLabel(id, raw) {
  const label = String(raw ?? '').trim();
  if ([...label].length > MAX_LABEL_LENGTH) return { ok: false, reason: 'too-long' };
  try {
    const dir = storeDir();
    if (isInsideClaudeHome(dir)) return { ok: false, reason: 'write-failed' };
    mkdirSync(dir, { recursive: true });
    const file = join(dir, FILE);
    // An existing file that cannot be read must not be overwritten: the read throws and we stop.
    const current = statSync(file, { throwIfNoEntry: false })
      ? parse(readFileSync(file, 'utf8'))
      : { entries: new Map(), corrupt: false };
    if (label) current.entries.set(id, label);
    else current.entries.delete(id);
    writeEntries(dir, current.entries, current.corrupt);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'write-failed' };
  }
}
