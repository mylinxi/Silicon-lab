import initPreprocess from '../../vendor/icarus/ivlpp.js';
import initCompiler from '../../vendor/icarus/ivl.js';
import initRuntime from '../../vendor/icarus/vvp.js';

// Each run gets a new in-memory filesystem. No file from the host is mounted.
export async function simulate(design, testbench, wasm = {}) {
  const source = [],
    diagnostics = [],
    log = [];
  let stage = '预处理',
    total = 0;
  const record = (dest) => (value) => {
    total += String(value).length;
    if (total > 1800000) throw new Error('仿真输出过长，请减少打印次数。');
    dest.push(String(value));
  };
  const config = (id, out) => ({
    ...(wasm[id] ? { wasmBinary: wasm[id], locateFile: (name) => name } : {}),
    print: record(out),
    printErr: record(diagnostics),
  });
  // The wasm VVP port registers system.vpi statically. The compiler's optional
  // dlopen probe always reports this pair even when every system task is available.
  const messages = () =>
    diagnostics
      .join('\n')
      .replace(/error: Failed to open 'system\.vpi' because:\s*: dynamic linking not enabled\n?/g, '')
      .trim();
  const failure = (msg) => ({
    ok: false,
    stage,
    log: log.join('\n'),
    errors: [messages(), msg].filter(Boolean).join('\n').slice(0, 18000),
  });
  try {
    if (!design.trim() || !testbench.trim()) return failure('请填写设计和测试台。');
    if (design.length + testbench.length > 350000) return failure('源码过长，请缩减到 35 万字符以内。');
    const pp = await initPreprocess(config('ivlpp', source));
    pp.FS.writeFile('/design.sv', design + '\n');
    pp.FS.writeFile('/tb.sv', testbench + '\n');
    if (pp.callMain(['-L', '/design.sv', '/tb.sv'])) return failure('预处理未通过。');
    stage = '编译';
    const ivl = await initCompiler(config('ivl', diagnostics));
    ivl.FS.writeFile(
      '/conf',
      [
        'basedir:/',
        'module:system.vpi',
        'generation:2012',
        'generation:no-specify',
        'out:/result.vvp',
        'iwidth:32',
        'widthcap:65536',
        'functor:cprop',
        'functor:nodangle',
        'flag:DLL=vvp.tgt',
        '',
      ].join('\n'),
    );
    ivl.FS.writeFile('/combined.sv', source.join('\n') + '\n');
    const rc = ivl.callMain(['-C/conf', '--', '/combined.sv']);
    if (rc || !ivl.FS.analyzePath('/result.vvp').exists)
      return failure(rc ? '编译退出码 ' + rc : '请检查模块名和端口。');
    stage = '运行';
    const vvp = await initRuntime(config('vvp', log));
    vvp.FS.writeFile('/run.vvp', ivl.FS.readFile('/result.vvp'));
    const rv = vvp.callMain(['/run.vvp']);
    if (rv) return failure('仿真退出码 ' + rv);
    let vcd = '';
    if (vvp.FS.analyzePath('/dump.vcd').exists) {
      if (vvp.FS.stat('/dump.vcd').size <= 3000000)
        vcd = vvp.FS.readFile('/dump.vcd', { encoding: 'utf8' });
      else diagnostics.push('波形文件超过 3 MB，请降低时钟次数或缩小记录范围。');
    }
    return { ok: true, stage, log: log.join('\n'), vcd, errors: messages().slice(0, 18000) };
  } catch (err) {
    return failure(err?.message || '无法执行该设计，请检查电路是否有组合环或无限循环。');
  }
}

export { readVCD } from './vcd.mjs';
