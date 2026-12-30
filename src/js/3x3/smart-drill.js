// ---- smart cube in the Drill (Algs): once the case is on your cube, your first turn starts the clock and finishing the case stops it.
// The wait between the case appearing and that first turn is your recognition, kept apart from the time. ----
let dr = null;
const SM_GOALS = ['cpls','tsle','full','oll','f2l','f2l3','wv','eo','cp','cmll','cmo'];
// which way of holding the cube shows this case (null if none): the alg must finish it from there, and it isn't finished already
function smCaseRot(st, c, alg){ if (!SM_GOALS.includes(c.goal) && !c.goal.startsWith('zf')) return null;
  for (const r of Cube.ROTS){ const t = recolor(r ? Cube.apply(st, r) : st); if (!GOAL[c.goal](t) && preFor(t, alg, c.goal)!==null) return r; } return null; }
// the cube exactly as the setup (or scramble) leaves it, held any way: the case can be on the cube a U turn before the setup ends
function smSetupState(){ const txt = tKind==='alg' && tPair ? tPair.setup : ($('#tScr').textContent || ''); try { const s = Cube.apply(S0, txt); return s ? recolor(s).join('') : null; } catch(e){ return null; } }
const smOnSetup = (st, want) => !!want && Cube.ROTS.some(r => recolor(r ? Cube.apply(st, r) : st).join('') === want);
const smGoalDone = (st, c, r) => c.goal==='full' ? SC.solvedAny(st) : GOAL[c.goal](recolor(r ? Cube.apply(st, r) : st));
function tCubeShow(){ tEntryShow(); const el = $('#tCube'); if (!el) return; const on = SC.supported() && tPrac==='algs' && tKind!=='atk' && !tTyping() && (SC.connected || D.prefs.entry==='cube' || !D.prefs.scHide); el.hidden = !on; if (on) SC.render(); tCubeMsg(); if (tState==='idle' && tCase) $('#tHint').textContent = on && SC.connected ? 'Or hold, then let go to time it by hand' : HINTS.idle; }
function tCubeMsg(){ const m = $('#tCubeMsg'); if (!m) return; const c = tCase;
  m.textContent = !SC.connected ? '' : !SC.known ? "Tap It's solved once the cube is solved." : c && !SM_GOALS.includes(c.goal) ? "The smart cube can't time this set yet. Use the timer."
    : dr && dr.ph==='recog' ? 'The case is on your cube. Your first turn starts the clock.' : dr && dr.ph==='exec' ? 'It stops when the case is done (or tap to stop).'
    : !tReady || !c ? '' : `${tKind==='alg' ? 'Do the setup' : 'Do the scramble'} on your cube, from solved, yellow on top and green in front. Your first turn after that starts the clock.`; }
SC.host('tCube', ()=>'<p class="stats cbmsg" id="tCubeMsg" aria-live="polite"></p>', ()=>tCubeMsg(), ()=>{ D.prefs.scHide = true; shareSet('scHide'); tCubeShow(); });
CubeLab.smartCube = SC;   // for the tests: the connected cube's state
CubeLab.cube3 = {apply:(s, a)=>Cube.apply(s, a), solved:()=>S0.slice()};   // for the tests' pretend cube
SC.on((t, a)=>{
  if (t==='conn'){ dr = null; tCubeShow(); return; }
  if ($('#v-timer').hidden || tPrac!=='algs' || tKind==='atk' || !tCase || !SC.connected) return;
  const st = SC.state, c = tCase; if (!st){ tCubeMsg(); return; }
  // the case is set up: the first turn starts the clock
  if (dr && dr.ph==='recog' && tState==='idle' && t==='move'){
    // until the cube matches the setup exactly, a turn that keeps the case showing (the setup's last U, or both halves of a U2) is still setting up: recognition starts after it
    if (!dr.set){ const r2 = smCaseRot(st, c, tKind==='alg' && tPair ? tPair.alg : algOf(c)); if (r2!==null){ dr.rot = r2; dr.t0 = a.t; dr.set = smOnSetup(st, dr.want); tCubeMsg(); return; } }
    dr.ph = 'exec'; dr.tx = a.t; dr.cx = a.ct; dr.moves.push(a.m); tStart = a.t; setTState('running'); $('#tResult').hidden = true; cancelAnimationFrame(tRaf); tick();
    if (smGoalDone(st, c, dr.rot)) stopTimer(30, {r: dr.tx - dr.t0, x: 30, n: 1}); else tCubeMsg(); return; }
  if (dr && tState==='running'){ if (t!=='move') return; dr.moves.push(a.m);
    if (smGoalDone(st, c, dr.rot)){ const turns = dr.moves.reduce((o,m)=>{ const p = o[o.length-1]; if (p && p===m && !m.endsWith('2')) o[o.length-1] = m[0]+'2'; else o.push(m); return o; }, []).length;
      // the cube's own clock when it has one (steadier than Bluetooth), else when the turns arrived here
      const r = dr.tx - dr.t0, x = typeof a.ct==='number' && typeof dr.cx==='number' && a.ct >= dr.cx ? a.ct - dr.cx : a.t - dr.tx; stopTimer(x, {r, x, n:turns}); }
    else tCubeMsg(); return; }
  if ((tState!=='idle' && tState!=='stopped') || !tReady || tTyping()) return;
  if (tState==='stopped') setTState('idle');
  const alg = tKind==='alg' && tPair ? tPair.alg : algOf(c), rot = smCaseRot(st, c, alg);
  dr = rot!==null ? {ph:'recog', rot, t0: t==='move' ? a.t : performance.now(), moves:[]} : null;
  if (dr){ dr.want = smSetupState(); dr.set = !dr.want || smOnSetup(st, dr.want); }
  tBox.classList.toggle('ready', !!dr); if (dr){ $('#tTime').textContent = '0.00'; $('#tHint').textContent = 'Your first turn starts the clock'; }
  tCubeMsg(); });

