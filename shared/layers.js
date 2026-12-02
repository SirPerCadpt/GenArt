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

/**
 * Shows an image or colour through a small mask, scaled up smoothly over a background colour.
 * The mask's transparency decides where the image or colour shows.
 */
export function createMaskedLayer(width, height, background) {
  const layer = createLayer(width, height);
  return {
    draw(target, mask, scale, fill) {
      layer.globalCompositeOperation = 'copy';
      layer.imageSmoothingQuality = 'high';
      layer.drawImage(mask, 0, 0, mask.width * scale, mask.height * scale);
      layer.globalCompositeOperation = 'source-in';
      if (typeof fill === 'string') {
        layer.fillStyle = fill;
        layer.fillRect(0, 0, width, height);
      } else {
        layer.drawImage(fill, 0, 0);
      }
      layer.globalCompositeOperation = 'destination-over';
      layer.fillStyle = background;
      layer.fillRect(0, 0, width, height);
      target.drawImage(layer.canvas, 0, 0);
    },
  };
}
