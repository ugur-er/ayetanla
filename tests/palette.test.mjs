import { test } from 'node:test';
import assert from 'node:assert/strict';
import { darkColors, lightColors } from '../src/palette.ts';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Uygulamada gerçekten üst üste gelen yazı/zemin çiftleri (WCAG AA: 4,5). */
const TEXT_PAIRS = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'surfaceAlt'],
  ['textMuted', 'bg'],
  ['textMuted', 'surface'],
  ['textMuted', 'surfaceAlt'],
  ['onPrimary', 'primary'],
  ['primary', 'bg'],
  ['primary', 'surface'],
  ['primary', 'primarySoft'],
  ['warning', 'warningSoft'],
  ['dangerStrong', 'dangerSoft'],
  ['danger', 'surface'],
  ['success', 'successSoft'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['accent', 'surfaceAlt'],
  ['line', 'surface'],
  ['line', 'primarySoft'],
  ['line', 'warningSoft'],
  ['primary', 'accentSoft'],
  ['textMuted', 'accentSoft'],
];

for (const [name, colors] of [
  ['light', lightColors],
  ['dark', darkColors],
]) {
  test(`${name} palette keeps text readable (contrast >= 4.5)`, () => {
    const low = TEXT_PAIRS.map(([fg, bg]) => [`${fg}/${bg}`, contrast(colors[fg], colors[bg])]).filter(
      ([, ratio]) => ratio < 4.5,
    );
    assert.deepEqual(low, []);
  });
}

test('the palette is the chosen blue and warm yellow', () => {
  assert.equal(lightColors.primary, '#2563EB');
  assert.equal(lightColors.bg, '#F5F8FF');
  assert.equal(darkColors.primary, '#7FAAFF');
  assert.equal(darkColors.bg, '#0E1526');
});

test('a correct answer does not share the primary blue', () => {
  assert.notEqual(lightColors.success, lightColors.primary);
  assert.notEqual(darkColors.success, darkColors.primary);
});

test('both palettes define the same tokens', () => {
  assert.deepEqual(Object.keys(darkColors).sort(), Object.keys(lightColors).sort());
});
