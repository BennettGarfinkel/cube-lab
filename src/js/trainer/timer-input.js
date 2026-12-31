$('#tHist').addEventListener('click', e=>{ const d=e.target.closest('[data-del]'); if(d) delSolve(tSess[+d.dataset.del]); });
let tStopAt=-1e9; const stopNow = () => { if(!stopTimer()) return false; tStopAt=performance.now(); return true; };
tBox.addEventListener('pointerdown', e=>{ e.preventDefault(); if(stopNow()) return; try{ tBox.setPointerCapture(e.pointerId); }catch(_){} holdStart(); });
tBox.addEventListener('pointerup', holdEnd);
// changed your mind while holding: slide off the timer, press Esc, or tap Cancel, and it won't start
function cancelHold(){ if(tState!=='holding' && tState!=='ready') return false; clearTimeout(tHoldT); setTState('idle'); return true; }
tBox.addEventListener('pointermove', e=>{ if(tState!=='holding' && tState!=='ready') return; const r=tBox.getBoundingClientRect(), m=6; if(e.clientX<r.left-m || e.clientX>r.right+m || e.clientY<r.top-m || e.clientY>r.bottom+m) cancelHold(); });
tBox.querySelector('.tcancel').addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); cancelHold(); });
tBox.addEventListener('pointercancel', ()=>{ clearTimeout(tHoldT); if(tState!=='running') setTState('idle'); });
{ const drop = () => { if (tState==='holding'||tState==='ready'){ clearTimeout(tHoldT); setTState('idle'); } };
  window.addEventListener('blur', drop); document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='hidden') drop(); }); }
// Type (Settings → How to record times): a box takes the place of the timer
function tTyping(){ return D.prefs.entry==='type'; }
function tEntryShow(){ const ty = tTyping(); $('#tTypeBox').hidden = !ty; tBox.hidden = ty; }
const tTypeIn = $('#tTypeIn,#tTypeIn3'), tTypeGo = () => caseTyped({input:tTypeIn, msg:$('#tTypeMsg'), ready:()=>!!tCase && tReady && (tState==='idle' || tState==='stopped'), pens:()=>tPrac==='algs' && tKind!=='atk',
  add:(ms, pen)=>{ tState = 'running'; $('#tResult').hidden = true; stopTimer(ms); setTState('idle'); if (pen && tSess[0]) setPen(tSess[0], pen); }});
$('#tTypeGo').addEventListener('click', tTypeGo);
tTypeIn.addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); tTypeGo(); } });
tBox.addEventListener('contextmenu', e=>e.preventDefault());
// while the timer runs the rest of the page is hidden, so a tap anywhere stops it
document.addEventListener('pointerdown', e=>{ if(tState!=='running' || $('#v-timer').hidden || tBox.contains(e.target) || (atkOn() && e.target.closest && e.target.closest('.scrbox'))) return; e.preventDefault(); CubeLab.eatClick(); stopNow(); if(tState==='stopped') setTState('idle'); });
const timerKeys = e => !$('#v-timer').hidden && $('#sheet').hidden && keyFree(e);
document.addEventListener('keydown', e=>{
  if(e.key==='Escape' && !$('#sheet').hidden){ Viewer.close(); return; }
  if(!timerKeys(e)) return;
  if(e.key==='Escape' && cancelHold()){ e.preventDefault(); return; }
  if(tState==='running'){ e.preventDefault(); stopNow(); return; }
  if(e.code==='Space'){ e.preventDefault(); const a=document.activeElement; if(a && a!==document.body && a.blur) a.blur(); if(!e.repeat) holdStart(); return; }
  // shortcuts: N new scramble, 1/2/3 OK/+2/DNF on the last solve, Backspace deletes it
  if((tState!=='idle' && tState!=='stopped') || !afterStop(tStopAt) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if(tState==='stopped') setTState('idle');
  const k=e.key.toLowerCase();
  // N and delete work in every mode (Algs, Attack, First side, Cross, F2L); penalties are for Algs solves only
  if(k==='n' && (tPrac!=='algs' || tKind!=='atk')){ e.preventDefault(); newScramble(); return; }
  if(tKind==='atk' || tPrac!=='algs'){ if(isDel(e)){ e.preventDefault(); const b=$('#tResult').hidden ? null : $('#tResult [data-pdel], #tResult [data-atkdel]'); if(b) b.click(); else if(tPrac!=='algs') PC.dropLast(); } return; }
  if(['1','2','3'].includes(k) && tSess[0]){ e.preventDefault(); setPen(tSess[0], ['','+2','DNF'][+k-1]); }
  else if(isDel(e) && tSess[0]){ e.preventDefault(); delSolve(tSess[0]); }
});
// flashcard keys: space shows the answer, then 1 = missed, 2 = got it
document.addEventListener('keydown', e=>{ if($('#v-cards').hidden || cardMode==='pick' || !$('#sheet').hidden || e.target.matches('input, select, textarea') || !cardCur || e.ctrlKey || e.metaKey || e.altKey) return;
  if(e.code==='Space' && !cardShown){ e.preventDefault(); if(!e.repeat) revealCard(); return; }
  if(cardShown && !e.repeat && (e.key==='1' || e.key==='2')){ const b=$('#cardStage [data-g="'+(e.key==='1'?'m':'h')+'"]'); if(b){ e.preventDefault(); b.click(); } } });
document.addEventListener('keyup', e=>{ if(!timerKeys(e)) return; if(e.code==='Space') e.preventDefault(); if(tState==='stopped') setTState('idle'); else if(e.code==='Space') holdEnd(); });
