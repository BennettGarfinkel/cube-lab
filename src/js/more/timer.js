// ---- timer: idle → (armed → inspecting →) holding → ready → running → stopped → idle ----
const box = $('#mBox'), typing = () => D.prefs.entry==='type';
let state = 'idle', inInsp = false, t0 = 0, raf = 0, holdT = 0, inspT0 = 0, inspRaf = 0, pbNote = '', pen = 0;
const HINT = { armed:'Let go to start inspection', inspecting:'Hold until green, then let go', holding:HOLD_SAY, ready:'Let go to start · slide off to cancel', running:STOP_SAY, stopped:'Let go' };
let stopAt = -1e9;
function setS(s){ if (s==='stopped' && state!=='stopped') stopAt = performance.now(); state = s; CubeLab.focusMode(s==='running' || (inInsp && ['inspecting','holding','ready'].includes(s)), box);
  ['holding','ready','running'].forEach(k=>box.classList.toggle(k, s===k)); box.classList.toggle('insp', inInsp && s!=='running'); if (s!=='running') $('#mTime').classList.remove('hidet');
  $('#mHint').textContent = s==='idle' ? (!scr ? (rel() && relList().length < 2 ? 'Add puzzles to start' : 'Waiting for a scramble') : inspOn() ? (KEYS() ? 'Tap or press space to start inspection' : 'Tap to start inspection') : blind() ? 'Hold, then let go to start. Memo counts.' : 'Hold, then let go to start')
    : s==='running' && relSplit() ? lapHint() : s==='running' && memoOn() ? 'Memo. Tap when your blindfold is on' : (HINT[s]||'');
  $('#mCancelRow').hidden = !(inInsp && s!=='running'); }
let actx = null, call8 = false, call12 = false; const alertsOn = () => isComp() || (!!D.prefs.insp && D.prefs.alerts!==false);
function primeAudio(){ if (!alertsOn()) return; try { actx = actx || new (window.AudioContext||window.webkitAudioContext)(); if (actx.state==='suspended') actx.resume(); } catch(e){ actx = null; } }
function beep(n){ if (!alertsOn()) return;
  try { if (actx){ const t = actx.currentTime; for (let i=0;i<n;i++){ const o = actx.createOscillator(), g = actx.createGain(), at = t + i*.2; o.frequency.value = 880; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.25, at+.01); g.gain.exponentialRampToValueAtTime(.0001, at+.13); o.connect(g); g.connect(actx.destination); o.start(at); o.stop(at+.14); } } } catch(e){}
  try { if (navigator.vibrate) navigator.vibrate(n===1 ? 120 : [100,80,100]); } catch(e){} }
function cancelInsp(){ if (!inInsp && state!=='armed') return; clearTimeout(holdT); cancelAnimationFrame(inspRaf); inInsp = false; $('#mTime').textContent = '0.00'; setS('idle'); }
function inspTick(){ if (!inInsp) return; const el = (performance.now()-inspT0)/1000;
  $('#mTime').textContent = el < 15 ? String(Math.ceil(15-el)) : el < 17 ? '+2' : 'DNF';
  if (el >= 8 && !call8){ call8 = true; beep(1); if (state==='inspecting') $('#mHint').textContent = '8 seconds'; }
  if (el >= 12 && !call12){ call12 = true; beep(2); if (state==='inspecting') $('#mHint').textContent = '12 seconds'; }
  if (el >= 17){ inInsp = false; clearTimeout(holdT); add(0, 2); return; }
  inspRaf = requestAnimationFrame(inspTick); }
function holdBegin(){ setS('holding'); if (!inInsp) $('#mTime').textContent = '0.00'; clearTimeout(holdT); holdT = setTimeout(()=>{ if (state==='holding') setS('ready'); }, 300); }
function press(){ if (state==='running'){ tap(); return; }
  if (typing()) return;
  if (state==='idle'){ if (!scr) return; if (inspOn()) setS('armed'); else holdBegin(); return; }
  if (state==='inspecting') holdBegin(); }
function release(){ clearTimeout(holdT);
  if (state==='armed'){ inInsp = true; call8 = call12 = false; primeAudio(); inspT0 = performance.now(); setS('inspecting'); $('#mLast').hidden = true; cancelAnimationFrame(inspRaf); inspTick(); }
  else if (state==='holding') setS(inInsp ? 'inspecting' : 'idle');
  else if (state==='ready') go();
  else if (state==='stopped') setS('idle'); }
function go(){ const now = performance.now(); pen = 0;
  if (inInsp){ const el = now - inspT0; pen = el > 17000 ? 2 : el > 15000 ? 1 : 0; inInsp = false; cancelAnimationFrame(inspRaf); }
  t0 = now; memo = 0; laps = []; setS('running'); $('#mLast').hidden = true;
  if (D.prefs.hideT){ const t = $('#mTime'); t.classList.add('hidet'); t.textContent = memoOn() ? 'Memo' : 'Solving'; return; }
  const tick = () => { $('#mTime').textContent = fmt(performance.now()-t0); raf = requestAnimationFrame(tick); }; tick(); }
// blind, with the memo split on: the first tap ends memo, the next one ends the solve (a double tap within half a second counts once)
let memo = 0;
// a relay with splits on: each tap ends one puzzle, in the order shown, and the last one ends the relay
let laps = [];
function splitOn(){ return D.prefs.entry==='split' && D.ev in STEPS; }
const lapParts = t => rel() ? relParts(t) : stepsNow().map(name => ({name}));
const tapFlash = () => { const t = $('#mTime'); t.classList.add('tap'); setTimeout(() => t.classList.remove('tap'), 120); };
const lapHint = () => { const ps = lapParts(scr), i = laps.length; return `${ps[i].name}, ${i+1} of ${ps.length}. ` + (i ? `${ps[i-1].name} took ${fmt(laps[i-1] - (laps[i-2] || 0))}` : 'Tap when it\'s done'); };
function tap(){ if (relSplit()){ const el = Math.floor((performance.now()-t0)/10)*10; if (el - (laps[laps.length-1] || 0) < 500) return; laps.push(el); if (laps.length===lapParts(scr).length) stop(); else { $('#mHint').textContent = lapHint(); tapFlash(); } return; }
  if (!memoOn()){ stop(); return; } const el = performance.now()-t0;
  if (memo){ if (el - memo > 500) stop(); return; }
  if (el < 500) return; memo = Math.floor(el/10)*10; $('#mHint').textContent = `Memo ${fmt(memo)}. Tap when you're done`; if (D.prefs.hideT) $('#mTime').textContent = 'Solving'; tapFlash(); }
function stop(){ if (state!=='running') return; cancelAnimationFrame(raf); $('#mTime').classList.remove('hidet'); const ms = Math.floor((performance.now()-t0)/10)*10; setS('stopped'); const done = relSplit() && laps.length===lapParts(scr).length; if (done) laps[laps.length-1] = ms; add(ms, pen, done ? laps : memo); memo = 0; laps = []; }
function cancelHold(){ if (state!=='holding' && state!=='ready') return false; clearTimeout(holdT); setS(inInsp ? 'inspecting' : 'idle'); return true; }

