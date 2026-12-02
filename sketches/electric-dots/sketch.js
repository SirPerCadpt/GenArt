/**
 * Electric dots: charged dots push each other apart while dark areas pull them in.
 * Inspired by electrostatic halftoning (Schmaltz and others, 2010):
 * https://www.mia.uni-saarland.de/Research/Electrostatic_Halftoning/model.shtml
 * Instead of comparing every pair of dots, it compares where the dots are with where the image
 * wants them on a blurred grid, and adds a short-range push between neighbours.
 */
import { createPacer, runFrame } from '../../shared/frames.js';
import { buildColorMap } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const BLUR_ROUNDS = 3;
const MAX_NEIGHBOURS = 64; // Nearby dots each dot checks. Only very crowded areas, such as tiny images, reach it.
const PIXELS_PER_DOT = 4; // Small images get fewer dots.
const PULL = 6; // How strongly the image pulls dots, compared with dots pushing each other.

const halftone = {
  dots: 8000, steps: 120, size: 0.6, contrast: 2, trails: 'off', ink: '#151515', paper: '#f5f2ea', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const count = Math.max(1, Math.min(params.dots, Math.floor((width * height) / PIXELS_PER_DOT)));
  const spacing = Math.sqrt((width * height) / count);
  const radius = Math.max(0.5, spacing * params.size * 0.5);
  // Light dots on a dark background gather in the image's light areas.
  const lightInk = p.brightness(p.color(params.ink)) > p.brightness(p.color(params.paper));
  let progress = 0;

  p.background(params.paper);

  /** Blurs a grid in place with repeated 3 × 3 averages. */
  function blur(values, columns, rows, scratch) {
    for (let round = 0; round < BLUR_ROUNDS; round += 1) {
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          let total = 0;
          let n = 0;
          for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r += 1) {
            for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c += 1) {
              total += values[r * columns + c];
              n += 1;
            }
          }
          scratch[row * columns + column] = total / n;
        }
      }
      values.set(scratch);
    }
  }

  function draw(xs, ys, fade) {
    if (fade) {
      // A see-through background leaves fading trails behind moving dots.
      context.globalAlpha = 0.25;
      context.fillStyle = params.paper;
      context.fillRect(0, 0, width, height);
      context.globalAlpha = 1;
    } else {
      context.fillStyle = params.paper;
      context.fillRect(0, 0, width, height);
    }
    context.fillStyle = params.ink;
    for (let i = 0; i < count; i += 1) {
      context.beginPath();
      context.arc(xs[i], ys[i], radius, 0, p.TWO_PI);
      context.fill();
    }
  }

  /** Each yield is the share of a frame's steps that was just done. */
  function* move() {
    // Grid cells about two dots wide give a smooth density without losing detail.
    const cellSize = Math.max(1, spacing * 2);
    const map = yield* buildColorMap(source, cellSize, p.color(params.paper).levels);
    const { columns, rows, colors } = map;
    const size = columns * rows;
    const wanted = new Float32Array(size);
    let total = 0;
    for (let i = 0; i < size; i += 1) {
      const light = (colors[i * 3] * 0.299 + colors[i * 3 + 1] * 0.587 + colors[i * 3 + 2] * 0.114) / 255;
      wanted[i] = (lightInk ? light : 1 - light) ** params.contrast + 0.02;
      total += wanted[i];
    }
    // The image holds as much charge as all the dots together, so they balance out.
    for (let i = 0; i < size; i += 1) wanted[i] *= count / total;

    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      xs[i] = p.random(width);
      ys[i] = p.random(height);
    }
    const charge = new Float32Array(size);
    const scratch = new Float32Array(size);
    const neighbours = Array.from({ length: size }, () => []);
    const cellOf = (x, y) => Math.min(rows - 1, Math.floor(y / cellSize)) * columns
      + Math.min(columns - 1, Math.floor(x / cellSize));
    yield 0;

    const frames = params.seconds * FPS;
    const stepsPerFrame = Math.max(1, Math.round(params.steps / frames));
    const pace = createPacer(params.steps, frames);
    for (let step = 1; step <= params.steps; step += 1) {
      // Extra dots make a positive charge and missing dots a negative one. Dots move downhill.
      charge.fill(0);
      neighbours.forEach((list) => { list.length = 0; });
      for (let i = 0; i < count; i += 1) {
        const cell = cellOf(xs[i], ys[i]);
        charge[cell] += 1;
        neighbours[cell].push(i);
      }
      for (let i = 0; i < size; i += 1) charge[i] -= wanted[i];
      blur(charge, columns, rows, scratch);

      // Large steps at first, then smaller ones, so the dots settle.
      const stepSize = spacing * 0.6 * (1 - (step - 1) / params.steps) + spacing * 0.05;
      for (let i = 0; i < count; i += 1) {
        const column = Math.min(columns - 1, Math.floor(xs[i] / cellSize));
        const row = Math.min(rows - 1, Math.floor(ys[i] / cellSize));
        const at = (c, r) => charge[Math.min(rows - 1, Math.max(0, r)) * columns + Math.min(columns - 1, Math.max(0, c))];
        let forceX = (at(column - 1, row) - at(column + 1, row)) * PULL;
        let forceY = (at(column, row - 1) - at(column, row + 1)) * PULL;
        // Nearby dots push each other apart, which spreads them evenly.
        let checked = 0;
        for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r += 1) {
          for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c += 1) {
            for (const j of neighbours[r * columns + c]) {
              if (j === i) continue;
              if (checked === MAX_NEIGHBOURS) break;
              checked += 1;
              const dx = xs[i] - xs[j];
              const dy = ys[i] - ys[j];
              const distanceSquared = dx * dx + dy * dy;
              if (distanceSquared === 0 || distanceSquared > spacing * spacing * 4) continue;
              const push = spacing / distanceSquared;
              forceX += dx * push * 0.5;
              forceY += dy * push * 0.5;
            }
          }
        }
        const length = Math.hypot(forceX, forceY);
        if (length > 0) {
          const moveBy = Math.min(stepSize, length * stepSize);
          xs[i] = Math.min(width - 0.01, Math.max(0, xs[i] + (forceX / length) * moveBy));
          ys[i] = Math.min(height - 0.01, Math.max(0, ys[i] + (forceY / length) * moveBy));
        }
      }
      progress = step / params.steps;
      const last = step === params.steps;
      if (step % stepsPerFrame === 0 || last) draw(xs, ys, params.trails === 'on' && !last);
      yield* pace(step);
    }
  }

  const moving = move();

  return {
    step() {
      context.save();
      if (runFrame(moving, FRAME_BUDGET_MS)) progress = 1;
      context.restore();
      return progress;
    },
  };
}

createStudio({
  id: 'electric-dots',
  title: 'Electric dots',
  summary: 'Charged dots push each other apart as dark areas pull them in.',
  presets: {
    Halftone: halftone,
    Glow: { ...halftone, dots: 6000, size: 0.5, trails: 'on', ink: '#ffd27a', paper: '#0d0f1a' },
    Fine: { ...halftone, dots: 16000, size: 0.55, steps: 100 },
  },
  controls: [
    {
      key: 'dots', label: 'Dots', type: 'range', min: 1000, max: 30000, step: 500, value: 8000,
      hint: 'More dots show more detail but take longer.',
    },
    { key: 'steps', label: 'Moving steps', type: 'range', min: 20, max: 300, step: 10, value: 120 },
    { key: 'size', label: 'Dot size', type: 'range', min: 0.2, max: 1.2, step: 0.05, value: 0.6 },
    { key: 'contrast', label: 'Contrast', type: 'range', min: 0.5, max: 4, step: 0.1, value: 2 },
    {
      key: 'trails', label: 'Trails while moving', type: 'select', value: 'off',
      options: [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }],
      hint: 'The finished artwork never has trails.',
    },
    { key: 'ink', label: 'Dot colour', type: 'color', value: '#151515' },
    { key: 'paper', label: 'Background', type: 'color', value: '#f5f2ea' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Many dots may take longer.',
    },
  ],
  createRenderer,
});
