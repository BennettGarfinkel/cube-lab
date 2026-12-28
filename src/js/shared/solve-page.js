// round gridlines for a chart from lo to hi (ms), at most five of them
function gridAt(lo, hi){ const step = [100,200,250,500,1000,2000,5000,10000,20000,30000,60000].find(s=>(hi-lo)/s <= 4) || 120000, out = []; for (let v = Math.ceil(lo/step)*step; v <= hi; v += step) out.push(v); return out; }
function makeSV(X){
  const {document, window, $, D, save, esc, Cube, S0} = X, PZ = X.pz, P2 = PZ==='2', SFX = X.sfx;
  // Methods (3x3 only): each solve keeps the method it was timed with. A Roux solve has 'r' at x[6] and a ZZ one 'z' (with 0s
  // filling x[4] and x[5] when it has no splits or skips); a solve with no label is CFOP. Splits and skips follow the solve's method.
  const MX = X.methods || null;
  const MNAME = {cfop:'CFOP', roux:'Roux', zz:'ZZ'}, MCODE = {roux:'r', zz:'z'};
  const mOf = x => !MX ? '' : x[6]==='r' ? 'roux' : x[6]==='z' ? 'zz' : 'cfop';
  const mLabel = (r, m) => { if (MCODE[m]){ while (r.length < 6) r.push(0); r.push(MCODE[m]); } };
  const mNow = () => MX ? MX.cur() : '';
  const stepSet = m => MX ? MX.steps[m] : {STEPS:X.SPLIT_STEPS, SAY:X.SPLIT_SAY, SKIPS:X.SKIPS, SKIP_HINT:X.SKIP_HINT};
  const HAS_SPLITS = !!(MX || X.SPLIT_STEPS);
  const stepsOf = m => stepSet(m).STEPS, sayOf = m => stepSet(m).SAY;
  // which solves the stats count: All or one method. The filter shows once a second method is in use, and lists only the ones you've used.
  const mList = () => { if (!MX) return []; const on = new Set(['cfop', mNow()]); for (const s of D.sessions||[]) for (const x of s.solves) on.add(mOf(x)); return Object.keys(MNAME).filter(m=>on.has(m)); };
  const mUsed = () => mList().length > 1;
  const mFilt = () => D.prefs.sFilt && D.prefs.sFilt!=='all' && mUsed() && mList().includes(D.prefs.sFilt) ? D.prefs.sFilt : 'all';
  // the filtered lists keep the same array for each session and filter, so the cached best averages still apply
  const fCache = new WeakMap();
  function only(list, m){ if (!MX || m==='all') return list; let e = fCache.get(list); if (!e) fCache.set(list, e = {}); const c = e[m] || (e[m] = []);
    c.length = 0; for (const x of list) if (mOf(x)===m) c.push(x); return c; }
  const shown = () => only(cur().solves, mFilt());
  // the method the split charts describe: the filter's, or the one in use
  const aggM = () => { const f = mFilt(); return f==='all' ? mNow() : f; };
  const box = $('#sBox');
  const WCA = {U:'D',D:'U',R:'L',L:'R',F:'F',B:'B'};   // draw the model in white-top, green-front colors
  // ---- smart cube (3x3 Cube mode): follow the scramble on the cube; the first turn starts the clock and solved stops it ----
  const SM = X.smart || null, cubeOK = () => !!SM && SM.supported();
  let ctk = null, run = null, cubeBefore = null;   // scramble tracker, this solve's turns, the cube just before the first turn
  const qOf = m => m.endsWith('2') ? [[m[0],1],[m[0],1]] : [[m[0], m.endsWith("'") ? -1 : 1]];
  // the scramble as quarter-turn steps (a half turn can go either way), followed for every way of holding the cube at once:
  // white on top and green in front is checked first, and whichever way your turns fit best is the one shown
  const HOLDS = SM ? Cube.ROTS.map(r=>{ const t = r ? Cube.apply(S0, r) : S0, m = {}; 'URFDLB'.split('').forEach((f,i)=>{ m[t[i*9+4]] = f; }); return m; }) : [];   // 3x3 only
  const fresh = () => HOLDS.map(map=>({map, prog:0, half:0, off:[]}));
  function cubeTrack(force){ if (entry!=='cube' || !SM) return; if (!scr){ ctk = null; renderCubeScr(); return; }
    if (force || !ctk || ctk.scr!==scr){ let toks = []; try { toks = Cube.parse(scr).map(([m,k])=>[m, k===2 ? 2 : k===3 ? -1 : 1]); } catch(e){}
      ctk = {scr, toks, trk:fresh(), target:Cube.apply(S0, scr)}; }
    renderCubeScr(); }
  // another way of holding wins only once it's clearly ahead (about three turns), so one wrong turn never looks like progress
  const best = () => ctk.trk.reduce((b, t, i)=>{ const sc = t.prog*4 + (t.half?2:0) - t.off.length*5 + (i ? 0 : 10); return !b || sc > b.sc ? {t, sc} : b; }, null).t;
  function trackQ(cf, q){ if (!ctk) return; for (const T of ctk.trk){ const f = T.map[cf];
    if (T.off.length){ const l = T.off[T.off.length-1]; if (l[0]===f && l[1]===-q) T.off.pop(); else T.off.push([f, q]); continue; }
    const want = ctk.toks[T.prog];
    if (want && want[0]===f){ if (want[1]===2){ if (!T.half) T.half = q; else if (T.half===q){ T.half = 0; T.prog++; } else T.half = 0; continue; }
      if (want[1]===q && !T.half){ T.prog++; continue; } }
    if (T.half){ T.off.push([want[0], T.half]); T.half = 0; } T.off.push([f, q]); } }
  const trackReset = () => { if (ctk) ctk.trk = fresh(); };
  const fixOf = off => { try { return Cube.simplify(off.slice().reverse().map(([f,q])=>f+(q===1?"'":'')).join(' ')); } catch(e){ return ''; } };
  function renderCubeScr(){ if (entry!=='cube' || !scr) return; const T = ctk && best(), el = $('#sScr'), pg = $('#sCubeProg');
    if (!SM.connected){ if (el.querySelector('.cbscr')) el.textContent = scr; }
    else if (T && ctk.toks.length) el.innerHTML = `<span class="cbscr">${ctk.toks.map(([m,k],i)=>`<span class="${i < T.prog ? 'done' : i===T.prog && (T.half || !T.off.length) && state==='idle' ? 'now' : ''}">${m}${k===2?'2':k===-1?"'":''}</span>`).join(' ')}</span>`;
    if (!pg) return; const st = SM.state;
    pg.innerHTML = !SM.connected || state==='running' ? '' : !st ? '' : state==='inspecting' || state==='cubeReady' ? 'Scrambled. Your first turn starts the clock.'
      : T && T.off.length ? `Off the scramble. Undo with <span class="cbfix">${esc(fixOf(T.off))}</span>` : T && !T.prog && !T.half && !SM.solvedAny(st) ? 'Solve the cube first, then do the scramble, white on top and green in front.'
      : 'Do the scramble on your cube. Each turn is checked off as you go.'; }
  function cubeReady(){ cubeBefore = SM.state.slice();
    if (inspOn()){ inInsp = true; call8 = call12 = false; primeAudio(); inspT0 = performance.now(); setS('inspecting'); $('#sLast').hidden = true; cancelAnimationFrame(inspRaf); inspTick(); }
    else setS('cubeReady'); renderCubeScr(); }
  function cubeStart(a){ go(); t0 = a.t; lastTap = a.t; const s1 = SM.state ? SM.state.slice() : null;
    run = {moves:[a.m], t:[a.t], ct:[a.ct], states:[cubeBefore, s1]}; if (s1 && SM.solvedAny(s1)) cubeFinish(); }
  function cubeFinish(){ const r = run; run = null; if (state!=='running' || !r) return; cancelAnimationFrame(raf); $('#sTime').classList.remove('hidet');
    // the cube's own clock when it gave a time for every turn (steadier than Bluetooth), else when each turn arrived here
    const useC = r.ct.every((v,i)=>typeof v==='number' && isFinite(v) && (!i || v >= r.ct[i-1])), T = useC ? r.ct.map(v=>v - r.ct[0]) : r.t.map(v=>v - r.t[0]);
    const ms = Math.max(10, Math.round(T[T.length-1]/10)*10), steps = X.smSteps && r.states.every(Boolean) ? X.smSteps(r.states, mNow()) : null;
    let sp = null, mask = 0;
    if (steps && HAS_SPLITS){ sp = steps.at.map(k=>k ? Math.round(T[k-1]/10)*10 : 0); if (sp.every((v,i)=>v>=0 && v<=ms && (!i || v>=sp[i-1]))) mask = steps.mask; else sp = null; }
    setS('stopped'); add(ms, pen, sp, {mask, moves:r.moves, times:T, at: steps && sp ? steps.at : null, start:r.states[0]}); setS('idle'); }
  function onCube(t, a){
    if (t==='conn'){ renderEntry(); if (!SM.connected && run){ run = null; } if (state==='cubeReady' || state==='idle') setS('idle'); return; }
    if (entry!=='cube' || $('#v-solve').hidden) return;
    const sNow = SM.state;
    if (t==='move'){
      if (state==='running'){ if (!run) return; run.moves.push(a.m); run.t.push(a.t); run.ct.push(a.ct); run.states.push(sNow ? sNow.slice() : null); if (sNow && SM.solvedAny(sNow)) cubeFinish(); return; }
      if (state==='inspecting' || state==='cubeReady'){ if (cubeBefore) cubeStart(a); return; }
      if (state!=='idle' && state!=='stopped') return;
      if (state==='stopped') setS('idle');
      if (ctk) qOf(a.m).forEach(([f,q])=>trackQ(f, q)); }
    if (!ctk || state!=='idle'){ renderCubeScr(); return; }
    if (sNow && SM.solvedAny(sNow)) trackReset();
    const T = best();
    if (sNow && ((T.prog===ctk.toks.length && !T.half && !T.off.length && ctk.toks.length) || SM.sameAnyRot(sNow, ctk.target))) cubeReady();
    renderCubeScr(); }
  if (SM){ SM.on(onCube); SM.host('sCube', ()=>`<div class="cblive"><div class="stage3d"></div></div><p class="stats cbmsg" id="sCubeProg" aria-live="polite"></p>`, ()=>renderCubeScr()); }
  // a smart cube solve, turn by turn, in the 3D viewer: each step with its time and turns per second
  const mergeQ = l => { const o = []; for (const m of l){ const p = o[o.length-1]; if (p && p===m && !m.endsWith('2')) o[o.length-1] = m[0]+'2'; else o.push(m); } return o; };
  function openReplay(i){ const x = cur().solves[i], r = x && X.readReplay && X.readReplay(x); if (!r) return;
    const M = mOf(x), names = stepsOf(M) || ['Solve'], n = r.moves.length, at = r.at && r.at.length===names.length-1 ? r.at : null;
    const ranges = at ? names.map((_,k)=>[k ? at[k-1] : 0, k < at.length ? at[k] : n]) : [[0, n]];
    let tot = 0; const steps = ranges.map(([lo, hi], k)=>{ const mv = mergeQ(r.moves.slice(lo, hi)), dur = Math.max(0, (hi ? r.times[hi-1] : 0) - (lo ? r.times[lo-1] : 0)); tot += mv.length;
      const nm = at ? names[k] : 'Solve'; return {label: !mv.length ? `${nm} · skip` : `${nm} · ${fmt(dur)}${dur > 0 ? ` · ${(mv.length/(dur/1000)).toFixed(1)} TPS` : ''}`, moves: mv.join(' ')}; });
    const sec = r.times[n-1]/1000, start = r.start && r.start.length===54 ? r.start.split('') : Cube.apply(S0, x[3]||'');
    X.Viewer.openSolve('Replay: ' + showSolve(x), `${tot} turns${sec > 0 ? ` · ${(tot/sec).toFixed(1)} TPS` : ''}`, start.map(c=>WCA[c]), steps, 'Your solve, turn by turn, white on top and green in front. Play step plays one step.'); }
  let scr = null, state = 'idle', inInsp = false, t0 = 0, raf = 0, holdT = 0, inspT0 = 0, inspRaf = 0, pbNote = '';
  const fmt = fmtTime;
  // a solve is [ms, penalty (0 ok, 1 +2, 2 DNF), unix seconds]
  const val = x => x[1]===2 ? Infinity : x[0] + (x[1]===1 ? 2000 : 0);
  const showSolve = x => x[1]===2 ? (x[0] > 0 ? `DNF (${fmt(x[0])})` : 'DNF') : fmt(val(x)) + (x[1]===1 ? '+' : '');
  function sessions(){
    if (!Array.isArray(D.sessions) || !D.sessions.length){ D.sessions = [{id:'s'+Date.now(), name:'Session 1', solves:[]}]; D.cur = D.sessions[0].id; }
    if (!D.sessions.some(s=>s.id===D.cur)) D.cur = D.sessions[D.sessions.length-1].id;
    return D.sessions;
  }
  const cur = () => sessions().find(s=>s.id===D.cur);
  const isComp = () => !!cur().comp;
  const inspOn = () => isComp() || !!D.prefs.insp;
  // WCA-style average: drop the best and worst; two or more DNFs make the average a DNF
  // ao50 and ao100 drop the best and worst 5% (3 and 5 solves), like csTimer; DNFs past that make it a DNF
  function avgOf(list){ const t = Math.ceil(list.length*0.05), v = list.map(val).sort((a,b)=>a-b).slice(t, list.length-t); return v.some(x=>!isFinite(x)) ? Infinity : v.reduce((a,b)=>a+b,0)/v.length; }
  function meanOf(list){ const v = list.map(val); return v.some(x=>!isFinite(x)) ? Infinity : v.reduce((a,b)=>a+b,0)/v.length; }
  const need = n => n==='mo3' ? 3 : n;
  // competition: WCA windows of the last n solves (DNFs count as the worst time)
  const aoAtWCA = (so, i, n) => n==='mo3' ? (i+1 < 3 ? null : meanOf(so.slice(i-2, i+1))) : (i+1 < n ? null : avgOf(so.slice(i+1-n, i+1)));
  // practice: the last n solves that weren't DNFs, reaching back past any DNFs
  function aoAtPractice(so, i, n){ const k = need(n), w = []; for (let j=i; j>=0 && w.length<k; j--) if (so[j][1]!==2) w.unshift(so[j]); if (w.length < k) return null; return n==='mo3' ? meanOf(w) : avgOf(w); }
  const aoAt = (so, i, n) => i < 0 ? null : (isComp() ? aoAtWCA : aoAtPractice)(so, i, n);
  // best averages are cached per session and only recomputed when its solves (or penalties) change
  const statMemo = new WeakMap();
  // when solves were only added, the windows already checked still stand, so only the new ones are looked at;
  // a deleted solve or a changed penalty earlier on starts the count over
  function bestAo(so, n){ let mm = statMemo.get(so); if (!mm){ mm = {}; statMemo.set(so, mm); }
    const key = (isComp()?'c':'p') + n, k = need(n), src = isComp() ? so : so.filter(x=>x[1]!==2), L = src.length;
    let e = mm[key], h = 0, hAt = 0;
    for (let i=0; i<L; i++){ if (e && i===e.len) hAt = h; const x = src[i]; h = (h*31 + x[0] + x[1]*7919) % 1000000007; }
    if (e && e.len===L) hAt = h;
    if (!e || e.len > L || hAt!==e.sig) e = {len:0, sig:0, best:null};
    if (e.len===L && mm[key]) return e.best;
    let b = e.best; const from = Math.max(k-1, e.len);
    if (n==='mo3' || L-from < 8){ for (let i=from; i<L; i++){ const a = aoAtWCA(src,i,n); if (a!==null && isFinite(a) && (b===null || a<b)) b = a; } }
    else b = slideBest(src, n, from, b);
    mm[key] = {len:L, sig:h, best:b}; return b; }
  // the same averages as avgOf over each window, but the window is kept sorted and slid one solve at a time
  // instead of re-sorting it for every solve (ao100 over a few thousand solves was the slow part of opening Solve)
  function slideBest(src, n, from, b){ const t = Math.ceil(n*0.05), w = src.slice(from-n+1, from+1).map(val).sort((x,y)=>x-y);
    const at = v => { let lo = 0, hi = w.length; while (lo < hi){ const m = (lo+hi)>>1; if (w[m] < v) lo = m+1; else hi = m; } return lo; };
    for (let i=from; i<src.length; i++){
      if (i > from){ const out = val(src[i-n]), j = at(out); w.splice(j, 1); const v = val(src[i]); w.splice(at(v), 0, v); }
      if (!isFinite(w[n-t-1])) continue; let sum = 0; for (let j=t; j<n-t; j++) sum += w[j]; const a = sum/(n-2*t);
      if (b===null || a<b) b = a; }
    return b; }
  const okCount = so => isComp() ? so.length : so.filter(x=>x[1]!==2).length;
  const STATS = [['s','Single'],['mo3','mo3'],[5,'ao5'],[12,'ao12'],[50,'ao50'],[100,'ao100']];
  function bestSingle(so){ let b = null; for (const x of so){ const v = val(x); if (isFinite(v) && (b===null || v<b)) b = v; } return b; }
  const bestOf = (so, k) => k==='s' ? bestSingle(so) : bestAo(so, k);
  function allBest(m){ const r = {}, f = m || mFilt();
    for (const [k] of STATS) r[k] = null;
    for (const s of sessions()) if (!!s.comp===isComp()) for (const [k] of STATS){ const b = bestOf(only(s.solves, f), k); if (b!==null && (r[k]===null || b<r[k])) r[k] = b; }
    return r; }
  // scramble: a uniformly random position, at least 4 moves from solved, written as the inverse of an optimal solution
  // scramble type: any random state, or only states whose quickest route (per the auto solver) uses CLL, EG-1 or EG-2
  const METHODS = [['any','Any'],['CLL','CLL'],['EG-1','EG-1'],['EG-2','EG-2']];
  const METHOD_ROUTE = {CLL:'a first layer, then CLL', 'EG-1':'a first face, then EG-1', 'EG-2':'a first face, then EG-2'};
  let sMethod = METHODS.some(([v])=>v===D.prefs.sMethod) ? D.prefs.sMethod : 'any', genId = 0;
  function renderMethod(){ $('#sMethod').innerHTML = METHODS.map(([v,l])=>`<button aria-pressed="${sMethod===v}" data-sm="${v}">${l}</button>`).join('');
    $('#sMethodNote').textContent = sMethod==='any' ? 'Fully random, like a competition.' : `Still random, but only positions where the quickest solve is ${METHOD_ROUTE[sMethod]} (any color).`; }
  if (P2) $('#sMethod').addEventListener('click', e=>{ const b = e.target.closest('[data-sm]'); if (!b) return; sMethod = b.dataset.sm; D.prefs.sMethod = sMethod; save(); renderMethod(); renderSessions(); if (state==='idle' || state==='stopped') newScramble(); });
  const randomState = () => { let st;
    do { const cp = [0,1,2,3,4,5,6]; for (let i=6;i>0;i--){ const j=X.rnd(i+1); [cp[i],cp[j]]=[cp[j],cp[i]]; } cp.push(7);
      const co = [0,0,0,0,0,0].map(()=>X.rnd(3)); co.push((3 - co.reduce((a,b)=>a+b,0)%3)%3); co.push(0);
      st = Cube.fromCubies(cp, co);
    } while (Cube.prun[Cube.coordOf(st)] < 4);
    return st; };
  // CLL / EG scrambles: candidates are tested one small step at a time in the background, so the page never freezes,
  // and the next one is usually ready before you finish the current solve
  const ready = {};            // method -> a position already found for it
  let hunting = null, waitGen = 0;
  function hunt(){ const m = sMethod; if (m==='any' || isComp() || ready[m] || hunting===m) return; hunting = m;
    X.AutoSolve.ready(() => { let cand = null, by = null, k = 0, tries = 0;
      const step = () => {
        if (sMethod!==m || isComp()){ hunting = null; return hunt(); }
        if (state==='running' || inInsp || X.tState==='running') return setTimeout(step, 400);          // stay out of the way while timing
        if (!cand){ cand = randomState(); by = {}; k = 0; tries++; }
        const p = X.AutoSolve.plan(cand, k >= 8 ? 12 : 2);   // last 4 passes look deeper to confirm
        for (const [mm,t] of Object.entries(p ? p.by : {})) if (by[mm]===undefined || t < by[mm]) by[mm] = t;
        k++;
        const best = by[m]!==undefined && Object.entries(by).every(([mm,t])=>mm===m || t > by[m]);
        if (!best || (k===1 && p && p.method!==m)){ cand = null; if (tries > 600){ ready[m] = randomState(); return done(); } return setTimeout(step, 0); }  // quick reject
        if (k < 12) return setTimeout(step, 0);                                   // 8 short passes + 4 deep ones
        ready[m] = cand; done(); };
      const done = () => { hunting = null; if (waitGen===genId && sMethod===m){ waitGen = -1; const st = ready[m]; delete ready[m]; showScramble(st, genId); setTimeout(hunt, 30); } };
      step(); }); }
  function showScramble(st, my){ if (my !== genId) return; scr = X.wcaScramble(st); $('#sScr').textContent = scr; renderPrev(true);
    const b = $('#sBuilt'); b.hidden = sMethod==='any' || isComp(); b.textContent = sMethod==='any' || isComp() ? '' : `Built for ${sMethod}: the quickest route is ${METHOD_ROUTE[sMethod]}.`;
    if (state==='idle') setS('idle'); }
  // 3x3: random-state scrambles from the two-phase solver; the next one is fetched while you solve this one
  let next = null, fetching = false;
  function prefetch(){ if (next || fetching) return; fetching = true; X.Scr.random().then(x=>{ fetching = false; next = x; }); }
  function showScramble3(x, my){ if (my !== genId) return; scr = x; $('#sScr').textContent = scr; renderPrev(); if (state==='idle' || state==='cubeReady') setS('idle'); cubeTrack(true); }
  function newScramble(){
    if (!P2){ const my = ++genId; scr = null; $('#sScr').innerHTML = '<span class="loading sk" role="status">'+(X.Scr.ready ? 'Building a scramble…' : 'Preparing scrambles…')+'</span>'; $('#sPrev').innerHTML = ''; $('#sBuilt').hidden = true;
      const use = x => { if (my !== genId) return; if (!x){ $('#sScr').innerHTML = '<span class="loading">Couldn\'t build a scramble. Tap New scramble.</span>'; return; } showScramble3(x, my); prefetch(); };
      if (next){ const x = next; next = null; use(x); } else X.Scr.random().then(use); return; }
    const my = ++genId; scr = null; $('#sScr').innerHTML = '<span class="loading sk" role="status">Preparing scrambles…</span>'; $('#sPrev').innerHTML = ''; $('#sBuilt').hidden = true;
    X.whenReady(() => {
      if (my !== genId) return;
      if (sMethod==='any' || isComp()) return showScramble(randomState(), my);
      if (ready[sMethod]){ const st = ready[sMethod]; delete ready[sMethod]; showScramble(st, my); setTimeout(hunt, 30); return; }
      waitGen = my; hunt();
    });
  }
  $('#sAuto').addEventListener('click', e=>{ if (!scr || (state!=='idle' && state!=='stopped')) return; X.AutoSolve.run(Cube.apply(S0, scr).map(c=>WCA[c]), 'Scramble: ' + scr, e.currentTarget); });
  const pasteSolve = () => { const m = $('#pasteMsg'), v = $('#pasteIn'+SFX).value.trim(); m.textContent = '';
    if (!v){ m.className = 'msg err'; m.textContent = 'Paste a scramble first.'; return; }
    let st; try { st = Cube.apply(S0, v).map(c=>WCA[c]); } catch(e){ m.className = 'msg err'; m.textContent = "Some of those moves aren't valid. Use R U F L D B with ' and 2."; return; }
    X.AutoSolve.run(st, 'Scramble: ' + v, $('#pasteGo')); };
  $('#pasteGo').addEventListener('click', pasteSolve);
  $('#pasteIn'+SFX).addEventListener('keydown', e=>{ if (e.key==='Enter') pasteSolve(); });
  // scrambled-cube preview: flat net or a 3D cube you can drag (white top, green front)
  let prevView = D.prefs.sPrevView==='3d' ? '3d' : 'net';
  function renderPrevSeg(){ prevView = D.prefs.sPrevView==='3d' ? '3d' : 'net'; $('#sPrevView').innerHTML = [['net','Net'],['3d','3D']].map(([v,l])=>`<button aria-pressed="${prevView===v}" data-pv="${v}">${l}</button>`).join(''); }
  function renderPrev(fresh){ const box = $('#sPrev'); renderPrevSeg(); if (!scr){ box.innerHTML = ''; return; }
    const st = Cube.apply(S0, scr);
    if (prevView==='net' || !$('#sPrevWrap').open){ box.innerHTML = prevView==='net' ? X.netSVG(st, WCA) : ''; return; }
    box.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:100%"><div class="stage3d" id="s3d" style="max-width:260px"></div><p class="stats" style="text-align:center">Drag to turn it. White on top, green in front.</p></div>';
    X.OL3D.mount($('#s3d'), st.map(c=>WCA[c]), fresh!==false); }
  $('#sPrevView').addEventListener('click', e=>{ const b = e.target.closest('[data-pv]'); if (!b) return; prevView = b.dataset.pv; D.prefs.sPrevView = prevView; save(); renderPrev(true); });
  $('#sPrevWrap').addEventListener('toggle', ()=>{ if ($('#sPrevWrap').open) renderPrev(true); else if (prevView==='3d') $('#sPrev').innerHTML = ''; });
  renderPrevSeg();
  // timer state machine: idle → (armed → inspecting →) holding → ready → running → stopped → idle
  const HINT = { armed:'Let go to start inspection', inspecting:'Hold until green, then let go', holding:HOLD_SAY, ready:'Let go to start · slide off to cancel', running:STOP_SAY, stopped:'Let go' };
  function setS(s){ state = s; CubeLab.focusMode(s==='running' || (inInsp && ['inspecting','holding','ready'].includes(s)), $('#v-solve .stage .timer'));
    ['holding','ready','running'].forEach(k=>box.classList.toggle(k, s===k || (k==='ready' && s==='cubeReady')));
    box.classList.toggle('insp', inInsp && s!=='running');
    if (s!=='running') $('#sTime').classList.remove('hidet');
    $('#sHint').textContent = s==='idle' ? (!scr ? 'Waiting for a scramble' : inspOn() ? (KEYS() ? 'Tap or press space to start inspection' : 'Tap to start inspection') : 'Hold, then let go to start') : (HINT[s]||'');
    if (s==='running' && entry==='split' && HAS_SPLITS) $('#sHint').textContent = splitHint();
    if (entry==='cube') $('#sHint').textContent = s==='running' ? 'Solving. It stops when the cube is solved (or tap to stop)' : s==='inspecting' || s==='cubeReady' ? 'Your first turn starts the clock' : s==='idle' ? (!SM.connected ? 'Connect your cube above' : !SM.known ? "Tap It's solved once the cube is solved" : 'Do the scramble on your cube') : $('#sHint').textContent;
    $('#sSteps').hidden = !(s==='running' && entry==='split' && HAS_SPLITS);
    $('#sCancelRow').hidden = !(inInsp && s!=='running'); }
  // throw away an inspection without recording anything
  let actx = null, call8 = false, call12 = false; const alertsOn = () => isComp() || (!!D.prefs.insp && D.prefs.alerts!==false);
  function primeAudio(){ if (!alertsOn()) return; try { actx = actx || new (window.AudioContext||window.webkitAudioContext)(); if (actx.state==='suspended') actx.resume(); } catch(e){ actx = null; } }
  function beep(n){ if (!alertsOn()) return;
    try { if (actx){ const t = actx.currentTime; for (let i=0;i<n;i++){ const o = actx.createOscillator(), g = actx.createGain(), at = t + i*.2; o.frequency.value = 880; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.25, at+.01); g.gain.exponentialRampToValueAtTime(.0001, at+.13); o.connect(g); g.connect(actx.destination); o.start(at); o.stop(at+.14); } } } catch(e){}
    try { if (navigator.vibrate) navigator.vibrate(n===1 ? 120 : [100,80,100]); } catch(e){} }
  function cancelInsp(){ if (!inInsp && state!=='armed') return; clearTimeout(holdT); cancelAnimationFrame(inspRaf); inInsp = false; $('#sTime').textContent = '0.00'; setS('idle'); }
  function inspTick(){ if (!inInsp) return; const el = (performance.now()-inspT0)/1000;
    $('#sTime').textContent = el < 15 ? String(Math.ceil(15-el)) : el < 17 ? '+2' : 'DNF';
    if (el >= 8 && !call8){ call8 = true; beep(1); if (state==='inspecting') $('#sHint').textContent = '8 seconds'; }
    if (el >= 12 && !call12){ call12 = true; beep(2); if (state==='inspecting') $('#sHint').textContent = '12 seconds'; }
    if (el >= 17){ inInsp = false; clearTimeout(holdT); add(0, 2); return; }
    inspRaf = requestAnimationFrame(inspTick); }
  function holdBegin(){ setS('holding'); if (!inInsp) $('#sTime').textContent = '0.00'; clearTimeout(holdT); holdT = setTimeout(()=>{ if (state==='holding') setS('ready'); }, 300); }
  function press(){
    if (entry==='type') return;
    if (entry==='cube'){ if (state==='running') tapRun(); return; }
    if (state==='running'){ tapRun(); return; }
    if (state==='idle'){ if (!scr) return; if (inspOn()) setS('armed'); else holdBegin(); return; }
    if (state==='inspecting') holdBegin();
  }
  function release(){
    clearTimeout(holdT);
    if (entry==='cube'){ if (state==='stopped') setS('idle'); return; }
    if (state==='armed'){ inInsp = true; call8 = call12 = false; primeAudio(); inspT0 = performance.now(); setS('inspecting'); $('#sLast').hidden = true; cancelAnimationFrame(inspRaf); inspTick(); }
    else if (state==='holding') setS(inInsp ? 'inspecting' : 'idle');
    else if (state==='ready') go();
    else if (state==='stopped') setS('idle');
  }
  let pen = 0;
  function go(){ const now = performance.now(); pen = 0; splits = [];
    if (inInsp){ const el = now - inspT0; pen = el > 17000 ? 2 : el > 15000 ? 1 : 0; inInsp = false; cancelAnimationFrame(inspRaf); }
    t0 = now; lastTap = now; setS('running'); $('#sLast').hidden = true; if (entry==='split' && HAS_SPLITS) renderSteps();
    // Hide the time while solving: one word instead of the running clock; the time comes back when it stops
    if (D.prefs.hideT){ const t = $('#sTime'); t.classList.add('hidet'); t.textContent = 'Solving'; return; }
    const tick = () => { $('#sTime').textContent = fmt(performance.now()-t0); raf = requestAnimationFrame(tick); }; tick(); }
  function stop(){ cancelAnimationFrame(raf); $('#sTime').classList.remove('hidet'); const ms = Math.floor((performance.now()-t0)/10)*10, sp = entry==='split' && HAS_SPLITS && splits.length===stepsOf(mNow()).length-1 ? splits.slice() : null; setS('stopped'); add(ms, pen, sp); }
  // typed times, csTimer style: digits only (1234 = 12.34, 10523 = 1:05.23), or 12.34 / 1:05.23; + for a +2; DNF
  // how times are recorded is picked in Settings (shared by every puzzle); Solve follows it whenever it isn't mid-solve
  const pickEntry = () => D.prefs.entry==='type' ? 'type' : (D.prefs.entry==='split' && HAS_SPLITS) ? 'split' : (D.prefs.entry==='cube' && cubeOK()) ? 'cube' : 'timer';
  let entry = pickEntry(), splits = [];
  const splitHint = () => `Tap when ${sayOf(mNow())[splits.length]} is done` + (splits.length===stepsOf(mNow()).length-1 ? ' to stop' : '');
  // a tap or key while running: the next split, or the stop
  // taps under 0.15s apart are one tap (both hands, two keys, an accidental double tap), so a slap on the last split can't also stop the timer.
  // A step that can't be skipped (cross, F2L, the Roux blocks, the 2x2 first side) can't take under 0.4s either, so a tap that soon after the
  // last one is ignored too. Steps that can be skipped keep the short gap, so a quick deliberate double tap through a skip counts every tap.
  let lastTap = 0;
  const canSkip = (m, i) => skipsOf(m).some(k=>k.steps.includes(i));
  function renderSteps(){ const st = stepsOf(mNow()), c = splits.concat([]); const el = $('#sSteps'); el.style.gridTemplateColumns = `repeat(${st.length},76px)`;
    el.innerHTML = st.map((n,i)=>`<span class="${i<c.length ? 'done' : i===c.length ? 'now' : ''}">${n}<b>${i<c.length && !D.prefs.hideT ? fmt(c[i]-(i?c[i-1]:0)) : ''}</b></span>`).join(''); }
  function tapFlash(){ const t = $('#sTime'); t.classList.add('tap'); setTimeout(()=>t.classList.remove('tap'), 120); }
  function tapRun(){ if (state!=='running') return; const now = performance.now();
    const split = entry==='split' && HAS_SPLITS, m = mNow(), i = split ? splits.length : -1;
    if (now - lastTap < (split && !canSkip(m, i) ? 400 : 150)) return; lastTap = now;
    if (split && splits.length < stepsOf(m).length-1){ splits.push(Math.floor((now-t0)/10)*10); $('#sHint').textContent = splitHint(); renderSteps(); tapFlash(); return; }
    stop(); }
  function renderEntry(){ const want = pickEntry();
    if (want!==entry && (state==='idle' || state==='stopped' || state==='cubeReady')){ if (state==='cubeReady') setS('idle'); entry = want; if (state==='idle') setTimeout(()=>{ if (state==='idle') setS('idle'); }); setTimeout(renderSplits); }
    if (entry==='cube' && !cubeOK()) entry = 'timer';
    { const c = $('#sEntryChip'), n = {timer:'Timer', split:'Splits', type:'Type', cube:'Smart cube'}[entry]; if (c){ c.textContent = n; c.setAttribute('aria-label', `Recording times with ${n}. Change it in Settings`); c.title = 'How to record times. Tap to change it in Settings.'; } }
    const typing = entry==='type'; $('#sTypeBox').hidden = !typing; box.hidden = typing; if (typing) $('#sCancelRow').hidden = true;
    const cb = $('#sCube'); if (cb){ cb.hidden = entry!=='cube'; if (entry==='cube'){ SM.render(); cubeTrack(); } else if (scr && $('#sScr .cbscr')) $('#sScr').textContent = scr; } }
  $('#sEntryChip').addEventListener('click', ()=>{ location.hash = '#prefs'; setTimeout(()=>{ const g = $('#gEntry'); if (g){ g.scrollIntoView({block:'center', behavior:'smooth'}); (g.querySelector('[aria-pressed="true"]') || g).focus({preventScroll:true}); } }, 150); });
  const addTyped = () => { const m = $('#sTypeMsg'), v = parseTyped($('#sTypeIn'+SFX).value);
    if (!scr){ m.textContent = 'Wait for the scramble, then add your time.'; return; }
    if (!v){ m.textContent = "That isn't a time. Try 1234 for 12.34, 10523 for 1:05.23, 12.34+ for a +2, or DNF."; return; }
    $('#sTypeIn'+SFX).value = ''; m.textContent = 'Added. Digits only: 1234 is 12.34, 10523 is 1:05.23. Add + for a +2, or type DNF.'; add(v.ms, v.pen); $('#sLast').hidden = false; render(true); $('#sTypeIn'+SFX).focus(); };
  $('#sTypeGo').addEventListener('click', addTyped);
  $('#sTypeIn'+SFX).addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); addTyped(); } });
  // a session holds up to SESS_CAP solves; a full one carries on in a new session of the same type and target, so no solve is thrown away
  function rollOver(s){ const ss = sessions(), base = s.name.replace(/ \(\d+\)$/, '').slice(0, 34); let k = 2; while (ss.some(z=>z.name===`${base} (${k})`)) k++;
    const n = {id:'s'+Date.now(), name:`${base} (${k})`, solves:[]}; if (s.comp) n.comp = true;
    const g = (D.prefs.goals||{})[s.id]; if (g) D.prefs.goals[n.id] = g;
    ss.push(n); D.cur = n.id; sOpen = null; sAll = false;
    X.Toast.show(`${s.name} is full (${SESS_CAP.toLocaleString()} solves), so this one started ${n.name}. Nothing was deleted.`); return n; }
  function add(ms, p, sp, cube){
    const m = mNow(); cancelAnimationFrame(inspRaf); const before = allBest(m), s0 = cur(), s = s0.solves.length >= SESS_CAP ? rollOver(s0) : s0, rec = [ms, p, Math.round(Date.now()/1000), scr||'']; if (sp) rec.push(sp);
    mLabel(rec, m); X.touchDay();
    s.solves.push(rec);
    if (cube){ if (cube.mask && rec.length >= 5 && Array.isArray(rec[4])) rec[5] = cube.mask; if (X.keepReplay) X.keepReplay(rec, cube); }
    const after = allBest(m); const msgs = [];
    for (const [k,l] of STATS) if (before[k]!==null && after[k]!==null && after[k] < before[k]) msgs.push(l==='Single'?'single':l);
    pbNote = msgs.length ? 'New best ' + msgs.join(', ') + '!' : '';
    $('#sTime').textContent = p===2 ? 'DNF' : fmt(ms + (p===1?2000:0));
    if (state!=='stopped') setS('idle');
    save(); render(true); newScramble();
    $('#sLast').dataset.pbn = msgs.length;
    if (msgs.length && !document.body.classList.contains('noanim')){ const t = $('#sTime'); t.classList.remove('pb'); void t.offsetWidth; t.classList.add('pb'); setTimeout(()=>t.classList.remove('pb'), 1700); }
  }
  function setPen(p){ setPenAt(cur().solves.length-1, p); }
  function setPenAt(i, p){ const so = cur().solves, x = so[i]; if (!x) return; if (p!==2 && !(x[0] > 0)){ X.Toast.show("This DNF was saved without a time, so it can't count. Delete it and add the time instead."); return; }
    x[1] = p; pbNote = ''; save(); render(i===so.length-1 && !$('#sLast').hidden); }
  function del(i){ const s = cur(), x = s.solves[i]; if (!x) return; s.solves.splice(i,1); pbNote = ''; if (sOpen!==null) sOpen = null; save(); render(i===s.solves.length);
    X.Toast.show(`Deleted solve ${i+1} · ${showSolve(x)}`, ()=>{ const s2 = sessions().find(z=>z.id===s.id); if (!s2) return; s2.solves.splice(Math.min(i, s2.solves.length), 0, x); save(); render(i===s2.solves.length-1); }); }
  let sOpen = null;   // which solve in the list is expanded
  let sAll = false;   // the list shows the latest 12 until you ask for more
  const scrBtns = i => `<span class="row" style="gap:6px">${X.readReplay && cur().solves[i] && X.readReplay(cur().solves[i]) ? `<button class="linkbtn" data-sreplay="${i}">Replay</button>` : ''}<button class="linkbtn" data-sredo="${i}">Do it again</button><button class="linkbtn" data-scopy="${i}">Copy</button><button class="linkbtn" data-sauto="${i}">Auto solve</button><span class="msg smsg" aria-live="polite"></span></span>`;
  // a solve's scramble: put it back up to redo it, copy it, or auto solve it
  function scrAction(e){ { const r = e.target.closest('[data-sreplay]'); if (r){ if (state==='idle' || state==='stopped') openReplay(+r.dataset.sreplay); return true; } }
    const b = e.target.closest('[data-sredo],[data-scopy],[data-sauto]'); if (!b) return false;
    const i = +(b.dataset.sredo ?? b.dataset.scopy ?? b.dataset.sauto), so = cur().solves, x = so[i]; if (!x || !x[3]) return true; const m = b.parentNode.querySelector('.smsg');
    if (b.hasAttribute('data-sredo')){ if (state!=='idle' && state!=='stopped') return true; genId++; scr = x[3]; $('#sScr').textContent = scr; renderPrev(true); cubeTrack(true);
      const n = $('#sBuilt'); n.hidden = false; n.textContent = (i===so.length-1 ? 'Repeating your last scramble.' : `Repeating the scramble from solve ${i+1}.`) + ' Tap New scramble for a fresh one.'; if (state==='idle') setS('idle');
      $('#sScr').scrollIntoView({behavior:'smooth', block:'center'}); }
    else if (b.hasAttribute('data-scopy')){ const ok = () => { if (m){ m.className='msg smsg ok'; m.textContent='Copied.'; } }, no = () => { if (m){ m.className='msg smsg'; m.textContent='Select the scramble to copy it.'; } };
      try { navigator.clipboard.writeText(x[3]).then(ok, no); } catch(_){ no(); } }
    else if (b.hasAttribute('data-sauto')){ if (state!=='idle' && state!=='stopped') return true; X.AutoSolve.run(Cube.apply(S0, x[3]).map(c=>WCA[c]), `Solve ${i+1}: ${x[3]}`, b); }
    return true; }
  // rendering
  let delArm = null;
  function renderSessions(){ const ss = sessions(), c = isComp();
    const nn = cur().solves.length; $('#sSummary').textContent = `${c ? 'Competition' : 'Practice'} · ${nn} solve${nn===1?'':'s'}${c && nn ? ' · ' + Math.floor(nn/5) + ' round' + (Math.floor(nn/5)===1?'':'s') : ''}`;
    $('#sNameNow').textContent = cur().name;
    const del = $('#sDelSess'), only = ss.length < 2; del.disabled = only; if (delArm!==D.cur){ delArm = null; del.textContent = 'Delete this session'; }
    $('#sDelNote').textContent = only ? "You need at least one session, so the only one can't be deleted." : nn ? `Its ${nn} solve${nn===1?'':'s'} go${nn===1?'es':''} with it. You can undo right after.` : '';
    $('#sSess').innerHTML = ss.map(s=>`<option value="${s.id}">${esc(s.name)} (${s.comp?'Comp, ':''}${s.solves.length})</option>`).join(''); $('#sSess').value = D.cur;
    const n = cur().solves.length, r = $('#sRound'); r.hidden = !c; if (c) r.textContent = `Round ${Math.floor(n/5)+1} · solve ${n%5+1} of 5`; }
  function renderType(){ const c = isComp(); $('#sType').innerHTML = [['p','Practice'],['c','Competition']].map(([v,l])=>`<button aria-pressed="${(v==='c')===c}" data-stype="${v}">${l}</button>`).join('');
    $('#sTypeNote').textContent = c ? 'WCA rules: DNFs count, inspection on, rounds of 5.' : 'DNFs are left out of averages.'; }
  // competition rounds: every 5 solves is a round with a WCA average
  const roundsOf = so => { const r = []; for (let i=0; i+5<=so.length; i+=5){ const five = so.slice(i, i+5); r.push({n:i/5+1, five, avg:avgOf(five), best:bestSingle(five)}); } return r; };
  function roundTimes(five){ const v = five.map(val); let lo = 0, hi = 0; v.forEach((x,i)=>{ if (x < v[lo]) lo = i; if (x > v[hi]) hi = i; }); if (hi===lo) hi = (lo+1)%5;
    const sh = x => x[1]===2 ? 'DNF' : showSolve(x);
    return five.map((x,i)=> (i===lo||i===hi) ? `<i>(${esc(sh(x))})</i>` : esc(sh(x))).join(' '); }
  function renderRounds(){ const box = $('#sRounds'); if (!isComp()){ box.hidden = true; return; } const rs = roundsOf(cur().solves); box.hidden = false;
    const fin = rs.filter(r=>isFinite(r.avg)), best = fin.length ? Math.min(...fin.map(r=>r.avg)) : null;
    $('#sRoundsNote').textContent = rs.length ? `${rs.length} round${rs.length>1?'s':''}${best!==null?' · best '+fmt(best):''}` : '';
    $('#sRoundList').innerHTML = rs.length ? rs.slice().reverse().map(r=>`<div><span class="row" style="justify-content:space-between"><b>Round ${r.n}</b><span class="row" style="gap:6px">${best!==null && r.avg===best ? '<span class="tag pb">Best</span>' : ''}<span class="mono">ao5 ${fmt(r.avg)}</span></span></span><span class="round"><span class="rt">${roundTimes(r.five)}</span><span class="stats">Best single ${fmt(r.best)}</span></span></div>`).join('') : '<p class="rec">Finish 5 solves to complete your first round.</p>'; }
  $('#sType').addEventListener('click', e=>{ const b = e.target.closest('[data-stype]'); if (!b || (state!=='idle' && state!=='stopped')) return; const s = cur(), want = b.dataset.stype==='c'; if (!!s.comp===want) return;
    if (want) s.comp = true; else delete s.comp; pbNote = ''; save(); render(false); newScramble(); });
  function renderLast(show){
    const so = cur().solves, x = so[so.length-1];
    if (!show || !x){ $('#sLast').hidden = true; return; }
    $('#sLast').hidden = false;
    const rs = isComp() && so.length%5===0 ? roundsOf(so) : [], rd = rs[rs.length-1];
    $('#sLast').innerHTML = `<div class="row" style="justify-content:space-between"><span class="big">${showSolve(x)}</span>${pbNote?`<span class="pbmsg">${pbNote}</span>`:''}</div>
      ${splitHTML(x)}
      ${rd ? `<div class="round" style="border-top:1px solid var(--line);padding-top:10px"><span class="label">Round ${rd.n} result</span><span class="rbig">ao5 ${fmt(rd.avg)}</span><span class="rt">${roundTimes(rd.five)}</span><span class="stats">Best single ${fmt(rd.best)}</span></div>` : ''}
      ${x[3] ? `<div class="lastscr"><span class="label">Scramble</span><code>${esc(x[3])}</code>${scrBtns(so.length-1)}</div>` : ''}
      <div class="ractions"><div class="rgroup"><div class="seg sm" role="group" aria-label="Penalty">${[0,1,2].map(p=>`<button aria-pressed="${x[1]===p}" data-spen="${p}">${['OK','+2','DNF'][p]}</button>`).join('')}</div>${skipSeg(x, so.length-1, 'data-sski')}</div>
      <button class="linkbtn ghost" data-sdel="${so.length-1}">Delete</button></div>`;
  }
  // All / CFOP / Roux / ZZ above the stats
  const MFILTS = ['#sMFilt', '#stFilt'].map(q=>$(q)).filter(Boolean);   // on Solve and on Stats
  function renderMFilt(){ const on = mUsed(), f = mFilt(); for (const el of MFILTS){ el.hidden = !on; if (on) el.innerHTML = [['all','All'], ...mList().map(m=>[m, MNAME[m]])].map(([v,l])=>`<button aria-pressed="${f===v}" data-smf="${v}">${l}</button>`).join(''); } }
  for (const el of MFILTS) el.addEventListener('click', e=>{ const b = e.target.closest('[data-smf]'); if (!b) return; D.prefs.sFilt = b.dataset.smf; save(); sOpen = null; render(false); });
  function renderStats(){
    const so = shown(), n = so.length, ab = allBest();
    const cell = (v, mut) => `<span class="v${mut?' mut':''}">${fmt(v)}</span>`;
    const ok = so.filter(x=>x[1]!==2).map(val), mean = ok.length ? ok.reduce((a,b)=>a+b,0)/ok.length : null;
    $('#sStats').innerHTML = `<span></span><span class="h">Current</span><span class="h">Session best</span><span class="h">All-time ${isComp()?'comp':'practice'}</span>` + STATS.map(([k,l])=>{
      const curV = k==='s' ? null : aoAt(so,n-1,k), sb = bestOf(so,k), short = k==='s' ? !n : okCount(so)<need(k);
      return `<span class="h">${l}</span>${k==='s' ? (n?`<span class="v">${showSolve(so[n-1])}</span>`:cell(null,1)) : cell(curV,short)}${cell(sb,sb===null)}${cell(ab[k],ab[k]===null)}`; }).join('');
    $('#sCount').textContent = n ? `${n} solve${n>1?'s':''} · mean ${fmt(mean)}${so.length-ok.length?` · ${so.length-ok.length} DNF`:''}` : '';
  }
  $('#sList').addEventListener('click', e=>{ const b = e.target.closest('[data-sall]'); if (!b) return; e.stopPropagation(); sAll = b.dataset.sall==='1'; renderList(); });
  function renderList(){
    const all = cur().solves, so = shown();
    if (!so.length){ $('#sList').innerHTML = all.length ? `<p class="rec">No ${MNAME[mFilt()]} solves in this session yet.</p>` : '<p class="rec">No solves in this session yet.</p>'; return; }
    const lim = sAll ? 100 : 12;
    // a session with both methods tags each solve with its method (when the stats show all of them)
    const tagM = MX && so===all && new Set(all.map(mOf)).size > 1;
    // j counts within the solves shown; i is the solve's place in the session, which the buttons act on
    const rows = []; for (let j=so.length-1; j>=Math.max(0, so.length-lim); j--){ const a5 = aoAt(so,j,5);
      const x = so[j], i = so===all ? j : all.indexOf(x), open = sOpen===i;
      rows.push(`<div data-sopen="${i}" role="button" tabindex="0" aria-expanded="${open}" aria-label="Solve ${j+1}: show its scramble" title="Show this solve's scramble"><span><span class="num">${j+1}.</span><span class="mono">${showSolve(x)}</span>${tagM?`<span class="mtag">${MNAME[mOf(x)]}</span>`:''}${skipName(x)?`<span class="sktag">${skipName(x)}</span>`:''}</span><span class="row" style="gap:10px"><span class="stats">${a5===null?'':'ao5 '+fmt(a5)}</span><button class="x sm" data-sdel="${i}" aria-label="Delete solve ${j+1}">×</button></span></div>`);
      if (open) rows.push(`<section class="sdet"><div class="rgroup"><span class="seg sm" role="group" aria-label="Penalty for solve ${j+1}" style="align-self:flex-start">${[0,1,2].map(p=>`<button aria-pressed="${x[1]===p}" data-spi="${i}" data-p="${p}">${['OK','+2','DNF'][p]}</button>`).join('')}</span>${skipSeg(x, i, 'data-ski')}</div><span class="stats">${x[2] ? new Date(x[2]*1000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}) : ''}</span>${splitHTML(x)}${x[3] ? `<code>${esc(x[3])}</code>${scrBtns(i)}` : '<span class="stats">No scramble saved for this solve (it was timed before scrambles were saved).</span>'}</section>`); }
    const more = so.length > 12 ? (sAll ? `<button class="linkbtn sall" data-sall="0">Show fewer</button>${so.length>100?'<p class="rec" style="padding-top:6px">Showing your latest 100 solves.</p>':''}` : `<button class="linkbtn sall" data-sall="1">Show all ${Math.min(so.length,100)}${so.length>100?' latest':''}</button>`) : '';
    $('#sList').innerHTML = rows.join('') + more;
  }
  let chartPts = [];
  function renderChart(){
    const so = shown(), start = Math.max(0, so.length-100), W = Math.max(280, Math.round($('#sChart').clientWidth || 600)), H = 200, R = 12, T = 12, B = 26; let L = 52;
    const pts = []; for (let i=start;i<so.length;i++) pts.push({i, v:val(so[i]), a:aoAt(so,i,5)});
    const fin = pts.filter(p=>isFinite(p.v)).map(p=>p.v).concat(pts.filter(p=>p.a!==null&&isFinite(p.a)).map(p=>p.a));
    if (pts.length < 2 || !fin.length){ $('#sDnfKey').hidden = true; $('#sChart').innerHTML = '<p class="rec">Your times will show here after a couple of solves.</p>'; chartPts=[]; return; }
    const goal = goalOf(); if (goal!==null) fin.push(goal);
    let lo = Math.min(...fin), hi = Math.max(...fin); if (hi-lo < 500){ lo -= 250; hi += 250; } const pad = (hi-lo)*0.08; lo = Math.max(0, lo-pad); hi += pad; L = labRoom(gridAt(lo, hi).map(fmt));
    const x = k => L + (pts.length===1 ? (W-L-R)/2 : k*(W-L-R)/(pts.length-1)), y = v => T + (1-(v-lo)/(hi-lo))*(H-T-B);
    let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Solve times for this session, with ao5">`;
    for (const v of gridAt(lo, hi)) g += `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--muted)" font-family="var(--f-mono)">${fmt(v)}</text>`;
    g += `<text x="${L}" y="${H-6}" font-size="11" fill="var(--muted)">#${pts[0].i+1}</text><text x="${W-R}" y="${H-6}" text-anchor="end" font-size="11" fill="var(--muted)">#${pts[pts.length-1].i+1}</text>`;
    // ao5 line, broken wherever the ao5 is a DNF
    let d = '', pen = false; pts.forEach((p,k)=>{ if (p.a!==null && isFinite(p.a)){ d += (pen?'L':'M') + x(k).toFixed(1) + ' ' + y(p.a).toFixed(1); pen = true; } else pen = false; });
    let dn = '', anySkip = false; pts.forEach((p,k)=>{ const sk = skipOf(so[p.i]); if (sk && isFinite(p.v)){ anySkip = true; g += `<circle cx="${x(k).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4.5" fill="var(--surface)" stroke="var(--mast)" stroke-width="2.2"/>`; } else if (isFinite(p.v)) g += `<circle cx="${x(k).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4" fill="var(--muted)" stroke="var(--surface)" stroke-width="2"/>`;
      else dn += `<circle cx="${x(k).toFixed(1)}" cy="${T+4}" r="4" fill="var(--bad)" stroke="var(--surface)" stroke-width="2"/>`; });
    g += dn; $('#sDnfKey').hidden = !dn;   // DNFs: red dots along the top edge
    { const sk = $('#sSkipKey'); if (sk) sk.hidden = !anySkip; }   // skips: hollow purple rings
    if (goal!==null) g += `<line x1="${L}" x2="${W-R}" y1="${y(goal).toFixed(1)}" y2="${y(goal).toFixed(1)}" stroke="var(--good)" stroke-width="1.5" stroke-dasharray="6 5"/><text x="${W-R}" y="${(y(goal)-5).toFixed(1)}" text-anchor="end" font-size="11" fill="var(--good)" font-family="var(--f-mono)">target ${fmt(goal)}</text>`;
    if (d) g += `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    g += `<line id="sCross" x1="0" x2="0" y1="${T}" y2="${H-B}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>`;
    g += `<rect x="${L}" y="0" width="${W-L-R}" height="${H}" fill="transparent" id="sHit"/></svg><div class="tip" id="sTip" hidden></div>`;
    $('#sChart').innerHTML = g; chartPts = pts.map((p,k)=>({...p, x:x(k)}));
    const svg = $('#sChart svg');
    const hover = e => { const r = svg.getBoundingClientRect(), sx = (e.clientX-r.left)*W/r.width; let best = chartPts[0]; for (const p of chartPts) if (Math.abs(p.x-sx) < Math.abs(best.x-sx)) best = p;
      const cr = $('#sCross'); cr.setAttribute('x1',best.x); cr.setAttribute('x2',best.x); cr.setAttribute('visibility','visible');
      const tip = $('#sTip'); tip.hidden = false; tip.textContent = `#${best.i+1} · ${showSolve(so[best.i])}${skipName(so[best.i])?' · '+skipName(so[best.i]):''}${best.a!==null?' · ao5 '+fmt(best.a):''}`;
      const px = best.x*r.width/W; tip.style.left = Math.min(Math.max(px, 70), r.width-70) + 'px'; tip.style.top = '28px'; };
    const leave = () => { $('#sTip').hidden = true; $('#sCross').setAttribute('visibility','hidden'); };
    svg.addEventListener('pointermove', hover); svg.addEventListener('pointerdown', hover); svg.addEventListener('pointerleave', leave);
  }
  // ---- target time for this session ----
  const goalOf = () => { const g = (D.prefs.goals||{})[D.cur]; return typeof g==='number' && g > 0 ? g : null; };
  function renderGoal(){ const g = goalOf(), inp = $('.sgoal'); if (document.activeElement!==inp) inp.value = g ? fmt(g) : ''; $('#sGoalClear').hidden = !g;
    const last = shown().filter(x=>x[1]!==2).slice(-12), hit = g ? last.filter(x=>val(x) < g).length : 0;
    $('#sGoalNote').textContent = !g ? 'Set a time to aim for. It shows as a dashed line on the chart.' : last.length ? `${hit} of your last ${last.length} solves beat ${fmt(g)}.` : `Aiming for under ${fmt(g)}.`; }
  const setGoal = () => { const v = parseTyped($('.sgoal').value); if (!v || v.pen){ $('#sGoalNote').textContent = "That isn't a time. Try 15.00, or 1500."; return; }
    (D.prefs.goals = D.prefs.goals || {})[D.cur] = v.ms; save(); $('.sgoal').blur(); $('.sgoal').value = fmt(v.ms); renderGoal(); renderChart(); };
  $('#sGoalSave').addEventListener('click', setGoal);
  $('.sgoal').addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); setGoal(); } });
  $('#sGoalClear').addEventListener('click', ()=>{ if (D.prefs.goals) delete D.prefs.goals[D.cur]; save(); $('.sgoal').value = ''; renderGoal(); renderChart(); });
  // ---- splits: where the time goes ----
  const hasSplits = x => HAS_SPLITS && Array.isArray(x[4]) && x[4].length===stepsOf(mOf(x)).length-1;
  const splitParts = x => { const c = x[4].concat([x[0]]); return c.map((v,i)=>Math.max(0, v-(i?c[i-1]:0))); };
  // ---- skips: x[5] is a bitmask of skipped steps (bit i = SPLIT_STEPS[i]); only on solves with splits. Older solves have no x[5].
  // A skipped step is left out of split averages, best splits and the steps chart; the solve time still counts everywhere else.
  const SKM = {}, skipsOf = m => SKM[m] || (SKM[m] = (stepSet(m).SKIPS || []).map(k=>({...k, mask:k.steps.reduce((a,i)=>a|(1<<i),0)})));
  const skipOf = x => hasSplits(x) && typeof x[5]==='number' ? x[5] : 0;
  const skipped = (x, i) => !!((skipOf(x) >> i) & 1);
  // what each step really took: a skipped step's time moves to the next step that wasn't skipped (or back to the last one, for a skip at the end).
  // Double-tapping through an OLL skip puts PLL's time in the OLL split; marking the skip hands it to PLL. The saved taps never change, so unmarking restores them.
  const stepParts = x => { const p = splitParts(x); if (!skipOf(x)) return p;
    for (let i = 0; i < p.length; i++){ if (!skipped(x,i) || !p[i]) continue; let j = i + 1; while (j < p.length && skipped(x,j)) j++;
      if (j >= p.length){ j = i - 1; while (j >= 0 && skipped(x,j)) j--; } if (j >= 0){ p[j] += p[i]; p[i] = 0; } }
    return p; };
  const skipName = x => { const m = skipOf(x); const k = m && skipsOf(mOf(x)).find(k=>k.mask===m); return k ? k.name : ''; };
  // a step quicker than its threshold looks like a skip: highlight the matching chip (never marked automatically)
  const skipHint = x => { const SK = skipsOf(mOf(x)); if (!SK.length || !hasSplits(x) || skipOf(x) || x[1]===2) return 0; const parts = splitParts(x), th = stepSet(mOf(x)).SKIP_HINT || {};
    let m = 0; for (const i of Object.keys(th)) if (parts[+i] < th[i]) m |= 1 << +i; const k = SK.find(k=>k.mask===m); return k ? k.mask : 0; };
  const skipSeg = (x, i, attr) => skipsOf(mOf(x)).length && hasSplits(x) ? `<div class="seg sm skipseg" role="group" aria-label="Skips">${skipsOf(mOf(x)).map(k=>{ const on = skipOf(x)===k.mask, sug = !on && skipHint(x)===k.mask;
    return `<button aria-pressed="${on}" ${attr}="${i}" data-sk="${k.mask}"${sug?' class="sug" title="This step was very quick. Tap if it was a skip."':''}>${k.name}</button>`; }).join('')}</div>` : '';
  function setSkipAt(i, m){ const x = cur().solves[i]; if (!x || !hasSplits(x)) return; if (skipOf(x)===m){ if (x.length > 6) x[5] = 0; else x.length = 5; } else x[5] = m; save();
    if (i===cur().solves.length-1 && !$('#sLast').hidden) renderLast(true); renderSplits(); renderChart(); renderList(); renderTrend(); }
  const splitHTML = x => hasSplits(x) ? `<div class="splits${stepsOf(mOf(x)).length===2?' two':''}">${stepParts(x).map((v,i)=>`<span${skipped(x,i)?' class="skp"':''}><i>${stepsOf(mOf(x))[i]}</i><b>${skipped(x,i)?'–':fmt(v)}</b>${skipped(x,i)?'<small>Skip</small>':''}</span>`).join('')}</div>` : '';
  function renderSplits(){ const box = $('#sSplitPanel'); if (!HAS_SPLITS){ box.hidden = true; return; }
    // one method at a time: its own steps
    const M = aggM(), STEPS = stepsOf(M), ofM = x => !MX || mOf(x)===M;
    const got = cur().solves.filter(x=>x[1]!==2 && ofM(x) && hasSplits(x)).slice(-12);
    if (!got.length){ box.hidden = entry!=='split'; $('#sSplitNote').textContent = ''; const say = sayOf(M).slice(0,-1); $('#sSplitBars').innerHTML = `<p class="rec">In Splits mode, tap when you finish ${say.length>1 ? say.slice(0,-1).join(', ')+' and '+say[say.length-1] : say[0]}, then once more when the cube is solved. Your average for each step shows here.</p>`; return; }
    box.hidden = false; const n = STEPS.length, sum = Array(n).fill(0), cnt = Array(n).fill(0);
    for (const x of got) stepParts(x).forEach((v,i)=>{ if (!skipped(x,i)){ sum[i] += v; cnt[i]++; } });
    const mean = sum.map((v,i)=>cnt[i] ? v/cnt[i] : null), tot = mean.reduce((a,b)=>a+(b||0),0) || 1, cols = ['var(--s-F)','var(--s-B)','var(--s-R)','var(--s-L)'];
    // best time for each step across every session of this type (DNFs and skipped steps can't set a best)
    const best = Array(n).fill(null), comp = isComp();
    for (const ss of sessions()) if (!!ss.comp===comp) for (const x of ss.solves) if (x[1]!==2 && ofM(x) && hasSplits(x)) stepParts(x).forEach((v,i)=>{ if (!skipped(x,i) && v > 0 && (best[i]===null || v < best[i])) best[i] = v; });
    const nsk = got.filter(x=>skipOf(x)).length;
    $('#sSplitNote').textContent = `Average of your last ${got.length} ${MX ? MNAME[M]+' ' : ''}split solve${got.length===1?'':'s'}` + (nsk ? `, leaving out skipped steps (${nsk} solve${nsk===1?'':'s'} had a skip)` : '');
    $('#sSplitBars').innerHTML = `<div class="splitbar" aria-hidden="true">${mean.map((v,i)=>`<i style="flex:${((v||0)/tot*100).toFixed(1)} 0 0;background:${cols[i%4]}"></i>`).join('')}</div><div class="splits${STEPS.length===2?' two':''}">${mean.map((v,i)=>`<span><i><em style="background:${cols[i%4]}"></em>${STEPS[i]}</i><b>${v===null?'–':fmt(v)}</b><small>${v===null?'All skipped':Math.round(v/tot*100)+'%'}</small>${best[i]!==null?`<small class="sbest">Best ${fmt(best[i])}</small>`:''}</span>`).join('')}</div>${stepLine(got, STEPS, mean)}`; }
  // which step takes the most time, and which changes the most from solve to solve for its size (needs 5 solves of a step; close calls aren't named)
  function stepLine(got, STEPS, mean){ const v = STEPS.map((_, i)=>got.filter(x=>!skipped(x, i)).map(x=>stepParts(x)[i])), n = STEPS.length;
    if (v.some(l=>l.length < 5)) return ''; const by = f => STEPS.map((_, i)=>i).sort((a, b)=>f(b) - f(a));
    const cv = v.map((l, i)=>mean[i] > 0 ? Math.sqrt(l.reduce((a, x)=>a + (x-mean[i])**2, 0)/(l.length-1))/mean[i] : 0), T = by(i=>mean[i]), C = by(i=>cv[i]);
    const most = mean[T[0]] > mean[T[1]]*1.05 ? `<b>${STEPS[T[0]]}</b> takes the most time.` : `${STEPS[T[0]]} and ${STEPS[T[1]]} take about the same time${n > 2 ? ', more than the rest' : ''}.`;
    const vary = cv[C[0]] >= cv[C[1]]*1.15 && cv[C[0]] >= .02 ? `<b>${STEPS[C[0]]}</b> varies the most, usually by about ${Math.round(cv[C[0]]*100)}% of its average.` : 'Your steps are about equally steady.';
    return `<p class="rec stepline">${most} ${vary}</p>`; }
  // ---- progress over time: one point per day you practiced, across every session of this type ----
  const dayKey = dayNum;
  function renderTrend(){ if ($('#v-stats').hidden) return; const comp = isComp(), all = [], ss = sessions(), here = ss.filter(s=>!!s.comp===comp);
    // practice or competition: only shown once you have both
    { const t = $('#stType'); t.hidden = here.length===ss.length; if (!t.hidden) t.innerHTML = [['p','Practice'],['c','Competition']].map(([v,l])=>`<button aria-pressed="${(v==='c')===comp}" data-sttype="${v}">${l}</button>`).join(''); }
    $('#stSess').hidden = here.length < 2; $('#stSess').innerHTML = here.map(s=>`<option value="${s.id}">${esc(s.name)} (${s.solves.length})</option>`).join(''); $('#stSess').value = D.cur;
    const f = mFilt(), M = aggM(); for (const s of here) for (const x of only(s.solves, f)) if (x[2]) all.push(x);
    all.sort((a,b)=>a[2]-b[2]);
    const list = byDay(all, val); for (const e of list) e.sp = e.xs.filter(x=>hasSplits(x) && (!MX || mOf(x)===M)).map(x=>stepParts(x).map((v,i)=>skipped(x,i) ? null : v));
    $('#sTrendNote').textContent = `${f==='all' ? 'Every' : `Your ${MNAME[f]} solves in every`} ${comp?'competition':'practice'} session on this puzzle. Each dot is a day's best single; the line is that day's average.`;
    // nothing timed yet of this kind: say so instead of an empty chart (drills and algs learned still show)
    $('#sTrend').hidden = !all.length; { const e = $('#stNone'); e.hidden = !!all.length; e.textContent = `No ${MNAME[f] ? MNAME[f]+' ' : ''}${comp?'competition':'practice'} solves yet. Time some on Solve and your progress shows here.`; }
    renderPbs(); drawTrend($('#sTrendChart'), list);
    lastList = list; renderCons(); renderSlow(); renderBreak(list); renderDrill(); renderLearned(); }
  function renderPbs(){ const k = pbKind(D.prefs.pbK), comp = isComp(), f = mFilt(); $('#sPbHead').hidden = $('#sTrend').hidden; $('#sPbK').innerHTML = pbSeg(k);
    $('#sPbList').innerHTML = pbRows(pbRuns(sessions().filter(s=>!!s.comp===comp).map(s=>{ const l = only(s.solves, f); return comp ? l : l.filter(x=>x[1]!==2); }), k, val, avgOf), k); }
  $('#sPbK').addEventListener('click', e=>{ const b = e.target.closest('[data-pbk]'); if (!b) return; D.prefs.pbK = b.dataset.pbk; save(); renderPbs(); });
  // the other kind of session: opens the one you used last
  $('#stType').addEventListener('click', e=>{ const b = e.target.closest('[data-sttype]'); if (!b || (b.dataset.sttype==='c')===isComp()) return; const c = b.dataset.sttype==='c', at = s => s.solves.length ? s.solves[s.solves.length-1][2]||0 : -1;
    const to = sessions().filter(s=>!!s.comp===c).reduce((a,s)=>!a || at(s) >= at(a) ? s : a, null); if (!to) return; sOpen = null; D.cur = to.id; pbNote = ''; save(); render(false); });
  // slowest cases: how far each case's average is over your usual for its set, times how often it comes up
  function renderSlow(){ const sec = $('#sSlow'), R = X.slowCases(); sec.hidden = !R; if (!R) return;
    $('#sSlowSum').textContent = R.length ? R[0].name : 'None stand out'; if (!sec.open) return;
    $('#sSlowBody').innerHTML = R.length ? `<p class="rec">The cases costing you the most time, from your drill times and how often each one comes up. Tap one to drill it.</p><div>${R.map(c=>`<button type="button" class="slowrow" data-sslow="${esc(c.id)}"><span><b>${esc(c.name)}</b><small>${c.odds ? `${esc(c.odds)}, your` : 'Your'} usual ${esc(c.set)} is ${c.usual.toFixed(2)}</small></span><span class="mono">${c.avg.toFixed(2)} <span class="stats">+${(c.avg-c.usual).toFixed(2)}</span></span></button>`).join('')}</div>`
      : '<p class="rec">No case is much slower than the rest of its set.</p>'; }
  $('#sSlowBody').addEventListener('click', e=>{ const b = e.target.closest('[data-sslow]'); if (b) X.drillCase(b.dataset.sslow); });
  // the sections below start open; the ones you fold up stay folded, and charts draw only when open
  let lastList = [];
  const shut = () => (typeof D.prefs.stShut==='string' ? D.prefs.stShut : '').split(',').filter(Boolean);
  // consistency: the spread of this session's last 100 solves (DNFs left out), with a histogram
  function renderCons(){ const sec = $('#sCons'), so = shown(), ok = so.slice(-100).filter(x=>x[1]!==2).map(val);
    // an empty session still shows its picker when another one has solves
    sec.hidden = !so.length && !sessions().some(s=>!!s.comp===isComp() && only(s.solves, mFilt()).length); if (sec.hidden) return; const dnf = so.slice(-100).length - ok.length;
    const r = consistHTML(ok, fmt, $('#sConsBody').clientWidth || ($('#sTrendChart').clientWidth) || 600); $('#sConsSum').textContent = r.sum || `${ok.length} of 5 solves`;
    if (!sec.open) return;
    $('#sConsBody').innerHTML = (ok.length >= 5 ? `<p class="rec">Your last ${ok.length} ${mFilt()==='all' ? '' : MNAME[mFilt()]+' '}solves in ${esc(cur().name)}${dnf ? `, leaving out ${dnf} DNF${dnf===1?'':'s'}` : ''}.</p>` : '') + r.html; }
  for (const [id, fn] of [['#sCons', ()=>renderCons()], ['#sSlow', ()=>renderSlow()], ['#sBreak', ()=>renderBreak(lastList)], ['#sDrill', ()=>renderDrill()], ['#sLearn', ()=>renderLearned()]]){
    const el = $(id); el.open = !shut().includes(id.slice(1));
    el.addEventListener('toggle', ()=>{ const k = id.slice(1), l = shut(); if (l.includes(k) === el.open){ D.prefs.stShut = (el.open ? l.filter(x=>x!==k) : l.concat(k)).join(','); save(); } if (el.open && !$('#v-stats').hidden) fn(); }); }
  $('#stSess').addEventListener('change', ()=>{ sOpen = null; D.cur = $('#stSess').value; pbNote = ''; save(); render(false); });
  // where the time goes: each step's average per day, from solves timed in Splits mode
  function renderBreak(list){ const sec = $('#sBreak'); const SPLIT_STEPS = HAS_SPLITS ? stepsOf(aggM()) : null; const sp = SPLIT_STEPS ? list.filter(e=>e.sp.length) : [];
    if (sp.length < 2){ sec.hidden = !SPLIT_STEPS || !sp.length; if (sp.length===1){ $('#sBreakSum').textContent = 'Needs a second day'; $('#sBreakNote').textContent = 'Time solves in Splits mode on another day to see how each step changes.'; $('#sBreakChart').innerHTML = ''; $('#sBreakKey').innerHTML = ''; } return; }
    sec.hidden = false; const cols = ['var(--s-F)','var(--s-B)','var(--s-R)','var(--s-L)'];
    const avg = sp.map(e=>SPLIT_STEPS.map((_,i)=>{ const v = e.sp.map(p=>p[i]).filter(v=>v!==null); return v.length ? v.reduce((a,b)=>a+b,0)/v.length : null; }));
    const firstOf = i => { const r = avg.find(a=>a[i]!==null); return r ? r[i] : null; }, lastOf = i => { const r = avg.slice().reverse().find(a=>a[i]!==null); return r ? r[i] : null; };
    const first = SPLIT_STEPS.map((_,i)=>firstOf(i)), last = SPLIT_STEPS.map((_,i)=>lastOf(i));
    const gain = SPLIT_STEPS.map((nm,i)=>({nm, d:first[i]!==null && last[i]!==null ? first[i]-last[i] : -Infinity})).sort((a,b)=>b.d-a.d)[0];
    $('#sBreakSum').textContent = gain.d > 50 ? `${gain.nm} down ${fmt(gain.d)}` : `${sp.length} days`;
    $('#sBreakNote').textContent = `Average time for each step on days you used Splits mode.` + (gain.d > 50 ? ` ${gain.nm} has dropped the most: ${fmt(first[SPLIT_STEPS.indexOf(gain.nm)])} to ${fmt(last[SPLIT_STEPS.indexOf(gain.nm)])}.` : '');
    if (!sec.open) return;
    drawDays($('#sBreakChart'), sp.map(e=>e.d), SPLIT_STEPS.map((nm,i)=>({vals:avg.map(a=>a[i]), color:cols[i%4], dots:true, r:3, tip:k=>`${dl(sp[k].d)}: ${nm} ${avg[k][i]===null?'all skipped':fmt(avg[k][i])} (${sp[k].sp.length} split solve${sp[k].sp.length===1?'':'s'})`})), {ms:true, zero:true, label:'Average time for each solve step, by day'});
    $('#sBreakKey').innerHTML = SPLIT_STEPS.map((nm,i)=>`<span><i class="sw" style="background:${cols[i%4]}"></i>${nm}</span>`).join(''); }
  // drills: daily best and average for one drill at a time
  let drillSel = null, drillM = '';
  function renderDrill(){ const sec = $('#sDrill'), pr = D.prac || {};
    const keys = X.drillName ? Object.keys(pr).filter(k=>X.drillName(k) && Array.isArray(pr[k]) && pr[k].length) : [];
    if (!keys.length){ sec.hidden = true; return; } sec.hidden = false;
    const lastTs = k => Math.max(...pr[k].map(r=>r[1]||0));
    keys.sort((a,b)=>X.drillName(a).localeCompare(X.drillName(b), undefined, {numeric:true}));
    const mine = X.drillOn ? keys.filter(X.drillOn) : keys, m = X.methods ? mNow() : ''; if (m!==drillM){ drillM = m; drillSel = null; }   // start on a drill from the method in use
    if (!keys.includes(drillSel)) drillSel = (mine.length ? mine : keys).slice().sort((a,b)=>lastTs(b)-lastTs(a))[0];
    $('#sDrillPick').innerHTML = keys.length > 1 ? keys.map(k=>`<button class="chip" aria-pressed="${k===drillSel}" data-sdrill="${k}">${esc(X.drillName(k))}</button>`).join('') : '';
    const days = new Map(); for (const r of pr[drillSel]){ if (!r[1]) continue; const d = new Date(r[1]*1000), k = dayKey(d); let e = days.get(k); if (!e) days.set(k, e = {d, t:[]}); e.t.push(r[0]*1000); }
    const list = [...days.values()].sort((a,b)=>a.d-b.d).slice(-30); for (const e of list){ e.best = Math.min(...e.t); e.mean = e.t.reduce((a,b)=>a+b,0)/e.t.length; }
    const nm = X.drillName(drillSel), cnt = pr[drillSel].length, el = $('#sDrillChart');
    $('#sDrillSum').textContent = list.length ? `${nm} avg ${fmt(list[list.length-1].mean)}` : nm;
    if (list.length < 2){ el.innerHTML = ''; $('#sDrillNote').textContent = `${nm}: ${cnt} solve${cnt===1?'':'s'} so far. Practice it on another day to see a trend.`; return; }
    $('#sDrillNote').textContent = `${nm}: dots are each day's best, the line is that day's average. Average went from ${fmt(list[0].mean)} to ${fmt(list[list.length-1].mean)}.`;
    if (!sec.open) return;
    drawDays(el, list.map(e=>e.d), [
      {vals:list.map(e=>e.mean), color:'var(--ink)'},
      {vals:list.map(e=>e.best), color:'var(--muted)', line:false, dots:true, tip:k=>`${dl(list[k].d)}: best ${fmt(list[k].best)}, average ${fmt(list[k].mean)}, ${list[k].t.length} solve${list[k].t.length===1?'':'s'}`}],
      {ms:true, label:nm + ': best and average for each day'}); }
  $('#sDrillPick').addEventListener('click', e=>{ const b = e.target.closest('[data-sdrill]'); if (!b) return; drillSel = b.dataset.sdrill; renderDrill(); });
  // algs learned: how many cases were Learned (or better) and Mastered at the end of each day
  function renderLearned(){ const sec = $('#sLearn'), L = D.lrn || {}, by = {};
    // the same case in two groups (OLL and 2-look, say) counts once, from the day it was first learned
    for (const [id, r] of Object.entries(L)){ if (!Array.isArray(r) || !(r[0] > 0)) continue; const k = X.canonId ? X.canonId(id) : id, o = by[k];
      by[k] = !o ? r : [Math.min(o[0], r[0]), o[1] && r[1] ? Math.min(o[1], r[1]) : o[1] || r[1], r[0] < o[0] ? r[2] : o[2]]; }
    const recs = Object.values(by);
    if (!recs.length){ sec.hidden = true; return; } sec.hidden = false;
    const ends = new Set(); for (const r of recs){ ends.add(dayKey(new Date(r[0]))); if (r[1]) ends.add(dayKey(new Date(r[1]))); } ends.add(dayKey(new Date()));
    let days = [...ends].sort((a,b)=>a-b).map(k=>new Date(Math.floor(k/10000), Math.floor(k/100)%100-1, k%100)).slice(-30);
    const endOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()+1).getTime();
    const lv = days.map(d=>recs.filter(r=>r[0] < endOf(d)).length), mv = days.map(d=>recs.filter(r=>r[1] && r[1] < endOf(d)).length);
    const el = $('#sLearnChart'), mNow = mv[mv.length-1], lNow = lv[lv.length-1];
    sec.querySelector('.legend').hidden = days.length < 2; $('#sLearnSum').textContent = `${lNow} learned, ${mNow} mastered`;
    if (days.length < 2 || !sec.open){ if (days.length < 2) el.innerHTML = LEARN_SOON; }
    else drawDays(el, days, [
      {vals:lv, color:'var(--ink)', dots:true, r:3, tip:k=>`${dl(days[k])}: ${lv[k]} learned, ${mv[k]} mastered`},
      {vals:mv, color:'var(--mast)', dots:true, r:3, tip:k=>`${dl(days[k])}: ${lv[k]} learned, ${mv[k]} mastered`}],
      {zero:true, label:'Cases learned and mastered over time'});
    $('#sLearnNote').textContent = `${lNow} case${lNow===1?'':'s'} learned, ${mNow} of them mastered.` + (recs.some(r=>r[2]) ? ' Dates for cases you knew before this chart existed are when their status last changed.' : ''); }
  $('#sTrend').addEventListener('toggle', renderTrend);
  function leave(){ if (state==='running'){ stop(); if (state==='stopped') setS('idle'); } else if (inInsp || state==='armed') cancelInsp(); else if (state!=='idle'){ clearTimeout(holdT); setS('idle'); } }
  const cst = type => sessions().map(s=>({name:s.name, type, solves:s.solves.map(x=>[[x[1]===2 ? -1 : x[1]===1 ? 2000 : 0, x[0], ...(hasSplits(x) ? x[4].slice().reverse() : [])], x[3]||'', [skipName(x), MCODE[mOf(x)] ? MNAME[mOf(x)] : ''].filter(Boolean).join(', '), x[2]])}));
  function render(showLast){ sessions(); renderEntry(); if (P2 && METHODS.some(([v])=>v===D.prefs.sMethod) && D.prefs.sMethod!==sMethod){ sMethod = D.prefs.sMethod; renderMethod(); } if (!$('#sInsp').disabled) $('#sInsp').checked = !!D.prefs.insp; renderType(); renderSessions(); renderRounds(); renderLast(!!showLast); renderMFilt(); renderStats(); renderChart(); renderGoal(); renderSplits(); renderTrend(); renderList(); renderEmpty(); if (state==='idle') setS('idle'); }
  // before there's anything to show: one line instead of a table of dashes, an empty chart and an empty list
  function renderEmpty(){ const any = sessions().some(z=>z.solves.length), here = cur().solves.length > 0, sp = $('#sStats').closest('.panel');
    let e = $('#sEmpty'); if (!e){ e = document.createElement('p'); e.id = 'sEmpty'; e.className = 'rec emptynote'; sp.parentNode.insertBefore(e, sp); }
    sp.hidden = !any; $('#sChart').closest('.panel').hidden = !here; $('#sList').closest('.panel').hidden = !here;
    e.hidden = here; e.textContent = any ? 'No solves in this session yet. Its chart and solve list show up after the first one.' : 'Your stats, chart and solve list show up after your first solve.'; }
  // events
  box.addEventListener('pointerdown', e=>{ e.preventDefault(); try{ box.setPointerCapture(e.pointerId); }catch(_){} press(); });
  box.addEventListener('pointerup', release);
  // changed your mind while holding: slide off the timer, press Esc, or tap Cancel. During inspection it goes back to inspecting
  function cancelHold(){ if (state!=='holding' && state!=='ready') return false; clearTimeout(holdT); setS(inInsp ? 'inspecting' : 'idle'); return true; }
  box.addEventListener('pointermove', e=>{ if (state!=='holding' && state!=='ready') return; const r = box.getBoundingClientRect(), m = 6; if (e.clientX<r.left-m || e.clientX>r.right+m || e.clientY<r.top-m || e.clientY>r.bottom+m) cancelHold(); });
  box.querySelector('.tcancel').addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); cancelHold(); });
  box.addEventListener('pointercancel', ()=>{ clearTimeout(holdT); if (state==='holding'||state==='ready') setS(inInsp?'inspecting':'idle'); else if (state==='armed'||state==='stopped') setS('idle'); });
  // leaving the window or app while holding (the key or finger never comes back up here) drops the hold, so the next tap can't start a solve
  { const drop = () => { if (state==='holding'||state==='ready'||state==='armed'){ clearTimeout(holdT); setS(inInsp?'inspecting':'idle'); } };
    window.addEventListener('blur', drop); document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='hidden') drop(); }); }
  box.addEventListener('contextmenu', e=>e.preventDefault());
  // while the timer runs the rest of the page is hidden, so a tap anywhere counts
  document.addEventListener('pointerdown', e=>{ if (state!=='running' || $('#v-solve').hidden || box.contains(e.target)) return; e.preventDefault(); CubeLab.eatClick(); tapRun(); if (state==='stopped') setS('idle'); });
  const keysOn = e => !$('#v-solve').hidden && $('#sheet').hidden && !e.target.matches('input:not([type=checkbox]), select, textarea');
  document.addEventListener('keydown', e=>{ if (!keysOn(e)) return;
    if (e.key==='Escape' && cancelHold()){ e.preventDefault(); return; }
    if (e.key==='Escape' && (inInsp || state==='armed') && state!=='running'){ e.preventDefault(); cancelInsp(); return; }
    if (state==='running'){ e.preventDefault(); if (!e.repeat) tapRun(); return; }
    if (e.code==='Space'){ e.preventDefault(); const a = document.activeElement; if (a && a!==document.body && a.blur) a.blur();
    // on a keyboard, inspection starts the moment space goes down (a touch still starts it on lift, so a scroll that begins on the timer can't)
    if (!e.repeat){ press(); if (state==='armed') release(); } return; }
    // shortcuts: N new scramble, 1/2/3 OK/+2/DNF on the last solve, Backspace deletes it
    if (state!=='idle' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase(), n = cur().solves.length;
    if (k==='n'){ e.preventDefault(); newScramble(); }
    else if (['1','2','3'].includes(k) && n){ e.preventDefault(); setPen(+k-1); }
    else if ((k==='backspace' || k==='delete') && n){ e.preventDefault(); del(n-1); } });
  document.addEventListener('keyup', e=>{ if (!keysOn(e)) return; if (e.code==='Space'){ e.preventDefault(); release(); } else if (state==='stopped') setS('idle'); });
  $('#sLast').addEventListener('click', e=>{ scrAction(e); });
  $('#sLast').addEventListener('click', e=>{ const p = e.target.closest('[data-spen]'); if (p){ setPen(+p.dataset.spen); return; } const k = e.target.closest('[data-sski]'); if (k){ setSkipAt(+k.dataset.sski, +k.dataset.sk); return; } const d = e.target.closest('[data-sdel]'); if (d) del(+d.dataset.sdel); });
  $('#sList').addEventListener('click', e=>{ const d = e.target.closest('[data-sdel]'); if (d){ del(+d.dataset.sdel); return; } if (scrAction(e)) return;
    const pp = e.target.closest('[data-spi]'); if (pp){ setPenAt(+pp.dataset.spi, +pp.dataset.p); return; }
    const sk = e.target.closest('[data-ski]'); if (sk){ setSkipAt(+sk.dataset.ski, +sk.dataset.sk); return; }
    const r = e.target.closest('[data-sopen]'); if (r){ const i = +r.dataset.sopen; sOpen = sOpen===i ? null : i; renderList(); } });
  $('#sList').addEventListener('keydown', e=>{ if (e.key!=='Enter') return; const r = e.target.closest('[data-sopen]'); if (!r || e.target!==r) return; e.preventDefault(); const i = +r.dataset.sopen; sOpen = sOpen===i ? null : i; renderList(); const nr = $(`#sList [data-sopen="${i}"]`); if (nr) nr.focus(); });
  $('#sCancel').addEventListener('click', e=>{ e.stopPropagation(); cancelInsp(); });
  $('#sInsp').addEventListener('change', ()=>{ D.prefs.insp = $('#sInsp').checked; X.shareSet('insp');
    { const a = $('#gAlerts'); if (a){ a.disabled = !D.prefs.insp; a.checked = !!D.prefs.insp && D.prefs.alerts!==false; } } renderSessions(); if (state==='idle') setS('idle'); });
  $('#sNext').addEventListener('click', ()=>{ if (state==='idle' || state==='cubeReady') newScramble(); });
  $('#sSess').addEventListener('change', ()=>{ sOpen = null; D.cur = $('#sSess').value; pbNote = ''; save(); render(false); });
  const newSess = comp => { const ss = sessions(), s = {id:'s'+Date.now(), name:(comp?'Comp ':'Session ')+(ss.filter(z=>!!z.comp===comp).length+1), solves:[]}; if (comp) s.comp = true; ss.push(s); D.cur = s.id; pbNote=''; sOpen = null; save(); render(false); newScramble(); };
  $('#sNew').addEventListener('click', ()=>newSess(false));
  $('#sDelSess').addEventListener('click', ()=>{ const ss = sessions(), s = cur(), i = ss.indexOf(s);
    if (ss.length < 2 || state!=='idle' && state!=='stopped') return;
    if (s.solves.length && delArm!==s.id){ delArm = s.id; $('#sDelSess').textContent = `Tap again to delete ${s.solves.length} solve${s.solves.length===1?'':'s'}`; setTimeout(()=>{ if (delArm===s.id){ delArm = null; $('#sDelSess').textContent = 'Delete this session'; } }, 5000); return; }
    delArm = null; $('#sDelSess').textContent = 'Delete this session';
    ss.splice(i, 1); D.cur = ss[Math.max(0, i-1)].id; pbNote = ''; sOpen = null; save(); render(false); newScramble();
    X.Toast.show(`Deleted ${s.name}`, ()=>{ const all = sessions(); if (all.some(z=>z.id===s.id)) return; all.splice(Math.min(i, all.length), 0, s); D.cur = s.id; save(); render(false); newScramble(); }); });
  $('#sNewComp').addEventListener('click', ()=>newSess(true));
  const showRename = on => { $('#sRenameRow').hidden = !on; if (on){ $('#sRenameIn'+SFX).value = cur().name; $('#sRenameIn'+SFX).focus(); $('#sRenameIn'+SFX).select(); } };
  $('#sRenameBtn').addEventListener('click', ()=>showRename(true));
  $('#sRenameCancel').addEventListener('click', ()=>showRename(false));
  const doRename = () => { const v = $('#sRenameIn'+SFX).value.trim(); if (v){ cur().name = v.slice(0,40); save(); renderSessions(); } showRename(false); };
  $('#sRenameSave').addEventListener('click', doRename);
  $('#sRenameIn'+SFX).addEventListener('keydown', e=>{ if (e.key==='Enter') doRename(); if (e.key==='Escape') showRename(false); });
  let rzT = 0; window.addEventListener('resize', ()=>{ clearTimeout(rzT); rzT = setTimeout(()=>{ if (!$('#v-solve').hidden) renderChart(); renderTrend(); }, 150); });
  // ---- csTimer ----
  // a csTimer solve is [[penalty, ms], scramble, comment, unix seconds]; penalty 0 ok, 2000 for +2, -1 for DNF
  let ctFound = [];
  function parseCst(text){ const o = JSON.parse(text); if (!o || typeof o!=='object') throw 0;
    let meta = {}; const pr = o.properties || {}; try { meta = typeof pr.sessionData==='string' ? JSON.parse(pr.sessionData) : (pr.sessionData||{}); } catch(e){}
    const out = [];
    for (const k of Object.keys(o)){ const m = /^session(\d+)$/.exec(k); if (!m) continue; let list = o[k]; if (typeof list==='string'){ try { list = JSON.parse(list); } catch(e){ continue; } } if (!Array.isArray(list)) continue;
      const md = meta[m[1]] || {};
      const solves = list.filter(x=>Array.isArray(x) && Array.isArray(x[0])).map(x=>{ const pen = +x[0][0], ms = Math.round(+x[0][1]), r = [ms, pen===-1 ? 2 : pen>0 ? 1 : 0, Math.round(+x[3]) || Math.round(Date.now()/1000), typeof x[1]==='string' ? x[1].slice(0,120) : ''];
        const note = typeof x[2]==='string' ? x[2] : '', m = !MX ? '' : /\broux\b/i.test(note) ? 'roux' : /\bzz\b/i.test(note) ? 'zz' : 'cfop';
        const sp = x[0].slice(2).map(v=>Math.round(+v)).reverse(); if (HAS_SPLITS && sp.length===stepsOf(m).length-1 && sp.every((v,i)=>isFinite(v) && v>0 && v<ms && (!i || v>sp[i-1]))) r.push(sp);
        // a skip written in the csTimer comment ("PLL skip", "LL skip", "CMLL skip") comes back as a skip
        const sk = r.length===5 && skipsOf(m).find(k=>new RegExp('\\b'+k.name+'\\b', 'i').test(note)); if (sk) r.push(sk.mask);
        mLabel(r, m);
        return r; }).filter(x=>isFinite(x[0]) && x[0]>=0);
      out.push({idx:+m[1], rank:+md.rank||+m[1], name: md.name!=null && md.name!=='' ? String(md.name) : String(m[1]), type: (md.opt && md.opt.scrType) || '', solves}); }
    if (!out.length) throw 0;
    return out.sort((a,b)=>a.rank-b.rank); }
  // solves already here (same time and same moment) aren't imported again, so importing a file twice adds nothing
  const haveKeys = () => { const h = new Set(); for (const z of sessions()) for (const x of z.solves) h.add(x[0]+'|'+x[2]); return h; };
  function showPick(found){ ctFound = found; const twos = found.filter(f=>(P2 ? /^222/ : /^333/).test(f.type) || (P2 ? /2x2|222/i : /3x3|333/i).test(f.name));
    const h = haveKeys(); found.forEach(f=>{ f.fresh = f.solves.filter(x=>!h.has(x[0]+'|'+x[2])).length; });
    // a session typed as another event (4x4, Pyraminx...) isn't ticked; More imports those
    const other = f => !!f.type && !/^(222|333)/.test(f.type) || (!f.type && /4x4|5x5|6x6|7x7|pyra|skewb|mega|minx|sq-?1|square|clock|fto/i.test(f.name));
    const checked = f => f.fresh && (twos.length ? twos.includes(f) : !other(f));
    const note = f => !f.solves.length ? '' : !f.fresh ? ' · already imported' : f.fresh < f.solves.length ? ` · ${f.fresh} new` : '';
    $('#ctPick').innerHTML = `<span class="label">Sessions in the file</span>` + found.map((f,i)=>`<label><input type="checkbox" data-ct="${i}" ${checked(f)?'checked':''} ${f.fresh?'':'disabled'}> ${esc(f.name)} <span class="stats">${f.solves.length} solve${f.solves.length===1?'':'s'}${f.type?' · '+esc(f.type):''}${note(f)}</span></label>`).join('')
      + `<div class="row"><button class="btn sm" id="ctImport">Import chosen sessions</button></div>`;
    $('#ctMsg').className = 'msg'; $('#ctMsg').textContent = twos.length ? `The ${PZ}x${PZ} sessions are ticked. Tick any others you want.` : ''; }
  function readCst(text){ try { showPick(parseCst(text)); } catch(e){ ctFound = []; $('#ctPick').innerHTML = ''; $('#ctMsg').className = 'msg err'; $('#ctMsg').textContent = "That doesn't look like a csTimer export. In csTimer use Export, then Export to file."; } }
  $('#ctFile'+SFX).addEventListener('change', e=>{ const f = e.target.files && e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => readCst(String(rd.result)); rd.onerror = () => { $('#ctMsg').className='msg err'; $('#ctMsg').textContent="Couldn't read that file. Try pasting its text instead."; }; rd.readAsText(f); e.target.value = ''; });
  $('#ctPasteGo').addEventListener('click', ()=>readCst($('#ctPaste').value.trim()));
  $('#ctPick').addEventListener('click', e=>{ if (!e.target.closest('#ctImport')) return;
    const pick = [...$('#ctPick').querySelectorAll('[data-ct]:checked')].map(b=>ctFound[+b.dataset.ct]).filter(Boolean);
    if (!pick.length){ $('#ctMsg').className='msg err'; $('#ctMsg').textContent='Tick at least one session.'; return; }
    const ss = sessions(), h = haveKeys(); let n = 0, made = 0, t = Date.now();
    // a csTimer session bigger than one Cube Lab session comes in as parts: csTimer 3x3, csTimer 3x3 (2), ...
    pick.forEach(f=>{ const so = f.solves.filter(x=>!h.has(x[0]+'|'+x[2])).sort((a,b)=>a[2]-b[2]), base = ('csTimer '+f.name).slice(0, 34);
      for (let i=0, part=1; i<so.length; i+=SESS_CAP, part++){ const id = 's'+(t++); ss.push({id, name: part===1 ? ('csTimer '+f.name).slice(0,40) : `${base} (${part})`, solves:so.slice(i, i+SESS_CAP)}); made++; D.cur = id; }
      n += so.length; });
    pbNote = ''; save(); render(false); $('#ctPick').innerHTML = ''; ctFound = []; $('#ctPaste').value = '';
    $('#ctMsg').className = 'msg ok'; $('#ctMsg').textContent = n ? `Imported ${n} solve${n===1?'':'s'} into ${made} new session${made>1?'s':''}.` : 'Those solves are already here, so nothing new was imported.'; });
  $('#ctExport').addEventListener('click', async ()=>{ const txt = CubeLab.cstFile(), m = $('#ctExpMsg'), d = new Date(), name = `cstimer_cubelab_${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.txt`;
    const fallback = why => { const out = $('#ctOut'); out.hidden = false; out.value = txt; out.focus(); out.select(); m.className = 'msg'; m.textContent = why + ' The file text is below: copy it into a .txt file.'; };
    let dl = null; try { dl = await CubeLabHost.use('downloads'); } catch(e){}
    if (!dl){ fallback("Saving files isn't available here."); return; }
    try { await dl.save({filename:name, data:txt}); m.className = 'msg ok'; m.textContent = 'Saved ' + name + '.'; }
    catch(e){ const c = e && e.code; if (c==='declined'){ m.className='msg'; m.textContent='Not saved.'; } else if (c==='rate_limited'){ m.className='msg'; m.textContent='A save prompt is already open.'; } else fallback("Couldn't save the file."); } });
  // ---- share card ----
  let shareBlob = null;
  function drawCard(){
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    const C = {bg:v('--bg'), surf:v('--surface'), ink:v('--ink'), mut:v('--muted'), line:v('--line'), chip:v('--chip'), good:v('--good'), mast:v('--mast'), warn:v('--warn'), F:v('--s-F'), B:v('--s-B'), R:v('--s-R'), L:v('--s-L'), U:v('--s-U')};
    // cases learned: the main groups always; an optional set (ZBLL, Advanced F2L...) only once something in it is started. Four to a row.
    const BASE_G = ['CLL','EG-1','EG-2','Ortega','PLL','OLL','F2L','2-look','CMLL','LSE','ZZ F2L','COLL'];
    const GR = X.GROUPS.filter(gr => BASE_G.includes(gr) || X.CASES.some(c => c.g===gr && X.status(c.id)!=='new')), PER = 4, ROWS = Math.max(1, Math.ceil(GR.length/PER));
    const W = 1080, H = 1350 + (ROWS-1)*96, P = 72, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const DISP = '"Familjen Grotesk", "Helvetica Neue", Arial, sans-serif', MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
    const rr = (x,y,w,h,r) => { g.beginPath(); if (g.roundRect) g.roundRect(x,y,w,h,r); else g.rect(x,y,w,h); };
    const text = (t,x,y,font,col,align) => { g.font = font; g.fillStyle = col; g.textAlign = align||'left'; g.fillText(t,x,y); };
    g.fillStyle = C.bg; g.fillRect(0,0,W,H);
    // header
    if (P2) [[0,0,C.U],[1,0,C.L],[0,1,C.F],[1,1,C.U]].forEach(([cx,cy,col])=>{ g.fillStyle = col; rr(P+cx*30, 70+cy*30, 27, 27, 6); g.fill(); });
    else [C.U,C.L,C.U,C.F,C.U,C.R,C.U,C.B,C.U].forEach((col,k)=>{ g.fillStyle = col; rr(P+(k%3)*21, 70+Math.floor(k/3)*21, 19, 19, 4); g.fill(); });
    text('Cube Lab', P+(P2?78:84), 117, `700 52px ${DISP}`, C.ink);
    const d = new Date(); text(d.toLocaleDateString(undefined,{month:'short', day:'numeric', year:'numeric'}), W-P, 112, `500 28px ${DISP}`, C.mut, 'right');
    const s = cur(), so = shown(), ab = allBest(), mf = mFilt();
    // parts split by a thin rule, like the rest of the site (no dots)
    { g.font = `600 24px ${DISP}`; let hx = P; [PZ+'X'+PZ, s.name.toUpperCase(), ...(mf==='all' ? [] : [mf.toUpperCase()])].forEach((t, i) => {
        if (i){ g.fillStyle = C.line; g.fillRect(hx+12, 181, 2, 24); hx += 26; } text(t, hx, 200, `600 24px ${DISP}`, C.mut); g.font = `600 24px ${DISP}`; hx += g.measureText(t).width; }); }
    // stat tiles
    const tiles = (y, title, items) => { text(title, P, y, `700 34px ${DISP}`, C.ink);
      const n = items.length, gap = 18, w = (W-2*P-gap*(n-1))/n;
      items.forEach(([l,val],i)=>{ const x = P+i*(w+gap); g.fillStyle = C.surf; rr(x, y+24, w, 150, 20); g.fill(); g.strokeStyle = C.line; g.lineWidth = 2; g.stroke();
        text(l, x+24, y+68, `600 22px ${DISP}`, C.mut); text(fmt(val), x+24, y+140, `600 ${n>3?44:54}px ${MONO}`, val===null?C.mut:C.ink); }); };
    tiles(262, 'This session', [['SINGLE', bestSingle(so)], ['AO5', bestAo(so,5)], ['AO12', bestAo(so,12)]]);
    tiles(500, 'All-time best', [['SINGLE', ab.s], ['AO5', ab[5]], ['AO12', ab[12]], ['AO100', ab[100]]]);
    // chart
    const cy = 738, ch = 300; text('Times this session', P, cy, `700 34px ${DISP}`, C.ink);
    g.fillStyle = C.surf; rr(P, cy+24, W-2*P, ch, 20); g.fill(); g.strokeStyle = C.line; g.lineWidth = 2; g.stroke();
    const start = Math.max(0, so.length-100), pts = []; for (let i=start;i<so.length;i++) pts.push({v:val(so[i]), a:aoAt(so,i,5)});
    const fin = pts.filter(p=>isFinite(p.v)).map(p=>p.v).concat(pts.filter(p=>p.a!==null&&isFinite(p.a)).map(p=>p.a));
    if (pts.length >= 2 && fin.length){ let lo = Math.min(...fin), hi = Math.max(...fin); if (hi-lo < 500){ lo -= 250; hi += 250; } const pad=(hi-lo)*.1; lo=Math.max(0,lo-pad); hi+=pad;
      const L = P+110, R = W-P-30, T = cy+54, B = cy+24+ch-36, x = k => L + k*(R-L)/(pts.length-1), y = vv => T + (1-(vv-lo)/(hi-lo))*(B-T);
      g.strokeStyle = C.line; g.lineWidth = 2; gridAt(lo, hi).forEach(vv=>{ g.beginPath(); g.moveTo(L,y(vv)); g.lineTo(R,y(vv)); g.stroke(); text(fmt(vv), L-16, y(vv)+8, `400 22px ${MONO}`, C.mut, 'right'); });
      pts.forEach((p,k)=>{ if (!isFinite(p.v)) return; g.fillStyle = C.mut; g.beginPath(); g.arc(x(k), y(p.v), pts.length>50?4:6, 0, Math.PI*2); g.fill(); });
      g.strokeStyle = C.ink; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); let pen = false;
      pts.forEach((p,k)=>{ if (p.a!==null && isFinite(p.a)){ if (pen) g.lineTo(x(k), y(p.a)); else g.moveTo(x(k), y(p.a)); pen = true; } else pen = false; }); g.stroke();
    } else text('Do a couple of solves to see the chart', W/2, cy+24+ch/2+10, `500 28px ${DISP}`, C.mut, 'center');
    const ok = so.filter(x=>x[1]!==2).map(val), mean = ok.length ? ok.reduce((a,b)=>a+b,0)/ok.length : null;
    text(`${so.length} solve${so.length===1?'':'s'}${mean!==null?', mean '+fmt(mean):''}`, P, cy+24+ch+42, `500 24px ${DISP}`, C.mut);
    // cases learned
    const py0 = 1188; text('Cases learned', P, py0, `700 34px ${DISP}`, C.ink);
    const NG = Math.min(PER, GR.length), gw = (W-2*P-(NG-1)*24)/NG;
    GR.forEach((gr,i0)=>{ const all = X.CASES.filter(c=>c.g===gr), n = all.length, st = all.map(c=>X.status(c.id)), i = i0 % PER, x = P+i*(gw+24), py = py0 + Math.floor(i0/PER)*96;
      const m = st.filter(v=>v==='mastered').length, l = st.filter(v=>v==='learned').length, lg = st.filter(v=>v==='learning').length, a = m + l;
      text(X.gLab ? X.gLab(gr) : gr, x, py+56, `700 24px ${DISP}`, C.ink); text(`${a}/${n}`, x+gw, py+56, `500 26px ${MONO}`, C.mut, 'right');
      // same colors as the Learn tab: mastered, then learned, then learning
      g.fillStyle = C.chip; rr(x, py+76, gw, 14, 7); g.fill();
      g.save(); rr(x, py+76, gw, 14, 7); g.clip(); let at = x;
      for (const [k, col] of [[m, C.mast], [l, C.good], [lg, C.warn]]) if (k){ const w = gw*k/n; g.fillStyle = col; g.fillRect(at, py+76, w, 14); at += w; }
      g.restore(); });
    const py = py0 + (ROWS-1)*96;
    let lx = P; for (const [lab, col] of [['Mastered', C.mast], ['Learned', C.good], ['Learning', C.warn]]){ g.fillStyle = col; rr(lx, py+120, 16, 16, 4); g.fill(); text(lab, lx+26, py+135, `500 22px ${DISP}`, C.mut); g.font = `500 22px ${DISP}`; lx += 26 + g.measureText(lab).width + 34; }
    return cv; }
  async function openShare(){ const box = $('#shareBox'); $('#shareMsg').textContent = ''; try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch(e){}
    const cv = drawCard(); $('#shareImg').src = cv.toDataURL('image/png'); box.hidden = false;
    shareBlob = await new Promise(res => cv.toBlob(res, 'image/png')); box.scrollIntoView({behavior:'smooth', block:'nearest'}); }
  $('#sShare').addEventListener('click', openShare);
  $('#shareClose').addEventListener('click', ()=>{ $('#shareBox').hidden = true; });
  $('#shareSave').addEventListener('click', async ()=>{ const m = $('#shareMsg'), d = new Date();
    const name = `cubelab-${PZ}x${PZ}-stats-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.png`;
    const fallback = why => { m.className = 'msg'; m.textContent = why + ' Press and hold (or right-click) the image to save it.'; };
    let dl = null; try { dl = await CubeLabHost.use('downloads'); } catch(e){}
    if (!dl || !shareBlob){ fallback("Saving files isn't available here."); return; }
    try { await dl.save({filename:name, data:shareBlob}); m.className = 'msg ok'; m.textContent = 'Saved ' + name + '.'; }
    catch(e){ const c = e && e.code; if (c==='declined'){ m.className='msg'; m.textContent='Not saved.'; } else if (c==='rate_limited'){ m.className='msg'; m.textContent='A save prompt is already open.'; } else fallback("Couldn't save the image."); } });
  if (P2) renderMethod();
  function show(){ render(false); if (!scr) newScramble(); }
  // get the solver and the first CLL/EG scramble ready in the background before Solve is opened
  function warm(){ if (P2) X.AutoSolve.ready(() => { if (sMethod!=='any' && !isComp() && !scr) hunt(); }); else { X.Scr.start(); setTimeout(prefetch, 500); } }
  return { show, warm, leave, cst, render: ()=>render(false), stats: ()=>{ renderMFilt(); renderTrend(); }, busy: ()=> state!=='idle' && state!=='stopped' };
}

