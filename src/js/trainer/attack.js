// ---- alg attack: every alg in the picked sets, back to back, on one clock ----
let atkList=[], atkShuf=false;
const fmtA = v => fmtTime(v*1000);
function atkPool(){ let l=CASES.filter(c=>tG.has(c.g)&&tSel.has(c.set)); l=l.filter(c=>stPass(c.id,tStatus)); return l; }
const atkGroups = l => [...new Set(l.map(c=>c.g))];
const atkKey = l => atkGroups(l).join('+')+'|'+[...new Set(l.map(c=>c.set))].join('+')+'|'+l.length;
function atkSetup(){ const l=atkPool(), box=$('#tScr').closest('.scrbox'), th=$('#tHold'); $('#tScrLabel').textContent='Attack'; $('#tNext').textContent='Shuffle the order'; tModeNote(); $('#tModeNote').textContent='Attack uses the sets and statuses picked above.';
  if(!l.length){ tCase=null; atkList=[]; box.classList.remove('keep'); th.hidden=true; $('#tScr').innerHTML='<span class="loading">No cases match. Pick more sets, or change Cases to include in Options.</span>'; if(tState==='idle') $('#tHint').textContent='Nothing to time yet. Check Options.'; renderAtk(); return; }
  atkList=l.slice(); if(atkShuf) for(let i=atkList.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [atkList[i],atkList[j]]=[atkList[j],atkList[i]]; }
  tCase=atkList[0]; box.classList.add('keep'); if(tState==='idle') $('#tHint').textContent=HINTS.idle;
  $('#tScr').textContent=`${atkGroups(l).map(gLab).join(', ')} · ${l.length} alg${l.length===1?'':'s'}`;
  th.hidden=false; th.innerHTML=`<span class="atknote">Start the timer, do every alg below in order, then stop.</span><span class="atklist${atkList.length<=24?' short':''}" style="--rows:${Math.ceil(atkList.length/2)}">${atkList.map(c=>`<span><b>${esc(atkGroups(l).length>1 ? c.full : (c.name||c.full))}</b><code>${algHTML(pickMy(c))}</code></span>`).join('')}</span>`; renderAtk(); }
function atkStop(ms){ const l=atkPool(), key=atkKey(l), a=D.atk[key]||(D.atk[key]=[]); a.push([+(ms/1000).toFixed(2), l.length, Math.round(Date.now()/1000)]); if(a.length>50) a.shift(); { const now = Date.now(); for (const c of l) (D.rev = D.rev || {})[c.id] = now; } touchDay(); save(); renderAtk(true); $('#tResult').scrollIntoView({block:'nearest'}); }
function renderAtk(fresh){ const box=$('#tResult'), l=atkPool(), a=l.length ? (D.atk[atkKey(l)]||[]) : []; if(!a.length){ box.hidden=true; return; } box.hidden=false;
  const last=a[a.length-1], before=a.slice(0,-1).map(x=>x[0]), best=Math.min(...a.map(x=>x[0])), pb=fresh && before.length && last[0]<Math.min(...before);
  box.innerHTML=`<div class="rhead"><h3>${esc(atkGroups(l).map(gLab).join(', '))} attack</h3>${pb?'<span class="tag pb">New best</span>':''}</div>
    <div class="rtime"><span class="rbig">${fmtA(last[0])}</span><span class="stats">${last[1]} algs · ${(last[0]/last[1]).toFixed(2)}s each · best ${fmtA(best)}</span></div>
    <div class="hist">${a.slice(-5).reverse().map(x=>`<div><span>${new Date(x[2]*1000).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span><span class="mono">${fmtA(x[0])}</span></div>`).join('')}</div>
    <div class="ractions"><span class="stats">${a.length} attack${a.length===1?'':'s'} on this selection</span><button class="linkbtn ghost" data-atkdel="1">Delete the last one</button></div>`; }
$('#tResult').addEventListener('click', e=>{ if(!e.target.closest('[data-atkdel]') || tKind!=='atk') return; const l=atkPool(), key=atkKey(l), a=D.atk[key]; if(!a||!a.length) return; const was=a.pop(); if(!a.length) delete D.atk[key]; save(); renderAtk();
  Toast.show(`Deleted ${fmtA(was[0])}`, ()=>{ const b=D.atk[key]||(D.atk[key]=[]); b.push(was); b.sort((x,y)=>x[2]-y[2]); save(); if(tKind==='atk') renderAtk(); }); });
