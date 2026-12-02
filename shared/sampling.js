/** Sampling: reads smoothly blended colours from an image at any position. */
import { createLayer } from './layers.js';

/** Copies an image onto a solid background, at the given size, so it has no transparency. */
export function flatten(image, background, width, height) {
  // Reading pixels from normal memory keeps the result the same each time.
  const layer = createLayer(width, height, { willReadFrequently: true });
  layer.imageSmoothingQuality = 'high';
  layer.fillStyle = background;
  layer.fillRect(0, 0, width, height);
  layer.drawImage(image, 0, 0, width, height);
  return { width, height, pixels: layer.getImageData(0, 0, width, height).data };
}

/** Reflects a position at an edge, so positions outside the image still have a colour. */
export function mirror(value, size) {
  if (value >= 0 && value < size) return value;
  const period = size * 2;
  const wrapped = ((value % period) + period) % period;
  return wrapped < size ? wrapped : period - wrapped;
}

/**
 * Creates a function that reads a blended [r, g, b] colour from target. Positions are in the
 * pixels of a width × height image, which can be larger than target. It reuses one array.
 */
export function createSampler(target, width, height) {
  const { pixels } = target;
  const maxX = target.width - 1;
  const maxY = target.height - 1;
  const color = [0, 0, 0];
  return (imageX, imageY) => {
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
    color[0] = pixels[a] * weightA + pixels[b] * weightB + pixels[c] * weightC + pixels[d] * weightD;
    color[1] = pixels[a + 1] * weightA + pixels[b + 1] * weightB + pixels[c + 1] * weightC + pixels[d + 1] * weightD;
    color[2] = pixels[a + 2] * weightA + pixels[b + 2] * weightB + pixels[c + 2] * weightC + pixels[d + 2] * weightD;
    return color;
  };
}
