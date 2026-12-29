// every listed alg, on every puzzle, works from its case's picture exactly as written, with no unmentioned U turn first
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), src = f => fs.readFileSync(path.join(R, 'src/js', f), 'utf8');
const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8'), split = html.match(/const splitMoves = [^\n]*\n/)[0], cut = n => html.slice(html.indexOf('/*<' + n + '*/'), html.indexOf('/*' + n + '>*/'));
const noMod = s => s.replace(/if \(typeof module[^\n]*\n/g, ''), bad = [], n = {};
const three = new Function('AlgParts', split + noMod(['engine', 'data', 'sets', 'zbll-data', 'zbls-data', 'extra-data', 'cases', 'lse', 'method-cases', 'geometry'].map(f => src(`3x3/${f}.js`)).join('\n')) + '\nreturn {CASES, preFor, fitAlg, validAlg, BYID};')({toks:a => a.split(' '), add(){}, hand(){}});
n['3x3'] = 0; for (const c of three.CASES) for (const a of [c.alg, ...c.alts.map(x => x.alg)]){ n['3x3']++;
  // "Usual way" next to an edge control alg is the plain insert: it solves the pair, not the edges
  const goal = c.id.startsWith('AF2L-EC') && a !== c.alg ? 'f2l' : c.goal, u = three.preFor(c.state, a, goal); if (u !== '') bad.push(`${c.id}: ${a} (${u === null ? "doesn't solve it" : u + ' first'})`); }
const two = new Function(split + noMod(['engine', 'data', 'cases'].map(f => src(`2x2/${f}.js`)).join('\n').replace(/^const \$ = .*$/m, '')) + '\nreturn {ALL_CASES2, Cube, uniform, oriented, fitAlg};')();
n['2x2'] = 0; for (const c of two.ALL_CASES2) for (const a of [c.alg, ...c.alts.map(x => x.alg)]){ n['2x2']++; const t = two.Cube.apply(c.state, a);
  if (!(c.set === 'OLL' ? two.oriented(t) : ['', 'U', 'U2', "U'", 'D', 'D2', "D'"].some(p => two.uniform(p ? two.Cube.apply(t, p) : t)))) bad.push(`${c.id}: ${a}`); }
const at = html.indexOf('const MORE_SETS = '), SETS = JSON.parse(html.slice(at + 18, html.indexOf('};\n', at) + 1));
const I = new Function('SETS', cut('moreeng') + '\n' + cut('labcore') + '\nconst C = LabCore(MoreEngine), S = LabSolve(MoreEngine, C, SETS); return LabInfo(MoreEngine, C, S, SETS);')(SETS);
for (const ev in I.PZ){ n[ev] = 0; for (const [set] of I.PZ[ev].sets) SETS[set].forEach((c, i) => { const st = I.start(ev, set, c[2], i); for (const a of c.slice(2)){ n[ev]++; const u = I.solves(ev, set, st, a); if (u !== '') bad.push(`${ev}-${set}-${i + 1}: ${a} (${u})`); } }); }
// a typed alg gets the turn it needs, and one that already works isn't touched
const B = three.BYID, eq = (got, want, what) => { if (got !== want) bad.push(`${what}: ${got}, not ${want}`); };
eq(three.fitAlg(B['PLL-T'], "U R U R' U' R' F R2 U' R' U' R U R' F'"), "R U R' U' R' F R2 U' R' U' R U R' F'", 'a U that shouldn\'t be there');
eq(three.fitAlg(B['PLL-T'], "R U R' U' R' F R2 U' R' U' R U R' F'"), "R U R' U' R' F R2 U' R' U' R U R' F'", 'one that works already');
eq(three.validAlg(B['CMLL-Sune-3'], "x U R' U' L U2 R U2 R'"), true, 'a CMLL that leaves the middle slice turned');
{ const c = two.ALL_CASES2.find(c => c.id === 'ORT-OLL-1'); eq(two.fitAlg(c.state, 'U ' + c.alg, 'OLL'), c.alg, 'an Ortega OLL'); }
{ const st = I.start('333oh', 'ooll', SETS.ooll[0][2], 0); eq(I.fit('333oh', 'ooll', st, SETS.ooll[0][3].replace(/^U /, '')), SETS.ooll[0][3], 'a one-handed OLL'); }
console.log(JSON.stringify({n, bad: bad.slice(0, 20), count: bad.length}));
