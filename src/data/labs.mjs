import { makeQuestion, chapters } from './course.mjs';
import {
  sta,
  ocv,
  stats,
  range,
  round,
  eco,
  balanceSkews,
  skewBest,
  frontier,
  ecoSpace,
} from '../models/timing.mjs';
import { binary } from '../models/hdl.mjs';
export const gates = ['AND', 'OR', 'XOR', 'NAND', 'NOR', 'XNOR'];
export const logic = (op, a, b) =>
  [a & b, a | b, a ^ b, 1 - (a & b), 1 - (a | b), 1 - (a ^ b), 1 - a][
    typeof op === 'number' ? op : [...gates, 'NOT'].indexOf(op)
  ];
export const n = (key, label, init, min, max, step = 1, unit = '') => ({
  key,
  label,
  init,
  min,
  max,
  step,
  unit,
});
export const choose = (key, label, init, items) => ({ key, label, init, items });
const bit = (key, label = key.toUpperCase(), init = 0) => choose(key, label, init, ['0', '1']);
const ps = (key, label, init, min, max, step = 5) => n(key, label, init, min, max, step, 'ps');
const yn = (key, label, init = 0) => choose(key, label, init, ['关闭', '开启']);
export const labs = [];
function lab(title, goal, controls, model, t1, t2, advice, quiz, special = {}) {
  const id = labs.length + 1,
    unit = chapters.find((c) => c.labs.includes(id)).id;
  const initial = { ...Object.fromEntries(controls.map((c) => [c.key, c.init])), ...special };
  labs.push({
    id,
    unit,
    title,
    goal,
    controls,
    initial,
    model,
    tasks: [t1, t2].map(([label, test]) => ({ label, test })),
    advice,
    quiz: makeQuestion(quiz, 'lab' + id, unit, 'lab/' + id),
  });
}
const res = (metrics, detail, extra = {}) => ({ metrics, detail, ...extra });
export const truth = (a, b, y) => [binary(a), binary(b), binary(y)];
const gateInputs = [bit('a'), bit('b')];
const ff = { q: 0, hist: [], hits: 0, stage: 0, count: 0 };
export function edge(id, p) {
  let { q, hist, hits, stage, count } = p,
    d = p.d;
  if (id === 7) {
    q = p.kind
      ? [
          [q, 0],
          [1, 1 - q],
        ][p.j][p.k]
      : p.d;
    d = p.kind ? p.j * 2 + p.k : p.d;
  }
  if (id === 8) {
    q = p.rst ? 0 : p.en ? (q + 1) % p.mod : q;
    d = p.rst ? 2 : p.en;
  }
  if (id === 9) {
    const match = stage === 2 && d;
    hits += +match;
    stage = d ? 1 : stage === 1 ? 2 : 0;
    q = +match;
  }
  return {
    ...p,
    q,
    hits,
    stage,
    count: count + 1,
    hist: [...hist, { d, q, hits, stage, kind: p.kind }].slice(-48),
  };
}
export function cell(x, y) {
  const legal =
    !(x >= 4 && x <= 6 && y >= 2 && y <= 5) &&
    ![
      [1, 1],
      [2, 6],
      [9, 4],
    ].some((t) => t[0] === x && t[1] === y);
  const cost =
    Math.abs(1 - x) +
    Math.abs(1 - y) +
    Math.abs(2 - x) +
    Math.abs(6 - y) +
    Math.abs(9 - x) +
    Math.abs(4 - y);
  return { legal, cost };
}
const signed = (x) => (x >= 8 ? x - 16 : x);
lab(
  '逻辑门与真值表',
  '切换两个输入，检查输出与真值表的对应行。',
  [choose('op', '逻辑门', 0, gates), ...gateInputs],
  (p) => {
    const y = logic(p.op, p.a, p.b);
    return res(
      [
        ['输入 A', p.a],
        ['输入 B', p.b],
        ['输出 Y', y],
      ],
      '当前为 ' +
        gates[p.op] +
        ' 门。' +
        [
          '两路同为 1 时输出 1。',
          '只要有一路为 1，输出就是 1。',
          '两路输入不同时输出 1。',
          '先求与，再把结果取反。',
          '两路均为 0 时输出 1。',
          '两路输入相同时输出 1。',
        ][p.op],
      { y },
    );
  },
  ['用 AND 门让 Y 变为 1。', (p, r) => !p.op && r.y],
  ['换成 XOR，令两路输入不同且输出为 1。', (p, r) => p.op === 2 && r.y],
  '试着对比 OR 和 XOR 在 11 这一行的区别。',
  'NAND 的两路输入都为 1，Y 是？|0|1|浮置|先与后反相。',
);
lab(
  'CMOS 导通路径',
  '沿 PMOS 与 NMOS 网络找出真正导通的支路。',
  [choose('op', '门型', 0, ['NAND', 'NOR']), ...gateInputs],
  (p) => {
    const y = logic(p.op + 3, p.a, p.b);
    return res(
      [
        ['上拉网络', y ? '导通' : '截止'],
        ['下拉网络', y ? '截止' : '导通'],
        ['输出 Y', y],
      ],
      (p.op ? '下拉并联，只需一个输入为高。' : '下拉串联，需要两个输入同时为高。') +
        '亮色表示单管导通，整条通路连通才驱动输出。',
      { y },
    );
  },
  ['让 NAND 的下拉路径完整导通。', (p, r) => !p.op && !r.y],
  ['切换到 NOR，让两个 PMOS 串联导通。', (p, r) => p.op === 1 && r.y],
  'PMOS 的栅极为低时导通。',
  'NOR 的 A=0、B=1，哪一管能下拉？|B 控制的 NMOS|A 控制的 NMOS|A 控制的 PMOS|B 为高，打开并联下拉的一支。',
);
export function cube(mask) {
  const ones = range(8).filter((i) => (mask >> i) & 1);
  const constants = ones.length
    ? ['A', 'B', 'C'].flatMap((c, j) =>
        ones.every((x) => ((x ^ ones[0]) & (4 >> j)) === 0) ? [((4 >> j) & ones[0] ? '' : '¬') + c] : [],
      )
    : [];
  return {
    ones,
    expression: !ones.length
      ? '0'
      : ones.length === 2 ** (3 - constants.length)
        ? constants.join('·') || '1'
        : 'Σm(' + ones.join(',') + ')',
  };
}
lab(
  '卡诺图与跨边界分组',
  '点选图中的格子，观察哪个变量可以从与项中消去。',
  [],
  (p) => {
    const { ones, expression } = cube(p.mask);
    return res(
      [
        ['选中最小项', ones.length],
        ['为零的格数', 8 - ones.length],
        ['单组表达式', expression],
      ],
      '行代表 A，列按 BC 的格雷序排列。无法合成单个矩形时列出最小项，最左与最右视为相邻。',
      { ones, expression },
    );
  },
  ['只选中 m0、m2、m4、m6，化成 ¬C。', (p) => p.mask === 85],
  ['改成只覆盖 A=1 的整行。', (p) => p.mask === 240],
  '编号来自 ABC 的二进制值，末位 C 为 0 的编号均为偶数。',
  'm0 和 m4 只在哪一位上不同？|A|B|C|000 与 100 只改变最高位。',
  { mask: 0 },
);
const arith = [n('a', '操作数 A', 3, 0, 15), n('b', '操作数 B', 2, 0, 15)];
lab(
  '全加器与进位链',
  '沿低位到高位跟踪四级全加器。',
  [...arith, bit('cin', '输入进位 Cin')],
  (p) => {
    let c = p.cin;
    const rows = range(4).map((i) => {
      let a = (p.a >> i) & 1,
        b = (p.b >> i) & 1,
        s = a + b + c,
        v = [i, a, b, c, s & 1, s >> 1];
      c = s >> 1;
      return v;
    });
    const sum = p.a + p.b + p.cin;
    return res(
      [
        ['低四位', binary(sum, 4)],
        ['最终进位', c],
        ['完整结果', sum],
      ],
      '每行的 Cout 将送往更高位的 Cin。表格从最低位开始。',
      { table: [['位', 'A', 'B', 'Cin', 'Sum', 'Cout'], ...rows], sum, c },
    );
  },
  ['用 7 加 1，观察进位到达最高位，保持 Cin=0。', (p) => p.a === 7 && p.b === 1 && !p.cin],
  [
    '令 Cin=1，四级进位全为 1 且低四位为零。',
    (p, r) => p.cin && r.sum === 16 && r.table.slice(1).every((row) => row[5]),
  ],
  '让 A 的四位全部为 1，B 输入零。',
  '在 1111+0000 且 Cin 为 1 时，完整结果是什么？|10000|1111|0001|进位穿过全部四级。',
);
lab(
  '四位 ALU 与标志位',
  '区分回卷、无符号进位和有符号溢出。',
  [choose('op', '运算', 0, ['A + B', 'A − B', 'A & B', 'A ^ B']), ...arith],
  (p) => {
    const { a, b, op } = p,
      r = [a + b, a - b, a & b, a ^ b][op],
      y = r & 15,
      v = [signed(a) + signed(b), signed(a) - signed(b), 0, 0][op],
      c = +(op === 0 ? r > 15 : op === 1 && r >= 0),
      o = +(v > 7 || v < -8);
    return res(
      [
        ['输出', binary(y, 4)],
        ['C · 进位', c],
        ['V · 溢出', o],
      ],
      '按无符号解释输出是 ' + y + '，按补码是 ' + signed(y) + '。减法时 C=1 表示没有借位。',
      {
        table: [
          ['信号', '位串', '无符号', '补码'],
          ...[
            [a, 'A'],
            [b, 'B'],
            [y, 'Y'],
          ].map(([x, l]) => [l, binary(x, 4), x, signed(x)]),
        ],
        c,
        o,
      },
    );
  },
  ['做一次 C=0、V=1 的加法。', (p, r) => !p.op && !r.c && r.o],
  ['再做一次 C=1、V=0 的加法。', (p, r) => !p.op && r.c && !r.o],
  '对比 7+1 和 15+1。',
  '4 位 1111+0001 的 C 与 V 是？|C=1，V=0|C=0，V=1|C=1，V=1|补码下是 −1 加 1，没有有符号溢出。',
);
lab(
  '组合逻辑与穷举验证',
  '给选择器配两条数据线，在全部输入上排查反例。',
  [
    choose('lo', 'sel = 0 时', 0, ['a', 'b', '~a', '~b']),
    choose('hi', 'sel = 1 时', 0, ['a', 'b', '~a', '~b']),
    yn('invert', '输出取反'),
  ],
  (p) => {
    const rows = range(8).map((i) => {
      const s = i >> 2,
        a = (i >> 1) & 1,
        b = i & 1,
        y = [a, b, 1 - a, 1 - b][s ? p.hi : p.lo] ^ p.invert;
      return [s, a, b, s ? b : a, y, y === (s ? b : a) ? '通过' : '不符'];
    });
    const passed = rows.filter((x) => x[5] === '通过').length;
    return res(
      [
        ['通过', passed + '/8'],
        [
          '首个反例',
          rows
            .find((x) => x[5] === '不符')
            ?.slice(0, 3)
            .join('') ?? '无',
        ],
      ],
      '规格为 sel ? b : a。把选线与输出反相合起来分析。',
      { table: [['sel', 'a', 'b', '期望', '实际', '比较'], ...rows], passed },
    );
  },
  ['直接选线，8 组全部通过。', (p, r) => !p.invert && r.passed === 8],
  ['保留输出反相，用另一种等价接法通过。', (p, r) => p.invert && r.passed === 8],
  '两次反相会还原原信号。',
  '选择器接反两条数据线，8 组中错几组？|4|2|8|两位数据不同时出错，两个选择值各有两种。',
);
lab(
  '触发器与沿后波形',
  '先设置输入，再单步触发时钟。',
  [choose('kind', '触发器', 0, ['D', 'JK']), bit('d'), bit('j'), bit('k')],
  (p) =>
    res(
      [
        ['上升沿数', p.count],
        ['Q', p.q],
        ['下一拍', edge(7, p).q],
      ],
      '波形展示沿后状态。改变输入不会立即更新 Q，只有按下时钟才会采样。',
    ),
  ['用 D 型采样一个 1。', (p) => p.hist.some((x) => !x.kind && x.d === 1 && x.q === 1)],
  [
    '切到 JK，把 J、K 都设为 1，连续翻转两次。',
    (p) => p.hist.length >= 2 && p.hist.slice(-2).every((x) => x.kind === 1 && x.d === 3),
  ],
  '输入改变后记得按「上升沿」。',
  'D=1 经过一个有效边沿后，随即把 D 归零但不再触发，Q 为？|1|0|未知|采样值维持到下个有效沿。',
  ff,
);
lab(
  '同步计数器',
  '观察使能停顿、同步复位和回卷的先后顺序。',
  [n('mod', '计数模数', 10, 2, 16), bit('rst', '同步复位'), bit('en', '计数使能', 1)],
  (p) =>
    res(
      [
        ['当前 Q', p.q],
        ['下一拍', edge(8, p).q],
        ['已采样', p.count],
      ],
      '只有使能有效才继续计数。修改模数会重新开始。',
    ),
  ['让计数值到达 3，随后关闭使能并保持一拍。', (p) => p.hist.at(-1)?.d === 0 && p.q === 3],
  [
    '把模数改成 4，实际走过 3 到 0 的回卷。',
    (p) => p.mod === 4 && p.hist.some((x, i) => x.d === 1 && x.q === 0 && p.hist[i - 1]?.q === 3),
  ],
  '复位清零与从末值回卷是两种不同的状态变化。',
  '模 4，初始 2，en 依次为 1、0、1 且无复位，结果是？|0|1|3|沿后序列为 3、3、0。',
  ff,
);
lab(
  '重叠序列检测器',
  '向状态机逐位送入数据，观察 101 命中。',
  [bit('d', '串行输入')],
  (p) =>
    res(
      [
        ['当前状态', ['空', '1', '10'][p.stage]],
        ['命中脉冲', p.q],
        ['累计命中', p.hits],
      ],
      '命中之后保留最后的 1。最近输入为 ' + (p.hist.map((x) => x.d).join('') || '空') + '。',
    ),
  ['逐位送入 101，出现一次命中。', (p) => p.hits >= 1],
  [
    '让连续五位 10101 出现两次重叠命中。',
    (p) =>
      p.hist
        .map((x) => x.d)
        .join('')
        .includes('10101'),
  ],
  '每选一位，按一次上升沿。第一轮成功后再送入 0 和 1。',
  '已匹配 10，收到 1，新的有效前缀是什么？|1|10|空|最后的 1 可以复用。',
  ff,
);

lab(
  '流水线与反压',
  '把固定逻辑拆成多级，衡量吞吐和首笔延迟。',
  [
    n('k', '流水级数', 1, 1, 6),
    n('items', '输入笔数', 8, 2, 16),
    n('stall', '全局停顿拍数', 1, 0, 4),
    ps('reg', '寄存器开销', 60, 20, 150, 10),
  ],
  (p) => {
    const cycle = 900 / p.k + p.reg,
      clocks = p.k + p.items - 1 + p.stall,
      total = cycle * clocks;
    return res(
      [
        ['周期', cycle + ' ps'],
        ['总拍数', clocks],
        ['总时间', total + ' ps'],
      ],
      '900 ps 组合逻辑均匀切分。首笔无停顿延迟 ' +
        p.k * cycle +
        ' ps，理想吞吐为 ' +
        round(1000 / cycle) +
        ' G 笔/秒。图中停顿安排在第 2 拍开始。',
      { cycle, clocks, total },
    );
  },
  [
    '8 笔、三级、无停顿、开销 60 ps，达到 10 拍交付。',
    (p) => p.items === 8 && p.k === 3 && !p.stall && p.reg === 60,
  ],
  [
    '仍为 8 笔、开销 60 ps，保留两拍停顿，让总时间小于 3300 ps。',
    (p, r) => p.items === 8 && p.stall === 2 && p.reg === 60 && r.total < 3300,
  ],
  '每级延迟均分，增加级数也会增加填充成本。',
  '三级处理 8 笔，中途停顿 2 拍，共用几拍？|12|10|24|3+8−1+2。',
);
lab(
  '数据冒险与旁路',
  '调整生产者与消费者，决定转发还是插气泡。',
  [
    choose('type', '上一条指令', 0, ['ALU', 'Load']),
    n('rd', '写寄存器 rd', 3, 0, 7),
    n('rs', '读寄存器 rs', 1, 0, 7),
    yn('use', '实际读 rs', 1),
    yn('fwd', '开启旁路', 1),
  ],
  (p) => {
    const hit = !!(p.use && p.rd && p.rd === p.rs),
      bubble = hit ? (p.fwd ? p.type : 2) : 0;
    return res(
      [
        ['RAW 相关', hit ? '存在' : '无'],
        ['停顿', bubble + ' 拍'],
        ['数据来源', !hit || !p.fwd ? '寄存器堆' : p.type ? 'MEM/WB' : 'EX/MEM'],
      ],
      '假设五级流水，寄存器堆同拍先写后读。Load 的数据要到 MEM 阶段末尾才可用。',
      {
        hit,
        bubble,
        table: [
          ['指令', '1', '2', '3', '4', '5', '6', '7', '8'],
          [p.type ? 'LD' : 'ADD', 'IF', 'ID', 'EX', 'MEM', 'WB', '—', '—', '—'],
          [
            '使用者',
            '—',
            'IF',
            'ID',
            ...Array(bubble).fill('等待'),
            'EX',
            'MEM',
            'WB',
            ...Array(2 - bubble).fill('—'),
          ],
        ],
      },
    );
  },
  ['制造真实 ALU 依赖，并用转发做到零停顿。', (p, r) => r.hit && !r.bubble],
  ['让 Load 的消费者需要停顿恰好一拍。', (p, r) => p.type === 1 && r.bubble === 1],
  '让源和目标寄存器相同，并避免 0 号寄存器。',
  '关闭旁路且发生真实 RAW 相关，这个模型需要等几拍？|2|0|1|依赖指令等到生产者 WB 才能在 ID 读到新值。',
);
lab(
  'CDC 脉冲采样',
  '移动源脉冲，找出完全错过的事件。',
  [
    n('start', '源脉冲起点', 3, 1, 18, 1, 'ns'),
    n('width', '高电平宽度', 10, 1, 22, 1, 'ns'),
    n('period', '接收周期', 10, 5, 14, 1, 'ns'),
  ],
  (p) => {
    const times = range(8).map((i) => i * p.period),
      samples = times.map((t) => +(t >= p.start && t < p.start + p.width)),
      hit = samples.reduce((a, b) => a + b, 0);
    const near = times.some((t) => t === p.start || t === p.start + p.width);
    return res(
      [
        ['一级高电平', hit + ' 拍'],
        ['二级输出', hit ? '已采到' : '漏采'],
        ['边沿重合', near ? '有风险' : '无'],
      ],
      '理想采样中左闭右开。边沿重合时真实器件可能亚稳，此模型不能预测其结果。',
      {
        hit,
        near,
        waves: [
          ['接收沿', times],
          ['一级 Q', samples],
          ['二级 Q', [0, ...samples.slice(0, -1)]],
        ],
      },
    );
  },
  ['周期 10 ns，制造一次没有边沿重合的漏采。', (p, r) => p.period === 10 && !r.hit && !r.near],
  [
    '仍用 10 ns 周期，让一级连续采到两次高电平，避开重合。',
    (p, r) => p.period === 10 && r.hit === 2 && !r.near,
  ],
  '固定起点 3 ns，调整脉冲末端到 10 ns 之前或 20 ns 之后。',
  '一级未采到脉冲时，增加一级同步器能恢复事件吗？|不能|必然能|只看逻辑门数量|没有采样到的电平无法向后传播。',
);
lab(
  '综合与门级映射',
  '比较串行、平衡和加大驱动的选择。',
  [
    choose('shape', '结构', 0, ['串接', '平衡树']),
    choose('drive', '驱动等级', 0, ['X1', 'X2', 'X4']),
    n('inputs', '输入位数', 8, 4, 16, 2),
  ],
  (p) => {
    const level = p.shape ? Math.ceil(Math.log2(p.inputs)) : p.inputs - 1,
      delay = level * [44, 34, 27][p.drive],
      area = (p.inputs - 1) * [1, 1.5, 2.5][p.drive];
    return res(
      [
        ['级数', level],
        ['关键路径', delay + ' ps'],
        ['面积', area],
      ],
      '所有二输入门延迟相同的简化模型。共 ' +
        (p.inputs - 1) +
        ' 个门，X1、X2、X4 每级延迟分别为 44、34、27 ps。',
      {
        level,
        delay,
        area,
        bars: [
          ['当前', delay],
          ['串接 X1', (p.inputs - 1) * 44],
          ['平衡 X1', Math.ceil(Math.log2(p.inputs)) * 44],
        ],
      },
    );
  },
  ['8 个输入，保持面积 7，把深度降到 3。', (p, r) => p.inputs === 8 && r.area === 7 && r.level === 3],
  [
    '8 个输入，延迟不超过 110 ps，面积不超过 11。',
    (p, r) => p.inputs === 8 && r.delay <= 110 && r.area <= 11,
  ],
  '先重构平衡树，再考虑适度增加驱动。',
  '8 个输入合成一棵二输入与树，需要多少只门？|7|8|3|每个门把待合并信号数减少一。',
);
export function lut(slew, cap) {
  const u = (slew - 20) / 40,
    v = (cap - 10) / 20;
  return round((1 - u) * (1 - v) * 20 + u * (1 - v) * 30 + (1 - u) * v * 40 + u * v * 70);
}
lab(
  'Liberty 双线性插值',
  '沿输入转换和负载两轴，在四个表点间查延迟。',
  [ps('slew', '输入转换时间', 20, 20, 60), n('cap', '输出负载', 10, 10, 30, 1, 'fF')],
  (p) => {
    const u = (p.slew - 20) / 40,
      v = (p.cap - 10) / 20,
      d = lut(p.slew, p.cap);
    return res(
      [
        ['u', round(u, 3)],
        ['v', round(v, 3)],
        ['单元延迟', d + ' ps'],
      ],
      '先沿转换时间方向插值得到 ' +
        round(20 + u * 10) +
        ' ps 和 ' +
        round(40 + 30 * u) +
        ' ps，再按负载占比 v 混合。',
      {
        d,
        table: [
          ['Slew / Load', '10 fF', '30 fF'],
          ['20 ps', '20 ps', '40 ps'],
          ['60 ps', '30 ps', '70 ps'],
          [p.slew + ' ps', round(20 + 10 * u) + ' ps', round(40 + 30 * u) + ' ps'],
        ],
      },
    );
  },
  ['把两轴都移到中点，使延迟等于 40 ps。', (p) => p.slew === 40 && p.cap === 20],
  ['取 60 ps 输入转换，找到延迟恰好为 50 ps 的负载。', (p, r) => p.slew === 60 && r.d === 50],
  '第二个任务沿 30 至 70 ps 区间插值。',
  '输入转换 20 ps，负载 20 fF，插值得到多少？|30 ps|35 ps|40 ps|在 20 与 40 之间取中点。',
);
lab(
  '动态功耗与时钟门控',
  '调整电压、负载、频率与空闲时间，估算功耗。',
  [
    n('v', '电压', 1, 0.6, 1.2, 0.05, 'V'),
    n('f', '频率', 1000, 200, 1500, 50, 'MHz'),
    n('cap', '等效电容', 100, 50, 200, 10, 'fF'),
    n('idle', '空闲比例', 50, 0, 90, 5, '%'),
    yn('gate', '门控'),
  ],
  (p) => {
    const dyn = round(((0.2 * p.cap * p.v ** 2 * p.f) / 1000) * (p.gate ? 1 - p.idle / 100 : 1)),
      leak = 4;
    return res(
      [
        ['开关', dyn + ' µW'],
        ['漏电', '4 µW'],
        ['总计', round(dyn + leak) + ' µW'],
      ],
      '每周期平均充电次数取 0.2，漏电固定。门控时只在活跃周期计算翻转，暂不计门控电路自身开销。',
      {
        dyn,
        bars: [
          ['无门控', round((0.2 * p.cap * p.v ** 2 * p.f) / 1000)],
          ['当前动态', dyn],
          ['静态', leak],
        ],
      },
    );
  },
  [
    '不门控，仅把电压调为 0.8 V，观察 12.8 µW 开关功耗。',
    (p, r) => !p.gate && p.v === 0.8 && p.f === 1000 && p.cap === 100 && r.dyn === 12.8,
  ],
  [
    '保持 1 V、1 GHz、100 fF，门控后总功耗不超过 12 µW。',
    (p, r) => p.gate && p.v === 1 && p.f === 1000 && p.cap === 100 && r.dyn <= 8,
  ],
  '总预算中先减去 4 µW，再反推空闲时间。',
  '默认 50% 空闲并开启门控时总功耗多少？|14 µW|10 µW|12 µW|20×0.5+4。',
);
lab(
  '布局、障碍与供电',
  '移动单元 U，缩短三条网络，同时避开 SRAM。',
  [
    n('x', '横坐标 X', 8, 0, 10),
    n('y', '纵坐标 Y', 1, 0, 7),
    n('current', '电流', 25, 5, 50, 5, 'mA'),
    n('tracks', '并联供电线', 1, 1, 4),
  ],
  (p) => {
    const { legal, cost } = cell(p.x, p.y),
      ir = round((0.8 * p.current) / p.tracks);
    return res(
      [
        ['总 HPWL', cost],
        ['放置', legal ? '合法' : '重叠'],
        ['IR Drop', ir + ' mV'],
      ],
      '点击或拖动到网格点。总线长为 U 到三个固定端点的曼哈顿距离之和。并联电源线每条 0.8 Ω。',
      { legal, cost, ir },
    );
  },
  ['把 U 放到合法位置，使总 HPWL 不超过 14。', (p, r) => r.legal && r.cost <= 14],
  [
    '维持上面的布局，电流至少 30 mA，压降不超 9 mV。',
    (p, r) => r.legal && r.cost <= 14 && p.current >= 30 && r.ir <= 9,
  ],
  '各坐标分别取三个端点的中位数，然后增加并联电源路径。',
  '三个独立二端网都缩短 1 格，总 HPWL 如何？|减少 3|减少 1|不变|分网求和。',
);
lab(
  '时钟树与局部偏斜',
  '改变分支缓冲，平衡三个时钟接收端。',
  [
    ps('a', '分支 A', 70, 40, 150),
    ps('b', '分支 B', 120, 40, 150),
    ps('c', '分支 C', 90, 40, 150),
    ps('root', '公共干线', 100, 50, 200),
  ],
  (p) => {
    const { a, b, c, root } = p,
      diff = Math.max(a, b, c) - Math.min(a, b, c);
    return res(
      [
        ['全局极差', diff + ' ps'],
        ['A 至 B', b - a + ' ps'],
        ['B 至 C', c - b + ' ps'],
      ],
      '每个端点的到达等于公共干线加各分支延迟。试着移动公共干线，观察极差。',
      {
        diff,
        bars: [
          ['A', a + root],
          ['B', b + root],
          ['C', c + root],
        ],
      },
    );
  },
  ['只调分支，把全局极差压到 10 ps 以内。', (p, r) => p.root === 100 && r.diff <= 10],
  ['让 A 到 B 偏斜为 +15 ps，B 到 C 偏斜为 −10 ps。', (p) => p.b - p.a === 15 && p.c - p.b === -10],
  '先把三支调为相等，再以 B 为参照移动另外两支。',
  '公共干线 120 ps，分支 85 ps，端点的插入延迟是多少？|205 ps|35 ps|85 ps|两段延迟相加。',
);
lab(
  'RC 寄生与串扰',
  '观察线长的二次效应与相邻网络翻转的影响。',
  [
    n('len', '线长', 1, 0.25, 3, 0.25, 'mm'),
    n('load', '末端负载', 10, 0, 50, 5, 'fF'),
    choose('couple', '邻线', 1, ['同向', '静止', '反向']),
  ],
  (p) => {
    const c = p.len * (80 + 20 * p.couple),
      r = p.len * 0.8;
    const delay = round(r * (c / 2 + p.load));
    return res(
      [
        ['线阻', round(r) + ' kΩ'],
        ['等效线容', c + ' fF'],
        ['Elmore τ', delay + ' ps'],
      ],
      '每毫米 0.8 kΩ、对地 80 fF、耦合 20 fF。假定等速完全重叠切换，耦合倍率取 0、1、2，忽略驱动电阻。',
      {
        delay,
        bars: [0, 1, 2].map((i) => [
          ['同向', '静止', '反向'][i],
          round(r * (((80 + i * 20) * p.len) / 2 + p.load)),
        ]),
      },
    );
  },
  [
    '末端空载，邻线静止，线长调为 2 mm 得到 160 ps。',
    (p, r) => !p.load && p.couple === 1 && p.len === 2 && r.delay === 160,
  ],
  [
    '2 mm、空载，在相邻线反向翻转下观察 192 ps。',
    (p, r) => p.couple === 2 && !p.load && p.len === 2 && r.delay === 192,
  ],
  '先把负载清零，保持线长比较三个方向。',
  '在题设模型，反向翻转时每毫米的等效电容？|120 fF|100 fF|80 fF|80+2×20。',
);

lab(
  'SDC 接口预算',
  '选择频率与外部延迟，为片内数据路径留出时间。',
  [
    n('freq', '主时钟频率', 500, 250, 1000, 50, 'MHz'),
    n('div', '派生分频比', 1, 1, 4),
    ps('external', '输入最大延迟', 600, 100, 1500, 50),
    ps('unc', '建立不确定度', 80, 0, 200, 10),
  ],
  (p) => {
    const cycle = 1000000 / p.freq,
      budget = round(cycle * p.div - p.external - 100 - p.unc);
    return res(
      [
        ['主周期', round(cycle) + ' ps'],
        ['派生周期', round(cycle * p.div) + ' ps'],
        ['组合预算', budget + ' ps'],
      ],
      '假设输入以所选同源分频时钟为参考，采样建立时间 100 ps。示例 SDC 使用 ns，需替换为真实引脚。',
      {
        budget,
        code:
          'create_clock -name core -period ' +
          round(cycle / 1000, 5) +
          ' [get_ports clk]\n' +
          (p.div > 1
            ? 'create_generated_clock -name sub -source [get_ports clk] -divide_by ' +
              p.div +
              ' [get_pins div/Q]\n'
            : '') +
          'set_input_delay -clock ' +
          (p.div > 1 ? 'sub' : 'core') +
          ' -max ' +
          p.external / 1000 +
          ' [get_ports din]\nset_clock_uncertainty -setup ' +
          p.unc / 1000 +
          ' [get_clocks ' +
          (p.div > 1 ? 'sub' : 'core') +
          ']',
      },
    );
  },
  [
    '1 GHz、不分频、外部 600 ps，把组合预算设为 250 ps。',
    (p, r) => p.freq === 1000 && p.div === 1 && p.external === 600 && r.budget === 250,
  ],
  [
    '同样 1 GHz、600 ps 输入，二分频后得到 1250 ps。',
    (p, r) => p.freq === 1000 && p.div === 2 && p.external === 600 && r.budget === 1250,
  ],
  '把外部、建立时间、预算加起来，剩下就是不确定度。',
  '源周期 1 ns，二分频后同域完整周期是多少？|2 ns|0.5 ns|1 ns|分频后周期乘二。',
);
const staControls = [ps('t', '周期 T', 1000, 750, 1300), ps('s', '捕获偏斜 s', 0, -150, 200)];
const STA = (p) => {
  const t = sta(p);
  return res(
    [
      ['Setup', t.setup + ' ps'],
      ['Hold', t.hold + ' ps'],
      ['最差余量', t.margin + ' ps'],
    ],
    '正偏斜表示捕获时钟更晚。最大、最小数据延迟均包含 Tcq。建立与保持的不确定度各取 10 ps。',
    { ...t },
  );
};
lab(
  '建立与保持时间',
  '分别检查最慢与最快数据到达时刻。',
  [
    ...staControls,
    ps('max', '最大数据延迟', 960, 750, 1100),
    ps('min', '最小数据延迟', 180, 35, 240),
    ps('su', '建立要求', 60, 25, 120),
    ps('h', '保持要求', 40, 15, 100),
  ],
  STA,
  [
    '保持 1000 ps 周期与零偏斜，通过改变数据路径让两项余量均为正。',
    (p, r) => p.t === 1000 && !p.s && p.su === 60 && p.h === 40 && r.margin > 0,
  ],
  [
    '900 ps 周期、零偏斜，调整数据延迟使两项都为 20 ps，建立 60、保持 40 ps。',
    (p, r) => p.t === 900 && !p.s && p.su === 60 && p.h === 40 && r.hold === 20 && r.setup === 20,
  ],
  'S=T+s−Dmax−tsetup−10，H=Dmin−s−thold−10，逐项移项。',
  '默认设置时，要求时间是 930 ps，到达 960 ps，哪项失败？|建立|保持|两项都失败|S 为 −30 ps，H 为 130 ps。',
);
lab(
  '时钟偏斜与极限周期',
  '固定数据路径，移动捕获沿，找到余量的平衡点。',
  staControls,
  (p) => ({
    ...STA(p),
    detail:
      '固定 Dmax=960 ps、Dmin=180 ps，建立 60 ps、保持 40 ps，两项不确定度均为 10 ps。找出两种余量均为非负的最小周期。',
  }),
  [
    '周期 1000 ps，让 Setup 和 Hold 恰好各 +50 ps。',
    (p, r) => p.t === 1000 && r.setup === 50 && r.hold === 50,
  ],
  ['找到最小可行周期，使两项同时等于零。', (p, r) => r.setup === 0 && r.hold === 0],
  '移动偏斜不会改变两项余量的和。先把总和降到零，再调偏斜。',
  '在该模型中，固定偏斜，周期缩短 40 ps 会怎样？|只扣 40 ps 建立余量|只扣 40 ps 保持余量|两项同时减少|同沿保持不依赖周期。',
);
lab(
  'OCV 降额与 CPPR',
  '检查公共时钟段产生的悲观量。',
  [
    ps('t', '周期 T', 920, 800, 1200, 10),
    ps('common', '公共段', 100, 0, 300, 10),
    ps('d', '标称数据路径', 800, 600, 950, 10),
    n('k', '早晚降额', 10, 0, 15, 1, '%'),
    yn('cppr', '移除公共悲观量'),
  ],
  (p) => {
    const r = ocv(p);
    return res(
      [
        ['晚数据', r.late + ' ps'],
        ['可回收', r.refund + ' ps'],
        ['Setup', r.slack + ' ps'],
      ],
      '建立要求 50 ps。先按公共段早晚差扣减。开启 CPPR 后，在完全相关假设下只收回这部分。',
      {
        ...r,
        bars: [
          ['标称', p.t - p.d - 50],
          ['OCV', r.raw],
          ['校正后', round(r.raw + r.refund)],
        ],
      },
    );
  },
  [
    '周期设为 940 ps，保持 800 ps 数据和 10% 降额，打开 CPPR 把负值修正为正。',
    (p, r) => p.t === 940 && p.d === 800 && p.k === 10 && p.cppr && r.raw < 0 && r.slack > 0,
  ],
  ['保持 10% 降额，让可回收量为 40 ps，并显示校正值。', (p, r) => p.k === 10 && p.cppr && r.refund === 40],
  '公共段 × 两倍降额比例，就是这里的悲观量。',
  '若公共段长度为 0，本模型下 CPPR 回收多少？|0 ps|10 ps|整段数据延迟|两分支没有重合段。',
);
lab(
  'MCMM 与端点统计',
  '同一组修改能否兼顾功能模式和扫描模式？',
  [
    ps('t', '功能周期', 900, 840, 1020, 10),
    ps('speed', '长路径提速', 0, 0, 80),
    ps('pad', '短路径补延迟', 0, 0, 70),
  ],
  (p) => {
    const raw = [
      p.t - 940 + p.speed - p.pad * 0.4,
      p.t - 900 + p.speed * 0.5,
      20 - p.speed * 0.25 + p.pad,
      35 - p.pad * 0.4,
      -22 - p.speed * 0.2 + p.pad,
    ].map((v) => round(v));
    const r = stats(raw);
    return res(
      [
        ['全局最差', r.worst + ' ps'],
        ['违例检查', r.count],
        ['仅功能 WNS', stats(raw.slice(0, 3)).wns + ' ps'],
      ],
      '表内每行代表一个独立检查。分场景判断，不将扫描路径的负值与功能正值相抵。模型以 ps 为单位。',
      {
        ...r,
        raw,
        table: [
          ['模式', '检查', '端点', '余量 / ps'],
          ...raw.map((v, i) => [
            i < 3 ? '功能' : '扫描',
            i === 2 || i === 4 ? 'Hold' : 'Setup',
            'U' + (i + 1) + '/D',
            v,
          ]),
        ],
      },
    );
  },
  [
    '让功能模式完全通过，但保留扫描保持违例。',
    (p, r) => Math.min(...r.raw.slice(0, 3)) >= 0 && r.raw[4] < 0,
  ],
  ['功能周期不超过 900 ps，所有视图均通过。', (p, r) => p.t <= 900 && r.worst >= 0],
  '提速释放建立余量，但也可能加重保持问题。补延迟后要回看第一行。',
  '扫描保持为 −2 ps，其他均正，当前最差余量是多少？|−2 ps|0 ps|2 ps|保留最差的负值。',
);
export const ecoControls = [
  n('size', '驱动升级', 0, 0, 3),
  n('buf', '延迟缓冲数', 0, 0, 3),
  n('wire', '布线优化', 0, 0, 2),
  ps('skew', '偏斜调整', 0, -160, 160),
];
export const views = ['功能 · 慢角', '功能 · 快角', '扫描 · 慢角', '扫描 · 快角'];
const ecoResult = (p) => {
  const r = eco(p);
  return res(
    [
      ['最差余量', r.margin + ' ps'],
      ['电气违规', r.electrical],
      ['面积增量', r.area + ' / 11'],
    ],
    '驱动每级面积 +2，延迟缓冲每级 +1，布线优化每级 +2。模型中加速有利建立，延迟有利保持，各场景敏感度不同。',
    {
      ...r,
      table: [['视图', 'Setup / ps', 'Hold / ps'], ...views.map((x, i) => [x, r.setup[i], r.hold[i]])],
    },
  );
};
lab(
  '多场景 ECO 修复',
  '在四个视图下同时修复时序、电气和面积。',
  [ps('t', '目标周期', 1000, 900, 1100, 10), ...ecoControls],
  ecoResult,
  ['保持周期 1000 ps，在面积限制内修到全部通过。', (p, r) => p.t === 1000 && r.pass],
  ['周期改为 950 ps，保持全部通过。', (p, r) => p.t === 950 && r.pass],
  '先提高驱动与布线等级解除电气违规，再加延迟缓冲修保持。最后微调时钟。',
  '某方案时序全部通过，电气违规为 1、面积为 9，能交付吗？|不能|可以|只需增加周期|约束需同时满足。',
);
lab(
  '静态冒险与冗余覆盖',
  '改变两路延迟，观察重新汇合的信号是否出现短暂低电平。',
  [
    n('off', '旧项撤销', 3, 1, 9, 1, 'ns'),
    n('on', '新项建立', 3, 1, 9, 1, 'ns'),
    yn('cover', '加入 B·C 冗余项'),
  ],
  (p) => {
    const width = p.cover ? 0 : Math.max(0, p.on - p.off),
      times = range(12);
    return res(
      [
        ['低脉冲', width + ' ns'],
        ['稳态输出', 1],
        ['与项数', p.cover ? 3 : 2],
      ],
      'F=AB+¬AC，B=C=1。让 A 在 0 ns 下降，按理想传输延迟计算。',
      {
        width,
        waves: [
          ['AB', times.map((t) => +(t < p.off))],
          ['¬AC', times.map((t) => +(t >= p.on))],
          ['F', times.map((t) => +(p.cover || t < p.off || t >= p.on))],
        ],
      },
    );
  },
  ['制造一个 4 ns 的静态 1 冒险。', (p, r) => r.width === 4],
  ['保持两路延迟差为 4 ns，利用冗余项消除毛刺。', (p, r) => p.on - p.off === 4 && p.cover && !r.width],
  '让前一项先撤销，另一项晚四格出现。',
  '若新项比旧项撤销早 2 ns，静态 1 冒险宽度为？|0 ns|2 ns|4 ns|两项有重叠，不存在低电平空隙。',
);

lab(
  '异步 FIFO 与格雷码',
  '读指针还在同步途中，写端能否安全复用空间？',
  [n('rd', '读指针', 3, 0, 15), n('used', '实际占用', 5, 0, 8), n('lag', '尚未同步的读取', 0, 0, 8)],
  (p) => {
    const w = (p.rd + p.used) % 16,
      r = (p.rd - p.lag + 16) % 16,
      g = (x) => binary(x ^ (x >> 1), 4),
      safe = p.used + p.lag <= 8,
      full = p.used + p.lag === 8;
    return res(
      [
        ['实际占用', p.used + '/8'],
        ['写端所见', safe ? p.used + p.lag : '超出模型'],
        ['写端满', safe ? (full ? '是' : '否') : '—'],
      ],
      safe
        ? '指针按模 16 环绕，写端使用已同步的读指针判断当前满。逐拍 RTL 可以用下一写指针计算下一拍满。'
        : '写端按同步读指针最多占用 8 格，请降低实际占用或同步滞后。',
      {
        safe,
        full,
        table: [
          ['指针', '十进制', '二进制', '格雷码'],
          ...[
            [w, '本地写'],
            [p.rd, '真实读'],
            [r, '同步读'],
          ].map(([v, l]) => [l, v, binary(v, 4), g(v)]),
        ],
      },
    );
  },
  ['实际只占 6 格，但写端保守报满。', (p, r) => p.used === 6 && r.full],
  [
    '保持实际占用 6 格，让同步追平并解除满，同时让写指针绕回到 0。',
    (p, r) => p.used === 6 && !p.lag && p.rd === 10 && !r.full,
  ],
  '实际占用加上滞后读取等于写端所见占用。',
  '深度 8，真实占用 5，同步读指针滞后 3 次读取，写端所见占用？|8|2|5|这三格还不能可靠复用。',
);
lab(
  '逐路径分析与悲观量',
  '比较合流点上分开取最差与逐条配对的结果。',
  [
    ps('a', 'A 到达', 80, 30, 160),
    ps('da', 'A 后级弧', 35, 5, 80),
    ps('b', 'B 到达', 95, 30, 160),
    ps('db', 'B 后级弧', 10, 5, 80),
    ps('req', '要求时间', 110, 60, 210),
  ],
  (p) => {
    const gba = Math.max(p.a, p.b) + Math.max(p.da, p.db),
      pba = Math.max(p.a + p.da, p.b + p.db);
    return res(
      [
        ['图分析余量', p.req - gba + ' ps'],
        ['逐路径余量', p.req - pba + ' ps'],
        ['差值', gba - pba + ' ps'],
      ],
      '图分析示例将最晚到达和最慢后级弧分开取最大，逐路径按 A、B 原组合求和。实际工具还要传播 slew 和其他条件。',
      {
        gba,
        pba,
        bars: [
          ['路径 A', p.a + p.da],
          ['路径 B', p.b + p.db],
          ['混合上界', gba],
          ['要求', p.req],
        ],
      },
    );
  },
  ['让图分析报负值，逐路径却非负。', (p, r) => r.gba > p.req && r.pba <= p.req],
  ['让两种方法都通过且差值归零。', (p, r) => r.gba === r.pba && p.req >= r.gba],
  '先把要求时间放在两个计算结果之间，再让最慢的两部分来自同一分支。',
  '两条路径分别为 75+40、100+20，图分析示例上界是多少？|140 ps|120 ps|115 ps|分开取最大为 100 和 40。',
);
lab(
  'AOCV 与统计相关性',
  '分清按深度降额和按方差合成这两种估算。',
  [
    n('depth', '路径级数', 4, 1, 20),
    n('span', '跨度', 2, 1, 10, 1, 'mm'),
    n('rho', '级间相关系数', 0.5, 0, 1, 0.1),
    ps('sigma', '单级标准差', 5, 2, 12, 1),
  ],
  (p) => {
    const derate = round(1 + 0.12 / Math.sqrt(p.depth) + p.span * 0.002, 4),
      sig = round(p.sigma * Math.sqrt(p.depth + p.rho * p.depth * (p.depth - 1)));
    return res(
      [
        ['教学降额', derate],
        ['路径 σ', sig + ' ps'],
        ['3σ 增量', round(3 * sig) + ' ps'],
      ],
      '演示降额 k=1+0.12/√N+0.002L。等方差、等相关时 σ总=σ√(N+ρN(N−1))。两个指标独立展示，非库表数据。',
      {
        derate,
        sig,
        bars: [
          ['独立 σ', round(p.sigma * Math.sqrt(p.depth))],
          ['当前 σ', sig],
          ['全相关 σ', p.sigma * p.depth],
        ],
      },
    );
  },
  [
    '4 级、每级 5 ps，调到独立情形，路径 σ=10 ps。',
    (p, r) => p.depth === 4 && p.sigma === 5 && r.sig === 10,
  ],
  [
    '保持这 4 级与每级 5 ps，让相关性使 σ 翻倍到 20 ps。',
    (p, r) => p.depth === 4 && p.sigma === 5 && r.sig === 20,
  ],
  'ρ=0 与 ρ=1 是两个有用的边界。',
  '9 个彼此独立、每级 σ=4 ps 的延迟相加，σ 总计多少？|12 ps|36 ps|4 ps|4 乘以 √9。',
);
lab(
  '有用偏斜与全局收敛',
  '同时调整 B、C 时钟，在三个寄存器组成的环路中收敛。',
  [ps('b', '时钟 B', 0, -100, 100), ps('c', '时钟 C', 0, -100, 100)],
  (p) => {
    const m = balanceSkews(p.b, p.c);
    return res(
      [
        ['全局最差', m.margin + ' ps'],
        ['违例数', stats(m.values).count],
        ['搜索空间', '1,681'],
      ],
      '时钟 A 固定为 0 ps。B 和 C 每次移动 5 ps，每条边的建立余量加上捕获与发射之差，保持余量减去该差。',
      {
        ...m,
        table: [
          ['路径', 'Setup / ps', 'Hold / ps'],
          ...['A → B', 'B → C', 'C → A'].map((s, i) => [s, m.values[i * 2], m.values[i * 2 + 1]]),
        ],
      },
    );
  },
  ['让三条路径的六项检查全部非负。', (p, r) => r.margin >= 0],
  [
    '在 1,681 种组合中，把全局最差余量提高到最优值 ' + skewBest.margin + ' ps。',
    (p, r) => r.margin === skewBest.margin,
  ],
  '先缓解 A 到 B 的建立问题，再让 C 适当晚于 B，以平衡 B 到 C 的建立。',
  'B 推迟 10 ps，A 到 B 的保持余量将怎样？|少 10 ps|多 10 ps|不变|捕获时钟晚到压缩保持预算。',
);
export const front = frontier(ecoSpace());
lab(
  '帕累托前沿与签核',
  '在固定 950 ps 周期下比较面积和最差余量。',
  ecoControls,
  ecoResult,
  ['在 3,120 个候选中找出面积最小的可行方案。', (p, r) => r.pass && r.area === front[0].area],
  ['保持面积不超过 11，达到可行方案中的最大余量。', (p, r) => r.pass && r.margin === front.at(-1).margin],
  '图中高且靠左的点更理想。查看前沿表从可行点反推驱动、缓冲和偏斜组合。',
  '方案 A 面积更小且余量更大，B 能出现在前沿上吗？|不能|能|仅看总功耗|在这两个目标下 A 支配 B。',
);
export const labQuestions = labs.map((l) => l.quiz);
