// ---- how much each case needs work, from everything the app records ----
const median = a => { if (!a.length) return null; const b = a.slice().sort((x,y)=>x-y), m = b.length>>1; return b.length%2 ? b[m] : (b[m-1]+b[m])/2; };
const moveCount = a => { try { return Cube.parse(a).filter(([m])=>!'xyz'.includes(m)).length; } catch(e){ return 0; } };
// average with one alg (its last 12 times). A case with no per-alg times yet uses the case average.
function algAvgOf(id, ak){ const m=D.algt[id]; if(!m) return avg(id); const t=ak&&m[ak]; if(!t||!t.length) return null; const r=t.slice(-12); return r.reduce((a,b)=>a+b,0)/r.length; }
function mineAvg(id){ const c=BYID[id]; return c ? algAvgOf(id, algOf(c)) : avg(id); }
const MVC = {}, mvOf = c => { const k = c.id+'|'+algOf(c); return MVC[k] !== undefined ? MVC[k] : (MVC[k] = moveCount(fitAlg(c, algOf(c)))); };
const tpsOf = c => { const aa = mineAvg(c.id), mv = aa ? mvOf(c) : 0; return aa && mv ? mv/aa : null; };
function needBase(){ if (NEED) return NEED; const rec = [], recG = {}, tps = [], tpsG = {}, full = {};
  for (const c of CASES){ const r = recAvg(c.id); if (r!==null){ rec.push(r); (recG[c.g] = recG[c.g] || []).push(r); } const t = tpsOf(c); if (t){ tps.push(t); (tpsG[c.g] = tpsG[c.g] || []).push(t); }
    const a = avg(c.id); if (a!==null) (full[c.g] = full[c.g] || []).push(a); }
  const mv = {}; for (const c of CASES){ const m = mvOf(c); if (m) (mv[c.g] = mv[c.g] || []).push(m); }
  NEED = {rec:median(rec), recG:Object.fromEntries(Object.entries(recG).filter(([g,v])=>v.length>=3).map(([g,v])=>[g, median(v)])), tps:median(tps), tpsG:Object.fromEntries(Object.entries(tpsG).filter(([g,v])=>v.length>=3).map(([g,v])=>[g, median(v)])), full:Object.fromEntries(Object.entries(full).map(([g,v])=>[g, median(v)])), mv:Object.fromEntries(Object.entries(mv).map(([g,v])=>[g, median(v)])), cache:{}}; return NEED; }
// move count next to the usual alg in its set, kept in a narrow range. Speed on the alg is the exec part's job,
// so a long alg you do fast still comes out fine overall.
const lenOf = c => { const m = mvOf(c), u = needBase().mv[c.g]; return m && u ? {v:Math.min(1.6, Math.max(.75, m/u)), you:m, usual:u} : null; };
// a listed alg at least 2 moves shorter than the one you use
const shorterAlt = c => { const mine = moveCount(algOf(c)); let best = null;
  algList(c).forEach(x => { const m = moveCount(x.alg); if (m && m <= mine - 2 && (!best || m < best.m)) best = {n:x.n, m}; }); return best; };
const shortHint = (c, nd) => { if (!nd.long) return ''; const k = algSugg(c); if (k) return ` · Try Alg ${k.n}: ${AlgParts.sugText(k).replace(/^./, x=>x.toLowerCase())}`; const s = shorterAlt(c); return s ? ` · Alg ${s.n} is shorter at ${s.m} moves` : ''; };
const trendOf = t => { if (!t || t.length < 8) return 1; const last = t.slice(-4), prev = t.slice(-12, -4); const m = a => a.reduce((x,y)=>x+y,0)/a.length; return Math.min(1.2, Math.max(.85, m(last)/m(prev))); };
function need(c, focus){ const B = needBase(), key = c.id + (focus||''); if (B.cache[key]) return B.cache[key];
  const clamp = x => Math.min(2.5, Math.max(.5, x)), parts = [];
  const r = recAvg(c.id), rb = B.recG[c.g] || B.rec; if (r!==null && rb) parts.push({k:'rec', v:clamp(r/rb), w:.5, you:r, usual:rb});   // flashcard recognition counts half as much as execution
  // execution speed as TPS (moves / your time on this alg), so a long alg you turn fast isn't marked weak
  const tp = tpsOf(c), tb = B.tpsG[c.g] || B.tps;
  if (tp && tb) parts.push({k:'tps', v:clamp(tb/tp), w:1.2, you:tp, usual:tb});
  else { const a = avg(c.id), fb = B.full[c.g]; if (a!==null && fb) parts.push({k:'full', v:clamp(a/fb), w:1.2, you:a, usual:fb}); }
  const cs = D.cstat[c.id], cd = D.cards[c.id] || {h:0, m:0};
  const rl = typeof cd.l==='string' ? cd.l : '', dnf = cs && cs.n >= 3 ? cs.d/cs.n : 0;
  const miss = rl.length >= 5 ? (rl.split('m').length-1)/rl.length : cd.h+cd.m >= 3 ? cd.m/(cd.h+cd.m) : 0;
  const n = (D.times[c.id]||[]).length + (D.recog[c.id]||[]).length + Math.max(cd.h + cd.m, rl.length);
  let score = parts.length ? parts.reduce((x,p)=>x+p.v*p.w,0) / parts.reduce((x,p)=>x+p.w,0) : null;
  if (score!==null || dnf || miss){ score = (score===null ? 1 : score) + 2*dnf + .7*miss; score *= trendOf(D.times[c.id]); }
  const far = parts.filter(p=>p.k==='rec' ? p.v >= 1.7 : (p.k==='tps' || p.k==='full') && p.v >= 1.4).sort((x,y)=>y.v-x.v)[0];
  let tier = null; if (score!==null && n >= 5) tier = score >= 1.3 || dnf >= .15 || miss >= .45 || far ? 'weak' : score <= .95 ? 'strong' : 'ok';
  // what pushed the score up most: a big DNF or miss rate, a measure 40%+ off, or else the largest share of the score
  let worst = null; if (tier === 'weak'){ const W = parts.reduce((x,p)=>x+p.w,0) || 1;
    const cand = parts.filter(p=>p.v>1).map(p=>({...p, c:(p.v-1)*p.w/W})); if (dnf) cand.push({k:'dnf', c:2*dnf}); if (miss) cand.push({k:'miss', c:.7*miss});
    worst = dnf >= .15 ? {k:'dnf'} : miss >= .45 ? {k:'miss'} : far || cand.sort((x,y)=>y.c-x.c)[0] || null; }
  const why = !worst ? '' : worst.k==='dnf' ? `${Math.round(dnf*100)}% DNF in the case timer` : worst.k==='miss' ? `missed ${Math.round(miss*100)}% of ${rl.length >= 5 ? 'your last '+rl.length+' tries at naming it' : 'flashcards'}`
    : worst.k==='rec' ? `recognition ${worst.you.toFixed(2)}s vs your usual ${worst.usual.toFixed(2)}s` : worst.k==='tps' ? `executing at ${worst.you.toFixed(1)} TPS vs your usual ${worst.usual.toFixed(1)}`
    : `case time ${worst.you.toFixed(2)}s vs your usual ${worst.usual.toFixed(2)}s`;
  const long = tier === 'weak'; // a weak case gets a tip when a listed alg is 2+ moves shorter
  return B.cache[key] = {score, tier, why, n, long}; }
const TIER_NAME = {strong:'Strong for you', ok:'About your usual', weak:'Weak spot'};
const needDot = c => { const t = need(c).tier; return t ? `<i class="nd ${t}" title="${TIER_NAME[t]}" aria-label="${TIER_NAME[t]}"></i>` : ''; };
let learnQ = '';
// hide the cards (and whole sets) that don't match; matches from the other groups are listed under this one
const OTHER_MAX = Infinity;
function applyLearnQ(){ const q = learnQ.trim(), box = $('#learnSets'); if (!box) return; const old = box.querySelector('.lothers'); if (old) old.remove();
  const ids = q ? caseSearch(q, CASES, s=>setLabel(s), algOf) : null;
  box.querySelectorAll('.case').forEach(a=>{ a.hidden = !!ids && !ids.has(a.dataset.id); });
  box.querySelectorAll('.setblock,.zbsub').forEach(b=>{ b.hidden = !!ids && !b.querySelector('.case:not([hidden])'); });
  box.querySelectorAll('details.spotbox').forEach(b=>{ b.hidden = !!ids; });
  let e = box.querySelector('.lqnone'); if (ids && !ids.size){ if (!e){ e = document.createElement('p'); e.className = 'stats lqnone'; box.prepend(e); } e.textContent = `No cases match "${q}".`; } else if (e) e.remove();
  if (!ids || !ids.size) return;
  const html = GROUPS.filter(g=>g!==learnGroup).map(g=>{ const l = CASES.filter(c=>c.g===g && ids.has(c.id)); if (!l.length) return '';
    return `<div class="setblock"><div class="sethead"><div><h2>${esc(gLab(g))}</h2></div></div><div class="grid">${l.slice(0, OTHER_MAX).map(caseCard).join('')}</div>${l.length > OTHER_MAX ? `<button class="linkbtn" data-lgo="${esc(g)}">Show all ${l.length} in ${esc(gLab(g))}</button>` : ''}</div>`; }).join('');
  if (html){ const d = document.createElement('div'); d.className = 'lothers'; d.innerHTML = html; box.appendChild(d); } }
$('#learnSets').addEventListener('click', e=>{ const b = e.target.closest('[data-lgo]'); if (!b) return; if (learnFilter==='known') learnFilter = 'All'; learnGroup = b.dataset.lgo; D.prefs[mKey('learnGroup')] = learnGroup; nxNew = false; save(); renderLearn(); $('#learnQ').scrollIntoView({block:'center'}); });
function caseCard(c){
  const st=status(c.id);
  return `<article class="case" data-id="${c.id}">
    ${diagBtn(c)}
    <div class="meta"><h3>${needDot(c)}${esc(c.name)}</h3><button class="status ${st}" data-act="status" aria-label="Status for ${esc(c.full)}: ${st}">${st}</button></div>${suggPill(c)}
    ${c.nick?`<span class="rec">${esc(c.nick)}</span>`:''}
    ${mineTag(c)?`<span class="mytag">${mineTag(c)}</span>`:''}
    <div class="alg">${esc(algOf(c))}</div>${knowLine(c)}
    ${noteHTML(c)}
    <a class="morelink" href="#case-${c.id}">Details<span aria-hidden="true">›</span></a>
  </article>`;
}
const ST_RANK = {new:0, learning:1, learned:2, mastered:3};
// from: the learned date (and status time) of the case it's copied from, so a twin keeps the same learned date
const setSt = (id, st, from) => { if (!st || st==='new') delete D.status[id]; else D.status[id] = st;
  if (from && Array.isArray(from.lrn)){ (D.lrn = D.lrn || {})[id] = from.lrn.slice(); if (from.t && D.stamp) D.stamp['status:'+id] = from.t; } };
const stFrom = id => ({lrn: D.lrn && D.lrn[id], t: D.stamp && D.stamp['status:'+id]});
// linked statuses: a 2-look case and its full twin move together, and the OCLL ones also update the 2x2's Ortega OLL
const LINK2 = {'OLL-27':'ORT-OLL-1','OLL-26':'ORT-OLL-2','OLL-21':'ORT-OLL-3','OLL-22':'ORT-OLL-4','OLL-23':'ORT-OLL-5','OLL-24':'ORT-OLL-6','OLL-25':'ORT-OLL-7'};   // the 2x2 case each is linked to
{ const PAIRS = Object.entries(CANON), TO2 = LINK2;
  const ids = [...new Set([...PAIRS.flat(), ...Object.keys(TO2)])]; let snap = {};
  const twinsOf = id => PAIRS.filter(p=>p.includes(id)).map(p=>p[0]===id ? p[1] : p[0]);
  // the first time: if the two disagree, the further-along status wins
  let fixed = false; for (const [a, b] of PAIRS){ const [src, dst] = ST_RANK[status(a)] >= ST_RANK[status(b)] ? [a, b] : [b, a]; if (status(dst)!==status(src)){ fixed = true; setSt(dst, status(src), stFrom(src)); } }
  for (const id of ids) snap[id] = status(id);
  if (fixed) setTimeout(save, 0);
  onSave = () => { for (const id of ids){ const st = status(id); if (st === snap[id]) continue; snap[id] = st;
      for (const t of twinsOf(id)){ setSt(t, st); snap[t] = st; }
      const o = TO2[id] || TO2[CANON[id]]; if (o) StatusLink.send('2', o, st); } };
  StatusLink.on('3', (id, st, keepHigher, from) => { if (!ids.includes(id) || preReset(D, keepHigher, from) || status(id)===st || (keepHigher && ST_RANK[status(id)] >= ST_RANK[st])) return;
    setSt(id, st, from); snap[id] = st; for (const t of twinsOf(id)){ setSt(t, st, from); snap[t] = st; } save(); try { if (!$('#v-learn').hidden) renderLearn(); renderProgress(); } catch(e){} });
  setTimeout(()=>{ for (const id of Object.keys(TO2)) if (status(id)!=='new') StatusLink.send('2', TO2[id], status(id), true, stFrom(id)); }, 0); }
