// Only compile the project's own reference circuits in an isolated scratch directory.
// Learner code is never handed to a native process by the web application.
import { spawnSync } from 'node:child_process';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import { rtlTasks, accControl, acc8 } from '../src/data/rtl.mjs';
import { makeBench, judge } from '../src/models/hdl.mjs';
import { presetCircuits, circuitCode, compute, pulseBench } from '../src/models/circuit.mjs';
const base = resolve(process.env.SILICON_TEST_DIR || 'work/native');
await mkdir(base, { recursive: true });
const cwd = await mkdtemp(join(base, 'crosscheck-'));
const exe = (name, args) => {
  const cmd = process.env.IVERILOG_HOME ? resolve(process.env.IVERILOG_HOME, 'bin', name) : name;
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: 15000 });
  if (r.error || r.status !== 0)
    throw Error(name + ': ' + (r.error?.message || r.stderr || String(r.status)));
  return r.stdout;
};
async function verify(name, design, bench) {
  const d = name + '.sv',
    tb = name + '_tb.sv';
  await writeFile(join(cwd, d), design);
  await writeFile(join(cwd, tb), bench);
  exe('iverilog', ['-g2012', '-s', 'tb', '-o', 'test.vvp', d, tb]);
  const out = exe('vvp', ['test.vvp']);
  return { ok: true, log: out };
}
for (const q of [...rtlTasks, accControl, acc8]) {
  const src = q === acc8 ? accControl.answer + '\n' + q.answer : q.answer;
  const r = judge(q, await verify(q.mod, src, makeBench(q)));
  assert.ok(r.pass, q.mod + ' ' + r.errors);
  console.log(q.mod + ' ' + r.passed + '/' + q.rows.length);
}
for (const [i, c] of presetCircuits.entries()) {
  const { log } = await verify('gate' + i, circuitCode(c, true), pulseBench(c));
  assert.ok(
    log.includes('stable1 ' + compute(c, c.from)[c.out]) &&
      log.includes('stable2 ' + compute(c, c.to)[c.out]),
    c.name,
  );
  console.log(c.name + ' OK');
}
console.log('Native Icarus verification complete.');
