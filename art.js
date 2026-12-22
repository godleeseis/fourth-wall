// Painted backgrounds, drawn in code: scene(kind, time, tint, seed) returns an SVG string.
const KINDS = ['city', 'forest', 'mountain', 'sea', 'desert', 'room', 'hall', 'castle', 'space', 'ruins', 'snow', 'village', 'fire'];
const TIMES = ['dawn', 'day', 'dusk', 'night'];
let artId = 0;

const hex = (h, d = '#a8485a') => /^#[0-9a-f]{6}$/i.test(h) ? h : d;
function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function rng(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
}

const SKY = {
  dawn: ['#6a7db3', '#ffcfae', '#453750', '#fff0d2'],
  day: ['#4b9ad1', '#dcf0f0', '#25505a', '#fffbe6'],
  dusk: ['#3a2858', '#ff946c', '#25152c', '#ffe0a8'],
  night: ['#070b1f', '#2c4a78', '#050814', '#eef3ff'],
};

function scene(kind, time, tint, seed = kind) {
  if (!KINDS.includes(kind)) kind = 'city';
  if (!TIMES.includes(time)) time = 'dusk';
  tint = hex(tint);
  const r = rng(seed + kind), id = 'a' + ++artId;
  let [top, low, ground, light] = SKY[time];
  if (kind === 'space') [top, low, ground, light] = ['#04050f', '#1c1f45', '#0b0d20', '#ffffff'];
  if (kind === 'fire') [top, low, ground, light] = ['#160709', '#e2501f', '#120507', '#ffd27a'];
  top = mix(top, tint, .2); low = mix(low, tint, .24);
  const L = t => mix(low, ground, .3 + t * .7);          // 0 = far away, 1 = close
  const lit = time === 'night' || time === 'dusk' || kind === 'hall';
  const poly = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
  const rect = (x, y, w, h, f, o = 1) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${f}" opacity="${o}"/>`;
  const jag = (y, amp, n, f) => {
    let d = `M-20 700V${y}`;
    for (let i = 0; i <= n; i++) d += `L${(-20 + 440 * (i + .5) / n).toFixed(0)} ${(y - amp * (.35 + r() * .65)).toFixed(0)}L${(-20 + 440 * (i + 1) / n).toFixed(0)} ${(y - amp * .12 * r()).toFixed(0)}`;
    return poly(d + 'V700Z', f);
  };
  const hill = (y, amp, f) => {
    const a = r() * amp, b = r() * amp;
    return poly(`M-20 700V${y - a}C90 ${y - amp - b} 170 ${y + amp * .5} 250 ${y - b * .4}S380 ${y - amp - a * .5} 430 ${y - b}V700Z`, f);
  };
  const pine = (x, y, h, f) => poly(`M${x} ${y - h}q${h * .06} ${h * .3} ${h * .2} ${h * .42}h-${h * .07}q${h * .08} ${h * .25} ${h * .2} ${h * .5}h-${h * .66}q${h * .14} -${h * .25} ${h * .2} -${h * .5}h-${h * .07}q${h * .14} -${h * .12} ${h * .2} -${h * .42}z`, f);
  const pines = (y, n, h, f) => Array.from({ length: n }, (_, i) => pine(i * 420 / n + r() * 26 - 8, y + r() * 20, h * (.7 + r() * .6), f)).join('');
  const win = (x, y, w, h, gap, p) => {
    let s = '';
    for (let j = y + 10; j < y + h - 6; j += gap) for (let i = x + 6; i < x + w - 6; i += gap * .8) if (r() < p) s += rect(i, j, 4, 6, light, .85);
    return s;
  };
  const towers = (base, lo, hi, w, f, p) => {
    let s = '';
    for (let x = -10; x < 410;) { const k = w * (.6 + r() * .8), h = lo + r() * (hi - lo); s += rect(x, base - h, k, h + 300, f) + (r() < .3 ? rect(x + k / 2, base - h - 26, 2, 26, f) : '') + (lit ? win(x, base - h, k, h, 13, p) : ''); x += k + r() * 6; }
    return s;
  };
  const orb = (x, y, R) => `<circle cx="${x}" cy="${y}" r="${R * 4}" fill="url(#${id}g)"/><circle cx="${x}" cy="${y}" r="${R}" fill="${light}"/>`;
  const stars = n => Array.from({ length: n }, () => `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * 420).toFixed(0)}" r="${(.4 + r() * 1.3).toFixed(1)}" fill="#fff" opacity="${(.3 + r() * .7).toFixed(2)}"/>`).join('');
  const sky = (time === 'night' && kind !== 'fire' ? stars(70) : '') + orb(285, time === 'dusk' || time === 'dawn' ? 300 : 150, 30);

  const draw = {
    city: () => sky + towers(430, 90, 230, 34, L(.15), .18) + towers(520, 90, 260, 50, L(.5), .32) + towers(640, 70, 230, 76, L(.95), .3),
    forest: () => sky + jag(400, 120, 5, L(.1)) + pines(470, 15, 120, L(.35)) + pines(560, 10, 200, L(.62)) + hill(600, 20, L(.8)) + pines(690, 6, 330, L(1)),
    mountain: () => sky + jag(400, 190, 4, L(.12)) + jag(470, 170, 5, L(.4)) + jag(560, 130, 6, L(.7)) + hill(640, 40, L(1)) + pines(660, 9, 80, L(1)),
    sea: () => sky + rect(0, 420, 400, 280, L(.45)) + Array.from({ length: 26 }, (_, i) => rect(285 - 60 * r() - i, 426 + i * 9, 20 + r() * 90 + i * 2, 2.5, light, .55 - i * .015)).join('') + poly('M60 418l12 16h70l14-16z M100 414V340l44 66z M96 414V356l-28 52z', L(1)) + poly('M-10 700V640Q120 590 240 650T410 630V700Z', L(1)),
    desert: () => sky + hill(450, 30, L(.12)) + hill(500, 60, mix(L(.3), '#d99a5b', .3)) + hill(570, 60, mix(L(.55), '#b56a3a', .25)) + hill(660, 50, L(.95)),
    room: () => { const w = mix(ground, tint, .22), glow = lit ? light : low; return rect(0, 0, 400, 700, w) + rect(118, 110, 164, 220, `url(#${id}s)`) + orb(230, 180, 15) + towers(330, 20, 70, 26, L(.4), .3) + rect(0, 0, 118, 700, w) + rect(282, 0, 118, 700, w) + rect(0, 330, 400, 370, w) + poly('M118 110h164v220h-164zM126 118v204h148v-204z M196 118h8v204h-8z M126 214h148v7h-148z', mix(w, '#000000', .4), 'fill-rule="evenodd"') + rect(0, 520, 400, 180, mix(w, '#000000', .35)) + poly('M96 540L30 700H330L292 540Z', glow, 'opacity=".13"') + rect(20, 430, 96, 100, mix(w, '#000000', .55)) + rect(12, 422, 112, 10, mix(w, tint, .3)) + poly('M58 372h32l10 34h-52z', light) + rect(72, 406, 4, 16, light) + `<circle cx="74" cy="394" r="120" fill="url(#${id}g)"/>` + Array.from({ length: 9 }, (_, i) => rect(306 + i * 9, 250 - r() * 14, 7, 70, mix(tint, i % 2 ? light : '#000000', .35))).join('') + rect(298, 318, 92, 7, mix(w, '#000000', .5)); },
    hall: () => { const w = mix(ground, tint, .25); return rect(0, 0, 400, 700, w) + poly('M0 0L150 250V430L0 700Z', mix(w, '#000000', .2)) + poly('M400 0L250 250V430L400 700Z', mix(w, light, .07)) + poly('M0 700L150 430H250L400 700Z', mix(w, light, .15)) + poly('M0 0L150 250H250L400 0Z', mix(w, '#000000', .45)) + rect(150, 250, 100, 180, mix(low, light, .35)) + `<circle cx="200" cy="340" r="190" fill="url(#${id}g)"/>` + poly('M20 640V210L60 250V566Z M88 516V276L112 298V476Z M380 640V210L340 250V566Z M312 516V276L288 298V476Z', mix(w, '#000000', .55)) + poly('M150 20h100l-14 40h-72z M166 120h68l-10 24h-48z M176 186h48l-6 14h-36z', light, 'opacity=".85"'); },
    castle: () => { const t = (x, y, w, f) => rect(x, y, w, 700 - y, f) + poly(`M${x - 7} ${y}L${x + w / 2} ${y - w * 1.7}L${x + w + 7} ${y}Z`, mix(f, tint, .35)) + (lit ? rect(x + w / 2 - 3, y + 26, 6, 13, light) + rect(x + w / 2 - 3, y + 70, 6, 13, light, .7) : ''); return sky + jag(430, 120, 5, L(.12)) + t(110, 320, 34, L(.5)) + t(236, 300, 38, L(.5)) + t(164, 230, 52, L(.62)) + rect(96, 420, 200, 280, L(.62)) + Array.from({ length: 10 }, (_, i) => rect(96 + i * 20, 408, 12, 14, L(.62))).join('') + poly('M180 540v-54a18 18 0 0 1 36 0v54z', lit ? light : L(1)) + hill(560, 50, L(.85)) + pines(680, 8, 130, L(1)); },
    space: () => stars(150) + `<circle cx="280" cy="210" r="250" fill="url(#${id}g)" opacity=".5"/><circle cx="140" cy="470" r="120" fill="${mix(tint, '#000000', .15)}"/><path d="M140 350a120 120 0 0 1 0 240a180 180 0 0 0 0-240z" fill="#000" opacity=".4"/>` + `<ellipse cx="140" cy="470" rx="205" ry="34" fill="none" stroke="${mix(tint, light, .6)}" stroke-width="9" opacity=".75" transform="rotate(-16 140 470)" stroke-dasharray="395 220" stroke-dashoffset="-20"/><circle cx="305" cy="170" r="26" fill="${mix(light, tint, .3)}"/>`,
    ruins: () => { const col = (x, y, w, f) => rect(x, y, w, 700 - y, f) + poly(`M${x - 6} ${y + 10}V${y - 4}L${x + w * .4} ${y - 14}L${x + w + 6} ${y}V${y + 10}Z`, f) + rect(x + w * .3, y + 14, 2.5, 400, '#000', .18) + rect(x + w * .62, y + 14, 2.5, 400, '#000', .18); return sky + jag(440, 90, 5, L(.12)) + col(60, 330, 26, L(.45)) + col(130, 390, 26, L(.45)) + col(330, 300, 28, L(.45)) + rect(318, 286, 90, 16, L(.45)) + hill(560, 30, L(.7)) + col(20, 380, 48, L(.95)) + col(300, 500, 50, L(.95)) + hill(660, 30, L(1)); },
    snow: () => { const w = t => mix('#eef5fb', ground, (time === 'day' ? .02 : .3) + t * .22); return sky + jag(420, 170, 4, mix(L(.2), '#ffffff', .35)) + hill(500, 50, w(.9)) + pines(560, 10, 110, L(.75)) + hill(590, 40, w(.5)) + pines(650, 4, 210, L(1)) + hill(670, 20, w(.1)) + Array.from({ length: 80 }, () => `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * 700).toFixed(0)}" r="${(1 + r() * 2.2).toFixed(1)}" fill="#fff" opacity="${(.3 + r() * .6).toFixed(2)}"/>`).join(''); },
    village: () => { const h = (x, y, w, f) => rect(x, y, w, 90, f) + poly(`M${x - 9} ${y + 2}Q${x + w * .3} ${y - 14} ${x + w / 2} ${y - w * .55}Q${x + w * .7} ${y - 14} ${x + w + 9} ${y + 2}Z`, mix(f, tint, .4)) + rect(x + w * .2, y + 20, w * .2, w * .22, lit ? light : low) + rect(x + w * .6, y + 20, w * .2, w * .22, lit ? light : low); return sky + hill(430, 70, L(.12)) + pines(470, 12, 70, L(.3)) + [20, 110, 215, 310].map(x => h(x, 440 + r() * 24, 62, L(.5))).join('') + hill(560, 26, L(.68)) + [-20, 140, 290].map(x => h(x, 580 + r() * 20, 100, L(.95))).join('') + hill(690, 16, L(1)); },
    fire: () => orb(200, 420, 46) + jag(450, 120, 6, L(.3)) + towers(540, 40, 170, 48, L(.6), .15) + poly('M40 560q-30-70 10-120q0 40 26 50q-8-60 26-100q0 60 30 90q24 40-4 80z M260 580q-26-60 12-110q2 34 22 44q0-50 28-86q0 60 26 84q20 36-6 68z', light, 'opacity=".8"') + jag(660, 80, 7, L(1)) + Array.from({ length: 50 }, () => `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * 600).toFixed(0)}" r="${(.8 + r() * 2).toFixed(1)}" fill="${light}" opacity="${(.3 + r() * .7).toFixed(2)}"/>`).join(''),
  }[kind]();
  return `<svg viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".72" stop-color="${low}"/></linearGradient><radialGradient id="${id}g"><stop stop-color="${light}" stop-opacity=".55"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient></defs><rect width="400" height="700" fill="url(#${id}s)"/>${draw}</svg>`;
}

// The home picture: a theatre curtain parting on one of the scenes.
function stage(kind, time, tint, seed) {
  const fold = (m) => { let s = ''; for (let i = 0; i < 6; i++) { const x = i * 23; s += `<path d="M${x} 0H${x + 24}C${x + 26} 120 ${x * .72 + 18} 210 ${x * .5 + 10} 300H${x * .5 - 4}C${x * .7} 210 ${x} 120 ${x} 0Z" fill="${i % 2 ? '#8d1626' : '#b3202f'}"/><path d="M${x + 15} 0h9C${x + 26} 120 ${x * .72 + 18} 210 ${x * .5 + 10} 300h-5C${x * .72 + 11} 210 ${x + 16} 120 ${x + 15} 0Z" fill="#5a0b18"/>`; } return `<g transform="${m}">${s}</g>`; };
  let v = ''; for (let i = 0; i < 10; i++) v += `<path d="M${i * 42 - 10} 0h42v26q-21 26-42 0z" fill="${i % 2 ? '#9c1a2a' : '#c42838'}"/><path d="M${i * 42 - 10} 26q21 26 42 0v5q-21 26-42 0z" fill="#ffc98f"/>`;
  return scene(kind, time, tint, seed) + `<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">${fold('')}${fold('translate(400 0) scale(-1 1)')}${v}</svg>`;
}
