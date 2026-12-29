// ZBLS: 302 different positions, each with the pair where its F2L case has it, and every alg (as written) puts the pair in with every top edge yellow side up.
// The first case of each group is the one the site's own F2L alg solves, and the guide's example does what it says
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), src = f => fs.readFileSync(path.join(R, 'src/js', f), 'utf8'), html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const T = new Function('AlgParts', html.match(/const splitMoves = [^\n]*\n/)[0] + ['engine', 'data', 'sets', 'zbll-data', 'zbls-data', 'extra-data', 'cases', 'lse', 'method-cases', 'geometry'].map(f => src(`3x3/${f}.js`)).join('\n').replace(/if \(typeof module[^\n]*\n/g, '') + '\nreturn {CASES, Cube, BYID, preFor, PIECE, EF, SET_INFO, GSETS, S0, f2lSolved, eoDone};')({toks:a => a.split(' '), add(){}, hand(){}});
const bad = [], seen = new Map(), per = {}, Z = T.CASES.filter(c => c.g === 'ZBLS'), pair = s => s.map((v, i) => ['DFR', 'FR'].includes(T.PIECE[i].map(j => s[j]).sort().join('')) ? v : '.').join('');
let algs = 0; for (const c of Z){ const s = c.state, f = T.BYID['F2L-' + c.sub], fs = Array.isArray(f.state) ? f.state : f.state.split(''); (per[c.sub] = per[c.sub] || []).push(c);
  if (pair(s) !== pair(fs)) bad.push(c.id + ': the pair is not where F2L ' + c.sub + ' has it'); if (c.set !== 'ZBLS ' + f.set) bad.push(c.id + ': wrong set');
  // what the picture shows: the pair, and which edges have yellow where
  const key = c.sub + '|' + T.EF.map(([a, b]) => s[a] === 'U' ? 1 : s[b] === 'U' ? 2 : 0).join(''); if (seen.has(key)) bad.push(`${c.id} looks the same as ${seen.get(key)}`); seen.set(key, c.id);
  for (const a of [c.alg, ...c.alts.map(x => x.alg)]){ algs++; if (T.preFor(s, a, 'eo') !== '') bad.push(`${c.id}: ${a}`); }
  if (c.name.endsWith('-1') !== (T.preFor(s, f.alg, 'eo') !== null)) bad.push(c.id + ': the F2L alg should solve the first case only'); if (c.nick && ![f.alg, ...f.alts.map(x => x.alg)].some(a => T.preFor(s, a, 'eo') !== null)) bad.push(c.id + ': ' + c.nick); const m = /Alg (\d)$/.exec(c.nick); if (m && T.preFor(s, f.alts[m[1] - 2].alg, 'eo') === null) bad.push(c.id + ': ' + c.nick); }
for (let n = 1; n <= 41; n++) if (!per[n] || ![2, 4, 8].includes(per[n].length)) bad.push('group ' + n);
for (const s of T.GSETS.ZBLS) if (!T.SET_INFO[s] || !Z.some(c => c.set === s)) bad.push('set ' + s);
{ const i = html.indexOf('const GUIDE_EX3 = {'), [x] = new Function('return ' + html.slice(i + 18, html.indexOf('};\n', i) + 1))().zbls, up = s => [1, 3, 5, 7].filter(i => s[i] !== 'U').length; let s = T.Cube.apply(T.S0, x.scr); const c = T.BYID['ZBLS-3-2'];
  if (pair(s) !== pair(c.state) || T.preFor(s, c.alg, 'eo') !== '') bad.push('guide: not case 3-2'); if (s[7] === 'U' || s[12] !== 'U' && s[23] !== 'U') bad.push('guide: flipped edges'); const plain = T.Cube.apply(s, "U R U' R'"); if (!T.f2lSolved(plain) || up(plain) !== 2) bad.push('guide: the normal insert leaves ' + up(plain));
  s = T.Cube.apply(s, x.steps[0][1]); if (!T.eoDone(s)) bad.push('guide: step 1'); s = T.Cube.apply(s, x.steps[1][1]); if (s.join('') !== T.S0.join('')) bad.push('guide: step 2');
  const st = n => T.BYID['ZBLS-' + n].state; if (![1, 3, 7].every(i => st('3-1')[i] === 'U') || st('3-2')[7] === 'U' || st('3-3')[3] !== 'U' || st('3-3')[1] === 'U') bad.push('guide: captions ' + ['3-1','3-2','3-3'].map(n => [1,3,5,7].map(i => st(n)[i]).join(''))); }
console.log(JSON.stringify({n: Z.length, algs, groups: Object.keys(per).length, bad: bad.slice(0, 12), count: bad.length}));
