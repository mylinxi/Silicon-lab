import { searchIndex } from './progress.mjs';
import { sta } from './timing.mjs';
export const intros = [
  {
    id: 'xor',
    name: '逻辑门',
    topic: '异或指示灯',
    practice: 'rtl/1',
    action: '自己写 Verilog',
    read: 'lesson/2',
    readName: '逻辑门与布尔等价',
  },
  {
    id: 'glitch',
    name: '看波形',
    topic: '静态冒险',
    practice: 'builder',
    action: '搭电路跑仿真',
    read: 'lesson/8',
    readName: '静态冒险与冗余项',
  },
  {
    id: 'skew',
    name: '调时序',
    topic: '时钟偏斜',
    practice: 'lab/21',
    action: '进入实验 21',
    read: 'lesson/36',
    readName: '偏斜与周期极限',
  },
];
export function canLink(route) {
  return (
    (searchIndex.some((item) => item.link === route) && !['records', 'review'].includes(route)) ||
    intros.some((item) => route === 'try/' + item.id)
  );
}
export function publicLink(route) {
  return canLink(route) ? 'https://mylinxi.github.io/Silicon-lab/#' + route : '';
}
export function skewHint(t, s) {
  const r = sta({ t, s });
  if (r.setup < 0) return '建立余量还差 ' + -r.setup + ' ps。捕获沿再晚一些，给最慢路径多留点时间。';
  if (r.hold < 0) return '保持余量还差 ' + -r.hold + ' ps。捕获沿太晚，新数据可能过早到达。';
  if (r.margin < r.best) return '两项都合格了。再让较小的那项变大一点，试试把两条横条调成一样长。';
  return t === 900
    ? '两项都刚好为 0 ps。这个模型已到极限，再缩短周期就没有可行的偏斜了。'
    : '两项都是 +50 ps。捕获沿晚到 80 ps，建立多了 80 ps，保持就少了 80 ps。';
}
