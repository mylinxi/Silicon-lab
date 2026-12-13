import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cases, caseOptions, evaluateCase, sampleReport } from '../src/data/cases.mjs';
import { parseReport, pathDiff, stats, groupPaths, csv } from '../src/models/timing.mjs';
import {
  nextQuestionState,
  reviewList,
  wrongList,
  allQ,
  examDue,
  unitSummary,
  recommend,
} from '../src/models/progress.mjs';
import { initialState } from '../src/models/vault.mjs';
import { makeExam, verifyValue, examRecord } from '../src/models/exams.mjs';
import { chapters } from '../src/data/course.mjs';
for (const c of cases)
  test('engineering closure, case ' + c.id, () => {
    const v = evaluateCase(c, {});
    assert.ok(!v.pass);
    const items = caseOptions(c);
    assert.ok(items.length > 0);
    for (const item of items) {
      const r = evaluateCase(c, item);
      assert.ok(r.pass && r.worst >= 0 && r.area <= c.budget);
      for (const path of r.rows)
        assert.equal(
          path.slack,
          path.type === 'Setup' ? path.required - path.arrival : path.arrival - path.required,
        );
      if (c.limit) assert.ok(!evaluateCase(c, { ...item, t: item.t - 1 }).pass);
    }
    if (c.id === 6) assert.equal(items[0].t, 883);
  });
test('full report parsing, comparison and endpoint deduplication', () => {
  const a = parseReport(sampleReport()),
    b = parseReport(sampleReport(true));
  assert.equal(a.rows.length, 5);
  assert.deepEqual(a.skipped, []);
  assert.deepEqual(
    pathDiff(a.rows, b.rows).map((d) => d.state),
    ['已修复', '新增违例', '已修复', '退化'],
  );
  assert.equal(pathDiff(a.rows, [])[0].state, '仅修改前列出');
  assert.equal(groupPaths(a.rows)[0].slack, -37);
  for (const r of a.rows.concat(b.rows)) assert.equal(r.slack, r.calc);
  const p = parseReport(
    'Endpoint: out\nPath Type: min\n-0.12 data required time\n2.3e-1 data arrival time\nslack (MET) 0.35\nEndpoint: a\nslack -5\n',
  );
  assert.equal(p.rows[0].calc, 350);
  assert.equal(p.rows[0].slack, 350);
  assert.equal(p.skipped.length, 1);
  assert.deepEqual(stats([-10, -3, 10]), { worst: -10, tns: -13, wns: -10, count: 2 });
  assert.ok(csv([['a"b', '+name', -4]]).includes('"a""b","\'+name","-4"'));
});
test('exam format and correct answers for 10,000 generated problem sets', () => {
  for (let id = 1; id <= 10; id++) {
    const unique = new Set();
    for (let seed = 0; seed < 1000; seed++) {
      const q = makeExam(id, seed);
      unique.add(q.text);
      for (const f of q.fields) {
        assert.ok(verifyValue(String(f.value), f.value));
        assert.ok(!verifyValue('', f.value) && !verifyValue('NaN', f.value) && !verifyValue('?', f.value));
      }
    }
    assert.ok(unique.size >= 8);
  }
  assert.ok(!verifyValue('01', '0001'));
  assert.ok(verifyValue('−20', -20));
});
test('chapter evidence distinguishes a next-day test and assisted completion', () => {
  const t = 1e9,
    day = 86400000;
  const first = examRecord({}, 0, true, true, t);
  assert.ok(first.passed && !first.independent);
  assert.ok(!examRecord(first, 1, false, true, t + 500).retested);
  assert.ok(!examRecord(first, 0, false, true, t + day).retested);
  const second = examRecord(first, 1, false, true, t + day);
  assert.ok(second.independent && second.retested);
  assert.equal(examDue({ exams: { 1: second } }, t + day * 2).length, 0);
});
test('review schedule, lapse, relearning and route', () => {
  const p = initialState();
  assert.equal(recommend(p).unit, 1);
  p.path = 'sta';
  assert.equal(recommend(p).unit, 8);
  const q = allQ[0],
    k = q.id,
    t = 1e9;
  p.answers[k] = nextQuestionState(null, q.options[1], q, t);
  assert.equal(reviewList(p, t + 590000).length, 0);
  assert.equal(reviewList(p, t + 600000).length, 1);
  p.answers[k] = nextQuestionState(p.answers[k], q.correct, q, t + 600000);
  assert.equal(wrongList(p).length, 1);
  assert.equal(unitSummary(p, chapters[0]).hits, 1);
  p.answers[k] = nextQuestionState(p.answers[k], q.correct, q, t + 600000 + 86400000);
  assert.equal(wrongList(p).length, 0);
});
