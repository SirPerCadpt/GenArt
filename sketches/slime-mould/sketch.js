/**
 * Slime mould: particles follow and leave trails, which grow into veins that reveal an image.
 * Based on Jeff Jones's model: https://arxiv.org/abs/1503.06579
 */
import { runFrame } from '../../shared/frames.js';
import { createImageLayer, createLayer } from '../../shared/layers.js';
import { buildColorMap } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const DEPOSIT = 5; // Trail left by each successful move, as in the original model.
const FADE = 0.1; // Share of the trail lost in each step, as in the original model.
const VISIBILITY = 0.22; // Higher values make faint trails easier to see.
const EDGE_GAIN = 4;
const PARTICLES_PER_SLICE = 4096; // Splits each step, so one step can't hold up a frame.

const veins = {
  follow: 'edges', attraction: 0.5, population: 12, sensorAngle: 25, sensorDistance: 9, turn: 45,
  mapSize: 600, steps: 500, background: '#07090d', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const image = createImageLayer(source).canvas;
  const artwork = createLayer(width, height);
  const sensorCos = Math.cos(p.radians(params.sensorAngle));
  const sensorSin = Math.sin(p.radians(params.sensorAngle));
  const turn = p.radians(params.turn);
  let progress = 0;
  let shown = 0;
  let showTrail = () => {};

  p.background(params.background);

  /** Finds how strongly each cell attracts particles, from 0 to 1. */
  function findFood({ columns, rows, colors }) {
    const light = new Float32Array(columns * rows);
    for (let i = 0; i < light.length; i += 1) {
      light[i] = (colors[i * 3] * 0.299 + colors[i * 3 + 1] * 0.587 + colors[i * 3 + 2] * 0.114) / 255;
    }
    if (params.follow === 'light') return light;
    if (params.follow === 'dark') return light.map((value) => 1 - value);
    return light.map((value, i) => {
      const column = i % columns;
      const row = Math.floor(i / columns);
      const right = light[row * columns + Math.min(columns - 1, column + 1)];
      const below = light[Math.min(rows - 1, row + 1) * columns + column];
      return Math.min(1, Math.hypot(right - value, below - value) * EDGE_GAIN);
    });
  }

  /** Spreads the trail with a 3 × 3 average, then fades it and adds food. */
  function spread(trail, food, rowSums, columns, rows) {
    // Adding across and then down gives the same average as reading all nine cells.
    for (let row = 0; row < rows; row += 1) {
      const start = row * columns;
      const end = start + columns - 1;
      for (let i = start; i <= end; i += 1) {
        rowSums[i] = trail[i === start ? i : i - 1] + trail[i] + trail[i === end ? i : i + 1];
      }
    }
    const share = (1 - FADE) / 9;
    for (let row = 0; row < rows; row += 1) {
      const start = row * columns;
      const above = row === 0 ? 0 : -columns;
      const below = row === rows - 1 ? 0 : columns;
      for (let i = start; i < start + columns; i += 1) {
        trail[i] = (rowSums[i + above] + rowSums[i] + rowSums[i + below]) * share
          + food[i] * params.attraction;
      }
    }
  }

  /** Each yield is the share of a frame's simulation steps that was just run. */
  function* grow() {
    const cellSize = Math.max(1, Math.max(width, height) / params.mapSize);
    const map = yield* buildColorMap(source, cellSize, p.color(params.background).levels);
    const { columns, rows } = map;
    const size = columns * rows;
    const food = findFood(map);
    const trail = new Float32Array(size);
    const rowSums = new Float32Array(size);

    // Start each particle in its own cell, facing a random direction.
    const count = Math.max(1, Math.floor((size * params.population) / 100));
    const cells = Uint32Array.from({ length: size }, (_, i) => i);
    const occupied = new Uint8Array(size);
    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    const headings = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      const other = i + Math.floor(p.random(size - i));
      [cells[i], cells[other]] = [cells[other], cells[i]];
      occupied[cells[i]] = 1;
      xs[i] = (cells[i] % columns) + 0.5;
      ys[i] = Math.floor(cells[i] / columns) + 0.5;
      headings[i] = p.random(p.TWO_PI);
    }
    yield 0;

    /** Reads the trail at a position, or returns -1 outside the image. */
    function sense(x, y) {
      if (x < 0 || y < 0 || x >= columns || y >= rows) return -1;
      return trail[Math.floor(y) * columns + Math.floor(x)];
    }

    function move(i) {
      const x = xs[i] + Math.cos(headings[i]);
      const y = ys[i] + Math.sin(headings[i]);
      const from = cells[i];
      const inside = x >= 0 && y >= 0 && x < columns && y < rows;
      const to = inside ? Math.floor(y) * columns + Math.floor(x) : from;
      // A move can stay in the same cell, because positions aren't whole numbers.
      if (!inside || (to !== from && occupied[to])) {
        headings[i] = p.random(p.TWO_PI);
        return;
      }
      occupied[from] = 0;
      occupied[to] = 1;
      cells[i] = to;
      xs[i] = x;
      ys[i] = y;
      trail[to] += DEPOSIT;
    }

    function steer(i) {
      const x = xs[i];
      const y = ys[i];
      const aheadX = Math.cos(headings[i]) * params.sensorDistance;
      const aheadY = Math.sin(headings[i]) * params.sensorDistance;
      const ahead = sense(x + aheadX, y + aheadY);
      // Rotate the forward sensor to find the other two, instead of working out more angles.
      const left = sense(
        x + aheadX * sensorCos + aheadY * sensorSin,
        y + aheadY * sensorCos - aheadX * sensorSin,
      );
      const right = sense(
        x + aheadX * sensorCos - aheadY * sensorSin,
        y + aheadY * sensorCos + aheadX * sensorSin,
      );
      if (ahead < 0 || left < 0 || right < 0) headings[i] += turn; // Stops veins sticking to the edges.
      else if (ahead > left && ahead > right) return;
      else if (ahead < left && ahead < right) headings[i] += p.random() < 0.5 ? -turn : turn;
      else if (left < right) headings[i] += turn;
      else if (right < left) headings[i] -= turn;
    }

    const mask = createLayer(columns, rows);
    const maskData = mask.createImageData(columns, rows);
    showTrail = () => {
      for (let i = 0; i < size; i += 1) {
        maskData.data[i * 4 + 3] = 255 * (1 - Math.exp(-trail[i] * VISIBILITY));
      }
      mask.putImageData(maskData, 0, 0);
      // Show the full-size image through the trail, then put the background behind it.
      artwork.globalCompositeOperation = 'copy';
      artwork.imageSmoothingQuality = 'high';
      artwork.drawImage(mask.canvas, 0, 0, columns * cellSize, rows * cellSize);
      artwork.globalCompositeOperation = 'source-in';
      artwork.drawImage(image, 0, 0);
      artwork.globalCompositeOperation = 'destination-over';
      artwork.fillStyle = params.background;
      artwork.fillRect(0, 0, width, height);
      context.drawImage(artwork.canvas, 0, 0);
    };

    const stepsPerFrame = Math.ceil(params.steps / (params.seconds * FPS));
    for (let step = 1; step <= params.steps; step += 1) {
      for (let i = 0; i < count; i += 1) {
        move(i);
        steer(i);
        if (i % PARTICLES_PER_SLICE === 0) yield 0;
      }
      spread(trail, food, rowSums, columns, rows);
      progress = step / params.steps;
      yield 1 / stepsPerFrame;
    }
  }

  const growth = grow();

  return {
    step() {
      if (runFrame(growth, FRAME_BUDGET_MS)) progress = 1;
      // Only show complete steps, so partly moved trails don't flicker.
      if (progress > shown) {
        showTrail();
        shown = progress;
      }
      return progress;
    },
  };
}

createStudio({
  id: 'slime-mould',
  title: 'Slime mould',
  summary: 'Grows a network of living veins that reveals an image.',
  defaultSource: 'lisboa1.jpg',
  presets: {
    Veins: veins,
    Threads: {
      ...veins, attraction: 0.3, population: 8, sensorAngle: 20, sensorDistance: 5, turn: 30, mapSize: 800,
    },
    Network: { ...veins, follow: 'dark', attraction: 0.1, sensorAngle: 45, sensorDistance: 15 },
    Glow: { ...veins, follow: 'light', attraction: 0.3, population: 18 },
  },
  controls: [
    {
      key: 'follow', label: 'Attracted to', type: 'select', value: 'edges',
      options: [
        { value: 'edges', label: 'Edges' },
        { value: 'light', label: 'Light areas' },
        { value: 'dark', label: 'Dark areas' },
      ],
    },
    {
      key: 'attraction', label: 'Attraction', type: 'range', min: 0, max: 2, step: 0.1, value: 0.5,
      hint: 'Higher values show more of the image. Lower values give the veins more freedom.',
    },
    {
      key: 'population', label: 'Particles (% of trail map)', type: 'range', min: 2, max: 20, step: 1, value: 12,
      hint: 'More particles take longer.',
    },
    { key: 'sensorAngle', label: 'Sensor angle (°)', type: 'range', min: 5, max: 90, step: 5, value: 25 },
    {
      key: 'sensorDistance', label: 'Sensor distance (trail cells)', type: 'range', min: 2, max: 25, step: 1, value: 9,
      hint: 'Longer distances make larger gaps between veins.',
    },
    { key: 'turn', label: 'Turn angle (°)', type: 'range', min: 5, max: 90, step: 5, value: 45 },
    {
      key: 'mapSize', label: 'Longest side of trail map (cells)', type: 'range', min: 200, max: 800, step: 50, value: 600,
      hint: 'More cells make finer veins but take longer.',
    },
    { key: 'steps', label: 'Growth steps', type: 'range', min: 50, max: 1500, step: 50, value: 500 },
    { key: 'background', label: 'Background', type: 'color', value: '#07090d' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Large trail maps may take longer.',
    },
  ],
  createRenderer,
});
