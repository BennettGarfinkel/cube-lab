// ---- algs split into groups of moves that flow together, as (R U R' U') D (R2 U' R U') … ----
// A trial on the Gd perm. The splits are by hand, from published PLL sheets; the parentheses are drawn by CSS, so the text (and a copy of it) is still just the alg
const GROUPED = new Map(["(R U R' U') D (R2 U' R U') (R' U R' U) R2 D'", "D' (R U R' U') D (R2 U' R U') (R' U R' U) R2", "U2 (L U L') (B2 D' R U') (R' U R' u) R2", "U' (f R f') (R2 u' R U') (R' U R' u) R2", "(R U R') y' (R2 u' R U') (R' U R' u) R2", "U R2 F' R (U R U' R') F' (R U2 R' U2) R' F2 R2"].map(g => [g.replace(/[()]/g, ''), g.match(/\([^)]*\)|\S+/g)]));
const algHTML = alg => { const g = GROUPED.get(String(alg)); return !g ? esc(alg) : g.map(x => x[0] === '(' ? `<span class="mvg">${esc(x.slice(1, -1))}</span>` : esc(x)).join(' '); };
// ---- alg parts (triggers and algs you know inside an alg) ----
// every case counts here, also ones this method or your Extra sets don't show: an OLL you learned is still known in Roux
const partsX = () => ALL_CASES.filter(c=>status(c.id)!=='new' && c.g!=='F2L' && c.g!=='Adv F2L' && c.g!=='ZZ F2L' && c.g!=='ZBLS' && c.g!=='LSE').flatMap(c=>myAlgs(c).map(a=>AlgParts.mk(c.nick||c.full, a, canon(c)))).filter(e=>e.t.length>=5);
AlgParts.setExtra('app3', partsX);
const usedCase = id => (D.times[id]||[]).length > 0 || !!D.custom[id] || (!!D.prefs.multi && (D.also[id]||[]).length > 0);
AlgParts.setUsed('3', id => TWINS[id] ? TWINS[id].some(usedCase) : usedCase(id));
// whether a learned case's alg is one you know, when the status may have come from a linked case (see AlgParts)
const knowsAlg = (c, viewer) => { const k = canon(c), o = LINK2[k]; if (usedCase(c.id)) return true;
  if ((TWINS[k]||[]).some(usedCase) || c.id !== k) return false; return !o || (viewer==='3' && !AlgParts.used('2', o)); };
AlgParts.setKnown('3', v => ALL_CASES.filter(c=>isOn(status(c.id)) && knowsAlg(c, v) && c.g!=='F2L' && c.g!=='Adv F2L' && c.g!=='ZZ F2L' && c.g!=='ZBLS' && c.g!=='LSE').flatMap(c=>myAlgs(c).map(a=>AlgParts.mk(c.nick||c.full, a, canon(c)))));
// the alt that reuses algs you've learned (in either puzzle), if one stands out
const algSugg = c => D.prefs.hints===false || status(c.id)==='mastered' ? null : AlgParts.suggest(algList(c), algOf(c), moveCount, canon(c), '3');
// Learn cards: at a glance, which algs you know are inside this one
const knowLine = (c, full) => { if (D.prefs.hints===false || status(c.id)==='mastered') return ''; const o = {}, t = AlgParts.glance({id:canon(c)}, algOf(c), algList(c), moveCount, '3', o); return t ? `<span class="apin">${esc(t)}</span>${full && o.near ? AlgParts.nearHTML(o.near, '3', AlgParts.on) : ''}` : ''; };
// shows the Did you mean fixes under the Save row (or clears them)
const fixBox = fx => { const row = $('#cusMsg') && $('#cusMsg').closest('.row'); if (!row) return; let el = row.parentNode.querySelector('.apfixwrap');
  if (!el){ el = document.createElement('div'); el.className = 'apfixwrap'; row.after(el); } el.innerHTML = AlgFix.html(fx); };
const knownAlgs = () => ALL_CASES.filter(c=>status(c.id)!=='new' && c.g!=='F2L' && c.g!=='Adv F2L' && c.g!=='ZZ F2L' && c.g!=='ZBLS' && c.g!=='LSE').flatMap(c=>myAlgs(c).map(a=>({name:c.full, nick:c.nick && c.nick!==c.full ? c.nick : '', alg:a}))).filter(k=>AlgParts.toks(k.alg).length>=5);
