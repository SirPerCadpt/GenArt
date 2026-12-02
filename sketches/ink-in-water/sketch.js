/**
 * Ink in water: stirs an image like ink in water with a simple fluid simulation.
 * Based on Jos Stam's "Real-Time Fluid Dynamics for Games" (2003):
 * https://www-pt.autodesk.com/research/publications/real-time-fluid-dynamics
 * Instead of moving colours, it moves the position each pixel came from, so the image stays sharp.
 */
import { createPacer, runFrame } from '../../shared/frames.js';
import { createImageLayer, createLayer } from '../../shared/layers.js';
import { createSampler, flatten } from '../../shared/sampling.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const PREVIEW_PIXELS = 360_000;
const SOLVER_ROUNDS = 20; // Rounds that keep the water from being squeezed.
const FINISH_START = 0.9; // The rest of the progress bar covers the full-quality finish.

const swirl = {
  currents: 5, strength: 1, size: 12, steps: 300, detail: 160, calm: 0.5, background: '#ffffff', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const image = createImageLayer(source).canvas;
  const full = flatten(image, params.background, width, height);
  const shrink = Math.min(1, Math.sqrt(PREVIEW_PIXELS / (width * height)));
  const small = flatten(
    image,
    params.background,
    Math.max(1, Math.round(width * shrink)),
    Math.max(1, Math.round(height * shrink)),
  );
  const sampleFull = createSampler(full, width, height);
  const sampleSmall = createSampler(small, width, height);
  const preview = createLayer(small.width, small.height);
  const frame = preview.createImageData(small.width, small.height);

  // The water is a grid. Cells are square, and the outer ring of cells is a wall.
  const cellSize = Math.max(width, height) / params.detail;
  const columns = Math.max(3, Math.ceil(width / cellSize)) + 2;
  const rows = Math.max(3, Math.ceil(height / cellSize)) + 2;
  const size = columns * rows;
  let velocityX = new Float32Array(size);
  let velocityY = new Float32Array(size);
  let nextX = new Float32Array(size);
  let nextY = new Float32Array(size);
  let fromX = new Float32Array(size);
  let fromY = new Float32Array(size);
  let nextFromX = new Float32Array(size);
  let nextFromY = new Float32Array(size);
  const pressure = new Float32Array(size);
  const divergence = new Float32Array(size);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      fromX[row * columns + column] = (column - 0.5) * cellSize;
      fromY[row * columns + column] = (row - 0.5) * cellSize;
    }
  }

  // Each current pushes the water from one place, in a direction that slowly turns.
  const currents = Array.from({ length: params.currents }, () => ({
    x: p.random(1, columns - 1),
    y: p.random(1, rows - 1),
    angle: p.random(p.TWO_PI),
    turn: p.random(1000),
  }));
  let progress = 0;

  p.background(params.background);

  const index = (column, row) => row * columns + column;

  /** Reads a grid value between cells. */
  function blend(values, x, y) {
    const cx = Math.min(columns - 1.001, Math.max(0, x));
    const cy = Math.min(rows - 1.001, Math.max(0, y));
    const left = Math.floor(cx);
    const top = Math.floor(cy);
    const mixX = cx - left;
    const mixY = cy - top;
    const i = index(left, top);
    return (values[i] * (1 - mixX) + values[i + 1] * mixX) * (1 - mixY)
      + (values[i + columns] * (1 - mixX) + values[i + columns + 1] * mixX) * mixY;
  }

  function stopAtWalls() {
    for (let column = 0; column < columns; column += 1) {
      velocityX[index(column, 0)] = 0;
      velocityY[index(column, 0)] = 0;
      velocityX[index(column, rows - 1)] = 0;
      velocityY[index(column, rows - 1)] = 0;
    }
    for (let row = 0; row < rows; row += 1) {
      velocityX[index(0, row)] = 0;
      velocityY[index(0, row)] = 0;
      velocityX[index(columns - 1, row)] = 0;
      velocityY[index(columns - 1, row)] = 0;
    }
  }

  /** Removes the parts of the flow that would squeeze or stretch the water. */
  function keepVolume() {
    for (let row = 1; row < rows - 1; row += 1) {
      for (let column = 1; column < columns - 1; column += 1) {
        const i = index(column, row);
        divergence[i] = -0.5 * (velocityX[i + 1] - velocityX[i - 1] + velocityY[i + columns] - velocityY[i - columns]);
        pressure[i] = 0;
      }
    }
    for (let round = 0; round < SOLVER_ROUNDS; round += 1) {
      for (let row = 1; row < rows - 1; row += 1) {
        for (let column = 1; column < columns - 1; column += 1) {
          const i = index(column, row);
          pressure[i] = (divergence[i] + pressure[i - 1] + pressure[i + 1]
            + pressure[i - columns] + pressure[i + columns]) / 4;
        }
      }
    }
    for (let row = 1; row < rows - 1; row += 1) {
      for (let column = 1; column < columns - 1; column += 1) {
        const i = index(column, row);
        velocityX[i] -= 0.5 * (pressure[i + 1] - pressure[i - 1]);
        velocityY[i] -= 0.5 * (pressure[i + columns] - pressure[i - columns]);
      }
    }
    stopAtWalls();
  }

  /** Moves the values in the grid along with the water, by looking back along the flow. */
  function carry(step) {
    for (let row = 1; row < rows - 1; row += 1) {
      for (let column = 1; column < columns - 1; column += 1) {
        const i = index(column, row);
        const x = column - velocityX[i];
        const y = row - velocityY[i];
        nextX[i] = blend(velocityX, x, y) * (1 - params.calm * 0.02);
        nextY[i] = blend(velocityY, x, y) * (1 - params.calm * 0.02);
        nextFromX[i] = blend(fromX, x, y);
        nextFromY[i] = blend(fromY, x, y);
      }
    }
    [velocityX, nextX] = [nextX, velocityX];
    [velocityY, nextY] = [nextY, velocityY];
    [fromX, nextFromX] = [nextFromX, fromX];
    [fromY, nextFromY] = [nextFromY, fromY];
    stopAtWalls();

    const reach = Math.max(1, params.size / 100 * params.detail / 2);
    for (const current of currents) {
      const angle = current.angle + (p.noise(current.turn + step * 0.01) - 0.5) * p.TWO_PI;
      const pushX = Math.cos(angle) * params.strength * 0.05;
      const pushY = Math.sin(angle) * params.strength * 0.05;
      for (let row = Math.max(1, Math.floor(current.y - reach * 2)); row < Math.min(rows - 1, current.y + reach * 2); row += 1) {
        for (let column = Math.max(1, Math.floor(current.x - reach * 2)); column < Math.min(columns - 1, current.x + reach * 2); column += 1) {
          const falloff = Math.exp(-((column - current.x) ** 2 + (row - current.y) ** 2) / (reach * reach));
          velocityX[index(column, row)] += pushX * falloff;
          velocityY[index(column, row)] += pushY * falloff;
        }
      }
    }
    keepVolume();
  }

  /** Draws the image where the flow says each part of it has moved to, a few rows at a time. */
  function* drawImage(target, sample, scale) {
    const data = target.data;
    for (let y = 0; y < target.height; y += 1) {
      if (y % 32 === 0) yield 0;
      for (let x = 0; x < target.width; x += 1) {
        const gridX = ((x + 0.5) * scale) / cellSize + 0.5;
        const gridY = ((y + 0.5) * scale) / cellSize + 0.5;
        const color = sample(blend(fromX, gridX, gridY), blend(fromY, gridX, gridY));
        const i = (y * target.width + x) * 4;
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
        data[i + 3] = 255;
      }
    }
  }

  /** Each yield is the share of a frame's simulation steps that was just run. */
  function* stir() {
    const frames = Math.round(params.seconds * FPS * FINISH_START);
    const stepsPerFrame = Math.max(1, Math.round(params.steps / frames));
    const pace = createPacer(params.steps, frames);
    for (let step = 1; step <= params.steps; step += 1) {
      carry(step);
      progress = (step / params.steps) * FINISH_START;
      if (step % stepsPerFrame === 0 || step === params.steps) {
        yield* drawImage(frame, sampleSmall, width / small.width);
        preview.putImageData(frame, 0, 0);
        context.drawImage(preview.canvas, 0, 0, width, height);
      }
      yield* pace(step);
    }
    // The finished artwork uses the full image, row by row.
    const row = context.createImageData(width, 1);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const gridX = (x + 0.5) / cellSize + 0.5;
        const gridY = (y + 0.5) / cellSize + 0.5;
        const color = sampleFull(blend(fromX, gridX, gridY), blend(fromY, gridX, gridY));
        row.data[x * 4] = color[0];
        row.data[x * 4 + 1] = color[1];
        row.data[x * 4 + 2] = color[2];
        row.data[x * 4 + 3] = 255;
      }
      context.putImageData(row, 0, y);
      progress = FINISH_START + ((y + 1) / height) * (1 - FINISH_START);
      yield 0;
    }
  }

  const stirring = stir();

  return {
    step() {
      if (runFrame(stirring, FRAME_BUDGET_MS)) progress = 1;
      return progress;
    },
  };
}

createStudio({
  id: 'ink-in-water',
  title: 'Ink in water',
  summary: 'Stirs an image like ink in water, with swirling currents.',
  presets: {
    Swirl: swirl,
    Gentle: { ...swirl, currents: 3, strength: 0.6, size: 18, calm: 1 },
    Storm: { ...swirl, currents: 10, strength: 1.6, size: 8, steps: 450, calm: 0.2 },
  },
  controls: [
    { key: 'currents', label: 'Currents', type: 'range', min: 1, max: 16, step: 1, value: 5 },
    { key: 'strength', label: 'Current strength', type: 'range', min: 0.2, max: 3, step: 0.1, value: 1 },
    { key: 'size', label: 'Current width (% of longest side)', type: 'range', min: 3, max: 30, step: 1, value: 12 },
    {
      key: 'steps', label: 'Stirring steps', type: 'range', min: 50, max: 1000, step: 50, value: 300,
      hint: 'More steps make longer, more tangled swirls.',
    },
    {
      key: 'detail', label: 'Water detail (cells)', type: 'range', min: 60, max: 260, step: 10, value: 160,
      hint: 'More cells make finer swirls but take longer.',
    },
    { key: 'calm', label: 'Calming', type: 'range', min: 0, max: 2, step: 0.1, value: 0.5 },
    {
      key: 'background', label: 'Background', type: 'color', value: '#ffffff',
      hint: 'Shows through transparent images.',
    },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Large images look softer until the final full-quality pass, which takes extra time.',
    },
  ],
  createRenderer,
});
