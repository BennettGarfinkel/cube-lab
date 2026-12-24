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
