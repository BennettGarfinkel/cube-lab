// CFOP auto solver: cross (searched), four F2L pairs (the app's pair algs), OLL and PLL (the person's own algs),
// or one ZBLL instead of OLL + PLL when ZBLL is turned on, the edges happen to be oriented and it's fewer moves.
// cases(): [{g, alg, algs:[...]}]  — every alg the app knows for each F2L, OLL and PLL case, the person's own first.
function makeAutoSolve(Cube, cases){
  const MOVES = []; ['U','R','F','D','L','B'].forEach(f=>[f, f+'2', f+"'"].forEach(m=>MOVES.push(m)));
  const MP = MOVES.map(m=>{ const id = Cube.ST.map((_,i)=>i), a = Cube.apply(id, m); const to = new Array(54); a.forEach((orig, k)=>{ to[orig] = k; }); return to; }); // to[i] = where the sticker at i goes
  // distance from each edge sticker to each of the four bottom-face edge spots
  const HOMES = {F:28, L:30, R:32, B:34}, CENTER = {U:4,R:13,F:22,D:31,L:40,B:49};
  const dist = {}; for (const h of Object.values(HOMES)){ const d = {}; d[h] = 0; let fr = [h], k = 0; while (fr.length){ const nx = []; for (const x of fr) for (const t of MP){ const y = t[x]; if (d[y]===undefined){ d[y] = k+1; nx.push(y); } } fr = nx; k++; } dist[h] = d; }
  const PARTNER = {}; // the other sticker of each edge
  const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
  EF.forEach(([a,b])=>{ PARTNER[a]=b; PARTNER[b]=a; });
  const faceOf = i => Math.floor(i/9);
  const FACEL = 'URFDLB';
  // cross: find the bottom-colored edges and search for the shortest way home
  function crossSearch(s, maxD){
    const D = s[31], es = [];
    for (const [a,b] of EF){ let di = -1; if (s[a]===D) di = a; else if (s[b]===D) di = b; if (di<0) continue; const other = s[PARTNER[di]];
      const side = Object.keys(HOMES).find(f=>s[CENTER[f]]===other); es.push({p:di, h:HOMES[side]}); }
    if (es.length!==4) return null;
    const pos = es.map(e=>e.p), hm = es.map(e=>e.h), sol = [];
    const h = () => { let m = 0; for (let i=0;i<4;i++){ const v = dist[hm[i]][pos[i]]; if (v>m) m = v; } return m; };
    const done = () => pos.every((p,i)=>p===hm[i]);
    function dfs(d, last){ if (d===0) return done(); if (h() > d) return false;
      for (let m=0;m<18;m++){ const f = (m/3)|0; if (f===last || (f%3===last%3 && f<last)) continue;
        const save = pos.slice(); for (let i=0;i<4;i++) pos[i] = MP[m][pos[i]]; sol.push(MOVES[m]);
        if (dfs(d-1, f)) return true; sol.pop(); for (let i=0;i<4;i++) pos[i] = save[i]; }
      return false; }
    for (let d=h(); d<=(maxD||8); d++){ sol.length = 0; if (dfs(d, -1)) return sol.join(' '); }
    return null; }
  // checks, in the current frame (cross on the bottom)
  const crossOK = s => [28,30,32,34].every(i=>s[i]===s[31]) && [[25,22],[43,40],[16,13],[52,49]].every(([a,c])=>s[a]===s[c]);
  const SLOT = { FR:[[29,26,15],[23,12]], FL:[[27,44,24],[21,41]], BL:[[33,53,42],[50,39]], BR:[[35,17,51],[48,14]] };
  const slotOK = (s, k) => { const [c, e] = SLOT[k]; return [...c, ...e].every(i=>s[i]===s[CENTER[FACEL[faceOf(i)]]]); };
  const SLOTS = ['FR','FL','BL','BR'];
  const centers = t => [4,13,22,31,40,49].map(i=>t[i]).join('');
  // turn the whole cube back to the frame it was in (an alg may end with the cube rotated)
  const restore = (t, ref) => { const want = centers(ref); if (centers(t)===want) return {s:t, rot:''}; for (const r of Cube.ROTS){ if (!r) continue; const u = Cube.apply(t, r); if (centers(u)===want) return {s:u, rot:r}; } return null; };
  const YTO = {FR:'', FL:"y'", BL:'y2', BR:'y'}; // which turn brings each slot to the front-right
  const AUF = ['','U','U2',"U'"];
  const NAMES = {U:'yellow', D:'white', F:'green', B:'blue', R:'orange', L:'red'};
  const pairName = s => `${NAMES[s[22]]}-${NAMES[s[13]]}`;
  // last layer the CFOP way: OLL, then PLL (each with the person's own alg)
  const topDone = t => t.slice(0,9).every(x=>x===t[4]);
  function ollPll(s, opts){ const steps = [];
    if (!topDone(s)){ let pk = null;
      for (const c of cases().filter(c=>c.g==='OLL')) for (const a of AUF) for (const alg of c.algs.slice(0,1)){ const t = Cube.apply(s, (a+' '+alg).trim()); const ro = restore(t, s); if (!ro) continue; const u = ro.s;
          if (topDone(u) && SLOTS.every(k=>slotOK(u,k)) && crossOK(u)){ pk = {mv:(a+' '+alg).trim(), name:c.name, t:u, rot:ro.rot}; break; } if (pk) break; }
      if (!pk) { if (opts.debug) console.log("OLL fail"); return null; } steps.push({label:pk.name, moves:pk.mv + (pk.rot ? ' ' + pk.rot : ''), kind:'oll'}); s = pk.t; }
    else steps.push({label:'OLL skip', moves:'', kind:'oll'});
    // PLL
    const solvedUp = t => Cube.isSolved(t);
    let fin = null; for (const a of AUF){ if (solvedUp(a ? Cube.apply(s,a) : s)){ fin = a; break; } }
    if (fin===null){ let pk = null;
      for (const c of cases().filter(c=>c.g==='PLL')){ for (const a of AUF){ const t0 = Cube.apply(s, (a+' '+c.algs[0]).trim()); const ro = restore(t0, s); if (!ro) continue; const t = ro.s;
          for (const b of AUF){ const u = b ? Cube.apply(t,b) : t; if (Cube.isSolved(u)){ pk = {mv:(a+' '+c.algs[0]).trim(), name:c.name+' perm', post:b, rot:ro.rot, t:u}; break; } } if (pk) break; } if (pk) break; }
      if (!pk) { if (opts.debug) console.log("OLL fail"); return null; } steps.push({label:pk.name, moves:pk.mv + (pk.rot ? ' ' + pk.rot : ''), kind:'pll'}); if (pk.post) steps.push({label:'Last U turn', moves:pk.post, kind:'auf'}); s = pk.t; }
    else { steps.push({label:'PLL skip', moves:'', kind:'pll'}); if (fin) steps.push({label:'Last U turn', moves:fin, kind:'auf'}); s = fin ? Cube.apply(s, fin) : s; }
    return {steps, s}; }
  const stepMoves = st => st.reduce((n,x)=>n + (x.moves ? Cube.parse(Cube.simplify(x.moves)).filter(([m])=>!'xyz'.includes(m)).length : 0), 0);
  // ZBLL: one alg for the whole last layer, possible only when all four top edges are oriented after F2L
  function zbll(s){ const Z = cases().filter(c=>c.g==='ZBLL'); if (!Z.length || topDone(s) || ![1,3,5,7].every(i=>s[i]===s[4])) return null;
    let pk = null;
    for (const c of Z) for (const a of AUF){ let mv, t0; try { mv = Cube.simplify((a+' '+c.algs[0]).trim()); } catch(e){ continue; } try { t0 = Cube.apply(s, mv); } catch(e){ continue; }
      const ro = restore(t0, s); if (!ro) continue;
      for (const b of AUF){ const u = b ? Cube.apply(ro.s, b) : ro.s; if (!Cube.isSolved(u)) continue;
        const n = stepMoves([{moves:mv}, {moves:b}]); if (!pk || n < pk.n) pk = {n, mv, name:c.name, post:b, rot:ro.rot, t:u}; break; } }
    if (!pk) return null;
    const steps = [{label:pk.name, moves:pk.mv + (pk.rot ? ' ' + pk.rot : ''), kind:'zbll'}]; if (pk.post) steps.push({label:'Last U turn', moves:pk.post, kind:'auf'});
    return {steps, s:pk.t, n:pk.n}; }
  // with opts.xc (the X-cross finder), it also tries starting with the shortest cross plus one pair, and keeps that when F2L is done in fewer moves
  function solve(start, opts){ opts = opts || {}; const r = solveFrom(start, opts); if (!opts.xc) return r;
    const x = solveFrom(start, {...opts, x:true}), f2l = r => stepMoves(r.steps.filter(s=>['cross','f2l','free'].includes(s.kind))); return x && (!r || f2l(x) < f2l(r)) ? x : r; }
  function solveFrom(start, opts){
    const steps = [];
    // pick the bottom color: the one with the shortest cross (or white unless color neutral)
    const ORIENT = { D:'', U:'x2', F:"x'", B:"x", R:"z", L:"z'" };   // the turn that puts that face on the bottom
    let best = null;
    for (const [f, rot] of Object.entries(ORIENT)){
      const col = start[CENTER[f]]; if (!opts.any && col!=='D') continue;
      const s = rot ? Cube.apply(start, rot) : start.slice(); const q = opts.x ? opts.xc(s) : null, c = opts.x ? q && q.sol : crossSearch(s, 8); if (c===null) continue;
      const n = c ? c.split(' ').length : 0; if (!best || n < best.n) best = {rot, s, c, n, col, pair:q && q.pair}; }
    if (!best) return null;
    let s = best.s;
    if (best.rot) steps.push({label:`Hold ${NAMES[best.col]} on the bottom`, moves:best.rot, kind:'rot'});
    s = best.c ? Cube.apply(s, best.c) : s; steps.push({label:best.pair ? `X-cross (${NAMES[best.col]}, with the ${NAMES[best.pair[0]]}-${NAMES[best.pair[1]]} pair)` : `Cross (${NAMES[best.col]})`, moves:best.c || '', kind:'cross'});
    // F2L, one pair at a time: try every slot, every top turn and every pair alg, take the shortest that keeps everything else
    const F2L = cases().filter(c=>c.g==='F2L');
    let guard = 0, pairN = best.pair ? 1 : 0;
    while (!SLOTS.every(k=>slotOK(s,k)) && guard++ < 12){
      const solvedNow = SLOTS.filter(k=>slotOK(s,k));
      let pick = null;
      // optional first move: lift the pieces out of another slot (R U R' and friends, from that slot)
      const pre = [''];
      for (const j of SLOTS){ if (slotOK(s,j)) continue; const y = YTO[j]; for (const e of ["R U R'","R U' R'","R U2 R'"]) pre.push(y ? `${y} ${e} ${Cube.invert(y)}` : e); }
      for (const p of pre){ const s0 = p ? Cube.apply(s, p) : s; if (p && !crossOK(s0)) continue;
      for (const k of SLOTS){ if (slotOK(s,k)) continue; const y = YTO[k], r = y ? Cube.apply(s0, y) : s0;
        for (const a of AUF){ const ra = a ? Cube.apply(r, a) : r;
          for (const c of F2L) for (const alg of c.algs){ let t; try { t = Cube.apply(ra, alg); } catch(e){ continue; }
            // algs with d turns end with the cube turned; compare in the starting frame
            const ro = restore(t, ra); if (!ro) continue;
            const fin = y ? Cube.apply(ro.s, Cube.invert(y)) : ro.s;
            if (!crossOK(fin) || !slotOK(fin, k) || !solvedNow.every(x=>slotOK(fin,x))) continue;
            const mv = Cube.simplify([p, y, a, alg].filter(Boolean).join(' ')), n = Cube.parse(mv).filter(([m])=>!'xyz'.includes(m)).length;
            if (!pick || n < pick.n) pick = {n, mv, y, k, t, name:c.name, pn:pairName(r)}; } } } }
      if (pick){ pairN++; steps.push({label:`Pair ${pairN}: ${pick.pn} · ${pick.name}`, moves:pick.mv, kind:'f2l'}); s = pick.t; continue; }
      // a piece is stuck in the wrong slot: lift a slot's pieces out, then carry on
      const open = SLOTS.filter(x=>!slotOK(s,x)), k = open[guard % open.length], y = YTO[k], mv = [y, "R U R'"].filter(Boolean).join(' ');
      steps.push({label:'Take a piece out of a slot', moves:mv, kind:'free'}); s = Cube.apply(s, mv);
    }
    if (!SLOTS.every(k=>slotOK(s,k)) || !crossOK(s)) { if (opts.debug) console.log("F2L stuck", steps.map(x=>x.label+": "+x.moves)); return null; }
    // last layer: ZBLL when the top edges are already oriented and it's fewer moves than OLL + PLL (only if ZBLL is turned on)
    const op = ollPll(s, opts), zb = zbll(s);
    const ll = zb && (!op || zb.n <= stepMoves(op.steps)) ? zb : op;
    if (!ll) return null; steps.push(...ll.steps); s = ll.s;
    if (!Cube.isSolved(s)) return null;
    const total = steps.reduce((n,x)=>n + (x.moves ? Cube.parse(x.moves).filter(([m])=>!'xyz'.includes(m)).length : 0), 0);
    return {steps, total};
  }
  return { solve, crossSearch, ollPll, zbll, stepMoves };
}
