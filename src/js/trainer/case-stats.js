// per-case stats table
const fillCsGroup = () => { const v = $('#csGroup').value; $('#csGroup').innerHTML = [['all','All sets'],...GROUPS.map(g=>[g,gLab(g)])].map(([v,l])=>`<option value="${v}">${l}</option>`).join(''); $('#csGroup').value = v; if (!$('#csGroup').value) $('#csGroup').value = 'all'; };
fillCsGroup();
if (D.prefs.csGroup){ $('#csGroup').value=D.prefs.csGroup; if(!$('#csGroup').value) $('#csGroup').selectedIndex=0; }
$('#csAll').checked = !!D.prefs.csAll;
let csSort = {k:'avg', dir:-1};
const CS_COLS = [['name','Case'],['avg','Avg'],['best','Best'],['n','Solves'],['dnf','DNF'],['rec','Recog'],['tps','TPS']];
function csRow(c){ const t=D.times[c.id]||[], cs=D.cstat[c.id], n=cs?cs.n:t.length;
  return {c, name:c.full, avg:avg(c.id), best:t.length?Math.min(...t):null, n:n||null, dnf: cs&&cs.n ? cs.d/cs.n : null, rec:recAvg(c.id), tps: tpsOf(c)}; }
function renderCaseStats(){ const g=$('#csGroup').value, all=$('#csAll').checked;
  let rows=(g==='all'?CASES:CASES.filter(c=>c.g===g)).map(csRow);
  { const tp=rows.map(r=>r.tps).filter(x=>x!==null), el=$('#csTps'); el.hidden=!tp.length;
    if(tp.length) el.innerHTML=`Your usual TPS: <b>${median(tp).toFixed(1)}</b> across ${tp.length} ${tp.length===1?'case':'cases'}${g==='all'?'':' in '+esc(gLab(g))}`; }
  if(!all) rows=rows.filter(r=>r.n||r.rec!==null||r.tps!==null);
  const {k,dir}=csSort;
  rows.sort((a,b)=>{ if(k==='name') return dir*(CASES.indexOf(a.c)-CASES.indexOf(b.c)); const x=a[k], y=b[k]; if(x===null&&y===null) return 0; if(x===null) return 1; if(y===null) return -1; return dir*(x-y); });
  const av=rows.map(r=>r.avg).filter(x=>x!==null), pa=av.length?av.reduce((a,b)=>a+b,0)/av.length:null;
  const head = `<thead><tr>${CS_COLS.map(([key,l])=>`<th scope="col" aria-sort="${csSort.k===key?(csSort.dir>0?'ascending':'descending'):'none'}"><button data-sort="${key}">${l}</button></th>`).join('')}</tr></thead>`;
  $('#csHint').hidden = !rows.length; if(!rows.length){ $('#csTable').innerHTML = `<tbody><tr><td colspan="7" class="mut" style="font-family:var(--f-body);text-align:left">No case times yet. Time some cases above.</td></tr></tbody>`; return; }
  const f=(v,d=2)=>v===null?'–':v.toFixed(d);
  $('#csTable').innerHTML = head + '<tbody>' + rows.map(r=>`<tr data-drill="${r.c.id}" tabindex="0" aria-label="Drill ${esc(r.name)}"><td>${needDot(r.c)}${esc(r.name)}</td><td class="${r.avg===null?'mut':pa&&r.avg>pa*1.25?'hot':''}">${f(r.avg)}</td><td class="${r.best===null?'mut':''}">${f(r.best)}</td><td class="${r.n?'':'mut'}">${r.n||'–'}</td><td class="${r.dnf===null?'mut':r.dnf>=.1?'hot':''}">${r.dnf===null?'–':Math.round(r.dnf*100)+'%'}</td><td class="${r.rec===null?'mut':''}">${f(r.rec)}</td><td class="${r.tps===null?'mut':''}">${f(r.tps,1)}</td></tr>`).join('') + '</tbody>'; }
$('#csTable').addEventListener('click', e=>{ const h=e.target.closest('[data-sort]'); if(h){ const k=h.dataset.sort; csSort = csSort.k===k ? {k, dir:-csSort.dir} : {k, dir: k==='name'?1:-1}; renderCaseStats(); return; }
  const r=e.target.closest('[data-drill]'); if(r) drillCase(r.dataset.drill); });
$('#csTable').addEventListener('keydown', e=>{ if(e.key!=='Enter' && e.key!==' ') return; const r=e.target.closest('[data-drill]'); if(!r) return; e.preventDefault(); drillCase(r.dataset.drill); });
// one case in the Case timer, whatever drill was open before (Cross or Attack would otherwise stay up)
function drillCase(id){ if(tState!=='idle' && tState!=='stopped') return; tFocus=id; if (tPrac!=='algs') setPrac('algs'); if (tKind==='atk'){ tKind = D.prefs.tKind = 'scr'; save(); renderTKind(); } renderTMode(); newScramble(); $('#v-timer').scrollIntoView({behavior:'smooth', block:'start'}); }
$('#csGroup').addEventListener('change', ()=>{ D.prefs.csGroup=$('#csGroup').value; save(); renderCaseStats(); });
$('#csAll').addEventListener('change', ()=>{ D.prefs.csAll=$('#csAll').checked; save(); renderCaseStats(); });
$('#tResult').addEventListener('click', e=>{ const rs=e.target.closest('[data-rst]'); if(rs){ const id=rs.dataset.rst, nx=NEXT_ST[status(id)]; D.status[id]=nx; stChanged(id); save(); rs.className='status '+nx; rs.textContent=nx; rs.setAttribute('aria-label',`Status for ${BYID[id].full}: ${nx}. Tap to change`); renderProgress(); return; } const p=e.target.closest('[data-pen]'); if(p){ setPen(tSess[0],p.dataset.pen); return; } if(e.target.closest('[data-del]')) delSolve(tSess[0]); });
