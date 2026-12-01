/** Builds a static copy of the site in dist/, ready for any web host. */
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listSamples, MIME, PUBLIC_DIRS, ROOT, SAMPLES_FILE } from './site.mjs';

/** Copies public files to outDir. Skips hidden files and file types the server doesn't serve. */
export async function buildSite(outDir) {
  await mkdir(outDir, { recursive: true });
  await cp(path.join(ROOT, 'index.html'), path.join(outDir, 'index.html'));
  for (const dir of PUBLIC_DIRS) {
    await cp(path.join(ROOT, dir), path.join(outDir, dir), {
      recursive: true,
      filter: (source) => {
        const name = path.basename(source);
        const ext = path.extname(name).toLowerCase();
        return !name.startsWith('.') && (ext === '' || ext in MIME);
      },
    });
  }
  await writeFile(path.join(outDir, SAMPLES_FILE), JSON.stringify(await listSamples()));
  await writeFile(path.join(outDir, '.nojekyll'), ''); // Makes GitHub Pages serve files as they are.
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = path.join(ROOT, 'dist');
  await rm(outDir, { recursive: true, force: true });
  await buildSite(outDir);
  console.log(`Built ${outDir}`);
}
