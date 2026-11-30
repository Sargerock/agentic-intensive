// In-memory input for buildDashboard: what the scan, the journal memo and the label store would give.
export const counts = (turns = 1, input = 0, output = 0, cache = 0) => ({ turns, input, output, cache });

// Each spec: { id, project, mtime, size, cwd, aiTitle, days: { date: { model: counts } }, unreadable }
export function dashboardInput(specs, { query = {}, labels = {}, now = new Date(2026, 7, 23, 15), projects = [], unreadableProjects = 0 } = {}) {
  const sessions = [];
  const summaries = new Map();
  for (const spec of specs) {
    const { id, project = '-p', mtime = 0, size = 1, cwd = null, aiTitle = null, days = {}, unreadable = false } = spec;
    const path = `/projects/${project}/${id}.jsonl`;
    sessions.push({ id, projectDir: project, path, size, mtimeMs: mtime });
    summaries.set(path, unreadable ? null : { cwd, aiTitle, days });
  }
  const dirs = [...new Set([...projects, ...sessions.map((s) => s.projectDir)])];
  const scan = { state: 'ok', projects: dirs.map((dir) => ({ dir })), sessions, unreadableProjects };
  return { scan, summaries, labels, query, now };
}
