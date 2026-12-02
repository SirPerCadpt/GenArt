/** Records a canvas as MP4 if the browser supports it, or WebM if it doesn't. */

const BITRATE = 16_000_000;
const H264_MAX_BLOCKS = 36_864; // Most 16 × 16 px blocks allowed in an H.264 level 5.2 frame.

const MP4_TYPES = ['video/mp4;codecs=avc1.640034', 'video/mp4;codecs=avc1.420034'];
const WEBM_TYPES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

function pickType(width, height, webmOnly) {
  const fitsH264 = Math.ceil(width / 16) * Math.ceil(height / 16) <= H264_MAX_BLOCKS;
  if (webmOnly) return WEBM_TYPES.find((type) => window.MediaRecorder?.isTypeSupported(type));
  const types = fitsH264 ? [...MP4_TYPES, ...WEBM_TYPES, 'video/mp4'] : [...WEBM_TYPES, 'video/mp4'];
  return types.find((type) => window.MediaRecorder?.isTypeSupported(type));
}

/**
 * Starts recording a canvas. Call capture() after drawing each frame.
 * Throws an error if recording isn't supported or can't start.
 *
 * @param {HTMLCanvasElement} source
 * @param {number} fps
 * @param {{onStop: (blob: Blob) => void, onError: () => void, webmOnly?: boolean}} options
 *   onStop always runs once, including after an error. The blob may be empty.
 *   webmOnly skips MP4, for browsers that failed to encode it.
 * @returns {{capture: () => void, stop: () => void, type: string}}
 */
export function startCanvasRecording(source, fps, { onStop, onError, webmOnly = false }) {
  // MP4 needs even dimensions, so record a copy that can be one pixel larger.
  const copy = document.createElement('canvas');
  copy.width = source.width + (source.width % 2);
  copy.height = source.height + (source.height % 2);
  const context = copy.getContext('2d');
  const type = pickType(copy.width, copy.height, webmOnly);
  if (!type || !copy.captureStream) {
    throw new Error('This browser cannot record video. Use a recent version of Chrome, Edge or Safari.');
  }

  function capture() {
    // The first copy fills any extra row or column with pixels from the edge.
    context.drawImage(source, copy.width - source.width, copy.height - source.height);
    context.drawImage(source, 0, 0);
  }

  const chunks = [];
  const stream = copy.captureStream(fps);
  const stopTracks = () => stream.getTracks().forEach((track) => track.stop());
  let recorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITRATE });
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    });
    recorder.addEventListener('error', onError);
    recorder.addEventListener('stop', () => {
      stopTracks();
      onStop(new Blob(chunks, { type: type.split(';')[0] }));
    });
    capture();
    recorder.start(1000);
  } catch (error) {
    stopTracks();
    throw error;
  }

  return {
    capture,
    type,
    stop() {
      if (recorder.state !== 'inactive') recorder.stop();
    },
  };
}
