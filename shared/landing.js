/** Landing page: shows the output folder and the latest exports. */
import { getConfig, listExports } from './api.js';

const output = document.querySelector('#output-dir');
const gallery = document.querySelector('#exports');
const message = document.querySelector('#exports-status');

function createCard({ name, type, url }) {
  const link = document.createElement('a');
  link.className = 'export-card';
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';

  const media = document.createElement(type === 'image' ? 'img' : 'video');
  if (type === 'image') {
    media.alt = '';
    media.loading = 'lazy';
  } else {
    media.muted = true;
    media.preload = 'metadata';
  }
  media.src = url;

  const caption = document.createElement('span');
  caption.textContent = `${type === 'image' ? 'Image' : 'Video'}: ${name}`;
  link.append(media, caption);
  return link;
}

try {
  const [config, files] = await Promise.all([getConfig(), listExports()]);
  output.textContent = config.outputDir;
  gallery.replaceChildren(...files.map(createCard));
  message.textContent = files.length ? '' : 'Nothing here yet. Open a sketch and save an image or video.';
} catch (error) {
  output.textContent = 'Unavailable';
  message.textContent = error.message;
  message.classList.add('error');
}
