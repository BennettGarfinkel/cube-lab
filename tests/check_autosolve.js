// the solve viewer's "Hold … on the bottom" and "Cross (…)" name the colour that really ends up on the bottom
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
console.log(JSON.stringify(out));
