/**
 * Vibrating sand: sand on a vibrating plate gathers along its still lines, like Chladni figures.
 * The plate also vibrates less in the image's dark areas, so sand settles there too.
 * It uses the square-plate formula from Paul Bourke's notes on Chladni plates.
 */
import { createPacer, runFrame } from '../../shared/frames.js';
import { buildColorMap, cellAt } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const MAP_SIZE = 400;
const GRAIN_SCALE = 700; // Grains are one pixel wide for every 700 pixels of the longest side.
const GRAINS_PER_SLICE = 8192; // Splits each step, so one step can't hold up a frame.

const waves = {
  grains: 120000, notes: 2, pattern: 10, shake: 1, influence: 0.3, color: 'image', sand: '#e9d7a8',
  plate: '#14161a', steps: 200, seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const longest = Math.max(width, height);
  const grain = Math.max(1, Math.round(longest / GRAIN_SCALE));
  const sand = p.color(params.sand).levels;
  const plate = p.color(params.plate).levels;
  let progress = 0;

  p.background(params.plate);

  /** Each yield is the share of a frame's steps that was just done. */
  function* shake() {
    const map = yield* buildColorMap(source, Math.max(1, longest / MAP_SIZE), plate);
    const { columns, rows, colors } = map;
    const size = columns * rows;
    const light = new Float32Array(size);
    for (let i = 0; i < size; i += 1) {
      light[i] = (colors[i * 3] * 0.299 + colors[i * 3 + 1] * 0.587 + colors[i * 3 + 2] * 0.114) / 255;
    }

    // Each note makes the plate vibrate in a different pattern of n × m waves.
    const notes = Array.from({ length: params.notes }, () => {
      const n = 1 + Math.floor(p.random(params.pattern));
      let m = 1 + Math.floor(p.random(params.pattern));
      if (m === n) m = n + 1; // Equal numbers give no still lines.
      return [n, m];
    });
    const motion = new Float32Array(size);
    const setNote = ([n, m]) => {
      for (let row = 0; row < rows; row += 1) {
        const y = (row + 0.5) / rows;
        for (let column = 0; column < columns; column += 1) {
          const x = (column + 0.5) / columns;
          const wave = Math.abs(Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y)
            - Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y)) / 2;
          const i = row * columns + column;
          motion[i] = wave * (1 - params.influence) + light[i] * params.influence;
        }
      }
    };

    const xs = new Float32Array(params.grains);
    const ys = new Float32Array(params.grains);
    for (let i = 0; i < params.grains; i += 1) {
      xs[i] = p.random(width);
      ys[i] = p.random(height);
    }
    const frame = context.createImageData(width, height);
    const pixels = new Uint32Array(frame.data.buffer);
    const little = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
    const pack = ([r, g, b]) => (little
      ? (255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)
      : (Math.round(r) << 24) | (Math.round(g) << 16) | (Math.round(b) << 8) | 255) >>> 0;
    const plateColor = pack(plate);
    // Work out each cell's grain colour once, instead of for every grain in every frame.
    const grainColors = new Uint32Array(size);
    for (let i = 0; i < size; i += 1) {
      grainColors[i] = params.color === 'image' ? pack([colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]]) : pack(sand);
    }

    const draw = () => {
      pixels.fill(plateColor);
      for (let i = 0; i < params.grains; i += 1) {
        const color = grainColors[cellAt(map, xs[i], ys[i])];
        const left = Math.floor(xs[i]);
        const top = Math.floor(ys[i]);
        for (let y = top; y < Math.min(height, top + grain); y += 1) {
          for (let x = left; x < Math.min(width, left + grain); x += 1) pixels[y * width + x] = color;
        }
      }
      context.putImageData(frame, 0, 0);
    };

    const stepsPerNote = Math.ceil(params.steps / params.notes);
    const frames = params.seconds * FPS;
    const stepsPerFrame = Math.max(1, Math.round(params.steps / frames));
    const pace = createPacer(params.steps, frames);
    const reach = longest * 0.02 * params.shake;
    for (let step = 1; step <= params.steps; step += 1) {
      if ((step - 1) % stepsPerNote === 0) setNote(notes[Math.floor((step - 1) / stepsPerNote)]);
      // Grains jump further where the plate moves more, so they collect where it's still.
      // Squaring the movement makes the still places stand out more.
      for (let i = 0; i < params.grains; i += 1) {
        const moving = motion[cellAt(map, xs[i], ys[i])];
        const jump = moving * moving * reach;
        const angle = p.random(p.TWO_PI);
        xs[i] = Math.min(width - 0.01, Math.max(0, xs[i] + Math.cos(angle) * jump));
        ys[i] = Math.min(height - 0.01, Math.max(0, ys[i] + Math.sin(angle) * jump));
        if (i % GRAINS_PER_SLICE === GRAINS_PER_SLICE - 1) yield 0;
      }
      progress = step / params.steps;
      if (step % stepsPerFrame === 0 || step === params.steps) draw();
      yield* pace(step);
    }
  }

  const shaking = shake();

  return {
    step() {
      if (runFrame(shaking, FRAME_BUDGET_MS)) progress = 1;
      return progress;
    },
  };
}

createStudio({
  id: 'vibrating-sand',
  title: 'Vibrating sand',
  summary: 'Shakes sand into wave patterns on a vibrating plate, coloured by the image.',
  presets: {
    Waves: waves,
    'Classic sand': { ...waves, color: 'sand', pattern: 6, influence: 0.1 },
    'Image sand': { ...waves, notes: 1, pattern: 6, influence: 0.6 },
    'Fine waves': { ...waves, pattern: 16, grains: 160000 },
  },
  controls: [
    {
      key: 'grains', label: 'Grains of sand', type: 'range', min: 10000, max: 300000, step: 10000, value: 120000,
      hint: 'More grains take longer.',
    },
    { key: 'notes', label: 'Notes', type: 'range', min: 1, max: 6, step: 1, value: 2 },
    {
      key: 'pattern', label: 'Pattern complexity', type: 'range', min: 2, max: 16, step: 1, value: 10,
      hint: 'Higher values give more, finer lines.',
    },
    { key: 'shake', label: 'Shaking', type: 'range', min: 0.2, max: 3, step: 0.1, value: 1 },
    {
      key: 'influence', label: 'Image influence', type: 'range', min: 0, max: 1, step: 0.05, value: 0.3,
      hint: 'Higher values settle sand in dark areas instead of wave patterns.',
    },
    {
      key: 'color', label: 'Sand colour', type: 'select', value: 'image',
      options: [{ value: 'image', label: 'Image colours' }, { value: 'sand', label: 'One colour' }],
    },
    { key: 'sand', label: 'Sand colour', type: 'color', value: '#e9d7a8' },
    { key: 'plate', label: 'Plate colour', type: 'color', value: '#14161a' },
    { key: 'steps', label: 'Shaking steps', type: 'range', min: 60, max: 600, step: 20, value: 200 },
    { key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12 },
  ],
  createRenderer,
});
