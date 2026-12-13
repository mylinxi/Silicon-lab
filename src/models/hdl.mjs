export const binary = (n, width = 1) => (Number(n) >>> 0).toString(2).padStart(width, '0').slice(-width);
export const unpack = (s) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => {
      let [name, w] = t.split(':');
      return { name, width: Number(w) || 1 };
    });
const decl = ({ name, width }) => (width > 1 ? '[' + (width - 1) + ':0] ' : '') + name;
const ports = (type, signals) => signals.map((sig) => type + ' ' + decl(sig));
export function formatModule(q, body) {
  const params = [
    ...(q.clock ? ['input wire clk'] : []),
    ...ports('input wire', q.inputs),
    ...ports('output ' + (q.outType || (q.clock ? 'reg' : 'wire')), q.outputs),
  ];
  return (
    'module ' +
    q.mod +
    '(\n  ' +
    params.join(',\n  ') +
    '\n);\n\n' +
    body
      .split('\n')
      .map((line) => (line ? '  ' + line : ''))
      .join('\n') +
    '\nendmodule\n'
  );
}
export function makeTask(
  id,
  unit,
  level,
  title,
  mod,
  inputs,
  outputs,
  desc,
  hint,
  explain,
  starter,
  answer,
  ref,
  options = {},
) {
  const q = {
    id,
    unit,
    level,
    title,
    mod,
    inputs: unpack(inputs),
    outputs: unpack(outputs),
    desc,
    hint,
    explain,
    ...options,
  };
  q.starter = formatModule(q, starter);
  q.answer = formatModule(q, answer);
  const nbits = q.inputs.reduce((n, s) => n + s.width, 0);
  const vs =
    options.vectors ||
    Array.from({ length: 2 ** nbits }, (_, n) => {
      let offset = nbits;
      return q.inputs.map((s) => (n >> (offset -= s.width)) & (2 ** s.width - 1));
    });
  let prev = options.initial ?? 0;
  q.rows = vs.map((vs, i) => {
    const result = ref(...vs, prev, i);
    prev = result;
    const exp = Array.isArray(result) ? result : [result];
    if (exp.length !== q.outputs.length || exp.some((n) => !Number.isInteger(+n)))
      throw Error(q.title + ' 参考向量错误');
    return {
      input: vs.map((v, j) => binary(v, q.inputs[j].width)),
      expected: exp.map((v, j) => binary(v, q.outputs[j].width)),
    };
  });
  return q;
}
// The testbench is ordinary, downloadable HDL. Compare again in JS so that
// partial runs, X or Z on any output, and missing samples never count as passes.
export function makeBench(q, rows = q.rows) {
  const names = (signals) => signals.map((s) => s.name).join(', ');
  const ins = names(q.inputs),
    outs = names(q.outputs);
  const nw = q.outputs.reduce((n, s) => n + s.width, 0);
  const ni = q.inputs.reduce((n, s) => n + s.width, 0);
  const start = [
    '\u0060timescale 1ns/1ps',
    'module tb;',
    ...(q.clock ? ['  reg clk;'] : []),
    ...ports('reg', q.inputs).map((d) => '  ' + d + ';'),
    ...ports('wire', q.outputs).map((d) => '  ' + d + ';'),
    '  integer errors;',
    '  ' +
      q.mod +
      ' dut (' +
      [...(q.clock ? ['clk'] : []), ...q.inputs.concat(q.outputs).map((s) => s.name)]
        .map((n) => '.' + n + '(' + n + ')')
        .join(', ') +
      ');',
    '  task check;',
    '    input [' + (ni - 1) + ':0] stimulus;',
    '    input [' + (nw - 1) + ':0] expected;',
    '    input integer idx;',
    '    begin',
    '      {' + ins + '} = stimulus;',
    q.clock ? '      #4 clk = 1; #1;' : '      #5;',
    '      $display("SL_SAMPLE %0d %b %b", idx, {' + ins + '}, {' + outs + '});',
    '      if ({' + outs + '} !== expected) begin',
    '        $display("Mismatch #%0d: expected %b, got %b", idx, expected, {' + outs + '});',
    '        errors = errors + 1;',
    '      end',
    q.clock ? '      #4 clk = 0; #1;' : '      #5;',
    '    end',
    '  endtask',
    '  initial begin',
    '    $dumpfile("dump.vcd");',
    '    $dumpvars(0, tb);',
    '    errors = 0;',
    ...(q.clock ? ['    clk = 0;'] : []),
  ];
  const tests = rows.map(
    ({ input, expected }, i) =>
      '    check(' +
      ni +
      "'b" +
      input.join('') +
      ', ' +
      nw +
      "'b" +
      expected.join('') +
      ', ' +
      (i + 1) +
      ');',
  );
  return [
    ...start,
    ...tests,
    '    $display("SL_DONE %0d", errors);',
    '    $finish;',
    '  end',
    'endmodule',
    '',
  ].join('\n');
}
export function judge(q, result, rows = q.rows) {
  if (!result.ok) return result;
  const samples = Array.from(result.log.matchAll(/^SL_SAMPLE\s+(\d+)\s+([01xz]+)\s+([01xz]+)$/gim));
  if (
    samples.length !== rows.length ||
    !/^SL_DONE\s+\d+$/m.test(result.log) ||
    samples.some((s, i) => +s[1] !== i + 1 || s[2] !== rows[i].input.join(''))
  ) {
    return {
      ...result,
      ok: false,
      stage: '采样',
      errors:
        '测试台未完整运行。请保留模块名与端口定义，不要在设计里调用 $finish。已收到 ' +
        samples.length +
        ' / ' +
        rows.length +
        ' 组采样。',
    };
  }
  const checks = rows.map(({ input, expected }, i) => {
    const actual = samples[i][3].toLowerCase();
    let offset = 0;
    const got = q.outputs.map((s) => actual.slice(offset, (offset += s.width)));
    return { input, expected, got, pass: expected.join('') === actual };
  });
  const passed = checks.filter((c) => c.pass).length;
  return {
    ...result,
    checks,
    passed,
    pass: passed === rows.length && /^SL_DONE\s+0$/m.test(result.log),
    first: checks.findIndex((c) => !c.pass),
  };
}
