// every Advanced F2L example: the trick line and the usual way both finish from the position, and the trick is shorter
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const split = html.match(/const splitMoves = [^\n]*\n/)[0];
const eng = html.slice(html.indexOf('/*<engine3*/'), html.indexOf('/*engine3>*/'));
const Cube = new Function(split + eng.replace(/if \(typeof module[^\n]*\n/, '') + '; return Cube;')();
const data = JSON.parse(html.match(/const AF2L_DATA = (\[.*?\]);\n/)[1]);
const HOME = ['U','R','F','D','L','B'];
const SLOT_ST = [[12,15,23,26,29],[21,24,27,41,44],[14,17,35,48,51],[33,39,42,50,53]], CROSS_ST = [16,25,28,30,32,34,43,52,31];
const ok = (s, l) => l.every(i => s[i] === HOME[Math.floor(i/9)]);
const slots = s => SLOT_ST.filter(l => ok(s, l)).length;
const goal = {f2l: s => ok(s, CROSS_ST) && slots(s) === 4, f2l3: s => ok(s, CROSS_ST) && slots(s) >= 3, eo: s => ok(s, CROSS_ST) && slots(s) === 4 && [1,3,5,7].every(i => s[i] === 'U')};
const len = a => Cube.parse(a).length;
const bad = [];
const sets = {};
for (const c of data){
  sets[c.set] = (sets[c.set] || 0) + 1;
  const st = c.state.split('');
  if (goal[c.goal](st)) bad.push(c.id + ': already done');
  if (!goal[c.goal](Cube.apply(st, c.alg))) bad.push(c.id + ': trick line does not finish');
  for (const a of c.alts) if (!(c.goal === 'eo' ? goal.f2l : goal[c.goal])(Cube.apply(st, a.alg))) bad.push(c.id + ': usual way does not finish');
  const u = len(c.alts[0].alg), t = len(c.alg);
  if (c.goal === "eo" ? !(t >= u && t <= u + 2 && !goal.eo(Cube.apply(st, c.alts[0].alg))) : t >= u) bad.push(`${c.id}: ${t} vs usual ${u}`);
  const n = (c.nick.match(/\d+/) || [0])[0];
  if (+n !== Math.abs(u - t)) bad.push(`${c.id}: says ${n}, really ${Math.abs(u - t)}`);
  if (!new RegExp(`\\(${u} turns\\)`).test(c.alts[0].src)) bad.push(c.id + ': usual-way turn count is off');
  if (c.pre){ const s0 = Cube.apply(Cube.solved(), c.pre + ' ' + Cube.invert(c.alg)); if (s0.join('') !== c.state) bad.push(c.id + ': setup from solved misses the position'); }
}
console.log(JSON.stringify({n: data.length, sets, bad}));
