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
        <div class="rtime"><span class="rbig">${showT(e)}</span><span class="stats">case avg ${a?a.toFixed(2)+'s':'–'}</span></div>
        ${e.sm ? `<div class="rparts"><span><i>Recognition</i><b>${tKind==='alg' && e.k ? '–' : fmtT(e.sm.r)}</b></span><span><i>Execution</i><b>${fmtT(e.sm.x)}</b></span><span><i>Turns</i><b>${e.sm.n}${e.sm.x > 0 ? ` <small style="font-family:var(--f-body);font-weight:500;color:var(--muted)">${(e.sm.n/(e.sm.x/1000)).toFixed(1)} TPS</small>` : ''}</b></span></div>${smAvgHTML(c)}` : tpsHTML}<div class="alg">${esc(tKind==='alg' && tPair && tPair.ak ? tPair.ak : algOf(c))}</div>${tKind==='alg' && tPair ? alsoBadge(c, tPair.ak) : ''}${noteHTML(c)}</div></div>
      <div class="ractions"><div class="seg sm" role="group" aria-label="Penalty">${['','+2','DNF'].map(p=>`<button aria-pressed="${e.pen===p}" data-pen="${p}">${p||'OK'}</button>`).join('')}</div><button class="linkbtn ghost" data-del="0">Delete</button></div>`; }
  $('#tHist').innerHTML=!tSess.length?'<p class="rec">No solves yet. Your last 8 show here.</p>':tSess.slice(0,8).map((x,i)=>`<div><span>${esc(x.c.full)}${x.k?' <span class="stats">· alg</span>':''}</span><span class="row" style="gap:10px"><span class="mono">${showT(x)}</span><button class="x sm" data-del="${i}" aria-label="Delete this solve">×</button></span></div>`).join('');
  const ok=tSess.filter(x=>x.pen!=='DNF').slice(0,12);
  if(!$('#v-timer').hidden) renderCaseStats();
  $('#tAvg').textContent = tSess.length ? `${tSess.length} solve${tSess.length>1?'s':''} · mean of last ${ok.length} (DNFs left out): ${ok.length?fmtT(ok.reduce((s,x)=>s+x.cur*1000,0)/ok.length):'–'}` : '';
  if(tKind==='atk') renderAtk();
}
