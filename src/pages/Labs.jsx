import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  RotateCcw,
  BookOpen,
  Lightbulb,
  Undo2,
  Redo2,
  ChevronRight,
  Download,
  CodeXml,
  ClipboardCheck,
  CircuitBoard,
  Compass,
} from 'lucide-react';
import {
  Heading,
  Button,
  Filter,
  SearchBox,
  Empty,
  pad,
  IB,
  Note,
  Notice,
  download,
  useLab,
} from '../components/common.jsx';
import { Controls, Metrics, Diagram } from '../components/Diagrams.jsx';
import { Quiz } from '../components/Quiz.jsx';
import { labs, edge } from '../data/labs.mjs';
import { lessons, chapters } from '../data/course.mjs';
import { labCount, totalTasks } from '../models/progress.mjs';
import { chapterIcons } from './Study.jsx';
export function Catalog() {
  const { profile } = useLab();
  const [phase, filter] = useState(0),
    [status, choose] = useState('all'),
    [text, search] = useState('');
  const groups = ['全部实验', '组合逻辑与 RTL', '时序与架构', '综合与实现', '时序分析', '进阶工程'];
  const list = labs.filter(
    (l) =>
      (!phase || Math.ceil(l.id / 6) === phase) &&
      (status === 'all' ||
        (status === 'todo' ? labCount(profile, l.id) < 2 : labCount(profile, l.id) === 2)) &&
      [l.title, l.goal, chapters[l.unit - 1].title]
        .join(' ')
        .toLowerCase()
        .includes(text.toLowerCase().trim()),
  );
  return (
    <div className="stack-lg">
      <Heading
        title="交互实验"
        desc={
          '30 个实验 · 已完成 ' +
          totalTasks(profile) +
          ' / 60 项操作任务。选择任意一个实验，先预测再动手验证。'
        }
      >
        <Button to="builder" icon={CircuitBoard} variant="outline">
          自由搭建
        </Button>
        <Button to="cases" icon={Compass}>
          时序诊断
        </Button>
      </Heading>
      <div className="between">
        <Filter items={groups.map((x, i) => [i, x])} value={phase} onChange={filter} />
        <div className="row">
          <select aria-label="实验状态" value={status} onChange={(e) => choose(e.target.value)}>
            <option value="all">所有状态</option>
            <option value="todo">待完成</option>
            <option value="passed">已完成</option>
          </select>
          <SearchBox value={text} onChange={search} placeholder="搜索实验…" />
        </div>
      </div>
      {!list.length ? (
        <Empty>没有找到符合条件的实验。</Empty>
      ) : (
        <div className="grid3">
          {list.map((l) => {
            const Icon = chapterIcons[l.unit - 1],
              score = labCount(profile, l.id);
            return (
              <a key={l.id} href={'#lab/' + l.id} className="card clickable stack lab-card">
                <div className="between">
                  <span className="row">
                    <span className="tile">
                      <Icon size={20} />
                    </span>
                    <span className="mono small">LAB {pad(l.id)}</span>
                  </span>
                  <span className={'tag ' + (score === 2 ? 'ok' : '')}>
                    {score === 2 && <Check size={15} />}
                    {score} / 2 项任务
                  </span>
                </div>
                <div className="stack-xs">
                  <h3>{l.title}</h3>
                  <p className="sub">{l.goal}</p>
                </div>
                <div className="between">
                  <small>{chapters[l.unit - 1].title}</small>
                  <ChevronRight className="muted" size={16} />
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
export function Lab({ id }) {
  const { profile, put, toast } = useLab();
  const l = labs[id - 1],
    previous = profile.labs[id],
    done = previous?.done || {};
  const [history, move] = useState({ past: [], now: previous?.last ?? l.initial, future: [] });
  const [assisted, hint] = useState(false),
    [used, usedHint] = useState(false),
    [failed, error] = useState(null);
  const p = history.now,
    r = l.model(p);
  const chapter = chapters[l.unit - 1],
    related = lessons.filter((i) => i.lab === id),
    nextId = chapter.labs[chapter.labs.indexOf(id) + 1];
  const active = l.tasks.findIndex((_, i) => !done[i]);
  const log = r.metrics.map(([label, v]) => label + ' ' + v).join('，');
  const params = l.controls
    .filter((v) => !(v.key === 'd' && p.kind === 1) && !((v.key === 'j' || v.key === 'k') && !p.kind))
    .map((c) => c.label + ' ' + (c.items?.[p[c.key]] ?? p[c.key] + c.unit))
    .join('，');
  const summary = params + '\n' + log + '\n' + r.detail;
  function commit(now) {
    error(null);
    move((s) => ({ past: [...s.past, s.now].slice(-90), now, future: [] }));
  }
  function change(k, v) {
    const patch = typeof k === 'object' ? k : { [k]: v };
    if (Object.entries(patch).every(([key, val]) => p[key] === val)) return;
    commit({ ...(k === 'mod' || k === 'kind' ? l.initial : p), ...patch });
  }
  function test(i) {
    const t = l.tasks[i];
    if (!t.test(p, r)) {
      error(i);
      usedHint(true);
      return;
    }
    put('labs', id, (old) => ({
      ...old,
      last: p,
      done: {
        ...old?.done,
        [i]: {
          at: Date.now(),
          state: p,
          assisted: !!(used && old?.done?.[i]?.assisted !== false),
          summary,
        },
      },
    }));
    toast('任务 ' + (i + 1) + ' 已验证，方案已保存');
    error(null);
  }
  return (
    <div className="stack-lg">
      <div className="between">
        <div className="row">
          <a className="link" href="#catalog">
            实验目录
          </a>
          <ChevronRight size={16} />
          <a href={'#learn/' + l.unit} className="sub">
            {chapter.title}
          </a>
        </div>
        <select
          aria-label="切换实验"
          value={id}
          onChange={(e) => (location.hash = 'lab/' + e.target.value)}
        >
          {labs.map((x) => (
            <option key={x.id} value={x.id}>
              {pad(x.id)} {x.title}
            </option>
          ))}
        </select>
      </div>
      <Heading eyebrow={'LAB ' + pad(id)} title={l.title} desc={l.goal}>
        <Note id={'lab/' + id} title={l.title} summary={summary} />
      </Heading>
      {active >= 0 ? (
        <div className="task-strip">
          <span className="badge">目标 {active + 1} / 2</span>
          <span className="grow">{l.tasks[active].label}</span>
          <Button
            variant={l.tasks[active].test(p, r) ? 'primary' : 'outline'}
            className="sm"
            icon={ClipboardCheck}
            onClick={() => test(active)}
          >
            检查当前目标
          </Button>
        </div>
      ) : (
        <Notice kind="ok">两项操作均已通过。可以继续试验，或完成下方的实验检验。</Notice>
      )}
      {failed === active && <Notice kind="hint">{l.advice}</Notice>}
      <div className="lab-layout">
        <section className="card stack instruments">
          <div className="between">
            <h3>{id === 3 ? '操作提示' : '输入与参数'}</h3>
            <div className="row">
              <IB
                icon={Undo2}
                label="撤销"
                disabled={!history.past.length}
                onClick={() => {
                  error(null);
                  move((s) => ({
                    past: s.past.slice(0, -1),
                    now: s.past.at(-1),
                    future: [s.now, ...s.future],
                  }));
                }}
              />
              <IB
                icon={Redo2}
                label="重做"
                disabled={!history.future.length}
                onClick={() => {
                  error(null);
                  move((s) => ({ past: [...s.past, s.now], now: s.future[0], future: s.future.slice(1) }));
                }}
              />
              <IB icon={RotateCcw} label="恢复初始参数" onClick={() => commit(l.initial)} />
            </div>
          </div>
          {id === 3 ? (
            <p className="sub">
              点击卡诺图中的 0 或 1 来翻转该格。试着观察一组相邻的格中，哪些输入位没有改变。
            </p>
          ) : (
            <Controls controls={l.controls} values={p} change={change} />
          )}
          {id === 3 && (
            <Button variant="outline" onClick={() => commit({ mask: 0 })}>
              清空卡诺图
            </Button>
          )}
          <div className="action-note">
            <small>已验证的方案可随时恢复。撤销或重置参数不会清除任务记录。</small>
          </div>
        </section>
        <section className="card stack lab-stage">
          <div className="between">
            <h3 className="row">
              <ActivityDot />
              实时结果
            </h3>
            <span className="tag">教学模型</span>
          </div>
          <Metrics items={r.metrics} />
          <Diagram
            id={id}
            p={p}
            r={r}
            change={change}
            clock={(v) => commit(edge(id, typeof v === 'number' ? { ...p, d: v } : p))}
          />
          <p className="sub">{r.detail}</p>
        </section>
      </div>
      <section className="card stack">
        <div className="between">
          <h2>操作任务 · {labCount(profile, id)} / 2</h2>
          <Button
            className="sm"
            variant="outline"
            icon={Lightbulb}
            onClick={() => {
              hint(!assisted);
              usedHint(true);
            }}
          >
            {assisted ? '收起提示' : '需要提示'}
          </Button>
        </div>
        {assisted && <Notice kind="hint">{l.advice}</Notice>}
        <div className="grid2">
          {l.tasks.map((t, i) => (
            <div key={i} className={'task ' + (done[i] ? 'met' : '')}>
              <div className="row nowrap">
                {done[i] ? (
                  <CheckCircle2 className="good" size={22} />
                ) : (
                  <span className="number">{i + 1}</span>
                )}
                <b className="grow">{t.label}</b>
              </div>
              <div className="between">
                <Button
                  variant={t.test(p, r) ? 'primary' : 'outline'}
                  className="sm"
                  onClick={() => test(i)}
                >
                  {done[i] ? '重新验证' : '验证任务 ' + (i + 1)}
                </Button>
                {done[i] ? (
                  <button onClick={() => commit(done[i].state)} className="text-btn">
                    恢复已通过的方案
                  </button>
                ) : t.test(p, r) ? (
                  <span className="good small">当前满足条件</span>
                ) : null}
              </div>
              {failed === i && (
                <Notice kind="error">
                  本次条件尚未满足。{log}。{l.advice}
                </Notice>
              )}
            </div>
          ))}
        </div>
      </section>
      <div className="split">
        <Quiz
          qs={[l.quiz]}
          title="实验检验"
          endLink={nextId ? 'lab/' + nextId : 'exam/' + l.unit}
          endText={nextId ? '下一项实验' : '章节验收'}
        />
        <aside className="card stack">
          <h3>相关原理</h3>
          {(related.length ? related : chapter.lessons.slice(0, 2)).map((x) => (
            <a key={x.id} href={'#lesson/' + x.id} className="lab-pill">
              <BookOpen size={17} />
              {x.title}
            </a>
          ))}
          {related.find((m) => m.rtl) && (
            <Button variant="soft" icon={CodeXml} to={'rtl/' + related.find((m) => m.rtl).rtl}>
              动手写 RTL
            </Button>
          )}
          <Button
            icon={Download}
            variant="outline"
            onClick={() =>
              download(
                'lab-' + pad(id) + '.md',
                '# ' +
                  l.title +
                  '\n\n' +
                  summary +
                  '\n\n' +
                  l.tasks.map((t, i) => '- [' + (done[i] ? 'x' : ' ') + '] ' + t.label).join('\n'),
              )
            }
          >
            导出实验记录
          </Button>
        </aside>
      </div>
      <div className="between">
        <Button to="catalog" variant="outline">
          返回实验目录
        </Button>
        <Button to={nextId ? 'lab/' + nextId : 'exam/' + l.unit}>
          {nextId ? '下一个实验' : '本章独立验收'}
        </Button>
      </div>
    </div>
  );
}
function ActivityDot() {
  return <span className="activity-dot" aria-hidden />;
}
