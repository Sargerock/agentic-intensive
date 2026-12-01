// The dashboard page body. Takes ready data from the server and imports nothing from lib/.
// Every value from disk, the label store or the address goes through esc().
import { empty, esc, icon } from './layout.js';

const PERIODS = [7, 30, 90];
// What the "All N" link asks for: the largest limit the address accepts.
const MAX_ROWS = 1000;
const DEFAULTS = { days: 30, project: null, limit: 50, q: '' };
const DERIVED_HINT = 'Derived from the folder name';
// The tooltips are the only thing on the page that needs a script.
export const DASHBOARD_HEAD = '<script src="/chart-tip.js" defer></script>';

const number = (value) => value.toLocaleString('en-US');
const plural = (count, word) => `${number(count)} ${word}${count === 1 ? '' : 's'}`;

// The query string of the known parameters only; defaults are left out.
export function queryString(params, overrides = {}) {
  const merged = { ...params, ...overrides };
  const query = new URLSearchParams();
  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    const value = merged[key] ?? fallback;
    if (value !== fallback) query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

const href = (params, overrides) => esc(`/${queryString(params, overrides)}`);

// A derived path is only a guess, so its asterisk goes wherever it goes: as text for attributes
// and tooltips, as markup on the page.
const projectText = (project, value = project.name) => `${value}${project.derived ? '*' : ''}`;
const derivedMark = (project) => (project.derived ? `<span class="derived" title="${DERIVED_HINT}">*</span>` : '');
export const projectNameHtml = (project) => `${esc(project.name)}${derivedMark(project)}`;
const markClass = (project) => (project.mark === null ? 'mark-other' : `mark-${project.mark}`);
const mark = (className) => `<span class="mark ${className}"></span>`;

function projectCell(project, params) {
  // A derived name already is the whole path.
  const path = project.derived ? '' : `<span class="project-path" title="${esc(project.path)}">${esc(project.path)}</span>`;
  return `<a class="project" href="${href(params, { project: project.dir })}">${mark(markClass(project))}<span class="project-name">${projectNameHtml(project)}</span>${path}</a>`;
}

const note = (message, attributes = '') => `<p class="note"${attributes}>${esc(message)}</p>`;
const unreadableProjectsNote = (count) => (count ? note(`Projects that could not be read: ${number(count)}.`) : '');

function notes({ notes: messages, unreadable }) {
  const sessions = unreadable.sessions
    ? note(`Session files that could not be read: ${number(unreadable.sessions)}. They stay in the list but are not counted in the numbers.`)
    : '';
  return messages.map((message) => note(message)).join('') + unreadableProjectsNote(unreadable.projects) + sessions;
}

function periodSwitch(params) {
  const links = PERIODS.map((days) => {
    const current = days === params.days ? ' aria-current="true"' : '';
    return `<a href="${href(params, { days })}"${current}>${days} days</a>`;
  }).join('');
  return `<div class="toolbar"><span class="control"><span class="label">Period</span><span class="segmented">${links}</span></span></div>`;
}

function filterLine({ filter, params }) {
  if (!filter) return '';
  return `<p class="sub filter">Showing only ${mark(markClass(filter))} <strong>${projectNameHtml(filter)}</strong> · <a href="${href(params, { project: null })}">Show all projects</a></p>`;
}

function statStrip(totals) {
  const stats = [
    ['sessions', 'Sessions', totals.sessions],
    ['calendar', 'Active days', totals.activeDays],
    ['turns', 'Turns', totals.turns],
    ['tokens', 'Tokens', totals.tokens],
  ];
  return `<div class="stats">${stats.map(([name, label, value]) =>
    `<div class="stat"><span class="stat-value">${number(value)}</span><span class="stat-label">${icon(name)}${label}</span></div>`).join('')}</div>`;
}

// The four largest models keep their own hue step; the rest are folded into one "other" entry.
function foldModels(models) {
  const top = models.filter((m) => m.step !== null).map((m) => ({ ...m, name: m.model, className: `model-${m.step}` }));
  const rest = models.filter((m) => m.step === null);
  if (rest.length === 0) return top;
  const sum = (key) => rest.reduce((total, m) => total + m[key], 0);
  return [...top, {
    name: `other (${plural(rest.length, 'model')})`,
    title: rest.map((m) => m.model).join(', '),
    tokens: sum('tokens'), turns: sum('turns'), share: sum('share'),
    className: 'model-other',
  }];
}

const BAR_WIDTH = 1000;
const round = (value) => Math.round(value * 100) / 100;
const percent = (share) => (share > 0 && share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`);

function shareBar(entries) {
  let x = 0;
  const segments = entries.map((entry) => {
    const width = entry.share * BAR_WIDTH;
    const rect = `<rect class="${entry.className}" x="${round(x)}" y="0" width="${round(width)}" height="8"><title>${esc(`${entry.name}: ${percent(entry.share)}`)}</title></rect>`;
    x += width;
    return rect;
  }).join('');
  return `<svg class="models-bar" viewBox="0 0 ${BAR_WIDTH} 8" preserveAspectRatio="none" role="img" aria-label="Share of tokens by model">${segments}</svg>`;
}

function modelsPanel(models) {
  const entries = foldModels(models);
  const rows = entries.map((entry) => {
    const title = entry.title ? ` title="${esc(entry.title)}"` : '';
    return `<li>${mark(entry.className)}<span class="model-name"${title}>${esc(entry.name)}</span> <span class="num">${esc(percent(entry.share))}</span> <span class="dim">${plural(entry.tokens, 'token')}, ${plural(entry.turns, 'turn')}</span></li>`;
  }).join('');
  const body = entries.length ? `${shareBar(entries)}<ul class="models">${rows}</ul>` : empty('No model turns in this period.');
  return `<section class="panel" id="models"><h2>${icon('model')}Models</h2>${body}</section>`;
}

const SPARK_WIDTH = 160;
const SPARK_HEIGHT = 22;

function sparkline(project, days) {
  const max = Math.max(1, ...project.spark);
  const slot = SPARK_WIDTH / days;
  const last = project.spark.findLastIndex((count) => count > 0);
  const bars = project.spark.map((count, i) => {
    const height = count ? Math.max(2, (count / max) * SPARK_HEIGHT) : 1;
    const hot = i === last ? ' class="hot"' : '';
    return `<rect${hot} x="${round(i * slot)}" y="${round(SPARK_HEIGHT - height)}" width="${round(slot * 0.75)}" height="${round(height)}"></rect>`;
  }).join('');
  const label = esc(`${projectText(project)}: sessions per day over ${days} days, at most ${max} in a day`);
  return `<svg class="spark" viewBox="0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}" preserveAspectRatio="none" role="img" aria-label="${label}"><title>${label}</title>${bars}</svg>`;
}

const PLOT = { width: 520, height: 180, top: 18, bottom: 160 };
const MAX_BAR = 24;
const GAP = 2;
const AXIS_LABELS = 5;
const SESSIONS_HINT = 'A session counts on each active day, so the bars can add up to more than the total above.';

// Noon keeps the calendar date whatever the zone does around midnight.
function formatDay(date, options) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, 12).toLocaleDateString('en-US', options);
}
const longDay = (date) => formatDay(date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const shortDay = (date) => formatDay(date, { month: 'short', day: 'numeric' });

// column: { date, segments: [{ className, value }] bottom-up, subtitle, rows: [{ label, value, mark }] }
function chartColumn(column, i, slot, max) {
  const x = round(i * slot);
  const width = round(Math.max(1, Math.min(MAX_BAR, slot - GAP)));
  const barX = round(i * slot + (slot - width) / 2);
  let base = PLOT.bottom;
  const bars = column.segments.filter((segment) => segment.value > 0).map(({ className, value }) => {
    const full = (value / max) * (PLOT.bottom - PLOT.top);
    // The gap is cut out of the segment itself, so the stack still ends at its true height.
    const gap = base === PLOT.bottom ? 0 : Math.min(GAP, Math.max(0, full - 1));
    const height = Math.max(1, full - gap);
    const y = base - gap - height;
    base = y;
    return `<rect class="${className}" x="${barX}" y="${round(y)}" width="${width}" height="${round(height)}"></rect>`;
  }).join('');

  const tip = { title: longDay(column.date), subtitle: column.subtitle, rows: column.rows };
  const parts = column.rows.map((row) => `${row.label} ${row.value}`).join(', ');
  const label = `${tip.title}: ${tip.subtitle}${parts ? ` (${parts})` : ''}`;
  return `<g class="col" tabindex="0" role="img" data-tip="${esc(JSON.stringify(tip))}"><title>${esc(label)}</title><rect class="hit" x="${x}" y="${PLOT.top}" width="${round(slot)}" height="${PLOT.bottom - PLOT.top}"></rect>${bars}</g>`;
}

function chart({ id, heading, hint, columns, legend }) {
  const heights = columns.map((column) => column.segments.reduce((total, s) => total + s.value, 0));
  const max = Math.max(...heights);
  const slot = PLOT.width / columns.length;
  const step = Math.max(1, (columns.length - 1) / (AXIS_LABELS - 1));
  const labelled = [...new Set(Array.from({ length: AXIS_LABELS }, (_, i) => Math.min(columns.length - 1, Math.round(i * step))))];
  const dates = labelled.map((i) => {
    const anchor = i === 0 ? 'start' : i === columns.length - 1 ? 'end' : 'middle';
    const x = i === 0 ? 0 : i === columns.length - 1 ? PLOT.width : round((i + 0.5) * slot);
    return `<text x="${x}" y="${PLOT.height - 4}" text-anchor="${anchor}">${shortDay(columns[i].date)}</text>`;
  }).join('');

  return `<section class="panel" id="${id}"><h2>${icon('chart')}${heading}</h2>
<p class="chart-note dim">${hint}</p>
<div class="chart-host"><svg class="chart" viewBox="0 0 ${PLOT.width} ${PLOT.height}" role="group" aria-label="${heading}">
<line class="grid" x1="0" x2="${PLOT.width}" y1="${PLOT.top}" y2="${PLOT.top}"></line>
<text x="0" y="${PLOT.top - 5}">${number(max)}</text>
<line class="axis" x1="0" x2="${PLOT.width}" y1="${PLOT.bottom}" y2="${PLOT.bottom}"></line>
${columns.map((column, i) => chartColumn(column, i, slot, max || 1)).join('')}
${dates}
</svg></div>
<div class="legend">${legend}</div></section>`;
}

// Marked projects get a segment and a legend entry each, in rank order; the rest share one.
function sessionsChart({ daily, projects, params }) {
  const byDir = new Map(projects.map((p) => [p.dir, p]));
  const rank = (project) => project.mark ?? Number.MAX_SAFE_INTEGER;
  const columns = daily.map(({ date, sessions }) => {
    const parts = sessions.map(({ projectDir, count }) => ({ project: byDir.get(projectDir), count }))
      .sort((a, b) => rank(a.project) - rank(b.project));
    const others = parts.filter((p) => p.project.mark === null).reduce((total, p) => total + p.count, 0);
    return {
      date,
      segments: [
        ...parts.filter((p) => p.project.mark !== null).map((p) => ({ className: `seg-${p.project.mark}`, value: p.count })),
        { className: 'seg-other', value: others },
      ],
      subtitle: `${plural(parts.reduce((total, p) => total + p.count, 0), 'session')}. ${SESSIONS_HINT}`,
      rows: parts.map(({ project, count }) => ({ label: projectText(project), value: number(count), mark: markClass(project) })),
    };
  });

  const legendItem = (className, name, link) => `<a class="legend-item" href="${link}">${mark(className)}${name}</a>`;
  const marked = projects.filter((p) => p.mark !== null).sort((a, b) => a.mark - b.mark)
    .map((p) => legendItem(markClass(p), projectNameHtml(p), href(params, { project: p.dir })));
  const other = projects.some((p) => p.mark === null) ? [`<span class="legend-item">${mark('mark-other')}Other projects</span>`] : [];

  return chart({ id: 'chart-sessions', heading: 'Sessions per day', hint: SESSIONS_HINT, columns, legend: [...marked, ...other].join('') });
}

const TOKEN_TYPES = [
  { key: 'input', label: 'Input', short: 'in' },
  { key: 'output', label: 'Output', short: 'out' },
  { key: 'cache', label: 'Cache', short: 'cache' },
];

function tokensChart({ daily }) {
  const columns = daily.map((day) => ({
    date: day.date,
    segments: TOKEN_TYPES.map(({ key, short }) => ({ className: `seg-${short}`, value: day[key] })),
    subtitle: `${plural(day.input + day.output, 'token')} without cache. The bar also includes cache, so it is taller than this total.`,
    rows: TOKEN_TYPES.map(({ key, label, short }) => ({ label, value: number(day[key]), mark: `swatch-${short}` })),
  }));
  const legend = TOKEN_TYPES.map(({ label, short }) => `<span class="legend-item">${mark(`swatch-${short}`)}${label}</span>`).join('');
  return chart({ id: 'chart-tokens', heading: 'Tokens per day', hint: 'Bars include cache, so they are taller than the token totals, which leave it out.', columns, legend });
}

function table(headers, rows) {
  const head = headers.map(([label, className]) => `<th${className ? ` class="${className}"` : ''}>${label}</th>`).join('');
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function projectsPanel({ projects, params }) {
  const rows = projects.map((project) => `<tr>
<td data-label="Project">${projectCell(project, params)}</td>
<td class="num" data-label="Sessions">${number(project.sessions)}</td>
<td class="num" data-label="Tokens">${number(project.tokens)}</td>
<td class="spark-cell" data-label="Activity">${sparkline(project, params.days)}</td>
</tr>`);
  const body = rows.length
    ? table([['Project'], ['Sessions', 'num'], ['Tokens', 'num'], ['Activity']], rows)
    : empty('No project activity in this period.');
  return `<section class="panel" id="projects"><h2>${icon('project')}Projects</h2>${body}</section>`;
}

// Size and time are null when the file's metadata cannot be read.
function formatSize(bytes) {
  if (bytes === null) return 'unknown';
  if (bytes < 1024) return `${bytes} B`;
  const [value, unit] = bytes < 1024 * 1024 ? [bytes / 1024, 'KB'] : [bytes / (1024 * 1024), 'MB'];
  return `${value.toFixed(1)} ${unit}`;
}

// The machine's local date and time.
function formatTime(ms) {
  if (ms === null) return 'unknown';
  const date = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const SHORT_ID = 8;

export function titleHtml({ title, titleKind, id }) {
  if (titleKind === 'own') return `<span class="title named" title="Named by you">${esc(title)}</span>`;
  if (titleKind === 'agent') return `<span class="title">${esc(title)}</span>`;
  return `<span class="untitled">${esc(title)}</span> · <code title="${esc(id)}">${esc(id.slice(0, SHORT_ID))}</code>`;
}

function sessionRow(row, params) {
  const rename = esc(`/sessions/${encodeURIComponent(row.id)}/rename${queryString(params)}`);
  return `<tr>
<td data-label="Session">${titleHtml(row)} <a class="rename-link" href="${rename}" aria-label="${esc(`Rename ${row.title}`)}">Rename</a></td>
<td data-label="Project">${projectCell(row.project, params)}</td>
<td class="num" data-label="Size">${formatSize(row.size)}</td>
<td class="num when" data-label="Changed">${formatTime(row.mtimeMs)}</td>
</tr>`;
}

// A plain GET form, so the search term lives in the address like every other choice.
function searchForm(params) {
  const hidden = [...new URLSearchParams(queryString(params, { q: '' }))]
    .map(([name, value]) => `<input type="hidden" name="${name}" value="${esc(value)}">`).join('');
  const clear = params.q ? `<a class="clear" href="${href(params, { q: '' })}">Clear</a>` : '';
  return `<form class="search" method="get" action="/" role="search">${hidden}<input type="search" name="q" value="${esc(params.q)}" aria-label="Search sessions" placeholder="Title, project or id"><button type="submit">${icon('search')}Search</button>${clear}</form>`;
}

function sessionsPanel({ list, params }) {
  const { rows, matched, total, limit } = list;
  const counter = matched > rows.length ? `${number(rows.length)} of ${number(matched)}` : number(matched);
  const all = matched > rows.length && limit < MAX_ROWS
    ? `<span class="segmented"><a href="${href(params, { limit: MAX_ROWS })}">All ${number(matched)}</a></span>`
    : '';
  let body;
  if (rows.length) {
    body = table([['Session'], ['Project'], ['Size', 'num'], ['Changed', 'num']], rows.map((row) => sessionRow(row, params)));
  } else if (total) {
    body = `${empty('Nothing found.')}<p><a href="${href(params, { q: '' })}">Clear the search</a></p>`;
  } else {
    body = empty('No sessions in this project.');
  }
  return `<section class="panel" id="sessions"><div class="panel-head"><h2>${icon('sessions')}Sessions<span class="dim">${counter}</span></h2>${searchForm(params)}${all}</div>${body}</section>`;
}

const hasDerived = ({ filter, projects, list }) => [filter, ...projects, ...list.rows.map((row) => row.project)].some((project) => project?.derived);

export function renderDashboard(model) {
  const footnote = hasDerived(model)
    ? '<p class="dim footnote">* path derived from the folder name; the journals do not record the working directory.</p>'
    : '';
  return [
    '<h1>Dashboard</h1>',
    `<p class="sub">Activity over the last ${model.params.days} days. Tokens are input plus output, without cache.</p>`,
    periodSwitch(model.params),
    notes(model),
    filterLine(model),
    statStrip(model.totals),
    modelsPanel(model.models),
    `<div class="charts">${sessionsChart(model)}${tokensChart(model)}</div>`,
    projectsPanel(model),
    sessionsPanel(model),
    footnote,
  ].join('\n');
}

// What replaces the whole dashboard when there is nothing to show or nothing can be read.
export function renderState(state, { home, unreadableProjects = 0 }) {
  const message = state === 'unreadable'
    ? note(`Could not read ${home}. Check that it is a directory you have access to.`, ' role="alert"')
    : empty(`There are no sessions yet in ${home}.`);
  return `<h1>Dashboard</h1>\n${unreadableProjectsNote(unreadableProjects)}${message}`;
}
