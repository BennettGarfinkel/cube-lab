// ---- linked statuses: Ortega OLL is the same as the 3x3's OCLL (Sune is OLL 27 and so on) ----
const ST_RANK = {new:0, learning:1, learned:2, mastered:3};
// from: the learned date (and status time) of the case it's copied from, so a twin keeps the same learned date
const setSt = (id, st, from) => { if (!st || st==='new') delete D.status[id]; else D.status[id] = st;
  if (from && Array.isArray(from.lrn)){ (D.lrn = D.lrn || {})[id] = from.lrn.slice(); if (from.t && D.stamp) D.stamp['status:'+id] = from.t; } };
const stFrom = id => ({lrn: D.lrn && D.lrn[id], t: D.stamp && D.stamp['status:'+id]});
const LINK3 = {'ORT-OLL-1':'OLL-27','ORT-OLL-2':'OLL-26','ORT-OLL-3':'OLL-21','ORT-OLL-4':'OLL-22','ORT-OLL-5':'OLL-23','ORT-OLL-6':'OLL-24','ORT-OLL-7':'OLL-25'};   // the 3x3 case each is linked to
{ const TO3 = LINK3;
  const FROM3 = Object.fromEntries(Object.entries(TO3).map(([a,b])=>[b,a])); let snap = {};
  const take = () => { snap = {}; for (const id of Object.keys(TO3)) snap[id] = status(id); };
  onSave = () => { for (const id of Object.keys(TO3)) if (status(id) !== snap[id]){ snap[id] = status(id); StatusLink.send('3', TO3[id], status(id)); } };
  StatusLink.on('2', (id2, st, keepHigher, from) => { const id = TO3[id2] ? id2 : FROM3[id2]; if (!id || preReset(D, keepHigher, from) || status(id)===st || (keepHigher && ST_RANK[status(id)] >= ST_RANK[st])) return;
    setSt(id, st, from); snap[id] = status(id); save(); try { if (!$('#v-learn').hidden) renderLearn(); renderProgress(); } catch(e){} });
  take(); setTimeout(()=>{ for (const id of Object.keys(TO3)) if (status(id)!=='new') StatusLink.send('3', TO3[id], status(id), true, stFrom(id)); }, 0); }
// ---- alg parts (triggers and algs you know inside an alg) ----
// defaults first, then the other listed algs, like the 3x3's OLLs and PLLs
const PART2 = CASES.filter(c=>c.g==='CLL'||c.g==='Ortega');
const partsX = () => [...ALL_CASES2.filter(c=>status(c.id)!=='new').flatMap(c=>myAlgs(c).map(a=>AlgParts.mk(c.full, a, c.id))), ...PART2.map(c=>AlgParts.mk(c.full, c.alg, c.id)), ...PART2.flatMap(c=>algList(c).slice(1).map(x=>AlgParts.mk(`${c.full} (Alg ${x.n})`, x.alg, c.id)))].filter(e=>e.t.length>=5);
AlgParts.setExtra('app2', partsX);
const usedCase = id => (D.times[id]||[]).length > 0 || !!D.custom[id];
AlgParts.setUsed('2', usedCase);
const knowsAlg = (c, viewer) => !LINK3[c.id] || usedCase(c.id) || (viewer==='2' && !AlgParts.used('3', LINK3[c.id]));
AlgParts.setKnown('2', v => ALL_CASES2.filter(c=>isOn(status(c.id)) && knowsAlg(c, v)).flatMap(c=>myAlgs(c).map(a=>AlgParts.mk(c.full, a, c.id))));
// the alt that reuses algs you've learned (in either puzzle), if one stands out
const algSugg = c => D.prefs.hints===false || status(c.id)==='mastered' ? null : AlgParts.suggest(algList(c), algOf(c), moveCount, c.id, '2');
// Learn cards: at a glance, which algs you know are inside this one
// your other algs that aren't in the list (typed in with Add as another)
const otherMine = c => { const l = alsoOf(c).filter(a=>!algList(c).some(x=>x.alg===a)); return l.length ? `<div class="altitem"><div class="althead"><b>Also yours</b></div>${l.map(a=>`<div class="altrow"><code>${esc(a)}</code><button data-alsodel="${esc(a)}" aria-label="Remove ${esc(a)}">Remove</button></div>`).join('')}</div>` : ''; };
const knowLine = (c, full) => { if (D.prefs.hints===false || status(c.id)==='mastered') return ''; const o = {}, t = AlgParts.glance(c, algOf(c), algList(c), moveCount, '2', o); return t ? `<span class="apin">${esc(t)}</span>${full && o.near ? AlgParts.nearHTML(o.near, '2', AlgParts.on) : ''}` : ''; };
// shows the Did you mean fixes under the Save row (or clears them)
const fixBox = fx => { const row = $('#cusMsg') && $('#cusMsg').closest('.row'); if (!row) return; let el = row.parentNode.querySelector('.apfixwrap');
  if (!el){ el = document.createElement('div'); el.className = 'apfixwrap'; row.after(el); } el.innerHTML = AlgFix.html(fx); };
const knownAlgs = () => ALL_CASES2.filter(c=>status(c.id)!=='new' && c.g!=='F2L' && c.g!=='LSE').flatMap(c=>myAlgs(c).map(a=>({name:c.full, nick:c.nick && c.nick!==c.full ? c.nick : '', alg:a}))).filter(k=>AlgParts.toks(k.alg).length>=5);
