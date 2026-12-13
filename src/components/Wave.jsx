import { useState, useMemo } from 'react';
import { Download, StepBack, StepForward, ZoomIn, ZoomOut } from 'lucide-react';
import { Button, IB, download, Notice, Empty } from './common.jsx';
import { readVCD } from '../models/vcd.mjs';
import { range, round } from '../models/timing.mjs';
// Render samples without rasterization. Column cursor can be dragged or stepped.
export function Wave({
  rows,
  first = 0,
  match,
  stepLabel = '采样',
  start = 1,
  onSelect,
  selection,
  format = 'bin',
  small = false,
}) {
  const n = rows[0]?.[1]?.length || 0;
  const [position, move] = useState(Math.max(0, first)),
    [size, zoom] = useState(small ? 10 : 12);
  const pos = Math.min(n - 1, Math.max(0, selection ?? position));
  const len = Math.min(n, size),
    offset = Math.min(Math.max(0, n - len), Math.max(0, pos - Math.floor(len / 2)));
  const choose = (i) => {
    const v = Math.max(0, Math.min(n - 1, i));
    move(v);
    onSelect?.(v);
  };
  const y0 = 31,
    h = 34,
    H = y0 + h * rows.length + 10,
    L = 106,
    W = Math.max(512, len * 50),
    col = W / len;
  const val = (v) =>
    format === 'dec' && /^[01]{2,}$/.test(String(v))
      ? BigInt('0b' + v).toString()
      : format === 'hex' && /^[01]{2,}$/.test(String(v))
        ? BigInt('0b' + v)
            .toString(16)
            .toUpperCase()
        : String(v);
  const pick = (e) => {
    const { left, width } = e.currentTarget.getBoundingClientRect(),
      x = ((e.clientX - left) / width) * (L + W + 8) - L;
    if (x < 0) return;
    choose(offset + Math.floor(x / col));
  };
  if (!n) return <Empty>等待采样。请先施加输入或运行仿真。</Empty>;
  return (
    <div className="wave-wrap stack-tight">
      <div
        className="wave-scroll"
        tabIndex={0}
        aria-label="波形图，方向键切换采样点"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            choose(pos + (e.key === 'ArrowRight' ? 1 : -1));
          }
        }}
      >
        <svg
          viewBox={'0 0 ' + (L + W + 8) + ' ' + H}
          onPointerDown={pick}
          role="img"
          aria-label={rows.map(([name, v]) => name + ' ' + v[pos]).join('，')}
        >
          <rect x={L + (pos - offset) * col} y="1" width={col} height={H} fill="#86e9bf14" />
          {range(len).map((j) => (
            <g key={j} transform={'translate(' + (L + j * col) + ' 0)'}>
              {match && !match[offset + j] && <rect width={col} height={H} fill="#ff806221" />}
              <path d={'M0 22V' + H} stroke="#86cdb536" strokeDasharray="3 4" />
              <text
                x={col / 2}
                y="18"
                textAnchor="middle"
                fill={match && !match[offset + j] ? '#ffaaa0' : pos === offset + j ? '#fff' : '#9eb8ba'}
              >
                {offset + j + start}
              </text>
            </g>
          ))}
          {rows.map(([name, values, c], i) => {
            const v = values.slice(offset, offset + len).map(String);
            const bit = values.every((z) => /^[01]$/.test(String(z)));
            const color = c || ['#6adac5', '#97bff5', '#f5c87c', '#c599fa', '#8ae8ad'][i % 5];
            return (
              <g key={name + '-' + i} transform={'translate(0 ' + (y0 + i * h) + ')'}>
                <text x="11" y="18" fill="#c1d9dc">
                  {name.length > 12 ? name.slice(0, 11) + '…' : name}
                </text>
                <path d={'M' + L + ' 26h' + W} stroke="#ffffff0e" />
                <g transform={'translate(' + L + ' 0)'}>
                  {bit ? (
                    <path
                      d={v
                        .map((x, j) => (j ? 'V' : 'M0 ') + (x === '1' ? 2 : 22) + 'H' + (j + 1) * col)
                        .join(' ')}
                      fill="none"
                      stroke={color}
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                    />
                  ) : (
                    v.map((x, j) => (
                      <g key={j} transform={'translate(' + j * col + ' 0)'}>
                        <path
                          d={'M0 12L4 2H' + (col - 4) + 'L' + col + ' 12L' + (col - 4) + ' 22H4Z'}
                          fill={color}
                          fillOpacity=".06"
                          stroke={/[xz]/i.test(x) ? '#ffa99a' : color}
                          strokeWidth="1.4"
                        />
                        <text
                          x={col / 2}
                          y="16.5"
                          textAnchor="middle"
                          style={{
                            fontSize: Math.max(9, Math.min(13, ((col - 9) * 1.57) / val(x).length)),
                          }}
                          fill="#e6f7fa"
                        >
                          {val(x)}
                        </text>
                      </g>
                    ))
                  )}
                </g>
              </g>
            );
          })}
          <path
            d={'M' + (L + (pos - offset + 0.5) * col) + ' 24 V' + H}
            stroke="#fff6bf"
            strokeDasharray="3 2"
            opacity=".8"
          />
        </svg>
      </div>
      <div className="between">
        <div className="row">
          <IB size={16} icon={StepBack} label="上一采样" disabled={!pos} onClick={() => choose(pos - 1)} />
          <span className="mono small">
            {stepLabel} {pos + start}
          </span>
          <IB
            size={16}
            icon={StepForward}
            label="下一采样"
            disabled={pos >= n - 1}
            onClick={() => choose(pos + 1)}
          />
        </div>
        {n > 4 && (
          <div className="row">
            <IB
              size={17}
              icon={ZoomIn}
              disabled={size <= 4}
              label="放大波形"
              onClick={() => zoom(Math.max(4, Math.min(n, size) - 4))}
            />
            <IB
              icon={ZoomOut}
              size={17}
              disabled={size >= Math.min(n, 32)}
              label="缩小波形"
              onClick={() => zoom(Math.min(32, size + 4))}
            />
          </div>
        )}
      </div>
      {n > size && (
        <input
          aria-label="波形游标"
          type="range"
          min={0}
          max={n - 1}
          value={pos}
          onChange={(e) => choose(+e.target.value)}
        />
      )}
      <div className="row wf-values">
        {rows.map(([name, v, c], i) => (
          <code key={i}>
            {name} = {val(v[pos])}
          </code>
        ))}
      </div>
    </div>
  );
}
export function VCD({ vcd, filename = 'wave.vcd' }) {
  const { signals, time, unit } = useMemo(() => readVCD(vcd), [vcd]);
  const [needle, move] = useState(0),
    [expand, more] = useState(false),
    [scale, set] = useState(1);
  const visible = signals.filter((s) => expand || !s.name.includes('.')).slice(0, 28);
  const W = 740,
    H = visible.length * 36 + 41,
    begin = 120,
    window = Math.max(1, time / scale);
  const x0 = Math.max(0, Math.min(time - window, needle - window / 2));
  const coord = (t) => begin + ((t - x0) / window) * W;
  const label = (t) => round(t, 2);
  if (!visible.length)
    return <Notice>波形为空。请在测试台中设置 $dumpfile("dump.vcd") 和 $dumpvars。</Notice>;
  return (
    <div className="stack-tight">
      <div className="between">
        <small>
          VCD · {unit} / 刻度　光标 {label(needle)}
        </small>
        <div className="row">
          <Button variant="outline" className="sm" onClick={() => more(!expand)}>
            {expand ? '只看顶层' : '展开内部信号'}
          </Button>
          <Button icon={Download} variant="outline" className="sm" onClick={() => download(filename, vcd)}>
            导出 VCD
          </Button>
        </div>
      </div>
      <div className="wave-scroll is-vcd">
        <svg
          viewBox={'0 0 880 ' + H}
          role="img"
          aria-label="仿真波形，点击可移动时间游标"
          onClick={(e) => {
            let rect = e.currentTarget.getBoundingClientRect();
            move(
              Math.max(
                x0,
                Math.min(time, x0 + (window * (((e.clientX - rect.left) / rect.width) * 880 - begin)) / W),
              ),
            );
          }}
        >
          {range(9).map((i) => (
            <g key={i}>
              <path d={'M' + (begin + (i * W) / 8) + ' 28V' + H} stroke="#93bbba42" strokeDasharray="4 6" />
              <text y="18" x={begin + (i * W) / 8} textAnchor={i === 8 ? 'end' : 'middle'} fill="#b5cfcf">
                {label(x0 + (i * window) / 8)}
              </text>
            </g>
          ))}
          {visible.map((s, i) => {
            const color = ['#6adac5', '#97bff5', '#f5c87c', '#c599fa', '#8ae8ad'][i % 5],
              a = s.values;
            const shown = a
              .map(([t, v], j) => [t, v, a[j + 1]?.[0] ?? time])
              .filter(([t, v, to]) => to >= x0 && t <= x0 + window);
            const at =
              a.findLast?.((v) => v[0] <= needle)?.[1] ??
              [...a].reverse().find((v) => v[0] <= needle)?.[1] ??
              'x';
            return (
              <g key={s.id} transform={'translate(0 ' + (i * 36 + 31) + ')'}>
                <text x="12" y="10" fill="#e5f2f2">
                  {s.name.length > 13 ? '…' + s.name.slice(-12) : s.name}
                  <title>{s.name}</title>
                </text>
                <text x="12" y="26" fill={color}>
                  {at.slice(0, 13)}
                </text>
                {shown.slice(0, 4000).map(([t, v, to], j) => {
                  const x = coord(Math.max(t, x0)),
                    end = coord(Math.min(to, x0 + window));
                  const unk = /[xz]/i.test(v);
                  if (s.width === 1 && !unk)
                    return (
                      <path
                        key={j}
                        d={
                          'M' +
                          x +
                          ' ' +
                          (v === '1' ? 3 : 23) +
                          'H' +
                          end +
                          (j < shown.length - 1 ? 'V' + (shown[j + 1][1] === '1' ? 3 : 23) : '')
                        }
                        stroke={color}
                        strokeWidth="2"
                        fill="none"
                      />
                    );
                  return (
                    <g key={j}>
                      <rect
                        x={x}
                        y={3}
                        width={Math.max(0, end - x)}
                        height={20}
                        rx="3"
                        fill={unk ? '#702f27' : '#244952'}
                        stroke={unk ? '#ff988a' : color}
                      />
                      {end - x > v.length * 8 + 6 && (
                        <text x={(x + end) / 2} y="18" fill="#ffffff" textAnchor="middle">
                          {v}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
          <path d={'M' + coord(needle) + ' 26V' + H} stroke="#ffe191" strokeWidth="1.7" />
        </svg>
      </div>
      <div className="row nowrap">
        <IB icon={ZoomOut} label="缩小时间轴" onClick={() => set(scale / 2)} disabled={scale === 1} />
        <input
          type="range"
          aria-label="时间游标"
          min="0"
          max={time}
          step={Math.max(1, time / 4000)}
          value={needle}
          onChange={(e) => move(+e.target.value)}
        />
        <IB
          icon={ZoomIn}
          label="放大时间轴"
          onClick={() => set(scale * 2)}
          disabled={scale >= 64 || window <= 2}
        />
      </div>
      <small>
        点波形读值，滑动游标移动时间窗。
        {visible.some((s) => s.values.length > 4000) || signals.length > 28
          ? '网页最多显示前 28 路、每路每窗 4000 次变化。完整数据可导出。'
          : ''}
      </small>
    </div>
  );
}
