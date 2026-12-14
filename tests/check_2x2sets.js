// TCLL+, TCLL- and LEG-1: every alg solves its position (after a top turn, give or take a last U or D turn), and each set has its 43 cases
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const split = html.match(/const splitMoves = [^\n]*\n/)[0];
const eng = html.slice(html.indexOf('/*<engine2*/'), html.indexOf('/*engine2>*/')).replace(/if \(typeof module[^\n]*\n/, '');
const Cube = new Function(split + eng + '; return Cube;')();
const rows = JSON.parse(html.match(/const X2_DATA = (\[.*?\]);\n/)[1]);
const uniform = s => [0,4,8,12,16,20].every(b => s[b]===s[b+1] && s[b]===s[b+2] && s[b]===s[b+3]);
const ok = (st, alg) => ['', 'U', 'U2', "U'"].some(p => { const t = Cube.apply(st, (p + ' ' + alg).trim()); return ['', 'U', 'U2', "U'", 'D', 'D2', "D'"].some(q => uniform(q ? Cube.apply(t, q) : t)); });
const bad = [], n = {};
for (const [g, set, alg, st, alts] of rows){ n[g] = (n[g]||0) + 1; const s = st.split('');
  if (uniform(s)) bad.push(g + ' solved already');
  for (const a of [alg, ...alts]) if (!ok(s, a)) bad.push(`${g}: ${a}`);
  const dfr = [12, 13, 14, 15];   // the bottom face must be all white except where the group says
  if (g !== 'LEG-1' && dfr.filter(i => s[i] === 'D').length !== 3) bad.push(g + ': bottom should have exactly one corner twisted'); }
console.log(JSON.stringify({n, bad}));
