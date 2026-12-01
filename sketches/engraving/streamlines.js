/**
 * Streamlines: evenly spaced lines that follow a direction at each point.
 * Based on "Creating Evenly-Spaced Streamlines of Arbitrary Density" (Jobard and Lefer, 1997).
 */

const STEP = 0.5; // Distance between a line's points, compared with the line spacing.
const STOP_DISTANCE = 0.5; // How close lines can get, compared with the line spacing.
const MAX_POINTS = 2000; // For each end of a line.
const OWN_GAP = 8; // A line ignores this many of its own points on each side.

/**
 * Covers an area with lines. This is a generator, so it can run over several frames.
 * It yields 0, because planning lines draws nothing.
 * @param {(x: number, y: number) => number} angleAt Line direction in radians.
 * @returns {Generator<number, {x: number, y: number, taper: number}[][]>} Lines, in the order
 *   they were made. taper is 1 at full width, and gets smaller where lines are close together.
 */
export function* planStreamlines({ width, height, spacing, start, angleAt }) {
  const columns = Math.ceil(width / spacing);
  const rows = Math.ceil(height / spacing);
  // Cells are as wide as the longest distance checked, so only adjacent cells need checking.
  const grid = Array.from({ length: columns * rows }, () => []);
  const stepLength = spacing * STEP;
  const stopDistance = spacing * STOP_DISTANCE;
  const lines = [];

  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const cellColumn = (x) => Math.min(columns - 1, Math.floor(x / spacing));
  const cellRow = (y) => Math.min(rows - 1, Math.floor(y / spacing));

  /** Finds the distance to the nearest point, up to the line spacing. */
  function nearest(x, y, line = -1, order = 0) {
    const column = cellColumn(x);
    const row = cellRow(y);
    let distance = spacing;
    for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r += 1) {
      for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c += 1) {
        for (const other of grid[r * columns + c]) {
          const nearSelf = other.line === line && Math.abs(other.order - order) <= OWN_GAP;
          if (!nearSelf) distance = Math.min(distance, Math.hypot(x - other.x, y - other.y));
        }
      }
    }
    return distance;
  }

  function addPoint(x, y, line, order, distance) {
    const taper = Math.min(1, (distance - stopDistance) / (spacing - stopDistance));
    const point = { x, y, line, order, taper };
    grid[cellRow(y) * columns + cellColumn(x)].push(point);
    return point;
  }

  /** Chooses the way along a line that's closest to the current heading. */
  function follow(x, y, heading) {
    const angle = angleAt(x, y);
    return Math.cos(angle - heading) < 0 ? angle + Math.PI : angle;
  }

  function extend(from, line, direction) {
    const points = [];
    let { x, y } = from;
    let heading = angleAt(x, y) + (direction < 0 ? Math.PI : 0);
    for (let i = 1; i <= MAX_POINTS; i += 1) {
      // Use the direction halfway through the step, which follows curves more accurately.
      const first = follow(x, y, heading);
      const middleX = x + Math.cos(first) * (stepLength / 2);
      const middleY = y + Math.sin(first) * (stepLength / 2);
      if (!inside(middleX, middleY)) break;
      heading = follow(middleX, middleY, first);
      x += Math.cos(heading) * stepLength;
      y += Math.sin(heading) * stepLength;
      if (!inside(x, y)) break;
      const distance = nearest(x, y, line, i * direction);
      if (distance <= stopDistance) break;
      points.push(addPoint(x, y, line, i * direction, distance));
    }
    return points;
  }

  function addLine(x, y) {
    const line = lines.length;
    const middle = addPoint(x, y, line, 0, spacing);
    const forward = extend(middle, line, 1);
    const backward = extend(middle, line, -1);
    lines.push([...backward.reverse(), middle, ...forward]);
  }

  // Start new lines beside each existing one, in order, until there's no space left.
  addLine(start.x, start.y);
  for (let current = 0; current < lines.length; current += 1) {
    for (const { x, y } of lines[current]) {
      const angle = angleAt(x, y) + Math.PI / 2;
      for (const side of [-1, 1]) {
        // Go slightly past the spacing, so rounding doesn't make a new line look too close.
        const seedX = x + Math.cos(angle) * spacing * side * 1.001;
        const seedY = y + Math.sin(angle) * spacing * side * 1.001;
        if (inside(seedX, seedY) && nearest(seedX, seedY) >= spacing) addLine(seedX, seedY);
      }
      yield 0;
    }
  }
  return lines;
}
