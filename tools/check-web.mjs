import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const local = await readFile('dist/index.html', 'utf8');
const resources = await readdir('dist/assets');
const offline = await readFile('public/index.html');
const markup = local.match(/\b(?:src|href|content)="\.\/assets\/([^"]+)"/g);
assert.ok(markup.length >= 3);
for (const m of markup) assert.ok(resources.includes(m.split('/').at(-1).slice(0, -1)));
assert.equal(resources.filter((f) => f.endsWith('.wasm')).length, 3);
assert.ok(local.includes("connect-src 'self'") && local.includes("worker-src 'self'"));
assert.ok(!local.includes('wasmBinary') && !local.includes('type="text/plain"'));
assert.doesNotMatch(local, /https?:\/\/|file:\//);
const app = resources.filter((x) => /^app-/.test(x) || x.endsWith('.woff2'));
const size = async (f) => (await readFile('dist/assets/' + f)).length;
const before = (await Promise.all(app.map(size))).reduce((a, b) => a + b, Buffer.byteLength(local));
assert.ok(before < 0.3 * offline.length);
assert.ok(offline.equals(await readFile('dist/downloads/Silicon-Lab.html')));
console.log(
  'Initial bytes before HTTP compression:',
  before,
  'versus bundled',
  offline.length,
  'reduction',
  Math.round(100 * (1 - before / offline.length)) + '%',
);
for (const name of ['Worksheet', 'Answers']) {
  const file = 'Silicon-Lab-' + name + '.pdf';
  const data = await readFile('materials/' + file);
  assert.equal(data.toString('ascii', 0, 5), '%PDF-');
  assert.ok(data.equals(await readFile('dist/downloads/' + file)));
}
const base = process.argv[2];
if (base) {
  const server = new URL(base);
  if (!server.pathname.endsWith('/')) throw Error('Pass a directory URL with a trailing slash');
  const paths = [
    'index.html',
    ...resources.map((n) => 'assets/' + n),
    'THIRD-PARTY.txt',
    'downloads/Silicon-Lab.html',
    'downloads/Silicon-Lab-source.zip',
    'downloads/Silicon-Lab-Worksheet.pdf',
    'downloads/Silicon-Lab-Answers.pdf',
  ];
  const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
  const get = async (p) => {
    const [file, response] = await Promise.all([
      readFile('dist/' + p),
      fetch(new URL(p === 'index.html' ? '' : p, server), { signal: AbortSignal.timeout(65000) }),
    ]);
    assert.equal(response.status, 200, p);
    if (p.endsWith('.wasm')) assert.match(response.headers.get('content-type'), /application\/wasm/);
    if (p.endsWith('.pdf')) assert.ok(response.headers.get('content-type').startsWith('application/pdf'));
    if (p.endsWith('.js')) assert.match(response.headers.get('content-type'), /javascript/);
    const body = Buffer.from(await response.arrayBuffer());
    assert.equal(sha(file), sha(body), p);
    console.log(p, body.length, sha(body).slice(0, 12));
  };
  for (let i = 0; i < paths.length; i += 4) await Promise.all(paths.slice(i, i + 4).map(get));
  console.log('Matched', paths.length, 'files including the source and the standalone application');
}
