// the solve viewer's "Hold … on the bottom" and "Cross (…)" name the color that really ends up on the bottom
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const split = html.match(/const splitMoves = [^\n]*\n/)[0];
const eng = html.slice(html.indexOf('/*<engine3*/'), html.indexOf('/*engine3>*/')).replace(/if \(typeof module[^\n]*\n/, '');
const a = html.indexOf('function makeAutoSolve(Cube, cases){'), b = html.indexOf('\n}\n', a) + 3;
const { Cube, makeAutoSolve } = new Function(split + eng + html.slice(a, b) + '; return {Cube, makeAutoSolve};')();
const data = JSON.parse(html.match(/const DATA = (\[.*?\]);\n/)[1]);
const eng3 = makeAutoSolve(Cube, () => data.filter(c => ['F2L','OLL','PLL'].includes(c.g)).map(c => ({g:c.g, name:c.name, algs:[c.alg]})));
const NAMES = {U:'yellow', D:'white', F:'green', B:'blue', R:'orange', L:'red'};
const out = [];
// white cross solved, then the cube turned so white faces each other side: the solver has to turn it back
for (const [turn, face] of [['x', 'F'], ["x'", 'B'], ['z', 'L'], ["z'", 'R'], ['x2', 'U']]){
  const st = Cube.apply(Cube.solved(), "R U R' U' " + turn);
  const r = eng3.solve(st, {any:true});
  if (!r){ out.push(turn + ': no solve'); continue; }
  const steps = r.steps || r, hold = steps[0].kind === 'rot' ? steps[0] : null, cross = steps.find(s => s.kind === 'cross');
  const bottom = NAMES[(hold ? Cube.apply(st, hold.moves) : st)[31]];
  if ((hold && hold.label !== `Hold ${bottom} on the bottom`) || cross.label !== `Cross (${bottom})` || cross.moves) out.push(`${turn}: ${hold ? hold.label : 'no turn'} / ${cross.label} (${cross.moves}), bottom really ${bottom}`);
}
// X-crosses: used only when F2L ends up shorter, really leave the cross and the named pair done, and the solve still finishes
const xa = html.indexOf('const makeXCross = (Cube) => {'), XC = new Function('Cube', html.slice(xa, html.indexOf('\n};\n', xa) + 4) + '; return makeXCross(Cube);')(Cube);
let seed = 9, used = 0; const rnd = n => { seed = seed * 16807 % 2147483647; return seed % n; }, f2l = r => eng3.stepMoves(r.steps.filter(s => ['cross','f2l','free'].includes(s.kind)));
for (let i = 0; i < 40; i++){ const mv = []; let last = -1; while (mv.length < 25){ const f = rnd(6); if (f === last) continue; last = f; mv.push('URFDLB'[f] + ['', '2', "'"][rnd(3)]); }
  const st = Cube.apply(Cube.solved(), mv.join(' ')), any = i % 4 === 0, p = eng3.solve(st, {any}), r = eng3.solve(st, {any, xc: s => XC.best(s)}), w = mv.join(' '); if (!r || !p){ out.push(w + ': no solve'); continue; }
  if (f2l(r) > f2l(p)) out.push(`${w}: longer than without an X-cross`); if (!Cube.isSolved(Cube.apply(st, r.steps.map(s => s.moves).filter(Boolean).join(' ')))) out.push(w + ': not solved');
  const c = r.steps.findIndex(s => s.kind === 'cross'), m = /^X-cross \((\w+), with the (\w+)-(\w+) pair\)$/.exec(r.steps[c].label); if (!m) continue; used++;
  let s = Cube.apply(st, r.steps.slice(0, c+1).map(x => x.moves).filter(Boolean).join(' ')); if (NAMES[s[31]] !== m[1] || ![28,30,32,34].every(k => s[k] === s[31])) out.push(w + ': no cross');
  if (!['', 'y', 'y2', "y'"].some(y => { const q = y ? Cube.apply(s, y) : s; return NAMES[q[22]] === m[2] && NAMES[q[13]] === m[3] && [23,26].every(k => q[k] === q[22]) && [12,15].every(k => q[k] === q[13]) && q[29] === q[31]; })) out.push(w + ': the pair is not in');
  if (!/^Pair 2:/.test((r.steps.find(x => x.kind === 'f2l') || {label:'Pair 2:'}).label)) out.push(w + ': pairs are numbered from 2'); }
if (used < 10) out.push('only ' + used + ' X-crosses');
console.log(JSON.stringify(out));
