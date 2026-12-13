import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  truthTable,
  circuitCode,
  compute,
  pulseBench,
  presetCircuits,
  removeNode,
  schedule,
} from '../src/models/circuit.mjs';
import { simulate, readVCD } from '../src/models/engine.mjs';
import { binary } from '../src/models/hdl.mjs';
for (const [k, c] of presetCircuits.entries()) {
  test('circuit, VCD and Verilog: ' + c.name, async () => {
    const stable = await simulate(
      circuitCode(c),
      [
        'module tb; reg A,B,C; wire Y; logic_net net(A,B,C,Y); initial begin',
        ...truthTable(c).map((_, i) => "{A,B,C}=3'b" + binary(i, 3) + '; #1; $display("Stable %b",Y);'),
        '$finish;end endmodule',
      ].join('\n'),
    );
    assert.ok(stable.ok, stable.errors);
    assert.deepEqual(
      [...stable.log.matchAll(/Stable (\d)/g)].map((m) => +m[1]),
      truthTable(c).map((r) => r.at(-1)),
    );
    const a = await simulate(circuitCode(c, true), pulseBench(c));
    assert.ok(a.ok, a.errors);
    const parsed = readVCD(a.vcd);
    assert.equal(parsed.unit, '1ps');
    const tr = parsed.signals.find((s) => s.name === 'Y').values;
    if (k === 0)
      assert.deepEqual(tr.slice(-2), [
        [14000, '0'],
        [18000, '1'],
      ]);
    if (k === 1) assert.ok(tr.every(([t, v]) => v !== '0'));
    assert.equal(+tr.at(-1)[1], compute(c, c.to)[c.out]);
    for (let i = 0; i < c.nodes.length; i++) {
      const alt = removeNode(c, i);
      assert.ok(alt.out < alt.nodes.length + 3);
      assert.ok(alt.nodes.every(([, a, b], j) => a < j + 3 && b < j + 3));
      assert.ok(schedule(alt).nodes.every((n) => Number.isFinite(n.x + n.y)));
    }
  });
}
test('hazard circuit and consensus circuit are logically equivalent', () => {
  const ys = (c) => truthTable(c).map((r) => r.at(-1));
  assert.deepEqual(ys(presetCircuits[0]), ys(presetCircuits[1]));
});
test('gate presets calculate the independent reference', () => {
  for (let i = 0; i < 8; i++) {
    const n = (i >> 2) + ((i >> 1) & 1) + (i & 1);
    assert.equal(truthTable(presetCircuits[2])[i].at(-1), +(n > 1));
    assert.equal(truthTable(presetCircuits[3])[i].at(-1), n % 2);
  }
});
