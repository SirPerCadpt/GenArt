/** Oil paint: builds up an image with curved brush strokes, from large to small. */
import { createStudio } from '../../shared/studio.js';
import { buildColorMap, buildDirectionMap } from './maps.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const LAYERS = 5;
const MIN_BRUSH_PX = 2;
const MAX_DETAIL = 10;
const DETAIL_STEP = 5; // Colour difference that each level of detail allows.
const EDGE_TOLERANCE = 45; // Strokes stop when the image's colour changes by more than this.
const MIN_BRISTLE_PX = 1.5;
const MAX_BRISTLES = 8;
const BRISTLE_CONTRAST = 70;

const classic = {
  largest: 5, smallest: 0.6, detail: 6, length: 6, variation: 8, texture: 0.5, background: '#c8b593', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const background = [1, 3, 5].map((i) => parseInt(params.background.slice(i, i + 2), 16));
  // Brushes scale with the image, which also limits the number of strokes.
  const percent = Math.max(width, height) / 100;
  let progress = 0;

  p.background(params.background);

  function cellAt({ columns, rows, cellSize }, x, y) {
    const column = Math.min(columns - 1, Math.floor(x / cellSize));
    const row = Math.min(rows - 1, Math.floor(y / cellSize));
    return row * columns + column;
  }

  function difference(a, i, b, j) {
    return Math.hypot(a[i * 3] - b[j * 3], a[i * 3 + 1] - b[j * 3 + 1], a[i * 3 + 2] - b[j * 3 + 2]);
  }

  /** Follows the brush direction from a cell until the colour changes or the stroke is long enough. */
  function traceStroke(map, angles, start, brush) {
    const { columns, cellSize, colors } = map;
    const points = [];
    const stepLength = brush / 2;
    let x = Math.min(width - 1, ((start % columns) + p.random()) * cellSize);
    let y = Math.min(height - 1, (Math.floor(start / columns) + p.random()) * cellSize);
    let heading = angles[start] + (p.random() < 0.5 ? Math.PI : 0);

    for (let i = 0; i <= params.length * 2; i += 1) {
      if (x < 0 || y < 0 || x >= width || y >= height) break;
      const cell = cellAt(map, x, y);
      if (difference(colors, cell, colors, start) > EDGE_TOLERANCE) break;
      // A brush angle also points backwards, so choose the way the stroke is already going.
      const angle = angles[cell];
      heading = Math.cos(angle - heading) < 0 ? angle + Math.PI : angle;
      points.push({ x, y, cell, normalX: -Math.sin(heading), normalY: Math.cos(heading) });
      x += Math.cos(heading) * stepLength;
      y += Math.sin(heading) * stepLength;
    }
    return points;
  }

  function strokeLine(points, offset, lineWidth, [r, g, b]) {
    const at = ({ x, y, normalX, normalY }) => [x + normalX * offset, y + normalY * offset];
    let [x, y] = at(points[0]);
    context.beginPath();
    context.moveTo(x, y);
    for (let i = 1; i < points.length; i += 1) {
      const [nextX, nextY] = at(points[i]);
      context.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
      [x, y] = [nextX, nextY];
    }
    context.lineTo(x, y); // Also draws a dot if there's only one point.
    context.lineWidth = lineWidth;
    context.strokeStyle = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
    context.stroke();
  }

  function drawStroke(points, brush, color) {
    const shade = p.random(-params.variation, params.variation);
    const paint = color.map((value) => value + shade + p.random(-0.5, 0.5) * params.variation);
    strokeLine(points, 0, brush, paint);

    const bristles = Math.min(MAX_BRISTLES, Math.floor(brush / MIN_BRISTLE_PX / 2));
    if (params.texture === 0 || bristles < 2) return;
    for (let i = 0; i < bristles; i += 1) {
      const offset = ((i + p.random()) / bristles - 0.5) * brush * 0.8;
      const relief = p.random(-1, 1) * params.texture * BRISTLE_CONTRAST * 0.5;
      const bristleWidth = (brush / bristles) * p.random(0.2, 0.6);
      strokeLine(points, offset, bristleWidth, paint.map((value) => value + relief));
    }
  }

  /** Records a stroke's colour, so the next layer knows what still needs detail. */
  function recordStroke({ columns, rows }, painted, points, color) {
    for (const { cell } of points) {
      const column = cell % columns;
      const row = Math.floor(cell / columns);
      for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r += 1) {
        for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c += 1) {
          painted.set(color, (r * columns + c) * 3);
        }
      }
    }
  }

  /** Paints every layer. Each yield is the share of a frame's strokes that was just drawn. */
  function* paint() {
    const maxDifference = (MAX_DETAIL + 1 - params.detail) * DETAIL_STEP;
    let previous = null;

    for (let layer = 0; layer < LAYERS; layer += 1) {
      const size = params.largest * (params.smallest / params.largest) ** (layer / (LAYERS - 1));
      const brush = Math.max(MIN_BRUSH_PX, size * percent);
      const map = yield* buildColorMap(source, brush / 2, background);
      const angles = yield* buildDirectionMap(p, map);
      const { columns, rows, cellSize, colors } = map;

      // Track the painted colours instead of reading the canvas. Browsers can smooth edges
      // differently after reading a canvas, which could change the artwork for a seed.
      const painted = new Float32Array(colors.length);
      const starts = [];
      for (let cell = 0; cell < columns * rows; cell += 1) {
        if (previous) {
          const x = ((cell % columns) + 0.5) * cellSize;
          const y = (Math.floor(cell / columns) + 0.5) * cellSize;
          const i = cellAt(previous.map, x, y) * 3;
          painted.set(previous.painted.subarray(i, i + 3), cell * 3);
        }
        // The first layer covers the whole canvas.
        if (!previous || difference(colors, cell, painted, cell) > maxDifference) starts.push(cell);
        if (cell % columns === 0) yield 0;
      }
      p.shuffle(starts, true);

      const strokesPerFrame = Math.ceil((starts.length * LAYERS) / (params.seconds * FPS));
      for (let i = 0; i < starts.length; i += 1) {
        const color = Array.from(colors.subarray(starts[i] * 3, starts[i] * 3 + 3));
        const points = traceStroke(map, angles, starts[i], brush);
        if (points.length > 0) {
          drawStroke(points, brush, color);
          recordStroke(map, painted, points, color);
        }
        progress = (layer + (i + 1) / starts.length) / LAYERS;
        yield 1 / strokesPerFrame;
      }
      previous = { map, painted };
    }
  }

  const painter = paint();

  return {
    step() {
      const deadline = performance.now() + FRAME_BUDGET_MS;
      let frame = 0;
      context.save();
      context.lineCap = 'round';
      context.lineJoin = 'round';
      // The time limit changes how much is drawn per frame, never the finished artwork.
      do {
        const { value, done } = painter.next();
        if (done) progress = 1;
        else frame += value;
      } while (progress < 1 && frame < 1 && performance.now() < deadline);
      context.restore();
      return progress;
    },
  };
}

createStudio({
  id: 'oil-paint',
  title: 'Oil paint',
  summary: 'Paints an image with curved brush strokes, from large to small.',
  defaultSource: 'lisboa1.jpg',
  presets: {
    Classic: classic,
    Loose: { ...classic, largest: 8, smallest: 1.4, detail: 4, length: 8, variation: 14, texture: 0.7 },
    Detailed: { ...classic, largest: 4, smallest: 0.3, detail: 8, length: 4, variation: 5, texture: 0.4 },
    'Long strokes': { ...classic, smallest: 0.8, length: 16, variation: 12, texture: 0.8 },
  },
  controls: [
    {
      key: 'largest', label: 'Largest brush (% of longest side)', type: 'range', min: 2, max: 10, step: 0.5, value: 5,
    },
    {
      key: 'smallest', label: 'Smallest brush (% of longest side)', type: 'range', min: 0.3, max: 2, step: 0.1, value: 0.6,
      hint: 'Smaller brushes show more detail but take longer.',
    },
    {
      key: 'detail', label: 'Detail', type: 'range', min: 1, max: MAX_DETAIL, step: 1, value: 6,
      hint: 'Higher values add more small strokes but take longer.',
    },
    { key: 'length', label: 'Longest stroke (brush widths)', type: 'range', min: 1, max: 16, step: 1, value: 6 },
    { key: 'variation', label: 'Colour variation', type: 'range', min: 0, max: 40, step: 1, value: 8 },
    { key: 'texture', label: 'Brush texture', type: 'range', min: 0, max: 1, step: 0.1, value: 0.5 },
    { key: 'background', label: 'Canvas colour', type: 'color', value: '#c8b593' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Large or detailed artwork may take longer.',
    },
  ],
  createRenderer,
});
