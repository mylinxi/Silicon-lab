// The explanation is about the observed trace. It never infers an unobserved implementation.
const topics = [
  [2, 1, '把相同输入和不同输入分成两组。两只开关相同时，灯应该怎样？'],
  [2, 1, '数一数置位输入的个数。恰好两个为 1 与三个都为 1 是否同样通过？'],
  [1, 5, '先看 d 的最高位。扩展后的高四位能否保持原来的正负号？'],
  [2, 1, '把校验位也算进去，再数一遍 1 的总数。它必须是偶数。'],
  [7, 6, '固定 sel，只改变没有选中的一路，输出应该随它变化吗？'],
  [5, 4, '先手算 a + b + cin，再把两位结果分成进位和本位。'],
  [6, 5, '把同一串位分别当作无符号数和补码。检查输入同号时，和的符号有没有反转。'],
  [7, 6, '从请求的最高位向低位看。位置从 0 编号，别把位置和请求值混在一起。'],
  [7, 6, '把八组输入按 a 分成两半。分别看每半段的输出跟随 b 还是 c。'],
  [6, 5, '用九位保留数学和。分别检查和等于 255、刚超过 255 时，结果与饱和标志是否一致。'],
  [11, 7, '本拍应当清零、写入还是保持？特别检查没使能时，新输入能否改写上拍值。'],
  [11, 8, '先检查复位和使能。计到 9 后，下一拍要根据 en 区分停留和回到 0。'],
  [10, 7, '连续两个高电平只含一个上升沿。比较上一拍采到的 d 和当前 d，别忘了复位。'],
  [10, 7, '标出最低位。本拍 din 应该落在哪一端？旧的每一位又移到哪里？'],
  [12, 9, '沿时间往回看，复位后最近三次输入是否正好构成 101？命中后还能保留哪个前缀？'],
  [15, 10, '每拍先判断 flush。没有有效数据时需要停顿吗？有效且就绪时才真正交接。'],
  [14, 11, '寄存器编号相同还不够。分别核对上级类型、本级是否读取、目标寄存器是否为 0。'],
  [14, 11, '分别给 EX 和 MEM 检查有效性和命中。两级同时可用时，哪个提供更新的结果？'],
  [15, 10, '先看上拍槽是否已满。若已满且下游没有接收，能把槽里的数据换成新值吗？'],
  [21, 26, '与相邻二进制位比较，从最高位往下找。两个相邻计数对应的格雷码只应改变一位。'],
  [21, 26, '从最高位向低位逐个恢复。下一位应使用已经恢复的高一位，还是未经转换的输入位？'],
  [21, 26, '先还原读写指针。深度为 8，满时两个二进制指针相差一整圈。再观察格雷码高两位。'],
  [25, 7, '按复位、扫描、正常加载的顺序查。本拍如果是扫描，si 应进入最低位。'],
  [24, 15, '按 active、test_en 列出四种模式。即使正常逻辑休眠，测试模式仍需要看到数据。'],
  [11, 8, '先看复位与清零，再看使能。四个控制信号中应该有且只有一个为 1。'],
  [6, 5, '把上拍的 q 与这次 d 相加。结合使能和饱和模式决定是保持、钳位还是回卷。'],
];
function pairs(names, values) {
  return names.map((s, i) => s.name + '=' + values[i]).join('  ');
}
export function counterexample(q, result) {
  const i = result?.first,
    row = result?.checks?.[i];
  const topic = topics[q?.id - 1];
  if (!row || !topic || row.pass) return null;
  const prev = i > 0 ? result.checks[i - 1] : null;
  const [lesson, lab, question] = topic;
  const outputs = [];
  q.outputs.forEach(({ name, width }, j) => {
    const actual = row.got[j],
      expected = row.expected[j];
    if (actual === expected) return;
    const bits = Array.from(expected, (b, k) => (b !== actual[k] ? width - k - 1 : -1)).filter(
      (n) => n >= 0,
    );
    outputs.push({ name, actual, expected, bits, width });
  });
  if (!outputs.length) return null;
  const unknown = outputs.some((d) => /[xz]/i.test(d.actual));
  return {
    index: i + 1,
    inputs: pairs(q.inputs, row.input),
    previous: q.clock && prev ? pairs(q.outputs, prev.got) : '',
    previousInput: q.clock && prev ? pairs(q.inputs, prev.input) : '',
    outputs,
    unknown,
    lesson,
    lab,
    question: unknown ? '输出里出现 X 或 Z。先核对端口连接、复位和每条赋值分支，再检查数值。' : question,
  };
}
export function retryQueue(profile) {
  return Object.entries(profile.drafts)
    .filter(([id, d]) => d.recheck && +id >= 1 && +id <= 24)
    .sort(([, a], [, b]) => b.at - a.at)
    .map(([id, d]) => ({ id: +id, ...d.recheck }));
}
