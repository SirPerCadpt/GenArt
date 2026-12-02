import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { buildSite } from '../scripts/build.mjs';
import { listSamples } from '../scripts/site.mjs';
import { createServer } from '../server.mjs';
import { DEFAULT_SAMPLE } from '../shared/files.js';

let base;
let server;

before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

/** fetch() normalizes paths and changes some headers, so use a raw request. */
function rawGet(requestPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const { port } = server.address();
    http.get({ host: '127.0.0.1', port, path: requestPath, headers }, (res) => {
      res.resume();
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers }));
    }).on('error', reject);
  });
}

test('serves every page and sample image', async () => {
  const pages = [
    '/', '/sketches/pollock/', '/sketches/bubbles/', '/sketches/oil-paint/',
    '/sketches/marbling/', '/sketches/slime-mould/', '/sketches/engraving/',
    '/sketches/reaction-diffusion/',
    '/sketches/watercolour/',
    '/sketches/pointillism/',
    '/sketches/stippling/',
    '/sketches/mosaic/',
    '/sketches/string-art/',
    '/sketches/ink-in-water/',
    '/sketches/electric-dots/',
    '/sketches/branching-growth/',
    '/sketches/vibrating-sand/',
  ];
  for (const url of [...pages, '/vendor/p5.min.js']) {
    assert.equal((await fetch(base + url)).status, 200, url);
  }
  const samples = await (await fetch(`${base}/assets/samples.json`)).json();
  assert.ok(samples.length > 0);
  for (const name of samples) {
    const url = `${base}/assets/source/${encodeURIComponent(name)}`;
    assert.equal((await fetch(url)).status, 200, name);
  }
});

test('works with any host name, as needed for remote hosting', async () => {
  assert.equal((await rawGet('/', { Host: 'genart.example' })).status, 200);
});

test('adds a missing slash to sketch links with a relative redirect', async () => {
  const response = await rawGet('/sketches/pollock');
  assert.equal(response.status, 301);
  assert.equal(response.headers.location, 'pollock/');
  assert.equal((await rawGet('/sketches/missing')).status, 404);
  assert.equal((await rawGet('//evil.example')).status, 404);
});

test('does not serve private files or path traversal', async () => {
  const paths = [
    '/.git/config', '/server.mjs', '/package.json', '/CLAUDE.md', '/docs/RUNNING.md',
    '/archive/results/pollock/lisboa.jpg', '/scripts/site.mjs', '/assets', '/assets/',
    '/assets/../.git/config', '/assets/%2e%2e/.git/config', '/assets/..%5c.git%5cconfig',
    '/assets/source/..%2f..%2fserver.mjs',
  ];
  for (const requestPath of paths) {
    assert.equal((await rawGet(requestPath)).status, 404, requestPath);
  }
  assert.equal((await rawGet('/%E0%A4%A')).status, 400);
});

test('is read-only', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const response = await fetch(`${base}/assets/source/new.png`, { method, body: 'data' });
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
  }
});

test('sends security headers, compresses text and avoids repeat downloads', async () => {
  const first = await rawGet('/vendor/p5.min.js', { 'Accept-Encoding': 'gzip' });
  assert.equal(first.headers['content-encoding'], 'gzip');
  assert.equal(first.headers['x-content-type-options'], 'nosniff');
  assert.match(first.headers['content-security-policy'], /default-src 'self'/);
  const repeat = await rawGet('/vendor/p5.min.js', { 'If-None-Match': first.headers.etag });
  assert.equal(repeat.status, 304);
});

test('builds a complete site with only public files and relative links', async () => {
  const outDir = await mkdtemp(path.join(os.tmpdir(), 'genart-build-'));
  try {
    await buildSite(outDir);
    assert.deepEqual((await readdir(outDir)).sort(), [
      '.nojekyll', 'assets', 'index.html', 'shared', 'sketches', 'vendor',
    ]);
    const samples = JSON.parse(await readFile(path.join(outDir, 'assets', 'samples.json'), 'utf8'));
    assert.deepEqual(samples, await listSamples());
    assert.ok(samples.includes(DEFAULT_SAMPLE), `${DEFAULT_SAMPLE} is needed by every sketch`);

    const files = await readdir(outDir, { recursive: true });
    for (const file of files.filter((name) => /\.(html|js)$/.test(name) && !name.startsWith('vendor'))) {
      const text = await readFile(path.join(outDir, file), 'utf8');
      assert.doesNotMatch(text, /(?:href|src)="\/|from '\/|fetch\(['"`]\//, `${file} has a root link`);
      if (!file.endsWith('.html')) continue;
      for (const [, link] of text.matchAll(/(?:href|src)="(?!data:|#)([^"]+)"/g)) {
        const target = path.resolve(outDir, path.dirname(file), link);
        const page = link.endsWith('/') ? path.join(target, 'index.html') : target;
        assert.ok((await stat(page)).isFile(), `${file} links to ${link}`);
      }
    }
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});
