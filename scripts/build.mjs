// Draws stats and contact buttons (dark + light) into ../assets.
// Run from this folder: npm install && node build.mjs   (uses the GitHub CLI login: gh auth login)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import * as fontkit from 'fontkit';

const here = new URL('.', import.meta.url), out = (n, s) => writeFileSync(new URL('../assets/' + n, here), s);
const font = fontkit.create(readFileSync(new URL('HankenGrotesk-VariableFont_wght.ttf', here)));
const weights = {};
// Text becomes outlines: GitHub does not load web fonts inside an SVG image.
function text(str, x, y, size, { w = 400, anchor = 'start', track = 0, fill } = {}) {
  const f = (weights[w] ??= font.getVariation({ wght: w })), k = size / f.unitsPerEm, run = f.layout(String(str));
  const width = run.positions.reduce((a, p) => a + p.xAdvance * k + track, -track);
  let cx = x - (anchor === 'end' ? width : anchor === 'middle' ? width / 2 : 0), d = '';
  run.glyphs.forEach((g, i) => {
    const p = run.positions[i], ox = cx + p.xOffset * k;
    const c = { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' };
    for (const { command, args } of g.path.commands) d += c[command] + args.map((v, j) => (j % 2 ? y - v * k : ox + v * k).toFixed(1)).join(' ');
    cx += p.xAdvance * k + track;
  });
  return { svg: `<path fill="${fill}" d="${d}"/>`, width };
}

const themes = {
  dark: { bg: '#070801', fg: '#FAFAFA', dim: '#9A9B92', line: '#1C1D17', low: '#4A4B43', high: '#D9DAD2', shade: '#070801', accent: '#BDFF00', langs: ['#BDFF00', '#FAFAFA', '#A3A49B', '#74756C', '#4D4E46', '#34352E'] },
  light: { bg: '#FAFAFA', fg: '#070801', dim: '#5F6058', line: '#E6E7E1', low: '#C9CAC3', high: '#55564E', shade: '#070801', accent: '#0004EE', langs: ['#0004EE', '#070801', '#5F6058', '#8D8E86', '#B4B5AD', '#D0D1CA'] },
};
const svg = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`;

const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// The contribution calendar as a relief: one block per day, taller when there is more work.
// Weeks run up to the right, days down to the right.
function stats(c, s) {
  const W = 1200, H = 900, ax = 17.4, ay = 5.6, x0 = 60, y0 = 604, top = 150, m = .1;
  let b = `<rect width="${W}" height="${H}" fill="${c.bg}"/>`;
  const max = Math.max(...s.days.map((d) => d.n)), sorted = s.days.map((d) => d.n).filter(Boolean).sort((p, q) => p - q), busy = sorted[Math.floor(sorted.length * .88)];
  const pt = (w, d, z) => `${(x0 + (w + d) * ax).toFixed(1)} ${(y0 + (d - w) * ay - z).toFixed(1)}`;
  const groups = {}; const face = (col, pts) => `<path fill="${col}" d="M${pts.join('L')}Z"/>`;
  for (const { w, d, n } of [...s.days].sort((p, q) => q.w - p.w || p.d - q.d)) {
    const z = n ? 5 + Math.sqrt(n / max) * top : 0, a = w + m, e = w + 1 - m, f = d + m, g = d + 1 - m;
    const t = !n ? c.line : n >= busy ? c.accent : mix(c.low, c.high, Math.sqrt(n / busy));
    if (n) b += face(mix(t, c.shade, .62), [pt(a, f, z), pt(a, g, z), pt(a, g, 0), pt(a, f, 0)]) + face(mix(t, c.shade, .36), [pt(a, g, z), pt(e, g, z), pt(e, g, 0), pt(a, g, 0)]);
    b += face(t, [pt(a, f, z), pt(e, f, z), pt(e, g, z), pt(a, g, z)]);
  }
  b += text(s.total.toLocaleString('en-US'), 50, 172, 168, { w: 600, track: 1, fill: c.fg }).svg + text('contributions in the last year', 56, 244, 32, { fill: c.dim }).svg;
  [[s.active, 'active days'], [s.streak, 'days in a row, at best'], [s.repos, 'repositories']].reduceRight((x, [n, l]) => {
    const num = text(n, 0, 0, 64, { w: 600, track: -2, fill: c.fg }).width, lab = text(l, 0, 0, 27, { fill: c.dim }).width, w = Math.max(num, lab);
    b += text(n, x - w, 712, 64, { w: 600, track: -2, fill: c.fg }).svg + text(l, x - w, 750, 27, { fill: c.dim }).svg; return x - w - 56;
  }, W - 56);
  let x = 56; const R = W - 56; s.langs.forEach(([, p], i) => { const w = p * (R - 56); b += `<rect x="${x.toFixed(1)}" y="796" width="${Math.max(2, w - 4).toFixed(1)}" height="16" fill="${c.langs[i]}"/>`; x += w; });
  const label = ([n, p]) => `${n} ${Math.round(p * 100)}%`, lab = s.langs.map((l) => text(label(l), 0, 0, 27, { fill: c.fg }).width + 26), gap = (R - 56 - lab.reduce((a, v) => a + v, 0)) / (lab.length - 1); x = 56;
  s.langs.forEach((l, i) => { b += `<rect x="${x.toFixed(1)}" y="839" width="16" height="16" fill="${c.langs[i]}"/>` + text(label(l), x + 26, 857, 27, { fill: c.fg }).svg; x += lab[i] + gap; });
  return svg(W, H, `${s.total} contributions in the last year, ${s.active} active days, ${s.streak} days in a row at best, ${s.repos} repositories. ${s.langs.map(label).join(', ')}`, b);
}
const button = (c, label) => svg(380, 96, label, `<rect width="380" height="96" fill="${c.accent}"/>${text(label, 190, 60, 34, { w: 600, anchor: 'middle', fill: c.bg }).svg}`);

const q = `{viewer{contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{contributionCount weekday}}}}repositories(first:100,ownerAffiliations:OWNER,isFork:false){totalCount nodes{languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}}}`;
const { viewer } = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', 'query=' + q], { encoding: 'utf8' })).data;
const cal = viewer.contributionsCollection.contributionCalendar, days = cal.weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount));
let run = 0, streak = 0; for (const d of days) streak = Math.max(streak, (run = d ? run + 1 : 0));
const MAX_JS = 5e6; // bytes: a repo above this holds bundled code and would drown every other language
const size = {}; for (const r of viewer.repositories.nodes) if (!r.languages.edges.some((e) => e.node.name === 'JavaScript' && e.size > MAX_JS)) for (const e of r.languages.edges) size[e.node.name] = (size[e.node.name] ?? 0) + e.size;
const sum = Object.values(size).reduce((a, v) => a + v, 0), top = Object.entries(size).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, v]) => [n, v / sum]);
const langs = [...top, ['Other', 1 - top.reduce((a, t) => a + t[1], 0)]];
const data = { total: cal.totalContributions, active: days.filter(Boolean).length, streak, repos: viewer.repositories.totalCount, days: cal.weeks.flatMap((w, i) => w.contributionDays.map((d) => ({ w: i, d: d.weekday, n: d.contributionCount }))), langs };
for (const [t, c] of Object.entries(themes)) {
  out(`stats-${t}.svg`, stats(c, data));
  for (const [id, l] of [['site', 'Backdoor Studio'], ['linkedin', 'LinkedIn'], ['instagram', 'Instagram']]) out(`${id}-${t}.svg`, button(c, l));
}
console.log({ ...data, days: data.days.length });
