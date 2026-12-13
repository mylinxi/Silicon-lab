// Loopback-only origin for the generated web app. Serve only files emitted by the release builder.
import http from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const port = Number(process.env.PORT || 17418);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid PORT');
const files = new Map();
const types = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
  '.pdf': 'application/pdf',
};
const names = [
  'index.html',
  'THIRD-PARTY.txt',
  'downloads/Silicon-Lab.html',
  'downloads/Silicon-Lab-source.zip',
  'downloads/Silicon-Lab-Worksheet.pdf',
  'downloads/Silicon-Lab-Answers.pdf',
  ...readdirSync(root + 'assets')
    .filter((s) => /^[A-Za-z0-9_-]+-[A-Z0-9]{8}\.(js|css|woff2|wasm)$/.test(s))
    .map((s) => 'assets/' + s),
];
for (const name of names) {
  const data = readFileSync(root + name);
  const zipped = /\.(js|html|css|wasm|txt)$/.test(name) ? gzipSync(data, { level: 7 }) : null;
  const etag = 'W/"' + createHash('sha256').update(data).digest('hex').slice(0, 32) + '"';
  files.set('/' + name, { data, zipped, etag, type: types[extname(name)] });
}
files.set('/', files.get('/index.html'));
const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0],
    f = files.get(path);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }
  if (!f) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  const gzip =
    f.zipped &&
    (req.headers['accept-encoding'] || '')
      .split(',')
      .some((s) => /^\s*gzip\s*(?:;\s*q=(?:1(?:\.0*)?|0?\.\d*[1-9]\d*))?\s*$/i.test(s));
  const content = gzip ? f.zipped : f.data;
  res.setHeader('Content-Type', f.type);
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader(
    'Cache-Control',
    path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  );
  res.setHeader('ETag', f.etag);
  if (path.startsWith('/downloads/'))
    res.setHeader('Content-Disposition', 'attachment; filename="' + path.slice(11) + '"');
  if (req.headers['if-none-match'] === f.etag) {
    res.writeHead(304);
    res.end();
    return;
  }
  if (gzip) res.setHeader('Content-Encoding', 'gzip');
  res.setHeader('Content-Length', content.length);
  res.writeHead(200);
  res.end(req.method === 'HEAD' ? undefined : content);
});
server.listen(port, '127.0.0.1', () =>
  console.log('Silicon Lab listening on http://127.0.0.1:' + port + '/'),
);
