// public/chart-tip.js run against a minimal stand-in for the DOM it touches. It shows that the
// script answers the events; how a real browser raises them is still checked by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { repoRoot } from './helpers.js';

const source = readFileSync(join(repoRoot, 'public', 'chart-tip.js'), 'utf8');
const DATA = { title: 'Sun, Aug 23, 2026', subtitle: '2 sessions.', rows: [{ label: 'alpha', value: '2', mark: 'mark-0' }] };

function node(extra = {}) {
  const listeners = {};
  return {
    listeners,
    children: [],
    className: '',
    textContent: '',
    hidden: false,
    style: {},
    offsetWidth: 100,
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    setAttribute() {},
    getBoundingClientRect: () => ({ left: 0, right: 10, width: 500 }),
    addEventListener(type, listener) { (listeners[type] ??= []).push(listener); },
    fire(type, event = {}) { for (const listener of listeners[type] ?? []) listener(event); },
    ...extra,
  };
}

const textOf = (item) => [item.textContent, ...item.children.map(textOf)].filter(Boolean).join(' ');

// One chart with one column, with the script loaded and the document ready.
function setUp() {
  const column = node({ dataset: { tip: JSON.stringify(DATA) }, querySelector: () => null });
  column.closest = () => column;
  const host = node({ querySelectorAll: () => [column] });
  const document = node({ createElement: () => node(), querySelectorAll: () => [host] });
  runInNewContext(source, { document });
  document.fire('DOMContentLoaded');
  const [tip] = host.children;
  return { column, host, document, tip };
}

for (const [open, close] of [['pointerover', 'pointerleave'], ['focusin', 'focusout']]) {
  test(`the chart tip opens on ${open} with the column data and closes on ${close} (AC-03)`, () => {
    const { column, host, tip } = setUp();
    assert.equal(tip.hidden, true);

    host.fire(open, { target: column });

    assert.equal(tip.hidden, false);
    assert.equal(textOf(tip), 'Sun, Aug 23, 2026 2 sessions. alpha 2');

    host.fire(close);
    assert.equal(tip.hidden, true);
  });
}

test('Escape closes the chart tip (AC-03)', () => {
  const { column, host, document, tip } = setUp();
  host.fire('focusin', { target: column });
  assert.equal(tip.hidden, false);
  document.fire('keydown', { key: 'Escape' });
  assert.equal(tip.hidden, true);
});
