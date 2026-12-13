import { GateSymbol } from './Diagrams.jsx';
import dataset from '../data/first-samples.json';
import { sta } from '../models/timing.mjs';
import { sign } from './common.jsx';

const green = '#80f3c0',
  line = '#628783',
  gold = '#ffda84',
  white = '#e5fff5';
export function SwitchGate({ row = 1, op = '|', onToggle }) {
  const y = dataset.gates[op][row],
    a = row >> 1,
    b = row & 1;
  return (
    <svg
      className="trial-graph"
      viewBox="0 0 440 132"
      role={onToggle ? 'group' : 'img'}
      aria-label={`a 为 ${a}，b 为 ${b}，实际输出 y 为 ${y}`}
    >
      {[a, b].map((bit, i) => (
        <g
          key={i}
          transform={'translate(0 ' + (i ? 64 : 0) + ')'}
          {...(onToggle
            ? {
                role: 'switch',
                tabIndex: 0,
                'aria-label': '开关 ' + 'ab'[i],
                'aria-checked': !!bit,
                onClick: () => onToggle(row ^ (i ? 1 : 2)),
                onKeyDown: (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggle(row ^ (i ? 1 : 2));
                  }
                },
              }
            : {})}
        >
          <rect x="8" y="5" width="110" height="56" rx="12" fill="transparent" />
          <text x="22" y="40" fill={white} fontSize="18">
            {'ab'[i]}
          </text>
          <rect
            x="46"
            y="17"
            width="59"
            height="34"
            rx="17"
            fill={bit ? '#106f5c' : '#294c4e'}
            stroke={bit ? green : line}
            strokeWidth="1.5"
          />
          <circle cx={bit ? 87 : 64} cy="34" r="11" fill={bit ? green : '#91afab'} />
          <text x={bit ? 62 : 89} y="39" fill={white} fontSize="14" textAnchor="middle">
            {bit}
          </text>
          <path
            d={i ? 'M105 34H145V21H188' : 'M105 34H145V47H188'}
            fill="none"
            stroke={bit ? green : line}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        </g>
      ))}
      <GateSymbol x={218} y={66} op={{ '&': 0, '|': 1, '^': 2 }[op]} value={y} scale={1.1} />
      <path d="M269 66H343" stroke={y ? gold : line} strokeWidth="2.6" />
      <g transform="translate(359 66)">
        {y && (
          <>
            <circle r="34" fill={gold} opacity=".075" />
            <circle r="24" fill={gold} opacity=".12" />
            {Array.from({ length: 8 }, (_, i) => (
              <path
                d="M0 -21V-26"
                stroke={gold}
                strokeWidth="2"
                transform={'rotate(' + (22.5 + i * 45) + ')'}
                key={i}
              />
            ))}
          </>
        )}
        <circle r="14.5" fill={y ? gold : '#284846'} stroke={y ? '#ffe4a7' : line} strokeWidth="2" />
        <path d="M-6 -6L6 6M6 -6L-6 6" stroke={y ? '#8b6619' : line} strokeWidth="1.4" />
      </g>
      <text x="400" y="73" fill={y ? gold : white} fontSize="20">
        {y}
      </text>
      <text x="359" y="114" fill={white} fontSize="13" textAnchor="middle">
        y · {y ? '亮' : '灭'}
      </text>
    </svg>
  );
}

// Align both simulations to A's falling edge. They have different testbench warm-up times.
export function PulsePlot({ fixed = false, compare = false, mask = false }) {
  const { pulse } = dataset,
    origin = (i) => pulse[i].A.at(-1)[0],
    x = (t) => 139 + t * 27.4;
  const names = [
    ['A', 0, 'A', white],
    ['A·B', 0, 'dut.n2', green],
    ['¬A·C', 0, 'dut.n3', green],
    [compare ? '原 Y' : 'Y', fixed ? 1 : 0, 'Y', fixed ? green : gold],
    ...(compare ? [['加 BC', 1, 'Y', green]] : []),
  ];
  const height = names.length * 34 + 40;
  return (
    <svg
      className="trial-graph"
      viewBox={'0 0 440 ' + height}
      role="img"
      aria-label={
        mask
          ? 'A 下降后两条路径的高电平在中间短暂中断，推测输出'
          : fixed
            ? '增加 BC 后，Y 始终为高电平'
            : compare
              ? 'Y 在 A 下降后 2 到 6 纳秒为低电平，加 BC 后保持为高'
              : 'Y 在 A 下降后 2 到 6 纳秒为低电平'
      }
    >
      {!mask && !fixed && (
        <rect x={x(2)} y="8" width={x(6) - x(2)} height={height - 37} rx="4" fill={gold} opacity=".09" />
      )}
      {[0, 2, 4, 6, 8].map((t) => (
        <g key={t}>
          <path
            d={'M' + x(t) + ' 10 V' + (height - 28)}
            stroke="#80a9aa"
            strokeDasharray="3 4"
            opacity=".5"
          />
          <text x={x(t)} y={height - 9} textAnchor="middle" fontSize="13" fill="#cde5e1">
            {t === 0 ? '0' : '+' + t}
          </text>
        </g>
      ))}
      <text x="424" y={height - 9} fill="#cde5e1" textAnchor="end" fontSize="13">
        ns
      </text>
      {names.map(([name, i, key, col], j) => {
        const samples = pulse[i][key].map(([t, v]) => [t - origin(i), v]),
          y = (v) => (v === '1' ? 0 : 18);
        const path =
          `M${x(-2)} ${y(samples.filter(([t]) => t <= -2).at(-1)[1])}` +
          samples
            .filter(([t]) => t > -2 && t <= 10)
            .map(([t, v]) => `H${x(t)}V${y(v)}`)
            .join('') +
          'H' +
          x(10);
        return (
          <g transform={'translate(0 ' + (15 + 34 * j) + ')'} key={name}>
            <text x="15" y="14" fill={col} fontSize="15">
              {name}
            </text>
            {mask && key === 'Y' ? (
              <>
                <path d={'M' + x(-2) + ' 9 H' + x(10)} stroke={col} strokeDasharray="5 6" />
                <rect x="230" width="35" height="21" fill="#153e39" />
                <text x="248" y="16" fill={gold} fontSize="20" textAnchor="middle">
                  ?
                </text>
              </>
            ) : (
              <path d={path} stroke={col} fill="none" strokeWidth="2.6" strokeLinejoin="round" />
            )}
          </g>
        );
      })}
    </svg>
  );
}
export function TimingPlot({ s = 0, t = 1000 }) {
  const { setup, hold } = sta({ s, t });
  const pos = (v) => 212 + v * 0.96;
  return (
    <svg
      className="trial-graph"
      viewBox="0 0 440 133"
      role="img"
      aria-label={`建立余量 ${setup} ps，保持余量 ${hold} ps`}
    >
      <text x="19" y="23" fill="#b7d8d1" fontSize="13">
        余量 / ps
      </text>
      {[-100, 0, 100].map((v) => (
        <g key={v}>
          <path
            stroke={v ? '#385e5b' : '#73938e'}
            d={`M${pos(v)} 30V117`}
            strokeDasharray={v ? '3 5' : ''}
          />
          <text x={pos(v)} y="23" fill="#b7d8d1" fontSize="13" textAnchor="middle">
            {sign(v)}
          </text>
        </g>
      ))}
      {[
        [setup, 'Setup'],
        [hold, 'Hold'],
      ].map(([value, label], i) => {
        const c = value < 0 ? '#ffad86' : i ? gold : green;
        return (
          <g key={label} transform={'translate(0 ' + (53 + 45 * i) + ')'}>
            <text x="19" y="5" fill={white} fontSize="15">
              {label}
            </text>
            <rect
              x={pos(Math.min(0, value))}
              y="-10"
              width={Math.max(1, Math.abs(value) * 0.96)}
              height="20"
              fill={c}
              rx="3"
            />
            <text x="425" y="5" textAnchor="end" fontSize="16" fill={c}>
              {sign(value)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
