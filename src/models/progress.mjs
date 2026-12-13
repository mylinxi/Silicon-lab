import { chapters, lessons, questions } from '../data/course.mjs';
import { labs, labQuestions } from '../data/labs.mjs';
import { rtlTasks } from '../data/rtl.mjs';
import { cases } from '../data/cases.mjs';
export const allQ = [...questions, ...labQuestions];
export const dictionary = Object.fromEntries(allQ.map((q) => [q.id, q]));
export const tracks = [
  ['all', '完整路线', '从逻辑门开始，逐章学到签核。', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
  ['rtl', 'RTL 设计', '优先动手写模块，验证数据通路。', [2, 3, 4, 5, 1, 6, 7, 8, 9, 10]],
  ['sta', '时序进阶', '先做时序、变异分析与 ECO。', [8, 9, 10, 7, 6, 5, 4, 3, 2, 1]],
];
export const getTrack = (p) => tracks.find(([id]) => id === p.path) || tracks[0];
export function labCount(p, id) {
  return Object.values(p.labs[id]?.done || {}).filter(Boolean).length;
}
export const totalTasks = (p) => labs.reduce((n, l) => n + labCount(p, l.id), 0);
export const count = (m) => Object.values(m).filter(Boolean).length;
export function unitSummary(p, c) {
  const read = c.lessons.filter((l) => p.read[l.id]).length;
  const tasks = c.labs.reduce((a, id) => a + labCount(p, id), 0);
  const unitQ = allQ.filter((q) => q.unit === c.id);
  const hits = unitQ.filter((q) => p.answers[q.id]?.correct).length;
  const pass = !!p.exams[c.id]?.passed;
  const score = read + tasks + hits + Number(pass),
    max = c.lessons.length + c.labs.length * 2 + unitQ.length + 1;
  return { read, tasks, hits, pass, score, max, progress: Math.round((100 * score) / max), unitQ };
}
export const reviewList = (p, now = Date.now()) => allQ.filter((q) => p.answers[q.id]?.next <= now);
export const examDue = (p, now = Date.now()) =>
  chapters.filter((c) => p.exams[c.id]?.next <= now && !p.exams[c.id]?.retested);
export const wrongList = (p) => allQ.filter((q) => p.answers[q.id]?.misses && !p.answers[q.id].resolved);
export function nextQuestionState(old, choice, q, now = Date.now()) {
  const correct = choice === q.correct,
    late = !!old && old.next <= now;
  const streak =
    !correct || !old?.correct ? 0 : late ? Math.min(5, (old.streak || 0) + 1) : old?.streak || 0;
  const next = !correct
    ? now + 600000
    : old && old.correct && !late
      ? old.next
      : now + [1, 3, 7, 14, 30, 60][streak] * 86400000;
  return {
    correct,
    choice,
    at: now,
    next,
    streak,
    misses: (old?.misses || 0) + Number(!correct),
    resolved: correct && (old?.resolved || !!(late && old.correct)),
    times: (old?.times || 0) + 1,
    lastWrong: correct ? old?.lastWrong : choice,
  };
}
export function recommend(p) {
  const order = getTrack(p)[3];
  for (const id of order) {
    const chapter = chapters[id - 1],
      { unitQ } = unitSummary(p, chapter);
    if (p.path === 'rtl') {
      const first = rtlTasks.find((q) => q.unit === id && !p.passed[q.id]);
      if (first)
        return { kind: '编程', unit: id, title: first.title, desc: first.desc, link: 'rtl/' + first.id };
    }
    if (p.path === 'sta' && id >= 8) {
      const labId = { 8: 21, 9: 22, 10: 30 }[id];
      if (labCount(p, labId) < 2) {
        const item = labs[labId - 1];
        return { kind: '实验', unit: id, title: item.title, desc: item.goal, link: 'lab/' + item.id };
      }
      const drill = cases.find((t) => Math.ceil(t.id / 2) === id - 7 && !p.cases[t.id]?.passed);
      if (drill)
        return { kind: '诊断', unit: id, title: drill.title, desc: drill.short, link: 'case/' + drill.id };
    }
    const item = chapter.lessons.find((l) => !p.read[l.id]);
    if (item)
      return { kind: '课程', unit: id, title: item.title, desc: item.why, link: 'lesson/' + item.id };
    const lab = chapter.labs.find((n) => labCount(p, n) < 2);
    if (lab)
      return {
        kind: '实验',
        unit: id,
        title: labs[lab - 1].title,
        desc: labs[lab - 1].goal,
        link: 'lab/' + lab,
      };
    if (unitQ.some((q) => !p.answers[q.id]?.correct))
      return {
        kind: '练习',
        unit: id,
        title: chapter.title + ' · 知识检验',
        desc: '从没有掌握的题目开始，完成这一章的检验。',
        link: 'quiz/' + id,
      };
    if (!p.exams[id]?.passed)
      return {
        kind: '验收',
        unit: id,
        title: chapter.title + ' · 章节验收',
        desc: chapter.goal,
        link: 'exam/' + id,
      };
  }
  const rtl = rtlTasks.find((q) => !p.passed[q.id]);
  if (rtl) return { kind: '编程', unit: rtl.unit, title: rtl.title, desc: rtl.desc, link: 'rtl/' + rtl.id };
  return {
    kind: '项目',
    unit: 10,
    title: 'ACC8+ 饱和累加器',
    desc: '联调控制器、波形和签核约束。',
    link: 'project',
  };
}
export const routes = [
  ['home', '学习工作台', '概览 学习路线'],
  ['learn', '系统课程', '目录 章节 验收'],
  ['map', '知识地图', '先修 依赖 学习顺序'],
  ['catalog', '交互实验', '任务 模型'],
  ['rtl', 'RTL 练习', 'Verilog 编程 在线判题'],
  ['simulate', '自由仿真', '代码 Testbench Verilog VCD 波形'],
  ['builder', '电路搭建', '自由搭建 逻辑门 真值表'],
  ['cases', '时序诊断', 'STA 时序诊断台 案例'],
  ['report', '报告复核', 'OpenSTA 文件 rpt CSV'],
  ['project', '结课项目', 'ACC8 饱和累加器 控制器'],
  ['review', '错题与复习', '复测 错题本'],
  ['records', '学习记录', '备份 账号 笔记 收藏 缺口'],
  ['reference', '工程速查', '公式 资料 LEF DEF SPEF GDSII 文件 SDC'],
  ['check', '能力定位', '诊断 定位 测验'],
];
export const searchIndex = [
  ...cases.map((c) => ({ kind: '案例', link: 'case/' + c.id, title: c.title, keys: c.short })),
  ...routes.map(([link, title, keys]) => ({ kind: '入口', link, title, keys })),
  ...chapters.map((c) => ({ kind: '章节', link: 'learn/' + c.id, title: c.title, keys: c.goal })),
  ...lessons.map((l) => ({
    kind: '课程',
    link: 'lesson/' + l.id,
    title: l.title,
    keys: [l.why, l.formula, l.body].join(' '),
  })),
  ...labs.map((l) => ({ kind: '实验', link: 'lab/' + l.id, title: l.title, keys: l.goal })),
  ...rtlTasks.map((l) => ({
    kind: '编程',
    link: 'rtl/' + l.id,
    title: l.title,
    keys: l.mod + ' ' + l.desc,
  })),
  ...chapters.map((c) => ({
    kind: '验收',
    link: 'exam/' + c.id,
    title: c.title + ' · 独立验收',
    keys: '考试 验收',
  })),
];
export function findTitle(link) {
  return (
    searchIndex.find((e) => e.link === link)?.title ||
    routes.find((e) => e[0] === link?.split('/')[0])?.[1] ||
    '学习工作台'
  );
}
export function recordVisit(p, link, day) {
  const visits = p.activity[day] || 0;
  return { ...p, last: link, activity: { ...p.activity, [day]: visits + 1 } };
}
export function suggestReview(p) {
  const wrong = wrongList(p),
    due = reviewList(p),
    all = [...wrong, ...due.filter((d) => !wrong.includes(d))];
  return all.length ? all : allQ.filter((q) => p.answers[q.id]);
}
