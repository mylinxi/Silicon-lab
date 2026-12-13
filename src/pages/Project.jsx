import { useState, useMemo } from 'react';
import { ClipboardCheck, Download, FileText, CheckCircle2, Lightbulb, Target } from 'lucide-react';
import {
  Button,
  Field,
  Heading,
  Note,
  Notice,
  useLab,
  pad,
  today,
  download,
  Meter,
} from '../components/common.jsx';
import { Wave } from '../components/Wave.jsx';
import { Metrics, Table, Controls } from '../components/Diagrams.jsx';
import { RunButton, useSimulation, Output } from '../components/Editor.jsx';
import { accControl, acc8 } from '../data/rtl.mjs';
import { formatModule, makeBench } from '../models/hdl.mjs';
import { accChoices, accTiming } from '../models/timing.mjs';
import { n, choose } from '../data/labs.mjs';
const keys = ['zero', 'load', 'clamp', 'hold'];
const initial = { zero: 'rst', load: 'en', clamp: 'sat_mode & carry', hold: '~en' };
const solved = {
  zero: 'rst | clear',
  load: '~zero & en & ~clamp',
  clamp: '~zero & en & sat_mode & carry',
  hold: '~zero & ~en',
};
export const controlSource = (expressions) =>
  formatModule(accControl, keys.map((k) => 'assign ' + k + ' = ' + expressions[k] + ';').join('\n'));
const projectSteps = ['RTL 控制', '逐拍验证', '故障定位', 'ECO 签核'];
const ecoSettings = [
  n('size', '驱动升级', 0, 0, 3),
  n('buf', '延迟缓冲数', 0, 0, 2),
  choose('wire', '缩短布线', 0, ['否', '是']),
  choose('late', '捕获时钟延后 15 ps', 0, ['否', '是']),
];
const report = (p, pr, code, res) =>
  [
    '# ACC8+ 饱和累加器 · 结课项目',
    '',
    today(),
    '',
    '## 设计规格',
    '',
    '8 位无符号，同步复位。rst 和 clear 优先，其次是使能，再根据模式选择饱和或模 256 回卷。',
    '',
    '## 验收记录',
    '',
    '- 控制组合验证　' + (pr.control ? '32/32' : '未通过或已修改'),
    '- 完整模块　' + (pr.integrated ? '88/88' : '未通过或已修改'),
    '- 波形诊断　' + (pr.debug ? '通过' : '待完成'),
    '- 教学 ECO　' + (pr.signed && res.pass ? '通过' : '待完成'),
    '- 提示或解法　' + (pr.helped ? '已使用' : '未使用'),
    '',
    '## 最终配置',
    '',
    '驱动升级 ' +
      res.size +
      '，缓冲 ' +
      res.buf +
      '，布线优化 ' +
      res.wire +
      '，偏斜 ' +
      res.late * 15 +
      ' ps。',
    '',
    '| 指标 | 当前值 | 限制 |',
    '|---|---|---|',
    '| Setup | ' + res.setup + ' ps | ≥ 0 ps |',
    '| Hold | ' + res.hold + ' ps | ≥ 0 ps |',
    '| Slew | ' + res.slew + ' ps | ≤ 85 ps |',
    '| 负载 | ' + res.cap + ' fF | ≤ 29 fF |',
    '| 增量面积 | ' + res.area + ' | ≤ 10 |',
    '',
    '## 控制逻辑及数据通路',
    '',
    '~~~systemverilog',
    code,
    '~~~',
    '',
    '## 项目笔记',
    '',
    p.notes.project?.text || '尚无笔记。',
    '',
    '功能结果来自教学测试集。物理参数采用简化方程，未进行实际工艺综合、寄生提取或制造签核。',
  ].join('\n');
export function Project() {
  const { profile: p, set, toast } = useLab(),
    pr = p.project;
  const [step, move] = useState(() => (!pr.control ? 0 : !pr.integrated ? 1 : !pr.debug ? 2 : 3));
  const [msg, tell] = useState(''),
    [explain, reveal] = useState(false),
    [num, type] = useState(''),
    [choice, pick] = useState(-1);
  const control = useSimulation(),
    whole = useSimulation(),
    broken = useSimulation();
  const setP = (obj) => set('project', (prev) => ({ ...prev, ...obj }));
  const expr = pr.expr || initial,
    code = controlSource(expr),
    joint = code + '\n' + acc8.answer;
  const singleBench = useMemo(() => makeBench(accControl), []),
    wholeBench = useMemo(() => makeBench(acc8), []);
  const values = pr.design || { size: 0, wire: 0, buf: 0, late: 0 },
    r = accTiming(values);
  const flags = [pr.control, pr.integrated, pr.debug, pr.signed],
    count = flags.filter(Boolean).length;
  function edit(v) {
    setP({ expr: v, control: false, integrated: false, signed: false });
    control.clear();
    whole.clear();
    tell('');
  }
  function open(i) {
    tell('');
    move(i);
  }
  async function runControl() {
    const valid = /^[a-zA-Z0-9_ \t'&|~^()!?:=<>+*-]{1,260}$/;
    if (keys.some((k) => !valid.test(expr[k]))) {
      tell('每栏只填写一条表达式，无需写 assign 或分号。');
      return;
    }
    tell('');
    const res = await control.simulate(code, singleBench, accControl);
    if (!res || res.stage === '停止') return;
    if (res.pass) {
      setP({ control: true });
      toast('32 组控制向量全部通过');
    } else setP({ control: false, integrated: false, signed: false });
  }
  async function runIntegrated() {
    const res = await whole.simulate(joint, wholeBench, acc8);
    if (!res || res.stage === '停止') return;
    if (res.pass) {
      setP({ integrated: true });
      toast('完整模块逐拍验证通过');
    } else setP({ integrated: false, signed: false });
  }
  async function runBroken() {
    const rows = acc8.rows.slice(0, 7);
    const brokenSrc = controlSource({ ...solved, clamp: "1'b0" }) + '\n' + acc8.answer;
    await broken.simulate(brokenSrc, makeBench(acc8, rows), acc8, rows);
    tell('');
  }
  const dbg = broken.result?.checks;
  function diagnose() {
    if (!dbg) return;
    if (+num === broken.result.first + 1 && choice === 1) {
      setP({ debug: true });
      tell('ok');
    } else
      tell(
        +num !== broken.result.first + 1
          ? '对照两行 q，找到首次不一致的采样序号，从 1 开始计数。'
          : '拍数正确。留意 en、sat_mode 以及和是否跨过 255。',
      );
  }
  function signoff() {
    if (!pr.control || !pr.integrated || !pr.debug) {
      tell('请先通过前三步，再进行最终验收。');
      return;
    }
    if (!r.pass) {
      tell('还有指标未满足，请逐项检查红色行。');
      return;
    }
    setP({ signed: true, saved: values, at: Date.now() });
    tell('ok');
    toast('恭喜，结课项目已通过！');
  }
  return (
    <div className="stack-lg">
      <Heading
        title="ACC8+ 饱和累加器"
        eyebrow="结课项目"
        desc="完成控制逻辑，验证累加器，定位一段故障波形，并找出满足时序与电气要求的方案。"
      >
        <Note
          id="project"
          title="ACC8+ 设计项目"
          summary={'Setup ' + r.setup + ' ps，Hold ' + r.hold + ' ps，面积增量 ' + r.area + '\n' + code}
        />
      </Heading>
      <div className="project-steps">
        {projectSteps.map((name, i) => (
          <button
            key={i}
            className={step === i ? 'active' : ''}
            onClick={() => open(i)}
            aria-pressed={step === i}
          >
            <span className="mono">{flags[i] ? <CheckCircle2 size={18} /> : pad(i + 1)}</span>
            {name}
          </button>
        ))}
      </div>
      {step === 0 && (
        <>
          <div className="split">
            <section className="card stack">
              <div className="between">
                <h2>写出四条互斥的控制表达式</h2>
                <span className={pr.control ? 'badge' : 'tag'}>
                  {pr.control ? '32 / 32 已通过' : '32 组输入组合'}
                </span>
              </div>
              <p>
                模块输入为 rst、clear、en、sat_mode 和 carry。优先级从上到下。每组输入必须恰好选中一项。
              </p>
              <Table
                rows={[
                  ['优先级', '条件', '应置 1 的输出'],
                  [1, '复位或清零', 'zero'],
                  [2, '未使能', 'hold'],
                  [3, '饱和模式且有进位', 'clamp'],
                  [4, '其余情况', 'load'],
                ]}
              />
              <div className="control-code">
                {keys.map((k) => (
                  <label key={k}>
                    <code>assign {k}</code>
                    <span>=</span>
                    <input
                      aria-label={'表达式 ' + k}
                      value={expr[k]}
                      maxLength={260}
                      autoCapitalize="none"
                      spellCheck="false"
                      onChange={(e) => edit({ ...expr, [k]: e.target.value })}
                    />
                    <span>;</span>
                  </label>
                ))}
              </div>
              <small>
                只需填写等号右侧的 Verilog
                表达式，可以引用其他已定义的控制信号，避免组合反馈。初始表达式有错。
              </small>
              <div className="between">
                <RunButton sim={control} label="验证 32 种组合" onRun={runControl} />
                <Button
                  variant="outline"
                  icon={Lightbulb}
                  onClick={() => {
                    reveal(!explain);
                    setP({ helped: true });
                  }}
                >
                  {explain ? '收起推导' : '查看推导'}
                </Button>
              </div>
              {msg && <Notice kind="error">{msg}</Notice>}
              {explain && (
                <div className="stack-tight">
                  <Notice kind="hint">
                    {accControl.hint} hold 在非清零且未使能时有效。load 排除清零、保持和钳位。
                  </Notice>
                  <details>
                    <summary>展开参考实现</summary>
                    <pre className="code">{controlSource(solved)}</pre>
                    <Button variant="outline" onClick={() => edit(solved)}>
                      载入参考表达式
                    </Button>
                  </details>
                </div>
              )}
            </section>
            <div className="card stack">
              <h3>从一拍开始思考</h3>
              <p className="sub">当前 q=250，d=8，en=1。9 位和为 258，最高位 carry 为 1。</p>
              <div className="flat stack-xs">
                <b>普通模式</b>
                <span className="mono">258 mod 256 = 2</span>
              </div>
              <div className="flat stack-xs">
                <b>饱和模式</b>
                <span className="mono">min(258, 255) = 255</span>
              </div>
              <p className="sub">
                若同拍 rst=1，无论 en 和 carry 如何，q 都要清零。先试着分析这组输入能排除哪些表达式。
              </p>
              <a className="link" href="#rtl/10">
                先练习饱和加法器
              </a>
            </div>
          </div>
          <Output q={accControl} r={control.result} busy={control.busy} />
        </>
      )}
      {step === 1 && (
        <>
          <div className="card stack">
            <div className="between">
              <h2>接入 8 位寄存器与 9 位加法器</h2>
              <span className="tag">{acc8.rows.length} 拍</span>
            </div>
            <p>
              把你刚才写的控制器连接到数据通路。同步复位后，比较饱和边界、使能停顿、清零和回卷。测试台在每个上升沿后
              1 ns 采样。
            </p>
            <pre className="code logs">{joint}</pre>
            {!pr.control && (
              <Notice kind="hint">
                控制器还未全部通过。请先完成 32 种输入组合验证。{' '}
                <button className="text-btn" onClick={() => open(0)}>
                  返回控制器
                </button>
              </Notice>
            )}
            <div className="between">
              <RunButton sim={whole} label="运行逐拍验证" disabled={!pr.control} onRun={runIntegrated} />
              <Button icon={Download} variant="outline" onClick={() => download('acc8.sv', joint)}>
                下载当前模块
              </Button>
            </div>
            {pr.integrated && !whole.result && <Notice kind="ok">当前设计已通过完整的 88 拍验证。</Notice>}
          </div>
          <Output q={acc8} r={whole.result} busy={whole.busy} />
        </>
      )}
      {step === 2 && (
        <section className="card stack">
          <h2>哪一拍最先偏离规格？</h2>
          <p>
            这里提供一份独立的故障样机。它不会改动你的设计。运行 7 拍后，找出首个错误输出以及最可能的原因。
          </p>
          <div>
            <RunButton sim={broken} onRun={runBroken} label="运行故障样机" />
          </div>
          {broken.result && !dbg && <Notice kind="error">{broken.result.errors}</Notice>}
          {dbg && (
            <>
              <Wave
                rows={[
                  ...acc8.inputs.map((s, i) => [s.name, dbg.map((v) => v.input[i])]),
                  ['期望 q', dbg.map((v) => v.expected[0]), '#8de5ae'],
                  ['样机 q', dbg.map((v) => v.got[0]), '#ffb77e'],
                ]}
                format="dec"
                stepLabel="拍"
              />
              <div className="grid2">
                <Field label="首个错误拍">
                  <input
                    aria-label="首个错误拍"
                    type="number"
                    min="1"
                    max="7"
                    value={num}
                    onChange={(e) => type(e.target.value)}
                  />
                </Field>
                <Field label="根因">
                  <select value={choice} onChange={(e) => pick(+e.target.value)}>
                    <option value="-1">选择原因</option>
                    {['复位没有清零', '饱和控制失效，结果回卷', '使能为零时写入新值', '数据总是迟一拍'].map(
                      (n, i) => (
                        <option key={i} value={i}>
                          {n}
                        </option>
                      ),
                    )}
                  </select>
                </Field>
              </div>
              <div>
                <Button icon={Target} disabled={choice < 0 || !num} onClick={diagnose}>
                  提交诊断
                </Button>
              </div>
            </>
          )}
          {msg && (
            <Notice kind={msg === 'ok' ? 'ok' : 'error'}>
              {msg === 'ok'
                ? '第 4 拍的 255 + 1 应钳位到 255，样机却得到 0。对照第 6 拍，普通模式才允许回卷。'
                : msg}
            </Notice>
          )}
          {pr.debug && !msg && <Notice kind="ok">已正确诊断故障样机。</Notice>}
        </section>
      )}
      {step === 3 && (
        <>
          <div className="lab-layout">
            <section className="card stack">
              <h3>选择 ECO 方案</h3>
              <Controls
                controls={ecoSettings}
                values={values}
                change={(k, v) => {
                  tell('');
                  setP({ design: { ...values, [k]: v }, signed: false });
                }}
              />
              {pr.saved && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setP({ design: pr.saved, signed: !!pr.control && !!pr.integrated && !!pr.debug });
                    tell('');
                  }}
                >
                  恢复通过方案
                </Button>
              )}
              <small>4 × 3 × 2 × 2 = {accChoices.length} 种组合。每项约束都要通过。</small>
            </section>
            <section className="card stack">
              <h2>在面积预算内完成签核</h2>
              <Metrics
                items={[
                  ['建立', r.setup + ' ps', r.setup < 0 ? 'bad' : 'good'],
                  ['保持', r.hold + ' ps', r.hold < 0 ? 'bad' : 'good'],
                  ['面积', r.area + ' / 10', r.area > 10 ? 'bad' : 'good'],
                ]}
              />
              <Table
                rows={[
                  ['检查', '当前值', '要求', '状态'],
                  ...[
                    ['建立余量', r.setup + ' ps', '≥ 0 ps', r.setup >= 0],
                    ['保持余量', r.hold + ' ps', '≥ 0 ps', r.hold >= 0],
                    ['输出转换', r.slew + ' ps', '≤ 85 ps', r.slew <= 85],
                    ['负载电容', r.cap + ' fF', '≤ 29 fF', r.cap <= 29],
                    ['面积增量', r.area, '≤ 10', r.area <= 10],
                  ].map(([a, b, c, d]) => [a, b, c, d ? '通过' : '未通过']),
                ]}
                mark={(row) => (row[3] === '未通过' ? 'fail' : '')}
              />
              <details>
                <summary>查看教学模型的计算式</summary>
                <pre className="equation">
                  {
                    'X = 驱动，B = 缓冲，R = 布线，K = 偏斜开关\nSetup = −86 + 32X − 10B + 27R + 15K\nHold  = −12 − 7X + 26B − 4R − 15K\nSlew  = 125 − 15X − 22R + 2B\nCap   = 44 − 5X − 9R\nArea  = 2X + B + 2R + K'
                  }
                </pre>
              </details>
              <Button onClick={signoff} icon={ClipboardCheck}>
                最终验收
              </Button>
              {(msg || pr.signed) && (
                <Notice kind={pr.signed ? 'ok' : 'error'}>
                  {pr.signed
                    ? '项目通过。当前方案的最差余量是 ' + r.margin + ' ps，可下载设计、测试台和项目报告。'
                    : msg}
                </Notice>
              )}
              <small>这是固定条件的教学模型。每次更改表达式都需要重新执行控制和整机验证。</small>
            </section>
          </div>
        </>
      )}
      <div className="card stack">
        <div className="between">
          <h3>项目文件　{count} / 4 步通过</h3>
          <div className="row">
            <Button
              className="sm"
              variant="outline"
              icon={Download}
              onClick={() => download('acc8.sv', joint)}
            >
              设计 .sv
            </Button>
            <Button
              className="sm"
              variant="outline"
              icon={Download}
              onClick={() => download('acc8_tb.sv', wholeBench)}
            >
              自检测试台
            </Button>
            <Button
              className="sm"
              variant="outline"
              icon={FileText}
              onClick={() => download('acc8-report.md', report(p, pr, joint, r))}
            >
              项目报告
            </Button>
          </div>
        </div>
        <Meter v={count} max={4} />
        <small>
          可随时下载当前版本。自检测试台顶层为 tb，与设计文件一起编译。
          {!pr.integrated ? '当前设计尚未完成整机验证。' : ''}
        </small>
      </div>
      <div className="between">
        <Button variant="outline" to="learn/10">
          回到签核章节
        </Button>
        {step < 3 ? (
          <Button
            onClick={() => {
              open(step + 1);
              window.scrollTo(0, 0);
            }}
          >
            下一步 · {projectSteps[step + 1]}
          </Button>
        ) : (
          <Button to="records">查看学习记录</Button>
        )}
      </div>
    </div>
  );
}
