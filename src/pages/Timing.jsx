import { useState, useMemo } from 'react';
import {
  FileText,
  Download,
  ScanLine,
  FileCheck2,
  Undo2,
  Redo2,
  RotateCcw,
  Lightbulb,
  FileInput,
} from 'lucide-react';
import {
  Button,
  Heading,
  Note,
  Field,
  Notice,
  Filter,
  IB,
  Modal,
  useLab,
  pad,
  sign,
  download,
  FileButton,
} from '../components/common.jsx';
import { Metrics, Table, Controls, Bars } from '../components/Diagrams.jsx';
import { cases, evaluateCase, caseOptions, sampleReport } from '../data/cases.mjs';
import { ecoControls, n } from '../data/labs.mjs';
import { csv, groupPaths, stats, pathDiff, parseReport, round } from '../models/timing.mjs';
import { verifyValue } from '../models/exams.mjs';

export function Cases() {
  const { profile: p } = useLab();
  return (
    <div className="stack-lg">
      <Heading title="时序诊断台" desc="读报告，手算一条路径的余量，再尝试修复并核对所有视图。">
        <Button icon={FileInput} to="report" variant="outline">
          复核自己的报告
        </Button>
      </Heading>
      <div className="grid2">
        {cases.map((c) => {
          const r = evaluateCase(c, {}),
            history = p.cases[c.id];
          return (
            <a key={c.id} className="card stack clickable" href={'#case/' + c.id}>
              <div className="between">
                <span className="eyebrow">CASE {pad(c.id)}</span>
                <span className={'tag ' + (history?.passed ? 'ok' : '')}>
                  {history?.passed
                    ? '验收通过'
                    : history?.attempts
                      ? '已尝试'
                      : c.limit
                        ? '边界分析'
                        : '待诊断'}
                </span>
              </div>
              <div className="stack-xs">
                <h2>{c.title}</h2>
                <p className="sub">{c.short}</p>
              </div>
              <Bars bars={r.rows.map((row) => [row.end, row.slack])} />
              <div className="between">
                <small>
                  初始最差余量 {sign(r.worst)} ps · 电气违规 {r.electrical}
                </small>
                <span className="link">开始诊断</span>
              </div>
            </a>
          );
        })}
      </div>
      <Notice>
        本页的面积、负载和每项修改的影响是可复现的教学模型。工程报告复核页可以在本机读取实际的文本报告。
      </Notice>
    </div>
  );
}
export function CaseStudy({ id }) {
  const { profile: p, put, toast } = useLab(),
    c = cases[id - 1],
    record = p.cases[id] || {};
  const initial = { t: c.target, size: 0, buf: 0, wire: 0, skew: 0 };
  const [history, move] = useState({ past: [], v: record.plan || initial, future: [] }),
    v = history.v;
  const [choice, setChoice] = useState(record.diagnosed ? c.answer : null),
    [slack, type] = useState(record.diagnosed ? String(c.rows[c.focus][3]) : ''),
    [diag, feedback] = useState(record.diagnosed ? 'ok' : ''),
    [hint, hints] = useState(false),
    [out, result] = useState(''),
    [sol, solve] = useState(false);
  const base = evaluateCase(c, initial),
    focus = base.rows[c.focus],
    design = evaluateCase(c, v);
  const plans = useMemo(() => caseOptions(c), [c]),
    best = plans[0];
  const controls = [
    ...(c.limit ? [n('t', '实际周期', c.target, 800, 1050, 1, 'ps')] : []),
    ...ecoControls.slice(0, 3),
    n('skew', '时钟偏斜', 0, -100, 100, 5, 'ps'),
  ];
  const passed = design.pass && v.t === best.t;
  const current = [v.t, v.size, v.buf, v.wire, v.skew].join(' / ');
  function edit(next) {
    move({ past: [...history.past, v].slice(-80), v: next, future: [] });
    result('');
  }
  function diagnose() {
    const value = verifyValue(slack, focus.slack),
      ok = value && choice === c.answer;
    feedback(ok ? 'ok' : !value ? 'math' : 'idea');
    put('cases', id, (o) => ({
      ...o,
      attempts: (o?.attempts || 0) + 1,
      diagnosed: o?.diagnosed || ok,
      wrong: ok ? o?.wrong : { choice, value: slack },
      latest: Date.now(),
    }));
  }
  function submit() {
    if (diag !== 'ok') {
      result('请先完成第一步的余量计算与根因判断。');
      return;
    }
    if (!passed) {
      result(
        design.electrical
          ? '还有电气限制未满足，请看转换时间和负载。'
          : design.area > c.budget
            ? '面积已经超出预算。'
            : !design.pass
              ? '仍有负余量，回看红色的路径行。'
              : '当前方案虽可行，还可以缩短周期。',
      );
      return;
    }
    put('cases', id, (o) => ({ ...o, passed: true, plan: v, at: Date.now(), guided: o?.guided || sol }));
    result('ok');
    toast('案例已通过，当前方案已保存');
  }
  const columns = ['场景', '端点', '检查', 'Arrival', 'Required', '原余量', '新余量', '变化'];
  const comparison = base.rows.map((r, i) => [
    r.scenario,
    r.end,
    r.type,
    r.arrival,
    r.required,
    r.slack,
    design.rows[i].slack,
    design.rows[i].slack - r.slack,
  ]);
  return (
    <div className="stack-lg">
      <Heading eyebrow={'时序诊断 · CASE ' + pad(id)} title={c.title} desc={c.short}>
        <Note
          id={'case/' + id}
          title={c.title}
          summary={
            '周期 / 驱动 / 缓冲 / 布线 / 偏斜　' +
            current +
            '\n最差余量 ' +
            design.worst +
            ' ps，面积 ' +
            design.area +
            '，电气违规 ' +
            design.electrical
          }
        />
        <Button variant="outline" to="cases">
          案例目录
        </Button>
      </Heading>
      <div className="card stack">
        <div className="between">
          <h2>1　初始报告诊断</h2>
          <span className="badge">
            周期 {c.target} ps · 面积上限 {c.budget}
          </span>
        </div>
        <p>
          先看高亮的 {focus.scenario} · <code>{focus.end}</code>。计算这条 {focus.type}{' '}
          路径的初始余量，并判断整体问题。
        </p>
        <Table
          rows={[
            [...columns.slice(0, 6), '初始状态'],
            ...base.rows.map((r, i) => [
              r.scenario,
              r.end,
              r.type,
              r.arrival,
              r.required,
              i === c.focus && diag !== 'ok' ? '?' : sign(r.slack),
              r.slack < 0 ? '违例' : '满足',
            ]),
          ]}
          mark={(_, i) => (i === c.focus ? 'active' : '')}
        />
        <small>
          时间均为 ps。初始转换时间 {base.slew} ps，要求 ≤95 ps。负载 {base.cap} fF，要求 ≤34
          fF。负余量表示该路径未通过。
        </small>
        <div className="grid2">
          <Field label="高亮路径的原始余量（ps）">
            <input
              type="text"
              value={slack}
              placeholder="填有符号数值"
              onChange={(e) => {
                type(e.target.value);
                feedback('');
              }}
            />
          </Field>
          <Field label="根因判断">
            <select
              value={choice ?? ''}
              onChange={(e) => {
                setChoice(e.target.value === '' ? null : +e.target.value);
                feedback('');
              }}
            >
              <option value="">选择原因</option>
              {c.options.map((s, i) => (
                <option key={s} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="between">
          <Button icon={ScanLine} onClick={diagnose} disabled={!slack.trim() || choice === null}>
            检查诊断
          </Button>
          <small>可先试调参数。最终验收时需通过诊断。</small>
        </div>
        {diag && (
          <Notice kind={diag === 'ok' ? 'ok' : 'error'}>
            {diag === 'ok'
              ? c.reason
              : diag === 'math'
                ? focus.type === 'Hold'
                  ? '保持检查为到达减要求，留意正负号。'
                  : '建立检查为要求减到达，留意正负号。'
                : '数值正确。请再检查模式、所有余量和电气限制。'}
          </Notice>
        )}
      </div>
      <div className="between">
        <h2>2　修改与复核</h2>
        <Button variant="outline" icon={Lightbulb} onClick={() => hints(!hint)}>
          {hint ? '收起提示' : '给我提示'}
        </Button>
      </div>
      {hint && <Notice kind="hint">{c.hint}</Notice>}
      <div className="lab-layout">
        <aside className="card stack">
          <div className="between">
            <h3>ECO 参数</h3>
            <div className="row">
              <IB
                icon={Undo2}
                label="撤销"
                disabled={!history.past.length}
                onClick={() => {
                  move({
                    past: history.past.slice(0, -1),
                    v: history.past.at(-1),
                    future: [v, ...history.future],
                  });
                  result('');
                }}
              />
              <IB
                icon={Redo2}
                label="重做"
                disabled={!history.future.length}
                onClick={() => {
                  move({
                    past: [...history.past, v],
                    v: history.future[0],
                    future: history.future.slice(1),
                  });
                  result('');
                }}
              />
              <IB icon={RotateCcw} label="恢复基线" onClick={() => edit(initial)} />
            </div>
          </div>
          <Controls controls={controls} values={v} change={(k, value) => edit({ ...v, [k]: value })} />
          {record.plan && (
            <Button variant="outline" onClick={() => edit(record.plan)}>
              恢复已通过方案
            </Button>
          )}
        </aside>
        <section className="card stack">
          <Metrics
            items={[
              ['最差余量', design.worst + ' ps'],
              ['电气违规', design.electrical, design.electrical ? 'bad' : 'good'],
              ['面积', design.area + ' / ' + c.budget, design.area > c.budget ? 'bad' : 'good'],
            ]}
          />
          <Table
            rows={[
              [...columns.slice(1, 3), ...columns.slice(5)],
              ...comparison.map((row) => [...row.slice(1, 3), ...row.slice(5)]),
            ]}
            mark={(v) => (v[3] < 0 ? 'fail' : '')}
          />
          <div className="row">
            <span className={'tag ' + (design.slew > 95 ? 'error' : 'ok')}>转换 {design.slew} / 95 ps</span>
            <span className={'tag ' + (design.cap > 34 ? 'error' : 'ok')}>负载 {design.cap} / 34 fF</span>
          </div>
          {c.limit && (
            <Notice>
              原指标 800 ps。请找出可以通过全部检查的最小整数周期。当前对应 {round(1e6 / v.t)} MHz。
            </Notice>
          )}
          <details>
            <summary>查看每一步修改的影响</summary>
            <div className="stack-tight">
              <p className="sub">
                每增加一级驱动、一个缓冲、一级布线或 1 ps
                偏斜，对各余量的增量如下。功能建立同时加上周期增量。驱动、缓冲、布线的单位面积分别为
                2、1、2。
              </p>
              <Table
                rows={[
                  ['端点', '检查', '驱动', '缓冲', '布线', '偏斜'],
                  ...c.rows.map((row) => [...row.slice(1, 3), ...row.slice(4, 8)]),
                ]}
              />
              <small>转换增量 = −15 × 驱动 + 3 × 缓冲 − 10 × 布线。负载增量 = −2 × 驱动 − 9 × 布线。</small>
            </div>
          </details>
          <div className="between">
            <Button onClick={submit} icon={FileCheck2}>
              验收当前方案
            </Button>
            <Button
              variant="outline"
              icon={Download}
              onClick={() =>
                download(
                  'case-' + pad(id) + '.csv',
                  csv([columns, ...comparison]),
                  'text/csv;charset=utf-8',
                )
              }
            >
              导出 CSV
            </Button>
          </div>
          {out && (
            <Notice kind={out === 'ok' ? 'ok' : 'error'}>
              {out === 'ok'
                ? '诊断与约束都已通过。' +
                  (c.limit ? '已找到可行的最短整数周期。' : '可继续寻找面积更小或余量更大的设计。')
                : out}
            </Notice>
          )}
          <details
            onToggle={(e) => {
              if (e.currentTarget.open) solve(true);
            }}
          >
            <summary>{c.limit ? '边界分析与参考方案' : '查看可行方案推演'}</summary>
            <p className="sub">
              枚举 4 × 4 × 3 × 41 = 1,968 种离散设置。
              {c.limit
                ? '对每种满足保持和电气面积约束的设置，按功能建立缺口反推周期，再从所有结果取最小值。最短周期为 ' +
                  best.t +
                  ' ps，最高频率约 ' +
                  round(1e6 / best.t) +
                  ' MHz。'
                : '在目标周期下有 ' + plans.length + ' 种合格设置。'}
              参考配置采用驱动 {best.size}、缓冲 {best.buf}、布线 {best.wire}、偏斜 {sign(best.skew)}{' '}
              ps，面积 {best.area}，最差余量 {sign(best.worst)} ps。
            </p>
          </details>
        </section>
      </div>
      <div className="between">
        <Button variant="outline" to="report">
          时序报告复核
        </Button>
        <Button to={id === 6 ? 'project' : 'case/' + (id + 1)}>
          {id === 6 ? '进入结课项目' : '下一案例'}
        </Button>
      </div>
    </div>
  );
}
function ReportInput({ name, value, change }) {
  const [error, set] = useState('');
  return (
    <div className="stack-tight">
      <div className="between">
        <h3>{name}</h3>
        <FileButton
          label="打开报告"
          variant="outline"
          className="sm"
          max={3 * 1024 * 1024}
          accept=".txt,.rpt,.log,.sta"
          onFile={(t) => {
            set('');
            change(t);
          }}
          onError={set}
        />
      </div>
      <textarea
        className="mono report-input"
        aria-label={name}
        spellCheck="false"
        value={value}
        onChange={(e) => change(e.target.value)}
        placeholder={
          'Startpoint: A/Q\nEndpoint: B/D\nPath Type: max\n0.945 data arrival time\n0.930 data required time\n-0.015 slack (VIOLATED)'
        }
      />
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}
function Stats({ rows, title }) {
  const groups = new Map();
  for (const row of groupPaths(rows)) {
    const key = row.scenario + ' · ' + row.type;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row.slack);
  }
  return (
    <div className="stack-tight">
      <h3>{title}</h3>
      <Table
        rows={[
          ['视图', '端点', '违例', 'WNS', 'TNS', '最差'],
          ...[...groups].map(([k, v]) => {
            let r = stats(v);
            return [k, v.length, r.count, r.wns, r.tns, r.worst];
          }),
        ]}
      />
    </div>
  );
}
export function Report() {
  const [a, A] = useState(''),
    [b, B] = useState(''),
    [unit, U] = useState(1000),
    [filter, F] = useState('all'),
    [demo, ask] = useState(false);
  const pa = useMemo(() => parseReport(a, unit), [a, unit]),
    pb = useMemo(() => parseReport(b, unit), [b, unit]);
  const diff = useMemo(() => pathDiff(pa.rows, pb.rows), [pa, pb]),
    both = pa.rows.length > 0 && pb.rows.length > 0;
  const all = [...pa.rows, ...pb.rows],
    raw = [
      ...pa.rows.map((r) => ({ ...r, edition: '修改前' })),
      ...pb.rows.map((r) => ({ ...r, edition: '修改后' })),
    ];
  const count = diff.reduce((obj, r) => ({ ...obj, [r.state]: (obj[r.state] || 0) + 1 }), {});
  const head = ['场景', '检查', '端点', '修改前 / ps', '修改后 / ps', '变化 / ps', '状态'];
  const rows = diff
    .filter((r) => filter === 'all' || r.state === filter)
    .map((d) => [d.scenario, d.type, d.end, d.before ?? '—', d.after ?? '—', d.diff ?? '—', d.state]);
  const listing = [
    ['版本', '场景', '类型', '起点', '端点', '到达', '要求', '报告余量', '复算余量', '差值'],
    ...raw.map((r) => [
      r.edition,
      r.scenario,
      r.type,
      r.start || '—',
      r.end,
      r.arrival ?? '—',
      r.required ?? '—',
      r.slack,
      r.calc ?? '—',
      r.calc === null ? '—' : round(r.calc - r.slack, 6),
    ]),
  ];
  function sample() {
    U(1000);
    A(sampleReport());
    B(sampleReport(true));
    F('all');
    ask(false);
  }
  const skipped = pa.skipped.length + pb.skipped.length;
  return (
    <div className="stack-lg">
      <Heading
        title="时序报告复核"
        desc="在本机粘贴或导入 OpenSTA 风格的完整路径文本，比较 ECO 前后的端点变化。"
      >
        <Button variant="outline" icon={FileText} onClick={() => (a || b ? ask(true) : sample())}>
          载入示例报告
        </Button>
      </Heading>
      <div className="card stack">
        <div className="between">
          <div className="row">
            <b>输入单位</b>
            <Filter
              items={[
                [1000, 'ns'],
                [1, 'ps'],
              ]}
              value={unit}
              onChange={U}
            />
          </div>
          <small>结果统一为 ps · 仅本页临时处理，离开后清除</small>
        </div>
        <div className="grid2">
          <ReportInput
            name="修改前"
            value={a}
            change={(v) => {
              A(v);
              F('all');
            }}
          />
          <ReportInput
            name="修改后"
            value={b}
            change={(v) => {
              B(v);
              F('all');
            }}
          />
        </div>
        <details>
          <summary>支持的文本格式与统计口径</summary>
          <p className="sub">
            每段至少需要 Endpoint、Path Type（max/min 或 Setup/Hold）和数值 slack，可选
            Scenario、Corner、View、Startpoint、data arrival time 和 data required time。示例使用
            ns。只有成对出现的到达与要求时间才复算。未标注场景时，请确保文件只包含一个视图。
          </p>
          <p className="sub">
            相同场景、检查类型与端点只取最小报告余量。WNS 截断到非正，TNS
            累加各违例端点的负值。只比较两份报告共同出现的端点，缺失项单列。报告被截断时，这些数值不能代表全芯片。
          </p>
        </details>
        {(a && !pa.rows.length) || (b && !pb.rows.length) || skipped > 0 ? (
          <Notice kind="hint">
            {[
              a && !pa.rows.length ? '修改前未识别有效路径。' : '',
              b && !pb.rows.length ? '修改后未识别有效路径。' : '',
              skipped ? '跳过 ' + skipped + ' 个字段不全的记录。' : '',
            ].join('')}
            请检查报告格式或载入示例。
          </Notice>
        ) : null}
      </div>
      {!!all.length && (
        <div className="card stack">
          <div className="between">
            <h2>报告样本统计</h2>
            <small>
              识别路径 {pa.rows.length} / {pb.rows.length} 条（前 / 后）
            </small>
          </div>
          {pa.rows.length > 0 && <Stats rows={pa.rows} title="修改前" />}
          {pb.rows.length > 0 && <Stats rows={pb.rows} title="修改后" />}
          <small>同视图同端点已去重。Setup 与 Hold 分开统计，仅代表文本中列出的路径。</small>
        </div>
      )}
      {both && (
        <div className="card stack">
          <div className="between">
            <h2>变化对照</h2>
            <Button
              icon={Download}
              variant="outline"
              onClick={() => download('timing-diff.csv', csv([head, ...rows]), 'text/csv;charset=utf-8')}
            >
              导出对比 CSV
            </Button>
          </div>
          <Filter
            items={[
              ['all', '全部 ' + diff.length],
              ...Object.entries(count).map(([k, n]) => [k, k + ' ' + n]),
            ]}
            value={filter}
            onChange={F}
          />
          <Table
            rows={[head, ...rows.slice(0, 400)]}
            mark={(row) =>
              row[6] === '已修复' ? 'active' : ['新增违例', '退化'].includes(row[6]) ? 'fail' : ''
            }
          />
          {rows.length > 400 && <small>页面预览前 400 行，导出包含所有筛选结果。</small>}
        </div>
      )}
      {!!all.length && (
        <div className="card stack">
          <div className="between">
            <h2>逐条复算</h2>
            <Button
              variant="outline"
              icon={Download}
              onClick={() => download('timing-paths.csv', csv(listing), 'text/csv;charset=utf-8')}
            >
              导出明细 CSV
            </Button>
          </div>
          <p className="sub">
            Setup 为要求减到达，Hold 为到达减要求。差值为复算减报告，显示精度或报告字段不完整时可能有偏差。
          </p>
          <Table
            rows={listing.slice(0, 401)}
            mark={(r) => (typeof r[9] === 'number' && Math.abs(r[9]) > 0.001 ? 'fail' : '')}
          />
          {listing.length > 401 && <small>仅预览前 400 行，CSV 包含完整结果。</small>}
        </div>
      )}
      {demo && (
        <Modal title="用示例替换当前文本？" onClose={() => ask(false)}>
          <p>现有报告内容不会保留。示例报告使用 ns。</p>
          <div className="row">
            <Button
              onClick={() => {
                U(1000);
                sample();
              }}
            >
              替换
            </Button>
            <Button variant="outline" onClick={() => ask(false)}>
              取消
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
