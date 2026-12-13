// Reproduce the small examples without requiring a WebAssembly download on the first screen.
import { writeFile } from 'node:fs/promises';
import { simulate, readVCD } from '../src/models/engine.mjs';
import { makeBench, judge } from '../src/models/hdl.mjs';
import { rtlTasks } from '../src/data/rtl.mjs';
import { presetCircuits, circuitCode, pulseBench } from '../src/models/circuit.mjs';
export async function samples() {
  const q = rtlTasks[0];
  const gates = {};
  for (const [op, code] of [
    ['|', q.starter],
    ['&', q.starter.replace('a | b', 'a & b')],
    ['^', q.answer],
  ]) {
    const result = judge(q, await simulate(code, makeBench(q)));
    if (!result.ok) throw Error(result.errors);
    gates[op] = result.checks.map((s) => Number(s.got[0]));
  }
  const pulse = [];
  for (const c of presetCircuits.slice(0, 2)) {
    const result = await simulate(circuitCode(c, true), pulseBench(c));
    if (!result.ok) throw Error(result.errors);
    const parsed = readVCD(result.vcd);
    if (parsed.unit !== '1ps') throw Error('Unexpected time unit');
    const rows = {};
    for (const s of parsed.signals.filter((s) => ['A', 'Y', 'dut.n2', 'dut.n3'].includes(s.name)))
      rows[s.name] = s.values.map(([t, v]) => [t / 1000, v]);
    pulse.push(rows);
  }
  return { gates, pulse };
}
if (process.argv.includes('--write'))
  await writeFile(
    new URL('../src/data/first-samples.json', import.meta.url),
    JSON.stringify(await samples()) + '\n',
  );
