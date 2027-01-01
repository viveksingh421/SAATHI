/**
 * Heritage artwork data layer.
 *
 * Eight scenes, hand-authored as plain vector primitives (no photography, no third-party
 * assets), following the reference sheet: warm ivory paper, one soft monument silhouette,
 * a watermark motif (Ashoka Chakra / mandala / birds), and the tricolour ribbon along the
 * bottom edge.
 *
 * The geometry lives here as pure data — no React Native imports — so the same numbers drive
 * both `HeritageScene.tsx` on device and `scripts/preview-heritage.cjs` for visual QA
 * (that script writes plain .svg files so artwork can be reviewed without building the app).
 * Canvas is a fixed 360 × 220 viewBox, rendered with `preserveAspectRatio="xMidYMid slice"`.
 */

export type HeritageVariant =
  | 'gate' // India Gate at golden hour — splash
  | 'gateMist' // ghosted India Gate, mandala corner — welcome
  | 'chakra' // large Ashoka Chakra + secretariat block — auth headers
  | 'parliament' // North Block with flag + tree canopy — home header
  | 'sansad' // circular Sansad Bhavan with flag — profile
  | 'redFort' // Lal Qila frontage — discover
  | 'scholarship' // cap and books watermark — scholarships banner
  | 'vault'; // phone + shield watermark — document vault banner

type Stop = { offset: number; color: string; opacity?: number };

export type Gradient = {
  id: string;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  stops: Stop[];
};

type Base = { opacity?: number; rotate?: [number, number, number] };

export type Shape =
  | (Base & { type: 'rect'; x: number; y: number; width: number; height: number; rx?: number; fill?: string; gradient?: string; stroke?: string; strokeWidth?: number })
  | (Base & { type: 'circle'; cx: number; cy: number; r: number; fill?: string; gradient?: string; stroke?: string; strokeWidth?: number; dash?: string })
  | (Base & { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill?: string; gradient?: string; stroke?: string; strokeWidth?: number })
  | (Base & { type: 'path'; d: string; fill?: string; gradient?: string; stroke?: string; strokeWidth?: number })
  | (Base & { type: 'polygon'; points: string; fill?: string; gradient?: string; opacity?: number })
  | (Base & { type: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; strokeWidth?: number });

export type Scene = {
  label: string;
  gradients: Gradient[];
  shapes: Shape[];
};

type Palette = {
  sky: [string, string, string];
  glow: string;
  stone: string;
  stoneDark: string;
  stoneLight: string;
  foliage: string;
  foliageAlt: string;
  ground: string;
  green: string;
  deepGreen: string;
  gold: string;
  orange: string;
  white: string;
  watermark: string;
  line: string;
};

/* ------------------------------------------------------------------ helpers */

const rect = (x: number, y: number, width: number, height: number, extra: Partial<Extract<Shape, { type: 'rect' }>> = {}): Shape => ({
  type: 'rect',
  x,
  y,
  width,
  height,
  ...extra,
});

const circle = (cx: number, cy: number, r: number, extra: Partial<Extract<Shape, { type: 'circle' }>> = {}): Shape => ({
  type: 'circle',
  cx,
  cy,
  r,
  ...extra,
});

const ellipse = (cx: number, cy: number, rx: number, ry: number, extra: Partial<Extract<Shape, { type: 'ellipse' }>> = {}): Shape => ({
  type: 'ellipse',
  cx,
  cy,
  rx,
  ry,
  ...extra,
});

const path = (d: string, extra: Partial<Extract<Shape, { type: 'path' }>> = {}): Shape => ({ type: 'path', d, ...extra });

const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, strokeWidth = 1, opacity = 1): Shape => ({
  type: 'line',
  x1,
  y1,
  x2,
  y2,
  stroke,
  strokeWidth,
  opacity,
});

/** Bottom tricolour: gold hairline, ivory gap, deep green wave — the shared footer of every scene. */
function bottomRibbon(p: Palette, y = 178): Shape[] {
  const wave = (base: number, amp: number, flip = 1) =>
    `M0 ${base} C 62 ${base - amp * flip} 118 ${base + amp} 180 ${base - amp * 0.4 * flip} ` +
    `C 244 ${base - amp * flip} 300 ${base + amp * 0.7} 360 ${base - amp * 0.5 * flip} L360 220 L0 220 Z`;

  return [
    path(wave(y, 7), { fill: p.gold, opacity: 0.9 }),
    path(wave(y + 8, 7), { fill: p.white, opacity: 0.95 }),
    path(wave(y + 16, 7), { fill: p.green }),
  ];
}

/** Top-left tricolour fold (splash / welcome). */
function cornerRibbon(p: Palette): Shape[] {
  return [
    path('M0 0 H132 C 104 17 56 26 0 29 Z', { fill: p.orange, opacity: 0.95 }),
    path('M0 22 H96 C 74 38 38 45 0 47 Z', { fill: p.green }),
  ];
}

/** Ashoka Chakra: rim, 24 tapered spokes and a hub. */
function chakra(cx: number, cy: number, r: number, color: string, opts: { opacity?: number; spokes?: number; weight?: number } = {}): Shape[] {
  const { opacity = 1, spokes = 24, weight = 1.5 } = opts;
  const shapes: Shape[] = [
    circle(cx, cy, r, { stroke: color, strokeWidth: weight * 1.5, opacity }),
    circle(cx, cy, r * 0.19, { stroke: color, strokeWidth: weight * 1.3, opacity }),
  ];

  for (let index = 0; index < spokes; index += 1) {
    const angle = (360 / spokes) * index;
    shapes.push(
      rect(cx - weight / 2, cy - r * 0.9, weight, r * 0.66, {
        rx: weight / 2,
        fill: color,
        opacity,
        rotate: [angle, cx, cy],
      }),
    );
  }

  return shapes;
}

/** Mandala corner ornament: rings, dotted band and petals. */
function mandala(cx: number, cy: number, r: number, color: string, opacity = 0.6): Shape[] {
  const shapes: Shape[] = [
    circle(cx, cy, r, { stroke: color, strokeWidth: 1.2, opacity }),
    circle(cx, cy, r * 0.86, { stroke: color, strokeWidth: 0.9, opacity: opacity * 0.9, dash: '2 5' }),
    circle(cx, cy, r * 0.62, { stroke: color, strokeWidth: 1, opacity }),
    circle(cx, cy, r * 0.2, { stroke: color, strokeWidth: 1, opacity }),
  ];

  for (let index = 0; index < 16; index += 1) {
    const angle = (360 / 16) * index;
    shapes.push(
      ellipse(cx, cy - r * 0.74, r * 0.075, r * 0.17, {
        stroke: color,
        strokeWidth: 0.9,
        opacity: opacity * 0.9,
        rotate: [angle, cx, cy],
      }),
    );
  }

  return shapes;
}

/** Three birds in a loose V — the small motion cue from the reference sheet. */
function birds(x: number, y: number, color: string, opacity = 0.55): Shape[] {
  const bird = (dx: number, dy: number, size: number) =>
    path(
      `M${x + dx} ${y + dy} q ${size * 0.5} ${-size * 0.7} ${size} 0 q ${size * 0.5} ${-size * 0.7} ${size} 0`,
      { stroke: color, strokeWidth: 1.1, opacity, fill: 'none' },
    );

  return [bird(0, 0, 7), bird(18, -12, 6), bird(36, 4, 5.4)];
}

function treeCluster(cx: number, cy: number, scale: number, fill: string, opacity = 1): Shape[] {
  return [
    ellipse(cx - 14 * scale, cy + 2 * scale, 20 * scale, 12 * scale, { fill, opacity }),
    ellipse(cx + 10 * scale, cy, 18 * scale, 13 * scale, { fill, opacity }),
    ellipse(cx, cy - 10 * scale, 16 * scale, 11 * scale, { fill, opacity }),
    ellipse(cx + 24 * scale, cy + 3 * scale, 12 * scale, 9 * scale, { fill, opacity }),
  ];
}

/** Row of trees along the horizon line, both flanks, with a gap in the middle for the monument. */
function horizonTrees(p: Palette, cy: number, opacity = 0.9): Shape[] {
  return [
    ...treeCluster(26, cy, 1.05, p.foliage, opacity),
    ...treeCluster(74, cy + 2, 0.86, p.foliageAlt, opacity * 0.95),
    ...treeCluster(122, cy + 3, 0.7, p.foliage, opacity * 0.8),
    ...treeCluster(246, cy + 3, 0.7, p.foliage, opacity * 0.8),
    ...treeCluster(292, cy + 2, 0.9, p.foliageAlt, opacity * 0.95),
    ...treeCluster(336, cy, 1.05, p.foliage, opacity),
  ];
}

function tricolourFlag(x: number, y: number, width: number, height: number, p: Palette): Shape[] {
  return [
    rect(x, y, width, height / 3, { fill: p.orange }),
    rect(x, y + height / 3, width, height / 3, { fill: p.white }),
    rect(x, y + (height * 2) / 3, width, height / 3, { fill: p.green }),
  ];
}

/* ------------------------------------------------------------------ palettes */

const DAWN: Palette = {
  sky: ['#FDF1DC', '#F9DCB6', '#F2BE86'],
  glow: '#F8E4C4',
  stone: '#C4895C',
  stoneDark: '#A96E45',
  stoneLight: '#D6A275',
  foliage: '#6F8B5B',
  foliageAlt: '#89A46E',
  ground: '#E7D6B7',
  green: '#0E6B4A',
  deepGreen: '#0A4E37',
  gold: '#D9B45B',
  orange: '#E08A3C',
  white: '#FFFDF5',
  watermark: '#EDE0C4',
  line: '#8C7A5E',
};

const IVORY: Palette = {
  sky: ['#FDFBF4', '#FAF5E9', '#F5EEDF'],
  glow: '#FBF3E2',
  stone: '#E4D8BF',
  stoneDark: '#D4C6A9',
  stoneLight: '#EFE6D2',
  foliage: '#DCE5D3',
  foliageAlt: '#E9EFE1',
  ground: '#F1EADA',
  green: '#12704E',
  deepGreen: '#0C5440',
  gold: '#D9B45B',
  orange: '#E0954A',
  white: '#FFFDF8',
  watermark: '#E8DDC4',
  line: '#C9B99A',
};

const SANDSTONE: Palette = {
  sky: ['#FDFBF3', '#FAF2E4', '#F6E9D6'],
  glow: '#FBF0DC',
  stone: '#DFCEB3',
  stoneDark: '#CAB698',
  stoneLight: '#EEE3CD',
  foliage: '#A9BFA4',
  foliageAlt: '#C0D2BA',
  ground: '#EFE6D3',
  green: '#11694B',
  deepGreen: '#0B5039',
  gold: '#D9B45B',
  orange: '#E0954A',
  white: '#FFFDF7',
  watermark: '#EADFC7',
  line: '#BFAE8F',
};

const RED_SAND: Palette = {
  sky: ['#FDF8F0', '#FBEEDD', '#F7E1CA'],
  glow: '#FBEBD5',
  stone: '#C4695A',
  stoneDark: '#A8533F',
  stoneLight: '#D6836C',
  foliage: '#A2B99C',
  foliageAlt: '#BED0B6',
  ground: '#EFE3CE',
  green: '#116B4C',
  deepGreen: '#0B5039',
  gold: '#D9B45B',
  orange: '#E09046',
  white: '#FFFDF7',
  watermark: '#EADFC7',
  line: '#9A7A64',
};

const GREEN_SILHOUETTE: Palette = {
  ...IVORY,
  stone: '#C4D8C7',
  stoneDark: '#AFC9B4',
  stoneLight: '#DCE9DD',
  foliage: '#B6CDB8',
  foliageAlt: '#CFDFCC',
};

/* ------------------------------------------------------------------ monuments */

/** India Gate: plinth, arch, cornice, attic, canopy, lamps and road. */
function indiaGate(p: Palette, detail = 1): Shape[] {
  const shapes: Shape[] = [
    // road + kerb
    path('M0 220 L150 186 L210 186 L360 220 Z', { fill: p.ground, opacity: 0.55 }),
    path('M148 186 L212 186 L214 190 L146 190 Z', { fill: p.stoneDark, opacity: 0.35 }),
  ];

  if (detail > 0.35) {
    shapes.push(...horizonTrees(p, 182, 0.85 * detail));
  }

  shapes.push(
    // plinth + steps
    rect(88, 192, 184, 8, { rx: 2, fill: p.stoneDark }),
    rect(98, 184, 164, 8, { rx: 2, fill: p.stone }),
    // main block
    rect(124, 96, 112, 88, { fill: p.stone, gradient: 'stoneFace' }),
    // central arch (light shows through)
    path('M160 184 L160 146 A20 20 0 0 1 200 146 L200 184 Z', { fill: p.glow, opacity: 0.95 }),
    path('M160 184 L160 146 A20 20 0 0 1 200 146 L200 184', {
      stroke: p.stoneDark,
      strokeWidth: 1.3,
      fill: 'none',
      opacity: 0.75,
    }),
    // stone banding
    rect(124, 112, 112, 1.2, { fill: p.stoneDark, opacity: 0.16 }),
    rect(124, 130, 112, 1.2, { fill: p.stoneDark, opacity: 0.14 }),
    rect(124, 150, 112, 1.2, { fill: p.stoneDark, opacity: 0.12 }),
    // flanking niches
    path('M132 178 L132 164 A5 5 0 0 1 142 164 L142 178 Z', { fill: p.stoneDark, opacity: 0.2 }),
    path('M218 178 L218 164 A5 5 0 0 1 228 164 L228 178 Z', { fill: p.stoneDark, opacity: 0.2 }),
    // pilasters
    rect(128, 104, 4, 72, { fill: p.stoneDark, opacity: 0.2 }),
    rect(228, 104, 4, 72, { fill: p.stoneDark, opacity: 0.2 }),
    // cornice
    rect(118, 88, 124, 8, { rx: 2, fill: p.stoneDark }),
    // attic storey with the INDIA band
    rect(130, 68, 100, 20, { rx: 2, fill: p.stone, gradient: 'stoneFace' }),
    rect(170, 76, 20, 2.6, { rx: 1.3, fill: p.stoneDark, opacity: 0.55 }),
    // canopy + cupola
    rect(150, 60, 60, 8, { rx: 2, fill: p.stoneDark }),
    path('M157 60 Q180 38 203 60 Z', { fill: p.stone }),
    rect(178.5, 38, 3, 10, { rx: 1.5, fill: p.stoneDark }),
    circle(180, 36, 2, { fill: p.gold, opacity: 0.9 }),
  );

  if (detail > 0.6) {
    // lamp posts
    shapes.push(
      line(88, 196, 88, 174, p.line, 1.8, 0.85),
      circle(88, 172, 3.6, { fill: p.stoneDark, opacity: 0.85 }),
      line(272, 196, 272, 174, p.line, 1.8, 0.85),
      circle(272, 172, 3.6, { fill: p.stoneDark, opacity: 0.85 }),
      // foreground foliage
      ...treeCluster(28, 208, 1.15, p.foliage, 0.95),
      ...treeCluster(332, 210, 1.15, p.foliage, 0.95),
    );
  }

  return shapes;
}

/** North Block / secretariat wing: dome, two colonnaded wings and chhatris. */
function secretariat(p: Palette, opacity = 0.95): Shape[] {
  const shapes: Shape[] = [
    rect(56, 174, 248, 26, { fill: p.stone, opacity }),
    rect(56, 152, 92, 24, { fill: p.stone, opacity }),
    rect(212, 152, 92, 24, { fill: p.stone, opacity }),
    rect(140, 140, 80, 36, { fill: p.stone, opacity }),
    rect(154, 130, 52, 12, { fill: p.stoneLight, opacity }),
    path('M152 132 Q180 100 208 132 Z', { fill: p.stoneLight, opacity }),
    line(180, 100, 180, 90, p.stoneDark, 1.4, opacity),
    circle(180, 88, 2, { fill: p.gold, opacity }),
    // wing chhatris
    path('M92 152 Q105 136 118 152 Z', { fill: p.stoneLight, opacity }),
    path('M242 152 Q255 136 268 152 Z', { fill: p.stoneLight, opacity }),
  ];

  for (let x = 62; x < 146; x += 9) {
    shapes.push(rect(x, 156, 2, 18, { fill: p.stoneDark, opacity: opacity * 0.55 }));
  }
  for (let x = 218; x < 302; x += 9) {
    shapes.push(rect(x, 156, 2, 18, { fill: p.stoneDark, opacity: opacity * 0.55 }));
  }

  return shapes;
}

/** Circular Sansad Bhavan: oval colonnade, drum, dome and flag. */
function sansad(p: Palette): Shape[] {
  const shapes: Shape[] = [
    rect(0, 196, 360, 24, { fill: p.ground, opacity: 0.9 }),
    ellipse(180, 194, 152, 17, { fill: p.stoneDark, opacity: 0.32 }),
    // oval body
    rect(50, 148, 260, 38, { rx: 19, fill: p.stone, gradient: 'stoneFace' }),
    ellipse(180, 148, 130, 14, { fill: p.stoneLight }),
    ellipse(180, 186, 130, 12, { fill: p.stoneDark, opacity: 0.22 }),
    // drum
    rect(154, 122, 52, 28, { fill: p.stoneLight }),
    // dome + finial
    path('M152 124 Q180 88 208 124 Z', { fill: p.stoneLight }),
    line(180, 92, 180, 64, p.stoneDark, 1.6),
    circle(180, 62, 2, { fill: p.gold }),
    // steps
    rect(118, 186, 124, 7, { rx: 3, fill: p.stoneLight }),
  ];

  // colonnade across the oval face
  for (let x = 62; x <= 298; x += 9) {
    const t = Math.max(-1, Math.min(1, (x - 180) / 128));
    const top = 150 - 12 * Math.sqrt(Math.max(0, 1 - t * t)) + 2;
    shapes.push(rect(x, top, 2, 184 - top, { fill: p.stoneDark, opacity: 0.3 }));
  }

  // drum columns
  for (let x = 160; x <= 200; x += 6) {
    shapes.push(rect(x, 126, 1.6, 22, { fill: p.stoneDark, opacity: 0.25 }));
  }

  shapes.push(...tricolourFlag(181, 66, 24, 14, p), ...horizonTrees(p, 192, 0.55));
  return shapes;
}

/** Lal Qila frontage: rampart, gate with cusped arch, bastions and domes. */
function redFort(p: Palette): Shape[] {
  const shapes: Shape[] = [
    rect(24, 150, 312, 50, { fill: p.stone, gradient: 'stoneFace' }),
    // crenellations
    ...Array.from({ length: 16 }, (_, index) => rect(30 + index * 19, 145, 11, 7, { fill: p.stoneDark, opacity: 0.85 })),
    // central gate
    rect(140, 116, 80, 84, { fill: p.stoneLight }),
    path('M156 200 L156 160 Q168 142 180 160 Q192 142 204 160 L204 200 Z', { fill: p.glow, opacity: 0.9 }),
    rect(136, 110, 88, 8, { rx: 2, fill: p.stoneDark }),
    // side chhatris on the gate
    path('M146 110 Q158 94 170 110 Z', { fill: p.stoneLight }),
    path('M190 110 Q202 94 214 110 Z', { fill: p.stoneLight }),
    line(158, 96, 158, 88, p.stoneDark, 1.2),
    line(202, 96, 202, 88, p.stoneDark, 1.2),
    // bastions
    rect(92, 130, 36, 70, { fill: p.stone }),
    rect(232, 130, 36, 70, { fill: p.stone }),
    path('M90 130 Q110 106 130 130 Z', { fill: p.stoneLight }),
    path('M230 130 Q250 106 270 130 Z', { fill: p.stoneLight }),
    line(110, 110, 110, 96, p.stoneDark, 1.4),
    line(250, 110, 250, 96, p.stoneDark, 1.4),
    circle(110, 94, 2, { fill: p.gold }),
    circle(250, 94, 2, { fill: p.gold }),
    // flag
    line(180, 108, 180, 78, p.stoneDark, 1.6),
    ...tricolourFlag(181, 80, 24, 14, p),
    ...horizonTrees(p, 198, 0.65),
  ];

  return shapes;
}

/** Graduation cap over stacked books — scholarships. */
function scholarship(p: Palette): Shape[] {
  const shapes: Shape[] = [
    ellipse(180, 150, 96, 54, { fill: p.white, opacity: 0.5 }),
    // mortarboard
    path('M138 92 L180 72 L222 92 L180 114 Z', { fill: p.stone }),
    path('M162 104 L198 104 L198 126 Q180 136 162 126 Z', { fill: p.stoneLight }),
    line(180, 110, 180, 130, p.stoneDark, 1.4, 0.7),
    path('M218 94 Q226 108 222 122', { stroke: p.stoneDark, strokeWidth: 1.6, fill: 'none', opacity: 0.8 }),
    circle(222, 124, 3.4, { fill: p.gold }),
    // books
    rect(124, 140, 112, 15, { rx: 3, fill: p.stoneDark }),
    rect(116, 157, 128, 15, { rx: 3, fill: p.stone }),
    rect(132, 174, 96, 15, { rx: 3, fill: p.stoneDark }),
    line(132, 147, 196, 147, p.white, 2, 0.65),
    line(126, 164, 208, 164, p.white, 2, 0.65),
    line(140, 181, 190, 181, p.white, 2, 0.65),
  ];

  return shapes;
}

/** Phone with an ID card and a verification shield — document vault. */
function vault(p: Palette): Shape[] {
  const shapes: Shape[] = [
    rect(118, 40, 86, 146, { rx: 18, stroke: p.stone, strokeWidth: 2.6 }),
    rect(126, 52, 70, 58, { rx: 8, stroke: p.stone, strokeWidth: 1.6 }),
    circle(146, 70, 8, { stroke: p.stone, strokeWidth: 1.6 }),
    line(160, 64, 188, 64, p.stone, 2, 0.85),
    line(160, 72, 182, 72, p.stone, 2, 0.7),
    line(160, 80, 186, 80, p.stone, 2, 0.55),
    line(136, 94, 186, 94, p.stone, 1.6, 0.6),
    circle(180, 108, 9, { stroke: p.green, strokeWidth: 1.8, opacity: 0.75 }),
    path('M176 108 L179 111 L185 104', { stroke: p.green, strokeWidth: 2, fill: 'none', opacity: 0.85 }),
    line(180, 148, 180, 166, p.stone, 2, 0.6),
    // shield
    path('M232 74 L266 84 L266 112 Q248 132 232 118 Z', { fill: p.stone, opacity: 0.22 }),
    path('M232 74 L266 84 L266 112 Q248 132 232 118 Z', { stroke: p.green, strokeWidth: 2, fill: 'none', opacity: 0.8 }),
    path('M241 96 L248 104 L259 90', { stroke: p.green, strokeWidth: 2.4, fill: 'none', opacity: 0.9 }),
    // circuit hints
    circle(300, 62, 2.4, { fill: p.stone, opacity: 0.7 }),
    circle(312, 78, 2, { fill: p.stone, opacity: 0.55 }),
    circle(296, 92, 2, { fill: p.stone, opacity: 0.45 }),
    line(300, 62, 312, 78, p.stone, 1, 0.5),
    line(312, 78, 296, 92, p.stone, 1, 0.4),
  ];

  return shapes;
}

/* ------------------------------------------------------------------ scenes */

const skyGradient = (p: Palette): Gradient => ({
  id: 'sky',
  x1: 0,
  y1: 0,
  x2: 0.15,
  y2: 1,
  stops: [
    { offset: 0, color: p.sky[0] },
    { offset: 0.55, color: p.sky[1] },
    { offset: 1, color: p.sky[2] },
  ],
});

const stoneGradient = (p: Palette): Gradient => ({
  id: 'stoneFace',
  x1: 0,
  y1: 0,
  x2: 1,
  y2: 0,
  stops: [
    { offset: 0, color: p.stoneLight },
    { offset: 0.55, color: p.stone },
    { offset: 1, color: p.stoneDark },
  ],
});

const glowGradient = (p: Palette): Gradient => ({
  id: 'glow',
  x1: 0,
  y1: 0,
  x2: 0,
  y2: 1,
  stops: [
    { offset: 0, color: p.white, opacity: 0.9 },
    { offset: 1, color: p.glow, opacity: 0.2 },
  ],
});

function skyBase(p: Palette): Shape[] {
  return [
    rect(0, 0, 360, 220, { gradient: 'sky' }),
    circle(292, 52, 40, { gradient: 'glow', opacity: 0.55 }),
  ];
}

/**
 * Builds one scene. Gradient ids are symbolic — `HeritageScene` prefixes them per instance so
 * two scenes on the same screen can never share a definition.
 */
export function buildScene(variant: HeritageVariant): Scene {
  switch (variant) {
    case 'gate': {
      const p = DAWN;
      return {
        label: 'India Gate at golden hour with the Ashoka Chakra and a tricolour ribbon',
        gradients: [skyGradient(p), stoneGradient(p), glowGradient(p)],
        shapes: [
          ...skyBase(p),
          ...chakra(266, 48, 52, p.watermark, { opacity: 0.75, weight: 1.7 }),
          ...indiaGate(p, 1),
          ...cornerRibbon(p),
          ...bottomRibbon(p, 182),
        ],
      };
    }

    case 'gateMist': {
      const p = IVORY;
      return {
        label: 'Misty India Gate with a mandala corner motif and birds',
        gradients: [skyGradient(p), stoneGradient(p), glowGradient(p)],
        shapes: [
          ...skyBase(p),
          ...mandala(18, 16, 78, p.line, 0.5),
          ...birds(214, 52, p.line, 0.5),
          ...birds(268, 40, p.line, 0.35),
          ...indiaGate({ ...p, stone: '#E6DAC3', stoneDark: '#DCCEB4', stoneLight: '#EFE7D4' }, 0.45),
          ...bottomRibbon(p, 182),
        ],
      };
    }

    case 'chakra': {
      const p = GREEN_SILHOUETTE;
      return {
        label: 'Ashoka Chakra watermark above the secretariat skyline',
        gradients: [skyGradient(p), stoneGradient(p), glowGradient(p)],
        shapes: [
          ...skyBase(p),
          ...chakra(248, 84, 78, p.watermark, { opacity: 0.62, weight: 1.9 }),
          ...secretariat(p, 0.9),
          ...bottomRibbon(p, 184),
        ],
      };
    }

    case 'parliament': {
      const p = SANDSTONE;
      return {
        label: 'North Block with the national flag and tree canopy',
        gradients: [skyGradient(p), stoneGradient(p), glowGradient(p)],
        shapes: [
          ...skyBase(p),
          ...treeCluster(316, 12, 0.95, p.foliage, 0.4),
          ...treeCluster(352, 34, 0.7, p.foliageAlt, 0.28),
          ellipse(300, -10, 40, 18, { fill: p.foliage, opacity: 0.2 }),
          ellipse(360, 58, 18, 12, { fill: p.foliageAlt, opacity: 0.22 }),
          ...mandala(24, 4, 58, p.line, 0.35),
          ...secretariat(p, 0.95),
          line(180, 100, 180, 66, p.stoneDark, 1.8),
          ...tricolourFlag(181, 68, 26, 15, p),
          ...horizonTrees(p, 196, 0.7),
          ...bottomRibbon(p, 190),
        ],
      };
    }

    case 'sansad': {
      const p = SANDSTONE;
      return {
        label: 'Sansad Bhavan with the national flag and a mandala motif',
        gradients: [skyGradient(p), stoneGradient(p), glowGradient(p)],
        shapes: [
          ...skyBase(p),
          ...mandala(16, 12, 70, p.line, 0.45),
          ...birds(250, 46, p.line, 0.4),
          ...sansad(p),
          ...bottomRibbon(p, 186),
        ],
      };
    }

    case 'redFort': {
      const p = RED_SAND;
      return {
        label: 'Lal Qila with domes, the national flag and a tricolour ribbon',
        gradients: [skyGradient(p), stoneGradient(p), glowGradient(p)],
        shapes: [...skyBase(p), ...birds(232, 44, p.line, 0.45), ...redFort(p), ...bottomRibbon(p, 184)],
      };
    }

    case 'scholarship': {
      const p = SANDSTONE;
      return {
        label: 'Graduation cap over stacked books with mint waves',
        gradients: [skyGradient(p), stoneGradient(p), glowGradient(p)],
        shapes: [
          rect(0, 0, 360, 220, { gradient: 'sky' }),
          circle(96, 44, 52, { stroke: p.watermark, strokeWidth: 1.4, opacity: 0.7 }),
          circle(96, 44, 30, { stroke: p.watermark, strokeWidth: 1.2, opacity: 0.5 }),
          ...scholarship(p),
          path('M0 168 C 60 148 120 186 180 172 C 244 158 300 182 360 166 L360 220 L0 220 Z', {
            fill: p.green,
            opacity: 0.16,
          }),
          ...bottomRibbon(p, 186),
        ],
      };
    }

    case 'vault':
    default: {
      const p = SANDSTONE;
      return {
        label: 'Phone with an identity card and a verification shield',
        gradients: [skyGradient(p), stoneGradient(p), glowGradient(p)],
        shapes: [
          rect(0, 0, 360, 220, { gradient: 'sky' }),
          circle(300, 40, 46, { stroke: p.watermark, strokeWidth: 1.3, opacity: 0.6 }),
          ...vault(p),
          ...bottomRibbon(p, 186),
        ],
      };
    }
  }
}

/** Short caption used by the docs/preview script. */
export const HERITAGE_VARIANTS: HeritageVariant[] = [
  'gate',
  'gateMist',
  'chakra',
  'parliament',
  'sansad',
  'redFort',
  'scholarship',
  'vault',
];
