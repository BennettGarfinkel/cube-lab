// ---------- auto solve: CFOP steps, starting with an X-cross when that saves moves (or Roux or ZZ steps, in those modes) on the 3D cube ----------
const AutoSolve = (() => {
  const algsFor = c => { const out = [], add = a => { if (a && !out.includes(a)) out.push(a); }; add(D.custom[c.id]); add(c.alg); c.alts.forEach(x=>add(x.alg)); return out; };
  // what Advanced (in the 3D view) is set to. It only applies to CFOP solves started with Auto solve, so the rest of the site keeps the usual solver
  const pick = (v, l) => l.includes(v) ? v : l[0], cfg = () => { const p = D.prefs, ll = pick(p.asLL, ['auto','2look','coll','zbll']); return {cross:pick(p.asCross, ['auto','plain','x','xx']), ll, eo:!!p.asEO || ll==='coll' || ll==='zbll', known:!!p.asKnown}; };
  let want = null;
  const uses = c => ['F2L','OLL','PLL'].includes(c.g) || (c.g==='ZBLL' && (want ? want.ll==='zbll' || (want.ll==='auto' && zbOn()) : zbOn())) || (want && ((c.g==='COLL' && /coll|zbll/.test(want.ll)) || c.g==='2-look' || (c.g==='ZBLS' && want.eo)));
  let CL = null;   // one solve asks for the list many times
  const caseList = () => CL || ALL_CASES.filter(uses).map(c=>({g:c.g, id:c.id, known:isOn(status(c.id)), name:c.g==='ZBLL' || c.g==='COLL' || c.g==='ZBLS' ? c.full : c.name, algs: c.g==='F2L' || c.g==='ZBLS' ? algsFor(c) : [D.custom[c.id] || c.alg]}));
  const engine = makeAutoSolve(Cube, caseList);
  const zz = makeZZ(Cube, eoSolver(), engine, eoHolds, () => ALL_CASES.filter(c=>c.g==='ZZ F2L').map(c=>({name:c.full, algs:algsFor(c)})), () => ALL_CASES.filter(c=>c.g==='COLL').map(c=>({name:c.full, alg:algOf(c)})));
  const xc = s => (XC = XC || makeXCross(Cube)).best(s), xxc = s => (XC = XC || makeXCross(Cube)).best2(s);   // built the first time it's needed
  const advanced = (state, w) => { want = w || cfg(); CL = null; try { CL = caseList(); return engine.solve(state, {any: cnOn(), xc, xxc, ...want}); } finally { want = null; CL = null; } };
  function run(state, title, btn){
    const was = btn ? btn.textContent : ''; if (btn){ btn.disabled = true; btn.textContent = 'Solving…'; }
    const rx = isRoux(), z = isZZ(); setTimeout(()=>{ let r = null; try { r = rx ? RX.solve(state, {any: cnOn()}) : z ? zz.solve(state, {any: cnOn()}) : advanced(state); } catch(e){ r = null; }
      if (btn){ btn.disabled = false; btn.textContent = was; }
      if (!r){ Viewer.options(); Toast.show("Couldn't auto solve that position. Check the scramble."); return; }
      Viewer.again = rx || z ? null : b => run(state, title, b); Viewer.openSolve(title, `3x3 · ${rx ? 'Roux' : z ? 'ZZ' : 'CFOP'} · ${r.total} move${r.total===1?'':'s'}`, state, r.steps); }, 30); }
  return { run, engine, xc, cfg, advanced };
})();
CubeLab.solveAdv = (scr, w) => { const st = Cube.apply(S0, scr), t = performance.now(), r = AutoSolve.advanced(st, w); return r && {ms:performance.now() - t, total:r.total, ok:Cube.isSolved(Cube.apply(st, r.steps.map(x=>x.moves).filter(Boolean).join(' '))), steps:r.steps.map(x=>({label:x.label, moves:x.moves, kind:x.kind, id:x.id || ''}))}; };   // for the tests
// More uses this solver for one-handed solves and for the 3x3 part of big cubes
// crossDone: the cross is already there (Yau), so there's no X-cross to look for
CubeLab.solve3x3 = (s, crossDone) => AutoSolve.engine.solve(s, {any:false, xc:crossDone ? null : AutoSolve.xc});
// 3x3 OH in More shows its cases with the same pictures, names and facts as here
CubeLab.known3 = () => ALL_CASES.filter(c=>isOn(status(c.id)) && !['F2L','Adv F2L','ZZ F2L','LSE'].includes(c.g)).flatMap(c=>myAlgs(c).map(a=>({name:c.nick||c.full, t:AlgParts.toks(a)})));
CubeLab.scr3 = (g, name, alg) => { const c = ALL_CASES.find(x=>x.g===g && x.name===name) || ALL_CASES.find(x=>x.g===g); return scrFor(variant(c, alg)); };
CubeLab.gi3 = g => GROUP_INFO[g];
// the 3x3's names for the sets inside OLL, PLL and CMLL, in its order
CubeLab.sets3 = g => GSETS[g] || []; CubeLab.set3 = (g, x, short) => { const k = g === 'CMLL' ? 'CMLL ' + ({Antisune:'Anti-Sune'}[x] || x) : x; return (short && SET_SHORT[k]) || SET_NAME[k] || (g === 'CMLL' ? x : k); };
CubeLab.look3 = (() => { const mem = new Map(); return (g, name, set, alg) => { const k = g + name + alg; if (mem.has(k)) return mem.get(k); const s = Cube.reorient(Cube.apply(S0, Cube.invert(alg))).s, ref = ALL_CASES.find(c=>c.g===g && c.name===name), full = ref ? ref.full : name, c = {id:'oh', g, set, name, full, alg, state:s};
  const o = {full, tip:ref && ref.tip && ref.state.join('')===s.join('') ? ref.tip : ref && (g==='PLL' || g==='OLL') ? (ref.nick ? ref.nick+'. ' : '') + autoTip(c) : '', set:ref ? setLabel(set) : set, spotSet:ref && SET_INFO[ref.set] ? SET_INFO[ref.set].spot : '', holdSet:ref && SET_INFO[ref.set] ? SET_INFO[ref.set].hold : '', freq:ref && g!=='CMLL' ? freqText(ref) : '', spot:ref && ref.tip && ref.state.join('')===s.join('') ? spot(ref) : '', about:ZBL.about(c), top:(plain)=>topSVG(c, s, {arrows:plain || g!=='PLL' ? [] : arrowsOf(c, alg, s)}), iso:()=>isoSVG(c, s)}; mem.set(k, o); return o; }; })();


