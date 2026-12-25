// ---- Learn next: starting a case, quick reviews, practice days ----
function reviewPick(){ const now = Date.now(); let b = null; for (const c of CASES) if (c.g===learnGroup && isOn(status(c.id))){ const t = practicedAt(c); if (t && now - t > REVIEW_MS && (!b || t < b.t)) b = {c, t}; }
  return b && {c:b.c, why:`Not practiced in ${Math.floor((now - b.t)/6048e5)} weeks`}; }
// ---- extra sets: once you know what comes before one, a finished group offers to turn it on. XSETS (each puzzle's own): box: its
// checkbox in Settings, g: the group it adds, need: the groups to know first. One at a time, and No thanks puts it away for good
const groupDone = g => { const l = CASES.filter(c=>c.g===g); return l.length > 0 && l.every(c=>isOn(status(c.id))); };
const extraNext = () => { const all = GROUPS.filter(g=>CASES.some(c=>c.g===g)).every(groupDone); return XSETS().find(x=>!D.prefs[x.pref] && !D.prefs['noX_'+x.pref] && x.need.every(groupDone) && (all || x.need.includes(learnGroup))); };
const extraHTML = x => !x ? '' : `<div class="nxextra"><span class="label">Ready for more</span><b>${esc(x.name)}</b><span class="nxwhy">${esc(x.why)}</span><p class="rec">${esc(x.what)}</p><div class="row"><button class="btn sm" data-xon="${x.pref}">Turn on ${esc(x.name)}</button><button class="btn alt sm" data-xno="${x.pref}">No thanks</button></div></div>`;
// (Undo keeps the one it turned on, since XSETS may stop listing it)
const flipExtra = (x, on) => { const b = $(x.box); b.checked = on; b.dispatchEvent(new Event('change')); };
$('#nextUp').addEventListener('click', e=>{ const on = e.target.closest('[data-xon]'), no = e.target.closest('[data-xno]'); if (!on && !no) return; const k = (on||no).dataset[on ? 'xon' : 'xno'], x = XSETS().find(z=>z.pref===k), was = learnGroup; if (!x) return;
  if (no){ D.prefs['noX_'+k] = true; save(); renderNext(); Toast.show('You can turn it on in Settings anytime', ()=>{ delete D.prefs['noX_'+k]; save(); renderNext(); }); return; }
  const pick = g => { const b = $('#groups [data-g="'+g+'"]'); if (b) b.click(); };
  flipExtra(x, true); if (x.g) pick(x.g); else renderNext();
  Toast.show(`${x.name} ${x.name.includes(' and ') ? 'are' : 'is'} on${x.g ? '' : ', in Drill'}`, ()=>{ flipExtra(x, false); pick(was); }); });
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
