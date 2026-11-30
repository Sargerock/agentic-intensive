// The page where a session gets or loses its own name. Takes ready data from the server.
import { esc, icon } from './layout.js';
import { projectNameHtml, titleHtml } from './session-index.js';

const heading = '<h1>Rename session</h1>';
const backLink = (back) => `<a href="${esc(back)}">Back to the dashboard</a>`;

// session: { id, title, titleKind, project }; value is what the field starts with.
export function renderRename({ session, value, error = '', action, back }) {
  const explanation = error ? `<p class="note" role="alert">${esc(error)}</p>` : '';
  return `${heading}
${explanation}
<form class="rename" method="post" action="${esc(action)}">
<label for="label">Your name for this session, up to 120 characters. Leave it empty to remove it.</label>
<input type="text" id="label" name="label" value="${esc(value)}" autocomplete="off">
<div class="actions"><button type="submit">${icon('pencil')}Save</button>${backLink(back)}</div>
</form>
<dl class="facts">
<dt>Shown as</dt><dd>${titleHtml(session)}</dd>
<dt>Project</dt><dd>${projectNameHtml(session.project)}</dd>
<dt>Session id</dt><dd><code>${esc(session.id)}</code></dd>
</dl>`;
}

export function renderSessionNotFound({ back }) {
  return `${heading}
<p class="note" role="alert">Session not found. Its file is no longer in the agent's home directory.</p>
<p>${backLink(back)}</p>`;
}
