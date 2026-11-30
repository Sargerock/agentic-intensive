// The dashboard page body. Takes ready data from the server and imports nothing from lib/.
// Every value from disk, the label store or the address goes through esc().
import { empty, esc, icon } from './layout.js';

const PERIODS = [7, 30, 90];
const DEFAULTS = { days: 30, project: null, limit: 50, q: '' };
const DERIVED_HINT = 'Derived from the folder name';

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
const projectNameHtml = (project) => `${esc(project.name)}${derivedMark(project)}`;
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

const hasDerived = ({ filter, projects }) => [filter, ...projects].some((project) => project?.derived);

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
    projectsPanel(model),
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
