import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { samples } from '../tools/first-samples.mjs';
import { counterexample, retryQueue } from '../src/models/tutor.mjs';
import { intros, publicLink, canLink, skewHint } from '../src/models/introductions.mjs';
import { rtlTasks, acc8, accControl } from '../src/data/rtl.mjs';
import { makeBench, judge } from '../src/models/hdl.mjs';
import { simulate } from '../src/models/engine.mjs';
import { sta } from '../src/models/timing.mjs';
import { lessons } from '../src/data/course.mjs';
import { labs } from '../src/data/labs.mjs';

test('first screen is reproduced by actual Icarus gate and pulse simulations', async () => {
  const expected = JSON.parse(
    await readFile(new URL('../src/data/first-samples.json', import.meta.url), 'utf8'),
  );
  assert.deepEqual(await samples(), expected);
  assert.deepEqual(expected.gates['^'], [0, 1, 1, 0]);
  assert.deepEqual(expected.gates['|'], [0, 1, 1, 1]);
  assert.deepEqual(expected.gates['&'], [0, 0, 0, 1]);
  const [base, fixed] = expected.pulse;
  assert.equal(base.A.at(-1)[0], 12);
  assert.deepEqual(base.Y.slice(-2), [
    [14, '0'],
    [18, '1'],
  ]);
  assert.equal(fixed.Y.at(-1)[1], '1');
  assert.ok(!fixed.Y.some(([, v]) => v === '0'));
});
test('two skew levels each have a unique reachable optimum and monotone feedback', () => {
  for (const [t, best, wanted] of [
    [1000, 50, 80],
    [900, 0, 130],
  ]) {
    const all = Array.from({ length: 17 }, (_, i) => i * 10);
    assert.deepEqual(
      all.filter((s) => sta({ t, s }).margin === best),
      [wanted],
    );
    assert.match(skewHint(t, wanted), t === 900 ? /极限/ : /50/);
    for (const s of all) {
      const r = sta({ s, t });
      if (r.setup < 0) assert.match(skewHint(t, s), /建立余量还差/);
      else if (r.hold < 0) assert.match(skewHint(t, s), /保持余量还差/);
    }
  }
});
test('sharing is limited to named locations, never learner data or a server address', () => {
  for (const item of intros)
    for (const route of ['try/' + item.id, item.practice, item.read]) {
      assert.ok(canLink(route));
      const url = new URL(publicLink(route));
      assert.equal(url.origin, 'https://mylinxi.github.io');
      assert.equal(url.search, '');
      assert.equal(url.hash, '#' + route);
    }
  for (const link of [
    'records',
    'review',
    'try/not-found',
    'rtl/100',
    'rtl/01?code=1',
    'lab/1#profile',
    'file:',
    'https://example.org/',
    '../',
    '__proto__',
  ])
    assert.equal(publicLink(link), '');
});
for (const q of [...rtlTasks, accControl])
  test('guided diagnosis matches actual samples · ' + q.title, async () => {
    const result = judge(q, await simulate(q.starter, makeBench(q)));
    const info = counterexample(q, result),
      row = result.checks[result.first];
    assert.ok(info);
    assert.equal(info.index, result.first + 1);
    assert.ok(lessons[info.lesson - 1]?.title && labs[info.lab - 1]?.title);
    q.inputs.forEach(({ name }, i) => assert.ok(info.inputs.includes(name + '=' + row.input[i])));
    if (q.clock && result.first > 0)
      assert.ok(info.previous.includes(result.checks[result.first - 1].got[0]));
    for (const { name, width, expected, actual, bits } of info.outputs) {
      assert.ok(q.outputs.find((o) => o.name === name));
      assert.notEqual(actual, expected);
      assert.ok(bits.length > 0);
      assert.ok(
        bits.every((k) => k >= 0 && k < width && expected[width - 1 - k] !== actual[width - 1 - k]),
      );
    }
    assert.equal(counterexample(q, { first: -1 }), null);
  });
test('mismatching and unknown samples show honest guidance, including integrated ACC8', () => {
  const q = acc8;
  const checks = q.rows.slice(0, 4).map((r) => ({ ...r, got: r.expected, pass: true }));
  checks[3] = { ...checks[3], pass: false, got: ['xxxxxxxz'] };
  const d = counterexample(q, { checks, first: 3 });
  assert.equal(d.previous, 'q=11111111');
  assert.equal(d.unknown, true);
  assert.match(d.question, /X 或 Z/);
  assert.equal(d.outputs[0].bits.length, 8);
});
test('retry queue only displays past failures, newest first', () => {
  assert.deepEqual(retryQueue({ drafts: {} }), []);
  assert.deepEqual(
    retryQueue({
      drafts: {
        1: { at: 1, recheck: { index: 4 } },
        2: { at: 3, recheck: { stage: '编译' } },
        3: { at: 5 },
        25: { at: 6, recheck: {} },
      },
    }),
    [
      { id: 2, stage: '编译' },
      { id: 1, index: 4 },
    ],
  );
});
