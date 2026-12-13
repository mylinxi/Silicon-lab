// Read scalar/vector transitions as emitted by Icarus. Keep X/Z visible.
export function readVCD(text) {
  const signals = [],
    refs = new Map(),
    scope = [];
  let time = 0,
    unit = '1s';
  const ts = text.match(/\$timescale\s+([\d.]+\s*[a-z]+)\s+\$end/i);
  if (ts) unit = ts[1].replace(/\s/g, '');
  for (const line of text.split(/\r?\n/)) {
    const s = line.trim(),
      tok = s.split(/\s+/);
    if (tok[0] === '$scope') scope.push(tok[2]);
    else if (tok[0] === '$upscope') scope.pop();
    else if (tok[0] === '$var' && !refs.has(tok[3]) && signals.length < 128) {
      const sig = {
        id: tok[3],
        width: Number(tok[2]),
        name: scope.concat(tok[4]).slice(1).join('.'),
        values: [],
      };
      signals.push(sig);
      refs.set(sig.id, sig);
    } else if (s[0] === '#') time = Number(s.slice(1));
    else if (/^[01xXzZbB]/.test(s)) {
      const vec = s[0].toLowerCase() === 'b',
        sig = refs.get(vec ? tok[1] : s.slice(1));
      if (!sig) continue;
      const v = vec ? tok[0].slice(1) : s[0];
      const prev = sig.values.at(-1);
      if (prev?.[0] === time) prev[1] = v;
      else if (prev?.[1] !== v) sig.values.push([time, v]);
    }
  }
  return { signals, unit, time };
}
