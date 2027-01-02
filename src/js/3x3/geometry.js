// geometry helpers: which cubie each sticker is on
const CUBIE = Cube.ST.map(s=>s.p.map((v,i)=>(v-s.n[i]*1)/2).map(Math.round).join(','));
const PIECE = Cube.ST.map((_,i)=>Cube.ST.map((_,j)=>j).filter(j=>CUBIE[j]===CUBIE[i]));
const HOME = ['U','R','F','D','L','B'];
const recolor = s => { const map = {}; HOME.forEach((f,i)=>{ map[s[i*9+4]] = f; }); return s.map(c=>map[c]); };
const AUF = ['','U','U2',"U'"];
const f2lSolved = s => { for (let i=27;i<36;i++) if (s[i]!=='D') return false; for (const f of [1,2,4,5]) for (let k=3;k<9;k++) if (s[f*9+k]!==s[f*9+4]) return false; return true; };
const ollDone = s => f2lSolved(s) && s.slice(0,9).every(c=>c==='U');
const eoDone = s => f2lSolved(s) && [1,3,5,7].every(i=>s[i]==='U');
const cornersHome = s => [1,2,4,5].every(f=>s[f*9]===s[f*9+4] && s[f*9+2]===s[f*9+4]);
const cpDone = s => ollDone(s) && AUF.some(a=>cornersHome(Cube.apply(s,a)));
const fullDone = s => AUF.some(a=>Cube.isSolved(Cube.apply(s,a)));
// Roux: the middle slice (M) and the top layer are what's left after the blocks
const XYZ = CUBIE.map(k=>k.split(',').map(Number)), INM = XYZ.map(p=>p[0]===0), INU = XYZ.map(p=>p[1]===1);
const BLOCKS = XYZ.map((_,i)=>i).filter(i=>!INM[i] && !INU[i]), TOPC = XYZ.map((_,i)=>i).filter(i=>INU[i] && !INM[i] && XYZ[i][2]!==0);
const blocksDone = s => BLOCKS.every(i=>s[i]===S0[i]);
const cmllDone = s => blocksDone(s) && AUF.some(a=>{ const t = a ? Cube.apply(s,a) : s; return TOPC.every(i=>t[i]===S0[i]); });
const cmoDone = s => blocksDone(s) && [0,2,6,8].every(i=>s[i]==='U');   // the corners only have to face up
// LSE goals: both blocks untouched and the six edges read as an LSE position
const lseAt = s => blocksDone(s) ? LSEK.read(s) : null;
const lseGoal = g => s => { const x = lseAt(s); return !!x && LSEK.GOALS[g](x); };
// cross plus at least three slots (keyhole: the spare slot stays open)
const SLOT_ST = [[12,15,23,26,29],[21,24,27,41,44],[14,17,35,48,51],[33,39,42,50,53]], CROSS_ST = [16,25,28,30,32,34,43,52,31];
const f2l3Done = s => CROSS_ST.every(i=>s[i]===HOME[Math.floor(i/9)]) && SLOT_ST.filter(l=>l.every(i=>s[i]===HOME[Math.floor(i/9)])).length >= 3;
const wvDone = s => f2lSolved(s) && [0,2,6,8].every(i=>s[i]==='U');   // Winter Variation: pair in, top corners all yellow up
const GOAL = {wv:wvDone, f2l3:f2l3Done, blk:blocksDone, full:fullDone, oll:ollDone, f2l:f2lSolved, eo:eoDone, cp:cpDone, cmll:cmllDone, cmo:cmoDone, leo:lseGoal('eo'), llr:lseGoal('lr'), ldone:lseGoal('done')};
// ZZ: every edge oriented (an F or B quarter turn is the only thing that flips one). Goals: the cross and the front-right slot solved with
// every edge oriented, plus each other slot except the ones the pair started in (their numbers follow zf)
const isUD = c => c==='U' || c==='D', eoAll = s => EF.every(([p, q])=>isUD(s[p]) || ((s[p]==='F' || s[p]==='B') && !isUD(s[q])));
const cornersInOrder = s => { const p = [0,1,2,3].map(i=>[0,1,2,3].find(j=>CF[j].every(k=>CF[i].some(x=>s[x]===S0[k])))); return p.every((v,i)=>v!==undefined && (v-i-p[0]+8)%4===0); };
GOAL.cpls = s => f2lSolved(s) && [1,3,5,7].every(i=>s[i]==='U') && cornersInOrder(s);
GOAL.tsle = s => CROSS_ST.every(i=>s[i]===S0[i]) && [1,2,3].every(k=>[...CF[4+k], ...EF[8+k]].every(i=>s[i]===S0[i])) && s[23]==='F' && s[12]==='R' && [0,1,2,3,5,6,7,8,29].every(i=>isUD(s[i]));
for (const o of ['','1','2','3','12','13','23']) GOAL['zf'+o] = s => CROSS_ST.every(i=>s[i]===S0[i]) && [0,1,2,3].every(k=>o.includes(String(k)) || [...CF[4+k], ...EF[8+k]].every(i=>s[i]===S0[i])) && eoAll(s);
// the top turn (if any) an alg needs first to reach its goal from this state; null if it doesn't
function preFor(state, alg, goal){ try { Cube.parse(alg); } catch(e){ return null; } for (const a of AUF){ const s = Cube.apply(Cube.apply(state,a),alg); if (goal[0]==='l' || goal==='cmll' || goal==='cmo'){ if (GOAL[goal](s)) return a; if (goal[0]==='l') continue; }
  // CMLL first counts as the cube is held: an alg may leave the middle slice, and its centers, turned
  if (GOAL[goal](recolor(Cube.reorient(s).s))) return a; } return null; }
const validAlg = (c, alg) => preFor(c.state, alg, c.goal) !== null;
const fitAlg = (c, alg) => { const p = preFor(c.state, alg, c.goal); return !p ? alg : /[()]/.test(alg) && !/^[\s(]*U/.test(alg) ? p+' '+alg : Cube.simplify(p+' '+alg); };   // keeps the groups you typed
// Advanced F2L is about the trick, so the usual way is there to compare, not to pick, and your own alg has to beat it:
// fewer turns, or as few without turning the cube. (Edge control algs also orient the edges, which the usual way doesn't)
const isAF = c => c.g==='Adv F2L', refsOf = c => isAF(c) ? c.alts.filter(a=>a.src.startsWith('Usual way')) : [];
const trickSays = c => 'The trick ' + c.nick.replace(/^Saves/, 'saves').replace(/^No cube turn$/, 'needs no cube turn').replace(/^No cube turn, /, 'needs no cube turn and ').replace(/^Same turns, /, 'takes the same number of turns and leaves ').replace(/^(\d+ more turns?), /, 'takes $1 and leaves ') + '.';
const beatsUsual = (c, alg) => { const r = refsOf(c)[0]; if (!r) return true; try { const p = a => Cube.parse(a).map(m=>m[0]), n = l => l.filter(m=>!'xyz'.includes(m)).length, turns = l => l.length > n(l), a = p(alg), u = p(r.alg);
  return validAlg(c, alg) && (c.goal==='eo' || n(a) < n(u) || (n(a)===n(u) && turns(u) && !turns(a))); } catch(e){ return false; } };
const rnd = n => Math.floor(Math.random()*n);
const shuffle = a => { for (let i=a.length-1; i>0; i--){ const j=rnd(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const pickOne = a => a[rnd(a.length)];
