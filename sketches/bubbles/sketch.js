/** Bubbles: fills an image with growing shapes that stop when they touch. */
import { createStudio } from '../../shared/studio.js';
import { SHAPES, traceShape } from './shape.js';

const SPAWNS_PER_TICK = 5;
const ATTEMPTS_PER_TICK = 100;
const FRAME_BUDGET_MS = 24;
const GAP = 2; // Bubbles stop growing when they're closer than this many pixels.
const SPAWN_PROGRESS = 0.9; // The rest of the progress bar covers the final growth.

const classic = {
  shape: 'circle', paint: 'fill', scale: 1, weight: 4, growth: 0.05,
  maxRadius: 80, maxShapes: 12000, speed: 8, background: '#000000',
};

function createRenderer({ p, source, params }) {
  const { width, height, pixels } = source;
  const { maxRadius } = params;
  const context = p.drawingContext;
  const bubbles = [];
  let growing = [];
  let spawning = true;
  let settling = 0;

  // Cells cover the longest collision distance, so only adjacent cells need checking.
  const cellSize = maxRadius * 2 + GAP;
  const columns = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const grid = Array.from({ length: columns * rows }, () => []);

  function someNearby(x, y, test) {
    const column = Math.floor(x / cellSize);
    const row = Math.floor(y / cellSize);
    for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r += 1) {
      for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c += 1) {
        if (grid[r * columns + c].some(test)) return true;
      }
    }
    return false;
  }

  function trySpawn() {
    const x = p.random(width);
    const y = p.random(height);
    if (someNearby(x, y, (other) => Math.hypot(x - other.x, y - other.y) < other.r)) return false;

    const i = (Math.floor(y) * width + Math.floor(x)) * 4;
    const bubble = {
      x,
      y,
      r: 1,
      shape: params.shape === 'mixed' ? p.random(SHAPES) : params.shape,
      color: `rgb(${pixels[i]}, ${pixels[i + 1]}, ${pixels[i + 2]})`,
    };
    bubbles.push(bubble);
    growing.push(bubble);
    grid[Math.floor(y / cellSize) * columns + Math.floor(x / cellSize)].push(bubble);
    return true;
  }

  function canGrow(bubble) {
    const { x, y, r } = bubble;
    if (r >= maxRadius || x + r >= width || x - r <= 0 || y + r >= height || y - r <= 0) return false;
    return !someNearby(x, y, (other) => other !== bubble
      && Math.hypot(x - other.x, y - other.y) < r + other.r + GAP);
  }

  function tick() {
    if (spawning) {
      let added = 0;
      for (let i = 0; i < ATTEMPTS_PER_TICK && added < SPAWNS_PER_TICK; i += 1) {
        if (trySpawn()) added += 1;
        if (bubbles.length >= params.maxShapes) break;
      }
      // Stop when there's almost no free space left.
      spawning = added === SPAWNS_PER_TICK && bubbles.length < params.maxShapes;
      if (!spawning) settling = growing.length;
    }
    growing = growing.filter((bubble) => {
      if (!canGrow(bubble)) return false;
      bubble.r = Math.min(maxRadius, bubble.r + params.growth);
      return true;
    });
  }

  function draw() {
    p.background(params.background);
    context.save();
    context.lineWidth = params.weight;
    context.lineJoin = 'miter';
    context.lineCap = 'round';
    for (const { x, y, r, shape, color } of bubbles) {
      context.beginPath();
      traceShape(context, shape, x, y, r * params.scale);
      // A cross has no area to fill, so it's always outlined.
      if (params.paint === 'fill' && shape !== 'cross') {
        context.fillStyle = color;
        context.fill();
      } else {
        context.strokeStyle = color;
        context.stroke();
      }
    }
    context.restore();
  }

  function progress() {
    if (spawning) return (bubbles.length / params.maxShapes) * SPAWN_PROGRESS;
    if (growing.length === 0) return 1;
    return SPAWN_PROGRESS + (1 - growing.length / settling) * (1 - SPAWN_PROGRESS);
  }

  return {
    step() {
      const deadline = performance.now() + FRAME_BUDGET_MS;
      // The time limit changes how much is drawn per frame, never the finished artwork.
      for (let i = 0; i < params.speed && (spawning || growing.length > 0); i += 1) {
        tick();
        if (performance.now() >= deadline) break;
      }
      draw();
      return progress();
    },
  };
}

createStudio({
  id: 'bubbles',
  title: 'Bubbles',
  summary: 'Rebuilds an image from growing bubbles or outlined shapes.',
  defaultSource: 'dodge788_531.jpg',
  presets: {
    'Classic bubbles': classic,
    'Mixed outlines': { ...classic, shape: 'mixed', paint: 'outline', scale: 0.5 },
  },
  controls: [
    {
      key: 'shape', label: 'Shape', type: 'select', value: 'circle',
      options: [
        { value: 'circle', label: 'Circles' },
        { value: 'triangle', label: 'Triangles' },
        { value: 'square', label: 'Squares' },
        { value: 'cross', label: 'Crosses' },
        { value: 'mixed', label: 'Mixed' },
      ],
    },
    {
      key: 'paint', label: 'Paint', type: 'select', value: 'fill',
      options: [{ value: 'fill', label: 'Filled' }, { value: 'outline', label: 'Outlined' }],
      hint: 'Crosses are always outlined.',
    },
    { key: 'scale', label: 'Shape size', type: 'range', min: 0.2, max: 1, step: 0.05, value: 1 },
    { key: 'weight', label: 'Outline width (px)', type: 'range', min: 0.5, max: 10, step: 0.5, value: 4 },
    { key: 'growth', label: 'Growth', type: 'range', min: 0.05, max: 1, step: 0.05, value: 0.05 },
    { key: 'maxRadius', label: 'Largest radius (px)', type: 'range', min: 5, max: 200, step: 5, value: 80 },
    {
      key: 'maxShapes', label: 'Most shapes', type: 'range', min: 500, max: 30000, step: 500, value: 12000,
      hint: 'Drawing stops sooner if the canvas fills up.',
    },
    { key: 'speed', label: 'Speed', type: 'range', min: 1, max: 40, step: 1, value: 8 },
    { key: 'background', label: 'Background', type: 'color', value: '#000000' },
  ],
  createRenderer,
});
