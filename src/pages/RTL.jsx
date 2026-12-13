import { useState, useMemo } from 'react';
import { ChevronRight, Lightbulb, Download, BookOpen, CodeXml, Play } from 'lucide-react';
import {
  Button,
  Heading,
  Note,
  Modal,
  SearchBox,
  Empty,
  Notice,
  Filter,
  useLab,
  download,
  pad,
} from '../components/common.jsx';
import { rtlTasks } from '../data/rtl.mjs';
import { chapters } from '../data/course.mjs';
import { Editor, Output, useSimulation } from '../components/Editor.jsx';
import { Wave } from '../components/Wave.jsx';
import { counterexample } from '../models/tutor.mjs';
import { makeBench } from '../models/hdl.mjs';
import { count } from '../models/progress.mjs';

const level = ['', '入门', '进阶', '挑战'];
export function RTLList() {
  const { profile: p } = useLab();
  const [unit, choose] = useState(0),
    [filter, s] = useState('all'),
    [query, setQ] = useState('');
  const rows = rtlTasks.filter(
    (q) =>
      (!unit || q.unit === unit) &&
      (filter === 'all' ||
        (filter === 'ok'
          ? p.passed[q.id]
          : filter === 'attempt'
            ? p.drafts[q.id] && !p.passed[q.id]
            : !p.passed[q.id])) &&
      [q.mod, q.title, q.desc].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
  );
  const next = rtlTasks.find((q) => !p.passed[q.id]);
  return (
    <div className="stack-lg">
      <Heading
        title="RTL 练习"
        desc={
          '已通过 ' +
          count(p.passed) +
          ' / ' +
          rtlTasks.length +
          ' 题 · 在本机编译 Verilog，检查每一组输入与输出。'
        }
      >
        <Button variant="outline" to="simulate" icon={CodeXml}>
          自由仿真
        </Button>
        {next && (
          <Button to={'rtl/' + next.id} icon={Play}>
            {next.id === 1 ? '从第一题开始' : '继续练习'}
          </Button>
        )}
      </Heading>
      <div className="between">
        <Filter
          items={[
            ['all', '全部'],
            ['todo', '待完成'],
            ['attempt', '进行中'],
            ['ok', '已通过'],
          ]}
          value={filter}
          onChange={s}
        />
        <div className="row">
          <select value={unit} aria-label="题目方向" onChange={(e) => choose(+e.target.value)}>
            <option value="0">所有方向</option>
            {chapters.slice(0, 6).map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <SearchBox value={query} onChange={setQ} placeholder="搜索题名、模块或信号…" />
        </div>
      </div>
      <section className="card problem-list">
        <div className="problem-row problem-head">
          <span>编号</span>
          <span>题目 / 模块</span>
          <span>方向</span>
          <span>难度</span>
          <span>测试组</span>
          <span>状态</span>
          <span />
        </div>
        {rows.map((q) => (
          <a className="problem-row" href={'#rtl/' + q.id} key={q.id}>
            <span className="mono muted">{pad(q.id)}</span>
            <div>
              <h3>{q.title}</h3>
              <small className="mono">{q.mod}</small>
            </div>
            <span>{chapters[q.unit - 1].title}</span>
            <span className={'tag ' + ['', 'ok', 'blue', 'hint'][q.level]}>{level[q.level]}</span>
            <span className="mono">{q.rows.length}</span>
            <span className={p.passed[q.id] ? 'good' : ''}>
              {p.passed[q.id]
                ? p.passed[q.id].independent
                  ? '独立通过'
                  : '辅助通过'
                : p.drafts[q.id]
                  ? '进行中'
                  : '未开始'}
            </span>
            <ChevronRight size={16} />
          </a>
        ))}
        {!rows.length && <Empty>当前条件下没有题目。</Empty>}
      </section>
      <small>
        使用 Icarus Verilog 的 WebAssembly 版本，支持常用 Verilog 和部分
        SystemVerilog。通过仅说明匹配给定测试集。题目与参考实现均在本地，适合自学。
      </small>
    </div>
  );
}
export function RTLProblem({ id }) {
  const { profile: p, put, toast, update } = useLab();
  const q = rtlTasks[id - 1],
    draft = p.drafts[id] || {},
    source = draft.source ?? q.starter,
    bench = useMemo(() => makeBench(q), [q]);
  const sim = useSimulation();
  const [hint, open] = useState(false),
    [solution, reveal] = useState(false);
  const change = (v) => {
    sim.clear();
    put('drafts', id, (d) => ({ ...d, source: v, at: Date.now() }));
  };
  function assist() {
    put('drafts', id, (d) => ({ ...d, assisted: true, source }));
  }
  async function run() {
    const r = await sim.simulate(source, bench, q);
    if (!r || r.stage === '停止') return;
    update((state) => {
      const prev = state.drafts[id],
        t = Date.now();
      const d = { ...prev, source, last: r.ok ? r.passed : 0, total: (prev?.total || 0) + 1, at: t };
      const failure = counterexample(q, r);
      if (r.pass) delete d.recheck;
      else
        d.recheck = failure
          ? { index: failure.index, inputs: failure.inputs }
          : { stage: r.stage || '采样' };
      const passed = { ...state.passed };
      if (r.pass)
        passed[id] = { at: t, independent: !!(passed[id]?.independent || !d.assisted), best: source };
      return { ...state, drafts: { ...state.drafts, [id]: d }, passed };
    });
    if (r.pass) toast('已通过 · ' + q.rows.length + ' 组采样');
  }
  return (
    <div className="stack">
      <div className="between">
        <div className="row">
          <a className="link" href="#rtl">
            全部编程题
          </a>
          <ChevronRight size={15} />
          <small>{chapters[q.unit - 1].title}</small>
        </div>
        <div className="row">
          <Note
            id={'rtl/' + id}
            title={q.title}
            summary={
              sim.result?.checks
                ? '通过 ' + sim.result.passed + '/' + q.rows.length + ' 组\n' + source
                : source
            }
          />
          <select
            value={id}
            aria-label="切换练习"
            onChange={(e) => (location.hash = 'rtl/' + e.target.value)}
          >
            {rtlTasks.map((x) => (
              <option value={x.id} key={x.id}>
                {pad(x.id)} {x.title}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="code-grid">
        <section className="card stack problem">
          <div className="between">
            <span className="eyebrow">RTL {pad(q.id)}</span>
            <div className="row">
              <span className={'tag ' + ['', 'ok', 'blue', 'hint'][q.level]}>{level[q.level]}</span>
              {p.passed[id] && (
                <span className="badge">{p.passed[id].independent ? '独立通过' : '辅助通过'}</span>
              )}
            </div>
          </div>
          <h1>{q.title}</h1>
          <p>{q.desc}</p>
          <div className="param-list">
            <div>
              <small>输入</small>
              <code>
                {q.clock ? 'clk, ' : ''}
                {q.inputs.map((s) => s.name + (s.width > 1 ? '[' + (s.width - 1) + ':0]' : '')).join(', ')}
              </code>
            </div>
            <div>
              <small>输出</small>
              <code>
                {q.outputs.map((s) => s.name + (s.width > 1 ? '[' + (s.width - 1) + ':0]' : '')).join(', ')}
              </code>
            </div>
          </div>
          <small>
            {q.clock ? '时钟上升沿后采样' : '组合逻辑'} · {q.rows.length} 组测试 · 已运行 {draft.total || 0}{' '}
            次
          </small>
          {q.wave && (
            <Wave
              rows={[
                ...q.inputs.map(({ name }, i) => [name, q.rows.map((r) => r.input[i])]),
                ['y', q.rows.map((r) => r.expected[0])],
              ]}
            />
          )}
          <div className="row">
            <Button
              icon={Lightbulb}
              variant="outline"
              className="sm"
              onClick={() => {
                if (!hint) assist();
                open(!hint);
              }}
            >
              {hint ? '收起提示' : '查看提示'}
            </Button>
            <Button
              variant="ghost"
              className="sm"
              onClick={() => {
                assist();
                reveal(true);
              }}
            >
              参考解法
            </Button>
          </div>
          {hint ? (
            <Notice kind="hint">{q.hint}</Notice>
          ) : (
            <small>
              {draft.assisted
                ? '已使用辅助，独立通过的历史记录会保留。'
                : '查看提示或解法后，本题通过记为辅助完成。'}
            </small>
          )}
        </section>
        <div className="stack-tight">
          <Editor
            q={q}
            source={source}
            bench={bench}
            onChange={change}
            sim={sim}
            onRun={run}
            reset={() => {
              change(q.starter);
              open(false);
            }}
          />
          <div className="between">
            <small>Icarus Verilog · 本机运行</small>
            <div className="row">
              <Button
                className="sm"
                icon={Download}
                variant="ghost"
                onClick={() => download(q.mod + '.v', source)}
              >
                设计 .v
              </Button>
              <Button
                className="sm"
                icon={Download}
                variant="ghost"
                onClick={() => download(q.mod + '_tb.sv', bench)}
              >
                自检测试台
              </Button>
              {p.passed[id]?.best && p.passed[id].best !== source && (
                <Button variant="outline" className="sm" onClick={() => change(p.passed[id].best)}>
                  恢复通过版
                </Button>
              )}
            </div>
          </div>
          {!sim.result && !sim.busy && draft.recheck && (
            <Notice kind="hint">
              {draft.recheck.index
                ? '上次运行在第 ' +
                  draft.recheck.index +
                  (q.clock ? ' 拍' : ' 组') +
                  ' 发现差异。输入 ' +
                  draft.recheck.inputs +
                  '。'
                : '上次运行停在' + draft.recheck.stage + '阶段。'}
              重新运行以核对当前代码。
            </Notice>
          )}
          {!sim.result && !sim.busy && !draft.recheck && (
            <Notice>
              {source === q.starter
                ? '初始代码故意保留了一处逻辑错误。先运行一次找反例，再修改并复测。'
                : '当前代码尚未在本页运行。修改后请重新测试，查看最新结果。'}
            </Notice>
          )}
        </div>
      </div>
      <Output q={q} r={sim.result} busy={sim.busy} />
      <div className="between">
        <Button variant="outline" to={'learn/' + q.unit} icon={BookOpen}>
          回看课程
        </Button>
        <div className="row">
          {id > 1 && (
            <Button variant="outline" to={'rtl/' + (id - 1)}>
              上一题
            </Button>
          )}
          <Button to={id === rtlTasks.length ? 'project' : 'rtl/' + (id + 1)}>
            {id === rtlTasks.length ? '进入结课项目' : '下一题'}
          </Button>
        </div>
      </div>
      {solution && (
        <Modal wide title="参考解法" onClose={() => reveal(false)}>
          <p>{q.explain}</p>
          <pre className="code">{q.answer}</pre>
          <Notice>可在编辑器中用自己的写法实现。载入解法会替换当前草稿。</Notice>
          <div className="row">
            <Button variant="outline" onClick={() => reveal(false)}>
              继续自己写
            </Button>
            <Button
              onClick={() => {
                change(q.answer);
                reveal(false);
              }}
            >
              载入解法
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
const freeExamples = [1, 6, 12, 15, 19].map((i) => rtlTasks[i - 1]);
function preset(q) {
  return { title: q.title, source: q.answer, bench: makeBench(q) };
}
export function Playground() {
  const { profile: p, set } = useLab(),
    sim = useSimulation();
  const data = p.playground || preset(freeExamples[1]),
    { source, bench } = data;
  const [replacing, ask] = useState(null);
  function save(obj) {
    sim.clear();
    set('playground', { ...data, ...obj });
  }
  return (
    <div className="stack">
      <Heading title="自由仿真" desc="编辑模块与测试台，在本机编译，查看控制台和 VCD 波形。">
        <select
          aria-label="载入仿真示例"
          value=""
          onChange={(e) => {
            if (e.target.value) ask(preset(rtlTasks[e.target.value - 1]));
          }}
        >
          <option value="">载入示例</option>
          {freeExamples.map((q) => (
            <option value={q.id} key={q.id}>
              {q.title}
            </option>
          ))}
        </select>
        <Note id="simulate" title="自由仿真" summary={(sim.result?.log || '').slice(0, 1000) || source} />
      </Heading>
      <div className="stack-tight">
        <Editor
          source={source}
          bench={bench}
          onChange={(source) => save({ source })}
          onBench={(bench) => save({ bench })}
          onRun={() => sim.simulate(source, bench)}
          sim={sim}
          reset={() => save(preset(freeExamples[1]))}
        />
        <div className="between">
          <small>工作区 · {data.title || '自定义'}</small>
          <div className="row">
            <Button variant="ghost" icon={Download} onClick={() => download('design.sv', source)}>
              设计文件
            </Button>
            <Button variant="ghost" icon={Download} onClick={() => download('tb.sv', bench)}>
              测试台
            </Button>
          </div>
        </div>
      </div>
      <Output r={sim.result} busy={sim.busy} />
      <div className="card stack-tight">
        <h3>记录波形</h3>
        <p className="sub">
          测试台中设置文件名为 dump.vcd。若顶层模块名不同，请把示例中的 tb
          换成自己的模块名。控制仿真时长，超过 8 秒会自动停止。
        </p>
        <pre className="code">
          {'initial begin\n  $dumpfile("dump.vcd");\n  $dumpvars(0, tb);\n  #200 $finish;\nend'}
        </pre>
        <small>
          支持常用的 Verilog 与部分
          SystemVerilog。文件系统只在单次仿真的内存中存在。浏览器版本有性能和输出大小限制。
        </small>
      </div>
      {replacing && (
        <Modal title="载入示例？" onClose={() => ask(null)}>
          <p>将以「{replacing.title}」替换工作区的设计和测试台。</p>
          <Button
            onClick={() => {
              save(replacing);
              ask(null);
            }}
          >
            载入示例
          </Button>
        </Modal>
      )}
    </div>
  );
}
