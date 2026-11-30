// Turns the scan, journal summaries, own labels and address parameters into the dashboard's data.
// Pure: it never touches the disk, and the current time is an argument.

const PERIODS = [7, 30, 90];
const DEFAULT_DAYS = 30;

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

// → { totals, daily } for the given sessions over the given dates.
function aggregate(sessions, summaries, dates) {
  const days = new Map(dates.map((date) => [date, { perProject: new Map(), input: 0, output: 0, cache: 0 }]));
  const active = new Set();
  const totals = { sessions: 0, activeDays: 0, turns: 0, tokens: 0 };

  for (const session of sessions) {
    let counted = false;
    for (const [date, models] of Object.entries(summaries.get(session.path)?.days ?? {})) {
      const day = days.get(date);
      if (!day) continue;
      counted = true;
      active.add(date);
      day.perProject.set(session.projectDir, (day.perProject.get(session.projectDir) ?? 0) + 1);
      for (const used of Object.values(models)) {
        day.input += used.input;
        day.output += used.output;
        day.cache += used.cache;
        totals.turns += used.turns;
        totals.tokens += used.input + used.output;
      }
    }
    if (counted) totals.sessions += 1;
  }
  totals.activeDays = active.size;

  const daily = [...days].map(([date, { perProject, input, output, cache }]) => ({
    date,
    sessions: [...perProject].sort(([a], [b]) => byText(a, b)).map(([projectDir, count]) => ({ projectDir, count })),
    input,
    output,
    cache,
  }));
  return { totals, daily };
}

export function buildDashboard({ scan, summaries, query, now }) {
  const { params, notes } = readParams(query, scan);
  const selected = params.project === null ? scan.sessions : scan.sessions.filter((s) => s.projectDir === params.project);
  const { totals, daily } = aggregate(selected, summaries, periodDates(now, params.days));

  return {
    params,
    notes,
    unreadable: {
      projects: scan.unreadableProjects,
      sessions: selected.filter((s) => !summaries.get(s.path)).length,
    },
    totals,
    daily,
  };
}
