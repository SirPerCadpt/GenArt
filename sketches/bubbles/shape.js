/** Shapes used by Bubbles. Each one is added to the current canvas path. */

export const SHAPES = ['circle', 'triangle', 'square', 'cross'];

// Keeps the original sketch's triangle height: 2 * sin(90 radians).
const TRIANGLE_HEIGHT = 2 * Math.sin(90);

/** Adds a shape centred on x, y. Triangles instead sit on y and point up. */
export function traceShape(context, shape, x, y, size) {
  switch (shape) {
    case 'circle':
      context.moveTo(x + size, y);
      context.arc(x, y, size, 0, Math.PI * 2);
      break;
    case 'triangle':
      context.moveTo(x - size * 2, y);
      context.lineTo(x + size * 2, y);
      context.lineTo(x, y - size * 2 * TRIANGLE_HEIGHT);
      context.closePath();
      break;
    case 'square':
      context.rect(x - size, y - size, size * 2, size * 2);
      break;
    case 'cross':
      context.moveTo(x - size, y - size);
      context.lineTo(x + size, y + size);
      context.moveTo(x - size, y + size);
      context.lineTo(x + size, y - size);
      break;
    default:
      throw new Error(`Unknown shape: ${shape}`);
  }
}
