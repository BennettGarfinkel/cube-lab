// ---- scrambles: the two-phase solver runs in a worker so the page never freezes ----
const Scr = (() => {
  let w = null, ready = false, failed = false, seq = 0; const pend = {}, waiters = [];
  let local = false;
  function start(){ if (w || local) return;
    try { const src = ENGINE_SRC() + '\n' + SOLVER_SRC() + "\nonmessage=function(e){var m=e.data;try{if(m.t==='init'){Solver.build();postMessage({id:m.id,r:1});}else if(m.t==='rnd'){postMessage({id:m.id,r:Solver.scramble()});}else{var s=Solver.solve(m.s,m.n||22,m.ms||1500)||Solver.solve(m.s,28,4000);postMessage({id:m.id,r:s});}}catch(err){postMessage({id:m.id,err:String(err)});}};";
      w = new Worker(URL.createObjectURL(new Blob([src], {type:'text/javascript'})));
      w.onmessage = e => { const m = e.data, p = pend[m.id]; if (!p) return; delete pend[m.id]; if (m.err) p.rej(m.err); else p.res(m.r); };
      w.onerror = e => { e.preventDefault && e.preventDefault(); goLocal(); };
      call({t:'init'}).then(()=>{ ready = true; waiters.splice(0).forEach(f=>f()); }, goLocal);
    } catch(e){ goLocal(); } }
  // fallback: run on the page itself (slower to start, but works where workers don't)
  function goLocal(){ if (local) return; local = true; try { w && w.terminate(); } catch(e){} w = null;
    for (const [id,p] of Object.entries(pend)){ delete pend[id]; runLocal(p.msg).then(p.res, p.rej); }
    setTimeout(()=>{ try { Solver.build(); ready = true; waiters.splice(0).forEach(f=>f()); } catch(e){ failed = true; } }, 50); }
  function runLocal(m){ return new Promise((res, rej) => setTimeout(()=>{ try { Solver.build(); res(m.t==='rnd' ? Solver.scramble() : m.t==='init' ? 1 : (Solver.solve(m.s, m.n||22, m.ms||1500) || Solver.solve(m.s, 28, 4000))); } catch(e){ rej(e); } }, 0)); }
  function call(msg){ if (local) return runLocal(msg); const id = ++seq; msg.id = id; return new Promise((res, rej) => { pend[id] = {res, rej, msg}; w.postMessage(msg); }); }
  const whenReady = fn => { if (ready) return fn(); waiters.push(fn); start(); };
  // scramble for any position (yellow on top, green in front): the solution, run backwards
  const forState = (s) => new Promise(res => whenReady(() => call({t:'solve', s: s.join('')}).then(sol => res(sol ? Cube.invert(sol) : null), () => res(null))));
  const random = () => new Promise(res => whenReady(() => call({t:'rnd'}).then(res, () => res(null))));
  return { start, forState, random, get ready(){ return ready; } };
})();
// ---- a fresh position of a case: random top turn, and whatever the rest of the last layer is doesn't matter, so randomize it ----
const byGoal = g => ALL_CASES.filter(c=>c.g===g);   // every case, since ZZ and Roux don't show the full PLL and OLL
const PLLS = () => byGoal('PLL'), OLLS = () => byGoal('OLL');
const TWOS = () => ALL_CASES.filter(c=>c.g==='ZBLL' && c.sub===TWO_G[c.set]), TTLLS = () => byGoal('TTLL');
const EPS = () => ALL_CASES.filter(c=>c.set==='Permute edges'), OCLLS = () => ALL_CASES.filter(c=>c.set==='OCLL');
// Roux: a random state of the last six edges. Each M turn is undone after its U turn, so the centers end up where they started.
function lseNoise(){ const out = []; for (let k=0; k<16; k++){ const m = pickOne(['', '', 'M', "M'", 'M2']), u = pickOne(AUF.slice(1)); out.push(m ? m+' '+u+' '+Cube.invert(m) : u); } return out.join(' '); }
// noise: the random last-layer algs the case sits on top of (each one gets undone, deepest first)
const ZF_MIX = {1:["L' U L","L' U' L","L' U2 L U L' U' L","L' U L U' L' U' L"], 2:["L U L'","L U' L'","L U2 L' U' L U L'","L U' L' U L U L'"], 3:["R' U R","R' U' R","R' U2 R U R' U' R","R' U R U' R' U' R"]};
function noiseFor(c){ const al = x => x ? x.alg : '', maybe = (l, p) => Math.random() < p ? pickOne(l) : null;
  if (c.goal==='full') return [pickOne(AUF)];
  if (c.goal==='oll') return [al(maybe(PLLS(), .95)), pickOne(AUF)];
  if (c.goal==='eo') return [al(maybe(PLLS(), .95)), al(maybe(OCLLS(), .9)), pickOne(AUF)];
  if (c.goal==='cmll') return [lseNoise(), pickOne(AUF)];
  if (c.goal==='cmo') return [lseNoise(), pickOne(AUF), al(pickOne([null, ...Array(4).fill(BYID['CMLL-O-1']), BYID['CMLL-O-2']])), pickOne(AUF)];   // turned up, the corners can be in any order
  // ZZ F2L: any last layer with its edges oriented, and any slot the pair is sitting in mixed up too
  if (c.goal.startsWith('zf')) return [al(maybe(PLLS(), .95)), al(maybe(OCLLS(), .95)), pickOne(AUF), ...c.goal.slice(2).split('').filter(Boolean).flatMap(k=>[pickOne(ZF_MIX[k]), pickOne(AUF)])];
  if (c.goal==='cpls') return [al(maybe(TWOS(), .95)), al(maybe(EPS(), .5)), pickOne(AUF)];
  if (c.goal==='tsle') return [al(pickOne(Math.random() < .9 ? TTLLS() : PLLS())), pickOne(AUF)];
  if (c.goal==='cp') return [al(maybe(EPS(), .8)), pickOne(AUF)];
  return [al(maybe(PLLS(), .95)), al(maybe(OLLS(), .95)), pickOne(AUF)]; }
// The position alg a solves into s. Some algs end with the cube tilted (l' U R' D2 R U' R' D2 R2 ends rotated),
// so s has to be turned to match that final hold first, or the last layer lands on the wrong face.
const tiltOf = new Map();   // alg -> the turn that undoes how it leaves the cube tilted ('' for most algs)
function undoOnto(s, a){ if (!tiltOf.has(a)){ const ro = Cube.reorient(Cube.apply(S0, a)).rot; tiltOf.set(a, ro ? Cube.invert(ro) : ''); }
  const r = tiltOf.get(a); return recolor(Cube.apply(r ? Cube.apply(s, r) : s, Cube.invert(a))); }
const undoSteps = (s, algs) => algs.filter(Boolean).reduce(undoOnto, s);
// a fresh LSE position: the alg undone from a random position it ends in (EO: any oriented one; 4b: any with UL and UR solved)
const EO_KEEP = ['U','U2',"U'",'M2',"M U2 M'","M' U2 M"];
const lseVariantSolved = () => { let g = S0; for (let k=0; k<16; k++) g = Cube.apply(g, pickOne(['U','U2',"U'",'M U M\'',"M' U M","M U2 M'"])); return g; };
function lseVariant(c, alg){ const a = alg || fitAlg(c, algOf(c)); if (c.goal==='ldone') return c.state.slice();
  let g = S0; if (c.goal==='leo'){ for (let k=0; k<14; k++) g = Cube.apply(g, pickOne(EO_KEEP)); }
  else { for (let k=0; k<8; k++) g = Cube.apply(g, pickOne(['M2','U2 M2 U2'])); if (g[4]!==Cube.apply(c.state, a)[4]) g = Cube.apply(g, 'M2'); }
  return Cube.apply(Cube.apply(g, Cube.invert(a)), pickOne(AUF)); }
// a position whose centers aren't home (the middle slice turned): scramble it with the centers home, then turn the whole cube
const scrFor = st => { const ro = Cube.reorient(st); return ro.rot ? Scr.forState(ro.s).then(x => x ? x + ' ' + Cube.invert(ro.rot) : x) : Scr.forState(st); };
function variant(c, alg){ if (c.g==='LSE') return lseVariant(c, alg); const a = alg || fitAlg(c, algOf(c));
  return Cube.apply(undoSteps(S0, [...noiseFor(c), a]), pickOne(AUF)); }
