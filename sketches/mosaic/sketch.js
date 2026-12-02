/**
 * Mosaic: lays rows of small tiles that follow the edges in an image, like a Roman mosaic.
 * Inspired by "Simulating Decorative Mosaics" (Hausner, 2001):
 * https://history.siggraph.org/?p=116956
 */
import { runFrame } from '../../shared/frames.js';
import { buildColorMap, buildDirectionMap, cellAt } from '../../shared/maps.js';
import { planStreamlines } from '../../shared/streamlines.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const MIN_TILE_PX = 4;
const DIRECTION_CELL = 0.5; // Percentage of the longest side.
const PALETTE_ROUNDS = 8;

const classic = {
  size: 1.2, grout: 0.15, smoothness: 10, irregular: 0.15, variation: 10, colors: '24', groutColor: '#e8e2d6', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const percent = Math.max(width, height) / 100;
  const tile = Math.max(MIN_TILE_PX, params.size * percent);
  let palette = null;
  let progress = 0;

  p.background(params.groutColor);

  /**
   * Chooses a limited set of tile colours from the image, like a box of tesserae.
   * It starts from evenly spaced shades and refines them with k-means, which needs no randomness.
   */
  function* choosePalette({ colors }, count) {
    const cells = colors.length / 3;
    const light = (i) => colors[i * 3] * 0.299 + colors[i * 3 + 1] * 0.587 + colors[i * 3 + 2] * 0.114;
    const byLight = Array.from({ length: cells }, (_, i) => i).sort((a, b) => light(a) - light(b));
    const centres = Array.from({ length: count }, (_, k) => {
      const i = byLight[Math.floor(((k + 0.5) / count) * cells)];
      return [colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]];
    });
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (let round = 0; round < PALETTE_ROUNDS; round += 1) {
      sums.forEach((sum) => sum.fill(0));
      for (let i = 0; i < cells; i += 1) {
        const k = nearestColor(centres, colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
        sums[k][0] += colors[i * 3];
        sums[k][1] += colors[i * 3 + 1];
        sums[k][2] += colors[i * 3 + 2];
        sums[k][3] += 1;
      }
      sums.forEach(([r, g, b, n], k) => {
        if (n > 0) centres[k] = [r / n, g / n, b / n];
      });
      yield 0;
    }
    return centres;
  }

  function nearestColor(centres, r, g, b) {
    let best = 0;
    let bestDistance = Infinity;
    for (let k = 0; k < centres.length; k += 1) {
      const distance = (centres[k][0] - r) ** 2 + (centres[k][1] - g) ** 2 + (centres[k][2] - b) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = k;
      }
    }
    return best;
  }

  function drawTile(x, y, angle, size, color) {
    const [r, g, b] = palette ? palette[nearestColor(palette, ...color)] : color;
    const shade = p.random(-params.variation, params.variation);
    const half = (size * (1 - params.grout)) / 2;
    context.save();
    context.translate(x, y);
    context.rotate(angle + p.random(-0.1, 0.1) * params.irregular * 4);
    context.beginPath();
    // Each corner moves a little, so tiles look hand-cut.
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      context.lineTo(
        cx * half + p.random(-1, 1) * half * params.irregular,
        cy * half + p.random(-1, 1) * half * params.irregular,
      );
    }
    context.closePath();
    context.fillStyle = `rgb(${Math.round(r + shade)}, ${Math.round(g + shade)}, ${Math.round(b + shade)})`;
    context.fill();
    context.restore();
  }

  /** Each yield is the share of a frame's tiles that was just laid. */
  function* layTiles() {
    const background = p.color(params.groutColor).levels;
    const tones = yield* buildColorMap(source, Math.max(1, tile / 2), background);
    const directions = yield* buildColorMap(source, Math.max(1, DIRECTION_CELL * percent), background);
    const angles = yield* buildDirectionMap(p, directions, params.smoothness);
    if (params.colors !== '0') palette = yield* choosePalette(tones, Number(params.colors));
    const lines = yield* planStreamlines({
      width,
      height,
      spacing: tile,
      start: { x: p.random(width), y: p.random(height) },
      angleAt: (x, y) => angles[cellAt(directions, x, y)],
    });

    // Points on a line are half a tile apart, so every second point gets a tile.
    const tiles = lines.reduce((sum, points) => sum + Math.ceil(points.length / 2), 0);
    const tilesPerFrame = Math.ceil(tiles / (params.seconds * FPS));
    let laid = 0;
    for (const points of lines) {
      for (let i = 0; i < points.length; i += 2) {
        const before = points[Math.max(0, i - 1)];
        const after = points[Math.min(points.length - 1, i + 1)];
        const angle = Math.atan2(after.y - before.y, after.x - before.x);
        const { x, y, taper } = points[i];
        const cell = cellAt(tones, x, y);
        // Tiles shrink where rows of tiles squeeze together.
        drawTile(x, y, angle, tile * (0.6 + 0.4 * taper), tones.colors.subarray(cell * 3, cell * 3 + 3));
        laid += 1;
        progress = laid / tiles;
        yield 1 / tilesPerFrame;
      }
    }
  }

  const mosaic = layTiles();

  return {
    step() {
      if (runFrame(mosaic, FRAME_BUDGET_MS)) progress = 1;
      return progress;
    },
  };
}

createStudio({
  id: 'mosaic',
  title: 'Mosaic',
  summary: 'Lays rows of small tiles that follow the shapes in an image.',
  presets: {
    Classic: classic,
    'Dark grout': { ...classic, groutColor: '#2a2522', grout: 0.2 },
    'Small tiles': { ...classic, size: 0.7, smoothness: 6, colors: '0' },
    'Large tiles': { ...classic, size: 2, irregular: 0.25, colors: '12' },
  },
  controls: [
    {
      key: 'size', label: 'Tile size (% of longest side)', type: 'range', min: 0.4, max: 4, step: 0.1, value: 1.2,
      hint: 'Smaller tiles show more detail but take longer.',
    },
    { key: 'grout', label: 'Gap between tiles', type: 'range', min: 0, max: 0.4, step: 0.05, value: 0.15 },
    {
      key: 'smoothness', label: 'Flow smoothness', type: 'range', min: 2, max: 40, step: 1, value: 10,
      hint: 'Lower values follow small details. Higher values make calmer rows.',
    },
    { key: 'irregular', label: 'Hand-cut look', type: 'range', min: 0, max: 0.4, step: 0.05, value: 0.15 },
    { key: 'variation', label: 'Colour variation', type: 'range', min: 0, max: 40, step: 1, value: 10 },
    {
      key: 'colors', label: 'Tile colours', type: 'select', value: '24',
      options: [
        { value: '0', label: 'Exact colours' },
        { value: '48', label: '48 colours' },
        { value: '24', label: '24 colours' },
        { value: '12', label: '12 colours' },
      ],
    },
    { key: 'groutColor', label: 'Grout colour', type: 'color', value: '#e8e2d6' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'The rows are planned first, so drawing may take a moment to start.',
    },
  ],
  createRenderer,
});
