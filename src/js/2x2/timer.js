const tBox = $('#tBox');
const HINTS = {idle:'Hold, then let go to start', holding:HOLD_SAY, ready:'Let go to start · slide off to cancel', running:STOP_SAY, stopped:'Let go'};
function setTState(s){ tState=s; CubeLab.focusMode(s==='running', tBox); { const on = s==='running' && atkOn(), was = document.body.classList.contains('atkrun'); document.body.classList.toggle('atkrun', on); if (on && !was){ const l = $('#tHold .atklist'); if (l) l.scrollTop = 0; } } ['holding','ready','running'].forEach(k=>tBox.classList.toggle(k, s===k)); $('#tHint').textContent = s==='idle' && !tCase ? 'Nothing to time yet. Check Options.' : s==='running' && atkOn() ? 'Tap here or press any key to stop' : HINTS[s]; }
function holdStart(){ if(tState!=='idle'||!tCase||tTyping()) return; setTState('holding'); $('#tTime').textContent='0.00'; clearTimeout(tHoldT); tHoldT=setTimeout(()=>{ if(tState==='holding') setTState('ready'); }, 300); }
function stopTimer(msIn){ if(tState!=='running') return false; cancelAnimationFrame(tRaf); const ms = typeof msIn==='number' ? Math.max(10, Math.round(msIn/10)*10) : Math.floor((performance.now()-tStart)/10)*10; $('#tTime').textContent=fmtT(ms); setTState('stopped');
  if(tPrac!=='algs'){ fsStop(ms); return true; }
  if(tKind==='atk'){ atkStop(ms); return true; }
  touchDay();
  const c=tCase, v=+(ms/1000).toFixed(2), k=tKind==='alg'?'a':'', ak=(k && tPair && tPair.ak) || algOf(c); addT(c.id, v, k, ak);
  const cs=D.cstat[c.id]||(D.cstat[c.id]={n:0,d:0}); cs.n++; cs.t=Math.round(Date.now()/1000); pushRes(c.id, 0);
  if(tMode==='daily' && !tFocus){ const d=ensureDaily(); if(d.ids.includes(c.id) && !d.done.includes(c.id)) d.done.push(c.id); setTimeout(tSummary); }
  save();
  tSess.unshift({c, base:v, pen:'', cur:v, k, ak, mv: k && tPair ? moveCount(tPair.alg) : 0}); keepSess(); save(); renderTRes(); newScramble(); return true; }
function renderTRes(){
  if(tPrac!=='algs') return renderFsRes();
  const e=tKind==='atk'?null:tSess[0];
  if(!e) $('#tResult').hidden=true;
  else { const c=e.c, a=avg(c.id); $('#tResult').hidden=false;
    const tps = e.k && e.mv && e.pen!=='DNF' && e.cur>0 ? e.mv/e.cur : null;
    const tpsHTML = tps===null ? '' : `<div class="tpsrow"><span><b style="color:var(--ink);font-size:15px">${tps.toFixed(1)} TPS</b> · ${e.mv} moves</span><span>Pro ≈ ${PRO_TPS}</span></div><div class="tpsbar" aria-hidden="true"><i style="width:${Math.min(100,tps/PRO_TPS*100).toFixed(0)}%;background:${tpsColor(tps)}"></i></div>`;
    const st=status(c.id);
    $('#tResult').innerHTML=`<div class="result">${diagBtn(c,{tag:false})}<div>
        <div class="rhead"><h3>${c.full}</h3><button class="status ${st}" data-rst="${c.id}" aria-label="Status for ${c.full}: ${st}. Tap to change">${st}</button></div>${suggBox(c)}
        <div class="rtime"><span class="rbig">${showT(e)}</span>${a?`<span class="stats">Case avg ${a.toFixed(2)} over ${Math.min(12, D.times[c.id].length)}</span>`:''}</div>${caseBest(e)?'<span class="pbmsg">New best for this case!</span>':''}
        ${tpsHTML}<div class="alg">${esc(e.ak || algOf(c))}</div>${alsoBadge(c, e.ak)}${noteHTML(c)}</div></div>
      <div class="ractions"><div class="rgroup"><div class="seg sm" role="group" aria-label="Penalty">${['','+2','DNF'].map(p=>`<button aria-pressed="${e.pen===p}" data-pen="${p}">${p||'OK'}</button>`).join('')}</div><button class="btn alt sm" data-v3="${c.id}">Turn in 3D</button></div><button class="linkbtn ghost" data-del="0">Delete</button></div>`; }
  renderRecent();
  if(!$('#v-timer').hidden) renderCaseStats();
  if(tKind==='atk') renderAtk();
}
