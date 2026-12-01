/** Engraving: draws an image with evenly spaced lines that get thicker in dark or light areas. */
import { runFrame } from '../../shared/frames.js';
import { buildColorMap, buildDirectionMap, cellAt } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';
import { planStreamlines } from './streamlines.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const MIN_SPACING_PX = 3;
const DIRECTION_CELL = 0.4; // Percentage of the longest side.
const MIN_LINE = 0.08; // Thinner lines aren't drawn. Compared with the line spacing.
const HATCH_START = 0.45; // Only areas with a stronger tone than this are cross-hatched.

const classic = {
  spacing: 0.6, weight: 0.85, contrast: 1.3, smoothness: 12, emphasis: 'dark', hatching: 'off', color: 'ink',
  ink: '#1d1a16', paper: '#f4ecd8', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const percent = Math.max(width, height) / 100;
  // Spacing scales with the image, which also limits the number of lines.
  const spacing = Math.max(MIN_SPACING_PX, params.spacing * percent);
  const layers = params.hatching === 'on'
    ? [{ angle: 0, start: 0 }, { angle: p.HALF_PI, start: HATCH_START }]
    : [{ angle: 0, start: 0 }];
  let progress = 0;

  p.background(params.paper);

  /** Each yield is the share of a frame's line segments that was just drawn. */
  function* engrave() {
    const paper = p.color(params.paper).levels;
    const tones = yield* buildColorMap(source, Math.max(1, spacing / 2), paper);
    const directions = yield* buildColorMap(source, Math.max(1, DIRECTION_CELL * percent), paper);
    const angles = yield* buildDirectionMap(p, directions, params.smoothness);

    /** Returns the line width at a point, or 0 if it's too thin to draw. */
    function lineWidth(cell, taper, start) {
      const [r, g, b] = tones.colors.subarray(cell * 3, cell * 3 + 3);
      const light = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      const strength = params.emphasis === 'light' ? light : 1 - light;
      const contrasted = Math.min(1, Math.max(0, 0.5 + (strength - 0.5) * params.contrast));
      const tone = Math.max(0, (contrasted - start) / (1 - start));
      const size = tone * params.weight * taper;
      return size < MIN_LINE ? 0 : size * spacing;
    }

    function drawSegment(from, to, start) {
      const cell = cellAt(tones, (from.x + to.x) / 2, (from.y + to.y) / 2);
      const size = lineWidth(cell, Math.min(from.taper, to.taper), start);
      if (size === 0) return;
      if (params.color === 'image') {
        const [r, g, b] = tones.colors.subarray(cell * 3, cell * 3 + 3);
        context.strokeStyle = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
      }
      context.lineWidth = size;
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.stroke();
    }

    for (const [index, { angle, start }] of layers.entries()) {
      const lines = yield* planStreamlines({
        width,
        height,
        spacing,
        start: { x: p.random(width), y: p.random(height) },
        angleAt: (x, y) => angles[cellAt(directions, x, y)] + angle,
      });
      const total = lines.reduce((sum, points) => sum + points.length, 0);
      const pointsPerFrame = Math.ceil((total * layers.length) / (params.seconds * FPS));
      let drawn = 0;
      for (const points of lines) {
        for (let i = 0; i < points.length; i += 1) {
          if (i > 0) drawSegment(points[i - 1], points[i], start);
          drawn += 1;
          progress = (index + drawn / total) / layers.length;
          yield 1 / pointsPerFrame;
        }
      }
    }
  }

  const engraving = engrave();

  return {
    step() {
      context.save();
      context.lineCap = 'round';
      context.strokeStyle = params.ink;
      if (runFrame(engraving, FRAME_BUDGET_MS)) progress = 1;
      context.restore();
      return progress;
    },
  };
}

createStudio({
  id: 'engraving',
  title: 'Engraving',
  summary: 'Draws an image with flowing lines that get thicker and thinner.',
  defaultSource: 'lisboa1.jpg',
  presets: {
    Classic: classic,
    'Cross-hatched': { ...classic, spacing: 0.7, weight: 0.7, contrast: 1.5, hatching: 'on' },
    'Fine blue': { ...classic, spacing: 0.4, smoothness: 8, ink: '#14366b', paper: '#f5f7fa' },
    'Colour on black': {
      ...classic, weight: 0.95, contrast: 1.1, emphasis: 'light', color: 'image', paper: '#0c0c0e',
    },
  },
  controls: [
    {
      key: 'spacing', label: 'Line spacing (% of longest side)', type: 'range', min: 0.3, max: 2, step: 0.1, value: 0.6,
      hint: 'Closer lines show more detail but take longer.',
    },
    { key: 'weight', label: 'Line weight', type: 'range', min: 0.3, max: 1, step: 0.05, value: 0.85 },
    { key: 'contrast', label: 'Contrast', type: 'range', min: 0.2, max: 3, step: 0.1, value: 1.3 },
    {
      key: 'smoothness', label: 'Flow smoothness', type: 'range', min: 2, max: 40, step: 1, value: 12,
      hint: 'Lower values follow small details. Higher values make calmer lines.',
    },
    {
      key: 'emphasis', label: 'Thicker lines in', type: 'select', value: 'dark',
      options: [{ value: 'dark', label: 'Dark areas' }, { value: 'light', label: 'Light areas' }],
      hint: 'Light areas work best with a dark paper colour.',
    },
    {
      key: 'hatching', label: 'Cross-hatching', type: 'select', value: 'off',
      options: [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }],
      hint: 'Adds lines in the other direction where lines are thickest.',
    },
    {
      key: 'color', label: 'Line colour', type: 'select', value: 'ink',
      options: [{ value: 'ink', label: 'Ink colour' }, { value: 'image', label: 'Image colours' }],
    },
    { key: 'ink', label: 'Ink colour', type: 'color', value: '#1d1a16' },
    { key: 'paper', label: 'Paper colour', type: 'color', value: '#f4ecd8' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'The lines are planned first, so drawing may take a moment to start.',
    },
  ],
  createRenderer,
});
