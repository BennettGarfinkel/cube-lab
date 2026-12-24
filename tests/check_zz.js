// ZZ: every OCLS, CPLS, TSLE and TTLL alg does its job, and the EOCross search and ZZ auto solver work on random scrambles
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const cut = (a, b, extra) => { const i = html.indexOf(a); return html.slice(i, html.indexOf(b, i) + (extra || 0)); };
const Cube = new Function(html.match(/const splitMoves = [^\n]*\n/)[0] + cut('/*<engine3*/', '/*engine3>*/').replace(/if \(typeof module[^\n]*\n/, '') + '; return Cube;')();
const S0 = Cube.solved(), HOME = ['U','R','F','D','L','B'], AUF = ['', 'U', 'U2', "U'"], bad = [];
const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]], CF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const norm = s => { const r = Cube.reorient(s).s, m = {}; HOME.forEach((f, i) => { m[r[i*9+4]] = f; }); return r.map(c => m[c]); };
const ok = (s, l) => l.every(i => s[i] === S0[i]), ud = c => c === 'U' || c === 'D', eo = s => EF.every(([p, q]) => ud(s[p]) || ('FB'.includes(s[p]) && !ud(s[q])));
const CID = CF.map(f => f.map(i => S0[i]).sort().join('')), cid = (s, i) => CID.indexOf(CF[i].map(j => s[j]).sort().join(''));
const three = s => ok(s, [28,25,30,43,32,16,34,52]) && [1,2,3].every(k => ok(s, [...CF[4+k], ...EF[8+k]])), f2l = s => three(s) && ok(s, [...CF[4], ...EF[8]]);
const G = {OCLS: s => f2l(s) && s.slice(0, 9).every(c => c === 'U'), CPLS: s => f2l(s) && eo(s) && [1,2,3].every(i => (cid(s, i) - cid(s, 0) + 4) % 4 === i),
  TSLE: s => three(s) && ok(s, EF[8]) && eo(s) && [0,2,6,8,29].every(i => ud(s[i])), TTLL: s => AUF.some(a => Cube.isSolved(a ? Cube.apply(s, a) : s))};
const LS = new Function('return {' + cut('const LS_DATA = {', '};\n').slice('const LS_DATA = {'.length) + '}')(), counts = {};
for (const g of Object.keys(LS)){ counts[g] = LS[g].length;
  LS[g].forEach(([k, algs], i) => { const raw = Cube.apply(S0, Cube.invert(algs[0])), s = norm(raw); if (raw.join('') !== s.join('')) bad.push(`${g} ${i}: the first alg turns the cube`);
    if (G[g](s) || !three(s) || !eo(s)) bad.push(`${g} ${i}: bad start`);
    if (g === 'TTLL' && ![0,2,6,8].every(j => ud(s[j]))) bad.push(`${g} ${i}: corners not oriented`);
    for (const a of algs) if (!AUF.some(p => G[g](norm(Cube.apply(p ? Cube.apply(s, p) : s, a))))) bad.push(`${g} ${i}: ${a}`); }); }
// 2GLL: the marked group of each ZBLL set is the one with the corners in order
const ZK = {t:'T', u:'U', l:'L', h:'H', pi:'Pi', s:'S', as:'AS'}, TWO = new Function('return ' + html.match(/const TWO_G = (\{.*?\})/)[1])();
const zi = html.indexOf('const ZB_DATA = '), ZB = new Function('return ' + html.slice(zi + 16, html.indexOf('\n// Advanced F2L (a Settings', zi)).replace(/;\s*$/, ''))();
let two = 0; for (const [k, sub, algs] of ZB){ const s = norm(Cube.apply(S0, Cube.invert(algs[0]))), order = [1,2,3].every(i => (cid(s, i) - cid(s, 0) + 4) % 4 === i), want = TWO['ZBLL ' + ZK[k]] === sub; if (order !== want) bad.push(`2GLL: ${k} ${sub}`); if (want) two++; }
counts['2GLL'] = two;
// solvers
const fn = (a, name) => new Function(cut(a, '\n};\n', 4) + '; return ' + name)();
const makeEO = fn('const makeEOCross = (Cube) => {', 'makeEOCross'), makeZZ = fn('const makeZZ = (Cube, EO', 'makeZZ'), makeAuto = new Function(cut('function makeAutoSolve(Cube, cases){', '\n}\n', 3) + '; return makeAutoSolve')();
const J = re => JSON.parse(html.match(re)[1]), DATA = J(/const DATA = (\[.*?\]);\n/), ZF = J(/const ZF_DATA = (\[.*?\]);\n/), COLL = J(/const COLL_DATA = (\[.*?\]);\n/);
const PLL = DATA.filter(c => c.g === 'PLL').map(c => ({g:'PLL', name:c.name, algs:[c.alg]})), ZBC = ZB.map(([k, sub, algs], i) => ({g:'ZBLL', name:'ZBLL ' + i, algs:[algs[0]]}));
const HOLD = {D:'x2', U:'', F:"x'", B:'x', L:'z', R:"z'"}, holds = any => (any ? ['D','U','F','B','L','R'] : ['D']).flatMap(col => ['', 'y'].map(y => ({col, rot:(HOLD[col] + ' ' + y).trim()})));
const EO = makeEO(Cube), mk = cs => makeZZ(Cube, EO, makeAuto(Cube, () => cs), holds, () => ZF.map(([k, ...algs], i) => ({name:'ZZ F2L ' + (i+1), algs})), () => COLL.map(c => ({name:c.name, alg:c.alg})));
let seed = 11; const rnd = n => { seed = (seed * 16807) % 2147483647; return seed % n; }, scr = n => { const o = []; let l = -1; while (o.length < n){ const f = rnd(6); if (f === l) continue; l = f; o.push('URFDLB'[f] + ['', '2', "'"][rnd(3)]); } return o.join(' '); };
const n = a => a ? a.split(' ').length : 0, W2 = {U:'D', D:'U', R:'L', L:'R', F:'F', B:'B'}; let turns = 0, solves = 0;
const crossUp = s => ok(s, [28,25,30,43,32,16,34,52]) && eo(s);
for (let i = 0; i < 300; i++){ const k = 1 + rnd(6), m = scr(k), sol = EO.solve(Cube.apply(S0, m)); if (sol === null || n(sol) > k || !crossUp(sol ? Cube.apply(Cube.apply(S0, m), sol) : Cube.apply(S0, m))) bad.push(`EOCross for ${m}: ${sol}`); }
for (const [Z, any] of [[mk(PLL), false], [mk(PLL), true], [mk([...PLL, ...ZBC]), false]]) for (let i = 0; i < 25; i++){ const m = scr(30), st = Cube.apply(S0, m).map(c => W2[c]), r = Z.solve(st, {any}); if (!r){ bad.push('no solve for ' + m); continue; }
  let s = st; for (const x of r.steps){ if (x.kind === 'f2l' && /[xyz]/.test(x.moves)) bad.push('a pair turns the cube: ' + x.moves); if (x.moves) s = Cube.apply(s, x.moves); if (x.kind === 'cross' && !crossUp(norm2(s))) bad.push('EOCross step misses: ' + m); }
  if (!Cube.isSolved(s)) bad.push('not solved: ' + m); turns += r.total; solves++; }
function norm2(s){ const m = {}; HOME.forEach((f, i) => { m[s[i*9+4]] = f; }); return s.map(c => m[c]); }
console.log(JSON.stringify({bad, counts, avg: turns / solves}));
