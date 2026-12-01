import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createServer, prepareOutput } from '../server.mjs';

let base;
let outputDir;
let server;

before(async () => {
  outputDir = await mkdtemp(path.join(os.tmpdir(), 'genart-'));
  await prepareOutput(outputDir);
  server = createServer({ outputDir });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await rm(outputDir, { recursive: true, force: true });
});

/** fetch() normalizes paths and forbids some headers, so use a raw request. */
function rawGet(requestPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const { port } = server.address();
    http.get({ host: '127.0.0.1', port, path: requestPath, headers }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    }).on('error', reject);
  });
}

function post(query, { body = 'image-data', headers = {} } = {}) {
  return fetch(`${base}/api/exports?${query}`, {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'image/png', 'X-GenArt': '1', Origin: base, ...headers },
  });
}

test('serves the landing page, every sketch and the source list', async () => {
  for (const url of ['/', '/sketches/pollock/', '/sketches/bubbles/', '/vendor/p5.min.js']) {
    assert.equal((await fetch(base + url)).status, 200, url);
  }
  const sources = await (await fetch(`${base}/api/sources`)).json();
  assert.ok(sources.length > 0);
  for (const source of sources) {
    assert.equal((await fetch(base + source.url)).status, 200, source.name);
  }
});

test('does not serve private files or path traversal', async () => {
  const paths = [
    '/.git/config', '/server.mjs', '/genart.config.json', '/assets/../.git/config',
    '/assets/%2e%2e/.git/config', '/assets/..%5c.git%5cconfig', '/exports/images/..%2f..%2fx.png',
  ];
  for (const requestPath of paths) {
    assert.equal(await rawGet(requestPath), 404, requestPath);
  }
  assert.equal(await rawGet('/%E0%A4%A'), 400);
});

test('rejects unknown hosts and cross-site writes', async () => {
  assert.equal(await rawGet('/', { Host: 'evil.example' }), 403);
  const query = 'sketch=bubbles&seed=1';
  assert.equal((await post(query, { headers: { Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await post(query, { headers: { 'X-GenArt': '0' } })).status, 403);
});

test('rejects invalid exports without leaving files behind', async () => {
  const before = await readdir(path.join(outputDir, 'images'));
  assert.equal((await post('sketch=../x&seed=1')).status, 400);
  assert.equal((await post('sketch=bubbles&seed=abc')).status, 400);
  assert.equal((await post('sketch=bubbles&seed=1', { body: '' })).status, 400);
  const html = { headers: { 'Content-Type': 'text/html' } };
  assert.equal((await post('sketch=bubbles&seed=1', html)).status, 415);
  assert.deepEqual(await readdir(path.join(outputDir, 'images')), before);
});

test('saves parallel exports under unique names and lists them', async () => {
  const responses = await Promise.all(
    Array.from({ length: 5 }, (_, i) => post('sketch=bubbles&seed=42', { body: `image-${i}` })),
  );
  const saved = await Promise.all(responses.map((response) => response.json()));
  assert.ok(responses.every((response) => response.status === 201));
  assert.equal(new Set(saved.map((file) => file.name)).size, 5);

  for (const [i, file] of saved.entries()) {
    assert.equal(path.dirname(file.path), path.join(outputDir, 'images'));
    assert.equal(await readFile(file.path, 'utf8'), `image-${i}`);
  }
  const listed = await (await fetch(`${base}/api/exports`)).json();
  assert.ok(saved.every((file) => listed.some((item) => item.name === file.name)));

  const partial = await fetch(base + listed[0].url, { headers: { Range: 'bytes=0-4' } });
  assert.equal(partial.status, 206);
  assert.equal(await partial.text(), 'image');
});

test('keeps the original video if it cannot be converted', async () => {
  const response = await post('sketch=pollock&seed=7', {
    body: 'not a real video',
    headers: { 'Content-Type': 'video/webm;codecs=vp9' },
  });
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.match(saved.name, /^pollock_.*_seed-7\.webm$/);
  assert.deepEqual(await readdir(path.join(outputDir, 'videos')), [saved.name]);
});

test('does not create a missing parent folder', async () => {
  await assert.rejects(
    prepareOutput(path.join(outputDir, 'missing', 'GenArt')),
    /Output location is unavailable/,
  );
});
