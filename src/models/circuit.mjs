import { logic, gates } from '../data/labs.mjs';
import { range } from './timing.mjs';
import { binary } from './hdl.mjs';
export const kinds = [...gates, 'NOT'];
export const terminal = (i) => (i < 3 ? 'ABC'[i] : 'n' + (i - 2));
export const presetCircuits = [
  {
    name: '静态冒险',
    nodes: [
      [6, 0, 0, 3],
      [0, 0, 1, 1],
      [0, 3, 2, 2],
      [1, 4, 5, 1],
    ],
    out: 6,
    from: 7,
    to: 3,
  },
  {
    name: '共识项消除毛刺',
    nodes: [
      [6, 0, 0, 3],
      [0, 0, 1, 1],
      [0, 3, 2, 2],
      [1, 4, 5, 1],
      [0, 1, 2, 1],
      [1, 6, 7, 1],
    ],
    out: 8,
    from: 7,
    to: 3,
  },
  {
    name: '三输入多数表决',
    nodes: [
      [0, 0, 1, 2],
      [0, 1, 2, 2],
      [0, 0, 2, 2],
      [1, 3, 4, 2],
      [1, 5, 6, 2],
    ],
    out: 7,
    from: 0,
    to: 6,
  },
  {
    name: '全加器的和',
    nodes: [
      [2, 0, 1, 2],
      [2, 3, 2, 2],
    ],
    out: 4,
    from: 2,
    to: 7,
  },
  { name: '空白电路', nodes: [], out: 0, from: 0, to: 7 },
];
export function compute(c, value) {
  const v = [(value >> 2) & 1, (value >> 1) & 1, value & 1];
  for (const [op, a, b] of c.nodes) v.push(logic(op, v[a], v[b]));
  return v;
}
export function truthTable(c) {
  return range(8).map((i) => {
    const v = compute(c, i);
    return [...v, v[c.out]];
  });
}
export function circuitCode(c, timing = false) {
  const rows = c.nodes.map(([op, a, b, d], i) => {
    const l = terminal(a),
      r = terminal(b);
    const expr = [
      l + ' & ' + r,
      l + ' | ' + r,
      l + ' ^ ' + r,
      '~(' + l + ' & ' + r + ')',
      '~(' + l + ' | ' + r + ')',
      '~(' + l + ' ^ ' + r + ')',
      '~' + l,
    ][op];
    return (
      '  wire ' +
      terminal(i + 3) +
      ';\n  assign ' +
      (timing ? '#' + d + ' ' : '') +
      terminal(i + 3) +
      ' = ' +
      expr +
      ';'
    );
  });
  return [
    '\u0060timescale 1ns/1ps',
    'module logic_net(input wire A, B, C, output wire Y);',
    ...rows,
    '  assign Y = ' + terminal(c.out) + ';',
    'endmodule',
    '',
  ].join('\n');
}
export function pulseBench(c) {
  const wait = 5 + c.nodes.reduce((v, n) => v + n[3], 0);
  return [
    '\u0060timescale 1ns/1ps',
    'module tb;',
    '  reg A,B,C; wire Y;',
    '  logic_net dut(.A(A),.B(B),.C(C),.Y(Y));',
    '  initial begin',
    '    $dumpfile("dump.vcd"); $dumpvars(0,tb);',
    "    {A,B,C}=3'b" + binary(c.from, 3) + ';',
    '    #' + wait + ';',
    '    $display("stable1 %b",Y);',
    "    {A,B,C}=3'b" + binary(c.to, 3) + ';',
    '    #' + wait + ';',
    '    $display("stable2 %b",Y);',
    '    $finish;',
    '  end',
    'endmodule',
    '',
  ].join('\n');
}
export function removeNode(c, index) {
  const cut = index + 3,
    swap = (v) => (v === cut ? 0 : v > cut ? v - 1 : v);
  return {
    ...c,
    nodes: c.nodes.filter((_, i) => i !== index).map(([op, a, b, d]) => [op, swap(a), swap(b), d]),
    out: swap(c.out),
  };
}
export function schedule(c) {
  const depths = [0, 0, 0],
    used = { 0: 3 };
  let top = 0;
  c.nodes.forEach(([op, a, b]) => {
    const level = 1 + Math.max(depths[a], op === 6 ? 0 : depths[b]);
    depths.push(level);
    top = Math.max(level, top);
    used[level] = (used[level] || 0) + 1;
  });
  const height = Math.max(300, Math.max(...Object.values(used)) * 98 + 32),
    seen = {};
  const nodes = depths.map((d, i) => {
    const j = seen[d] || 0;
    seen[d] = j + 1;
    return { id: i, x: 53 + d * 151, y: ((height - 24) * (j + 0.5)) / used[d] + 10 };
  });
  return { height: height + 30, width: 106 + (top + 1) * 151, nodes };
}
