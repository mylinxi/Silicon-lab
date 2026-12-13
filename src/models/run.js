// Use a disposable worker. Even a zero-delay loop must not freeze the editor.
let address;
export function run(source, bench, signal) {
  if (!address)
    address = URL.createObjectURL(
      new Blob([document.getElementById('engine').textContent], { type: 'text/javascript' }),
    );
  return new Promise((resolve) => {
    const worker = new Worker(address, { type: 'module' });
    const finish = (res) => {
      clearTimeout(timeout);
      worker.terminate();
      signal?.removeEventListener('abort', abort);
      resolve(res);
    };
    const abort = () => finish({ ok: false, stage: '停止', errors: '本次仿真已取消。' });
    const timeout = setTimeout(
      () =>
        finish({
          ok: false,
          stage: '超时',
          errors: '运行超过 8 秒，已安全终止。检查零延迟循环、时钟和 $finish。',
        }),
      8000,
    );
    worker.onmessage = (ev) => finish(ev.data);
    worker.onerror = (e) =>
      finish({
        ok: false,
        stage: '启动',
        errors:
          '仿真器运行中断。请用新版 Chrome、Edge 或 Safari 打开，检查是否有无界循环。\n' +
          (e.message || ''),
      });
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) {
      abort();
      return;
    }
    worker.postMessage({ source, bench });
  });
}
