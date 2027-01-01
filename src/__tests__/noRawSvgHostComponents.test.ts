/**
 * Regression guard for the runtime crash:
 *
 *   Invariant Violation: View config getter callback for component `circle`
 *   must be a function (received `undefined`).
 *
 * Lowercase JSX tags such as `<svg>` / `<circle>` are host components, not React Native
 * components. React Native has no view config for them, so rendering one throws. Every SVG
 * must come from `react-native-svg` (`Svg`, `Circle`, `Path`, …), which is what this test
 * enforces across the whole app source.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const RAW_TAGS = [
  'svg',
  'circle',
  'ellipse',
  'line',
  'path',
  'polygon',
  'polyline',
  'rect',
  'g',
  'defs',
  'stop',
  'linearGradient',
  'radialGradient',
  'clipPath',
  'mask',
  'pattern',
  'use',
  'text',
  'tspan',
];

const SRC_DIR = join(__dirname, '..');
const RAW_TAG_RE = new RegExp(`<(${RAW_TAGS.join('|')})(?=[\\s/>])`, 'g');

/** Drop comments so documentation mentioning `<svg>` never trips the guard. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => (line.trimStart().startsWith('//') ? '' : line))
    .join('\n');
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      return entry === '__tests__' ? [] : sourceFiles(full);
    }
    return /\.(ts|tsx)$/.test(entry) ? [full] : [];
  });
}

describe('SVG usage', () => {
  it('never renders lowercase SVG host tags', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(SRC_DIR)) {
      const contents = stripComments(readFileSync(file, 'utf8'));
      for (const match of contents.matchAll(RAW_TAG_RE)) {
        const line = contents.slice(0, match.index).split('\n').length;
        offenders.push(`${file.replace(SRC_DIR, 'src')}:${line} <${match[1]}>`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('imports SVG primitives from react-native-svg when a file renders SVG', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(SRC_DIR)) {
      const contents = stripComments(readFileSync(file, 'utf8'));
      const rendersSvg = /<(Svg|Circle|Path|Rect|Line|G)\b/.test(contents);
      const importsSvg = /from 'react-native-svg'/.test(contents);
      if (rendersSvg && !importsSvg) offenders.push(file.replace(SRC_DIR, 'src'));
    }
    expect(offenders).toEqual([]);
  });
});
