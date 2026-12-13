import { useState, useMemo } from 'react';
import { RefreshCcw, Lightbulb, BookOpen, ClipboardCheck } from 'lucide-react';
import { Button, Heading, Note, Field, Notice, useLab, pad, go } from '../components/common.jsx';
import { chapters } from '../data/course.mjs';
import { examRecord, makeExam, verifyValue } from '../models/exams.mjs';
function differentSeed(id, old) {
  const text = makeExam(id, old).text;
  let seed = old + 1;
  while (seed < old + 50 && makeExam(id, seed).text === text) seed++;
  return seed;
}
export function Exam({ id }) {
  const { profile: p, put, toast } = useLab();
  const c = chapters[id - 1],
    prev = p.exams[id] || {},
    due = !!prev.next && prev.next <= Date.now() && !prev.retested;
  const [seed, choose] = useState(() => {
    if (prev.seed === undefined) return Math.floor(Math.random() * 900);
    return due || prev.passed ? differentSeed(id, prev.seed) : prev.seed;
  });
  const exam = useMemo(() => makeExam(id, seed), [id, seed]);
  const [values, fill] = useState({}),
    [result, setResult] = useState(null),
    [hint, open] = useState(false),
    [answer, show] = useState(false),
    [used, mark] = useState(false);
  const helped = used || prev.helpSeed === seed;
  const pass = result?.every(Boolean),
    finished = exam.fields.every((_, i) => values[i]?.trim());
  function assisted() {
    mark(true);
    put('exams', id, (o) => ({ ...o, seed, helpSeed: seed }));
  }
  function check(e) {
    e.preventDefault();
    if (!finished) return;
    const checks = exam.fields.map((f, i) => verifyValue(values[i], f.value)),
      ok = checks.every(Boolean);
    setResult(checks);
    put('exams', id, (o) => {
      const rec = examRecord(o || {}, seed, helped, ok, Date.now());
      return { ...rec, last: { helped, checks, values }, helpSeed: !ok ? seed : o?.helpSeed };
    });
    if (!ok) mark(true);
    else toast(helped ? '辅助通过，换组参数可独立再试' : '本次独立通过');
  }
  function another() {
    choose((v) => differentSeed(id, v));
    open(false);
    show(false);
    mark(false);
    setResult(null);
    fill({});
    window.scrollTo(0, 0);
  }
  return (
    <div className="stack-lg">
      <Heading title={exam.title} eyebrow={'第 ' + pad(id) + ' 章 · 独立验收'} desc={c.title}>
        <Button variant="outline" icon={RefreshCcw} onClick={another}>
          换一组参数
        </Button>
      </Heading>
      <div className="split">
        <div className="stack">
          <div className="card stack-lg">
            <div className="between">
              <span className="badge">题组 {seed + 1}</span>
              <small>填入数值，单位已给出。</small>
            </div>
            <p className="pre-lines">{exam.text}</p>
            <form className="stack-lg" onSubmit={check}>
              <div className="grid2">
                {exam.fields.map((field, i) => (
                  <Field
                    key={i}
                    label={i + 1 + '　' + field.label}
                    note={result && !result[i] ? field.err : null}
                  >
                    <div className={'input-group ' + (result ? (result[i] ? 'correct' : 'incorrect') : '')}>
                      <input
                        aria-label={field.label}
                        inputMode="text"
                        value={values[i] ?? ''}
                        onChange={(e) => {
                          fill({ ...values, [i]: e.target.value });
                          setResult(null);
                        }}
                        required
                        maxLength={40}
                        placeholder={typeof field.value === 'string' ? '填写位串' : '填写答案'}
                      />
                      <small>{field.unit}</small>
                      {result && <b className={result[i] ? 'good' : 'bad'}>{result[i] ? '✓' : '×'}</b>}
                    </div>
                  </Field>
                ))}
              </div>
              <div className="between">
                <Button type="submit" icon={ClipboardCheck} disabled={!finished || !!pass}>
                  提交验收
                </Button>
                <div className="row">
                  <Button
                    variant="outline"
                    icon={Lightbulb}
                    onClick={() => {
                      if (!pass) assisted();
                      open(!hint);
                    }}
                  >
                    {hint ? '收起提示' : '查看提示'}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      if (!pass) assisted();
                      show(!answer);
                    }}
                  >
                    {answer ? '收起推导' : '逐步推导'}
                  </Button>
                </div>
              </div>
            </form>
            {hint && <Notice kind="hint">{exam.hint}</Notice>}
            {result && (
              <Notice kind={pass ? 'ok' : 'error'}>
                {pass
                  ? prev.retested
                    ? '隔日复测已通过。'
                    : prev.last?.helped
                      ? '辅助通过。换一组新参数可以检验独立掌握情况。'
                      : '独立通过。24 小时后再换一组参数复测。'
                  : '本轮答对 ' +
                    result.filter(Boolean).length +
                    ' / ' +
                    result.length +
                    ' 项。检查标红的步骤，修正后可以再次提交。'}
              </Notice>
            )}
            {(answer || pass) && (
              <div className="flat stack">
                <h3>分步推导</h3>
                <ol className="steps">
                  {exam.fields.map((f, i) => (
                    <li key={i}>
                      <span className="number">{i + 1}</span>
                      <div className="stack-xs">
                        <b>
                          {f.label}　{f.value} {f.unit}
                        </b>
                        <p>{f.rule}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
          <div className="between">
            <Button variant="outline" to={'learn/' + id} icon={BookOpen}>
              回看本章
            </Button>
            <Note
              id={'exam/' + id}
              title={exam.title}
              summary={
                exam.text + '\n' + exam.fields.map((f, i) => f.label + ' ' + (values[i] || '空')).join('\n')
              }
            />
            {pass && (
              <Button to={id === 10 ? 'project' : 'learn/' + (id + 1)}>
                {id === 10 ? '结课项目' : '下一章'}
              </Button>
            )}
          </div>
        </div>
        <aside className="card stack">
          <h3>验收记录</h3>
          {[
            [prev.passed, '完成验收'],
            [prev.independent, '独立通过'],
            [prev.retested, '隔日复测'],
          ].map(([ok, t]) => (
            <div key={t} className="between">
              {t}
              <span className={'tag ' + (ok ? 'ok' : '')}>{ok ? '已达成' : '待完成'}</span>
            </div>
          ))}
          <hr />
          <p className="sub">
            当前已提交 {prev.attempts || 0}{' '}
            次。查看提示、查看推导或收到错误反馈后，本题组之后的通过会记作辅助完成。
          </p>
          <p className="sub">通过后至少间隔 24 小时，在新题组中独立答对，才算隔日复测通过。</p>
          {due && <Notice kind="hint">本章已到复测时间。先试着独立作答。</Notice>}
          <select aria-label="其他章节验收" value={id} onChange={(e) => go('exam/' + e.target.value)}>
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {pad(ch.id)} {ch.title}
              </option>
            ))}
          </select>
        </aside>
      </div>
    </div>
  );
}
