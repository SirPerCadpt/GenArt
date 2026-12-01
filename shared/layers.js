/** Layers: off-screen canvases for sketches that combine or resize images. */

/** Creates an off-screen canvas and returns its drawing context. */
export function createLayer(width, height, options) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', options);
}

/** Creates a layer that contains the source image. */
export function createImageLayer({ width, height, pixels }) {
  const layer = createLayer(width, height);
  layer.putImageData(new ImageData(pixels, width, height), 0, 0);
  return layer;
}
