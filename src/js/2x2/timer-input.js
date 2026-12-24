$('#tResult').addEventListener('click', e=>{ const rs=e.target.closest('[data-rst]'); if(rs){ const id=rs.dataset.rst, nx=NEXT_ST[status(id)]; D.status[id]=nx; stChanged(id); save(); rs.className='status '+nx; rs.textContent=nx; rs.setAttribute('aria-label',`Status for ${BYID[id].full}: ${nx}. Tap to change`); renderProgress(); return; } const p=e.target.closest('[data-pen]'); if(p){ setPen(tSess[0],p.dataset.pen); return; } if(e.target.closest('[data-del]')) delSolve(tSess[0]); });
$('#tHist').addEventListener('click', e=>{ const d=e.target.closest('[data-del]'); if(d) delSolve(tSess[+d.dataset.del]); });
tBox.addEventListener('pointerdown', e=>{ e.preventDefault(); if(stopTimer()) return; try{ tBox.setPointerCapture(e.pointerId); }catch(_){} holdStart(); });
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
const tTypeIn = $('#tTypeIn'), tTypeGo = () => caseTyped({input:tTypeIn, msg:$('#tTypeMsg'), ready:()=>!!tCase && (tState==='idle' || tState==='stopped'), pens:()=>tPrac==='algs' && tKind!=='atk',
  add:(ms, pen)=>{ tState = 'running'; $('#tResult').hidden = true; stopTimer(ms); setTState('idle'); if (pen && tSess[0]) setPen(tSess[0], pen); }});
$('#tTypeGo').addEventListener('click', tTypeGo);
tTypeIn.addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); tTypeGo(); } });
tBox.addEventListener('contextmenu', e=>e.preventDefault());
// while the timer runs the rest of the page is hidden, so a tap anywhere stops it
document.addEventListener('pointerdown', e=>{ if(tState!=='running' || $('#v-timer').hidden || tBox.contains(e.target) || (atkOn() && e.target.closest && e.target.closest('.scrbox'))) return; e.preventDefault(); CubeLab.eatClick(); stopTimer(); if(tState==='stopped') setTState('idle'); });
const timerKeys = e => !$('#v-timer').hidden && $('#sheet').hidden && !e.target.matches('input:not([type=checkbox]), select, textarea');
document.addEventListener('keydown', e=>{
  if(e.key==='Escape' && !$('#sheet').hidden){ Viewer.close(); return; }
  if(!timerKeys(e)) return;
  if(e.key==='Escape' && cancelHold()){ e.preventDefault(); return; }
  if(tState==='running'){ e.preventDefault(); stopTimer(); return; }
  if(e.code==='Space'){ e.preventDefault(); const a=document.activeElement; if(a && a!==document.body && a.blur) a.blur(); if(!e.repeat) holdStart(); return; }
  // shortcuts: N new scramble, 1/2/3 OK/+2/DNF on the last solve, Backspace deletes it
  if(tState!=='idle' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k=e.key.toLowerCase();
  // N works in every mode (Algs, First side, Cross, F2L); penalties and delete are for Algs solves only
  if(k==='n' && (tPrac!=='algs' || tKind!=='atk')){ e.preventDefault(); newScramble(); return; }
  if(tKind==='atk' || tPrac!=='algs') return;
  if(['1','2','3'].includes(k) && tSess[0]){ e.preventDefault(); setPen(tSess[0], ['','+2','DNF'][+k-1]); }
  else if((k==='backspace'||k==='delete') && tSess[0]){ e.preventDefault(); delSolve(tSess[0]); }
});
// flashcard keys: space shows the answer, then 1 = missed, 2 = got it
document.addEventListener('keydown', e=>{ if($('#v-cards').hidden || !$('#sheet').hidden || e.target.matches('input, select, textarea') || !cardCur || e.ctrlKey || e.metaKey || e.altKey) return;
  if(e.code==='Space' && !cardShown){ e.preventDefault(); if(!e.repeat) revealCard(); return; }
  if(cardShown && !e.repeat && (e.key==='1' || e.key==='2')){ const b=$('#cardStage [data-g="'+(e.key==='1'?'m':'h')+'"]'); if(b){ e.preventDefault(); b.click(); } } });
document.addEventListener('keyup', e=>{ if(!timerKeys(e)) return; if(e.code==='Space') e.preventDefault(); if(tState==='stopped') setTState('idle'); else if(e.code==='Space') holdEnd(); });
