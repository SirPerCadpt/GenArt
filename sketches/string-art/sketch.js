/**
 * String art: winds one thread between pins around a frame, choosing each line to match the image.
 * Based on the greedy approach in "A Greedy Algorithm for Generative String Art" (Bridges 2022):
 * https://archive.bridgesmathart.org/2022/bridges2022-63.html
 */
import { runFrame } from '../../shared/frames.js';
import { buildColorMap, cellAt } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const MAP_SIZE = 300; // Longest side of the darkness map, in cells.
const MIN_PIN_GAP = 12; // Lines between nearby pins add little, so they're skipped.

const classic = {
  pins: 240, lines: 1800, weight: 0.5, frame: 'circle', thread: '#141414', background: '#ffffff', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const side = Math.min(width, height);
  const centerX = width / 2;
  const centerY = height / 2;
  // Light thread on a dark background needs the opposite target.
  const lightThread = p.brightness(p.color(params.thread)) > p.brightness(p.color(params.background));
  const lineWidth = Math.max(0.5, side / 1500);
  let progress = 0;

  p.background(params.background);

  /** Places pins around a circle or square that fits inside the image, a little unevenly, like hand-placed pins. */
  function placePins() {
    const pins = [];
    for (let i = 0; i < params.pins; i += 1) {
      const t = (i + p.random(-0.3, 0.3)) / params.pins;
      if (params.frame === 'circle') {
        const angle = t * p.TWO_PI;
        pins.push([centerX + Math.cos(angle) * side * 0.49, centerY + Math.sin(angle) * side * 0.49]);
      } else {
        const along = ((t * 4) % 1 + 1) % 1;
        const half = side * 0.49;
        const edges = [[-1 + 2 * along, -1], [1, -1 + 2 * along], [1 - 2 * along, 1], [-1, 1 - 2 * along]];
        const [ex, ey] = edges[Math.min(3, Math.max(0, Math.floor(t * 4)))];
        pins.push([centerX + ex * half, centerY + ey * half]);
      }
    }
    return pins;
  }

  /** Each yield is the share of a frame's lines that was just drawn. */
  function* wind() {
    const cellSize = Math.max(1, Math.max(width, height) / MAP_SIZE);
    const map = yield* buildColorMap(source, cellSize, p.color(params.background).levels);
    const { columns, colors } = map;
    const target = new Float32Array(columns * map.rows);
    for (let i = 0; i < target.length; i += 1) {
      const light = (colors[i * 3] * 0.299 + colors[i * 3 + 1] * 0.587 + colors[i * 3 + 2] * 0.114) / 255;
      target[i] = lightThread ? light : 1 - light;
    }
    yield 0;

    const pins = placePins();
    /** Visits each cell along a line, in steps of one cell. Returns the number of steps. */
    const alongLine = (a, b, visit) => {
      const [ax, ay] = pins[a];
      const [bx, by] = pins[b];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / cellSize));
      for (let s = 0; s <= steps; s += 1) {
        visit(cellAt(map, Math.min(width - 1, ax + ((bx - ax) * s) / steps), Math.min(height - 1, ay + ((by - ay) * s) / steps)));
      }
      return steps + 1;
    };

    // A line covers this share of each cell it crosses.
    const lineDarkness = Math.min(1, lineWidth / cellSize) * params.weight;
    let pin = Math.floor(p.random(params.pins));
    const linesPerFrame = Math.ceil(params.lines / (params.seconds * FPS));
    for (let line = 1; line <= params.lines; line += 1) {
      // Choose the pin whose line passes over the most darkness that's still needed.
      let best = -1;
      let bestScore = -Infinity;
      for (let next = 0; next < params.pins; next += 1) {
        const gap = Math.abs(next - pin);
        if (Math.min(gap, params.pins - gap) < MIN_PIN_GAP * (params.pins / 240)) continue;
        let total = 0;
        const steps = alongLine(pin, next, (cell) => { total += target[cell]; });
        const score = total / steps;
        if (score > bestScore) {
          bestScore = score;
          best = next;
        }
      }
      if (best < 0) break;
      alongLine(pin, best, (cell) => { target[cell] -= lineDarkness; });
      context.beginPath();
      context.moveTo(...pins[pin]);
      context.lineTo(...pins[best]);
      context.stroke();
      pin = best;
      progress = line / params.lines;
      yield 1 / linesPerFrame;
    }
  }

  const winding = wind();

  return {
    step() {
      context.save();
      context.strokeStyle = params.thread;
      context.globalAlpha = params.weight;
      context.lineWidth = lineWidth;
      if (runFrame(winding, FRAME_BUDGET_MS)) progress = 1;
      context.restore();
      return progress;
    },
  };
}

createStudio({
  id: 'string-art',
  title: 'String art',
  summary: 'Winds one long thread between pins to rebuild an image.',
  presets: {
    Classic: classic,
    Fine: { ...classic, pins: 300, lines: 3000, weight: 0.3 },
    Bold: { ...classic, pins: 160, lines: 1200, weight: 0.8 },
    'White on black': { ...classic, thread: '#f2efe8', background: '#101114', frame: 'square' },
  },
  controls: [
    { key: 'pins', label: 'Pins', type: 'range', min: 80, max: 400, step: 10, value: 240 },
    {
      key: 'lines', label: 'Lines of thread', type: 'range', min: 200, max: 6000, step: 100, value: 1800,
      hint: 'More lines and pins show more detail but take longer.',
    },
    { key: 'weight', label: 'Thread strength', type: 'range', min: 0.1, max: 1, step: 0.05, value: 0.5 },
    {
      key: 'frame', label: 'Frame', type: 'select', value: 'circle',
      options: [{ value: 'circle', label: 'Circle' }, { value: 'square', label: 'Square' }],
      hint: 'The frame fits inside the image, so wide images lose their sides.',
    },
    { key: 'thread', label: 'Thread colour', type: 'color', value: '#141414' },
    { key: 'background', label: 'Background', type: 'color', value: '#ffffff' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Many pins and lines may take longer.',
    },
  ],
  createRenderer,
});
