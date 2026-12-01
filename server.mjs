/**
 * GenArt web server. It's read-only: images are opened, processed and downloaded
 * in the browser, so nothing is uploaded or saved here. It has no dependencies.
 */
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createGzip } from 'node:zlib';
import { listSamples, MIME, PUBLIC_DIRS, ROOT, SAMPLES_FILE } from './scripts/site.mjs';

const DEFAULT_HOST = '127.0.0.1'; // Other devices can connect only if this is changed.
const DEFAULT_PORT = 8000;
const COMPRESSIBLE = new Set(['.css', '.html', '.js', '.json']);

const HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
  ].join('; '),
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Finds a public file, rejecting traversal, hidden files and links that leave its folder. */
async function resolvePublic(relative) {
  const [dir, ...parts] = relative.split('/');
  const unsafe = parts.length === 0
    || parts.some((part) => !part || part.startsWith('.') || /[\\:\0]/.test(part));
  if (!PUBLIC_DIRS.includes(dir) || unsafe) throw new HttpError(404, 'Not found');
  try {
    const base = await realpath(path.join(ROOT, dir));
    const file = await realpath(path.join(base, ...parts));
    if (file.startsWith(base + path.sep)) return file;
  } catch {
    // Missing and private files get the same response.
  }
  throw new HttpError(404, 'Not found');
}

async function sendFile(req, res, file) {
  const info = await stat(file);
  const ext = path.extname(file).toLowerCase();
  if (!info.isFile() || !(ext in MIME)) throw new HttpError(404, 'Not found');

  // Browsers check for a newer version, but only download files that have changed.
  const etag = `W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
  const headers = { 'Cache-Control': 'no-cache', ETag: etag };
  const compressible = COMPRESSIBLE.has(ext);
  if (compressible) headers.Vary = 'Accept-Encoding';
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers);
    res.end();
    return;
  }

  headers['Content-Type'] = MIME[ext];
  const gzip = compressible && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  if (gzip) headers['Content-Encoding'] = 'gzip';
  else headers['Content-Length'] = info.size;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') res.end();
  else if (gzip) await pipeline(createReadStream(file), createGzip(), res);
  else await pipeline(createReadStream(file), res);
}

async function handle(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    throw new HttpError(405, 'Method not allowed');
  }

  let pathname;
  try {
    pathname = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    throw new HttpError(400, 'Invalid URL');
  }

  if (pathname === '/') {
    await sendFile(req, res, path.join(ROOT, 'index.html'));
    return;
  }
  if (pathname === `/${SAMPLES_FILE}`) {
    const body = JSON.stringify(await listSamples());
    res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }

  // Relative links only work if a page's URL ends in a slash.
  if (/^\/sketches\/[a-z0-9-]+$/.test(pathname)) {
    await resolvePublic(`${pathname.slice(1)}/index.html`);
    // A relative redirect also works behind a proxy that adds a subfolder.
    res.writeHead(301, { Location: `${pathname.split('/').pop()}/`, 'Cache-Control': 'no-cache' });
    res.end();
    return;
  }

  const relative = pathname.slice(1) + (pathname.endsWith('/') ? 'index.html' : '');
  await sendFile(req, res, await resolvePublic(relative));
}

/** Creates the server without starting it, so tests can choose the port. */
export function createServer() {
  return http.createServer((req, res) => {
    for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);

    handle(req, res).catch((error) => {
      const status = error instanceof HttpError ? error.status : 500;
      if (status === 500 && error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(error);
      if (res.headersSent || res.destroyed) {
        res.destroy();
        return;
      }
      res.writeHead(status, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        Connection: 'close', // Don't wait for a request body the server won't use.
      });
      res.end(status === 500 ? 'Server error' : error.message);
    });
  });
}

function openBrowser(url) {
  const [command, args] = process.platform === 'win32'
    ? ['cmd', ['/c', 'start', '', url]]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  const child = spawn(command, args, { stdio: 'ignore', detached: true });
  child.once('error', () => console.log(`Open ${url} in your browser.`));
  child.unref();
}

function main() {
  const { values } = parseArgs({
    options: {
      host: { type: 'string' },
      open: { type: 'boolean', default: false },
      port: { type: 'string' },
    },
  });
  const host = values.host ?? process.env.HOST ?? DEFAULT_HOST;
  const port = Number(values.port ?? process.env.PORT ?? DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');

  const server = createServer();
  server.once('error', (error) => {
    console.error(error.code === 'EADDRINUSE'
      ? `Port ${port} is already in use. Close the other server or use --port.`
      : error.message);
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    const everyAddress = host === '0.0.0.0' || host === '::';
    const shownHost = everyAddress ? '127.0.0.1' : host;
    const url = `http://${shownHost.includes(':') ? `[${shownHost}]` : shownHost}:${port}`;
    console.log(`GenArt: ${url}`);
    if (everyAddress) console.log('Other devices that can reach this computer can also connect.');
    console.log('Press Ctrl+C to stop.');
    if (values.open) openBrowser(url);
  });

  // Hosting services send SIGTERM when they stop or replace the app.
  process.once('SIGTERM', () => {
    server.close();
    server.closeIdleConnections();
    setTimeout(() => server.closeAllConnections(), 5000).unref();
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
