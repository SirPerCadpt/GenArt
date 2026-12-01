/** Marbling: floats an image like paint, then distorts it with drops, waves, combs and swirls. */
import { runFrame } from '../../shared/frames.js';
import { createImageLayer, createLayer } from '../../shared/layers.js';
import { createStudio } from '../../shared/studio.js';
import { planMoves, undoMove } from './moves.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const PREVIEW_PIXELS = 360_000;
const BLOCK = 4; // Moving frames calculate one position per block, then fill in between them.
const SAMPLES = 2; // The finished artwork averages 2 × 2 positions per pixel, for smooth edges.
const FINISH_START = 0.9; // The rest of the progress bar covers the full-quality finish.
const NO_DROP = -1;

const combed = {
  drops: 6, dropSize: 7, waves: 0.5, combs: 3, spacing: 8, pull: 8, swirls: 0, background: '#f3eee2', seconds: 12,
};

/** Copies the image onto a solid background, at the given size. */
function flatten(image, background, width, height) {
  // Reading pixels from normal memory keeps the result the same each time.
  const layer = createLayer(width, height, { willReadFrequently: true });
  layer.imageSmoothingQuality = 'high';
  layer.fillStyle = background;
  layer.fillRect(0, 0, width, height);
  layer.drawImage(image, 0, 0, width, height);
  return { width, height, pixels: layer.getImageData(0, 0, width, height).data };
}

/** Reflects a position at the image's edges, so there are never any gaps. */
function mirror(value, size) {
  if (value >= 0 && value < size) return value;
  const period = size * 2;
  const wrapped = ((value % period) + period) % period;
  return wrapped < size ? wrapped : period - wrapped;
}

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const image = createImageLayer(source).canvas;
  const full = flatten(image, params.background, width, height);

  // Moving frames use a smaller copy. The finished artwork always uses the full image.
  const shrink = Math.min(1, Math.sqrt(PREVIEW_PIXELS / (width * height)));
  const small = flatten(
    image,
    params.background,
    Math.max(1, Math.round(width * shrink)),
    Math.max(1, Math.round(height * shrink)),
  );
  const scaleX = width / small.width;
  const scaleY = height / small.height;
  const preview = createLayer(small.width, small.height);
  const frame = preview.createImageData(small.width, small.height);

  const meshColumns = Math.ceil(small.width / BLOCK) + 1;
  const meshRows = Math.ceil(small.height / BLOCK) + 1;
  const meshX = new Float32Array(meshColumns * meshRows);
  const meshY = new Float32Array(meshColumns * meshRows);
  const meshDrop = new Int16Array(meshColumns * meshRows);

  const moves = planMoves(p, source, params);
  const colors = moves.map(({ color }) => {
    if (!color) return null;
    const i = (Math.floor(color.y) * width + Math.floor(color.x)) * 4;
    return [full.pixels[i], full.pixels[i + 1], full.pixels[i + 2]];
  });
  const point = { x: 0, y: 0 };
  const sampled = [0, 0, 0];
  let progress = 0;

  p.background(params.background);

  /** Moves the point back to its place in the image. Returns the drop it's in, if any. */
  function trace(x, y, count, amount) {
    point.x = x;
    point.y = y;
    for (let i = count - 1; i >= 0; i -= 1) {
      if (undoMove(moves[i], i === count - 1 ? amount : 1, point)) return i;
    }
    return NO_DROP;
  }

  /** Reads a blended colour. The position is in full-size image pixels. */
  function sampleImage(target, imageX, imageY) {
    const { pixels } = target;
    const maxX = target.width - 1;
    const maxY = target.height - 1;
    const x = Math.min(maxX, Math.max(0, mirror(imageX, width) * (target.width / width) - 0.5));
    const y = Math.min(maxY, Math.max(0, mirror(imageY, height) * (target.height / height) - 0.5));
    const left = Math.floor(x);
    const top = Math.floor(y);
    const mixX = x - left;
    const mixY = y - top;
    const right = Math.min(maxX, left + 1);
    const bottom = Math.min(maxY, top + 1);
    const a = (top * target.width + left) * 4;
    const b = (top * target.width + right) * 4;
    const c = (bottom * target.width + left) * 4;
    const d = (bottom * target.width + right) * 4;
    // This runs for every pixel, so it calculates each weight once and doesn't use a loop.
    const weightB = mixX * (1 - mixY);
    const weightC = (1 - mixX) * mixY;
    const weightD = mixX * mixY;
    const weightA = 1 - weightB - weightC - weightD;
    sampled[0] = pixels[a] * weightA + pixels[b] * weightB + pixels[c] * weightC + pixels[d] * weightD;
    sampled[1] = pixels[a + 1] * weightA + pixels[b + 1] * weightB + pixels[c + 1] * weightC + pixels[d + 1] * weightD;
    sampled[2] = pixels[a + 2] * weightA + pixels[b + 2] * weightB + pixels[c + 2] * weightC + pixels[d + 2] * weightD;
    return sampled;
  }

  function setPixel(data, i, color) {
    data[i] = color[0];
    data[i + 1] = color[1];
    data[i + 2] = color[2];
    data[i + 3] = 255;
  }

  function fillBlock(column, row, count, amount) {
    const a = row * meshColumns + column;
    const b = a + 1;
    const c = a + meshColumns;
    const d = c + 1;
    const drop = meshDrop[a];
    const same = drop === meshDrop[b] && drop === meshDrop[c] && drop === meshDrop[d];
    const endX = Math.min(small.width, (column + 1) * BLOCK);
    const endY = Math.min(small.height, (row + 1) * BLOCK);

    for (let y = row * BLOCK; y < endY; y += 1) {
      const mixY = (y - row * BLOCK) / BLOCK;
      // Positions change evenly along each row of a block, so each one just adds a step.
      let imageX = meshX[a] + (meshX[c] - meshX[a]) * mixY;
      let imageY = meshY[a] + (meshY[c] - meshY[a]) * mixY;
      const stepX = (meshX[b] + (meshX[d] - meshX[b]) * mixY - imageX) / BLOCK;
      const stepY = (meshY[b] + (meshY[d] - meshY[b]) * mixY - imageY) / BLOCK;
      for (let x = column * BLOCK; x < endX; x += 1) {
        let color;
        if (!same) {
          // A drop's edge crosses this block, so find each pixel's exact position.
          const hit = trace((x + 0.5) * scaleX, (y + 0.5) * scaleY, count, amount);
          color = hit === NO_DROP ? sampleImage(small, point.x, point.y) : colors[hit];
        } else {
          color = drop === NO_DROP ? sampleImage(small, imageX, imageY) : colors[drop];
        }
        setPixel(frame.data, (y * small.width + x) * 4, color);
        imageX += stepX;
        imageY += stepY;
      }
    }
  }

  /** Always starts from the original image, so it doesn't get blurrier with each frame. */
  function* drawFrame(count, amount) {
    for (let row = 0; row < meshRows; row += 1) {
      for (let column = 0; column < meshColumns; column += 1) {
        const i = row * meshColumns + column;
        const x = (column * BLOCK + 0.5) * scaleX;
        const y = (row * BLOCK + 0.5) * scaleY;
        meshDrop[i] = trace(x, y, count, amount);
        meshX[i] = point.x;
        meshY[i] = point.y;
      }
      yield 0;
    }
    for (let row = 0; row < meshRows - 1; row += 1) {
      for (let column = 0; column < meshColumns - 1; column += 1) fillBlock(column, row, count, amount);
      yield 0;
    }
    preview.putImageData(frame, 0, 0);
    context.drawImage(preview.canvas, 0, 0, width, height);
  }

  /** Replaces the last frame, row by row, with exact positions from the full-size image. */
  function* finish() {
    const row = context.createImageData(width, 1);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let r = 0;
        let g = 0;
        let b = 0;
        for (let i = 0; i < SAMPLES * SAMPLES; i += 1) {
          const sampleX = x + ((i % SAMPLES) + 0.5) / SAMPLES;
          const sampleY = y + (Math.floor(i / SAMPLES) + 0.5) / SAMPLES;
          const hit = trace(sampleX, sampleY, moves.length, 1);
          const color = hit === NO_DROP ? sampleImage(full, point.x, point.y) : colors[hit];
          r += color[0];
          g += color[1];
          b += color[2];
        }
        const count = SAMPLES * SAMPLES;
        sampled[0] = r / count;
        sampled[1] = g / count;
        sampled[2] = b / count;
        setPixel(row.data, x * 4, sampled);
      }
      context.putImageData(row, 0, y);
      progress = FINISH_START + ((y + 1) / height) * (1 - FINISH_START);
      yield 0;
    }
  }

  function* marble() {
    const frames = moves.length === 0 ? 0 : Math.max(moves.length, params.seconds * FPS);
    for (let i = 1; i <= frames; i += 1) {
      const position = (i / frames) * moves.length;
      const count = Math.min(moves.length, Math.ceil(position));
      const time = position - (count - 1);
      const amount = time * time * (3 - 2 * time); // Starts and ends each move gently.
      yield* drawFrame(count, amount);
      progress = (i / frames) * FINISH_START;
      yield 1;
    }
    yield* finish();
  }

  const marbling = marble();

  return {
    step() {
      if (runFrame(marbling, FRAME_BUDGET_MS)) progress = 1;
      return progress;
    },
  };
}

createStudio({
  id: 'marbling',
  title: 'Marbling',
  summary: 'Turns an image into marbled paint with drops, waves, combs and swirls.',
  defaultSource: 'lisboa1.jpg',
  presets: {
    Combed: combed,
    Swirls: { ...combed, drops: 4, dropSize: 5, waves: 1, combs: 0, swirls: 9 },
    Drops: { ...combed, drops: 24, dropSize: 9, waves: 1.5, combs: 0 },
    Feathered: { ...combed, drops: 10, combs: 6, spacing: 5, pull: 6, swirls: 2 },
  },
  controls: [
    { key: 'drops', label: 'Drops', type: 'range', min: 0, max: 30, step: 1, value: 6 },
    {
      key: 'dropSize', label: 'Largest drop radius (% of longest side)', type: 'range', min: 1, max: 15, step: 1, value: 7,
    },
    { key: 'combs', label: 'Combs', type: 'range', min: 0, max: 6, step: 1, value: 3 },
    {
      key: 'spacing', label: 'Comb tooth spacing (% of longest side)', type: 'range', min: 3, max: 20, step: 1, value: 8,
    },
    { key: 'pull', label: 'Comb pull (% of longest side)', type: 'range', min: 1, max: 20, step: 1, value: 8 },
    { key: 'swirls', label: 'Swirls', type: 'range', min: 0, max: 10, step: 1, value: 0 },
    { key: 'waves', label: 'Wave size (% of longest side)', type: 'range', min: 0, max: 5, step: 0.5, value: 0.5 },
    {
      key: 'background', label: 'Paper colour', type: 'color', value: '#f3eee2',
      hint: 'Shows through transparent images.',
    },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Large images look softer until the final full-quality pass, which takes extra time.',
    },
  ],
  createRenderer,
});
