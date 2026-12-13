import { useMemo } from 'react';
import { Play, Minus, Plus, Download } from 'lucide-react';
import { IB, Button, sign, download, Filter } from './common.jsx';
import { gates, logic, front } from '../data/labs.mjs';
import { ecoSpace, skewSpace, round, range } from '../models/timing.mjs';
import { binary } from '../models/hdl.mjs';
import { Wave } from './Wave.jsx';
export function Controls({ controls, values: p, change }) {
  return (
    <div className="controls">
      {controls.map((c) => {
        if (((c.key === 'j' || c.key === 'k') && p.kind === 0) || (c.key === 'd' && p.kind === 1))
          return null;
        const v = p[c.key];
        if (c.items)
          return (
            <div className={'control ' + (c.items.length <= 2 ? 'duo' : '')} key={c.key}>
              <b>{c.label}</b>
              <Filter
                aria={c.label}
                items={c.items.map((label, i) => [i, label])}
                value={v}
                onChange={(j) => change(c.key, j)}
              />
            </div>
          );
        return (
          <div className="control" key={c.key}>
            <div className="between">
              <label htmlFor={'ctrl-' + c.key}>{c.label}</label>
              <output className="mono">
                {v} {c.unit}
              </output>
            </div>
            <div className="row nowrap">
              <IB
                icon={Minus}
                label={'减小' + c.label}
                size={14}
                disabled={v <= c.min}
                onClick={() => change(c.key, Math.max(c.min, round(v - c.step, 5)))}
              />
              <input
                id={'ctrl-' + c.key}
                type="range"
                name={c.key}
                min={c.min}
                max={c.max}
                step={c.step}
                value={v}
                onChange={(e) => change(c.key, Number(e.target.value))}
              />
              <IB
                icon={Plus}
                size={14}
                label={'增大' + c.label}
                disabled={v >= c.max}
                onClick={() => change(c.key, Math.min(c.max, round(v + c.step, 5)))}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
export function Metrics({ items }) {
  return (
    <div className="readouts">
      {items.map(([name, val, state], i) => (
        <div key={i}>
          <small>{name}</small>
          <b
            className={state || (String(val).startsWith('-') && /余量|Setup|Hold/.test(name) ? 'bad' : '')}
          >
            {val}
          </b>
        </div>
      ))}
    </div>
  );
}
export function Table({ rows, mark }) {
  return (
    <div className="scroll data-frame">
      <table>
        <thead>
          <tr>
            {rows[0].map((l, i) => (
              <th key={i}>{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row, i) => (
            <tr key={i} className={mark?.(row, i) || ''}>
              {row.map((v, j) => (
                <td key={j} className={typeof v === 'number' && v < 0 ? 'bad' : ''}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Bars({ bars }) {
  const min = Math.min(0, ...bars.map((b) => b[1])),
    max = Math.max(0, ...bars.map((b) => b[1])),
    span = max - min || 1;
  return (
    <div className="bar-list">
      {bars.map(([l, v], i) => (
        <div key={i}>
          <span>{l}</span>
          <div className="bar-base">
            <i style={{ left: (-min / span) * 100 + '%' }} />
            <b
              style={{
                left: ((Math.min(0, v) - min) * 100) / span + '%',
                width: (Math.abs(v) * 100) / span + '%',
                background: v < 0 ? 'var(--err)' : undefined,
              }}
            />
          </div>
          <span className={'mono ' + (v < 0 ? 'bad' : '')}>{v}</span>
        </div>
      ))}
    </div>
  );
}
const cyan = '#7af1bc',
  faded = '#658991',
  gold = '#ffd397',
  ice = '#a4d5ff',
  ink = '#e6fff6';
export function GateSymbol({ x, y, op, value, scale = 1 }) {
  const and = op === 0 || op === 3,
    not = op === 6,
    inv = op >= 3,
    xor = op === 2 || op === 5;
  return (
    <g
      transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}
      stroke={value ? cyan : '#abd0d8'}
      strokeWidth="2.3"
      strokeLinejoin="round"
      fill={value ? '#135c4c' : '#193d47'}
    >
      {not ? (
        <path d="M-42 -34L36 0L-42 34Z" />
      ) : and ? (
        <path d="M-44 -39H5A39 39 0 0 1 5 39H-44Z" />
      ) : (
        <path d="M-49 -39Q21 -41 47 0Q21 41 -49 39Q-20 0 -49 -39Z" />
      )}
      {xor && <path d="M-59 -39Q-30 0 -59 39" fill="none" />}
      {inv && <circle cx={not ? 43 : and ? 51 : 54} cy="0" r="7" fill="#12343b" />}
      <text x={not ? -15 : -4} y="5" fill={ink} stroke="none" textAnchor="middle" fontSize="15">
        {not ? '1' : and ? '&' : xor ? '=1' : '≥1'}
      </text>
    </g>
  );
}
export function Panel({ children, height = 220, aria, className = '' }) {
  return (
    <div className={'diagram ' + className}>
      <svg viewBox={'0 0 580 ' + height} role="img" aria-label={aria}>
        {children}
      </svg>
    </div>
  );
}
export function GateChart({ p, r, change }) {
  const row = 2 * p.a + p.b;
  return (
    <>
      <Panel aria={'A ' + p.a + '，B ' + p.b + '，' + gates[p.op] + ' 输出 ' + r.y}>
        {['a', 'b'].map((k, i) => (
          <g key={k} className="pick" onClick={() => change(k, 1 - p[k])}>
            <path
              d={'M110 ' + (59 + i * 101) + 'H180V' + (88 + 44 * i) + 'H265'}
              fill="none"
              strokeWidth="3"
              stroke={p[k] ? cyan : faded}
            />
            <rect
              x="43"
              y={38 + i * 101}
              width="72"
              height="42"
              rx="10"
              fill={p[k] ? '#126654' : '#1b3740'}
              stroke={p[k] ? cyan : faded}
            />
            <text x="79" y={65 + i * 101} fill={ink} textAnchor="middle">
              {k.toUpperCase()} {p[k]}
            </text>
          </g>
        ))}
        <path d="M332 110H471" fill="none" strokeWidth="3" stroke={r.y ? cyan : faded} />
        <GateSymbol x={293} y={110} scale={1.2} op={p.op} value={r.y} />
        <text fill={gold} x="291" y="193" textAnchor="middle">
          {gates[p.op]}
        </text>
        <circle
          cx="491"
          cy="110"
          r="29"
          stroke={r.y ? cyan : faded}
          fill={r.y ? '#74efb4' : '#193a43'}
          strokeWidth="2.2"
        />
        <text x="491" y="117" fontSize="20" textAnchor="middle" fill={r.y ? '#0b342e' : ink}>
          {r.y}
        </text>
        <text x="491" y="64" textAnchor="middle" fill={ink}>
          Y
        </text>
      </Panel>
      <Table
        rows={[
          ['A', 'B', 'Y', '状态'],
          ...range(4).map((i) => [i >> 1, i & 1, logic(p.op, i >> 1, i & 1), i === row ? '当前输入' : '']),
        ]}
        mark={(v, i) => (i === row ? 'active' : '')}
      />
    </>
  );
}
function MOS({ p, r }) {
  function transistor(ch, parallel, x, y, label, v) {
    const active = ch === 'P' ? !v : !!v,
      stroke = active ? cyan : faded;
    return (
      <g
        key={label + ch}
        transform={'translate(' + x + ' ' + y + ')'}
        stroke={stroke}
        fill="none"
        strokeWidth="2.5"
      >
        <path d="M0 -24V-13H-12M-12 13H0V24M-12 -18V18M-20 -15V15M-68 0H-30" />
        {ch === 'P' ? <circle cx="-25" cy="0" r="5" /> : <path d="M-30 0H-20" />}
        <text x="-74" y="5" stroke="none" textAnchor="end" fill={ink}>
          {label}={v}
        </text>
        <text fill={stroke} stroke="none" x="12" y="5" fontSize="14">
          {active ? '通' : '断'}
        </text>
      </g>
    );
  }
  return (
    <Panel height={345} aria="CMOS 稳态导通网络">
      <g stroke="#86bfb6" fill="none" strokeWidth="2">
        <path d="M260 39H330M295 39V63M295 159V184M295 280V301M273 301H317M281 308H309M288 315H302" />
        <path d="M295 171H492" stroke={r.y ? cyan : gold} />
        <circle cx="295" cy="171" r="4" fill={ink} />
      </g>
      <text fill={ink} x="295" y="28" textAnchor="middle">
        VDD
      </text>
      <text fill={ink} x="480" y="161">
        Y={r.y}
      </text>
      {['P', 'N'].map((ch, i) => {
        const parallel = p.op ? i === 1 : i === 0,
          cy = i ? 232 : 111;
        return (
          <g key={ch}>
            <text fill="#9ebbbb" x="30" y={cy - 39}>
              {ch}MOS
            </text>
            {parallel && (
              <path
                d={'M295 ' + (cy - 48) + 'v24h-88h176M207 ' + (cy + 24) + 'h176M295 ' + (cy + 24) + 'v24'}
                stroke="#80a7a6"
                fill="none"
                strokeWidth="1.8"
                strokeDasharray="0"
              />
            )}
            {['A', 'B'].map((l, j) =>
              transistor(
                ch,
                parallel,
                parallel ? 207 + j * 176 : 295,
                parallel ? cy : cy - 24 + 48 * j,
                l,
                j ? p.b : p.a,
              ),
            )}
          </g>
        );
      })}
    </Panel>
  );
}
export function SkewChart({ p, r }) {
  const left = Math.min(-150, r.low - 20),
    right = Math.max(200, r.high + 20, r.low + 20),
    x = (v) => 60 + (460 * (v - left)) / (right - left),
    now = x(p.s);
  return (
    <div className="stack-tight">
      <Panel height={230} aria="建立与保持时序的偏斜区间">
        <g fill={ink} fontSize="14">
          <text x="24" y="27">
            发射时钟
          </text>
          <text x="445" y="27">
            捕获时钟
          </text>
          <rect x="36" y="44" width="79" height="49" rx="7" fill="#1b4946" stroke={cyan} />
          <text x="75" y="74" textAnchor="middle">
            FF A
          </text>
          <path d="M115 68H220M360 68H456" stroke="#72d6bb" strokeWidth="2.5" />
          <rect x="220" y="44" width="140" height="49" rx="7" fill="#14353f" stroke={ice} />
          <text x="290" y="74" textAnchor="middle">
            Dmax {p.max ?? 960} ps
          </text>
          <rect x="456" y="44" width="79" height="49" rx="7" fill="#1b4946" stroke={cyan} />
          <text x="495" y="74" textAnchor="middle">
            FF B
          </text>
          <text x="290" y="129" fill={r.low <= r.high ? cyan : '#ff9c90'} textAnchor="middle">
            {r.low <= r.high
              ? '可行偏斜  [' + r.low + ', ' + r.high + '] ps'
              : '无可行区间，预算缺口 ' + (r.low - r.high) + ' ps'}
          </text>
          <rect x="60" y="159" width="460" height="13" rx="6.5" fill="#583735" />
          {r.low <= r.high && (
            <rect
              x={x(r.low)}
              y="159"
              width={Math.max(3, x(r.high) - x(r.low))}
              height="13"
              rx="4"
              fill="#57dbab"
            />
          )}
          <path d={'M' + now + ' 148V181'} stroke={gold} strokeWidth="3" />
          <circle cx={now} cy="165.5" r="5" fill={gold} />
          <text x={now} y="203" textAnchor="middle" fill={gold}>
            s = {sign(p.s)} ps
          </text>
        </g>
      </Panel>
      <div className="grid2">
        <div className="flat stack-xs">
          <small>建立 · 最晚允许 − 最晚实际</small>
          <b className={'mono ' + (r.setup < 0 ? 'bad' : 'good')}>
            {r.req} − {p.max ?? 960} = {sign(r.setup)} ps
          </b>
        </div>
        <div className="flat stack-xs">
          <small>保持 · 最早实际 − 保持要求</small>
          <b className={'mono ' + (r.hold < 0 ? 'bad' : 'good')}>
            {p.min ?? 180} − ({r.early}) = {sign(r.hold)} ps
          </b>
        </div>
      </div>
    </div>
  );
}
function Placement({ p, r, change }) {
  const toCell = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((580 * (e.clientX - rect.left)) / rect.width - 62) / 45),
      y = Math.round(((392 * (e.clientY - rect.top)) / rect.height - 36) / 45);
    if (x >= 0 && x <= 10 && y >= 0 && y <= 7) change({ x, y });
  };
  const x = p.x * 45 + 62,
    y = p.y * 45 + 36;
  return (
    <div className="diagram">
      <svg
        role="img"
        aria-label="移动 U 的布局网格"
        viewBox="0 0 580 392"
        style={{ touchAction: 'none', cursor: 'crosshair' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          toCell(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons) toCell(e);
        }}
      >
        {range(11).map((i) => (
          <g key={i}>
            <path d={'M' + (62 + i * 45) + ' 36v315'} stroke="#416366" />
            <text fill="#bad4d2" fontSize="13" x={62 + i * 45} y="381" textAnchor="middle">
              {i}
            </text>
          </g>
        ))}
        {range(8).map((i) => (
          <g key={i}>
            <path d={'M62 ' + (36 + i * 45) + 'h450'} stroke="#416366" />
            <text fill="#bad4d2" fontSize="13" x="29" y={41 + i * 45} textAnchor="middle">
              {i}
            </text>
          </g>
        ))}
        <rect
          x="220"
          y="104"
          width="134"
          height="179"
          rx="10"
          fill="#204654"
          stroke="#7a9bb5"
          strokeDasharray="6 4"
        />
        <text fill={ice} x="287" y="198" textAnchor="middle">
          SRAM
        </text>
        {[
          [1, 1],
          [2, 6],
          [9, 4],
        ].map(([a, b], i) => (
          <g key={i} transform={'translate(' + (a * 45 + 62) + ' ' + (b * 45 + 36) + ')'}>
            <path
              d={'M0 0H' + (p.x - a) * 45 + 'V' + (p.y - b) * 45}
              fill="none"
              stroke={[gold, ice, cyan][i]}
              strokeWidth="2.3"
              strokeDasharray="6 4"
            />
            <rect
              x="-15"
              y="-15"
              width="30"
              height="30"
              fill="#284d49"
              rx="6"
              stroke={[gold, ice, cyan][i]}
            />
            <text textAnchor="middle" y="5" fill={ink}>
              {'ABC'[i]}
            </text>
          </g>
        ))}
        <rect x={x - 18} y={y - 18} width="36" height="36" rx="8" fill={r.legal ? cyan : '#ff988a'} />
        <text x={x} y={y + 6} textAnchor="middle" fill="#092623">
          U
        </text>
      </svg>
    </div>
  );
}
function Pipeline({ p, r }) {
  return (
    <div className="scroll data-frame">
      <table className="pipeline">
        <thead>
          <tr>
            <th>级 / 拍</th>
            {range(r.clocks).map((i) => (
              <th key={i}>{i + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {range(p.k).map((k) => (
            <tr key={k}>
              <th>S{k + 1}</th>
              {range(r.clocks).map((i) => {
                const stall = i >= 1 && i <= p.stall,
                  num = (i >= 1 ? i - p.stall : i) - k + 1;
                return (
                  <td className={stall ? 'stall' : num > 0 && num <= p.items ? 'busy' : ''} key={i}>
                    {stall ? '停' : num > 0 && num <= p.items ? num : '·'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Heat({ p, change }) {
  const cells = useMemo(
    () =>
      skewSpace.map(({ b, c, margin }, i) => (
        <rect
          key={i}
          x={82 + (b + 100) * 2}
          y={28 + (100 - c) * 2}
          width="10"
          height="10"
          stroke="#0e222c"
          strokeWidth=".5"
          fill={margin < 0 ? '#ab6962' : '#58ecc0'}
          opacity={margin < 0 ? Math.max(0.13, 0.66 + margin / 310) : 0.5 + margin / 40}
        />
      )),
    [],
  );
  return (
    <div className="diagram">
      <svg
        viewBox="0 0 580 500"
        role="img"
        aria-label="B 与 C 的偏斜搜索热图。绿色为可行区，可点击试算。"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect(),
            xx = ((e.clientX - box.left) * 580) / box.width,
            yy = ((e.clientY - box.top) * 500) / box.height;
          if (xx >= 82 && xx < 492 && yy >= 28 && yy < 438)
            change({ b: Math.floor((xx - 82) / 10) * 5 - 100, c: 100 - Math.floor((yy - 28) / 10) * 5 });
        }}
        style={{ cursor: 'crosshair' }}
      >
        {cells}
        {[-100, -50, 0, 50, 100].map((v) => (
          <g key={v} fill={ink} fontSize="14">
            <text x={287 + v * 2} y="459" textAnchor="middle">
              {v}
            </text>
            <text x={69} y={238 - v * 2} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text x="287" y="485" fill={ink} textAnchor="middle">
          B / ps
        </text>
        <text x="42" y="20" fill={ink}>
          C / ps
        </text>
        <circle cx={287 + p.b * 2} cy={233 - p.c * 2} r="9" fill="none" stroke="white" strokeWidth="3" />
      </svg>
    </div>
  );
}
function Pareto({ p, r, change }) {
  const data = useMemo(() => ecoSpace().filter((d) => d.pass), []);
  return (
    <div className="stack-tight">
      <Panel height={270} aria="可行 ECO 的面积与最差余量前沿">
        {range(4).map((i) => (
          <g key={i}>
            <path d={'M72 ' + (219 - i * 57) + 'h446'} stroke="#54716f" strokeDasharray="4 5" />
            <text fill={ice} x="56" textAnchor="end" y={224 - i * 57}>
              {i * 5}
            </text>
          </g>
        ))}
        <text fill={ink} x="26" y="23">
          余量 / ps
        </text>
        <polyline
          points={front.map((m) => 108 + 182 * (m.area - 9) + ',' + (219 - m.margin * 11.4)).join(' ')}
          stroke={cyan}
          fill="none"
          strokeWidth="2.3"
        />
        {data.map((m, i) => (
          <circle
            key={i}
            cx={108 + 182 * (m.area - 9)}
            cy={219 - m.margin * 11.4}
            r="4.8"
            fill={front.some((f) => m.area === f.area && m.margin === f.margin) ? cyan : '#6093a0'}
            opacity=".88"
          />
        ))}
        {r.pass && (
          <circle
            cx={108 + 182 * (r.area - 9)}
            cy={219 - r.margin * 11.4}
            r="10"
            stroke={gold}
            strokeWidth="3"
            fill="none"
          />
        )}
        {front.map((m, i) => (
          <text key={i} x={108 + 182 * (m.area - 9)} y="247" fill={ink} textAnchor="middle">
            面积 {m.area}
          </text>
        ))}
      </Panel>
      <p className="sub">
        浅绿折线为帕累托前沿，黄色环为当前可行解。3,120 个候选中 {data.length}{' '}
        个满足全部限制，重合点共用坐标。
      </p>
      <details>
        <summary>查看前沿方案</summary>
        <div className="row">
          {front.map((m, i) => (
            <Button
              key={i}
              variant="soft"
              className="sm"
              onClick={() => change({ size: m.size, wire: m.wire, buf: m.buf, skew: m.skew })}
            >
              面积 {m.area} · {m.margin} ps
            </Button>
          ))}
        </div>
      </details>
    </div>
  );
}
export function Diagram({ id, p, r, change, clock }) {
  if (id === 1) return <GateChart {...{ p, r, change }} />;
  if (id === 2) return <MOS {...{ p, r }} />;
  if (id === 3)
    return (
      <div className="kmap">
        {['A / BC', '00', '01', '11', '10'].map((x) => (
          <b key={x}>{x}</b>
        ))}
        {[0, 1].flatMap((a) => [
          <b key={'a' + a}>{a}</b>,
          ...[0, 1, 3, 2].map((b) => {
            let i = 4 * a + b,
              v = (p.mask >> i) & 1;
            return (
              <button
                key={i}
                aria-pressed={!!v}
                onClick={() => change('mask', p.mask ^ (1 << i))}
                aria-label={'m' + i}
              >
                <small>m{i}</small>
                <strong>{v}</strong>
              </button>
            );
          }),
        ])}
      </div>
    );
  if ([7, 8, 9].includes(id))
    return (
      <>
        <div className="between">
          <Button icon={Play} onClick={clock}>
            上升沿
          </Button>
          {id === 9 && (
            <div className="row">
              <Button variant="soft" onClick={() => clock(0)}>
                送入 0
              </Button>
              <Button variant="soft" onClick={() => clock(1)}>
                送入 1
              </Button>
            </div>
          )}
          <small>{p.hist.length ? '保留最近 48 拍' : '按一次记录一个采样'}</small>
        </div>
        <Wave
          key={p.count}
          rows={
            id === 7
              ? [
                  ['D / JK', p.hist.map((t) => (t.kind ? binary(t.d, 2) : String(t.d)))],
                  ['Q', p.hist.map((t) => t.q)],
                ]
              : id === 8
                ? [
                    ['rst', p.hist.map((x) => +(x.d === 2))],
                    ['en有效', p.hist.map((x) => +(x.d === 1))],
                    ['Q', p.hist.map((x) => binary(x.q, 4))],
                  ]
                : [
                    ['in', p.hist.map((x) => x.d)],
                    ['前缀', p.hist.map((x) => ['空', '1', '10'][x.stage])],
                    ['hit', p.hist.map((x) => x.q)],
                  ]
          }
          first={p.hist.length - 1}
          start={p.count - p.hist.length + 1}
          stepLabel="拍"
        />
        {id === 9 && (
          <div className="fsm">
            {['空', '1', '10'].map((s, i) => (
              <div key={s} className={i === p.stage ? 'active' : ''}>
                {s}
              </div>
            ))}
          </div>
        )}
      </>
    );
  return (
    <>
      {id === 10 && <Pipeline {...{ p, r }} />}
      {id === 16 && <Placement {...{ p, r, change }} />}
      {[20, 21].includes(id) && <SkewChart {...{ p, r }} />}
      {id === 29 && (
        <>
          <Heat {...{ p, change }} />
          <small>点击热图试算。绿色为所有路径均通过的区域，白环表示当前选择。</small>
        </>
      )}
      {id === 30 && <Pareto {...{ p, r, change }} />}
      {r.waves && <Wave rows={r.waves} stepLabel={id === 25 ? '时间 / ns' : '采样序号'} start={0} />}
      {r.bars && <Bars bars={r.bars} />}
      {r.code && (
        <>
          <pre className="code logs">{r.code}</pre>
          <div>
            <Button
              icon={Download}
              variant="outline"
              onClick={() => download('example.sdc', r.code + '\n')}
            >
              下载示例 SDC
            </Button>
          </div>
        </>
      )}
      {r.table && (
        <Table
          rows={r.table}
          mark={(v, i) => (v.at(-1) === '不符' ? 'fail' : id === 14 && i === 2 ? 'active' : '')}
        />
      )}
    </>
  );
}
