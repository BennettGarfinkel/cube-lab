// ---- times in the case timer: adding, penalties, deleting ----
const fmtT = ms => (ms/1000).toFixed(2);
// Attack: the alg list fills the screen while the clock runs. It scrolls, and touching it doesn't stop the timer.
const atkOn = () => tKind==='atk' && tPrac==='algs';
function tick(){ $('#tTime').textContent=fmtT(performance.now()-tStart); tRaf=requestAnimationFrame(tick); }
function holdEnd(){ clearTimeout(tHoldT); if(tState==='ready'){ tStart=performance.now(); setTState('running'); $('#tResult').hidden=true; tick(); } else if(tState==='holding'||tState==='stopped') setTState('idle'); }
// Scramble and Alg only times go into the same list, so a case has one average. Alg only times also stay in atimes.
function addT(id,v,k,ak){ const t=D.times[id]||(D.times[id]=[]); t.push(v); if(t.length>50) t.shift();
  addAlgT(id, ak, v); }
function removeVal(id,v,k,ak){ { const a=D.times[id]; if(a){ const i=a.lastIndexOf(v); if(i>=0) a.splice(i,1); } }
  const b=ak&&D.algt[id]&&D.algt[id][ak]; if(b){ const j=b.lastIndexOf(v); if(j>=0) b.splice(j,1); if(!b.length){ delete D.algt[id][ak]; if(!Object.keys(D.algt[id]).length) delete D.algt[id]; } } }
function addAlgT(id,ak,v){ if(!ak) return; const m=D.algt[id]||(D.algt[id]={}); (m[ak]=m[ak]||[]).push(v); if(m[ak].length>30) m[ak].shift(); }
function setPen(e,p){ { const cs=D.cstat[e.c.id]||(D.cstat[e.c.id]={n:1,d:0}); if(e.pen==='DNF' && p!=='DNF') cs.d=Math.max(0,cs.d-1); if(e.pen!=='DNF' && p==='DNF') cs.d++; if((e.pen==='DNF')!==(p==='DNF')) setRes(e.c.id, resK(e), p==='DNF'); }
  if(e.pen!=='DNF') removeVal(e.c.id,e.cur,e.k,e.ak); e.pen=p;
  if(p!=='DNF'){ e.cur=+(e.base+(p==='+2'?2:0)).toFixed(2); addT(e.c.id, e.cur, e.k, e.ak); } keepSess(); save(); renderTRes(); }
function delSolve(e){ if(!e) return; const rk=resK(e); dropRes(e.c.id, rk); const cs=D.cstat[e.c.id]; if(cs){ cs.n=Math.max(0,cs.n-1); if(e.pen==='DNF') cs.d=Math.max(0,cs.d-1); } if(e.pen!=='DNF') removeVal(e.c.id,e.cur,e.k,e.ak); const at=tSess.indexOf(e); tSess.splice(at,1); keepSess(); save(); renderTRes();
  Toast.show(`Deleted ${e.c.full} · ${showT(e)}`, ()=>{ tSess.splice(Math.min(at,tSess.length),0,e); if(e.pen!=='DNF') addT(e.c.id, e.cur, e.k, e.ak);
    { const c2=D.cstat[e.c.id]||(D.cstat[e.c.id]={n:0,d:0}); c2.n++; if(e.pen==='DNF') c2.d++; insRes(e.c.id, rk, e.pen==='DNF'); } keepSess(); save(); renderTRes(); }); }
// the last time beat every other one saved for its case
const caseBest = e => { const t=(D.times[e.c.id]||[]).slice(), i=t.lastIndexOf(e.cur); if(e.pen==='DNF' || i<0) return false; t.splice(i,1); return t.length>0 && e.cur<=Math.min(...t); };
function renderRecent(){ const n=tSess.length;
  $('#tHist').innerHTML = !n ? '<p class="rec">No solves yet. Your last 8 show here.</p>' : tSess.slice(0,8).map((x,i)=>recentRow(n-i, showT(x), esc(x.c.full)+(x.k?' · alg':''), `data-del="${i}"`)).join('');
  $('#tAvg').textContent = recentSum(tSess.filter(x=>x.pen!=='DNF').map(x=>x.cur)); }
const showT = e => e.pen==='DNF' ? `DNF (${fmtT(e.base*1000)})` : fmtT(e.cur*1000)+(e.pen==='+2'?'+':'');
