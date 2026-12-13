import test from 'node:test';
import assert from 'node:assert/strict';
import { chapters, questions, lessons } from '../src/data/course.mjs';
import { labs, edge, labQuestions, front } from '../src/data/labs.mjs';
import { sta, ecoSpace, skewSpace, skewBest, accChoices } from '../src/models/timing.mjs';
import { rtlTasks } from '../src/data/rtl.mjs';
test('complete curriculum and answer options', () => {
  const all = [...questions, ...labQuestions];
  assert.deepEqual([chapters.length, lessons.length, labs.length, all.length], [10, 46, 30, 168]);
  assert.equal(new Set(all.map((q) => q.id)).size, all.length);
  assert.equal(new Set(all.map((q) => q.prompt)).size, all.length);
  for (const q of all) {
    assert.ok(q.reason && q.options.includes(q.correct));
    assert.equal(new Set(q.options).size, 3);
  }
  for (const l of lessons) {
    assert.equal(l.quiz.length, 3);
    assert.ok(labs[l.lab - 1]);
    assert.ok(!l.rtl || rtlTasks[l.rtl - 1]);
  }
  assert.deepEqual(
    chapters.flatMap((c) => c.labs).sort((a, b) => a - b),
    labs.map((l) => l.id),
  );
});
const solves = [
  [
    { a: 1, b: 1 },
    { op: 2, b: 1 },
  ],
  [{ a: 1, b: 1 }, { op: 1 }],
  [{ mask: 85 }, { mask: 240 }],
  [
    { a: 7, b: 1 },
    { a: 15, b: 0, cin: 1 },
  ],
  [
    { a: 7, b: 1 },
    { a: 15, b: 1 },
  ],
  [{ hi: 1 }, { lo: 2, hi: 3, invert: 1 }],
  [[{ d: 1 }], [{ kind: 1, j: 1, k: 1 }, {}]],
  [
    [{}, {}, {}, { en: 0 }],
    [{ mod: 4 }, {}, {}, {}],
  ],
  [[{ d: 1 }, { d: 0 }, { d: 1 }], [1, 0, 1, 0, 1].map((d) => ({ d }))],
  [
    { k: 3, stall: 0 },
    { k: 6, stall: 2 },
  ],
  [{ rs: 3 }, { rs: 3, type: 1 }],
  [{ width: 4 }, { width: 19 }],
  [{ shape: 1 }, { shape: 1, drive: 1 }],
  [
    { slew: 40, cap: 20 },
    { slew: 60, cap: 20 },
  ],
  [{ v: 0.8 }, { idle: 65, gate: 1 }],
  [
    { x: 2, y: 4 },
    { x: 2, y: 4, current: 30, tracks: 3 },
  ],
  [
    { a: 90, b: 90 },
    { a: 85, b: 100, c: 90 },
  ],
  [
    { len: 2, load: 0 },
    { len: 2, load: 0, couple: 2 },
  ],
  [
    { freq: 1000, unc: 50 },
    { freq: 1000, unc: 50, div: 2 },
  ],
  [{ max: 920 }, { t: 900, max: 810, min: 70 }],
  [{ s: 80 }, { s: 130, t: 900 }],
  [
    { cppr: 1, t: 940 },
    { cppr: 1, common: 200 },
  ],
  [{ t: 950 }, { speed: 60, pad: 40 }],
  [{ ...front[1], t: 1000 }, { ...front[1] }],
  [{ on: 7 }, { on: 7, cover: 1 }],
  [
    { used: 6, lag: 2 },
    { used: 6, rd: 10 },
  ],
  [{ req: 120 }, { a: 100, req: 150 }],
  [{ rho: 0 }, { rho: 1 }],
  [
    { b: 45, c: 50 },
    { b: skewBest.b, c: skewBest.c },
  ],
  [front[0], front.at(-1)],
];
for (const l of labs)
  test('LAB ' + l.id + ' ' + l.title + ' has two attainable goals', () => {
    for (const [i, t] of l.tasks.entries()) {
      assert.ok(!t.test(l.initial, l.model(l.initial)));
      const s = solves[l.id - 1][i];
      const p = Array.isArray(s)
        ? s.reduce((p, v) => edge(l.id, { ...p, ...v }), l.initial)
        : { ...l.initial, ...s };
      for (const c of l.controls) {
        const v = p[c.key];
        assert.ok(
          c.items
            ? c.items[v] !== undefined
            : v >= c.min &&
                v <= c.max &&
                Math.abs((v - c.min) / c.step - Math.round((v - c.min) / c.step)) < 1e-6,
          c.label,
        );
      }
      assert.ok(t.test(p, l.model(p)), t.label + JSON.stringify(l.model(p)));
    }
  });
test('all skew and design candidates', () => {
  for (let t = 750; t <= 1300; t += 5)
    for (let s = -150; s <= 200; s += 5) {
      const r = sta({ t, s });
      assert.equal(r.setup + r.hold, t - 900);
      assert.equal(r.margin >= 0, s >= r.low && s <= r.high);
    }
  assert.equal(skewSpace.length, 1681);
  assert.equal(ecoSpace().length, 3120);
  assert.equal(front.length, 3);
  assert.equal(accChoices.length, 48);
  assert.equal(accChoices.filter((q) => q.pass).length, 3);
});
