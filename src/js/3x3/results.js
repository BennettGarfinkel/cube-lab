// your smart cube averages for a case: recognition and execution over the last 12
function smAvgHTML(c){ const l = (D.srec && D.srec[c.id] || []).slice(-12); if (l.length < 2) return '';
  const m = i => l.reduce((a,x)=>a+x[i],0)/l.length; return `<p class="stats" style="margin:0">Smart cube average of ${l.length}: recognition ${m(0).toFixed(2)}, execution ${m(1).toFixed(2)}</p>`; }
function renderTRes(){
  if(tPrac!=='algs') return renderPracRes();
  const e=tKind==='atk'?null:tSess[0];
  if(!e) $('#tResult').hidden=true;
  else { const c=e.c, a=avg(c.id); $('#tResult').hidden=false;
    const tps = e.k && e.mv && e.pen!=='DNF' && e.cur>0 ? e.mv/e.cur : null;
    const tpsHTML = tps===null ? '' : `<div class="tpsrow"><span><b style="color:var(--ink);font-size:15px">${tps.toFixed(1)} TPS</b> · ${e.mv} moves</span><span>Pro ≈ ${PRO_TPS}</span></div><div class="tpsbar" aria-hidden="true"><i style="width:${Math.min(100,tps/PRO_TPS*100).toFixed(0)}%;background:${tpsColor(tps)}"></i></div>`;
    const st=status(c.id);
    $('#tResult').innerHTML=`<div class="result">${diagBtn(c,{tag:false})}<div>
        <div class="rhead"><h3>${esc(c.full)}</h3><button class="status ${st}" data-rst="${c.id}" aria-label="Status for ${esc(c.full)}: ${st}. Tap to change">${st}</button></div>${suggBox(c)}
        <div class="rtime"><span class="rbig">${showT(e)}</span>${a?`<span class="stats">Case avg ${a.toFixed(2)} over ${Math.min(12, D.times[c.id].length)}</span>`:''}</div>${caseBest(e)?'<span class="pbmsg">New best for this case!</span>':''}
        ${e.sm ? `<div class="rparts"><span><i>Recognition</i><b>${tKind==='alg' && e.k ? '–' : fmtT(e.sm.r)}</b></span><span><i>Execution</i><b>${fmtT(e.sm.x)}</b></span><span><i>Turns</i><b>${e.sm.n}${e.sm.x > 0 ? ` <small style="font-family:var(--f-body);font-weight:500;color:var(--muted)">${(e.sm.n/(e.sm.x/1000)).toFixed(1)} TPS</small>` : ''}</b></span></div>${smAvgHTML(c)}` : tpsHTML}<div class="alg">${esc(e.ak || algOf(c))}</div>${alsoBadge(c, e.ak)}${noteHTML(c)}</div></div>
      <div class="ractions"><div class="rgroup"><div class="seg sm" role="group" aria-label="Penalty">${['','+2','DNF'].map(p=>`<button aria-pressed="${e.pen===p}" data-pen="${p}">${p||'OK'}</button>`).join('')}</div><button class="btn alt sm" data-v3="${c.id}">Turn in 3D</button></div><button class="linkbtn ghost" data-del="0">Delete</button></div>`; }
  renderRecent();
  if(!$('#v-timer').hidden) renderCaseStats();
  if(tKind==='atk') renderAtk();
}
