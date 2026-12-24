// ---- Learn next: starting a case, quick reviews, practice days ----
function reviewPick(){ const now = Date.now(); let b = null; for (const c of CASES) if (c.g===learnGroup && isOn(status(c.id))){ const t = practicedAt(c); if (t && now - t > REVIEW_MS && (!b || t < b.t)) b = {c, t}; }
  return b && {c:b.c, why:`Not practiced in ${Math.floor((now - b.t)/6048e5)} weeks`}; }
const markLearning = id => { D.status[id] = 'learning'; save(); };
// open a case you just started, with an Undo in case it was the wrong one (after the page change, which clears old messages)
function startOn(id){ if (!$('#v-case').hidden) location.replace('#case-' + id);   // from one case to the next: Learn stays one step back
  else { if ($('#v-learn').hidden) caseFromLearn = false; openCase(id); }
  setTimeout(()=>{ if (caseId===id) Toast.show(`${BYID[id].full} marked learning`, ()=>{ delete D.status[id]; save(); stRefresh(BYID[id]); }); }, 80); }
// the top suggestion in a case's group, for the Next button after it's learned
function nextAfter(c){ const g = learnGroup; try { learnGroup = c.g; const p = nextPick(); return p.learn && p.learn.c; } catch(e){ return null; } finally { learnGroup = g; } }
// days you practiced, for the streak (kept for about a year)
const dayKeyOf = t => { const d=new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
function touchDay(){ const k=dayKeyOf(Date.now()); D.act[k]=(D.act[k]||0)+1; const ks=Object.keys(D.act); if(ks.length>400) for(const x of ks.sort().slice(0, ks.length-400)) delete D.act[x]; }
function actDays(){ const set=new Set(Object.keys(D.act||{})); for(const ss of (D.sessions||[])) for(const x of (ss.solves||[])) if(x[2]) set.add(dayKeyOf(x[2]*1000)); return [...set]; }
