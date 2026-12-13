import { useId } from 'react';

export function Brand({ compact = false }) {
  return (
    <span className="brand">
      <svg aria-hidden="true" width="37" height="37" viewBox="0 0 40 40" fill="none">
        <rect width="40" height="40" rx="11" fill="var(--brandTile,#057c69)" />
        <g stroke="var(--mark,#b2ffda)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 26v-5h7v-7h7V8h7" />
          <path d="M11 32h11v-6h7v-7h3" />
        </g>
        <circle cx="30" cy="8" r="2.5" fill="var(--mark,#b2ffda)" />
      </svg>
      {!compact && (
        <span>
          硅阶实验室<small>SILICON LAB</small>
        </span>
      )}
    </span>
  );
}
const array = (n) => Array.from({ length: n }, (_, i) => i);
export function Chip({ small = false }) {
  const p = 's' + useId().replace(/[^0-9a-z]/gi, '');
  const paint = (id) => 'url(#' + p + id + ')';
  const grad = (id, colors, reverse = false) => (
    <linearGradient id={p + id} x1="0%" x2="100%" y1={reverse ? '0%' : '100%'} y2={reverse ? '100%' : '0%'}>
      {colors.map((c, i) => (
        <stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
      ))}
    </linearGradient>
  );
  const transform = (y = 0) => 'matrix(.94 .48 -.94 .48 380 ' + (212 + y) + ')';
  const square = (r, depth, top, edge, radius = 7) => (
    <g>
      <g transform={transform(depth)}>
        <rect
          x={-r}
          y={-r}
          width={2 * r}
          height={2 * r}
          rx={radius}
          fill={edge}
          stroke="#6edfc0"
          strokeWidth=".8"
        />
      </g>
      <path
        d={
          'M' +
          (380 - 1.88 * r + 4) +
          ' 212v' +
          depth +
          'l' +
          (1.88 * r - 4) +
          ' ' +
          (0.96 * r - 2) +
          ' ' +
          (1.88 * r - 4) +
          ' ' +
          (-0.96 * r + 2) +
          'v-' +
          depth +
          'Z'
        }
        fill={edge}
      />
      <g transform={transform()}>
        <rect
          x={-r}
          y={-r}
          width={2 * r}
          height={2 * r}
          rx={radius}
          fill={top}
          stroke="#90f9d8"
          strokeWidth="1.25"
        />
      </g>
    </g>
  );
  return (
    <svg
      className={'chip ' + (small ? 'chip-small' : '')}
      viewBox="0 0 760 440"
      role="img"
      aria-label="由互连走线、封装基板和硅片组成的等距芯片示意图"
    >
      <defs>
        {grad('side', ['#0a352f', '#197364', '#153f3c', '#081e27', '#368277'])}
        {grad('board', ['#0a332f', '#195a4f', '#0b322f', '#156455'], true)}
        {grad('lid', ['#265652', '#0d302f', '#0b252a', '#174541'], true)}
        {grad('leg', ['#8e613e', '#fee399', '#cc8144', '#f7d7a1'])}
        {grad('core', ['#4fc9b3', '#247d7a', '#15534d', '#329a7f', '#76e5bf'], true)}
        {grad('oxide', ['#062c30', '#27645c', '#144444', '#122f38'], true)}
        <radialGradient id={p + 'bloom'}>
          <stop stopColor="#13e6ad" stopOpacity=".45" />
          <stop offset="1" stopColor="#00c983" stopOpacity="0" />
        </radialGradient>
        <pattern id={p + 'wire'} width="5.7" height="4" patternUnits="userSpaceOnUse">
          <path d="M1 0v4M3 0v4" stroke="#aaffd9" strokeWidth=".55" opacity=".7" />
        </pattern>
        <pattern id={p + 'dot'} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r=".96" fill="#74e5bf" opacity=".63" />
        </pattern>
        <pattern id={p + 'grid'} width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M28 0H0V28" stroke="#5bbaa5" strokeWidth=".6" fill="none" />
          <circle r="1.65" fill="#a2f9d4" />
        </pattern>
        <filter id={p + 'blur'} x="-50%" y="-60%" width="200%" height="220%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={p + 'shadow'} x="-50%" y="-60%" width="200%" height="220%">
          <feGaussianBlur stdDeviation="17" />
        </filter>
      </defs>
      <ellipse cx="380" cy="240" rx="350" ry="198" fill={paint('bloom')} />
      <g transform={transform(47)}>
        <rect x="-425" y="-425" width="850" height="850" fill={paint('grid')} opacity=".32" />
        {array(4).map((dir) => (
          <g key={dir} transform={'rotate(' + 90 * dir + ')'}>
            {array(21).map((i) => {
              const x = 10 * (i - 10),
                j = i + dir * 3,
                dst = 153 + (i % 4) * 11 + Math.abs(i - 10) * 4;
              const off = x * 0.58 + (i === 10 ? 0 : Math.sign(x) * (12 + 4 * (j % 3))),
                end = dst + Math.abs(off) + 13 + ((j * 67) % 152);
              const d = 'M' + x + ' 108V' + dst + 'l' + off + ' ' + Math.abs(off) + 'V' + end;
              const hot = j % 5 === 2,
                metal = j % 11 === 1;
              const color = metal ? '#fdb66c' : hot ? '#87ffdd' : '#4dccac';
              return (
                <g key={i}>
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={hot ? 1.75 : 0.95}
                    opacity={hot ? 0.92 : 0.37}
                  />
                  {hot && (
                    <>
                      <path
                        d={d}
                        fill="none"
                        stroke={color}
                        strokeWidth="5"
                        filter={paint('blur')}
                        opacity=".48"
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke="#ebfff2"
                        strokeWidth="2.35"
                        className="chip-flow"
                        style={{ animationDelay: -0.16 * j + 's' }}
                      />
                    </>
                  )}
                  <circle
                    cx={x + off}
                    cy={end}
                    r={hot ? 3.6 : 2.6}
                    stroke={color}
                    strokeWidth="1.3"
                    fill={hot || metal ? color : '#0c3536'}
                  />
                  {hot && <circle cx={x + off} cy={end} r="7" fill={color} filter={paint('blur')} />}
                </g>
              );
            })}
          </g>
        ))}
      </g>
      <g transform={transform(62)} filter={paint('shadow')}>
        <rect x="-132" y="-132" width="264" height="264" fill="#000e17" rx="11" opacity=".9" />
      </g>
      <g transform="translate(0 32)">{square(131, 14, paint('board'), paint('side'))}</g>
      {array(2).map((k) => (
        <g key={k} transform={k ? 'translate(760 0) scale(-1 1)' : ''}>
          {array(27).map((i) => (
            <path
              key={i}
              d={'M' + (146 + 8.5 * i) + ' ' + (252 + 4.34 * i) + 'v7l-5 2v3l5 -1.5'}
              stroke={paint('leg')}
              strokeWidth="4.1"
              fill="none"
            />
          ))}
        </g>
      ))}
      <g transform={transform(31)}>
        <rect
          x="-127"
          y="-127"
          width="254"
          height="254"
          rx="6"
          stroke="#d1f9bd"
          strokeWidth=".6"
          fill="none"
        />
        {array(4).map((dir) => (
          <g key={dir} transform={'rotate(' + dir * 90 + ')'}>
            {array(35).map((i) => (
              <g key={i}>
                <rect x={i * 6.12 - 106} y="110" width="3.6" height="14" fill={paint('leg')} rx="1" />
                <path
                  d={'M' + (i * 6.12 - 104) + ' 109v-8l' + (17 - i) * 0.87 + ' -12'}
                  fill="none"
                  stroke="#95e3bd"
                  strokeWidth=".95"
                />
              </g>
            ))}
            <circle cx="116" cy="116" r="4.3" fill="none" stroke="#f8cb83" strokeWidth="2.2" />
          </g>
        ))}
      </g>
      <g transform="translate(0 16)">{square(103, 14, paint('lid'), paint('side'))}</g>
      <g transform={transform(14)}>
        <rect
          x="-97"
          y="-97"
          width="194"
          height="194"
          rx="3"
          fill="none"
          stroke="#65e9ba"
          strokeWidth="1.1"
        />
        <rect x="-94" y="-94" width="188" height="188" fill={paint('dot')} />
      </g>
      <g transform="translate(0 1)">{square(86, 10, paint('oxide'), paint('side'), 4)}</g>
      <g transform={transform()}>
        {array(4).map((dir) => (
          <g key={dir} transform={'rotate(' + dir * 90 + ')'}>
            {array(5).map((i) => (
              <g key={i} transform={'translate(' + (-80 + i * 24.6) + ' -80)'}>
                <rect
                  width="22"
                  height="33"
                  rx="1"
                  fill={i === 1 && dir % 2 ? '#9f7147' : paint('core')}
                  stroke="#73ecc4"
                  strokeWidth=".55"
                />
                <rect x="1" y="1" width="20" height="31" fill={paint('wire')} />
                <path d="M0 11h22M0 22h22M9 0v33" stroke="#0f4743" strokeWidth="1.5" />
              </g>
            ))}
            {array(12).map((i) => (
              <path
                key={i}
                d={'M' + (-45 + 8 * i) + ' -45v8'}
                stroke={i % 3 ? '#e2b66d' : '#6bebc7'}
                strokeWidth="2"
              />
            ))}
          </g>
        ))}
        <rect
          x="-38"
          y="-38"
          width="76"
          height="76"
          rx="4"
          stroke="#bbffe8"
          fill={paint('lid')}
          strokeWidth="1.7"
        />
        <path
          d="M-22 10V0h14v-14H6v-9h13M-17 21H5V8h14V-4h5"
          stroke="#b0ffda"
          strokeWidth="5.5"
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx="19" cy="-23" r="4.5" fill="#f5c887" />
      </g>
    </svg>
  );
}
