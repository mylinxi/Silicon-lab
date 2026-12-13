import { build } from 'esbuild';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const common = {
  bundle: true,
  write: false,
  minify: true,
  target: ['chrome108', 'safari16', 'firefox110'],
  charset: 'utf8',
  legalComments: 'inline',
  loader: { '.woff2': 'dataurl', '.wasm': 'binary' },
};
const engine = await build({
  ...common,
  entryPoints: ['src/models/worker.js'],
  external: ['node:module'],
  format: 'esm',
});
const ui = await build({
  ...common,
  entryPoints: ['src/main.jsx'],
  jsx: 'automatic',
  outdir: 'build',
  format: 'iife',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const css = ui.outputFiles.find((f) => f.path.endsWith('css')).text;
const js = ui.outputFiles.find((f) => f.path.endsWith('.js')).text;
const legal = [];
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
for (const [dir, pkg] of Object.entries(lock.packages)) {
  if (!dir || dir.includes('esbuild')) continue;
  try {
    const names = (await readdir(dir)).filter((f) => /^(LICENSE|OFL|COPYING)/i.test(f));
    for (const name of names)
      legal.push(dir.slice(13) + ' ' + pkg.version + '\n' + (await readFile(path.join(dir, name), 'utf8')));
  } catch {
    /* optional dependencies have no browser runtime */
  }
}
legal.push(
  'Icarus Verilog © Stephen Williams and contributors. WebAssembly from VeriSim 3006b77269aede691484a541d8673e8d2201ea0a.\nhttps://github.com/senolgulgonul/verisim\nhttps://github.com/steveicarus/iverilog/tree/c7530db\nCorresponding source, build script and patch accompany this application in vendor/icarus/build.\n' +
    (await readFile('vendor/icarus/LICENSE', 'utf8')),
);
await writeFile('THIRD-PARTY.txt', legal.join('\n\n'));
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const favicon = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#087664"/><path d="M8 28v-6h7v-7h7V8h8M10 33h12v-7h7v-7h4" stroke="#b1ffcf" stroke-width="3.4" fill="none" stroke-linejoin="round"/></svg>',
);
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'">
<meta name="color-scheme" content="light dark"><title>硅阶实验室 · Silicon Lab</title>
<link rel="icon" href="data:image/svg+xml,${favicon}"><style>${css}</style></head>
<body><div id="root"><noscript>请启用 JavaScript，在浏览器中运行本地实验。</noscript></div>
<script type="text/plain" id="engine">${safe(engine.outputFiles[0].text)}</script>
<script type="text/plain" id="licenses">${safe(legal.join('\n\n'))}</script><script>${safe(js)}</script></body></html>`;
await mkdir('public', { recursive: true });
await writeFile('public/index.html', html);
console.log('Offline build', (Buffer.byteLength(html) / 1024 / 1024).toFixed(2), 'MB');
