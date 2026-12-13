import test from 'node:test';
import assert from 'node:assert/strict';
import { rtlTasks, acc8, accControl } from '../src/data/rtl.mjs';
import { simulate, readVCD } from '../src/models/engine.mjs';
import { judge, makeBench } from '../src/models/hdl.mjs';
const cases = [...rtlTasks, accControl];
for (const q of cases)
  test(q.mod + ' · ' + q.rows.length + ' samples', async () => {
    const tb = makeBench(q);
    const sim = await simulate(q.answer, tb);
    const answer = judge(q, sim);
    assert.ok(answer.ok, answer.errors);
    assert.ok(answer.pass, 'failure ' + JSON.stringify(answer.checks[answer.first]));
    assert.ok(readVCD(answer.vcd).signals.length);
    const wrong = judge(q, await simulate(q.starter, tb));
    assert.ok(wrong.ok, wrong.errors);
    assert.equal(wrong.pass, false);
    assert.ok(wrong.first >= 0);
  });
test('ACC8 integration', async () => {
  let r = judge(acc8, await simulate(accControl.answer + '\n' + acc8.answer, makeBench(acc8)));
  assert.ok(r.pass, r.errors || JSON.stringify(r.checks?.[r.first]));
  r = judge(acc8, await simulate(accControl.starter + '\n' + acc8.answer, makeBench(acc8)));
  assert.equal(r.pass, false);
});
test('compiler error location and partial logs', async () => {
  const q = cases[0],
    bad = await simulate('module bad(input a);\nassign a = ;\nendmodule', makeBench(q));
  assert.equal(bad.ok, false);
  assert.match(bad.errors, /design\.sv:2/);
  assert.equal(judge(q, { ok: true, log: 'SL_DONE 0\n' }).ok, false);
});
test('track unknown outputs without accepting them', async () => {
  const q = cases[0],
    r = judge(q, await simulate(q.starter.replace('a | b', "1'bx"), makeBench(q)));
  assert.equal(r.pass, false);
  assert.equal(r.checks[0].got[0], 'x');
});
console.log(
  'RTL vectors',
  rtlTasks.reduce((n, q) => n + q.rows.length, 0),
);
