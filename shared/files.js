/** Browser helpers for sample images, image pixels and download names. */

// Every sketch starts with this image from assets/source, until someone chooses another.
export const DEFAULT_SAMPLE = 'lisboa1.jpg';

const ASSETS = new URL('../assets/', import.meta.url); // Also works when hosted in a subfolder.

/** Lists the sample images that come with the app. */
export async function listSamples() {
  const response = await fetch(new URL('samples.json', ASSETS));
  if (!response.ok) throw new Error(`Sample list unavailable (${response.status})`);
  const names = await response.json();
  return names.map((name) => ({
    name,
    url: new URL(`source/${encodeURIComponent(name)}`, ASSETS).href,
  }));
}

/** Creates a name such as "pollock_2026-01-31T12-00-00-000Z_seed-42.png". */
export function makeFileName(sketch, seed, type) {
  const extensions = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'video/mp4': 'mp4', 'video/webm': 'webm',
  };
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `${sketch}_${stamp}_seed-${seed}.${extensions[type.split(';')[0]]}`;
}

/**
 * Loads an image, shrinking it if needed so its longest side fits maxSide.
 * @returns {Promise<{width: number, height: number, pixels: Uint8ClampedArray}>}
 *   pixels holds four values (RGBA) for each pixel.
 */
export async function loadPixels(url, maxSide) {
  // Don't use image.decode(): it can wait indefinitely while the page isn't being drawn.
  const image = await new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('This image could not be loaded. Try another file.'));
    element.src = url;
  });

  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  return { width, height, pixels: context.getImageData(0, 0, width, height).data };
}
