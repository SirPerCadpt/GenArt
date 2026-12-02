/**
 * Watercolour: paints an image with many nearly transparent, uneven blots, from large to small.
 * Based on Tyler Hobbs's approach:
 * https://www.tylerxhobbs.com/words/a-guide-to-simulating-watercolor-paint-with-generative-art
 */
import { runFrame } from '../../shared/frames.js';
import { buildColorMap, cellAt } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const PASSES = 3;
const MIN_BLOT_PX = 4;
const CORNERS = 8;
const OPACITY = 0.06; // For each layer of a blot.
const DETAIL_STEP = 6; // Colour difference that each level of detail allows.

const wash = {
  size: 7, detail: 6, layers: 16, bleed: 1, variation: 6, paper: '#f7f3ea', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const percent = Math.max(width, height) / 100;
  const paper = p.color(params.paper).levels;
  let progress = 0;

  p.background(params.paper);

  /** Adds a displaced point between each pair of corners. Each point has its own spread. */
  function deform(points, times) {
    let shape = points;
    for (let pass = 0; pass < times; pass += 1) {
      const next = [];
      for (let i = 0; i < shape.length; i += 1) {
        const a = shape[i];
        const b = shape[(i + 1) % shape.length];
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const spread = (a.spread + b.spread) / 2;
        next.push(a, {
          x: (a.x + b.x) / 2 + p.randomGaussian(0, length * spread),
          y: (a.y + b.y) / 2 + p.randomGaussian(0, length * spread),
          spread: spread * p.random(0.7, 1.1),
        });
      }
      shape = next;
    }
    return shape;
  }

  function drawBlot(x, y, radius, [r, g, b]) {
    const corners = Array.from({ length: CORNERS }, (_, i) => {
      const angle = (i / CORNERS) * p.TWO_PI;
      const distance = radius * p.random(0.8, 1.2);
      return {
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        spread: 0.12 * params.bleed * p.random(0.6, 1.4),
      };
    });
    // Smaller blots need fewer corners to look the same.
    const detail = radius > 30 ? 2 : 1;
    const base = deform(corners, detail);
    const shade = p.random(-params.variation, params.variation);
    context.fillStyle = `rgba(${Math.round(r + shade)}, ${Math.round(g + shade)}, ${Math.round(b + shade)}, ${OPACITY})`;
    for (let layer = 0; layer < params.layers; layer += 1) {
      const shape = deform(base, 1 + detail);
      context.beginPath();
      context.moveTo(shape[0].x, shape[0].y);
      for (let i = 1; i < shape.length; i += 1) context.lineTo(shape[i].x, shape[i].y);
      context.closePath();
      context.fill();
    }
  }

  /** Each yield is the share of a frame's blots that was just painted. */
  function* paint() {
    const maxDifference = (11 - params.detail) * DETAIL_STEP;
    let previous = null;
    for (let pass = 0; pass < PASSES; pass += 1) {
      const radius = Math.max(MIN_BLOT_PX, (params.size * percent) / 2 ** (pass + 1));
      const map = yield* buildColorMap(source, radius, paper);
      const { columns, rows, cellSize, colors } = map;
      const blots = [];
      for (let cell = 0; cell < columns * rows; cell += 1) {
        const x = ((cell % columns) + 0.5) * cellSize;
        const y = (Math.floor(cell / columns) + 0.5) * cellSize;
        // Later passes only paint where the earlier, larger blots lost detail.
        if (previous) {
          const before = cellAt(previous, x, y) * 3;
          const difference = Math.hypot(
            colors[cell * 3] - previous.colors[before],
            colors[cell * 3 + 1] - previous.colors[before + 1],
            colors[cell * 3 + 2] - previous.colors[before + 2],
          );
          if (difference <= maxDifference) continue;
        }
        blots.push(cell);
      }
      p.shuffle(blots, true);

      const blotsPerFrame = Math.ceil((blots.length * PASSES) / (params.seconds * FPS));
      for (let i = 0; i < blots.length; i += 1) {
        const cell = blots[i];
        const x = ((cell % columns) + p.random(0.2, 0.8)) * cellSize;
        const y = (Math.floor(cell / columns) + p.random(0.2, 0.8)) * cellSize;
        drawBlot(x, y, radius * 1.6, colors.subarray(cell * 3, cell * 3 + 3));
        progress = (pass + (i + 1) / blots.length) / PASSES;
        yield 1 / blotsPerFrame;
      }
      previous = map;
    }
  }

  const painting = paint();

  return {
    step() {
      if (runFrame(painting, FRAME_BUDGET_MS)) progress = 1;
      return progress;
    },
  };
}

createStudio({
  id: 'watercolour',
  title: 'Watercolour',
  summary: 'Paints an image with soft, layered washes of see-through colour.',
  presets: {
    Wash: wash,
    Detailed: { ...wash, size: 5, detail: 8, layers: 12, bleed: 0.8, variation: 4 },
    'Wet and loose': { ...wash, size: 10, detail: 4, layers: 22, bleed: 1.6, variation: 10 },
  },
  controls: [
    { key: 'size', label: 'Largest wash (% of longest side)', type: 'range', min: 3, max: 15, step: 0.5, value: 7 },
    {
      key: 'detail', label: 'Detail', type: 'range', min: 1, max: 10, step: 1, value: 6,
      hint: 'Higher values add more small washes but take longer.',
    },
    {
      key: 'layers', label: 'Layers per wash', type: 'range', min: 6, max: 40, step: 1, value: 16,
      hint: 'More layers give softer edges but take longer.',
    },
    { key: 'bleed', label: 'Bleed', type: 'range', min: 0.3, max: 2, step: 0.1, value: 1 },
    { key: 'variation', label: 'Colour variation', type: 'range', min: 0, max: 30, step: 1, value: 6 },
    { key: 'paper', label: 'Paper colour', type: 'color', value: '#f7f3ea' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Large or detailed artwork may take longer.',
    },
  ],
  createRenderer,
});
