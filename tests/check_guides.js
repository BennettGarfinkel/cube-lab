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
console.log(JSON.stringify({bad, n}));
