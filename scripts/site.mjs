/** Defines which files are public. Used by the server and the static build. */
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Everything else is private, including .git, archive/, docs/ and the server code.
export const PUBLIC_DIRS = ['assets', 'shared', 'sketches', 'vendor'];

// A list of sample images. The server and the build create it from assets/source.
export const SAMPLES_FILE = 'assets/samples.json';

export const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const SAMPLE_EXTENSIONS = new Set(['.jpeg', '.jpg', '.png', '.webp']);

/** Returns the file names of the sample images, in display order. */
export async function listSamples() {
  const entries = await readdir(path.join(ROOT, 'assets', 'source'), { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.')
      && SAMPLE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}
