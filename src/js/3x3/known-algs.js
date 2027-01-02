// ---- algs split into groups of moves that flow together, as (R U R' U') D (R2 U' R U') … ----
// PLL is split by hand, with the sheets from CubeSkills and cube.academy as a guide; AlgGroups works out every other alg. The parentheses are drawn by CSS, so the text (and a copy of it) is still just the alg
AlgGroups.addHand([
  "l' U R' D2 (R U' R') D2 R2",
  "x R' U R' D2 (R U' R') D2 R2 x'",
  "R' B' R2 D (R' U' R) D' R' U R' B R",
  "R' F R' B2 (R F' R') B2 R2",
  "l' R' D2 (R U R') D2 R U' l",
  "x R2 D2 (R U R') D2 R U' R x'",
  "R' B' (R U' R) D (R' U R) D' R2 B R",
  "R2 B2 (R F R') B2 R F' R",
  "l U' R' D (R U R') D' (R U R') D (R U' R') D'",
  "x' (R U' R') D (R U R') D' (R U R') D (R U' R') D' x",
  "R2 D (R' U R) D' (R' U R) D (R' U' R) D' R' U' R'",
  "R U R D (R' U R) D' (R' U' R) D (R' U' R) D' R2",
  "(M2 U M2) U2 (M2 U M2)",
  "(R2 S2 R2) U (R2 S2 R2)",
  "(M2 U' M2) U2 (M2 U' M2)",
  "(R U' R U) R U (R U' R' U') R2",
  "(M2 U) M U2 M' (U M2)",
  "U' (R2 U') (S' U2 S) (U' R2)",
  "U2 R2 U' (R' U' R U) (R U R) U' R",
  "R2 U (R U R' U') (R' U' R') U R'",
  "(M2 U') M U2 M' (U' M2)",
  "U' (R2 U') (S R2 S') (R2 U R2)",
  "U2 (R' U R' U') (R' U' R' U) (R U R2)",
  "M' U (M2 U) (M2 U) M' U2 M2",
  "M2 U2 M U (M2 U) (M2 U) M",
  "U (M2 U) (M2 U) M' U2 M2 U2 M'",
  "U R' U' R2 U (R U R' U') (R U R U') (R U' R') U2",
  "(R U R' U') (R' F R2 U' R') U' (R U R' F')",
  "(R U R' U') (R' F R2 U' R') U F' (L' U L)",
  "R' U' F' (R U R' U') (R' F R2 U' R') U' (R U R' U) R",
  "R2 (F R F') R' (U' F' U F) (R2 U R' U') R",
  "U' (R' U R U') R2 (F' U' F U) R (F R' F') R2",
  "U' (R' U R U') R2 (F' U' F U) x (R U R' U') R2 x'",
  "U' (R' U L') U2 (R U' R') U2 R L",
  "x R2 (F R F') R U2 (r' U r) U2 x'",
  "U2 (L' U' L F) (L' U' L U) L F' L2 U L",
  "(R U R' F') (R U R' U') (R' F R2 U' R')",
  "U R U R2 F' R (U R U' R') F (R U' R')",
  "(R U2 R' U') R U2 L' U R' U' L",
  "(R U' R') U' (R U R) D (R' U' R) D' (R' U2 R')",
  "(R U R' F') (R U2 R' U2) R' F R U R U2 R'",
  "U' (L U2 L') U2 L F' (L' U' L U) L F L2 U",
  "R2 F R (U R U' R') F' (R U2 R') U2 R",
  "U' (R' U2 R) U2 R' F (R U R' U') R' F' R2",
  "U' (R' U2 R') D' (R U' R') D (R U R U') (R' U' R)",
  "R2 U (R' U R' U') R U' R2 U' D (R' U R) D'",
  "R2 u (R' U R' U') R u' R2 (F' U F)",
  "U' y R2 u (R' U R' U') R u' R2 y' (R' U R)",
  "(R' U' R U) D' (R2 U R' U) (R U' R U') R2 D",
  "R' d' F (R2 u R' U) (R U' R u') R2",
  "U (F' U' F) (R2 u R' U) (R U' R u') R2",
  "(R' U' R) y (R2 u R' U) (R U' R u') R2",
  "R2 U' (R U' R U) R' U R2 U D' (R U' R') D",
  "R2 u' (R U' R U) R' u R2 (f R' f')",
  "U2 R2 F2 (R U2 R U2) R' F (R U R' U') R' F R2",
  "U' y R2 u' (R U' R U) R' u R2 y (R U' R')",
  "(R' U R' U') R (D' R' D) R' U D' R2 U' R2 D R2",
  "(R' U R' U') y (R' F' R2 U' R') U (R' F R F)",
  "U (R U' R U) R' (D R D') R U' D R2 U R2 D' R2",
  "U (F' U F' U') (R' F' R2 U' R') U (R' F R F)",
  "F (R U' R' U') (R U R' F') (R U R' U') (R' F R F')",
  "F R' F (R2 U' R' U') (R U R' F') (R U R' U') F'",
  "(R U R' U) (R U R' F') (R U R' U') (R' F R2 U' R') U2 (R U' R')",
  "R F U' (R' U R U) F' R2 F' R (U R U' R') F",
  "(L U' R) U2 (L' U R') (L U' R) U2 (L' U R')",
  "(R U' L) U2 (R' U L') (R U' L) U2 (R' U L')",
  "(R' U R U') R' (F' U' F) (R U R' F) R' F' (R U' R)",
  "r' D' F (r U' r') F' D r2 (U r' U') (r' F r F')",
  "(R' U R) U' R' (F' U' F) (R U R' U') R U' (f R f')",
  "(R' U L') U2 (R U' L) (R' U L') U2 (R U' L)",
  "(R U R' U') D (R2 U' R U') (R' U R' U) R2 D'", "D' (R U R' U') D (R2 U' R U') (R' U R' U) R2", "U2 (L U L') (B2 D' R U') (R' U R' u) R2", "U' (f R f') (R2 u' R U') (R' U R' u) R2", "(R U R') y' (R2 u' R U') (R' U R' u) R2", "U R2 F' R (U R U' R') F' (R U2 R' U2) R' F2 R2"]);
const algHTML = alg => AlgParts.grouped(alg);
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
