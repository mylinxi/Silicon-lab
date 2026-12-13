import { useState, useMemo } from 'react';
import { RotateCcw, Check, X, Trophy, ClipboardCheck } from 'lucide-react';
import { Button, Notice, Meter, useLab, pad, Empty, Heading } from './common.jsx';
import { allQ, nextQuestionState, dictionary, wrongList, reviewList } from '../models/progress.mjs';
import { chapters } from '../data/course.mjs';
function shuffle(arr, seed) {
  const a = arr.slice();
  let h = 2166136261;
  for (const c of seed) {
    h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  }
  for (let i = a.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function Quiz({
  qs,
  title = '随堂检验',
  endLink,
  endText,
  diagnostic = false,
  onDone,
  standalone = false,
}) {
  const { profile, update } = useLab();
  const [i, at] = useState(0),
    [choices, set] = useState({}),
    [seed, refresh] = useState(0);
  const q = qs[i],
    answer = choices[i],
    done = i >= qs.length,
    score = qs.filter((q, j) => choices[j] === q.correct).length;
  const options = useMemo(() => (q ? shuffle(q.options, q.id + '-' + seed) : []), [q, seed]);
  function pick(option) {
    if (answer) return;
    set((o) => ({ ...o, [i]: option }));
    update((p) => {
      const v = nextQuestionState(p.answers[q.id], option, q);
      return {
        ...p,
        answers: { ...p.answers, [q.id]: v },
        attempts: [{ id: q.id, choice: option, ok: v.correct, at: v.at }, ...p.attempts].slice(0, 600),
      };
    });
  }
  function next() {
    at(i + 1);
    if (i === qs.length - 1) onDone?.(choices);
  }
  const results = qs.filter((q, j) => choices[j] !== q.correct);
  const reset = () => {
    set({});
    at(0);
    refresh((s) => s + 1);
  };
  if (!qs.length) return <Empty>这个列表里还没有题目。先从一节课开始。</Empty>;
  return (
    <section className={'card quiz-card stack ' + (standalone ? 'standalone' : '')}>
      <div className="between">
        <h3 className="row">
          <ClipboardCheck size={19} className="accent" />
          {title}
        </h3>
        <span className="mono muted small">
          {Math.min(i + 1, qs.length)} / {qs.length}
        </span>
      </div>
      {qs.length > 1 && <Meter v={i + Number(!!answer)} max={qs.length} />}
      {done ? (
        <>
          <div className="result-title">
            <Trophy size={35} />
            <h2>
              本轮答对 {score} / {qs.length} 题
            </h2>
            <p>
              {results.length
                ? '答错的题已加入复习列表。先回到对应内容，弄清原因再重做。'
                : '本轮全部正确。隔日再做一次，检查是否真正记住了。'}
            </p>
          </div>
          {diagnostic && (
            <Notice kind="ok">
              推荐路线为{score >= 8 ? '「时序进阶」' : score >= 5 ? '「RTL 设计」' : '「完整路线」'}。
              {results.length
                ? '建议优先补习第 ' + results.map((q) => pad(q.unit)).join('、') + ' 章。'
                : '可直接挑战项目或进阶案例。'}
            </Notice>
          )}
          {results.map((q) => (
            <a href={'#' + q.link} key={q.id} className="flat stack-xs">
              <b>
                {pad(q.unit)} · {q.prompt}
              </b>
              <span className="small">{q.reason}</span>
              <span className="link">回到对应内容</span>
            </a>
          ))}
          <div className="row">
            <Button icon={RotateCcw} variant="outline" onClick={reset}>
              再做一遍
            </Button>
            {endLink && <Button to={endLink}>{endText || '继续学习'}</Button>}
          </div>
        </>
      ) : (
        <>
          <div className="stack-tight">
            <small>
              {diagnostic
                ? '第 ' + pad(q.unit) + ' 章 · ' + chapters[q.unit - 1].title
                : profile.answers[q.id]?.times > 1
                  ? '累计作答 ' + profile.answers[q.id].times + ' 次'
                  : null}
            </small>
            <h3>{q.prompt}</h3>
          </div>
          <div className="stack-tight">
            {options.map((v, j) => {
              const state = answer ? (v === q.correct ? 'right' : v === answer ? 'incorrect' : '') : '';
              return (
                <button
                  className={'option ' + state}
                  key={j}
                  aria-pressed={answer === v}
                  aria-disabled={!!answer}
                  onClick={() => pick(v)}
                >
                  <span className="choice-letter">{'ABCD'[j]}</span>
                  <span className="grow">{v}</span>
                  {state === 'right' ? <Check size={19} /> : state ? <X size={19} /> : null}
                </button>
              );
            })}
          </div>
          {answer && (
            <>
              <Notice kind={answer === q.correct ? 'ok' : 'error'}>
                <strong>{answer === q.correct ? '回答正确。' : '再想一想。'}</strong>
                {q.reason}
              </Notice>
              <div className="between">
                {standalone ? (
                  <a className="link" href={'#' + q.link}>
                    回看知识点
                  </a>
                ) : (
                  <small>已记入本轮作答</small>
                )}
                <Button onClick={next}>{i === qs.length - 1 ? '查看本轮结果' : '下一题'}</Button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
export function Practice({ id, check = false }) {
  const { profile, update } = useLab();
  const [qs] = useState(() =>
    check
      ? ['q1-1', 'q6-0', 'q10-0', 'q14-2', 'q21-2', 'q23-0', 'q28-0', 'q35-0', 'q42-1', 'q44-1'].map(
          (id) => dictionary[id],
        )
      : id === 'wrong'
        ? shuffle(wrongList(profile), String(Date.now()))
        : id === 'due'
          ? reviewList(profile)
          : id === 'mix'
            ? shuffle(allQ, String(Date.now())).slice(0, 10)
            : allQ
                .filter((q) => q.unit === Number(id))
                .sort(
                  (a, b) =>
                    Number(!!profile.answers[a.id]?.correct) - Number(!!profile.answers[b.id]?.correct),
                ),
  );
  const c = chapters[Number(id) - 1];
  const title = check
    ? '10 题能力定位'
    : c
      ? c.title + ' · 章节练习'
      : id === 'wrong'
        ? '错题重练'
        : id === 'due'
          ? '到期复测'
          : '随机练习';
  return (
    <div className="stack-lg narrow">
      <Heading
        title={title}
        desc={
          check
            ? '每章一题。完成后会根据答题情况推荐路线，随时可以切换。'
            : '先独立作答，再看解析。答错的内容会留在复习列表中。'
        }
      />
      <Quiz
        qs={qs}
        title={check ? '能力定位' : '练习'}
        diagnostic={check}
        standalone
        endLink={check ? 'home' : c ? 'exam/' + c.id : 'review'}
        endText={check ? '查看推荐路线' : c ? '独立验收' : '查看复习列表'}
        onDone={(answers) => {
          if (!check) return;
          const score = qs.filter((q, i) => answers[i] === q.correct).length;
          update((p) => ({
            ...p,
            path: score >= 8 ? 'sta' : score >= 5 ? 'rtl' : 'all',
            diagnostic: {
              score,
              at: Date.now(),
              gaps: qs.filter((q, i) => answers[i] !== q.correct).map((q) => q.unit),
            },
          }));
        }}
      />
    </div>
  );
}
