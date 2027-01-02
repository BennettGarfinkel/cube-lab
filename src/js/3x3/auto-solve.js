// ---------- auto solve: CFOP steps, starting with an X-cross when that saves moves (or Roux or ZZ steps, in those modes) on the 3D cube ----------
const AutoSolve = (() => {
  const algsFor = c => { const out = [], add = a => { if (a && !out.includes(a)) out.push(a); }; add(D.custom[c.id]); add(c.alg); c.alts.forEach(x=>add(x.alg)); return out; };
  // ---- Advanced, in the 3D view: what the solver is allowed to use. Each one is used only when the scramble makes it worth it ----
  const USES = ['x','xx','af2l','wv','sv','ocls','zbls','coll','zbll'], SETS = {af2l:'Adv F2L', wv:'WV', sv:'SV', ocls:'OCLS', zbls:'ZBLS', coll:'COLL', zbll:'ZBLL'};
  const cfg = () => { const p = D.prefs, u = typeof p.asUse === 'string' ? p.asUse.split(',') : ['x', zbOn() ? 'zbll' : '']; return {use:USES.filter(k=>u.includes(k)), two:!!p.asTwo, known:!!p.asKnown}; };
  const engine = makeAutoSolve(Cube, () => ALL_CASES.filter(c=>c.g==='F2L'||c.g==='OLL'||c.g==='PLL'||(c.g==='ZBLL' && zbOn())).map(c=>({g:c.g, id:c.id, name:c.g==='ZBLL'?c.full:c.name, algs: c.g==='F2L' ? algsFor(c) : [D.custom[c.id] || c.alg]})));
  const zz = makeZZ(Cube, eoSolver(), engine, eoHolds, () => ALL_CASES.filter(c=>c.g==='ZZ F2L').map(c=>({name:c.full, algs:algsFor(c)})), () => ALL_CASES.filter(c=>c.g==='COLL').map(c=>({name:c.full, alg:algOf(c)})));
  const xc = s => (XC = XC || makeXCross(Cube)).best(s), xxc = s => (XC = XC || makeXCross(Cube)).best2(s);   // built the first time it's needed
  const WHY = {x:'One pair goes in with the cross.', xx:'Two pairs go in with the cross.', af2l:'A shortcut past the usual F2L alg.', wv:'Puts the pair in and finishes OLL at once.', sv:'Puts the pair in and finishes OLL at once.', ocls:'Puts the pair in and finishes OLL at once.', zbls:'Puts the pair in and leaves a yellow cross.', coll:'Solves the corners too, so only edges are left.', zbll:'Solves the whole last layer in one alg.'};
  let SV = null;
  const advanced = (state, w) => { w = w || cfg(); SV = SV || makeSolver(Cube, engine); const on = new Set(['F2L','OLL','PLL','2-look', ...w.use.map(k=>SETS[k]).filter(Boolean)]), list = ALL_CASES.filter(c=>on.has(c.g)).map(c=>({g:c.g, id:c.id, known:isOn(status(c.id)), name:['F2L','OLL','PLL','2-look'].includes(c.g) ? c.name : c.full, algs:c.g==='F2L' ? algsFor(c) : [D.custom[c.id] || c.alg]}));
    const go = use => SV.solve(state, {any:cnOn(), xc, xxc, use:new Set(use), two:w.two, known:w.known, cases:()=>list}), r = go(w.use); if (!r) return engine.solve(state, {any:cnOn(), xc});
    // why each technique is here: what it does, and what the best solve without it would have cost
    const kOf = x => x.kind==='cross' ? /^Double/.test(x.label) ? 'xx' : /^X-/.test(x.label) ? 'x' : '' : Object.keys(SETS).find(k=>x.id && BYID[x.id] && BYID[x.id].g===SETS[k]) || '', looks = q => q.steps.filter(x=>x.moves && ['f2l','oll','pll','zbll'].includes(x.kind)).length, pl = (n, t) => `${n} ${t}${n===1 ? '' : 's'}`, seen = {};
    for (const x of r.steps){ const k = kOf(x); if (!k) continue; if (!(k in seen)){ const o = go(w.use.filter(u=>u!==k && !(k==='xx' && u==='x'))); let t = ''; if (o && o.cost > r.cost){ const m = o.total - r.total, l = looks(o) - looks(r); t = m > 0 && l > 0 ? `Saves ${pl(m, 'turn')} and ${pl(l, 'look')}.` : l > 0 ? `Saves ${pl(l, 'look')}${m < 0 ? ` for ${pl(-m, 'more turn')}` : ''}.` : m > 0 ? `Saves ${pl(m, 'turn')}${l < 0 ? ', with one more look' : ''}.` : 'Saves turning the whole cube.'; } seen[k] = t; }
      x.why = (WHY[k] + ' ' + seen[k]).trim(); }
    return r; };
  function run(state, title, btn, solve){
    const was = btn ? btn.textContent : ''; if (btn){ btn.disabled = true; btn.textContent = 'Solving…'; }
    const rx = isRoux(), z = isZZ(); setTimeout(()=>{ let r = null; try { r = rx ? RX.solve(state, {any: cnOn()}) : z ? zz.solve(state, {any: cnOn()}) : advanced(state); } catch(e){ r = null; }
      if (btn){ btn.disabled = false; btn.textContent = was; }
      if (!r){ Viewer.options(); Toast.show("Couldn't auto solve that position. Check the scramble."); return; }
      Viewer.again = rx || z ? null : b => run(state, title, b, solve); Viewer.solve = rx || z ? null : solve || null; Viewer.openSolve(title, `3x3 · ${rx ? 'Roux' : z ? 'ZZ' : 'CFOP'} · ${r.total} move${r.total===1?'':'s'}`, state, r.steps); }, 30); }
  return { run, engine, xc, cfg, advanced, USES, SETS };
})();
CubeLab.setupOf = (id, more) => { const c = BYID[id]; return c ? Cube.fmt(Cube.parse(Cube.invert([c.alg, more].filter(Boolean).join(' ')))) : ''; };
CubeLab.solveAdv = (scr, w) => { const st = Cube.apply(S0, scr), t = performance.now(), r = AutoSolve.advanced(st, w); return r && {ms:performance.now() - t, total:r.total, cost:r.cost, ok:Cube.isSolved(Cube.apply(st, r.steps.map(x=>x.moves).filter(Boolean).join(' '))), steps:r.steps.map(x=>({label:x.label, moves:x.moves, kind:x.kind, id:x.id || ''}))}; };   // for the tests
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


