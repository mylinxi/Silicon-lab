import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { initialState } from '../src/models/vault.mjs';
import {
  allQ,
  examDue,
  recommend,
  searchIndex,
  findTitle,
  unitSummary,
  tracks,
} from '../src/models/progress.mjs';
import { lessons, chapters } from '../src/data/course.mjs';
import { rtlTasks } from '../src/data/rtl.mjs';
import { cases } from '../src/data/cases.mjs';
import { labs } from '../src/data/labs.mjs';
test('learning routes start with distinct activities and stay traversable', () => {
  for (const [path, _, desc, seq] of tracks) {
    const p = initialState();
    p.path = path;
    assert.equal(new Set(seq).size, 10);
    assert.equal(recommend(p).link, { all: 'lesson/1', rtl: 'rtl/5', sta: 'lab/21' }[path]);
    for (let i = 0; i < 200; i++) {
      const rec = recommend(p);
      const [key, n] = rec.link.split('/');
      if (key === 'project') break;
      if (key === 'lesson') p.read[n] = true;
      else if (key === 'lab') p.labs[n] = { done: { 0: true, 1: true } };
      else if (key === 'exam') p.exams[n] = { passed: true };
      else if (key === 'case') p.cases[n] = { passed: true };
      else if (key === 'rtl') p.passed[n] = { independent: true };
      else if (key === 'quiz')
        allQ.filter((q) => q.unit === Number(n)).forEach((q) => (p.answers[q.id] = { correct: true }));
      else assert.fail(rec.link);
    }
    assert.equal(recommend(p).link, 'project');
    assert.ok(chapters.every((c) => unitSummary(p, c).progress === 100));
    assert.equal(Object.keys(p.passed).length, 24);
  }
});
test('search includes every named learning destination', () => {
  for (const [items, key] of [
    [lessons, 'lesson'],
    [labs, 'lab'],
    [chapters, 'learn'],
    [cases, 'case'],
    [rtlTasks, 'rtl'],
  ]) {
    for (const i of items) assert.equal(findTitle(key + '/' + i.id), i.title);
  }
  assert.equal(searchIndex.length, new Set(searchIndex.map((i) => i.link)).size);
});
test('standalone release includes all fonts and worker code, without remote resource imports', async () => {
  const s = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(s.includes('id="engine"') && s.includes('id="licenses"') && s.includes("connect-src 'none'"));
  assert.ok(s.length > 3600000);
  assert.equal((s.match(/<\/script>/g) || []).length, 3);
  assert.doesNotMatch(s, /<(?:script|img|link|iframe)[^>]+(?:href|src)="https?:/i);
  assert.doesNotMatch(s, /\.chatgpt\.site|signout-with-chatgpt|\/Users\/[^/]+\/Documents|临时QA/i);
});
test('the third-party simulation assets match the pinned vendor files', async () => {
  const base = new URL('../vendor/icarus/', import.meta.url);
  const sums = (await readFile(new URL('SHA256SUMS', base), 'utf8')).trim().split('\n');
  for (const line of sums) {
    const [sha, file] = line.split(/\s+/);
    assert.equal(
      createHash('sha256')
        .update(await readFile(new URL(file, base)))
        .digest('hex'),
      sha,
    );
  }
});
