/** Pollock: repaints an image, column by column, with randomized curves. */
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 40;
const ACCENT_ROWS = 25;

const classic = {
  spacing: 2, stroke: 1, smear: 1, points: 'on', accents: 'on', background: '#ffffff', seconds: 10,
};

function createRenderer({ p, source, params }) {
  const { width, height, pixels } = source;
  const { spacing, stroke, smear } = params;
  const rows = Math.ceil(height / spacing);
  const total = Math.ceil(width / spacing) * rows;
  const cellsPerFrame = Math.ceil(total / (params.seconds * FPS));
  let cell = 0;

  p.background(params.background);
  p.noFill();

  function drawCell(x, y) {
    const i = (y * width + x) * 4;
    const sinX = Math.sin(x);
    const cosY = Math.cos(y);

    p.push();
    p.translate(x, y);
    p.rotate(p.random(p.TWO_PI));
    p.stroke(pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]);

    if (params.points === 'on') {
      // Drawn from the rotated cell, so each point lands somewhere else on the canvas.
      p.strokeWeight(p.random(2) * stroke);
      p.point(x, y);
    }

    p.strokeWeight(p.random(5) * stroke);
    p.curve(
      x, y,
      sinX * p.random(-10) * smear, cosY * sinX * p.random(10) * smear,
      -Math.sin(p.random(10)) * smear, 5 * smear,
      -cosY * sinX * p.random(15) * smear, cosY * sinX * 10 * smear,
    );

    if (params.accents === 'on' && y % ACCENT_ROWS === 0) {
      p.rotate(p.random(p.TWO_PI));
      p.strokeWeight(p.random(3) * stroke);
      p.curve(
        x - 25, y - 25,
        sinX * p.random(-45) * smear, cosY * sinX * p.random(50) * smear,
        -Math.sin(p.random(30)) * smear, 20 * smear,
        -cosY * sinX * p.random(50) * smear, cosY * sinX * 10 * smear,
      );
    }
    p.pop();
  }

  return {
    step() {
      const end = Math.min(total, cell + cellsPerFrame);
      const deadline = performance.now() + FRAME_BUDGET_MS;
      // The time limit changes how much is drawn per frame, never the finished artwork.
      do {
        drawCell(Math.floor(cell / rows) * spacing, (cell % rows) * spacing);
        cell += 1;
      } while (cell < end && (cell % 64 !== 0 || performance.now() < deadline));
      return cell / total;
    },
  };
}

const onOff = [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }];

createStudio({
  id: 'pollock',
  title: 'Pollock',
  summary: 'Repaints an image with loose, smeared brush marks.',
  defaultSource: 'lisboa1.jpg',
  presets: {
    Classic: classic,
    Fine: { ...classic, stroke: 0.6, smear: 0.5 },
    Expressive: { ...classic, spacing: 3, stroke: 1.6, smear: 2.5 },
  },
  controls: [
    {
      key: 'spacing', label: 'Mark spacing (px)', type: 'range', min: 2, max: 12, step: 1, value: 2,
      hint: 'Smaller values show more detail but take longer.',
    },
    { key: 'stroke', label: 'Brush size', type: 'range', min: 0.2, max: 4, step: 0.1, value: 1 },
    { key: 'smear', label: 'Smear', type: 'range', min: 0.2, max: 5, step: 0.1, value: 1 },
    { key: 'points', label: 'Scattered points', type: 'select', value: 'on', options: onOff },
    { key: 'accents', label: 'Long accent strokes', type: 'select', value: 'on', options: onOff },
    { key: 'background', label: 'Background', type: 'color', value: '#ffffff' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 10,
      hint: 'Large images may take longer.',
    },
  ],
  createRenderer,
});
