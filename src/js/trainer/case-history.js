// ---- a case page's time and recognition history ----
function ctimesHTML(c){ const t = D.times[c.id]||[]; if (!t.length) return '';
  return `<details class="ctimes"${ctOpen?' open':''}><summary>Your times <span class="stats">${t.length}</span></summary>
    <div class="ctlist">${t.map((v,i)=>[v,i]).reverse().map(([v,i])=>`<span class="ctime">${v.toFixed(2)}<button class="x sm" data-tdel="${i}" aria-label="Delete ${v.toFixed(2)} seconds">×</button></span>`).join('')}</div>
    <p class="stats">Newest first. DNFs aren't listed. Case avg uses your last 12.</p></details>`; }
function delCaseTime(c, i){ const t = D.times[c.id]; if (!t || i<0 || i>=t.length) return; const v = t[i]; t.splice(i,1); if (!t.length) delete D.times[c.id];
  const si = tSess.findIndex(e=>e.c.id===c.id && e.pen!=='DNF' && e.cur===v), se = si>=0 ? tSess.splice(si,1)[0] : null; if (se) keepSess();
  let ak = null, j = -1; const m = D.algt[c.id], pref = (se && se.ak) || algOf(c);
  if (m){ const keys = Object.keys(m).sort((a,b)=>(b===pref)-(a===pref)); for (const k of keys){ const x = m[k].lastIndexOf(v); if (x>=0){ ak = k; j = x; break; } }
    if (ak){ m[ak].splice(j,1); if (!m[ak].length) delete m[ak]; if (!Object.keys(m).length) delete D.algt[c.id]; } }
  const cs = D.cstat[c.id]; if (cs) cs.n = Math.max(0, cs.n-1);
  save(); renderCasePage();
  Toast.show(`Deleted ${v.toFixed(2)}s`, ()=>{ const a = D.times[c.id]||(D.times[c.id]=[]); a.splice(Math.min(i,a.length),0,v);
    if (ak){ const mm = D.algt[c.id]||(D.algt[c.id]={}), b = mm[ak]||(mm[ak]=[]); b.splice(Math.min(j,b.length),0,v); }
    if (cs) cs.n++; if (se){ tSess.splice(Math.min(si,tSess.length),0,se); keepSess(); }
    save(); if (caseId===c.id) renderCasePage(); }); }
// deleting here also stops the session's recent-cards list from removing the same time again
const unkeep = (list, id, v) => { const e = list.find(x=>x.id===id && x.kept && +x.t.toFixed(2)===v); if (e) e.kept = false; return e; };
function openCase(id){ if (!$('#v-learn').hidden){ learnScroll = window.scrollY; caseFromLearn = true; } if (!$('#v-case').hidden) location.replace('#case-' + id); else location.hash = '#case-' + id; }
