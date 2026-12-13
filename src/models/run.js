// Each simulation runs in a fresh, disposable worker. Download time is independent of compute time.
let address;
export function run(source, bench, signal, onPhase) {
  const embedded = document.getElementById('engine');
  if (!address) {
    if (embedded)
      address = URL.createObjectURL(new Blob([embedded.textContent], { type: 'text/javascript' }));
    else {
      const url = new URL(document.querySelector('meta[name="silicon-engine"]').content, document.baseURI);
      if (url.origin !== location.origin) throw Error('仿真组件必须与页面同源。');
      address = url.href;
    }
  }
  return new Promise((resolve) => {
    const worker = new Worker(address, { type: 'module' });
    let timeout,
      started = false,
      done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      worker.terminate();
      signal?.removeEventListener('abort', abort);
      resolve(res);
    };
    const abort = () => finish({ ok: false, stage: '停止', errors: '本次仿真已取消。' });
    const start = () => {
      if (started || done) return;
      started = true;
      clearTimeout(timeout);
      onPhase?.('run');
      timeout = setTimeout(
        () =>
          finish({
            ok: false,
            stage: '超时',
            errors: '运行超过 8 秒，已安全终止。检查零延迟循环、时钟和 $finish。',
          }),
        8000,
      );
      worker.postMessage({ source, bench });
    };
    worker.onmessage = ({ data }) => (data.ready === true ? start() : finish(data));
    worker.onerror = (e) =>
      finish({
        ok: false,
        stage: '启动',
        errors:
          '仿真器运行中断。请检查网络或使用新版浏览器，也可以试试单文件离线版。\n' + (e.message || ''),
      });
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) return abort();
    if (embedded) start();
    else {
      onPhase?.('load');
      timeout = setTimeout(
        () =>
          finish({
            ok: false,
            stage: '加载',
            errors: '下载仿真组件超时。请检查网络后重试，或使用单文件离线版。',
          }),
        90000,
      );
    }
  });
}
