#!/usr/bin/env node
/**
 * Renders every heritage scene to a standalone .svg file for visual QA.
 *
 * The app draws these scenes with react-native-svg; this script re-serialises the same
 * geometry (from `src/components/visuals/heritageArt.ts`) as plain SVG, so artwork can be
 * reviewed in any browser or image viewer without running the app.
 *
 * Usage:
 *   npx tsc src/components/visuals/heritageArt.ts --ignoreConfig \
 *     --outDir /tmp/heritage --target es2020 --module commonjs --skipLibCheck
 *   node scripts/preview-heritage.cjs /tmp/heritage/heritageArt.js [outDir]
 *
 * Output: <outDir>/heritage-<variant>.svg plus <outDir>/heritage-sheet.svg (all scenes).
 */

const fs = require('fs');
const path = require('path');

const artPath = process.argv[2];
const outDir = process.argv[3] || '/tmp/heritage-preview';

if (!artPath) {
  console.error('Usage: node scripts/preview-heritage.cjs <compiled heritageArt.js> [outDir]');
  process.exit(1);
}

const { buildScene, HERITAGE_VARIANTS } = require(path.resolve(artPath));

function shapeSvg(shape) {
  const fill = shape.gradient ? `url(#${shape.gradient})` : shape.fill || 'none';
  const opacity = shape.opacity === undefined ? '' : ` opacity="${shape.opacity}"`;
  const transform = shape.rotate
    ? ` transform="rotate(${shape.rotate[0]} ${shape.rotate[1]} ${shape.rotate[2]})"`
    : '';
  const stroke = shape.stroke ? ` stroke="${shape.stroke}"` : '';
  const strokeWidth = shape.strokeWidth ? ` stroke-width="${shape.strokeWidth}"` : '';
  const dash = shape.dash ? ` stroke-dasharray="${shape.dash}"` : '';

  switch (shape.type) {
    case 'rect':
      return `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}"${
        shape.rx ? ` rx="${shape.rx}"` : ''
      } fill="${fill}"${stroke}${strokeWidth}${opacity}${transform}/>`;
    case 'circle':
      return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="${fill}"${stroke}${strokeWidth}${dash}${opacity}${transform}/>`;
    case 'ellipse':
      return `<ellipse cx="${shape.cx}" cy="${shape.cy}" rx="${shape.rx}" ry="${shape.ry}" fill="${fill}"${stroke}${strokeWidth}${opacity}${transform}/>`;
    case 'path':
      return `<path d="${shape.d}" fill="${fill}"${stroke}${strokeWidth}${opacity}${transform}/>`;
    case 'polygon':
      return `<polygon points="${shape.points}" fill="${fill}"${opacity}${transform}/>`;
    case 'line':
      return `<line x1="${shape.x1}" y1="${shape.y1}" x2="${shape.x2}" y2="${shape.y2}" stroke="${shape.stroke}" stroke-width="${
        shape.strokeWidth || 1
      }"${opacity}/>`;
    default:
      return '';
  }
}

function defsSvg(scene) {
  return scene.gradients
    .map(
      (gradient) =>
        `<linearGradient id="${gradient.id}" x1="${gradient.x1 ?? 0}" y1="${gradient.y1 ?? 0}" x2="${
          gradient.x2 ?? 1
        }" y2="${gradient.y2 ?? 1}">` +
        gradient.stops
          .map((stop) => `<stop offset="${stop.offset}" stop-color="${stop.color}" stop-opacity="${stop.opacity ?? 1}"/>`)
          .join('') +
        '</linearGradient>',
    )
    .join('');
}

/** `height` mimics a hero at phone width, so cropping can be reviewed too. */
function sceneSvg(variant, height) {
  const scene = buildScene(variant);
  if (!height) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="440" viewBox="0 0 360 220"><defs>${defsSvg(
      scene,
    )}</defs>${scene.shapes.map(shapeSvg).join('')}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="${height}" viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice"><defs>${defsSvg(
    scene,
  )}</defs>${scene.shapes.map(shapeSvg).join('')}</svg>`;
}

fs.mkdirSync(outDir, { recursive: true });

HERITAGE_VARIANTS.forEach((variant) => {
  fs.writeFileSync(path.join(outDir, `heritage-${variant}.svg`), sceneSvg(variant));
});

const glyph = (variant) => sceneSvg(variant).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const columns = 2;
const gap = 10;
const rows = Math.ceil(HERITAGE_VARIANTS.length / columns);
const width = columns * 360 + (columns - 1) * gap;
const height = rows * 220 + (rows - 1) * gap;
const cells = HERITAGE_VARIANTS.map((variant, index) => {
  const x = (index % columns) * (360 + gap);
  const y = Math.floor(index / columns) * (220 + gap);
  return `<g transform="translate(${x} ${y})">${glyph(variant)}</g>`;
}).join('');

fs.writeFileSync(
  path.join(outDir, 'heritage-sheet.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#111"/><defs></defs>${cells}</svg>`,
);

console.log(`Rendered ${HERITAGE_VARIANTS.length} heritage scenes into ${outDir}`);
