// Text contrast of the color tokens in both themes, at least 4.5:1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './helpers.js';

const css = readFileSync(join(repoRoot, 'public', 'style.css'), 'utf8');
const block = (opening) => {
  const start = css.indexOf(opening);
  assert.ok(start >= 0, opening);
  return css.slice(start, css.indexOf('\n}', start));
};
const declared = (text) => Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

const light = declared(block(':root {'));
const darkValues = declared(block(':root[data-theme="dark"],'));
const dark = { ...light, ...darkValues, ...declared(block(':root[data-theme="dark"] {\n  --bg')) };

const resolve = (theme, name) => {
  const value = theme[name];
  assert.ok(value, `${name} is declared`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference ? resolve(theme, reference[1]) : value;
};
const luminance = (hex) => {
  const full = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

const pairs = [
  ...['--text', '--text-soft', '--muted'].flatMap((fg) => ['--bg', '--surface', '--surface-sunken', '--accent-tint'].map((bg) => [fg, bg])),
  ['--on-accent', '--accent'],
  ['--on-accent', '--accent-strong'],
];

for (const [name, theme] of [['light', light], ['dark', dark]]) {
  test(`${name} theme: text tokens reach 4.5:1`, () => {
    const low = pairs.map(([fg, bg]) => [fg, bg, ratio(resolve(theme, fg), resolve(theme, bg))])
      .filter(([, , value]) => value < 4.5)
      .map(([fg, bg, value]) => `${fg} on ${bg}: ${value.toFixed(2)}`);
    assert.deepEqual(low, []);
  });
}

test('the dark theme picked by the system carries the same values as the chosen one', () => {
  const system = declared(block('@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n    --bg'));
  const chosen = declared(block(':root[data-theme="dark"] {\n  --bg'));
  assert.deepEqual(system, chosen);
});

test('buttons on the accent take their text color from the token', () => {
  assert.doesNotMatch(css, /(?<![-\w])color: #fff/);
});
