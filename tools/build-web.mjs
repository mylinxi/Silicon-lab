// Build the standalone file first. For distribution the same content is also split into cacheable assets.
import './build.mjs';
import { labelUtf8Names } from './zip-names.mjs';
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, readdir, unlink, copyFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { execFileSync } from 'node:child_process';
const out = 'dist';
const meta = JSON.parse(await readFile('package.json', 'utf8'));
await mkdir(out + '/assets', { recursive: true });
await mkdir(out + '/downloads', { recursive: true });
// Limit cleanup to our own hashed assets in the generated directory.
for (const item of await readdir(out + '/assets')) {
  if (/^[A-Za-z0-9_-]+-[A-Z0-9]{8}\.(js|css|woff2|wasm)$/.test(item)) await unlink(out + '/assets/' + item);
}
const result = await build({
  entryPoints: { app: 'src/main.jsx', simulator: 'src/models/web-worker.js' },
  bundle: true,
  minify: true,
  format: 'esm',
  jsx: 'automatic',
  outdir: out,
  target: ['chrome108', 'safari16', 'firefox110'],
  charset: 'utf8',
  legalComments: 'inline',
  metafile: true,
  entryNames: 'assets/[name]-[hash]',
  assetNames: 'assets/[name]-[hash]',
  loader: { '.woff2': 'file', '.wasm': 'file' },
  external: ['node:module'],
  define: { 'process.env.NODE_ENV': '"production"' },
});
const files = Object.keys(result.metafile.outputs);
function path(prefix, ext) {
  const item = files.find((f) => basename(f).startsWith(prefix + '-') && f.endsWith('.' + ext));
  if (!item) throw Error('Missing built asset: ' + prefix + '.' + ext);
  return './assets/' + basename(item);
}
const icon = (await readFile('public/index.html', 'utf8')).match(/<link rel="icon"[^>]+>/)[0];
const css = path('app', 'css'),
  js = path('app', 'js'),
  engine = path('simulator', 'js');
const title = '硅阶实验室 · 交互式数字 IC 实验室';
const desc =
  '动手找出逻辑错误，运行 Verilog 仿真，对照波形与时序余量。从第一道异或题到 ACC8 项目，打开就能练。';
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
<meta name="theme-color" content="#063e38">
<meta name="color-scheme" content="light dark">
<meta name="silicon-version" content="${meta.version}">
<meta name="silicon-engine" content="${engine}">
<meta name="description" content="${desc}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<title>${title}</title>${icon}
<link rel="stylesheet" href="${css}"><link rel="modulepreload" href="${js}"></head>
<body><div id="root"><main style="padding:7vh 8vw;max-width:640px;font-family:system-ui,sans-serif"><h1>硅阶实验室</h1><p>正在加载第一道实验题…</p><noscript>请启用 JavaScript。</noscript><p>如果加载缓慢，可以<a style="text-decoration:underline" href="./downloads/Silicon-Lab.html" download>下载离线版</a>，用浏览器打开。</p></main></div><script type="module" src="${js}"></script></body></html>`;
await writeFile(out + '/index.html', html);
await writeFile(out + '/.nojekyll', '');
await copyFile('THIRD-PARTY.txt', out + '/THIRD-PARTY.txt');
await copyFile('public/index.html', out + '/downloads/Silicon-Lab.html');
for (const item of ['Worksheet', 'Answers']) {
  const file = 'Silicon-Lab-' + item + '.pdf';
  await copyFile('materials/' + file, out + '/downloads/' + file);
}
// The download includes the complete corresponding source for the bundled WebAssembly modules.
const archive = out + '/downloads/Silicon-Lab-source.zip';
await unlink(archive).catch((e) => {
  if (e.code !== 'ENOENT') throw e;
});
execFileSync(
  'zip',
  [
    '-q',
    '-X',
    '-r',
    archive,
    '.gitignore',
    'README.md',
    'THIRD-PARTY.txt',
    'package.json',
    'package-lock.json',
    'src',
    'tools',
    'materials',
    'tests',
    'vendor',
    'public/index.html',
    '启动硅阶实验室.command',
    '-x',
    '*/.DS_Store',
    '*.swp',
    '*.bak',
    '*~',
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } },
);
await labelUtf8Names(archive);
console.log(
  'Web release',
  meta.version,
  files.map((f) => basename(f) + ' ' + result.metafile.outputs[f].bytes).join('\n'),
);
