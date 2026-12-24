// ZZ auto solve: EOCross (searched), four pairs with the person's ZZ F2L algs (mirrored for the other slots, so the cube never turns),
// then COLL and EPLL, or one ZBLL when ZBLL is on and it's fewer turns.
const makeZZ = (Cube, EO, engine, holds, pairCases, collCases) => {
  const S0 = Cube.solved(), AUF = ['','U','U2',"U'"], NAMES = {U:'yellow', D:'white', F:'green', B:'blue', R:'orange', L:'red'};
  const CF = [[29,26,15],[27,44,24],[33,53,42],[35,17,51]], EF = [[23,12],[21,41],[50,39],[48,14]], WORD = ['front-right','front-left','back-left','back-right'];
  const key3 = (s, l) => l.map(i=>s[i]).sort().join(''), CK = CF.map(f=>key3(S0, f)), EK = EF.map(f=>key3(S0, f));
  const ALLC = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],...CF], ALLE = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],...EF];
  const SW = {lr:{R:'L',L:'R',r:'l',l:'r'}, y2:{R:'L',L:'R',r:'l',l:'r',F:'B',B:'F',f:'b',b:'f'}}, KEEP = {lr:'Mx', y2:'RLUDFBrludfbEy'};
  const turnRound = (alg, how) => alg.split(/\s+/).filter(Boolean).map(t=>{ const c = t[0], k = t.slice(1), flip = KEEP[how].includes(c) ? false : true; return (SW[how][c] || c) + (!flip || k.includes('2') ? k : k==="'" ? '' : "'"); }).join(' ');
  const forSlot = (alg, k) => k===0 ? alg : k===1 ? turnRound(alg, 'lr') : k===2 ? turnRound(alg, 'y2') : turnRound(turnRound(alg, 'lr'), 'y2');
  const count = a => a ? Cube.parse(a).filter(([m])=>!'xyz'.includes(m)).length : 0;
  // where slot k's pair is: its corner, which way white faces, and its edge
  const place = (s, k) => { const c = ALLC.findIndex(f=>key3(s, f)===CK[k]), e = ALLE.findIndex(f=>key3(s, f)===EK[k]); return c*100 + ALLC[c].findIndex(i=>s[i]==='D')*20 + e; };
  const slotOK = (s, k) => [...CF[k], ...EF[k]].every(i=>s[i]===S0[i]), crossOK = s => [28,25,30,43,32,16,34,52].every(i=>s[i]===S0[i]);
  const flat = s => [1,3,5,7].every(i=>s[i]==='U');
  let tab = null, tabKey = '';
  function table(){ const cs = pairCases(), sig = cs.map(c=>c.algs.join()).join('|'); if (tab && sig===tabKey) return tab; tabKey = sig;
    return tab = [0,1,2,3].map(k=>{ const T = new Map(); for (const c of cs) for (const alg of c.algs) for (const a of AUF){ let mv, s; try { mv = Cube.simplify((a+' '+forSlot(alg, k)).trim()); s = Cube.apply(S0, Cube.invert(mv)); } catch(e){ continue; }
        const p = place(s, k); if (!T.has(p)) T.set(p, []); T.get(p).push({mv, n:count(mv), name:c.name}); }
      for (const l of T.values()) l.sort((x,y)=>x.n-y.n); return T; }); }
  // every order of the open slots, taking the shortest alg that keeps what's already solved
  function pairs(s0){ const T = table(); let best = null; const go = (s, open, steps, n) => { if (best && n >= best.n) return; if (!open.length){ if (flat(s)) best = {n, steps, s}; return; }
      for (const k of open){ let hit = null; for (const o of T[k].get(place(s, k)) || []){ const t = Cube.apply(s, o.mv); if (crossOK(t) && slotOK(t, k) && [0,1,2,3].every(j=>open.includes(j) || slotOK(t, j))){ hit = {o, t}; break; } }
        if (hit) go(hit.t, open.filter(j=>j!==k && !slotOK(hit.t, j)), steps.concat({k, mv:hit.o.mv, name:hit.o.name}), n + hit.o.n); } };
    go(s0, [0,1,2,3].filter(k=>!slotOK(s0, k)), [], 0); return best; }
  const topDone = s => s.slice(0,9).every(c=>c==='U'), cornersOK = s => [1,2,4,5].every(f=>s[f*9]===s[f*9+2]) && [[9,18],[18,36],[36,45],[45,9]].every(([a,b])=>s[a]!==s[b]);
  const cpOK = s => topDone(s) && AUF.some(a=>{ const t = a ? Cube.apply(s, a) : s; return [1,2,4,5].every(f=>t[f*9]===S0[f*9] && t[f*9+2]===S0[f*9]); });
  function lastLayer(s){ const f2l = t => crossOK(t) && [0,1,2,3].every(k=>slotOK(t, k)); let two = null;
    if (topDone(s)){ const r = engine.ollPll(s, {}); if (r) two = {steps:[...(cpOK(s) ? [{label:'COLL skip', moves:'', kind:'oll'}] : []), ...r.steps.slice(1)], s:r.s}; }
    else { let b = null; for (const c of collCases()) for (const a of AUF){ let mv, t; try { mv = Cube.simplify((a+' '+c.alg).trim()); t = Cube.apply(s, mv); } catch(e){ continue; }
        const ro = Cube.reorient(t); if (!cpOK(ro.s) || !f2l(ro.s)) continue; const n = count(mv); if (!b || n < b.n) b = {n, mv: ro.rot ? mv+' '+ro.rot : mv, name:c.name, s:ro.s}; }
      if (b){ const r = engine.ollPll(b.s, {}); if (r) two = {steps:[{label:b.name, moves:b.mv, kind:'oll'}, ...r.steps.slice(1)], s:r.s}; } }
    if (two) two.steps = two.steps.map(x=>x.label==='PLL skip' ? {...x, label:'EPLL skip'} : x);
    const one = engine.zbll(s); return one && (!two || one.n <= engine.stepMoves(two.steps)) ? one : two; }
  function solve(start, opts){ const b = EO.best(start, holds(!!(opts && opts.any))); if (!b) return null;
    const steps = []; let raw = start; if (b.rot){ raw = Cube.apply(start, b.rot); steps.push({label:`Hold ${NAMES[raw[31]]} on the bottom, ${NAMES[raw[22]]} in front`, moves:b.rot, kind:'rot'}); }
    const nm = {}; ['U','R','F','D','L','B'].forEach((f,i)=>{ nm[f] = NAMES[raw[i*9+4]]; }); let s = EO.recolor(raw);
    steps.push({label:b.sol ? `EOCross (${nm.D})` : 'EOCross already done', moves:b.sol, kind:'cross'}); if (b.sol) s = Cube.apply(s, b.sol);
    const f = pairs(s); if (!f) return null; f.steps.forEach((x,i)=>steps.push({label:`Pair ${i+1}: ${EK[x.k].split('').sort((p,q)=>'FBRL'.indexOf(p)-'FBRL'.indexOf(q)).map(c=>nm[c]).join('-')} (${WORD[x.k]}) · ${x.name}`, moves:x.mv, kind:'f2l'})); s = f.s;
    const ll = lastLayer(s); if (!ll || !Cube.isSolved(ll.s)) return null; steps.push(...ll.steps);
    return {steps, total: steps.reduce((n,x)=>n + count(x.moves), 0)}; }
  return { solve, pairs };
};
