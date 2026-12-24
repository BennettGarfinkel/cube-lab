// ---- alg parts (triggers and algs you know inside an alg) ----
// every case counts here, also ones this method or your Extra sets don't show: an OLL you learned is still known in Roux
const partsX = () => ALL_CASES.filter(c=>status(c.id)!=='new' && c.g!=='F2L' && c.g!=='Adv F2L' && c.g!=='ZZ F2L' && c.g!=='LSE').flatMap(c=>myAlgs(c).map(a=>AlgParts.mk(c.nick||c.full, a, canon(c)))).filter(e=>e.t.length>=5);
AlgParts.setExtra('app3', partsX);
const usedCase = id => (D.times[id]||[]).length > 0 || !!D.custom[id];
AlgParts.setUsed('3', id => TWINS[id] ? TWINS[id].some(usedCase) : usedCase(id));
// whether a learned case's alg is one you know, when the status may have come from a linked case (see AlgParts)
const knowsAlg = (c, viewer) => { const k = canon(c), o = LINK2[k]; if (usedCase(c.id)) return true;
  if ((TWINS[k]||[]).some(usedCase) || c.id !== k) return false; return !o || (viewer==='3' && !AlgParts.used('2', o)); };
AlgParts.setKnown('3', v => ALL_CASES.filter(c=>isOn(status(c.id)) && knowsAlg(c, v) && c.g!=='F2L' && c.g!=='Adv F2L' && c.g!=='ZZ F2L' && c.g!=='LSE').flatMap(c=>myAlgs(c).map(a=>AlgParts.mk(c.nick||c.full, a, canon(c)))));
// the alt that reuses algs you've learned (in either puzzle), if one stands out
const algSugg = c => D.prefs.hints===false || status(c.id)==='mastered' ? null : AlgParts.suggest(algList(c), algOf(c), moveCount, canon(c), '3');
// Learn cards: at a glance, which algs you know are inside this one
// your other algs that aren't in the list (typed in with Add as another)
const otherMine = c => { const l = alsoOf(c).filter(a=>!algList(c).some(x=>x.alg===a)); return l.length ? `<div class="altitem"><div class="althead"><b>Also yours</b></div>${l.map(a=>`<div class="altrow"><code>${esc(a)}</code><button data-alsodel="${esc(a)}" aria-label="Remove ${esc(a)}">Remove</button></div>`).join('')}</div>` : ''; };
const knowLine = (c, full) => { if (D.prefs.hints===false || status(c.id)==='mastered') return ''; const o = {}, t = AlgParts.glance({id:canon(c)}, algOf(c), algList(c), moveCount, '3', o); return t ? `<span class="apin">${esc(t)}</span>${full && o.near ? AlgParts.nearHTML(o.near, '3', AlgParts.on) : ''}` : ''; };
// shows the Did you mean fixes under the Save row (or clears them)
const fixBox = fx => { const row = $('#cusMsg') && $('#cusMsg').closest('.row'); if (!row) return; let el = row.parentNode.querySelector('.apfixwrap');
  if (!el){ el = document.createElement('div'); el.className = 'apfixwrap'; row.after(el); } el.innerHTML = AlgFix.html(fx); };
const knownAlgs = () => ALL_CASES.filter(c=>status(c.id)!=='new' && c.g!=='F2L' && c.g!=='Adv F2L' && c.g!=='ZZ F2L' && c.g!=='LSE').flatMap(c=>myAlgs(c).map(a=>({name:c.full, nick:c.nick && c.nick!==c.full ? c.nick : '', alg:a}))).filter(k=>AlgParts.toks(k.alg).length>=5);
