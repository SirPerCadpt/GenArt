/**
 * Maps: the average colour and line direction in each cell of an image.
 * These are generators, so large images can be prepared over several frames.
 * Each yields 0, because preparing a map draws nothing.
 */

const FLOW_STRENGTH = 60; // How strong edges must be to outweigh the background flow.
const FLOW_SCALE = 3; // Higher values make the background flow change direction more often.

/** Finds which cell contains a position inside the image. */
export function cellAt({ columns, rows, cellSize }, x, y) {
  const column = Math.min(columns - 1, Math.floor(x / cellSize));
  const row = Math.min(rows - 1, Math.floor(y / cellSize));
  return row * columns + column;
}

/** Averages the image into square cells, on top of a solid [r, g, b] background. */
export function* buildColorMap({ width, height, pixels }, cellSize, background) {
  const columns = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const colors = new Float32Array(columns * rows * 3);

  for (let row = 0; row < rows; row += 1) {
    const top = Math.floor(row * cellSize);
    const bottom = Math.min(height, Math.floor((row + 1) * cellSize));
    for (let column = 0; column < columns; column += 1) {
      const left = Math.floor(column * cellSize);
      const right = Math.min(width, Math.floor((column + 1) * cellSize));
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;
      for (let y = top; y < bottom; y += 1) {
        for (let x = left; x < right; x += 1) {
          const i = (y * width + x) * 4;
          const a = pixels[i + 3] / 255;
          r += pixels[i] * a;
          g += pixels[i + 1] * a;
          b += pixels[i + 2] * a;
          alpha += a;
        }
      }
      const count = (bottom - top) * (right - left);
      const uncovered = 1 - alpha / count;
      const i = (row * columns + column) * 3;
      colors[i] = r / count + background[0] * uncovered;
      colors[i + 1] = g / count + background[1] * uncovered;
      colors[i + 2] = b / count + background[2] * uncovered;
    }
    yield 0;
  }
  return { columns, rows, cellSize, colors };
}

function smooth(values, columns, rows) {
  const across = new Float32Array(values.length);
  for (let row = 0; row < rows; row += 1) {
    const start = row * columns;
    const end = start + columns - 1;
    for (let i = start; i <= end; i += 1) {
      across[i] = (values[Math.max(start, i - 1)] + values[i] * 2 + values[Math.min(end, i + 1)]) / 4;
    }
  }
  for (let row = 0; row < rows; row += 1) {
    const above = Math.max(0, row - 1) * columns;
    const below = Math.min(rows - 1, row + 1) * columns;
    for (let column = 0; column < columns; column += 1) {
      const i = row * columns + column;
      values[i] = (across[above + column] + across[i] * 2 + across[below + column]) / 4;
    }
  }
}

/**
 * Finds the angle that runs along nearby edges. Areas without clear edges follow smooth noise.
 * Opposite directions are the same for a line, so angles are doubled before they're averaged.
 * More smoothing passes give calmer directions.
 */
export function* buildDirectionMap(p, { columns, rows, colors }, passes) {
  const size = columns * rows;
  const longest = Math.max(columns, rows);
  const light = new Float32Array(size);
  const cosines = new Float32Array(size);
  const sines = new Float32Array(size);
  const angles = new Float32Array(size);

  for (let i = 0; i < size; i += 1) {
    light[i] = colors[i * 3] * 0.299 + colors[i * 3 + 1] * 0.587 + colors[i * 3 + 2] * 0.114;
  }
  yield 0;

  for (let row = 0; row < rows; row += 1) {
    const above = Math.max(0, row - 1) * columns;
    const below = Math.min(rows - 1, row + 1) * columns;
    for (let column = 0; column < columns; column += 1) {
      const i = row * columns + column;
      const dx = light[row * columns + Math.min(columns - 1, column + 1)]
        - light[row * columns + Math.max(0, column - 1)];
      const dy = light[below + column] - light[above + column];
      cosines[i] = dy * dy - dx * dx;
      sines[i] = -2 * dx * dy;
    }
  }
  yield 0;

  for (let pass = 0; pass < passes; pass += 1) {
    smooth(cosines, columns, rows);
    smooth(sines, columns, rows);
    yield 0;
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const i = row * columns + column;
      // Positions are relative to the image, so every cell size follows the same flow.
      const flow = p.noise((column / longest) * FLOW_SCALE, (row / longest) * FLOW_SCALE)
        * p.TWO_PI * 2;
      angles[i] = Math.atan2(
        sines[i] + Math.sin(flow) * FLOW_STRENGTH,
        cosines[i] + Math.cos(flow) * FLOW_STRENGTH,
      ) / 2;
    }
    yield 0;
  }
  return angles;
}
