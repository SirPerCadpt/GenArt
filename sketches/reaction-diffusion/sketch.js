/**
 * Reaction–diffusion: grows Gray-Scott patterns whose feed and kill rates follow the image.
 * Based on Karl Sims's explanation: https://karlsims.com/rd.html
 */
import { runFrame } from '../../shared/frames.js';
import { createImageLayer, createLayer, createMaskedLayer } from '../../shared/layers.js';
import { buildColorMap } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const SEED_SPACING = 12; // Average distance between starting spots, in cells.
const SEED_RADIUS = 3; // Smaller starting spots die out in some patterns.
const SHOW_FROM = 0.12; // Chemical levels shown from fully transparent ...
const SHOW_TO = 0.3; // ... to fully visible.

// Feed and kill rates that give each pattern, from Karl Sims's and Robert Munafo's maps.
const PATTERNS = {
  coral: { label: 'Coral', feed: 0.0545, kill: 0.062 },
  spots: { label: 'Spots', feed: 0.035, kill: 0.065 },
  maze: { label: 'Maze', feed: 0.029, kill: 0.057 },
  holes: { label: 'Holes', feed: 0.039, kill: 0.058 },
  cells: { label: 'Dividing cells', feed: 0.0367, kill: 0.0649 },
};
const patternOptions = Object.entries(PATTERNS).map(([value, { label }]) => ({ value, label }));

const coral = {
  dark: 'coral', light: 'spots', mapSize: 400, steps: 2500, color: 'image',
  ink: '#1b1f3a', background: '#f2ede3', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const image = createImageLayer(source).canvas;
  const artwork = createMaskedLayer(width, height, params.background);
  const fill = params.color === 'image' ? image : params.ink;
  let progress = 0;
  let shown = 0;
  let show = () => {};

  p.background(params.background);

  /** Each yield is the share of a frame's simulation steps that was just run. */
  function* grow() {
    const cellSize = Math.max(1, Math.max(width, height) / params.mapSize);
    const map = yield* buildColorMap(source, cellSize, p.color(params.background).levels);
    const { columns, rows, colors } = map;
    const size = columns * rows;
    const dark = PATTERNS[params.dark];
    const light = PATTERNS[params.light];

    // Light areas get one pattern and dark areas the other, with a smooth change in between.
    const feed = new Float32Array(size);
    const kill = new Float32Array(size);
    for (let i = 0; i < size; i += 1) {
      const brightness = (colors[i * 3] * 0.299 + colors[i * 3 + 1] * 0.587 + colors[i * 3 + 2] * 0.114) / 255;
      feed[i] = dark.feed + (light.feed - dark.feed) * brightness;
      kill[i] = dark.kill + (light.kill - dark.kill) * brightness;
    }

    let u = new Float32Array(size).fill(1);
    let v = new Float32Array(size);
    let nextU = new Float32Array(size);
    let nextV = new Float32Array(size);
    const seeds = Math.max(1, Math.round(size / (SEED_SPACING * SEED_SPACING)));
    for (let s = 0; s < seeds; s += 1) {
      const x = Math.floor(p.random(columns));
      const y = Math.floor(p.random(rows));
      for (let row = Math.max(0, y - SEED_RADIUS); row <= Math.min(rows - 1, y + SEED_RADIUS); row += 1) {
        for (let column = Math.max(0, x - SEED_RADIUS); column <= Math.min(columns - 1, x + SEED_RADIUS); column += 1) {
          u[row * columns + column] = 0.5;
          v[row * columns + column] = 0.25;
        }
      }
    }
    yield 0;

    const mask = createLayer(columns, rows);
    const maskData = mask.createImageData(columns, rows);
    show = () => {
      for (let i = 0; i < size; i += 1) {
        const level = Math.min(1, Math.max(0, (v[i] - SHOW_FROM) / (SHOW_TO - SHOW_FROM)));
        maskData.data[i * 4 + 3] = 255 * level * level * (3 - 2 * level);
      }
      mask.putImageData(maskData, 0, 0);
      artwork.draw(context, mask.canvas, cellSize, fill);
    };

    const stepsPerFrame = Math.ceil(params.steps / (params.seconds * FPS));
    for (let step = 1; step <= params.steps; step += 1) {
      for (let row = 0; row < rows; row += 1) {
        // Edges copy their neighbours, so the pattern doesn't leak out of the image.
        const up = row === 0 ? 0 : -columns;
        const down = row === rows - 1 ? 0 : columns;
        for (let column = 0; column < columns; column += 1) {
          const i = row * columns + column;
          const left = column === 0 ? 0 : -1;
          const right = column === columns - 1 ? 0 : 1;
          const spreadU = (u[i + left] + u[i + right] + u[i + up] + u[i + down]) * 0.2
            + (u[i + up + left] + u[i + up + right] + u[i + down + left] + u[i + down + right]) * 0.05 - u[i];
          const spreadV = (v[i + left] + v[i + right] + v[i + up] + v[i + down]) * 0.2
            + (v[i + up + left] + v[i + up + right] + v[i + down + left] + v[i + down + right]) * 0.05 - v[i];
          const reaction = u[i] * v[i] * v[i];
          nextU[i] = u[i] + spreadU - reaction + feed[i] * (1 - u[i]);
          nextV[i] = v[i] + spreadV * 0.5 + reaction - (kill[i] + feed[i]) * v[i];
        }
      }
      [u, nextU] = [nextU, u];
      [v, nextV] = [nextV, v];
      progress = step / params.steps;
      yield 1 / stepsPerFrame;
    }
  }

  const growth = grow();

  return {
    step() {
      if (runFrame(growth, FRAME_BUDGET_MS)) progress = 1;
      if (progress > shown) {
        show();
        shown = progress;
      }
      return progress;
    },
  };
}

createStudio({
  id: 'reaction-diffusion',
  title: 'Reaction–diffusion',
  summary: 'Grows coral, spots and mazes that follow the light and dark of an image.',
  presets: {
    'Coral and spots': coral,
    'Maze ink': { ...coral, dark: 'maze', light: 'spots', color: 'ink' },
    'Dividing cells': { ...coral, dark: 'cells', light: 'coral', mapSize: 450, steps: 3500 },
  },
  controls: [
    { key: 'dark', label: 'Pattern in dark areas', type: 'select', value: 'coral', options: patternOptions },
    { key: 'light', label: 'Pattern in light areas', type: 'select', value: 'spots', options: patternOptions },
    {
      key: 'mapSize', label: 'Longest side of pattern (cells)', type: 'range', min: 200, max: 800, step: 50, value: 400,
      hint: 'More cells make finer patterns but take longer.',
    },
    {
      key: 'steps', label: 'Growth steps', type: 'range', min: 500, max: 8000, step: 250, value: 2500,
      hint: 'More steps let the pattern spread further and settle.',
    },
    {
      key: 'color', label: 'Pattern colour', type: 'select', value: 'image',
      options: [{ value: 'image', label: 'Image colours' }, { value: 'ink', label: 'Ink colour' }],
    },
    { key: 'ink', label: 'Ink colour', type: 'color', value: '#1b1f3a' },
    { key: 'background', label: 'Background', type: 'color', value: '#f2ede3' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Large patterns may take longer.',
    },
  ],
  createRenderer,
});
