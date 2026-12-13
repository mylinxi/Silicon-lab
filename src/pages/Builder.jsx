import { useState, useMemo } from 'react';
import { Plus, Download, Undo2, Redo2, Trash2 } from 'lucide-react';
import {
  Button,
  IB,
  Field,
  Heading,
  Note,
  Notice,
  Filter,
  useLab,
  download,
} from '../components/common.jsx';
import { Table, GateSymbol } from '../components/Diagrams.jsx';
import { useSimulation, Output, RunButton } from '../components/Editor.jsx';
import { range, round } from '../models/timing.mjs';
import {
  compute,
  truthTable,
  schedule,
  terminal,
  kinds,
  presetCircuits,
  circuitCode,
  pulseBench,
  removeNode,
} from '../models/circuit.mjs';
import { binary } from '../models/hdl.mjs';
import { readVCD } from '../models/vcd.mjs';
const labels = range(8).map((i) => binary(i, 3));
function Net({ c, n, source, select, connect, input }) {
  const graph = schedule(c),
    v = compute(c, c.from),
    [x, y] = [graph.width - 48, graph.height / 2],
    color = (k) => (v[k] ? '#87f6ba' : '#6c919c');
  const wire = (a, tx, ty, offset, key) => {
    const p = graph.nodes[a],
      sx = p.x + (a < 3 ? 22 : 32),
      sy = p.y,
      mx = sx + Math.min(60, (tx - sx) / 2) + offset;
    const channel = graph.height - 10 - (a % 5) * 4;
    const path =
      tx - sx > 150
        ? 'M' +
          sx +
          ' ' +
          sy +
          'H' +
          (sx + 17 + offset) +
          'V' +
          channel +
          'H' +
          (tx - 17 + offset) +
          'V' +
          ty +
          'H' +
          tx
        : 'M' + sx + ' ' + sy + 'H' + mx + 'V' + ty + 'H' + tx;
    return (
      <g key={key}>
        <path d={path} fill="none" stroke="#102e35" strokeWidth="5" />
        <path
          d={path}
          fill="none"
          stroke={source === a ? '#ffe0a2' : color(a)}
          strokeWidth={source === a ? 3.4 : 2.3}
          strokeLinejoin="round"
        />
      </g>
    );
  };
  return (
    <div className="diagram net">
      <svg
        role="img"
        aria-label="组合逻辑电路，点输出选择源，点输入端接线"
        viewBox={'0 0 ' + graph.width + ' ' + graph.height}
        style={{ minWidth: graph.width * 0.93 }}
      >
        {c.nodes.map(([op, a, b], i) => {
          const { x, y } = graph.nodes[i + 3];
          return (
            <g key={i}>
              {wire(a, x - 35, y - (op === 6 ? 0 : 14), -5, 'a')}
              {op !== 6 && wire(b, x - 35, y + 14, 7, 'b')}
            </g>
          );
        })}
        {wire(c.out, x - 23, y, 0, 'y')}
        {graph.nodes.map(({ id, x, y }) => {
          const g = c.nodes[id - 3],
            picked = source === id;
          return (
            <g key={id}>
              {!g ? (
                <g onClick={() => input(id)} className="pick">
                  <rect
                    x={x - 30}
                    y={y - 21}
                    width="57"
                    height="42"
                    rx="9"
                    stroke={color(id)}
                    fill={v[id] ? '#155842' : '#163b43'}
                  />
                  <text x={x - 1} y={y + 5} textAnchor="middle" fill="#ecfff7">
                    {terminal(id)} {v[id]}
                  </text>
                </g>
              ) : (
                <>
                  <g className="pick" onClick={() => select(id - 3)}>
                    <GateSymbol x={x} y={y} op={g[0]} value={v[id]} scale={0.69} />
                    <text x={x} y={y - 39} textAnchor="middle" fill="#d8edf5" fontSize="14">
                      {terminal(id)} · {kinds[g[0]]}
                    </text>
                    <text
                      x={x}
                      y={y + 46}
                      textAnchor="middle"
                      fontSize="13"
                      fill={n === id - 3 ? '#ffd29a' : '#9cbdbd'}
                    >
                      {g[3]} ns
                    </text>
                  </g>
                  {range(g[0] === 6 ? 1 : 2).map((j) => (
                    <g key={j} className="pick" onClick={() => connect(id - 3, j + 1)}>
                      <circle
                        cx={x - 35}
                        cy={y + (g[0] === 6 ? 0 : j ? 14 : -14)}
                        r="7.5"
                        fill={source != null && source < id ? '#ffcf86' : '#102a32'}
                        stroke={color(g[j + 1])}
                        strokeWidth="2"
                      >
                        <title>输入 {j + 1}</title>
                      </circle>
                    </g>
                  ))}
                </>
              )}
              <circle
                className="pick"
                onClick={() => connect(id, -1)}
                cx={x + (g ? 38 : 28)}
                cy={y}
                r="7.5"
                fill={picked ? '#ffcf86' : color(id)}
                stroke="#112f36"
                strokeWidth="1.5"
              >
                <title>选择 {terminal(id)} 接线</title>
              </circle>
            </g>
          );
        })}
        <g className="pick" onClick={() => connect(-1, 0)}>
          <rect
            x={x - 25}
            y={y - 22}
            width="55"
            height="44"
            rx="10"
            stroke={color(c.out)}
            strokeWidth="2"
            fill="#12383e"
          />
          <text x={x + 3} y={y + 6} textAnchor="middle" fill="#defff9">
            Y {v[c.out]}
          </text>
        </g>
      </svg>
    </div>
  );
}
export function Builder() {
  const { profile, set, toast } = useLab(),
    sim = useSimulation();
  const c = profile.gateDraft || presetCircuits[0];
  const [back, undo] = useState([]),
    [forward, redo] = useState([]),
    [source, pick] = useState(null),
    [selected, select] = useState(0),
    [tab, view] = useState('table');
  const rows = truthTable(c),
    y = rows[c.from].at(-1),
    z = rows[c.to].at(-1),
    net = circuitCode(c),
    delayed = circuitCode(c, true),
    bench = pulseBench(c);
  const put = (v) => {
    set('gateDraft', v);
    pick(null);
    sim.clear();
  };
  const change = (v) => {
    undo((prev) => [...prev, c].slice(-70));
    redo([]);
    put({ ...c, ...v });
  };
  function node(i, j, value) {
    const a = c.nodes.map((g) => g.slice());
    a[i][j] = value;
    change({ nodes: a });
    select(i);
  }
  function connect(i, j) {
    if (j === -1) {
      pick(source === i ? null : i);
      return;
    }
    if (source === null) {
      toast('请先点选任意输出端的小圆点');
      return;
    }
    if (i === -1) {
      change({ out: source });
      return;
    }
    if (source >= i + 3) {
      toast('仅允许连接到后面的门，避免组合环路');
      return;
    }
    node(i, j, source);
  }
  const wait = 5 + c.nodes.reduce((a, g) => a + g[3], 0);
  const hz = useMemo(() => {
    if (!sim.result?.vcd) return null;
    const { signals } = readVCD(sim.result.vcd);
    const tr = signals.find((s) => s.name === 'Y')?.values.filter(([t]) => t >= wait * 1000) || [];
    return tr;
  }, [sim.result]);
  return (
    <div className="stack">
      <Heading
        title="自由搭建电路"
        desc="三个输入，一路输出。连接逻辑门，查看真值表，加入门延迟再观察毛刺。"
      >
        <Note id="builder" title="电路搭建" summary={net} />
      </Heading>
      <div className="between">
        <div className="row">
          <select
            aria-label="载入示例电路"
            value=""
            onChange={(e) => {
              if (e.target.value !== '') change(presetCircuits[e.target.value]);
            }}
          >
            <option value="">载入示例</option>
            {presetCircuits.map((s, i) => (
              <option key={i} value={i}>
                {s.name}
              </option>
            ))}
          </select>
          <Button
            icon={Plus}
            variant="outline"
            disabled={c.nodes.length >= 10}
            onClick={() => {
              select(c.nodes.length);
              change({ nodes: [...c.nodes, [0, c.out, 1, 1]], out: c.nodes.length + 3 });
            }}
          >
            添加逻辑门
          </Button>
          <IB
            icon={Undo2}
            label="撤销"
            disabled={!back.length}
            onClick={() => {
              redo([c, ...forward]);
              put(back.at(-1));
              undo(back.slice(0, -1));
            }}
          />
          <IB
            icon={Redo2}
            label="重做"
            disabled={!forward.length}
            onClick={() => {
              undo([...back, c]);
              put(forward[0]);
              redo(forward.slice(1));
            }}
          />
        </div>
        <Button icon={Download} onClick={() => download('logic_net.v', net)}>
          导出 Verilog
        </Button>
      </div>
      <section className="card stack">
        <div className="between">
          <div className="row">
            <h3>输入 ABC</h3>
            {['A', 'B', 'C'].map((l, i) => (
              <button
                className={'wire-switch ' + (c.from & (4 >> i) ? 'on' : '')}
                onClick={() => change({ from: c.from ^ (4 >> i) })}
                key={l}
              >
                {l} = {(c.from >> (2 - i)) & 1}
              </button>
            ))}
          </div>
          <div className="row">
            <span>输出 Y</span>
            <select value={c.out} aria-label="输出连线" onChange={(e) => change({ out: +e.target.value })}>
              {range(c.nodes.length + 3).map((i) => (
                <option value={i} key={i}>
                  {terminal(i)}
                </option>
              ))}
            </select>
            <b className="badge mono">{y}</b>
          </div>
        </div>
        <Net
          c={c}
          n={selected}
          source={source}
          select={select}
          connect={connect}
          input={(i) => change({ from: c.from ^ (4 >> i) })}
        />
        {source !== null ? (
          <div className="between">
            <span>源 {terminal(source)} 已选。点金色输入端或输出 Y 接线。</span>
            <button className="text-btn" onClick={() => pick(null)}>
              取消接线
            </button>
          </div>
        ) : (
          <small>
            点击门右侧或 A、B、C
            右侧的小圆点，再点下一级输入。也可用下表选线。每个门只能连接到已有输入或编号更小的门。最多放置
            10 个门。
          </small>
        )}
        {c.nodes.length > 0 && (
          <div className="scroll">
            <table className="circuit-settings">
              <thead>
                <tr>
                  {['信号', '门型', '输入 1', '输入 2', '延迟 / ns', '操作'].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {c.nodes.map(([op, a, b, d], i) => (
                  <tr key={i} className={selected === i ? 'active' : ''}>
                    <td>{terminal(i + 3)}</td>
                    {[
                      [kinds, op],
                      [range(i + 3).map(terminal), a],
                      [range(i + 3).map(terminal), b],
                    ].map(([items, val], j) => (
                      <td key={j}>
                        <select
                          value={val}
                          aria-label={terminal(i + 3) + [' 门型', ' 输入1', ' 输入2'][j]}
                          disabled={j === 2 && op === 6}
                          onChange={(e) => node(i, j, +e.target.value)}
                        >
                          {items.map((s, k) => (
                            <option key={k} value={k}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                    <td>
                      <select
                        aria-label={terminal(i + 3) + ' 延迟'}
                        value={d}
                        onChange={(e) => node(i, 3, +e.target.value)}
                      >
                        {range(10).map((v) => (
                          <option key={v}>{v + 1}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <IB
                        icon={Trash2}
                        label={'删除 ' + terminal(i + 3)}
                        onClick={() => {
                          change(removeNode(c, i));
                          select(0);
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <small>删除门后，原本接到该门的输入会回到 A。可随时撤销。</small>
      </section>
      <section className="card stack">
        <Filter
          value={tab}
          onChange={view}
          items={[
            ['table', '真值表'],
            ['hdl', 'Verilog'],
            ['wave', '门级波形'],
          ]}
        />
        {tab === 'table' ? (
          <Table
            rows={[[...range(3 + c.nodes.length).map(terminal), 'Y'], ...rows]}
            mark={(_, i) => (i === c.from ? 'active' : '')}
          />
        ) : tab === 'hdl' ? (
          <pre className="code">{net}</pre>
        ) : (
          <>
            <div className="row">
              {[
                ['from', '初始 ABC'],
                ['to', '切换后 ABC'],
              ].map(([k, l]) => (
                <Field key={k} label={l}>
                  <select value={c[k]} onChange={(e) => change({ [k]: +e.target.value })}>
                    {labels.map((x, i) => (
                      <option key={i} value={i}>
                        {x}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
            <p>
              先等待 {wait} ns 让电路稳定，再同时切换输入。理想稳态输出从 {y} 到 {z}
              。仿真使用连续赋值门延迟，极短的脉冲可能被滤掉。
            </p>
            <div className="row">
              <RunButton sim={sim} label="运行门级仿真" onRun={() => sim.simulate(delayed, bench)} />
              <Button variant="outline" onClick={() => download('logic_delay.sv', delayed)}>
                下载延迟模型
              </Button>
              <Button variant="outline" onClick={() => download('logic_tb.sv', bench)}>
                下载测试台
              </Button>
            </div>
            {hz && (
              <Notice kind={hz.length > Number(y !== z) ? 'hint' : 'ok'}>
                输入切换后，Y 变化 {hz.length} 次。
                {hz.length > Number(y !== z)
                  ? '观测到额外翻转，首个脉冲宽度 ' + round((hz[1][0] - hz[0][0]) / 1000, 3) + ' ns。'
                  : '在此激励与延迟下没有额外翻转。'}
              </Notice>
            )}
          </>
        )}
      </section>
      {tab === 'wave' && <Output r={sim.result} busy={sim.busy} />}
    </div>
  );
}
