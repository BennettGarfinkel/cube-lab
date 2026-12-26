// the both-blocks drill (F2B): on random cubes, the first part builds the first block, the second adds the other one, and the split
// worked out from the saved moves is the one the solver made
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const split = html.match(/const splitMoves = [^\n]*\n/)[0];
const eng = html.slice(html.indexOf('/*<engine3*/'), html.indexOf('/*engine3>*/')).replace(/if \(typeof module[^\n]*\n/, '');
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); if (a < 0 || b < 0) throw new Error('missing ' + from); return html.slice(a, b); };
const { Cube, RX, blkParts } = new Function(split + eng + cut('const makeRoux = ', 'const RX = ') + 'const S0 = Cube.solved(), RX = makeRoux(Cube, null, () => []);'
  + cut('function blkParts(', 'const nMv = ') + '; return {Cube, RX, blkParts};')();
const bad = [], S0 = Cube.solved(), T = ['', '2', "'"]; let most = 0, slow = 0; const N = 120;
let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % 65536 % n;
const FB = [...RX.FB_E, ...RX.FB_C], home = (s, l) => l.every(h => RX.find(s, h) === h), SB = [32, 23, 48, 29, 35];
RX.fbTables(); RX.sbTable();
for (let i = 0; i < N; i++){
  let last = -1; const mv = []; while (mv.length < (i < 6 ? i : 25)){ const f = rnd(6); if (f === last) continue; last = f; mv.push('URFDLB'[f] + T[rnd(3)]); }
  const st = mv.length ? Cube.apply(S0, mv.join(' ')) : S0, t = Date.now(), b = RX.bestFB(st, i % 2 === 1), s1 = b.sol ? Cube.apply(b.s, b.sol) : b.s, sb = RX.sbSolve(s1); slow = Math.max(slow, Date.now() - t);
  const p = sb === null ? null : blkParts('f2b', {st, rot:b.rot, sol:[b.sol, sb].filter(Boolean).join(' ')}), s2 = sb ? Cube.apply(s1, sb) : s1;
  if (!p || p[0][1] !== b.sol || p[1][1] !== sb || !home(s1, FB) || !home(s2, [...FB, ...SB])) bad.push(mv.join(' ')); else most = Math.max(most, mv.length && p[0][1].split(' ').length + p[1][1].split(' ').length);
}
console.log(JSON.stringify({bad, n:N, most, slowest_ms:slow}));
