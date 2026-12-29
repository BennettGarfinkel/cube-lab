// The first-step guides: every example does what its steps say (cross edges in, blocks built, bad edges counted)
const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const Cube = new Function(html.match(/const splitMoves = [^\n]*\n/)[0] + html.slice(html.indexOf('/*<engine3*/'), html.indexOf('/*engine3>*/')).replace(/if \(typeof module[^\n]*\n/, '') + '; return Cube;')();
const i0 = html.indexOf('const GUIDE_EX = {'), EX = new Function('return ' + html.slice(i0 + 17, html.indexOf('};\n', i0) + 1))();
const S0 = Cube.solved(), ok = (s, l) => l.every(i => s[i] === S0[i]), ud = c => c === 'U' || c === 'D';
const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
const badN = s => EF.filter(([p, q]) => !(ud(s[p]) || ('FB'.includes(s[p]) && !ud(s[q])))).length;
const EDGE = {'White-green':[28,25], 'White-orange':[32,16], 'White-red':[30,43], 'White-blue':[34,52]};
const LB = {edge:[30,43], front:[27,44,24,21,41], back:[33,53,42,50,39]}, RB = {edge:[32,16], front:[29,26,15,23,12], back:[35,17,51,48,14]};
const bad = []; let n = 0;
for (const [m, list] of Object.entries(EX)) for (const x of list){ n++; let s = Cube.apply(S0, x.scr); const keep = [], say = t => bad.push(`${m}, ${x.name}: ${t}`);
  const start = badN(s); if (m === 'zz' && start !== +x.name[0]) say(`starts with ${start} bad edges`);
  if (m === 'roux' && x.name === 'Second block') keep.push(LB.edge, LB.front, LB.back);
  for (const [what, moves] of x.steps){ const from = badN(s); if (moves) s = Cube.apply(s, moves);
    if (m === 'zz' && /[FB](?!2)/.test(moves) === false && badN(s) !== from) say('edges change without a single F or B turn');
    const c = /from (\d)(?: bad)? to (\d)/.exec(what); if (c && (from !== +c[1] || badN(s) !== +c[2])) say(`${what}: really ${from} to ${badN(s)}`); if (what === 'Fix the bad edges' && badN(s)) say('bad edges left');
    for (const [k, l] of Object.entries(EDGE)) if (new RegExp(k, 'i').test(what)) keep.push(l);
    if (m === 'roux'){ const B = x.name === 'Second block' || /^Second/.test(what) ? RB : LB; keep.push(/edge/.test(what) ? B.edge : /[Ff]ront/.test(what) ? B.front : B.back); }
    if (!keep.every(l => ok(s, l))) say(`${what} isn't solved after its moves`);
    if (/^Second/.test(what) || x.name === 'Second block') if (/[LFBDlfbdESxyz]/.test(moves)) say(`${what} uses a turn that breaks the first block`); }
  if (m !== 'roux' && !Object.values(EDGE).every(l => ok(s, l))) say('the cross is not finished'); if (m === 'zz' && badN(s)) say('bad edges at the end');
  if (m === 'roux' && ![LB, ...(x.name === 'First block' ? [] : [RB])].every(B => Object.values(B).every(l => ok(s, l)))) say('a block is not finished'); }
// the picture of a flipped edge really has white on the side
if (Cube.apply(S0, "F' R U")[19] !== 'D') bad.push('flipped-edge picture');
if (Cube.apply(S0, 'F2')[7] !== 'D' || !Cube.apply(S0, "F'").some((c, i) => i === 12 && c === 'D' || i === 23 && c === 'D') || badN(Cube.apply(S0, "F'")) !== 4) bad.push('other pictures');
// the joined-pair picture: the corner and edge touch with matching colors
{ const t = Cube.apply(S0, "L U2 L'"); if (t[5] !== t[8] || t[10] !== t[9] || [t[5], t[10]].sort().join('') !== 'BL') bad.push('joined-pair picture'); }
// 2x2: each corner is home after its step, and stays there
{ const e = html.slice(html.indexOf('/*<engine2*/'), html.indexOf('/*engine2>*/')), C2 = new Function(html.match(/const splitMoves = [^\n]*\n/)[0] + e.replace(/if \(typeof module[^\n]*\n/, '') + '; return Cube;')(), i2 = html.indexOf('const GUIDE_EX2 = ['), X2 = new Function('return ' + html.slice(i2 + 18, html.indexOf('}];\n', i2) + 2))(), S2 = C2.apply(C2.solved ? C2.solved() : 'UUUURRRRFFFFDDDDLLLLBBBB'.split(''), 'U U\'');
  // sides of the bottom corners, found by which three stickers move together
  const L = {R:'orange', F:'green', L:'red', B:'blue', D:'white', U:'yellow'}, id = S2.map((_, i) => i), sig = i => ['U','D','R','L','F','B'].map(m => C2.apply(id, m)[i] !== i || C2.apply(id, m).indexOf(i) !== i ? 1 : 0).join(''), at = {}; id.forEach(i => { (at[sig(i)] = at[sig(i)] || []).push(i); });
  const cor = Object.values(at).filter(p => p.some(i => S2[i] === 'D')), name = p => p.map(i => L[S2[i]]).sort().join();
  for (const x of X2){ n++; let s = C2.apply(S2, x.scr); const keep = [cor.find(p => name(p) === 'blue,red,white')]; for (const [what, moves] of x.steps){ s = C2.apply(s, moves); keep.push(cor.find(p => name(p) === what.toLowerCase().replace(' corner', '').split('-').sort().join())); if (!keep.every(p => p && p.every(i => s[i] === S2[i]))) bad.push(`2x2, ${x.name}: ${what}`); } if (keep.length !== 4) bad.push('2x2 layer not finished'); } }
// the first two layers and the last layer: each piece it names is home after its step, the cross stays, and each last-layer step does its part
{ const i3 = html.indexOf('const GUIDE_EX3 = {'), X3 = new Function('return ' + html.slice(i3 + 18, html.indexOf('};\n', i3) + 1))(), SL = {'front right':[[29,26,15],[23,12]], 'front left':[[27,24,44],[21,41]], 'back left':[[33,53,42],[50,39]], 'back right':[[35,17,51],[48,14]]}, CR = Object.values(EDGE).flat(), F2 = Object.values(SL).flat(2).concat(CR);
  for (const x of X3.f2l){ n++; let s = Cube.apply(S0, x.scr); const keep = []; for (const [what, moves] of x.steps){ s = Cube.apply(s, moves); if (/^Setup/.test(what)){ if (!ok(s, CR) || F2.filter(i => !SL['front right'].flat().includes(i)).some(i => s[i] !== S0[i])) bad.push(`f2l, ${x.name}: the setup breaks something`); continue; } const k = Object.keys(SL).find(k => what.includes(k)); keep.push(...(k ? SL[k].flat() : what.includes('corner') ? SL['front right'][0] : SL['front right'][1])); if (!ok(s, keep) || !ok(s, CR)) bad.push(`f2l, ${x.name}: ${what}`); } if (!ok(s, F2)) bad.push(`f2l, ${x.name}: not done`); }
  for (const x of X3.ll){ n++; let s = Cube.apply(S0, x.scr); if (!ok(s, F2)) bad.push('ll: starts with two layers done'); const T = [s => [1,3,5,7].every(i => s[i] === 'U'), s => [...s].slice(0, 9).every(c => c === 'U'), s => [9,18,36,45].every(f => s[f] === s[f+2]), s => s.join('') === S0.join('')]; x.steps.forEach(([what, moves], k) => { s = Cube.apply(s, moves); if (!T[k](s)) bad.push('ll: ' + what); }); }
  // what the pages say outside the examples: how many times R U R' U' takes, which way the edge algs go, and which way the L and the line are held
  for (const [k, at] of [[1, 9], [3, 8], [5, 20]]){ const s = Cube.apply(S0, Cube.invert(Array(k).fill("R U R' U'").join(' '))); if (s[at] !== 'D') bad.push(`${k} times: white is not where it says`); }
  for (const [alg, top] of [["U R U' R' U' F' U F", 'R'], ["U' L' U L U F U' F'", 'L']]){ const s = Cube.apply(S0, Cube.invert(alg)); if (s[19] !== 'F' || s[7] !== top || !html.includes(alg)) bad.push('edge alg ' + alg); }
  const yel = a => [1,3,5,7].filter(i => Cube.apply(S0, Cube.invert(a))[i] === 'U').join(); if (yel("F R U R' U' F'") !== '3,5' || yel("f R U R' U' f'") !== '5,7') bad.push('line and L');
  for (const [a, c] of [["R U R'", 9], ["F' U' F", 20], ["U R U' R'", 20], ["U' F' U F", 9]]) if (Cube.apply(S0, Cube.invert(a))[c] !== 'D') bad.push('pair picture ' + a); }
// intuitive F2L: what each setup leaves is the picture it says, the pieces show the colors it says, and the numbers are right (4 with no setup, 29 with one, 11 of the 12 with one piece in the slot)
{ const F = JSON.parse(html.match(/const DATA = (\[\{"id":"PLL-Aa".*?\]);\n/)[1]).filter(c => c.g === 'F2L'), PC = Cube.ST.map(s => s.p.map((v, i) => Math.round((v - s.n[i])/2)).join()), pc = PC.map(k => PC.map((x, j) => j).filter(j => PC[j] === k)), H = 'URFDLB';
  const pair = s => s.map((v, i) => ['DFR', 'FR'].includes(pc[i].map(j => s[j]).sort().join('')) ? v : '.').join(''), at = (s, key) => pc.find(l => l.map(j => s[j]).sort().join('') === key), top = (s, key) => s[at(s, key).find(j => j < 9)], from = a => Cube.apply(S0, Cube.invert(a)), J = (...x) => x.filter(Boolean).join(' ');
  const done = s => s.every((v, i) => i < 9 || (i < 27 || i > 35) && i%9 < 3 || v === H[Math.floor(i/9)]), A = ['', 'U', 'U2', "U'"], B = ["R U R'", "F' U' F", "R U' R'", "F' U F"], T = ["R U R'", "R U' R'", "R U2 R'", "F' U F", "F' U' F", "F' U2 F"];
  const zero = s => A.some(a => B.some(b => done(Cube.apply(s, J(a, b))))), one = s => A.some(p => T.some(t => zero(Cube.apply(s, J(p, t))))); let n0 = 0, n1 = 0, slot = 0;
  for (const c of F){ const s = c.state.split(''), z = zero(s), o = !z && one(s); n0 += z; n1 += o; if (/^(Edge|Corner) in slot/.test(c.set)) slot += o; if (c.set === 'Both in slot'){ const t = Cube.apply(s, "R U R'"); if (!at(t, 'DFR').some(j => j < 9) || !at(t, 'FR').some(j => j < 9)) bad.push(c.id + ": R U R' doesn't bring both out"); } }
  if (n0 !== 4 || n1 !== 29 || slot !== 11) bad.push(`intuitive F2L counts: ${n0}, ${n1}, ${slot}`);
  for (const [set, ins, auf, to, same, up] of [["U F' U2 F", "U2 F' U F", "U'", "U' F' U F", true], ["U' R U' R'", "U R U R'", 'U', "R U R'", false], ["U R U2 R'", "U R U' R'", '', "U R U' R'", null, true]]){ const s = from(J(set, ins)); if (!html.includes('<b>' + set + '</b>') || !html.includes(Cube.invert(J(set, ins)))) bad.push('setup not in the guide: ' + set);
    if (same !== null && (top(s, 'DFR') === top(s, 'FR')) !== same) bad.push('colors on top: ' + set); if (up && top(s, 'DFR') !== 'D') bad.push('white up: ' + set); if (pair(Cube.apply(s, J(set, auf))) !== pair(from(to))) bad.push('after the setup: ' + set); }
  for (const [a, same] of [["R U R'", false], ["F' U' F", false], ["U R U' R'", true], ["U' F' U F", true]]){ const s = from(a); if ((top(s, 'DFR') === top(s, 'FR')) !== same) bad.push('ways in, colors on top: ' + a); } }
// 2x2: the last two steps
{ const e = html.slice(html.indexOf('/*<engine2*/'), html.indexOf('/*engine2>*/')), C2 = new Function(html.match(/const splitMoves = [^\n]*\n/)[0] + e.replace(/if \(typeof module[^\n]*\n/, '') + '; return Cube;')(), i2 = html.indexOf('const GUIDE_LL2 = ['), [x] = new Function('return ' + html.slice(i2 + 18, html.indexOf('}];\n', i2) + 2))(), S2 = C2.solved(); n++;
  let s = C2.apply(S2, x.scr); const one = (s, f) => [0,1,2,3].every(i => s[f+i] === s[f]); if (!one(s, 12)) bad.push('2x2 last steps: white is done first'); s = C2.apply(s, x.steps[0][1]); if (!one(s, 0) || !one(s, 12)) bad.push('2x2 yellow'); s = C2.apply(s, x.steps[1][1]); if (s.join('') !== S2.join('')) bad.push('2x2 solved'); }
// Skewb: every way the guide says a corner goes in, starting from white where it says, and nothing below moves
{ const cut = k => html.slice(html.indexOf('/*<' + k + '*/'), html.indexOf('/*' + k + '>*/')), i = html.indexOf('const MORE_SETS = '), SETS = JSON.parse(html.slice(i + 18, html.indexOf('};\n', i) + 1)), q = new Function('SETS', cut('moreeng') + '\n' + cut('labcore') + '\nconst C = LabCore(MoreEngine), S = LabSolve(MoreEngine, C, SETS), I = LabInfo(MoreEngine, C, S, SETS); return I.q("skewb");')(SETS), f = q.face, c = q.P.stickers.map(s => s.c.map(v => Math.sign(+v.toFixed(2)))), cor = k => c.map((v, j) => j).filter(j => c[j].join() === k), slot = cor('1,-1,1'), rest = c.map((v, j) => j).filter(j => c[j][1] === -1 && !slot.includes(j) && (c[j].every(Boolean) || f[j] === 3));
  const W = {back:5, right:1, up:0, left:4, you:2}, P = {'Top, back right':'1,1,-1', 'Top, front left':'-1,1,1', 'Already in its spot, but twisted':'1,-1,1'}, line = html.match(/"<b>(Top|Already)[^"]*<b>[^"]*"/g) || []; let seen = 0;
  for (const l of line){ const where = /<b>(.*?)\.<\/b>/.exec(l); if (!where || !P[where[1]]) continue; for (const [, side, alg] of l.matchAll(/[Ff]acing (\w+): <b>(.*?)<\/b>/g)){ seen++; const s = q.apply(q.id, alg), at = slot.map(j => s[j]); if (!rest.every(j => f[s[j]] === f[j])) bad.push('skewb breaks the layer: ' + alg); if (!at.every(j => c[j].join() === P[where[1]])) bad.push('skewb, wrong place: ' + alg); if (f[s[slot.find(j => f[j] === 3)]] !== W[side]) bad.push(`skewb, white is not facing ${side}: ${alg}`); } }
  if (seen !== 8) bad.push(`skewb: ${seen} ways found, not 8`); }
console.log(JSON.stringify({bad, n}));
