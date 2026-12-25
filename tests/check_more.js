// The puzzles in More: every alg in every set solves its case, no case is listed twice, and the auto solvers and step drills work on random scrambles
const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const cut = n => { const a = html.indexOf('/*<' + n + '*/'), b = html.indexOf('/*' + n + '>*/'); return html.slice(a, b); };
const line = html.slice(html.indexOf('const MORE_SETS = ') + 18, html.indexOf('};\n', html.indexOf('const MORE_SETS = ')) + 1), SETS = JSON.parse(line);
const {E, C, S, I} = new Function('SETS', cut('moreeng') + '\n' + cut('labcore') + '\nconst C = LabCore(MoreEngine), S = LabSolve(MoreEngine, C, SETS); return {E:MoreEngine, C, S, I:LabInfo(MoreEngine, C, S, SETS)};')(SETS);
const std = (() => { const g = (a, b, e) => { const i = html.indexOf(a); return html.slice(i, html.indexOf(b, i) + (e || 0)); }, Cube = new Function(html.match(/const splitMoves = [^\n]*\n/)[0] + cut('engine3').replace(/if \(typeof module[^\n]*\n/, '') + '; return Cube;')();
  const mk = new Function(g('function makeAutoSolve(Cube, cases){', '\n}\n', 3) + '; return makeAutoSolve')(), D = JSON.parse([...html.matchAll(/const DATA = (\[.*?\]);\n/g)].map(m => m[1]).find(x => x.includes('"PLL"')));
  const eng = mk(Cube, () => D.filter(c => ['F2L','OLL','PLL'].includes(c.g)).map(c => ({g:c.g, name:c.name, algs:c.g === 'F2L' ? [c.alg, ...(c.alts || []).map(a => a.alg || a)] : [c.alg]})));
  const FL = E.cube(3).stickers.map(s => { const [x, y, z] = s.c.map(v => Math.round(v*1.5) + 1); return s.f*9 + [[z,x],[2-y,2-z],[2-y,x],[2-z,x],[2-y,z],[2-y,2-x]][s.f].reduce((a, v) => a*3 + v, 0); });
  return (cols, n) => { const s = new Array(54); cols.forEach((f, i) => { s[FL[i]] = 'DLFURB'[f]; }); const r = eng.solve(s, {any:false}); return r && r.steps.map(x => ({k:x.label, w:x.moves ? x.moves.split(/\s+/).map(t => n > 3 ? t.replace(/^([rufldb])/, (_, f) => (n-1) + f.toUpperCase() + 'w') : t) : []})); }; })();
const bad = [], counts = {}, moves = {}, N = +process.argv[2] || 6;
const uniform = (z, s) => { const m = {}; return s.every((v, i) => { const a = z.face[i], b = z.face[v]; if (m[a] === undefined) m[a] = b; return m[a] === b; }); };
for (const ev of Object.keys(I.PZ)){ let n = 0; for (const d of I.PZ[ev].sets){ const id = d[0], sts = []; SETS[id].forEach((c, i) => { n++; const st = I.start(ev, id, c[2], i); if (!st){ bad.push(`${ev} ${id} ${c[0]}: no start`); return; } if (I.reached(ev, id, st)) bad.push(`${ev} ${id} ${c[0]}: nothing to solve`);
      c.slice(2).forEach(a => { if (I.solves(ev, id, st, a) === null) bad.push(`${ev} ${id} ${c[0]}: ${a}`); }); sts.push([c, st]); });
    // the same case twice would mean one alg solves both, and each one's alg solves the other
    if (sts.length < 60 && !I.slot(id, 0)) for (let i=0;i<sts.length;i++) for (let j=i+1;j<sts.length;j++) if (I.solves(ev, id, sts[i][1], sts[j][0][2]) !== null && I.solves(ev, id, sts[j][1], sts[i][0][2]) !== null) bad.push(`${ev} ${id}: ${sts[i][0][0]} and ${sts[j][0][0]} are the same case`); }
  counts[ev] = n; }
const cst = scr => scr.replace(/\n/g, ' ');
for (const ev of Object.keys(I.PZ)){ let tot = 0; const n = I.PZ[ev].n, k = n > 5 ? Math.ceil(N/3) : N; for (let g=0;g<k;g++){ if (ev === '333oh') continue; const P = ev === 'sq1' ? null : I.q(ev).P, scr = ev === 'sq1' ? E.sq1Scramble() : P.scramble(); let r = null; try { r = I.solve(ev, cst(scr)); } catch(e){ bad.push(ev + ' ' + e.message); continue; } if (!r){ bad.push(`${ev}: no solve for ${scr}`); continue; }
    if (ev === 'sq1'){ let s = C.sq.run(C.sq.solved(), scr); for (const x of r.steps){ s = s && C.sq.run(s, x.w); tot += x.w.filter(t => t === '/').length; } if (!s || !S.sqx.goal.all(s)) bad.push('sq1 not solved: ' + scr); continue; }
    // the drawing engine's own reading of the scramble, so the two can't disagree
    const z = I.q(ev), cols = E.applyTwisty(P, cst(scr)), first = new Map(); z.face.forEach((f, i) => { if (!first.has(f)) first.set(f, i); }); let s = new Uint16Array(z.N); cols.forEach((f, i) => { s[i] = first.get(f); }); s = z.run(s, r.hold); let steps = r.steps; if (r.three){ const m = [0,1,2,3,4,5].map(f => S.faceIn(z, r.hold, f)), t = std(r.three.map(f => m[f]), n); if (!t){ bad.push(ev + ': the 3x3 part failed: ' + scr); continue; } steps = steps.concat(t); }
    for (const x of steps) for (const t of x.w){ s = z.apply(s, t); if (!s){ bad.push(`${ev}: can't read ${t}`); break; } if (!/^[xyz]/.test(t)) tot++; } if (!s || !uniform(z, s)) bad.push(`${ev} not solved: ${scr}`); }
  if (k) moves[ev] = Math.round(tot/k); }
for (const ev of Object.keys(I.PZ)) for (const k of I.PZ[ev].drills) for (let g=0;g<(I.PZ[ev].n > 5 ? 1 : 2);g++){ try { const r = I.drill(ev, k); if (!r || !r.scr || !r.steps.length || !r.steps.some(s => s.w.length)) bad.push(`${ev} ${k} drill: nothing to do`); } catch(e){ bad.push(`${ev} ${k} drill: ${e.message}`); } }
// a case scramble made another way leaves the same case: every one of its algs still solves it, and it isn't just the alg backwards
let same = 0, tried = 0; for (const ev of Object.keys(I.PZ)){ if (['333oh','pyram','sq1'].includes(ev)) continue; const z = I.q(ev); for (const [id] of I.PZ[ev].sets) SETS[id].forEach((c, i) => { if (i % Math.ceil(SETS[id].length/8)) return; tried++; const w = I.mix(ev, id, c[2], i); if (!w){ same++; return; }
  if (w.endsWith(z.inv(c[2]))) bad.push(`${ev} ${id} ${c[0]}: the scramble ends with the alg backwards`); const st = z.apply(z.id, w), sl = I.slot(id, i); for (const a of c.slice(2)) if (sl ? !I.reached(ev, id, z.run(st, z.alg(a)), sl) : I.solves(ev, id, st, a) === null) bad.push(`${ev} ${id} ${c[0]}: ${a} does not solve ${w}`); }); }
if (same > tried*.12) bad.push(`only ${tried - same} of ${tried} cases got a scramble of their own`);
console.log(JSON.stringify({bad, counts, moves}));
