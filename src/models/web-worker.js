// Only these three static, content-addressed files are fetched. No user input leaves this worker.
import { simulate } from './engine.mjs';
import pp from '../../vendor/icarus/ivlpp.wasm';
import compiler from '../../vendor/icarus/ivl.wasm';
import runtime from '../../vendor/icarus/vvp.wasm';
async function binary(path) {
  const url = new URL(path, import.meta.url);
  if (url.origin !== self.location.origin) throw new Error('非本站资源');
  const response = await fetch(url, { credentials: 'omit', redirect: 'error', cache: 'force-cache' });
  if (!response.ok) throw new Error(String(response.status));
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes[0] !== 0 || bytes[1] !== 97 || bytes[2] !== 115 || bytes[3] !== 109)
    throw new Error('资源不完整');
  return bytes;
}
try {
  const [ivlpp, ivl, vvp] = await Promise.all([pp, compiler, runtime].map(binary));
  self.onmessage = async ({ data }) => {
    self.postMessage(await simulate(data.source, data.bench, { ivlpp, ivl, vvp }));
  };
  self.postMessage({ ready: true });
} catch (e) {
  self.postMessage({
    ok: false,
    stage: '加载',
    errors: '无法加载仿真组件。请检查网络后重试，或下载单文件离线版。\n' + e.message,
  });
}
