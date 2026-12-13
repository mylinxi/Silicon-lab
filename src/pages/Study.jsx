import { retryQueue } from '../models/tutor.mjs';
import { RetryList } from '../components/Diagnosis.jsx';
import { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  Play,
  Compass,
  SlidersHorizontal,
  CircuitBoard,
  ChevronRight,
  Layers3,
  CodeXml,
  BookMarked,
  FileCheck2,
  ClipboardList,
  FlaskConical,
  Cpu,
  Target,
  Activity,
  RotateCcw,
  Timer,
  Boxes,
  GitBranch,
  ChartNoAxesCombined,
  ExternalLink,
  Blocks,
  ScanLine,
  Lightbulb,
} from 'lucide-react';
import {
  Button,
  Meter,
  Modal,
  Notice,
  Filter,
  Note,
  Heading,
  Empty,
  SearchBox,
  useLab,
  pad,
} from '../components/common.jsx';
import { Chip } from '../components/Chip.jsx';
import { Quiz } from '../components/Quiz.jsx';
import { chapters, lessons, refs, sources } from '../data/course.mjs';
import { labs } from '../data/labs.mjs';
import { rtlTasks } from '../data/rtl.mjs';
import {
  allQ,
  unitSummary,
  getTrack,
  tracks,
  labCount,
  totalTasks,
  count,
  reviewList,
  examDue,
  recommend,
  wrongList,
  findTitle,
} from '../models/progress.mjs';

export const chapterIcons = [
  Blocks,
  CodeXml,
  GitBranch,
  Layers3,
  ScanLine,
  CircuitBoard,
  Boxes,
  Timer,
  ChartNoAxesCombined,
  Target,
];
export function StudyMetrics() {
  const { profile: p } = useLab();
  const points = allQ.filter((q) => p.answers[q.id]?.correct).length;
  const metrics = [
    ['已学课程', count(p.read), lessons.length, BookOpen, 'learn'],
    ['实验任务', totalTasks(p), labs.length * 2, FlaskConical, 'catalog'],
    ['RTL 通过', count(p.passed), rtlTasks.length, CodeXml, 'rtl'],
    ['知识检验', points, allQ.length, ClipboardList, 'review'],
  ];
  return (
    <div className="metrics card">
      {metrics.map(([label, v, max, Icon, to]) => (
        <a key={to} href={'#' + to}>
          <div className="row">
            <Icon size={18} />
            {label}
          </div>
          <div className="count">
            {v} <small>/ {max}</small>
          </div>
          <Meter v={v} max={max} label={label} />
        </a>
      ))}
    </div>
  );
}
export function TrackPicker({ close }) {
  const { profile: p, set } = useLab();
  return (
    <Modal title="选择学习路线" onClose={close}>
      <p className="sub">只调整推荐顺序，已有进度都会保留。每章都可以直接进入。</p>
      {tracks.map(([id, t, desc, order]) => (
        <button
          key={id}
          className={'track-choice ' + (id === p.path ? 'current' : '')}
          onClick={() => {
            set('path', id);
            close();
          }}
        >
          <div className="between">
            <h3>{t}</h3>
            {id === p.path && <CheckCircle2 size={19} />}
          </div>
          <span className="sub">{desc}</span>
          <small className="mono">{order.map(pad).join(' · ')}</small>
        </button>
      ))}
      <Button icon={Compass} variant="outline" to="check" onClick={close}>
        重新做能力定位
      </Button>
    </Modal>
  );
}
export function Home() {
  const { profile: p } = useLab();
  const [choose, show] = useState(false),
    track = getTrack(p),
    next = recommend(p);
  const due = reviewList(p).length,
    late = examDue(p).length,
    miss = wrongList(p).length;
  const started = count(p.read) + totalTasks(p) + count(p.passed) + p.attempts.length + count(p.exams) > 0;
  const quick = [
    [CodeXml, 'RTL 练习', '写代码，核对波形', 'rtl'],
    [FlaskConical, '交互实验', '调参数，验证预测', 'catalog'],
    [Activity, '时序诊断', '读报告，修复违例', 'cases'],
    [Cpu, 'ACC8+ 项目', '联调设计与签核', 'project'],
  ];
  const back =
    p.last && p.last !== next.link && !['check', 'quiz', 'review'].includes(p.last.split('/')[0]) && p.last;
  return (
    <div className="home stack-lg">
      <div className="between home-head">
        <h1>学习工作台</h1>
        <div className="row">
          <Button variant="ghost" to="try/xor" icon={Lightbulb}>
            三步小实验
          </Button>
          <Button variant="outline" icon={SlidersHorizontal} onClick={() => show(true)}>
            {track[1]}
          </Button>
        </div>
      </div>
      <RetryList items={retryQueue(p)} brief />
      <section className="hero">
        <Chip small />
        <div className="hero-copy">
          <div className="row kicker">
            <span className="live-icon">
              <Activity size={16} />
            </span>
            {started ? '接下来学习' : '推荐起点'}
            <i />第 {pad(next.unit)} 章 · {chapters[next.unit - 1].title}
          </div>
          <h2>{next.title}</h2>
          <p>{next.desc}</p>
          <div className="row">
            <Button to={next.link} icon={Play} variant="mint">
              {next.kind === '编程'
                ? '开始编程'
                : next.kind === '实验'
                  ? '进入实验'
                  : next.kind === '诊断'
                    ? '开始诊断'
                    : started
                      ? '继续学习'
                      : '开始学习'}
            </Button>
            {back ? (
              <Button to={back} icon={RotateCcw} variant="glass" title={findTitle(back)}>
                {'上次 · ' +
                  (findTitle(back).length > 9 ? findTitle(back).slice(0, 9) + '…' : findTitle(back))}
              </Button>
            ) : (
              <Button to="check" icon={Compass} variant="glass">
                能力定位
              </Button>
            )}
          </div>
        </div>
      </section>
      <StudyMetrics />
      <div className="home-grid">
        <section className="stack">
          <div className="between">
            <h2>学习路线</h2>
            <a className="link row" href="#map">
              查看知识地图
              <ChevronRight size={15} />
            </a>
          </div>
          <div className="card roadmap">
            {track[3].map((id, i) => (
              <ChapterRow key={id} id={id} focus={next.unit === id} last={i === 9} />
            ))}
          </div>
        </section>
        <aside className="stack-lg">
          <section className="stack">
            <h2>快速开始</h2>
            <div className="card shortcuts">
              {quick.map(([Icon, title, desc, link]) => (
                <a key={title} href={'#' + link}>
                  <span className="tile">
                    <Icon size={21} />
                  </span>
                  <div className="grow">
                    <h3>{title}</h3>
                    <small>{desc}</small>
                  </div>
                  <ChevronRight size={16} />
                </a>
              ))}
            </div>
          </section>
          <section className="card stack">
            <div className="between">
              <h3>复习安排</h3>
              <Clock3 className="muted" size={18} />
            </div>
            <div className="review-num">
              <div>
                <b>{due + late}</b>
                <small>到期复测</small>
              </div>
              <div>
                <b>{miss}</b>
                <small>待巩固题</small>
              </div>
            </div>
            <p className="sub">
              {due + late
                ? '先回忆解法，再打开解析。'
                : miss
                  ? '刚才答错的知识点还可以继续练习。'
                  : '暂无到期任务。独立答对后，次日会安排复测。'}
            </p>
            <Button variant="soft" to={due + late || miss ? 'review' : 'quiz/mix'}>
              {due + late || miss ? '进入复习' : '随机练习 10 题'}
            </Button>
          </section>
          <a href="#reference" className="card stack-tight clickable">
            <div className="between">
              <h3>工程速查</h3>
              <BookMarked size={19} className="accent" />
            </div>
            <p className="sub">从 RTL 到 GDSII，按设计流程查文件、公式和常见误区。</p>
          </a>
        </aside>
      </div>
      {choose && <TrackPicker close={() => show(false)} />}
    </div>
  );
}
function ChapterRow({ id, focus, last }) {
  const { profile: p } = useLab(),
    c = chapters[id - 1],
    v = unitSummary(p, c);
  return (
    <a href={'#learn/' + id} className={'chapter-row ' + (focus ? 'focus' : '')}>
      <div className="chapter-index">
        <span className="mono">{pad(id)}</span>
        {!last && <i />}
      </div>
      <div className="grow stack-xs">
        <div className="row">
          <h3>{c.title}</h3>
          {v.pass ? (
            <span className="badge">验收通过</span>
          ) : focus ? (
            <span className="badge">推荐</span>
          ) : null}
        </div>
        <span className="small">
          {c.lessons.length} 节课程 · {c.labs.length} 个实验 · {v.unitQ.length} 道检验题
        </span>
      </div>
      <div className="lesson-progress">
        <small>{v.progress}%</small>
        <Meter v={v.score} max={v.max} label={c.title} />
      </div>
      <ChevronRight size={17} />
    </a>
  );
}
export function CourseList() {
  const { profile: p } = useLab();
  const [query, setQ] = useState(''),
    [selected, s] = useState('all');
  const chaptersShown = chapters.filter(
    (c) =>
      (selected === 'all' || (selected === 'todo' ? !p.exams[c.id]?.passed : p.exams[c.id]?.passed)) &&
      [c.title, c.question, c.goal, ...c.lessons.map((l) => l.title)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="stack-lg">
      <Heading title="系统课程" desc="10 章 · 46 节课程。每章包含讲解、推演、实验、练习和独立验收。">
        <Button icon={Compass} variant="outline" to="check">
          能力定位
        </Button>
      </Heading>
      <div className="between">
        <Filter
          value={selected}
          onChange={s}
          items={[
            ['all', '全部章节'],
            ['todo', '待验收'],
            ['done', '验收通过'],
          ]}
        />
        <SearchBox value={query} onChange={setQ} placeholder="搜索课程、知识点…" />
      </div>
      <div className="grid2">
        {chaptersShown.map((c) => {
          const Icon = chapterIcons[c.id - 1],
            v = unitSummary(p, c);
          return (
            <section className="card course-card stack" key={c.id}>
              <a href={'#learn/' + c.id} className="row nowrap">
                <span className="tile">
                  <Icon size={22} />
                </span>
                <div className="grow">
                  <small className="mono">第 {pad(c.id)} 章</small>
                  <h2>{c.title}</h2>
                </div>
                <ChevronRight className="muted" size={18} />
              </a>
              <p>{c.question}</p>
              <div className="row">
                {c.lessons.map((l) => (
                  <a href={'#lesson/' + l.id} key={l.id} className={p.read[l.id] ? 'tag ok' : 'tag'}>
                    {p.read[l.id] && <Check size={14} />}
                    {l.title}
                  </a>
                ))}
              </div>
              <div className="course-bottom stack-tight">
                <div className="between">
                  <small>
                    课程 {v.read}/{c.lessons.length}　任务 {v.tasks}/{c.labs.length * 2}　答对 {v.hits}/
                    {v.unitQ.length}
                  </small>
                  <small>{v.progress}%</small>
                </div>
                <Meter v={v.score} max={v.max} />
                <div className="between">
                  <Button to={'learn/' + c.id} variant="soft" className="sm">
                    进入章节
                  </Button>
                  <a className="link" href={'#exam/' + c.id}>
                    {v.pass ? '再次验收' : '独立验收'}
                  </a>
                </div>
              </div>
            </section>
          );
        })}
      </div>
      {!chaptersShown.length && <Empty>没有匹配的章节。请换一个关键词或筛选条件。</Empty>}
    </div>
  );
}
export function Chapter({ id }) {
  const { profile: p } = useLab(),
    c = chapters[id - 1],
    v = unitSummary(p, c),
    next = c.lessons.find((l) => !p.read[l.id]);
  return (
    <div className="stack-lg">
      <Heading eyebrow={'第 ' + pad(c.id) + ' 章 / ' + c.group} title={c.title} desc={c.goal}>
        <Button icon={FileCheck2} to={'exam/' + id}>
          {v.pass ? '重新验收' : '独立验收'}
        </Button>
      </Heading>
      <div className="split">
        <section className="stack-lg">
          <div className="card stack">
            <div className="between">
              <h2>原理与推演</h2>
              <small>
                {v.read} / {c.lessons.length} 节已学
              </small>
            </div>
            <p className="muted">{c.question}</p>
            <div>
              {c.lessons.map((l) => (
                <a className="list-row" href={'#lesson/' + l.id} key={l.id}>
                  <span className={'number ' + (p.read[l.id] ? 'ok' : '')}>
                    {p.read[l.id] ? <Check size={17} /> : pad(l.index)}
                  </span>
                  <div className="grow">
                    <h3>{l.title}</h3>
                    <small>{l.why}</small>
                  </div>
                  <ChevronRight size={16} />
                </a>
              ))}
            </div>
          </div>
          <div className="card stack">
            <div className="between">
              <h2>配套实验</h2>
              <small>
                {v.tasks} / {c.labs.length * 2} 项已完成
              </small>
            </div>
            <div>
              {c.labs.map((n) => (
                <LabRow key={n} lab={labs[n - 1]} />
              ))}
            </div>
          </div>
          {rtlTasks.some((t) => t.unit === id) && (
            <div className="card stack">
              <h2>写一个模块</h2>
              <div className="row">
                {rtlTasks
                  .filter((t) => t.unit === id)
                  .map((t) => (
                    <Button
                      key={t.id}
                      to={'rtl/' + t.id}
                      variant={p.passed[t.id] ? 'soft' : 'outline'}
                      icon={p.passed[t.id] ? Check : CodeXml}
                    >
                      {t.title}
                    </Button>
                  ))}
              </div>
            </div>
          )}
        </section>
        <aside className="stack">
          <div className="card stack">
            <div className="between">
              <h3>本章进度</h3>
              <b className="accent">{v.progress}%</b>
            </div>
            <Meter v={v.score} max={v.max} />
            <small>课程、任务、检验题与验收各按实际完成项计分。</small>
            {next && (
              <Button to={'lesson/' + next.id} icon={BookOpen}>
                {v.read ? '继续课程' : '从第一节开始'}
              </Button>
            )}
            <Button variant="outline" to={'quiz/' + id} icon={ClipboardList}>
              本章练习 {v.hits}/{v.unitQ.length}
            </Button>
            <Button variant="outline" to={'exam/' + id} icon={FileCheck2}>
              {v.pass ? '验收已通过' : '章节独立验收'}
            </Button>
          </div>
          <div className="card stack-tight">
            <h3>工程参考</h3>
            <Sources unit={id} />
          </div>
          <Button variant="ghost" to="learn">
            返回章节目录
          </Button>
        </aside>
      </div>
    </div>
  );
}
export function LabRow({ lab: l }) {
  const { profile: p } = useLab();
  return (
    <a className="list-row" href={'#lab/' + l.id}>
      <span className="number">{pad(l.id)}</span>
      <div className="grow">
        <h3>{l.title}</h3>
        <small>{l.goal}</small>
      </div>
      <span className={'tag ' + (labCount(p, l.id) === 2 ? 'ok' : '')}>{labCount(p, l.id)} / 2</span>
    </a>
  );
}
export function Sources({ unit }) {
  return (
    <>
      {refs[unit - 1].map((i) => (
        <a target="_blank" rel="noreferrer" href={sources[i][1]} key={i} className="source-link">
          {sources[i][0]} <ExternalLink size={14} />
        </a>
      ))}
      <small>仅点击外部资料时会离开本地网页。</small>
    </>
  );
}
export function Lesson({ id }) {
  const { profile: p, put, toast } = useLab(),
    l = lessons[id - 1],
    c = chapters[l.unit - 1],
    next = c.lessons[l.index];
  const href = 'lesson/' + l.id,
    proceed = next ? 'lesson/' + next.id : 'learn/' + l.unit;
  const toggle = () => {
    put('read', l.id, !p.read[l.id]);
    toast(p.read[l.id] ? '已取消已学标记' : '已记录这节课');
  };
  return (
    <div className="stack-lg">
      <Heading eyebrow={'第 ' + pad(l.unit) + ' 章　/　' + pad(l.index) + '　' + c.title} title={l.title}>
        <Note id={href} title={l.title} summary={l.formula} />
      </Heading>
      <div className="split">
        <div className="stack">
          <article className="card article stack-lg">
            <div className="key-question">
              <Lightbulb size={21} />
              <h2>{l.why}</h2>
            </div>
            <p>{l.body}</p>
            <pre className="equation">{l.formula}</pre>
            <div className="stack">
              <h2>一步步推演</h2>
              <ol className="steps">
                {l.worked.map((s, i) => (
                  <li key={s}>
                    <span className="number">{i + 1}</span>
                    <p>{s}</p>
                  </li>
                ))}
              </ol>
            </div>
            <Notice kind="hint">
              <b>容易忽略的地方　</b>
              {l.pitfall}
            </Notice>
            <div className="between">
              <Button
                icon={p.read[id] ? CheckCircle2 : Check}
                variant={p.read[id] ? 'soft' : 'primary'}
                onClick={toggle}
              >
                {p.read[id] ? '已学完本节' : '标记为已学'}
              </Button>
              <Button icon={FlaskConical} variant="outline" to={'lab/' + l.lab}>
                做配套实验
              </Button>
            </div>
          </article>
          <Quiz
            qs={l.quiz}
            endLink={proceed}
            endText={next ? '下一节' : '回到章节'}
            onDone={() => put('read', l.id, true)}
          />
        </div>
        <aside className="stack sticky">
          <section className="card stack">
            <a className="row between" href={'#learn/' + l.unit}>
              <h3>本章目录</h3>
              <ChevronRight size={17} />
            </a>
            <div className="lesson-nav">
              {c.lessons.map((m) => (
                <a className={m.id === id ? 'active' : ''} key={m.id} href={'#lesson/' + m.id}>
                  {p.read[m.id] ? <Check size={16} /> : <span className="mono">{pad(m.index)}</span>}
                  {m.title}
                </a>
              ))}
            </div>
            <Button variant="soft" to={'exam/' + l.unit} icon={FileCheck2}>
              本章验收
            </Button>
          </section>
          <section className="card stack-tight">
            <h3>动手验证</h3>
            <a className="lab-pill" href={'#lab/' + l.lab}>
              <FlaskConical size={17} />
              {labs[l.lab - 1].title}
            </a>
            {l.rtl > 0 && (
              <a className="lab-pill" href={'#rtl/' + l.rtl}>
                <CodeXml size={17} />
                {rtlTasks[l.rtl - 1].title}
              </a>
            )}
          </section>
          <div className="card stack-tight">
            <h3>延伸阅读</h3>
            <Sources unit={l.unit} />
          </div>
        </aside>
      </div>
    </div>
  );
}
