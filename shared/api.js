/** Browser helpers for the local server and for reading image pixels. */

async function requestJson(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('The GenArt server is not responding. Start it with run.cmd.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status})`);
  return body;
}

export const getConfig = () => requestJson('/api/config');
export const listSources = () => requestJson('/api/sources');
export const listExports = () => requestJson('/api/exports');

/** Saves a PNG, JPG or WebM file. The server chooses its name and folder. */
export function saveExport(blob, { sketch, seed }) {
  const query = new URLSearchParams({ sketch, seed });
  return requestJson(`/api/exports?${query}`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type, 'X-GenArt': '1' },
    body: blob,
  });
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
