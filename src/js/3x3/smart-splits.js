// ---- reading a smart cube solve: the turn each step ended on, from the cube after every turn ----
const SM_ROT6 = ['', 'x', 'x2', "x'", 'z', "z'"];
const crossOn = s => [28,30,32,34].every(i=>s[i]==='D') && [[25,22],[16,13],[43,40],[52,49]].every(([i,c])=>s[i]===s[c]);
const NK = i => Cube.ST[i].n.join(','), K_D = Cube.FN.D.join(','), K_F = Cube.FN.F.join(','), K_B = Cube.FN.B.join(','), K_L = Cube.FN.L.join(','), K_R = Cube.FN.R.join(','), K_U = Cube.FN.U.join(',');
// Roux blocks: the left and right 1x2x3 (no top layer, no middle slice), split by the way each sticker faces
const LB_I = BLOCKS.filter(i=>XYZ[i][0]===XYZ[40][0]), RB_I = BLOCKS.filter(i=>XYZ[i][0]===XYZ[13][0]);
const byFace = idx => { const g = {}; for (const i of idx) (g[NK(i)] = g[NK(i)] || []).push(i); return g; };
const LB_G = byFace(LB_I), RB_G = byFace(RB_I), TC_G = byFace(TOPC);
const uni = (s, l) => l.every(i=>s[i]===s[l[0]]);
const fbOn = s => Object.values(LB_G).every(l=>uni(s, l));
const sbOn = s => fbOn(s) && Object.values(RB_G).every(l=>uni(s, l)) && s[LB_G[K_D][0]]===s[RB_G[K_D][0]] && s[LB_G[K_F][0]]===s[RB_G[K_F][0]];
const cmllOn = s => sbOn(s) && AUF.some(a=>{ const t = a ? Cube.apply(s, a) : s;
  return TC_G[K_L].every(i=>t[i]===t[40]) && TC_G[K_R].every(i=>t[i]===t[13]) && TC_G[K_F].every(i=>t[i]===t[LB_G[K_F][0]]) && TC_G[K_B].every(i=>t[i]===t[LB_G[K_B][0]]) && uni(t, TC_G[K_U]); });
// states[k] is the cube after k turns. CFOP: cross, F2L, OLL (on the cross color that finished F2L first); Roux: first block, second block, CMLL
// ZZ: the cross with every edge oriented (front to back either way), F2L, then the top corners
function smSteps(states, m){ const n = states.length - 1;
  if (m==='zz'){ let best = null;
    for (const r of SM_ROT6) for (const y of ['', ' y']){ const w = (r+y).trim(); let c = -1, f = -1, o = -1, so = null;
      for (let k = 0; k <= n; k++){ const s = recolor(w ? Cube.apply(states[k], w) : states[k]);
        if (c < 0 && crossOn(s) && eoAll(s)) c = k; if (c >= 0 && f < 0 && f2lSolved(s)) f = k; if (f >= 0 && cpDone(s)){ o = k; so = s; break; } }
      if (o >= 0 && (!best || f < best.f || (f===best.f && c < best.c))) best = {c, f, o, so}; }
    return best ? {at:[best.c, best.f, best.o], mask: (best.o===best.f ? 4 : 0) | (fullDone(best.so) ? 8 : 0)} : null; }
  if (m!=='roux'){ let best = null;
    for (const r of SM_ROT6){ let c = -1, f = -1, o = -1, so = null;
      for (let k = 0; k <= n; k++){ const s = recolor(r ? Cube.apply(states[k], r) : states[k]);
        if (c < 0 && crossOn(s)) c = k; if (c >= 0 && f < 0 && f2lSolved(s)) f = k; if (f >= 0 && ollDone(s)){ o = k; so = s; break; } }
      if (o >= 0 && (!best || f < best.f || (f===best.f && c < best.c))) best = {c, f, o, so}; }
    if (!best) return null;
    return {at:[best.c, best.f, best.o], mask: (best.o===best.f ? 4 : 0) | (fullDone(best.so) ? 8 : 0)}; }
  let best = null;
  for (const r of Cube.ROTS){ let a = -1, b = -1, c = -1;
    for (let k = 0; k <= n; k++){ const s = r ? Cube.apply(states[k], r) : states[k];
      if (a < 0 && fbOn(s)) a = k; if (a >= 0 && b < 0 && sbOn(s)) b = k; if (b >= 0 && cmllOn(s)){ c = k; break; } }
    if (c >= 0 && (!best || b < best.b || (b===best.b && a < best.a))) best = {a, b, c}; }
  return best ? {at:[best.a, best.b, best.c], mask: best.c===best.b ? 4 : 0} : null; }
// replays: the turns of your last smart cube solves, kept per solve (key: when it was timed and its time)
const RP_MAX = 100;
const rpKey = x => x[2] + '_' + x[0];
function keepReplay(x, r){ if (!D.rp || typeof D.rp!=='object') D.rp = {}; const tm = r.times.map(Math.round);
  D.rp[rpKey(x)] = [r.moves.join(' '), tm.map((t,i)=>i ? t - tm[i-1] : t).join(','), (r.at||[]).join(','), Array.isArray(r.start) && r.start.length===54 ? r.start.join('') : ''].join('|');
  const ks = Object.keys(D.rp); if (ks.length > RP_MAX) ks.sort((a,b)=>+a.split('_')[0] - +b.split('_')[0]).slice(0, ks.length - RP_MAX).forEach(k=>delete D.rp[k]); }
function readReplay(x){ const v = D.rp && D.rp[rpKey(x)]; if (typeof v!=='string') return null; const [m, t, a, st] = v.split('|'); const moves = m ? m.split(' ') : []; let acc = 0;
  const times = (t ? t.split(',') : []).map((d,i)=>(acc = i ? acc + (+d) : +d)), at = a ? a.split(',').map(Number) : null;
  return moves.length && moves.length===times.length ? {moves, times, at: at && at.every(k=>k>=0 && k<=moves.length) ? at : null, start: st && st.length===54 ? st : null} : null; }
function stopTimer(msIn, sm){ if(tState!=='running') return false; cancelAnimationFrame(tRaf); dr = null; const ms = typeof msIn==='number' ? Math.max(10, Math.round(msIn/10)*10) : Math.floor((performance.now()-tStart)/10)*10; $('#tTime').textContent=fmtT(ms); setTState('stopped');
  if(tPrac!=='algs'){ pracStop(ms); return true; }
  if(tKind==='atk'){ atkStop(ms); return true; }
  touchDay();
  const c=tCase, v=+(ms/1000).toFixed(2), k=tKind==='alg'?'a':'', ak=(k && tPair && tPair.ak) || algOf(c); addT(c.id, v, k, ak);
  const cs=D.cstat[c.id]||(D.cstat[c.id]={n:0,d:0}); cs.n++; cs.t=Math.round(Date.now()/1000); pushRes(c.id, 0);
  if(tMode==='daily' && !tFocus){ const d=ensureDaily(); if(d.ids.includes(c.id) && !d.done.includes(c.id)) d.done.push(c.id); setTimeout(tSummary); }
  // smart cube: recognition and execution kept apart (recognition only means something after a real scramble)
  if (sm && !k){ const l = (D.srec = D.srec && typeof D.srec==='object' ? D.srec : {})[c.id] || (D.srec[c.id] = []); l.push([+(sm.r/1000).toFixed(2), +(sm.x/1000).toFixed(2), sm.n]); if (l.length > 30) l.shift(); }
  tSess.unshift({c, base:v, pen:'', cur:v, k, ak, mv: sm ? sm.n : k && tPair ? moveCount(tPair.alg) : 0, sm: sm || null}); keepSess(); save(); renderTRes(); newScramble(); return true; }
