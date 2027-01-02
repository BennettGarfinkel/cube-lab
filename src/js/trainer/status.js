// ---- mastered + status suggestions ----
// New → Learning → Learned → Mastered. Learned and Mastered both count as "learned" in progress.
const NEXT_ST = {new:'learning', learning:'learned', learned:'mastered', mastered:'new'};
const isOn = s => s==='learned' || s==='mastered';
// status filters are multi-select chips: 'all', or a comma list like 'learning,learned' (old single values, and 'active', still read right)
const ST_KEYS = ['new','learning','learned','mastered'];
const ST_CHIPS = [['all','All'],['new','Unlearned'],['learning','Learning'],['learned','Learned'],['mastered','Mastered']];
function stParse(v){ if (v==='active') return 'learning,learned'; const l = String(v||'').split(',').filter(x=>ST_KEYS.includes(x)); return !l.length || l.length===ST_KEYS.length ? 'all' : ST_KEYS.filter(k=>l.includes(k)).join(','); }
const stPass = (id, f) => f==='all' || f.split(',').includes(status(id));
// like the set chips: All picks everything, a chip toggles, and the last one left can't be turned off
function stToggle(f, k){ if (k==='all') return 'all'; const on = new Set(f==='all' ? ST_KEYS : f.split(',')); if (on.has(k)){ if (on.size > 1) on.delete(k); } else on.add(k); return stParse([...on].join(',')); }
const stChipsHTML = (f, attr) => ST_CHIPS.map(([v,l])=>`<button class="chip" aria-pressed="${f==='all' || (v!=='all' && f.split(',').includes(v))}" data-${attr}="${v}">${l}</button>`).join('');
const stLabel = f => f==='all' ? '' : f.split(',').map(k=>ST_CHIPS.find(x=>x[0]===k)[1]).join(' + ');
const mOf = cs => cs.filter(c=>status(c.id)==='mastered').length;
// each case keeps its last 12 trainer results in cstat (r: bit 0 = newest, 1 = DNF; rn: how many), so they sync with everything else
const RMASK = 0xFFF;
function pushRes(id, dnf){ const cs = D.cstat[id] || (D.cstat[id] = {n:0, d:0}); cs.r = (((cs.r||0) << 1) | (dnf ? 1 : 0)) & RMASK; cs.rn = Math.min(12, (cs.rn||0) + 1); }
function setRes(id, k, dnf){ const cs = D.cstat[id]; if (!cs || k >= (cs.rn||0)) return; cs.r = dnf ? ((cs.r||0) | (1<<k)) : ((cs.r||0) & ~(1<<k)); }
function dropRes(id, k){ const cs = D.cstat[id]; if (!cs || k >= (cs.rn||0)) return; const r = cs.r||0; cs.r = ((r >> (k+1)) << k) | (r & ((1<<k)-1)); cs.rn--; }
function insRes(id, k, dnf){ const cs = D.cstat[id] || (D.cstat[id] = {n:0, d:0}); const r = cs.r||0; k = Math.min(k, cs.rn||0);
  cs.r = (((r >> k) << (k+1)) | (dnf ? 1<<k : 0) | (r & ((1<<k)-1))) & RMASK; cs.rn = Math.min(12, (cs.rn||0) + 1); }
const dnfsIn = (cs, n) => { let x = 0; for (let i=0; i<n; i++) x += ((cs.r||0) >> i) & 1; return x; };
const medLast = (id, n) => { const t = D.times[id]||[]; if (t.length < n) return null; const b = t.slice(-n).sort((x,y)=>x-y), m = n>>1; return n%2 ? b[m] : (b[m-1]+b[m])/2; };
const meanLast = (id, n) => { const t = D.times[id]||[]; if (t.length < n) return null; return t.slice(-n).reduce((a,b)=>a+b,0) / n; };
// your usual speed in a group: the mean case average over its learned + mastered cases (cached for one tick)
let GB = null;
function groupBase(g){ if (!GB){ GB = {}; setTimeout(()=>{ GB = null; }); }
  if (!(g in GB)){ const l = CASES.filter(c=>c.g===g && isOn(status(c.id)) && avg(c.id)!==null), mean = f => l.reduce((a,c)=>a+f(c),0)/l.length; GB[g] = l.length >= 3 ? {t:mean(c=>avg(c.id)), mv:mean(mvOf)} : null; }   // needs 3 timed cases to mean anything
  return GB[g]; }
function caseBase(c){ const g = groupBase(c.g); if (!g) return null; const m = mvOf(c), k = lenTime(m, g.mv); return {b:g.t*k, say:k > 1.02 ? `about ${(g.t*k).toFixed(2)}s, your ${gLab(c.g)} usual for a ${m}-move alg` : `your ${gLab(c.g)} usual of ${g.t.toFixed(2)}s`}; }
// what you'd normally take for an alg this long, for the Expected box
function expOf(c){ const g = groupBase(c.g), m = g && mvOf(c); return g ? {t:g.t*lenTime(m, g.mv, true), say:`your ${gLab(c.g)} usual for a ${m}-move alg`} : null; }
function suggest(c){ const s = status(c.id), cs = D.cstat[c.id]; if (!cs || !cs.rn) return null;
  if (typeof cs.sx==='number' && cs.n - cs.sx < 10) return null;   // "Not yet" waits 10 more solves
  if (s==='learning'){ if (cs.rn >= 5 && !dnfsIn(cs, 5) && meanLast(c.id, 5)!==null) return {to:'learned', why:'5 clean solves in a row.'}; return null; }
  if (s==='learned'){ if (cs.rn < 10 || dnfsIn(cs, 10)) return null; const m = meanLast(c.id, 10), b = caseBase(c);
    if (m===null || b===null || m > b.b) return null;
    return {to:'mastered', why:`10 clean solves in a row, averaging ${m.toFixed(2)}s vs ${b.say}.`}; }
  // moving back down only looks at solves since it was marked Mastered, and uses a median so one fumble can't trigger it
  if (s==='mastered'){ const since = cs.n - (cs.sc||0); if (since < 5) return null;
    const w = Math.min(10, cs.rn, since), d = dnfsIn(cs, w); if (d >= 2) return {to:'learned', why:`${d} DNFs in your last ${w} solves.`};
    const m = medLast(c.id, 5), b = caseBase(c);
    if (m!==null && b!==null && m > b.b*1.25) return {to:'learned', why:`Median of your last 5 solves is ${m.toFixed(2)}s, vs ${b.say}.`, last:(D.times[c.id]||[]).slice(-5).reverse(), slow:b.b*1.25}; }
  return null; }
const stChip = st => `<span class="status ${st}">${st}</span>`;
function suggBox(c){ const s = suggest(c); if (!s) return ''; const from = status(c.id), up = s.to==='mastered' || from==='learning';
  return `<div class="sugg ${up ? 'up' : 'down'} to-${s.to}" role="group" aria-label="${up ? 'Ready for' : 'Move back to'} ${s.to}?"><div class="sflow"><span class="arr" aria-hidden="true">${up ? '↑' : '↓'}</span>${stChip(from)}<span class="to" aria-hidden="true">→</span>${stChip(s.to)}</div>
    <p>${esc(s.why)}</p>${s.last ? `<div class="slast" aria-label="Last 5 solves, newest first. Highlighted ones are more than 25% over that"><span>Last 5</span>${s.last.map(t=>`<b class="${t > s.slow ? 'slow' : ''}">${t.toFixed(2)}</b>`).join('')}</div>` : ''}<div class="sbtns"><button class="no" data-sno="${c.id}">Keep ${from}</button><button class="go" data-sgo="${c.id}" data-to="${s.to}">Move to ${s.to}</button></div></div>`; }
function suggPill(c){ const s = suggest(c); if (!s) return ''; const up = s.to==='mastered' || status(c.id)==='learning';
  return `<button class="spill ${up ? 'up' : 'down'} to-${s.to}" data-sgo="${c.id}" data-to="${s.to}" title="${esc(s.why)}" aria-label="Suggested: move ${esc(c.full)} to ${s.to}. ${esc(s.why)}"><span aria-hidden="true">${up ? '↑' : '↓'}</span>${stChip(s.to)}<span class="q" aria-hidden="true">?</span></button>`; }
// a status change clears any "Not yet" and drops suggestions already on screen for that case
function stChanged(id){ const cs = D.cstat[id]; if (cs){ delete cs.sx; cs.sc = cs.n; } document.querySelectorAll(`[data-sgo="${id}"]`).forEach(x=>(x.closest('.sugg')||x).remove()); }
function stRefresh(c){ renderProgress();
  const card = document.querySelector(`#learnSets .case[data-id="${c.id}"]`); if (card) refreshCard(card, c);
  if (caseId===c.id) renderCasePage();
  if (tSess[0] && tSess[0].c.id===c.id) renderTRes();
  document.querySelectorAll(`[data-stid="${c.id}"] [data-st]`).forEach(x=>x.setAttribute('aria-pressed', String(x.dataset.st===status(c.id)))); }
document.addEventListener('click', e=>{ const g = e.target.closest('[data-sgo]'), n = g ? null : e.target.closest('[data-sno]'); if (!g && !n) return;
  const c = BYID[g ? g.dataset.sgo : n.dataset.sno]; if (!c) return;
  if (g){ const from = status(c.id), to = g.dataset.to; D.status[c.id] = to; stChanged(c.id); save(); stRefresh(c);
    const nx = from==='learning' && to==='learned' ? nextAfter(c) : null;
    Toast.show(`${c.full} marked ${to}`, ()=>{ D.status[c.id] = from; save(); stRefresh(c); }, nx ? 12000 : 0,
      nx ? [`Next: ${nx.full}`, ()=>{ if (['holding','ready','running'].includes(tState)) return; markLearning(nx.id); startOn(nx.id); }] : null); }
  else { const cs = D.cstat[c.id]; if (cs) cs.sx = cs.n; save(); stRefresh(c); } });
// which trainer solve of the same case this is, counting back from the newest (0 = newest)
const resK = e => tSess.slice(0, Math.max(0, tSess.indexOf(e))).filter(x=>x.c.id===e.c.id).length;
const algOf = c => D.custom[c.id] || c.alg;
