/**
 * GenArt local server: serves the studio and saves exports to the output folder.
 * It has no dependencies, listens on loopback only and never overwrites a file.
 */
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream, readFileSync } from 'node:fs';
import { mkdir, open, readdir, realpath, rename, rm, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = '127.0.0.1';
const MB = 1024 * 1024;

// Only these paths are public. Never serve the whole root: it contains .git.
const PUBLIC_DIRS = new Set(['archive', 'assets', 'shared', 'sketches', 'vendor']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

const UPLOADS = {
  'image/png': { folder: 'images', ext: '.png', limit: 100 * MB },
  'image/jpeg': { folder: 'images', ext: '.jpg', limit: 100 * MB },
  'video/webm': { folder: 'videos', ext: '.webm', limit: 1024 * MB },
};

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const EXPORT_EXTENSIONS = new Set(['.jpg', '.png', '.mp4', '.webm']);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Creates images/ and videos/. The output folder's parent must already exist. */
export async function prepareOutput(outputDir) {
  const parent = path.dirname(outputDir);
  const info = await stat(parent).catch(() => null);
  if (!info?.isDirectory()) {
    throw new Error(`Output location is unavailable: ${parent}`);
  }
  for (const dir of [outputDir, path.join(outputDir, 'images'), path.join(outputDir, 'videos')]) {
    await mkdir(dir).catch((error) => {
      if (error.code !== 'EEXIST') throw error;
    });
  }
}

/** Runs FFmpeg without a shell. Resolves to true only if it exits successfully. */
function runFfmpeg(args) {
  return new Promise((resolve) => {
    const child = spawn('ffmpeg', args, { stdio: 'ignore', windowsHide: true });
    child.once('error', () => resolve(false));
    child.once('close', (code) => resolve(code === 0));
  });
}

async function convertToMp4(input, output) {
  return runFfmpeg([
    '-v', 'error', '-y', '-i', input, '-an',
    '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2,fps=30,scale=out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-color_range', 'tv', '-movflags', '+faststart', '-f', 'mp4', output,
  ]);
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

/** Resolves a path inside base, rejecting traversal, dotfiles and links that leave base. */
async function resolveInside(base, relative) {
  const parts = relative.split('/');
  if (parts.some((part) => !part || part.startsWith('.') || /[\\:\0]/.test(part))) {
    throw new HttpError(404, 'Not found');
  }
  try {
    const realBase = await realpath(base);
    const file = await realpath(path.join(base, ...parts));
    if (!file.startsWith(realBase + path.sep)) throw new HttpError(404, 'Not found');
    return file;
  } catch {
    throw new HttpError(404, 'Not found');
  }
}

/** Sends a file, with byte-range support so videos can be seeked. */
async function sendFile(req, res, file) {
  const info = await stat(file);
  const type = MIME[path.extname(file).toLowerCase()];
  if (!info.isFile() || !type) throw new HttpError(404, 'Not found');

  const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' };
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  let start = 0;
  let end = info.size - 1;
  let status = 200;
  if (range) {
    start = Number(range[1]);
    end = range[2] ? Math.min(Number(range[2]), end) : end;
    if (start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
      res.end();
      return;
    }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
  }

  headers['Content-Length'] = info.size === 0 ? 0 : end - start + 1;
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || info.size === 0) {
    res.end();
    return;
  }
  await pipeline(createReadStream(file, { start, end }), res);
}

async function listSources() {
  const files = await readdir(path.join(ROOT, 'assets', 'source'));
  return files
    .filter((name) => IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((name) => ({ name, url: `/assets/source/${encodeURIComponent(name)}` }));
}

async function listExports(outputDir) {
  const found = [];
  for (const folder of ['images', 'videos']) {
    const dir = path.join(outputDir, folder);
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!entry.isFile() || entry.name.startsWith('.') || !EXPORT_EXTENSIONS.has(ext)) continue;
      const info = await stat(path.join(dir, entry.name)).catch(() => null);
      if (!info) continue; // Dropbox may move a file while we list the folder.
      found.push({
        name: entry.name,
        type: folder === 'images' ? 'image' : 'video',
        url: `/exports/${folder}/${encodeURIComponent(entry.name)}`,
        modified: info.mtimeMs,
      });
    }
  }
  return found.sort((a, b) => b.modified - a.modified).slice(0, 12);
}

/** Atomically reserves a unique file name, so parallel exports can't collide. */
async function reserveFile(dir, stem, ext) {
  for (let n = 1; n < 1000; n += 1) {
    const file = path.join(dir, `${stem}${n === 1 ? '' : `_${n}`}${ext}`);
    try {
      await (await open(file, 'wx')).close();
      return file;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  throw new Error('Could not find a free file name');
}

async function receiveUpload(req, file, limit) {
  let size = 0;
  const limiter = new Transform({
    transform(chunk, _encoding, done) {
      size += chunk.length;
      done(size > limit ? new HttpError(413, 'Export is too large') : null, chunk);
    },
  });
  await pipeline(req, limiter, createWriteStream(file, { flags: 'wx' }));
  if (size === 0) throw new HttpError(400, 'Export is empty');
}

async function saveExport(req, url, outputDir) {
  const type = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  const upload = UPLOADS[type];
  if (!upload) throw new HttpError(415, 'Unsupported export type');
  if (Number(req.headers['content-length']) > upload.limit) {
    throw new HttpError(413, 'Export is too large');
  }

  const sketch = url.searchParams.get('sketch') ?? '';
  const seed = url.searchParams.get('seed') ?? '';
  if (!/^[a-z0-9-]{1,40}$/.test(sketch) || !/^\d{1,10}$/.test(seed)) {
    throw new HttpError(400, 'Invalid sketch or seed');
  }

  await prepareOutput(outputDir);
  const dir = path.join(outputDir, upload.folder);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const stem = `${sketch}_${stamp}_seed-${seed}`;
  const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const temp = path.join(dir, `.${token}.part`);
  const tempMp4 = path.join(dir, `.${token}.mp4.part`);

  try {
    await receiveUpload(req, temp, upload.limit);
    let ready = temp;
    let { ext } = upload;
    if (upload.folder === 'videos' && (await convertToMp4(temp, tempMp4))) {
      ready = tempMp4;
      ext = '.mp4';
    }
    const target = await reserveFile(dir, stem, ext);
    try {
      await rename(ready, target); // Replaces only the empty file reserved above.
    } catch (error) {
      await rm(target, { force: true });
      throw error;
    }
    return { name: path.basename(target), path: target };
  } finally {
    await rm(temp, { force: true });
    await rm(tempMp4, { force: true });
  }
}

/** Creates the server without starting it, so tests can use their own output folder. */
export function createServer({ outputDir }) {
  async function handle(req, res) {
    const { port } = server.address();
    const hosts = [`${HOST}:${port}`, `localhost:${port}`];

    // The Host check blocks DNS rebinding.
    if (!hosts.includes(req.headers.host)) throw new HttpError(403, 'Forbidden host');

    let url;
    let pathname;
    try {
      url = new URL(req.url, `http://${req.headers.host}`);
      pathname = decodeURIComponent(url.pathname);
    } catch {
      throw new HttpError(400, 'Invalid URL');
    }

    if (req.method === 'POST' && pathname === '/api/exports') {
      // A custom header and a same-origin check stop other websites from writing files.
      const sameOrigin = req.headers.origin === `http://${req.headers.host}`;
      if (!sameOrigin || req.headers['x-genart'] !== '1') {
        throw new HttpError(403, 'Forbidden origin');
      }
      sendJson(res, 201, await saveExport(req, url, outputDir));
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      throw new HttpError(405, 'Method not allowed');
    }
    if (pathname === '/api/config') return sendJson(res, 200, { outputDir });
    if (pathname === '/api/sources') return sendJson(res, 200, await listSources());
    if (pathname === '/api/exports') return sendJson(res, 200, await listExports(outputDir));

    if (pathname === '/') return sendFile(req, res, path.join(ROOT, 'index.html'));

    if (pathname.startsWith('/exports/')) {
      const relative = pathname.slice('/exports/'.length);
      const [folder, name, ...rest] = relative.split('/');
      const allowed = ['images', 'videos'].includes(folder) && name && rest.length === 0
        && EXPORT_EXTENSIONS.has(path.extname(name).toLowerCase());
      if (!allowed) throw new HttpError(404, 'Not found');
      return sendFile(req, res, await resolveInside(outputDir, relative));
    }

    let relative = pathname.slice(1);
    const [dir] = relative.split('/');
    if (!PUBLIC_DIRS.has(dir)) throw new HttpError(404, 'Not found');
    if (relative.endsWith('/')) relative += 'index.html';
    const file = await resolveInside(path.join(ROOT, dir), relative.slice(dir.length + 1));
    return sendFile(req, res, file);
  }

  const server = http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', [
      "default-src 'self'",
      "img-src 'self' blob: data:",
      "media-src 'self' blob:",
      "style-src 'self' 'unsafe-inline'",
      "object-src 'none'",
      "base-uri 'none'",
      "frame-ancestors 'self'",
    ].join('; '));

    handle(req, res).catch((error) => {
      const status = error instanceof HttpError ? error.status : 500;
      if (status === 500 && error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(error);
      if (res.headersSent || res.destroyed) {
        res.destroy();
        return;
      }
      res.setHeader('Connection', 'close');
      sendJson(res, status, {
        error: status === 500 ? 'The server could not complete the request. Check its console.' : error.message,
      });
    });
  });

  // Large videos and their conversion can take longer than Node's default limit.
  server.requestTimeout = 30 * 60 * 1000;
  return server;
}

function openBrowser(url) {
  const [command, args] = process.platform === 'win32'
    ? ['cmd', ['/c', 'start', '', url]]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  const child = spawn(command, args, { stdio: 'ignore', detached: true });
  child.once('error', () => console.log(`Open ${url} in your browser.`));
  child.unref();
}

async function main() {
  const { values } = parseArgs({
    options: {
      open: { type: 'boolean', default: false },
      output: { type: 'string' },
      port: { type: 'string' },
    },
  });
  const config = JSON.parse(readFileSync(path.join(ROOT, 'genart.config.json'), 'utf8'));
  const outputDir = path.resolve(ROOT, values.output ?? process.env.GENART_OUTPUT_DIR ?? config.outputDir);
  const port = Number(values.port ?? process.env.GENART_PORT ?? config.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');

  await prepareOutput(outputDir);
  const server = createServer({ outputDir });
  server.once('error', (error) => {
    console.error(error.code === 'EADDRINUSE'
      ? `Port ${port} is already in use. Close the other server or use --port.`
      : error.message);
    process.exitCode = 1;
  });
  server.listen(port, HOST, () => {
    const url = `http://${HOST}:${port}`;
    console.log(`GenArt: ${url}\nExports: ${outputDir}\nPress Ctrl+C to stop.`);
    if (values.open) openBrowser(url);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
