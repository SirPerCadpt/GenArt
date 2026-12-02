/**
 * Stippling: spreads dots until their spacing matches the image's light and dark areas.
 * Based on weighted Voronoi stippling (Secord, 2002):
 * https://www.cs.ubc.ca/labs/imager/tr/2002/secord2002b/secord.2002b.pdf
 * It can also join the dots into one continuous line.
 */
import { createPacer, runFrame } from '../../shared/frames.js';
import { buildColorMap } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const MAP_SIZE = 400; // Longest side of the density map, in cells.
const DOT_STEPS = 0.7; // Share of the progress bar for moving dots. The rest draws the line.
const LINE_PASSES = 2; // Rounds of untangling the line.
const NEIGHBOURS = 8; // Nearby dots each dot checks when untangling the line.

const stipple = {
  dots: 6000, iterations: 30, size: 0.6, contrast: 1.4, style: 'dots', ink: '#1c1b19', paper: '#f6f2e9', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const spacing = Math.sqrt((width * height) / params.dots);
  // Light dots on a dark background gather in the image's light areas instead.
  const lightInk = p.brightness(p.color(params.ink)) > p.brightness(p.color(params.paper));
  let progress = 0;

  p.background(params.paper);

  /** Finds the dots closest to each other with a grid, instead of checking every pair. */
  function createGrid(xs, ys, cellSize) {
    const columns = Math.ceil(width / cellSize);
    const rows = Math.ceil(height / cellSize);
    const cells = Array.from({ length: columns * rows }, () => []);
    const cellOf = (x, y) => Math.min(rows - 1, Math.floor(y / cellSize)) * columns
      + Math.min(columns - 1, Math.floor(x / cellSize));
    for (let i = 0; i < xs.length; i += 1) cells[cellOf(xs[i], ys[i])].push(i);

    /** Returns the closest dots to a point, nearest first, searching outwards ring by ring. */
    function nearest(x, y, count, skip = () => false) {
      const column = Math.min(columns - 1, Math.floor(x / cellSize));
      const row = Math.min(rows - 1, Math.floor(y / cellSize));
      const found = [];
      for (let ring = 0; ring < Math.max(columns, rows); ring += 1) {
        for (let r = row - ring; r <= row + ring; r += 1) {
          if (r < 0 || r >= rows) continue;
          for (let c = column - ring; c <= column + ring; c += 1) {
            if (c < 0 || c >= columns) continue;
            if (Math.max(Math.abs(r - row), Math.abs(c - column)) !== ring) continue;
            for (const i of cells[r * columns + c]) {
              if (!skip(i)) found.push([(xs[i] - x) ** 2 + (ys[i] - y) ** 2, i]);
            }
          }
        }
        // Dots further out than this ring can't be closer than the ones already found.
        const reach = ring * cellSize;
        if (found.length >= count) {
          found.sort((a, b) => a[0] - b[0]);
          if (found[count - 1][0] <= reach * reach) break;
        }
      }
      found.sort((a, b) => a[0] - b[0]);
      return found.slice(0, count).map(([, i]) => i);
    }
    return { nearest, cells, cellOf };
  }

  function drawDots(xs, ys, weights) {
    context.fillStyle = params.paper;
    context.fillRect(0, 0, width, height);
    context.fillStyle = params.ink;
    for (let i = 0; i < xs.length; i += 1) {
      // Dots in darker areas are slightly larger.
      const radius = spacing * params.size * 0.5 * (0.6 + 0.4 * weights[i]);
      context.beginPath();
      context.arc(xs[i], ys[i], radius, 0, p.TWO_PI);
      context.fill();
    }
  }

  /** Each yield is the share of a frame's work that was just done. */
  function* stippleImage() {
    const cellSize = Math.max(1, Math.max(width, height) / MAP_SIZE);
    const map = yield* buildColorMap(source, cellSize, p.color(params.paper).levels);
    const { columns, rows, colors } = map;
    const density = new Float32Array(columns * rows);
    let total = 0;
    for (let i = 0; i < density.length; i += 1) {
      const light = (colors[i * 3] * 0.299 + colors[i * 3 + 1] * 0.587 + colors[i * 3 + 2] * 0.114) / 255;
      density[i] = (lightInk ? light : 1 - light) ** params.contrast;
      total += density[i];
    }
    yield 0;

    // Place dots where the image is dark. A blank image spreads them evenly.
    const count = params.dots;
    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    const weights = new Float32Array(count);
    const even = total === 0;
    for (let i = 0; i < count; i += 1) {
      for (let attempt = 0; attempt < 30; attempt += 1) {
        xs[i] = p.random(width);
        ys[i] = p.random(height);
        const cell = Math.min(rows - 1, Math.floor(ys[i] / cellSize)) * columns
          + Math.min(columns - 1, Math.floor(xs[i] / cellSize));
        if (even || p.random() < density[cell]) break;
      }
    }

    // Move each dot to the darkness-weighted centre of the area closest to it.
    const steps = params.style === 'line' ? DOT_STEPS : 1;
    const pace = createPacer(params.iterations, Math.round(params.seconds * FPS * steps));
    const sumX = new Float64Array(count);
    const sumY = new Float64Array(count);
    const sum = new Float64Array(count);
    const area = new Float64Array(count);
    for (let iteration = 1; iteration <= params.iterations; iteration += 1) {
      const grid = createGrid(xs, ys, spacing);
      sumX.fill(0);
      sumY.fill(0);
      sum.fill(0);
      area.fill(0);
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const weight = even ? 1 : density[row * columns + column];
          const x = (column + 0.5) * cellSize;
          const y = (row + 0.5) * cellSize;
          const [i] = grid.nearest(x, y, 1);
          area[i] += 1;
          if (weight <= 0) continue;
          sumX[i] += x * weight;
          sumY[i] += y * weight;
          sum[i] += weight;
        }
        if (row % 16 === 0) yield 0;
      }
      let largest = 0;
      for (let i = 0; i < count; i += 1) largest = Math.max(largest, area[i]);
      for (let i = 0; i < count; i += 1) {
        if (sum[i] > 0) {
          xs[i] = Math.min(width - 0.01, sumX[i] / sum[i]);
          ys[i] = Math.min(height - 0.01, sumY[i] / sum[i]);
        }
        // Dots with small areas are in dark places.
        weights[i] = largest > 0 ? 1 - Math.min(1, area[i] / largest) : 0;
      }
      drawDots(xs, ys, weights);
      progress = (iteration / params.iterations) * steps;
      yield* pace(iteration);
    }
    if (params.style === 'dots') return;

    // Join the dots, always going to the nearest unvisited one.
    const grid = createGrid(xs, ys, spacing);
    const visited = new Uint8Array(count);
    const tour = [0];
    visited[0] = 1;
    for (let k = 1; k < count; k += 1) {
      const last = tour[k - 1];
      const [next] = grid.nearest(xs[last], ys[last], 1, (i) => visited[i] === 1);
      tour.push(next);
      visited[next] = 1;
      if (k % 256 === 0) yield 0;
    }

    // Untangle crossings by reversing parts of the line, checking only nearby dots.
    const position = new Int32Array(count);
    const length = (a, b) => Math.hypot(xs[a] - xs[b], ys[a] - ys[b]);
    for (let pass = 0; pass < LINE_PASSES; pass += 1) {
      tour.forEach((dot, i) => { position[dot] = i; });
      for (let i = 0; i < count - 1; i += 1) {
        const a = tour[i];
        const b = tour[i + 1];
        for (const c of grid.nearest(xs[a], ys[a], NEIGHBOURS)) {
          const j = position[c];
          if (j <= i + 1 || j >= count - 1) continue;
          const d = tour[j + 1];
          if (length(a, c) + length(b, d) < length(a, b) + length(c, d) - 1e-9) {
            for (let left = i + 1, right = j; left < right; left += 1, right -= 1) {
              [tour[left], tour[right]] = [tour[right], tour[left]];
              position[tour[left]] = left;
              position[tour[right]] = right;
            }
            break;
          }
        }
        if (i % 256 === 0) yield 0;
      }
    }

    context.fillStyle = params.paper;
    context.fillRect(0, 0, width, height);
    const pointsPerFrame = Math.ceil(count / (params.seconds * FPS * (1 - DOT_STEPS)));
    for (let k = 1; k < count; k += 1) {
      // Set every time, because each frame restores the canvas settings.
      context.strokeStyle = params.ink;
      context.lineWidth = Math.max(0.5, spacing * params.size * 0.25);
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(xs[tour[k - 1]], ys[tour[k - 1]]);
      context.lineTo(xs[tour[k]], ys[tour[k]]);
      context.stroke();
      progress = DOT_STEPS + (k / (count - 1)) * (1 - DOT_STEPS);
      yield 1 / pointsPerFrame;
    }
  }

  const stippling = stippleImage();

  return {
    step() {
      context.save();
      if (runFrame(stippling, FRAME_BUDGET_MS)) progress = 1;
      context.restore();
      return progress;
    },
  };
}

createStudio({
  id: 'stippling',
  title: 'Stippling',
  summary: 'Draws an image with evenly spread dots, or one continuous line.',
  presets: {
    Stipple: stipple,
    Fine: { ...stipple, dots: 14000, size: 0.55, contrast: 1.2 },
    'One line': { ...stipple, dots: 8000, size: 0.7, contrast: 2.2, style: 'line' },
    'White on black': { ...stipple, dots: 8000, contrast: 0.8, ink: '#f4f1ea', paper: '#111215' },
  },
  controls: [
    {
      key: 'dots', label: 'Dots', type: 'range', min: 500, max: 20000, step: 500, value: 6000,
      hint: 'More dots show more detail but take longer.',
    },
    { key: 'iterations', label: 'Spreading rounds', type: 'range', min: 1, max: 60, step: 1, value: 30 },
    { key: 'size', label: 'Dot size', type: 'range', min: 0.2, max: 1.5, step: 0.05, value: 0.6 },
    {
      key: 'contrast', label: 'Contrast', type: 'range', min: 0.5, max: 3, step: 0.1, value: 1.4,
      hint: 'Higher values leave areas with little ink emptier.',
    },
    {
      key: 'style', label: 'Draw as', type: 'select', value: 'dots',
      options: [{ value: 'dots', label: 'Dots' }, { value: 'line', label: 'One continuous line' }],
    },
    { key: 'ink', label: 'Ink colour', type: 'color', value: '#1c1b19' },
    { key: 'paper', label: 'Paper colour', type: 'color', value: '#f6f2e9' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Many dots may take longer.',
    },
  ],
  createRenderer,
});
