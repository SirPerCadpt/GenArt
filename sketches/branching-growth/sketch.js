/**
 * Branching growth: grows veins or roots towards points scattered over the image's dark areas.
 * Based on the space colonization algorithm (Runions and others, 2005 and 2007):
 * https://algorithmicbotany.org/papers/colonization.egwnp2007.html
 */
import { runFrame } from '../../shared/frames.js';
import { buildColorMap, cellAt } from '../../shared/maps.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const MAX_ROUNDS = 1500;
const THICKEN_SHARE = 0.15; // The end of the progress bar covers thickening the branches.
const ATTEMPTS_PER_POINT = 30;
const MAX_THICKNESS = 10; // Compared with the thinnest branch.

const roots = {
  points: 6000, start: 'top', count: 6, segment: 0.5, reach: 6, width: 1, color: 'image',
  ink: '#2b2118', background: '#f4efe6', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height } = source;
  const context = p.drawingContext;
  const percent = Math.max(width, height) / 100;
  const segment = Math.max(1, params.segment * percent);
  const reach = segment * params.reach;
  const kill = segment * 1.5;
  let progress = 0;

  p.background(params.background);

  /** Keeps points in a grid of cells as wide as the reach, so only nearby cells are checked. */
  function createGrid() {
    const columns = Math.ceil(width / reach);
    const rows = Math.ceil(height / reach);
    const cells = Array.from({ length: columns * rows }, () => []);
    const cellOf = (x, y) => Math.min(rows - 1, Math.floor(y / reach)) * columns
      + Math.min(columns - 1, Math.floor(x / reach));
    return {
      add(x, y, value) { cells[cellOf(x, y)].push(value); },
      nearby(x, y, visit) {
        const column = Math.min(columns - 1, Math.floor(x / reach));
        const row = Math.min(rows - 1, Math.floor(y / reach));
        for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r += 1) {
          for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c += 1) {
            for (const value of cells[r * columns + c]) visit(value);
          }
        }
      },
    };
  }

  function startPoints() {
    const starts = [];
    for (let i = 0; i < params.count; i += 1) {
      const t = (i + 0.5) / params.count;
      if (params.start === 'top') starts.push([t * width, 0]);
      else if (params.start === 'bottom') starts.push([t * width, height - 1]);
      else if (params.start === 'edges') {
        const side = i % 4;
        const along = p.random();
        starts.push([[along * width, 0], [width - 1, along * height], [along * width, height - 1], [0, along * height]][side]);
      } else {
        const angle = t * p.TWO_PI;
        starts.push([width / 2 + Math.cos(angle) * segment, height / 2 + Math.sin(angle) * segment]);
      }
    }
    return starts;
  }

  /** Each yield is the share of a frame's growth that was just drawn. */
  function* grow() {
    const map = yield* buildColorMap(source, Math.max(1, segment), p.color(params.background).levels);
    const darkness = (x, y) => {
      const i = cellAt(map, x, y) * 3;
      return 1 - (map.colors[i] * 0.299 + map.colors[i + 1] * 0.587 + map.colors[i + 2] * 0.114) / 255;
    };

    // Scatter points where the image is dark. Branches grow towards them.
    const targets = [];
    for (let i = 0; i < params.points; i += 1) {
      for (let attempt = 0; attempt < ATTEMPTS_PER_POINT; attempt += 1) {
        const x = p.random(width);
        const y = p.random(height);
        if (p.random() < darkness(x, y) ** 1.5 || attempt === ATTEMPTS_PER_POINT - 1) {
          targets.push({ x, y, alive: true });
          break;
        }
      }
    }
    const targetGrid = createGrid();
    targets.forEach((target) => targetGrid.add(target.x, target.y, target));
    yield 0;

    const nodes = startPoints().map(([x, y]) => ({ x, y, parent: null, tips: 0 }));
    const nodeGrid = createGrid();
    nodes.forEach((node) => nodeGrid.add(node.x, node.y, node));
    const colorOf = (node) => {
      if (params.color === 'ink') return params.ink;
      const i = cellAt(map, node.x, node.y) * 3;
      return `rgb(${Math.round(map.colors[i])}, ${Math.round(map.colors[i + 1])}, ${Math.round(map.colors[i + 2])})`;
    };
    const drawBranch = (node, lineWidth) => {
      context.strokeStyle = colorOf(node);
      context.lineWidth = lineWidth;
      context.beginPath();
      context.moveTo(node.parent.x, node.parent.y);
      context.lineTo(node.x, node.y);
      context.stroke();
    };

    const roundsPerFrame = Math.ceil(MAX_ROUNDS / (params.seconds * FPS * (1 - THICKEN_SHARE)));
    let alive = targets.length;
    for (let round = 1; round <= MAX_ROUNDS && alive > 0; round += 1) {
      // Each point pulls only the branch end closest to it, within reach.
      const pulls = new Map();
      for (const target of targets) {
        if (!target.alive) continue;
        let closest = null;
        let closestDistance = reach;
        nodeGrid.nearby(target.x, target.y, (node) => {
          const distance = Math.hypot(node.x - target.x, node.y - target.y);
          if (distance < closestDistance) {
            closestDistance = distance;
            closest = node;
          }
        });
        if (!closest) continue;
        const pull = pulls.get(closest) ?? [0, 0];
        pull[0] += (target.x - closest.x) / closestDistance;
        pull[1] += (target.y - closest.y) / closestDistance;
        pulls.set(closest, pull);
      }
      if (pulls.size === 0) break;

      for (const [node, [pullX, pullY]] of pulls) {
        const length = Math.hypot(pullX, pullY);
        if (length === 0) continue;
        const child = {
          x: Math.min(width - 0.01, Math.max(0, node.x + (pullX / length) * segment)),
          y: Math.min(height - 0.01, Math.max(0, node.y + (pullY / length) * segment)),
          parent: node,
          tips: 0,
        };
        nodes.push(child);
        nodeGrid.add(child.x, child.y, child);
        drawBranch(child, Math.max(0.5, params.width * 0.6));
        // Points that a branch reaches are used up.
        targetGrid.nearby(child.x, child.y, (target) => {
          if (target.alive && Math.hypot(target.x - child.x, target.y - child.y) < kill) {
            target.alive = false;
            alive -= 1;
          }
        });
      }
      progress = (round / MAX_ROUNDS) * (1 - THICKEN_SHARE);
      yield 1 / roundsPerFrame;
    }

    // Branches that carry more tips are thicker, like real veins and roots.
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const node = nodes[i];
      if (node.tips === 0) node.tips = 1;
      if (node.parent) node.parent.tips += node.tips;
    }
    context.lineCap = 'round';
    const growing = nodes.filter((node) => node.parent);
    const perFrame = Math.ceil(growing.length / (params.seconds * FPS * THICKEN_SHARE));
    for (let i = 0; i < growing.length; i += 1) {
      drawBranch(growing[i], params.width * Math.min(MAX_THICKNESS, Math.max(0.6, growing[i].tips ** 0.4)));
      progress = (1 - THICKEN_SHARE) + ((i + 1) / growing.length) * THICKEN_SHARE;
      yield 1 / perFrame;
    }
  }

  const growth = grow();

  return {
    step() {
      context.save();
      context.lineCap = 'round';
      if (runFrame(growth, FRAME_BUDGET_MS)) progress = 1;
      context.restore();
      return progress;
    },
  };
}

createStudio({
  id: 'branching-growth',
  title: 'Branching growth',
  summary: 'Grows roots and veins that reach towards the dark parts of an image.',
  presets: {
    Roots: roots,
    Tree: { ...roots, start: 'bottom', count: 3, reach: 8, width: 1.4 },
    Veins: { ...roots, start: 'centre', count: 4, points: 9000, segment: 0.4, color: 'ink', ink: '#7a1f1f' },
    Coral: { ...roots, start: 'edges', count: 12, background: '#0f1b2b', reach: 5 },
  },
  controls: [
    {
      key: 'points', label: 'Growth points', type: 'range', min: 500, max: 20000, step: 500, value: 6000,
      hint: 'More points give more branches but take longer.',
    },
    {
      key: 'start', label: 'Grow from', type: 'select', value: 'top',
      options: [
        { value: 'top', label: 'Top edge' },
        { value: 'bottom', label: 'Bottom edge' },
        { value: 'edges', label: 'All edges' },
        { value: 'centre', label: 'Centre' },
      ],
    },
    { key: 'count', label: 'Starting branches', type: 'range', min: 1, max: 24, step: 1, value: 6 },
    { key: 'segment', label: 'Step length (% of longest side)', type: 'range', min: 0.2, max: 2, step: 0.1, value: 0.5 },
    { key: 'reach', label: 'Reach (steps)', type: 'range', min: 3, max: 15, step: 1, value: 6 },
    { key: 'width', label: 'Branch width', type: 'range', min: 0.3, max: 4, step: 0.1, value: 1 },
    {
      key: 'color', label: 'Branch colour', type: 'select', value: 'image',
      options: [{ value: 'image', label: 'Image colours' }, { value: 'ink', label: 'Ink colour' }],
    },
    { key: 'ink', label: 'Ink colour', type: 'color', value: '#2b2118' },
    { key: 'background', label: 'Background', type: 'color', value: '#f4efe6' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Many growth points may take longer.',
    },
  ],
  createRenderer,
});
