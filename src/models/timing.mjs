export const round = (x, d = 2) => Number(x.toFixed(d));
export const range = (n) => Array.from({ length: n }, (_, i) => i);
export function sta({ t = 1000, s = 0, max = 960, min = 180, su = 60, h = 40, us = 10, uh = 10 } = {}) {
  const s0 = t - max - su - us,
    h0 = min - h - uh;
  return {
    setup: s0 + s,
    hold: h0 - s,
    low: -s0,
    high: h0,
    balance: (h0 - s0) / 2,
    best: (h0 + s0) / 2,
    margin: Math.min(s0 + s, h0 - s),
    limit: t - h0 - s0,
    req: t + s - su - us,
    early: s + h + uh,
  };
}
export function ocv({ common = 100, d = 800, k = 10, t = 920, cppr = 1 } = {}) {
  const late = round(d * (1 + k / 100)),
    refund = round((2 * common * k) / 100);
  const raw = round(t - late - 50 - refund);
  return { late, refund, raw, slack: round(raw + refund * cppr) };
}
export function stats(values) {
  const worst = values.length ? Math.min(...values) : 0;
  return {
    worst,
    wns: Math.min(worst, 0),
    tns: round(
      values.reduce((n, d) => n + Math.min(0, d), 0),
      6,
    ),
    count: values.filter((d) => d < 0).length,
  };
}
export function groupPaths(paths) {
  const worst = new Map();
  for (const p of paths) {
    const key = JSON.stringify([p.scenario, p.type, p.end]);
    if (!worst.has(key) || worst.get(key).slack > p.slack) worst.set(key, p);
  }
  return [...worst.values()];
}
export function pathDiff(before, after) {
  const pathKey = (p) => JSON.stringify([p.scenario, p.type, p.end]);
  const a = new Map(groupPaths(before).map((x) => [pathKey(x), x])),
    b = new Map(groupPaths(after).map((x) => [pathKey(x), x]));
  return [...new Set([...a.keys(), ...b.keys()])].map((k) => {
    const u = a.get(k),
      v = b.get(k),
      diff = u && v ? round(v.slack - u.slack, 6) : null;
    const state = !u
      ? '仅修改后列出'
      : !v
        ? '仅修改前列出'
        : u.slack < 0 && v.slack >= 0
          ? '已修复'
          : u.slack >= 0 && v.slack < 0
            ? '新增违例'
            : diff < 0
              ? '退化'
              : diff > 0
                ? '改善'
                : '不变';
    return { ...(v || u), before: u?.slack, after: v?.slack, diff, state };
  });
}
// A subset of OpenSTA full path reports. The closing slack line is the
// authoritative reported value. Read signed time entries before any subtraction.
export function parseReport(text, scale = 1000) {
  const rows = [],
    skipped = [];
  let p = {},
    scenario = '默认场景';
  const num = '([+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?)';
  const labeled = (s, key) => {
    const m =
      s.match(new RegExp('^\\s*' + num + '\\s+' + key, 'i')) ||
      s.match(new RegExp('^\\s*' + key + '\\s*[:=]?\\s*' + num + '\\s*$', 'i'));
    return m ? round(Number(m[1]) * scale, 6) : undefined;
  };
  for (const line of text.split(/\r?\n/)) {
    let s = line.trim(),
      m;
    if ((m = s.match(/^(?:Scenario|Corner|View)\s*:\s*(.+)$/i))) {
      scenario = m[1].trim();
      continue;
    }
    if ((m = s.match(/^Startpoint:\s*(\S+)/i))) {
      if (p.end) skipped.push(p.end);
      p = { start: m[1] };
      continue;
    }
    if ((m = s.match(/^Endpoint:\s*(\S+)/i))) {
      p.end = m[1];
      continue;
    }
    if ((m = s.match(/^Path Type:\s*(max|min|setup|hold)/i))) {
      p.type = /max|setup/i.test(m[1]) ? 'Setup' : 'Hold';
      continue;
    }
    const a = labeled(s, 'data arrival time'),
      r = labeled(s, 'data required time');
    if (a !== undefined && p.arrival === undefined) p.arrival = a;
    if (r !== undefined && p.required === undefined) p.required = r;
    const slack = labeled(s, 'slack(?:\\s*\\([^)]*\\))?');
    if (slack !== undefined) {
      if (!p.end || !p.type || !Number.isFinite(slack)) {
        skipped.push(p.end || '未知端点');
        p = {};
        continue;
      }
      const delta = p.required - p.arrival;
      const calc = Number.isFinite(delta) ? round(p.type === 'Setup' ? delta : -delta, 6) : null;
      rows.push({ ...p, slack, calc, scenario });
      p = {};
    }
  }
  if (p.end) skipped.push(p.end);
  return { rows, skipped };
}
export function csv(rows) {
  const cell = (x) => {
    const s = String(x ?? '');
    return '"' + (typeof x === 'string' && /^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}
export function balanceSkews(b, c) {
  const v = [-36 + b, 76 - b, 4 + c - b, 62 - c + b, 98 - c, 38 + c];
  return { values: v, margin: Math.min(...v), b, c };
}
export const skewSpace = range(41).flatMap((i) =>
  range(41).map((j) => balanceSkews(i * 5 - 100, j * 5 - 100)),
);
export const skewBest = skewSpace.reduce((a, b) => (a.margin >= b.margin ? a : b));
export function eco({ size = 0, buf = 0, wire = 0, skew = 0, t = 950 } = {}) {
  const dt = t - 950;
  const setup = [
    -108 + dt + 39 * size - 11 * buf + 24 * wire + skew,
    15 + dt + 20 * size - 7 * buf + 9 * wire - skew,
    -63 + dt + 23 * size - 6 * buf + 25 * wire + skew,
    49 + dt + 12 * size - 9 * buf + 17 * wire - skew,
  ];
  const hold = [
    44 - 8 * size + 24 * buf - 5 * wire - skew,
    -25 - 9 * size + 30 * buf - 6 * wire - skew,
    22 - 3 * size + 22 * buf + 4 * wire + skew,
    -31 - 5 * size + 28 * buf - 4 * wire + skew,
  ];
  const electrical = Math.max(0, 6 - 2 * size - 2 * wire - buf) + Math.max(0, 4 - size - 2 * wire);
  const area = 2 * size + buf + 2 * wire;
  const margin = Math.min(...setup, ...hold);
  return {
    size,
    buf,
    wire,
    skew,
    t,
    setup,
    hold,
    area,
    electrical,
    margin,
    violations: stats([...setup, ...hold]).count,
    pass: margin >= 0 && electrical === 0 && area <= 11,
  };
}
export function ecoSpace(t = 950) {
  return range(4).flatMap((size) =>
    range(4).flatMap((buf) =>
      range(3).flatMap((wire) => range(65).map((i) => eco({ size, buf, wire, skew: i * 5 - 160, t }))),
    ),
  );
}
export function frontier(items) {
  const best = new Map();
  for (const m of items)
    if (m.pass && (!best.has(m.area) || m.margin > best.get(m.area).margin)) best.set(m.area, m);
  let top = -Infinity;
  return [...best.values()]
    .sort((a, b) => a.area - b.area)
    .filter((m) => {
      if (m.margin <= top) return false;
      top = m.margin;
      return true;
    });
}
export function accTiming({ size = 0, buf = 0, wire = 0, late = 0 } = {}) {
  const area = size * 2 + buf + wire * 2 + late;
  const setup = -86 + size * 32 - buf * 10 + wire * 27 + late * 15;
  const hold = -12 - size * 7 + buf * 26 - wire * 4 - late * 15;
  const slew = 125 - 15 * size - 22 * wire + buf * 2;
  const cap = 44 - 5 * size - 9 * wire;
  return {
    size,
    buf,
    wire,
    late,
    area,
    setup,
    hold,
    slew,
    cap,
    margin: Math.min(setup, hold),
    pass: setup >= 0 && hold >= 0 && area <= 10 && slew <= 85 && cap <= 29,
  };
}
export const accChoices = range(4).flatMap((size) =>
  range(3).flatMap((buf) =>
    range(2).flatMap((wire) => range(2).map((late) => accTiming({ size, buf, wire, late }))),
  ),
);
