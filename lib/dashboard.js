// Turns the scan, journal summaries, own labels and address parameters into the dashboard's data.
// Pure: it never touches the disk, and the current time is an argument.

const PERIODS = [7, 30, 90];
const DEFAULT_DAYS = 30;
const PROJECT_COLORS = 6;
const MODEL_STEPS = 4;
const UNKNOWN_MODEL = 'unknown model';

export const NOTES = {
  days: 'The period must be 7, 30 or 90 days, so 30 days are shown.',
  project: 'No such project was found, so the project filter is not applied.',
};

// A repeated parameter arrives as an array and matches nothing.
function readParams(query, scan) {
  const notes = [];

  let days = DEFAULT_DAYS;
  if (query.days !== undefined) {
    const chosen = PERIODS.find((period) => query.days === String(period));
    if (chosen) days = chosen;
    else notes.push(NOTES.days);
  }

  // The value is only ever compared with scanned names, never joined into a path.
  let project = null;
  if (query.project !== undefined) {
    if (scan.projects.some((p) => p.dir === query.project)) project = query.project;
    else notes.push(NOTES.project);
  }

  return { params: { days, project }, notes };
}

// The last `count` calendar days ending today. Noon keeps a daylight saving change from moving a date.
function periodDates(now, count) {
  const pad = (n) => String(n).padStart(2, '0');
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - i), 12);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  });
}

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// The project directory name loses which "-" was a separator, so the result is only a guess.
function derivePath(dir) {
  const drive = /^([A-Za-z])--(.*)$/.exec(dir);
  return drive ? `${drive[1]}:\\${drive[2].replaceAll('-', '\\')}` : dir.replaceAll('-', '/');
}

// The one source of a project's name for every place on the page.
function nameProject(dir, freshestFirst, summaries) {
  const cwd = freshestFirst.map((s) => summaries.get(s.path)?.cwd).find(Boolean);
  if (!cwd) {
    const path = derivePath(dir);
    return { name: path, path, derived: true };
  }
  return { name: cwd.split(/[\\/]+/).filter(Boolean).at(-1) ?? cwd, path: cwd, derived: false };
}

const newestFirst = (a, b) => b.mtimeMs - a.mtimeMs || byText(a.id, b.id) || byText(a.projectDir, b.projectDir);

// → Map(dir → { dir, name, path, derived, mark }) for every scanned project. The color mark is the
// rank by session files of all time (ADR-0005), so it does not change with the period or filter.
function describeProjects(scan, summaries) {
  const byDir = new Map(scan.projects.map((p) => [p.dir, []]));
  for (const session of [...scan.sessions].sort(newestFirst)) byDir.get(session.projectDir).push(session);

  const ranked = [...byDir]
    .filter(([, sessions]) => sessions.length > 0)
    .sort(([a, x], [b, y]) => y.length - x.length || byText(a, b))
    .slice(0, PROJECT_COLORS);
  const marks = new Map(ranked.map(([dir], rank) => [dir, rank]));

  return new Map([...byDir].map(([dir, sessions]) =>
    [dir, { dir, ...nameProject(dir, sessions, summaries), mark: marks.get(dir) ?? null }]));
}

// → { totals, daily, projects, models } for the given sessions over the given dates.
function aggregate(sessions, summaries, dates) {
  const days = new Map(dates.map((date) => [date, { perProject: new Map(), input: 0, output: 0, cache: 0 }]));
  const active = new Set();
  const totals = { sessions: 0, activeDays: 0, turns: 0, tokens: 0 };
  const projects = new Map();
  const models = new Map();

  for (const session of sessions) {
    let counted = false;
    let tokens = 0;
    for (const [date, used] of Object.entries(summaries.get(session.path)?.days ?? {})) {
      const day = days.get(date);
      if (!day) continue;
      counted = true;
      active.add(date);
      day.perProject.set(session.projectDir, (day.perProject.get(session.projectDir) ?? 0) + 1);
      for (const [name, counts] of Object.entries(used)) {
        day.input += counts.input;
        day.output += counts.output;
        day.cache += counts.cache;
        totals.turns += counts.turns;
        tokens += counts.input + counts.output;
        const label = name || UNKNOWN_MODEL;
        const model = models.get(label) ?? { model: label, tokens: 0, turns: 0 };
        model.tokens += counts.input + counts.output;
        model.turns += counts.turns;
        models.set(label, model);
      }
    }
    if (!counted) continue;
    totals.sessions += 1;
    totals.tokens += tokens;
    const project = projects.get(session.projectDir) ?? { sessions: 0, tokens: 0 };
    project.sessions += 1;
    project.tokens += tokens;
    projects.set(session.projectDir, project);
  }
  totals.activeDays = active.size;

  const daily = [...days].map(([date, { perProject, input, output, cache }]) => ({
    date,
    sessions: [...perProject].sort(([a], [b]) => byText(a, b)).map(([projectDir, count]) => ({ projectDir, count })),
    input,
    output,
    cache,
  }));
  const spark = (dir) => daily.map((day) => day.sessions.find((s) => s.projectDir === dir)?.count ?? 0);
  return {
    totals,
    daily,
    projects: [...projects]
      .sort(([a, x], [b, y]) => y.sessions - x.sessions || y.tokens - x.tokens || byText(a, b))
      .map(([dir, numbers]) => ({ dir, ...numbers, spark: spark(dir) })),
    models: [...models.values()]
      .sort((a, b) => b.tokens - a.tokens || byText(a.model, b.model))
      .map((model, rank) => ({
        ...model,
        share: totals.tokens ? model.tokens / totals.tokens : 0,
        step: rank < MODEL_STEPS ? rank : null,
      })),
  };
}

export function buildDashboard({ scan, summaries, query, now }) {
  const { params, notes } = readParams(query, scan);
  const selected = params.project === null ? scan.sessions : scan.sessions.filter((s) => s.projectDir === params.project);
  const described = describeProjects(scan, summaries);
  const { totals, daily, projects, models } = aggregate(selected, summaries, periodDates(now, params.days));

  return {
    params,
    notes,
    unreadable: {
      projects: scan.unreadableProjects,
      sessions: selected.filter((s) => !summaries.get(s.path)).length,
    },
    filter: params.project === null ? null : described.get(params.project),
    totals,
    daily,
    projects: projects.map((project) => ({ ...described.get(project.dir), ...project })),
    models,
  };
}
