// every Advanced F2L example: the trick line and the usual way both finish from the position, and the trick is shorter
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const split = html.match(/const splitMoves = [^\n]*\n/)[0];
const eng = html.slice(html.indexOf('/*<engine3*/'), html.indexOf('/*engine3>*/'));
const Cube = new Function(split + eng.replace(/if \(typeof module[^\n]*\n/, '') + '; return Cube;')();
const data = JSON.parse(html.match(/const AF2L_DATA = (\[.*?\]);\n/)[1]);
const coll = JSON.parse(html.match(/const COLL_DATA = (\[.*?\]);\n/)[1]), wv = JSON.parse(html.match(/const WV_DATA = (\[.*?\]);\n/)[1]), sv = JSON.parse(html.match(/const SV_DATA = (\[.*?\]);\n/)[1]);
const HOME = ['U','R','F','D','L','B'];
const SLOT_ST = [[12,15,23,26,29],[21,24,27,41,44],[14,17,35,48,51],[33,39,42,50,53]], CROSS_ST = [16,25,28,30,32,34,43,52,31];
const ok = (s, l) => l.every(i => s[i] === HOME[Math.floor(i/9)]);
const slots = s => SLOT_ST.filter(l => ok(s, l)).length;
const goal = {f2l: s => ok(s, CROSS_ST) && slots(s) === 4, f2l3: s => ok(s, CROSS_ST) && slots(s) >= 3, eo: s => ok(s, CROSS_ST) && slots(s) === 4 && [1,3,5,7].every(i => s[i] === 'U')};
const len = a => Cube.parse(a).filter(([m]) => !'xyz'.includes(m)).length;   // turns, not counting whole-cube turns
const norm = s => { const r = Cube.reorient(s).s, m = {}; HOME.forEach((f, i) => { m[r[i*9+4]] = f; }); return r.map(c => m[c]); };
const bad = [];
const sets = {};
for (const c of data){
  sets[c.set] = (sets[c.set] || 0) + 1;
  const st = c.state.split('');
  if (goal[c.goal](st)) bad.push(c.id + ': already done');
  if (!goal[c.goal](norm(Cube.apply(st, c.alg)))) bad.push(c.id + ': trick line does not finish');
  for (const a of c.alts) if (!(c.goal === 'eo' ? goal.f2l : goal[c.goal])(norm(Cube.apply(st, a.alg)))) bad.push(c.id + ': usual way does not finish');
  const u = len(c.alts[0].alg), t = len(c.alg);
  if (c.set === 'Back slots' ? (t > u || /[xyz]/.test(c.alg) || !/[xyz]/.test(c.alts[0].alg)) : c.goal === "eo" ? !(t >= u && t <= u + 2 && !goal.eo(Cube.apply(st, c.alts[0].alg))) : t >= u) bad.push(`${c.id}: ${t} vs usual ${u}`);
  const n = (c.nick.match(/\d+/) || [0])[0];
  if (+n !== Math.abs(u - t)) bad.push(`${c.id}: says ${n}, really ${Math.abs(u - t)}`);
  if (!new RegExp(`[( ]${u} turns\\)`).test(c.alts[0].src)) bad.push(c.id + ': usual-way turn count is off');
  if (c.pre){ const s0 = Cube.apply(Cube.solved(), c.pre + ' ' + Cube.invert(c.alg)); if (s0.join('') !== c.state) bad.push(c.id + ': setup from solved misses the position'); }
}
// COLL, Winter Variation and Summer Variation: every alg listed finishes its case from the position shown (after a top turn, if it needs one)
const AUF = ['', 'U', 'U2', "U'"];
const topU = s => s.slice(0, 9).every(c => c === 'U'), home = s => [1,2,4,5].every(f => s[f*9] === s[f*9+4] && s[f*9+2] === s[f*9+4]);
const g2 = {cp: s => goal.f2l(s) && topU(s) && AUF.some(a => home(Cube.apply(s, a))), wv: s => goal.f2l(s) && [0,2,6,8].every(i => s[i] === 'U')};
for (const c of [...coll, ...wv, ...sv]){ const st = c.state.split('');
  if (g2[c.goal](st)) bad.push(c.id + ': already done');
  for (const a of [c.alg, ...c.alts.map(x => x.alg)]) if (!AUF.some(p => g2[c.goal](norm(Cube.apply(Cube.apply(st, p), a))))) bad.push(`${c.id}: ${a} does not finish`); }
// X-cross: on random scrambles the solver's line really solves the cross and a pair
const xa = html.indexOf('const makeXCross = (Cube) => {'), xb = html.indexOf('\n};\n', xa) + 4;
const XC = new Function('Cube', html.slice(xa, xb) + '; return makeXCross(Cube);')(Cube);
let seed = 7; const rnd = n => { seed = (seed * 16807) % 2147483647; return seed % n; };
const xs = [];
for (let i = 0; i < 25; i++){ const mv = []; let last = -1; while (mv.length < 25){ const f = rnd(6); if (f === last) continue; last = f; mv.push('URFDLB'[f] + ['', '2', "'"][rnd(3)]); }
  const st = Cube.apply(Cube.solved(), mv.join(' ')), b = XC.best(st), f = Cube.apply(st, b.sol);
  if (!(ok(f, CROSS_ST) && SLOT_ST.some(l => ok(f, l)))) bad.push('X-cross does not finish: ' + mv.join(' '));
  xs.push(b.n); }
console.log(JSON.stringify({n: data.length, coll: coll.length, wv: wv.length, sv: sv.length, sets, xcross: xs.join(','), bad}));
