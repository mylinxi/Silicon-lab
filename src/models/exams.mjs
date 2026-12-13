import { sta, round, stats, range } from './timing.mjs';
import { lut } from '../data/labs.mjs';
import { binary } from './hdl.mjs';
const f = (label, value, unit, rule, err = '注意单位、有效位宽与运算方向。') => ({
  label,
  value,
  unit,
  rule,
  err,
});
const exam = (title, text, hint, fields) => ({ title, text, hint, fields });
export function makeExam(id, seed = 0) {
  let state = ((seed + 17) * 13007 + id * 2207) >>> 0;
  const rand = (a, b) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return a + Math.floor((state / 4294967296) * (b - a + 1));
  };
  switch (id) {
    case 1: {
      const x = 8 + ((seed * 5 + 3) % 8),
        v = x - 16,
        a = (x >> 1) & 1,
        b = x & 1;
      return exam(
        '给传感器数据解码',
        '一个 4 位补码寄存器读到 ' +
          binary(x, 4) +
          '。把这个数送到 8 位有符号数据通道。再将其最低两位作为 CMOS NAND 门输入。位串答案请写足 8 位。',
        '符号位为 1 时，从无符号值减去 16。NAND 只有两路都为高时下拉。',
        [
          f('对应的十进制值', v, '', x + ' − 16 = ' + v, '最高位的权重是 −8。'),
          f(
            '扩展后的位串',
            binary(v, 8),
            '二进制',
            '在原数据左边复制四个符号位，得到 ' + binary(v, 8) + '。',
            '不要补零，负数要复制符号位。',
          ),
          f(
            'NAND 稳态输出',
            1 - a * b,
            '0 或 1',
            '令 A=' + a + '，B=' + b + '，输出为 ¬(A·B) = ' + (1 - a * b) + '。',
          ),
        ],
      );
    }
    case 2: {
      const a = rand(1, 15),
        b = rand(1, 15),
        x = rand(1, 5),
        y = rand(x + 1, x + 7),
        overflow = Number(((a ^ b) & 8) === 0 && !!((a ^ (a + b)) & 8));
      return exam(
        '加法结果与冒险窗口',
        '两个 4 位操作数 ' +
          binary(a, 4) +
          ' 与 ' +
          binary(b, 4) +
          ' 相加，无输入进位。另一条重汇合逻辑中，旧项在 ' +
          x +
          ' ns 撤销，新项在 ' +
          y +
          ' ns 建立，期间没有其他覆盖项。使用理想传输延迟。',
        '先算完整和，再检查最高进位与符号变化。毛刺宽度是失去覆盖的时间。',
        [
          f('四位和，按无符号读数', (a + b) % 16, '', a + ' + ' + b + ' = ' + (a + b) + '。保留低四位。'),
          f(
            '无符号进位 C',
            +(a + b >= 16),
            '0 或 1',
            a + b >= 16 ? '数学和达到或超过 16，进位为 1。' : '数学和未达到 16，进位为 0。',
            '不要用符号位代替进位。',
          ),
          f(
            '补码溢出 V',
            overflow,
            '0 或 1',
            overflow ? '两数同号且结果符号翻转，V=1。' : '两个数异号或结果符号未变，V=0。',
          ),
          f('低脉冲宽度', y - x, 'ns', y + ' − ' + x + ' = ' + (y - x) + ' ns。'),
        ],
      );
    }
    case 3: {
      const d = range(5).map(() => rand(0, 1)),
        en = [1, 0, 1, 1, rand(0, 1)];
      let a = 0,
        b = 0;
      const pairs = d.map((v, i) => {
        [a, b] = [en[i] ? v : a, a];
        return '' + a + b;
      });
      return exam(
        '按拍推导两个寄存器',
        '初始 a=b=0。每个上升沿执行 if (en) a <= d; b <= a; 其中 b 每拍都更新。d 依次为 ' +
          d.join('、') +
          '，en 依次为 ' +
          en.join('、') +
          '。写出沿后 {a,b} 的两位位串。',
        '先记录沿前 a。en=0 时只有 a 保持，b 仍读取旧 a。',
        [2, 4, 5].map((i) =>
          f(
            '第 ' + i + ' 拍后',
            pairs[i - 1],
            '二进制',
            '从初始 00 推导到第 ' + i + ' 拍，依次是 ' + pairs.slice(0, i).join('、') + '。',
            'b 取上一拍的 a，注意是否把两个寄存器都停住了。',
          ),
        ),
      );
    }
    case 4: {
      const k = rand(3, 6),
        n = rand(5, 16),
        d = rand(2, 6) * 50,
        h = rand(2, 5) * 10,
        stop = rand(1, 4),
        r = k + n - 1 + stop;
      return exam(
        '流水线中的一次反压',
        '某 ' +
          k +
          ' 级流水完成 ' +
          n +
          ' 笔输入。最慢组合段 ' +
          d +
          ' ps，寄存器及其他时序开销 ' +
          h +
          ' ps。第一笔已送出后遇到 ' +
          stop +
          ' 拍全局停顿，除此之外每拍推进。',
        '先算时钟周期和无停顿填充，再加上全局停顿。',
        [
          f('最小时钟周期', d + h, 'ps', d + ' + ' + h + ' = ' + (d + h) + ' ps。'),
          f(
            '完成全部输入所需拍数',
            r,
            '拍',
            k + ' + ' + n + ' − 1 + ' + stop + ' = ' + r + '。',
            '首笔需要填满 k 级，后续每笔增加一拍。',
          ),
          f('按最小周期计算总时间', r * (d + h), 'ps', r + ' × ' + (d + h) + ' = ' + r * (d + h) + ' ps。'),
        ],
      );
    }
    case 5: {
      const ptr = rand(1, 15),
        used = rand(2, 6),
        lag = rand(1, 8 - used),
        bins = rand(1, 5) * 10,
        k = (rand(4, 9) * bins) / 10,
        g = binary(ptr ^ (ptr >> 1), 4);
      return exam(
        '写端可见的空间',
        '深度 8 的异步 FIFO 使用 4 位带圈数指针，写指针值为 ' +
          ptr +
          '。实际占用 ' +
          used +
          ' 格，已发生但写端尚未观察到 ' +
          lag +
          ' 次读取。另有 ' +
          bins +
          ' 个有效覆盖 bin，命中 ' +
          k +
          ' 个。',
        '将二进制数与自身右移一位的结果异或。写端尚不能复用未同步的读取空间。',
        [
          f('写指针格雷码', g, '二进制', binary(ptr, 4) + ' ⊕ ' + binary(ptr >> 1, 4) + ' = ' + g + '。'),
          f(
            '写端认为还剩的格数',
            8 - used - lag,
            '格',
            '8 − ' + used + ' − ' + lag + ' = ' + (8 - used - lag) + '。',
            '读指针滞后让可用空间偏小。',
          ),
          f(
            '覆盖率，填百分数',
            (k * 100) / bins,
            '%',
            k + ' / ' + bins + ' × 100 = ' + (k * 100) / bins + '。',
          ),
        ],
      );
    }
    case 6: {
      const s = rand(1, 3) * 10 + 20,
        c = 10 + rand(1, 3) * 5,
        v = lut(s, c),
        u = rand(2, 7),
        a = rand(2, 5);
      return exam(
        '查库与映射代价',
        '输入转换时间取 20、60 ps 两行，负载取 10、30 fF 两列。表格两行分别为 [20,40] 和 [30,70] ps。当前输入转换 ' +
          s +
          ' ps，输出负载 ' +
          c +
          ' fF。串接 ' +
          u +
          ' 级相同工作点的门，单门面积 ' +
          a +
          ' µm²，忽略互连。',
        '沿 20 到 60 ps 方向先在两列内插值。然后根据负载对这两个结果插值。',
        [
          f(
            '单门延迟',
            v,
            'ps',
            'u = ' +
              (s - 20) / 40 +
              '，v = ' +
              (c - 10) / 20 +
              '。分别插值得到 ' +
              (20 + (10 * (s - 20)) / 40) +
              ' 与 ' +
              (40 + (30 * (s - 20)) / 40) +
              '，再混合为 ' +
              v +
              ' ps。',
            '确认行是输入转换，列是负载。',
          ),
          f('串接路径延迟', round(v * u), 'ps', v + ' × ' + u + ' = ' + round(v * u) + ' ps。'),
          f('总面积', a * u, 'µm²', a + ' × ' + u + ' = ' + a * u + ' µm²。'),
        ],
      );
    }
    case 7: {
      const x = rand(5, 10),
        y = rand(4, 9),
        r = rand(2, 9) / 10,
        c = rand(2, 8) * 20,
        i = rand(2, 7) * 5;
      return exam(
        '互连与供电预算',
        '某网络三点为 (1,2)、(' +
          x +
          ',3)、(2,' +
          y +
          ')。均匀线的总线阻为 ' +
          r +
          ' kΩ，总线容 ' +
          c +
          ' fF，不计驱动与负载。独立供电支路上 ' +
          i +
          ' mA 电流流过 0.6 Ω。',
        '分别计算横纵跨度。均匀 RC 的一阶矩取 R×C/2。供电压降用 mA 和 Ω 相乘。',
        [
          f('HPWL', x + y - 3, '格', '(' + x + ' − 1) + (' + y + ' − 2) = ' + (x + y - 3) + '。'),
          f(
            '互连一阶矩',
            round((r * c) / 2),
            'ps',
            r + ' × ' + c + ' / 2 = ' + round((r * c) / 2) + ' ps。',
            '这里是分布参数线，不要忘记 1/2。',
          ),
          f('支路压降', round(0.6 * i), 'mV', i + ' × 0.6 = ' + round(i * 0.6) + ' mV。'),
        ],
      );
    }
    case 8: {
      const t = rand(18, 22) * 50,
        max = t + rand(-9, 2) * 10,
        min = rand(11, 19) * 10,
        s = rand(-4, 10) * 10;
      const m = sta({ t, max, min, s });
      return exam(
        '两项余量与偏斜边界',
        '同频同相，单周期建立，同沿保持。T=' +
          t +
          ' ps，捕获减发射偏斜 s=' +
          s +
          ' ps。含 Tcq 的最慢、最快数据延迟为 ' +
          max +
          '、' +
          min +
          ' ps。建立 60 ps、保持 40 ps，两项不确定度各 10 ps。允许区间为空。',
        '建立余量加偏斜，保持余量减偏斜。分别让二者等于 0，得到下界与上界。',
        [
          f(
            '当前建立余量',
            m.setup,
            'ps',
            t + ' + (' + s + ') − ' + max + ' − 60 − 10 = ' + m.setup + ' ps。',
            '建立时，捕获时钟晚到会增加余量。',
          ),
          f(
            '当前保持余量',
            m.hold,
            'ps',
            min + ' − (' + s + ') − 40 − 10 = ' + m.hold + ' ps。',
            '保持检查不加周期。',
          ),
          f('满足建立的 s 下界', m.low, 'ps', max + ' + 60 + 10 − ' + t + ' = ' + m.low + ' ps。'),
          f(
            '满足保持的 s 上界',
            m.high,
            'ps',
            min +
              ' − 40 − 10 = ' +
              m.high +
              ' ps。' +
              (m.low > m.high ? '下界超过上界，仅偏斜无解。' : '上下界之间均满足。'),
          ),
        ],
      );
    }
    case 9: {
      const a = -rand(4, 10) * 5,
        b = -rand(1, 6) * 3,
        c = rand(2, 12),
        r = rand(4, 11) * 10,
        { wns, tns } = stats([a, b, c]),
        credit = r / 5;
      return exam(
        '端点统计与悲观量',
        '同一场景建立检查，端点 A 有两条路径 ' +
          a +
          '、' +
          (a + 8) +
          ' ps，B 为 ' +
          b +
          ' ps，C 为 +' +
          c +
          ' ps。均未做 CPPR。只针对 A 的最差路径，公共段标称 ' +
          r +
          ' ps，早晚系数 0.9 / 1.1，可完全回收。',
        '先按端点保留最差值，再统计负值。只给最后一问中的路径加公共段早晚差。',
        [
          f('原始 WNS', wns, 'ps', '取 min(0, ' + a + ', ' + b + ', ' + c + ') = ' + wns + '。'),
          f(
            '原始 TNS',
            tns,
            'ps',
            a + ' + (' + b + ') = ' + tns + '。',
            '同一端点的次差路径不应重复计入。',
          ),
          f(
            'A 原最差路径校正后余量',
            a + credit,
            'ps',
            a + ' + ' + r + ' × (1.1 − 0.9) = ' + (a + credit) + ' ps。',
          ),
        ],
      );
    }
    case 10: {
      const x = rand(4, 9),
        y = rand(5, 14),
        z = rand(1, 8);
      const list = [
        [-1, 21, x - 1, 0],
        [y, z, x, 0],
        [y + 8, z + 7, x + 2, 0],
        [y + 25, z + 20, x - 1, 1],
        [y - 2, z - 1, x + 1, 0],
      ];
      const shift = seed % 5,
        rows = list.map((_, i) => list[(i + shift) % 5]),
        win = rows.indexOf(list[1]) + 1;
      return exam(
        '在预算内选择 ECO',
        '每行按 [建立余量 ps，保持余量 ps，面积增量，电气违规数] 给出。面积上限 ' +
          (x + 1) +
          '。要求两项余量非负、电气零违规，优先选择面积最小的合格方案。\n' +
          rows.map((row, i) => '方案 ' + (i + 1) + '　[ ' + row.join('，') + ' ]').join('\n'),
        '先检查时序与电气，再核对面积上限。最差余量取两类中的较小值。',
        [
          f(
            '满足硬约束的方案数量',
            2,
            '个',
            '逐行筛选后剩下方案 ' + win + ' 和 ' + (rows.indexOf(list[4]) + 1) + '。',
          ),
          f(
            '推荐方案编号',
            win,
            '号',
            '在通过项中，方案 ' + win + ' 的面积增量只有 ' + x + '。',
            '不能只比较最优的单项时序余量。',
          ),
          f(
            '该方案最差余量',
            Math.min(y, z),
            'ps',
            'min(' + y + ', ' + z + ') = ' + Math.min(y, z) + ' ps。',
          ),
        ],
      );
    }
    default:
      throw Error('未知章节');
  }
}
export function verifyValue(input, expected) {
  const s = String(input ?? '')
    .trim()
    .replace(/−/g, '-');
  if (typeof expected === 'string') return s.replace(/^0b/i, '').replace(/[_\s]/g, '') === expected;
  return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s) && Math.abs(Number(s) - expected) < 0.001;
}
export function examRecord(old, seed, assisted, passed, now) {
  const clean = passed && !assisted;
  const retested =
    !!old.retested || !!(clean && old.passed && old.next <= now && old.lastPassSeed !== seed);
  return {
    ...old,
    seed,
    at: now,
    attempts: (old.attempts || 0) + 1,
    passed: !!old.passed || passed,
    independent: !!old.independent || clean,
    retested,
    lastPassSeed: passed ? seed : old.lastPassSeed,
    next: retested ? null : passed && (!old.passed || old.next <= now) ? now + 86400000 : old.next,
  };
}
