import { stats, round } from '../models/timing.mjs';
// Linearized deltas in ps for each scenario, measured against the unedited design.
// Row = [view, endpoint, check, uneditedSlack, drive, pad, route, skew, followsPeriod].
const sf = '功能 · SS',
  ff = '功能 · FF',
  ss = '扫描 · SS',
  fs = '扫描 · FF';
const s = (end, v, x, b, r, k = 1, mode = sf) => [mode, end, 'Setup', v, x, b, r, k, mode === sf ? 1 : 0];
const h = (end, v, x, b, r, k = -1, mode = ff) => [mode, end, 'Hold', v, x, b, r, k, 0];
export const cases = [
  {
    title: '被漏掉的扫描路径',
    short: '功能视图全绿，移位测试仍然出错。',
    target: 1000,
    budget: 4,
    focus: 2,
    options: ['功能建立时间不足', '扫描最短路径过快', '负载电容超限'],
    answer: 1,
    reason:
      '扫描链使用单独的移位连接。该场景的数据在要求保持的窗口结束前就到达，降低移位频率不能改变同沿保持关系。',
    hint: '先观察 Scan FF 的 Hold 行。延迟缓冲让早到的数据更晚。',
    rows: [
      s('pipe0/D', 44, 16, -9, 10),
      h('pipe0/D', 36, -8, 13, -4),
      h('scan7/SI', -32, -4, 22, -3, -1, fs),
      s('scan7/SI', 140, 18, -12, 9, 1, ss),
    ],
  },
  {
    title: '升频后的回归',
    short: '周期从 1 ns 降到 900 ps，数据通路需要重新分配预算。',
    target: 900,
    budget: 7,
    focus: 0,
    options: ['保持时间不足', '扫描没有时钟', '长数据路径超出周期预算'],
    answer: 2,
    reason: '目标周期缩短，最慢数据抵达得太晚。优先减少组合或线延迟，不能直接放宽产品目标。',
    hint: '提升驱动或缩短布线，记得检查同一端点的保持余量。',
    rows: [
      s('alu/Y', -77, 31, -8, 20),
      h('alu/Y', 36, -7, 16, -4),
      s('out/D', 20, 9, -6, 6, -1),
      h('out/D', 31, -4, 12, -1, 1),
    ],
  },
  {
    title: '余量合格，电气超限',
    short: '建立和保持均合格，但输出转换时间和电容仍超限。',
    target: 1000,
    budget: 9,
    focus: 1,
    electrical: [136, 54],
    options: ['负载与转换时间超限', '所有指标都合格', '扫描保持不足'],
    answer: 0,
    reason: '时序余量与电气规则是不同约束。大负载及慢转换都可能让单元脱离所用模型的有效范围。',
    hint: '先从布线入手降低负载，再调驱动影响转换时间。',
    rows: [
      s('fanout0/D', 32, 13, -6, 16),
      h('fanout0/D', 24, -7, 19, -3),
      h('test_en/D', 12, -5, 17, -4, 1, fs),
    ],
  },
  {
    title: '建立和保持双向挤压',
    short: '试图只调偏斜时，刚修好建立，保持又失败。',
    target: 980,
    budget: 6,
    focus: 0,
    options: ['两项预算之和小于零', '偏斜只影响建立', '源时钟缺失'],
    answer: 0,
    reason: '初始两个余量相加为 −25 ps。单独移动捕获时钟只会重新分配这笔预算，需要先改变数据路径。',
    hint: '先通过驱动或补延迟把总预算转正，再用时钟调平两边。',
    rows: [s('sum/D', -40, 26, -8, 9), h('sum/D', 15, -7, 23, -3)],
  },
  {
    title: '一次失败的 ECO',
    short: '上一次修改只优化了最慢路径，给其他端点留下新问题。',
    target: 950,
    budget: 10,
    focus: 3,
    electrical: [112, 39],
    options: ['只需改善功能建立', '快角保持和多端点建立需要联合修复', '只需放宽扫描周期'],
    answer: 1,
    reason:
      '提速对最慢路径有利，但可能让最短路径过快。某段时钟同时是前级的捕获端和后级的发射端，改动影响方向不一致。',
    hint: '先抵消扫描短路径违例，控制驱动造成的退化，再微调两个方向的时钟预算。',
    rows: [
      s('mac/D', -79, 32, -10, 23),
      h('mac/D', 19, -8, 20, -5),
      s('pack/D', -18, 17, -6, 14, -1),
      h('scan3/SI', -25, -5, 22, -4, 1, fs),
      s('scan8/SI', 15, 10, -12, 10, -1, ss),
      h('pack/D', 32, -5, 11, -3, 1),
    ],
  },
  {
    title: '目标频率有解吗？',
    short: '给定面积与修复手段，求全部检查能通过的最小整数周期。',
    target: 800,
    budget: 8,
    focus: 0,
    limit: true,
    options: ['只调偏斜就能满足原目标', '存在任意高的可行频率', '原目标无解，需要求出可行边界'],
    answer: 2,
    reason:
      '当某个目标周期使所有合法方案都出现负余量，就必须重新分配频率预算或改变架构。这里仅在给定离散设计空间中证明边界。',
    hint: '先找到满足面积、电气和保持要求的组合，再按最差功能建立余量调整周期。可以展开边界分析检查自己的推导。',
    rows: [
      s('acc/D', -186, 30, -7, 18),
      h('acc/D', 24, -8, 25, -4),
      s('data/D', -98, 16, -5, 14, -1),
      h('data/D', 23, -6, 14, -5, 1),
      h('scan/D', 23, -8, 21, -6, -1, fs),
    ],
  },
].map((c, i) => ({ id: i + 1, ...c }));
export function evaluateCase(c, p) {
  const { size = 0, buf = 0, wire = 0, skew = 0, t = c.target } = p;
  const rows = c.rows.map(([scenario, end, type, base, x, y, w, k, m]) => {
    const setup = type === 'Setup',
      delta = x * size + y * buf + w * wire;
    const slack = base + delta + skew * k + (t - c.target) * m;
    const required = (setup ? (m ? t : 2000) - 70 : 70) + (setup ? 1 : -1) * skew * k;
    return { scenario, end, type, slack, required, arrival: setup ? required - slack : required + slack };
  });
  const area = size * 2 + buf + 2 * wire;
  const [slew0, cap0] = c.electrical || [84, 29];
  const slew = slew0 - 15 * size - 10 * wire + 3 * buf,
    cap = cap0 - 2 * size - 9 * wire;
  const electrical = +(slew > 95) + +(cap > 34);
  const report = stats(rows.map((r) => r.slack));
  return {
    ...report,
    t,
    area,
    slew,
    cap,
    rows,
    electrical,
    pass: !electrical && !report.count && area <= c.budget,
  };
}
export function caseOptions(c) {
  const solutions = [];
  for (let size = 0; size <= 3; size++)
    for (let buf = 0; buf <= 3; buf++)
      for (let wire = 0; wire <= 2; wire++)
        for (let skew = -100; skew <= 100; skew += 5) {
          const p = { size, buf, wire, skew, t: c.target };
          if (c.limit) {
            const base = evaluateCase(c, p);
            p.t += Math.max(0, ...base.rows.filter((r, i) => c.rows[i][8]).map((r) => -r.slack));
          }
          const result = evaluateCase(c, p);
          if (result.pass) solutions.push({ ...p, worst: result.worst, area: result.area });
        }
  return solutions.sort(
    (a, b) => a.t - b.t || a.area - b.area || b.worst - a.worst || Math.abs(a.skew) - Math.abs(b.skew),
  );
}
export function sampleReport(after = false) {
  const path = (mode, start, end, kind, arrival, required) => {
    const setup = kind === 'max',
      slack = round(setup ? required - arrival : arrival - required, 3);
    const f = (n) => n.toFixed(3);
    return [
      'Scenario: ' + mode,
      'Startpoint: ' + start + ' (rising edge-triggered flip-flop)',
      'Endpoint: ' + end + ' (rising edge-triggered flip-flop)',
      'Path Group: core',
      'Path Type: ' + kind,
      '',
      f(arrival) + '   data arrival time',
      '',
      f(required) + '   data required time',
      '--------------------------------------',
      f(required) + '   data required time',
      f(-arrival) + '   data arrival time',
      '--------------------------------------',
      f(slack) + '   slack (' + (slack < 0 ? 'VIOLATED' : 'MET') + ')',
      '',
    ].join('\n');
  };
  return [
    path('func_ss', 'in0/Q', 'acc/D', 'max', after ? 0.908 : 0.967, 0.93),
    path('func_ss', 'in1/Q', 'acc/D', 'max', after ? 0.921 : 0.941, 0.93),
    path('func_ss', 'in4/Q', 'out/D', 'max', after ? 0.94 : 0.921, 0.93),
    path('func_ff', 'in0/Q', 'acc/D', 'min', after ? 0.066 : 0.048, 0.06),
    path('scan_ff', 'scan0/Q', 'scan1/SI', 'min', after ? 0.058 : 0.062, 0.07),
  ].join('\n');
}
