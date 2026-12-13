import { retryQueue } from '../models/tutor.mjs';
import { RetryList } from '../components/Diagnosis.jsx';
import { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  Download,
  RefreshCw,
  HardDrive,
  ExternalLink,
  LockKeyhole,
  FlaskConical,
} from 'lucide-react';
import {
  Button,
  Field,
  Heading,
  Note,
  FileButton,
  Notice,
  Filter,
  Modal,
  useLab,
  pad,
  today,
  download,
  Meter,
  SearchBox,
  Empty,
} from '../components/common.jsx';
import { chapters, lessons, files, sources } from '../data/course.mjs';

import { StudyMetrics } from './Study.jsx';
import {
  allQ,
  reviewList,
  examDue,
  wrongList,
  unitSummary,
  totalTasks,
  count,
  getTrack,
} from '../models/progress.mjs';
const time = (t) =>
  new Date(t).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
const prerequisites = [
  [],
  [],
  [2],
  [2],
  [1, 2],
  [1, 5],
  [1, 2],
  [2, 4],
  [2],
  [9],
  [9, 10],
  [10],
  [9],
  [13],
  [9, 10],
  [13],
  [6, 10],
  [10, 17],
  [17],
  [9, 10],
  [1, 20],
  [7, 8],
  [22],
  [23],
  [9, 22],
  [17, 22],
  [22],
  [27],
  [9, 28],
  [23, 28],
  [24, 27],
  [9, 23],
  [29, 32],
  [32],
  [29, 32],
  [35],
  [33, 35],
  [35],
  [35, 38],
  [39],
  [23, 39],
  [38, 40, 41],
  [28, 30, 35],
  [36, 38],
  [42, 43, 44],
  [26, 31, 37, 45],
];
export function MapPage() {
  const { profile: p } = useLab();
  const [id, pick] = useState(1),
    [query, setQ] = useState('');
  const selected = lessons[id - 1],
    prereqs = prerequisites[id - 1].map((i) => lessons[i - 1]),
    later = lessons.filter((_, i) => prerequisites[i].includes(id));
  const term = query.trim().toLowerCase();
  const group = (name, list, empty) => (
    <div className="stack-tight">
      <h3>{name}</h3>
      {list.length ? (
        list.map((l) => (
          <button className="lab-pill" key={l.id} onClick={() => choose(l.id)}>
            {p.read[l.id] ? (
              <Check size={16} />
            ) : (
              <span className="mono small">
                {l.unit}.{l.index}
              </span>
            )}
            {l.title}
            <ChevronRight size={14} />
          </button>
        ))
      ) : (
        <small>{empty}</small>
      )}
    </div>
  );
  function choose(i) {
    pick(i);
    setQ('');
  }
  const matches = (l) => !term || [l.title, l.formula, l.why].join(' ').toLowerCase().includes(term);
  return (
    <div className="stack-lg">
      <Heading title="知识地图" desc="选择一个知识点，查看它依赖的知识和之后会用到它的课程。">
        <SearchBox value={query} onChange={setQ} placeholder="查找 46 个知识点…" />
      </Heading>
      <div className="map-layout">
        <aside className="card stack map-info">
          <div className="stack-xs">
            <div className="eyebrow">
              {pad(selected.unit)}.{pad(selected.index)}　{chapters[selected.unit - 1].title}
            </div>
            <h2>{selected.title}</h2>
          </div>
          <p className="sub">{selected.why}</p>
          <div className="row">
            <Button icon={BookOpen} to={'lesson/' + id}>
              进入课程
            </Button>
            <Button icon={FlaskConical} variant="outline" to={'lab/' + selected.lab}>
              实验
            </Button>
          </div>
          <hr />
          {group('先修知识', prereqs, '这是一个起点，可直接学习。')}
          {group('后续应用', later, '可在项目中综合应用。')}
          <a className="link" href="#project">
            ACC8+ 项目
          </a>
        </aside>
        <div className="card map-tree">
          <div className="map-legend row">
            <span className="tag ok">已学</span>
            <span className="tag blue">先修</span>
            <span className="tag hint">后续应用</span>
          </div>
          {chapters.map((c) => (
            <div key={c.id} hidden={!c.lessons.some(matches)} className="map-unit">
              <a className="map-title" href={'#learn/' + c.id}>
                <span className="mono">{pad(c.id)}</span>
                {c.title}
              </a>
              <div className="row">
                {c.lessons.filter(matches).map((l) => (
                  <button
                    key={l.id}
                    className={
                      'node ' +
                      (l.id === id
                        ? 'selected'
                        : prereqs.includes(l)
                          ? 'before'
                          : later.includes(l)
                            ? 'after'
                            : p.read[l.id]
                              ? 'read'
                              : '')
                    }
                    aria-pressed={id === l.id}
                    onClick={() => {
                      choose(l.id);
                      if (window.innerWidth < 900) window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    {p.read[l.id] && <Check size={14} />}
                    {l.title}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!lessons.some(matches) && <Empty>暂无匹配的知识点。</Empty>}
        </div>
      </div>
    </div>
  );
}
export function Reference() {
  const [tab, select] = useState('files'),
    [query, setQ] = useState(''),
    [f, pick] = useState(0);
  const file = files[f],
    results = lessons.filter((l) =>
      [l.title, l.formula, l.pitfall].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
    );
  return (
    <div className="stack-lg">
      <Heading title="工程速查" desc="沿着设计流程查输入文件、常用公式和需要核对的假设。" />
      <div className="between">
        <Filter
          value={tab}
          onChange={select}
          items={[
            ['files', '工程文件'],
            ['math', '公式与误区'],
            ['links', '延伸阅读'],
            ['about', '工具说明'],
          ]}
        />
        {tab === 'math' && <SearchBox value={query} onChange={setQ} placeholder="搜索公式、术语…" />}
      </div>
      {tab === 'files' ? (
        <div className="file-layout">
          <div className="card file-flow">
            {files.map(([name, ext, desc], i) => (
              <button
                className={i === f ? 'selected' : ''}
                aria-pressed={i === f}
                key={name}
                onClick={() => pick(i)}
              >
                <span className="mono small">{pad(i + 1)}</span>
                <b>{name}</b>
                <span>{desc}</span>
              </button>
            ))}
          </div>
          <section className="stack">
            <div className="card stack-lg">
              <div className="between">
                <h2>
                  {file[0]} · {file[2]}
                </h2>
                <span className="badge mono">{file[1]}</span>
              </div>
              <p>{file[3]}</p>
              <pre className="code logs">{file[4]}</pre>
              <Notice kind="hint">{file[5]}</Notice>
              <div className="row">
                <Button to={'learn/' + file[6]} icon={BookOpen}>
                  学习相关章节
                </Button>
                <Button variant="outline" onClick={() => pick((f + 1) % files.length)}>
                  {f === files.length - 1 ? '回到 RTL' : '下一个文件'}
                </Button>
              </div>
            </div>
            <div className="card stack">
              <h3>如何沿流程查问题</h3>
              <ol className="steps">
                {[
                  ['功能不一致', '对照 RTL、测试台与综合后网表，定位最早的行为差异。'],
                  ['布局后路径变慢', '比较相同约束、时序库和场景下，提取寄生前后的单元延迟与线延迟。'],
                  ['交付前复核', '核对 GDSII、提取网表、SPEF 和签核报告使用相同的设计版本。'],
                ].map(([a, b], i) => (
                  <li key={a}>
                    <span className="number">{i + 1}</span>
                    <div>
                      <b>{a}</b>
                      <p className="sub">{b}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <small>列表按学习顺序组织。SDC、库与设计等文件会在不同阶段反复使用，代码均为说明片段。</small>
            </div>
          </section>
        </div>
      ) : tab === 'math' ? (
        <div className="stack">
          {results.map((l) => (
            <details className="card" key={l.id}>
              <summary>
                {pad(l.unit)}.{pad(l.index)}　{l.title}
              </summary>
              <div className="stack">
                <pre className="equation">{l.formula}</pre>
                <p>{l.pitfall}</p>
                <a className="link" href={'#lesson/' + l.id}>
                  打开推演
                </a>
              </div>
            </details>
          ))}
          {!results.length && <Empty>没有找到匹配项。</Empty>}
        </div>
      ) : tab === 'links' ? (
        <div className="card stack">
          <Notice>阅读和仿真无需联网。点击以下链接会在新标签页打开第三方资料。</Notice>
          <div>
            {sources.map(([name, url]) => (
              <a className="list-row" key={url} target="_blank" href={url} rel="noreferrer">
                <span className="grow">{name}</span>
                <ExternalLink size={17} />
              </a>
            ))}
          </div>
        </div>
      ) : (
        <div className="card stack copy">
          <h2>硅阶实验室 · 本地版</h2>
          <p>
            电路编程题使用 Icarus Verilog 的 WebAssembly 移植版，运行于独立的浏览器工作线程。该构建基于
            Icarus Verilog 14
            开发版本，部分系统任务、语言构造及外部文件功能不可用。每次仿真有独立的内存文件系统。
          </p>
          <p>
            练习借鉴了 HDLBits
            的小电路练习方式。题目和自检向量在本机可见，用于练习与复盘。工艺库、时钟、功耗、寄生和物理设计数据为教学示例，不能据此作真实芯片签核。
          </p>
          <p>
            本机账号不会连接任何外部身份服务。不要把密码交给其他人。代码、波形、报告等单项导出为普通文件，请自行妥善保管。
          </p>
          <p>
            仿真组件采用 VeriSim 提供的 Icarus Verilog WebAssembly 构建，许可证为
            GPL-2.0-or-later。相应组件源码、补丁和构建说明随项目提供。
          </p>
          <div className="row">
            {document.getElementById('licenses') ? (
              <Button
                variant="outline"
                icon={Download}
                onClick={() => download('THIRD-PARTY.txt', document.getElementById('licenses').textContent)}
              >
                第三方许可
              </Button>
            ) : (
              <>
                <a className="link" href="./THIRD-PARTY.txt" download>
                  第三方许可
                </a>
                <a className="link" href="./downloads/Silicon-Lab-source.zip" download>
                  完整源码
                </a>
                <a className="link" href="./downloads/Silicon-Lab.html" download>
                  单文件离线版
                </a>
              </>
            )}
            <a
              className="link"
              href="https://github.com/senolgulgonul/verisim"
              rel="noreferrer"
              target="_blank"
            >
              组件来源
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
export function Review() {
  const { profile: p } = useLab(),
    wrong = wrongList(p),
    due = reviewList(p),
    exams = examDue(p);
  const [tab, choose] = useState(wrong.length ? 'wrong' : 'due');
  const rows =
    tab === 'wrong'
      ? wrong
      : tab === 'due'
        ? due
        : allQ.filter((q) => p.answers[q.id]).sort((a, b) => p.answers[b.id].at - p.answers[a.id].at);
  return (
    <div className="stack-lg">
      <Heading title="错题与复习" desc="先回忆再查看解析。答错 10 分钟后可复测，答对后从次日开始间隔复习。">
        <Button variant="outline" icon={RefreshCw} to="quiz/mix">
          随机练习 10 题
        </Button>
        {wrong.length > 0 && <Button to="quiz/wrong">重练错题</Button>}
      </Heading>
      <div className="grid3">
        {[
          ['待巩固错题', wrong.length, 'wrong'],
          ['到期检验题', due.length, 'due'],
          ['已做检验题', count(p.answers), 'history'],
        ].map(([name, v, id]) => (
          <button
            onClick={() => choose(id)}
            className={'card review-card ' + (tab === id ? 'active' : '')}
            key={id}
          >
            <span>{name}</span>
            <b>{v}</b>
          </button>
        ))}
      </div>
      <RetryList items={retryQueue(p)} />
      {exams.length > 0 && (
        <div className="card stack-tight">
          <h3>到期章节验收</h3>
          <div className="row">
            {exams.map((c) => (
              <Button to={'exam/' + c.id} variant="outline" key={c.id}>
                {c.title}
              </Button>
            ))}
          </div>
        </div>
      )}
      <section className="card stack">
        <div className="between">
          <h2>{tab === 'wrong' ? '待巩固错题' : tab === 'due' ? '到期检验题' : '作答记录'}</h2>
          {tab === 'due' && due.length > 0 && <Button to="quiz/due">开始复测</Button>}
          {tab === 'history' && p.attempts.length > 0 && (
            <small>
              最近 {p.attempts.length} 次作答，正确 {p.attempts.filter((a) => a.ok).length} 次
            </small>
          )}
        </div>
        {!rows.length ? (
          <Empty>
            {tab === 'wrong'
              ? '目前没有待巩固错题。'
              : tab === 'due'
                ? '目前没有已到期的检验题。'
                : '先完成一次随堂检验，作答记录会出现在这里。'}
          </Empty>
        ) : (
          rows.map((q) => {
            const a = p.answers[q.id];
            return (
              <details className="review-item" key={q.id}>
                <summary>
                  {pad(q.unit)}　{q.prompt}
                  <small>
                    {' '}
                    · {a.correct ? '最近答对' : '最近答错'} · {time(a.next)} 复测
                  </small>
                </summary>
                <div className="stack-tight flat">
                  <p>最近选择：{a.choice}</p>
                  {a.lastWrong && <p className="bad">上次错选：{a.lastWrong}</p>}
                  <p className="good">正确答案：{q.correct}</p>
                  <p>{q.reason}</p>
                  <div className="between">
                    <span className="small">
                      作答 {a.times} 次，答错 {a.misses} 次
                    </span>
                    <a className="link" href={'#' + q.link}>
                      回到原题
                    </a>
                  </div>
                </div>
              </details>
            );
          })
        )}
        <small>
          答错的题需先改对，并在之后的到期复测中再次答对，才会移出待巩固列表。其他答对的题按
          1、3、7、14、30、60 天间隔安排复习。
        </small>
      </section>
      <div className="card stack">
        <h3>更多练习</h3>
        <div className="row">
          {chapters.map((c) => (
            <Button key={c.id} variant="outline" to={'quiz/' + c.id}>
              {pad(c.id)} {c.title}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
export function learningReport(p) {
  const lines = [
    '# 硅阶实验室 · 学习报告',
    '',
    today() + '　' + getTrack(p)[1],
    '',
    '## 学习概览',
    '',
    '课程 ' +
      count(p.read) +
      '/46，任务 ' +
      totalTasks(p) +
      '/60，RTL ' +
      count(p.passed) +
      '/24，答对 ' +
      allQ.filter((q) => p.answers[q.id]?.correct).length +
      '/168。',
    '',
    '| 章节 | 课程 | 操作任务 | 检验题 | 章节验收 |',
    '|---|---|---|---|---|',
  ];
  for (const c of chapters) {
    const v = unitSummary(p, c),
      exam = p.exams[c.id];
    lines.push(
      '| ' +
        c.title +
        ' | ' +
        v.read +
        '/' +
        c.lessons.length +
        ' | ' +
        v.tasks +
        '/' +
        c.labs.length * 2 +
        ' | ' +
        v.hits +
        '/' +
        v.unitQ.length +
        ' | ' +
        examName(exam) +
        ' |',
    );
  }
  lines.push('', '## 错题与待巩固项', '');
  for (const q of wrongList(p)) {
    lines.push(
      '- ' + q.prompt + '  ',
      '  曾选 ' + p.answers[q.id].lastWrong + '。正解 ' + q.correct + '。' + q.reason,
      '',
    );
  }
  lines.push('', '## 实验笔记', '');
  for (const n of Object.values(p.notes).filter((n) => n?.text))
    lines.push('### ' + n.title, '', n.text, '');
  return lines.join('\n');
}
const examName = (e) =>
  e?.retested ? '复测通过' : e?.independent ? '独立通过' : e?.passed ? '辅助通过' : '待验收';
export function Records() {
  const { profile: p, guest, session, show, update, backup, toast, put } = useLab();
  const [tab, select] = useState('gaps'),
    [file, pick] = useState(null),
    [preview, previewFile] = useState(null),
    [err, error] = useState(''),
    [pass, password] = useState(''),
    [working, busy] = useState(false);
  const notes = Object.entries(p.notes)
      .filter(([, n]) => n?.text?.trim())
      .sort((a, b) => b[1].at - a[1].at),
    stars = Object.entries(p.stars).filter(([, v]) => !!v);
  const visits = Object.keys(p.activity).length;
  function cancel() {
    password('');
    pick(null);
    previewFile(null);
    error('');
  }
  async function verify(e) {
    e.preventDefault();
    busy(true);
    try {
      const data = await session.verifyBackup(file, pass);
      previewFile(data);
      password('');
      error('');
    } catch (e) {
      error(e.message);
    } finally {
      busy(false);
    }
  }
  return (
    <div className="stack-lg">
      <Heading
        title="学习记录"
        desc={
          guest
            ? '你正在临时体验，关闭或刷新页面会清除本次记录。'
            : '本机加密保存 · 已在 ' + visits + ' 个学习日进入课程、实验或项目。'
        }
      >
        <Button
          variant="outline"
          icon={Download}
          onClick={() => download('silicon-learning-' + today() + '.md', learningReport(p))}
        >
          导出学习报告
        </Button>
        <Button onClick={backup} icon={guest ? LockKeyhole : HardDrive}>
          {guest ? '注册并保存' : '加密备份'}
        </Button>
      </Heading>
      <StudyMetrics />
      <div className="between">
        <Filter
          value={tab}
          onChange={select}
          aria="学习记录"
          items={[
            ['gaps', '掌握情况'],
            ['notes', '笔记 ' + notes.length],
            ['stars', '收藏 ' + stars.length],
            ['backup', '账号与备份'],
          ]}
        />
        <small>路线 · {getTrack(p)[1]}</small>
      </div>
      {tab === 'gaps' && (
        <>
          {p.diagnostic && (
            <Notice kind="ok">
              能力定位 {p.diagnostic.score} / 10。
              {p.diagnostic.gaps.length
                ? '建议回看第 ' + p.diagnostic.gaps.map(pad).join('、') + ' 章。'
                : '可继续挑战工程案例。'}{' '}
              <a className="link" href="#check">
                再次定位
              </a>
            </Notice>
          )}
          <div className="card stack">
            <h2>逐章检查</h2>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>章节</th>
                    <th>已学</th>
                    <th>操作任务</th>
                    <th>答对题目</th>
                    <th>验收</th>
                    <th>推荐下一步</th>
                  </tr>
                </thead>
                <tbody>
                  {chapters.map((c) => {
                    const v = unitSummary(p, c),
                      e = p.exams[c.id],
                      task = c.labs.find((l) => !p.labs[l]?.done?.[0] || !p.labs[l]?.done?.[1]),
                      read = c.lessons.find((l) => !p.read[l.id]);
                    const next =
                      e?.next && e.next <= Date.now()
                        ? ['exam/' + c.id, '隔日复测']
                        : read
                          ? ['lesson/' + read.id, '阅读课程']
                          : task
                            ? ['lab/' + task, '补做实验']
                            : v.hits < v.unitQ.length
                              ? ['quiz/' + c.id, '完成练习']
                              : !e?.independent
                                ? ['exam/' + c.id, '独立验收']
                                : ['learn/' + c.id, '回看本章'];
                    return (
                      <tr key={c.id}>
                        <td>
                          <a href={'#learn/' + c.id}>
                            {pad(c.id)}　{c.title}
                          </a>
                        </td>
                        <td>
                          {v.read}/{c.lessons.length}
                        </td>
                        <td>
                          {v.tasks}/{c.labs.length * 2}
                        </td>
                        <td>
                          {v.hits}/{v.unitQ.length}
                        </td>
                        <td>{examName(e)}</td>
                        <td>
                          <a className="link" href={'#' + next[0]}>
                            {next[1]}
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <small>
              完成阅读、做对每道检验题、完成每项操作和通过验收分别计入章节进度。编程、案例和项目单独记录。
            </small>
          </div>
          <div className="grid3">
            {[
              ['独立通过的 RTL', Object.values(p.passed).filter((q) => q.independent).length, 24, 'rtl'],
              ['时序案例', Object.values(p.cases).filter((q) => q.passed).length, 6, 'cases'],
              ['已完成隔日复测', Object.values(p.exams).filter((q) => q.retested).length, 10, 'review'],
            ].map(([name, val, max, url]) => (
              <a key={url} href={'#' + url} className="card clickable stack-tight">
                <span>{name}</span>
                <h2>
                  {val} / {max}
                </h2>
                <Meter v={val} max={max} />
              </a>
            ))}
          </div>
        </>
      )}
      {tab === 'notes' &&
        (!notes.length ? (
          <Empty>在课程、实验或代码题中点击「记笔记」，可以把当前结果一起保存。</Empty>
        ) : (
          <div className="grid2">
            {notes.map(([id, n]) => (
              <section className="card stack" key={id}>
                <div className="between">
                  <a className="link" href={'#' + id}>
                    {n.title}
                  </a>
                  <small>{time(n.at)}</small>
                </div>
                <p className="pre-lines excerpt">{n.text}</p>
                <div className="row">
                  <Note id={id} title={n.title} />
                </div>
              </section>
            ))}
          </div>
        ))}
      {tab === 'stars' &&
        (!stars.length ? (
          <Empty>点击课程、实验或代码题旁的书签，即可在这里找到。</Empty>
        ) : (
          <div className="card">
            {stars.map(([url, title]) => (
              <div key={url} className="list-row">
                <a className="grow" href={'#' + url}>
                  {title}
                </a>
                <Note id={url} title={title} />
              </div>
            ))}
          </div>
        ))}
      {tab === 'backup' && (
        <section className="card stack-lg copy">
          <div className="between">
            <h2>{p.name}</h2>
            <span className="badge">{guest ? '临时体验' : '本机账号'}</span>
          </div>
          {!guest ? (
            <>
              <p>
                进度和草稿存储在当前浏览器的 IndexedDB 中。移走 HTML
                或切换浏览器、地址、设备时，原记录可能不会自动出现。请定期导出加密备份。
              </p>
              <div className="row">
                <Button icon={Download} onClick={backup}>
                  导出加密备份
                </Button>
                <FileButton
                  label="恢复同名备份"
                  accept=".silicon,.json"
                  onFile={(s) => {
                    pick(s);
                    error('');
                  }}
                  onError={error}
                />
              </div>
              {err && !file && <Notice kind="error">{err}</Notice>}
              <Field
                label="无操作自动退出"
                note="仅对当前账号生效。若有保存冲突，请先导出备份并处理冲突，再退出本机账号。"
              >
                <select
                  value={p.flags.autoLock ?? 30}
                  onChange={(e) => put('flags', 'autoLock', +e.target.value)}
                >
                  {[5, 15, 30, 60, 0].map((v) => (
                    <option key={v} value={v}>
                      {v ? v + ' 分钟' : '关闭'}
                    </option>
                  ))}
                </select>
              </Field>
              <h3>在新设备上恢复</h3>
              <p>
                把网页文件与 .silicon
                备份复制到新设备，在登录页选择「恢复备份」，输入导出时的密码。备份包括练习、笔记、编程草稿和已通过的记录。
              </p>
            </>
          ) : (
            <Button onClick={() => show('create')}>把体验记录保存到新账号</Button>
          )}
          <Notice kind="hint">
            学习报告、源代码、波形和 CSV
            为明文文件。共用电脑时请退出实验室，避免共用浏览器保存密码。忘记密码后无法解密备份。
          </Notice>
          <div>
            <Button variant="outline" onClick={() => show('exit')}>
              退出账号
            </Button>
          </div>
        </section>
      )}
      {file && (
        <Modal title="恢复备份" onClose={cancel}>
          {!preview ? (
            <form onSubmit={verify} className="stack">
              <Field label="备份密码">
                <input
                  type="password"
                  value={pass}
                  onChange={(e) => password(e.target.value)}
                  required
                  autoComplete="off"
                />
              </Field>
              {err && <Notice kind="error">{err}</Notice>}
              <Button type="submit" disabled={working}>
                解密并预览
              </Button>
            </form>
          ) : (
            <>
              <Notice kind="hint">确认恢复将替换这个本机账号的当前记录。建议先导出当前备份。</Notice>
              <p>
                当前记录　{count(p.read)} 节课 · {totalTasks(p)} 项任务 · {count(p.passed)} 道编程题
              </p>
              <p>
                备份记录　{count(preview.read)} 节课 · {totalTasks(preview)} 项任务 ·{' '}
                {count(preview.passed)} 道编程题
              </p>
              <div className="row">
                <Button variant="outline" onClick={backup}>
                  先下载当前备份
                </Button>
                <Button
                  onClick={() => {
                    update(preview);
                    cancel();
                    toast('已载入备份记录');
                  }}
                >
                  确认恢复
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
