// The CFOP solver behind Auto solve. You say which techniques it may use; for each scramble it compares whole solves made with and without
// them and keeps the cheapest. The cost is turns, plus 3 for every step you have to stop and look for, plus 1 for each cube rotation.
// use: a Set of x, xx, af2l, wv, sv, ocls, zbls, coll, zbll. two: 2-look last layer. known: only cases you've marked learned (normal F2L is always allowed)
const makeSolver = (Cube, engine) => {
  const IDS = Cube.ST.map((_, i) => i), S0 = Cube.solved(), AUF = ['', 'U', 'U2', "U'"], YS = ['', 'y', 'y2', "y'"], HOME = 'URFDLB', CEN = [4,13,22,31,40,49];
  const perm = a => a ? Cube.apply(IDS, a) : IDS, comp = (p, q) => q.map(i => p[i]), act = (s, p) => p.map(i => s[i]);   // comp: first p, then q
  const before = p => { const s = new Array(54); p.forEach((from, i) => { s[from] = S0[i]; }); return s; };   // the cube that p solves
  const norm = s => { const m = {}; CEN.forEach((c, i) => { m[s[c]] = HOME[i]; }); return s.map(v => m[v]); };
  const SLOT = [[29,26,15,23,12], [27,44,24,21,41], [33,53,42,50,39], [35,17,51,48,14]];   // front-right, front-left, back-left, back-right
  const WANT = SLOT.map(l => l.map(i => HOME[i/9|0]).join('')), okSlot = (n, k) => SLOT[k].map(i => n[i]).join('') === WANT[k];
  const okCross = n => n[28]==='D' && n[30]==='D' && n[32]==='D' && n[34]==='D' && n[25]==='F' && n[43]==='L' && n[16]==='R' && n[52]==='B';
  const CF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]], EF = [[5,10],[7,19],[3,37],[1,46],[23,12],[21,41],[50,39],[48,14]];
  // where a slot's corner and edge are, and how they're turned
  const pairKey = (n, k) => { const c = WANT[k].slice(0, 3), e = WANT[k].slice(3); let a = -1, b = -1;
    for (const q of CF) if (q.every(i => c.includes(n[i]))) a = q.find(i => n[i] === 'D'); for (const q of EF){ if (n[q[0]]===e[0] && n[q[1]]===e[1]) b = q[0]; else if (n[q[0]]===e[1] && n[q[1]]===e[0]) b = q[1]; } return a < 0 || b < 0 ? '' : a*100 + b; };
  const TOP = [0,1,2,3,4,5,6,7,8,18,19,20,9,10,11,45,46,47,36,37,38], CRN = [8,9,20,6,18,38,0,36,47,2,45,11], kFull = n => TOP.map(i => n[i]).join(''), kUp = n => TOP.slice(0, 9).map(i => n[i]==='U' ? 1 : 0).join(''), kEdge = n => [1,3,5,7].map(i => n[i]==='U' ? 1 : 0).join(''), kCor = n => CRN.map(i => n[i]).join('');
  const upEdges = n => n[1]==='U' && n[3]==='U' && n[5]==='U' && n[7]==='U', upAll = n => n.slice(0, 9).every(x => x === 'U');
  const count = a => { let m = 0, r = 0; for (const [f] of Cube.parse(a || '')) 'xyz'.includes(f) ? r++ : m++; return {m, r}; }, LOOK = 3, price = a => { const c = count(a); return c.m + c.r; };
  const PU = AUF.map(perm), memo = new Map();
  // an alg with any turns of the whole cube at the end taken back, so it ends the way it started
  function compile(a){ if (memo.has(a)) return memo.get(a); let r = null; try { let p = perm(a), rot = ''; const p0 = p; const c = act(S0, p); if (CEN.some((x, i) => c[x] !== HOME[i])) for (const q of Cube.ROTS){ if (!q) continue; const t = comp(p, perm(q)), d = act(S0, t); if (CEN.every((x, i) => d[x] === HOME[i])){ p = t; rot = q; break; } } r = {p, mv:a + (rot ? ' ' + rot : '')}; Object.assign(r, /^y/.test(rot) ? {q:p0, qmv:a} : {q:p, qmv:r.mv}); } catch(e){} memo.set(a, r); return r; }
  // last layer lookups: what the top looks like -> the shortest listed way. Any lineup after the alg counts when the key doesn't care about it
  const tables = new Map();
  function table(name, list, key, post){ const sig = name + list.map(c => c.id + c.algs[0]).join('|'); const old = tables.get(name); if (old && old.sig === sig) return old.m; const m = new Map();
    for (const c of list){ const a = compile(c.algs[0]); if (!a) continue; for (let i=0;i<4;i++) for (let j=0;j<(post ? 4 : 1);j++){ const n = before(comp(comp(PU[i], a.p), PU[j])), mv = Cube.simplify((AUF[i] + ' ' + a.mv).trim()), v = price(mv), k = key(n), was = m.get(k); if (!was || v < was.v) m.set(k, {v, c, mv, p:perm(mv)}); } }
    tables.set(name, {sig, m}); return m; }
  const pairs = new Map();
  // F2L-type algs by the slot they fill and where its pair starts
  function pairTable(name, list){ const sig = name + list.map(c => c.id + c.algs.join()).join('|'), old = pairs.get(name); if (old && old.sig === sig) return old.m; const m = new Map();
    for (const c of list) for (const alg of c.algs){ const a = compile(alg); if (!a) continue; const seen = new Set(); for (let i=0;i<4;i++){ const mv = Cube.simplify((AUF[i] + ' ' + a.qmv).trim()); if (seen.has(mv)) continue; seen.add(mv); const p = comp(PU[i], a.q), n = before(comp(PU[i], a.p));   // between pairs it doesn't matter which side ends up in front
         for (let k=0;k<4;k++){ if (okSlot(n, k)) continue; const key = k + ':' + pairKey(n, k); if (!m.has(key)) m.set(key, []); m.get(key).push({c, mv, p, k, set:name}); } } }
    pairs.set(name, {sig, m}); return m; }

  function solve(start, o){
    const all = o.cases(), use = o.use, may = (g, k) => use.has(k) ? all.filter(c => c.g === g && (!o.known || c.known)) : [], two = k => all.filter(c => c.id.startsWith('2LK-' + k + '-'));
    const T = {oll:o.two ? null : table('OLL', all.filter(c => c.g === 'OLL' && (!o.known || c.known)), kUp), pll:o.two ? null : table('PLL', all.filter(c => c.g === 'PLL' && (!o.known || c.known)), kFull, 1),
      coll:o.two ? null : table('COLL', may('COLL', 'coll'), kCor, 1), zbll:o.two ? null : table('ZBLL', may('ZBLL', 'zbll'), kFull, 1), eo:table('EO', two('EO'), kEdge), co:table('CO', two('CO'), kUp), cp:table('CP', two('CP'), kCor, 1), ep:table('EP', two('EP'), kFull, 1)};
    const PT = [['F2L', all.filter(c => c.g === 'F2L')], ['Adv F2L', may('Adv F2L', 'af2l')]].map(([g, l]) => pairTable(g, l)), LT = [['WV','wv'], ['SV','sv'], ['OCLS','ocls'], ['ZBLS','zbls']].map(([g, k]) => pairTable(g, may(g, k)));
    const low = s => s.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()), NAMES = {U:'yellow', D:'white', F:'green', B:'blue', R:'orange', L:'red'};
    // ---- the last layer: every allowed route, the cheapest wins ----
    const llMemo = new Map();
    function last(n0){ const k0 = kFull(n0); if (llMemo.has(k0)) return llMemo.get(k0);
      const post = n => { for (let i=0;i<4;i++) if (act(n, PU[i]).every((v, j) => v === S0[j])) return i; return -1; };
      const fin = (n, steps, cost) => { const i = post(n); return i < 0 ? null : {steps:i ? [...steps, {label:'Last U turn', moves:AUF[i], kind:'auf'}] : steps, cost:cost + (i ? 1 : 0)}; };
      const go = (t, key, n) => { const e = t && t.get(key(n)); return e ? {e, n:norm(act(n, e.p))} : null; }, st = (e, label, kind) => ({label, moves:e.mv, kind, id:e.c.id});
      const edgesCorners = (n, steps, cost) => { let b = fin(n, [...steps, {label:'PLL skip', moves:'', kind:'pll'}], cost); if (b) return b; const p = go(T.pll, kFull, n); if (p) return fin(p.n, [...steps, st(p.e, p.e.c.name + ' perm', 'pll')], cost + p.e.v + LOOK);
        let e = go(T.ep, kFull, n); if (e) return fin(e.n, [...steps, st(e.e, 'Edges: ' + e.e.c.name, 'pll')], cost + e.e.v + LOOK);
        const c = go(T.cp, kCor, n); if (!c) return null; const s2 = [...steps, st(c.e, 'Corners: ' + low(c.e.c.name), 'pll')], v = cost + c.e.v + LOOK; b = fin(c.n, s2, v); if (b) return b; e = go(T.ep, kFull, c.n); return e ? fin(e.n, [...s2, st(e.e, 'Edges: ' + e.e.c.name, 'pll')], v + e.e.v + LOOK) : null; };
      const rs = [];
      if (upAll(n0)) rs.push(edgesCorners(n0, [], 0));
      else { if (upEdges(n0)){ const z = go(T.zbll, kFull, n0); if (z) rs.push(fin(z.n, [st(z.e, z.e.c.name, 'zbll')], z.e.v + LOOK)); const c = go(T.coll, kCor, n0); if (c) rs.push(edgesCorners(c.n, [st(c.e, c.e.c.name, 'oll')], c.e.v + LOOK)); }
        const f = go(T.oll, kUp, n0); if (f) rs.push(edgesCorners(f.n, [st(f.e, f.e.c.name, 'oll')], f.e.v + LOOK));
        else { let n = n0, steps = [], v = 0; if (!upEdges(n)){ const e = go(T.eo, kEdge, n); if (e){ n = e.n; steps = [st(e.e, 'Yellow edges: ' + low(e.e.c.name), 'oll')]; v = e.e.v + LOOK; } } if (upEdges(n)){ if (!upAll(n)){ const c = go(T.co, kUp, n); if (c){ n = c.n; steps = [...steps, st(c.e, 'Yellow corners: ' + c.e.c.name, 'oll')]; v += c.e.v + LOOK; } } if (upAll(n)) rs.push(edgesCorners(n, steps, v)); } } }
      const b = rs.filter(Boolean).sort((x, y) => x.cost - y.cost)[0] || null; llMemo.set(k0, b); return b; }
    // ---- the cross: each kind you allow, in the cheapest color ----
    const ORIENT = { D:'', U:'x2', F:"x'", B:'x', R:'z', L:"z'" }, starts = [];
    const kinds = [s => { const c = engine.crossSearch(s, 8); return c === null ? null : {sol:c, pairs:[]}; }, use.has('x') && (s => { const q = o.xc(s); return q && {sol:q.sol, pairs:[q.pair]}; }), use.has('xx') && (s => { const q = o.xxc(s); return q && {sol:q.sol, pairs:q.pairs}; })].filter(Boolean);
    for (const f of kinds){ let b = null; for (const [face, rot] of Object.entries(ORIENT)){ const col = start[CEN[HOME.indexOf(face)]]; if (!o.any && col !== 'D') continue; const s = rot ? Cube.apply(start, rot) : start.slice(), q = f(s); if (!q) continue; const v = q.sol ? q.sol.split(' ').length : 0; if (!b || v < b.v) b = {...q, v, s, rot, col}; }
      if (!b) continue; const names = b.pairs.map(p => `${NAMES[p[0]]}-${NAMES[p[1]]}`), label = !names.length ? `Cross (${NAMES[b.col]})` : names.length < 2 ? `X-cross (${NAMES[b.col]}, with the ${names[0]} pair)` : `Double X-cross (${NAMES[b.col]}, with the ${names.join(' and ')} pairs)`;
      starts.push({s:b.sol ? Cube.apply(b.s, b.sol) : b.s, cost:b.v, n:names.length, steps:[...(b.rot ? [{label:`Hold ${NAMES[b.col]} on the bottom`, moves:b.rot, kind:'rot'}] : []), {label, moves:b.sol || '', kind:'cross'}]}); }
    // ---- the pairs: keep the best few ways after each one, so an early choice can pay off later ----
    const solvedIn = n => okCross(n) ? [0,1,2,3].filter(k => okSlot(n, k)).length : -1, YP = YS.map(perm), LIFT = ["R U R'", "R U' R'", "R U2 R'"];
    const pairName = (s, k) => { const [a, b] = [[22,13],[22,40],[49,40],[49,13]][k]; return `${NAMES[s[a]]}-${NAMES[s[b]]}`; };
    function next(w, lastPair){ const out = [];
      const tryFrom = (s, pre, tabs) => { for (let y=0;y<4;y++){ const r = act(s, YP[y]), n = norm(r); for (const t of tabs) for (let k=0;k<4;k++){ if (okSlot(n, k)) continue; for (const e of t.get(k + ':' + pairKey(n, k)) || []){ const q = act(r, e.p), m = norm(q), g = solvedIn(m); if (g <= w.g) continue;
              if (e.set === 'ZBLS' ? !upEdges(m) : e.set !== 'F2L' && e.set !== 'Adv F2L' && !upAll(m)) continue;
              const mv = Cube.simplify([pre, YS[y], e.mv].filter(Boolean).join(' ')); out.push({s:q, m, g, k:kFull(m), cost:w.cost + price(mv) + LOOK, from:w, mv, e, pn:g > w.g + 1 ? '' : pairName(r, k)}); } } } };
      tryFrom(w.s, '', lastPair ? [...PT, ...LT] : PT);
      // a pair stuck in another open slot: lift that slot's pieces out first
      const stuck = !out.length || (() => { const n = norm(w.s); return [0,1,2,3].every(k => okSlot(n, k) || [pairKey(n, k)].some(v => (v/100|0) >= 15 && ![18,20,36,38,45,47].includes(v/100|0) || [23,12,21,41,50,39,48,14].includes(v%100))); })();
      if (stuck) for (let y=0;y<4;y++){ const r = act(w.s, YP[y]); if (okSlot(norm(r), 0)) continue; for (const l of LIFT){ const q = act(r, perm(l)); if (solvedIn(norm(q)) < w.g) continue; tryFrom(q, [YS[y], l].filter(Boolean).join(' '), PT); } }
      return out; }
    let best = null;
    const keep = w => { const l = last(w.m); if (!l) return; const cost = w.cost + l.cost; if (!best || cost < best.cost) best = {cost, w, l}; };
    for (const b of starts){ const m0 = norm(b.s); let beam = [{s:b.s, m:m0, g:solvedIn(m0), cost:b.cost, base:b}]; if (beam[0].g < 0) continue;
      for (let guard=0; guard<8 && beam.length; guard++){ const nx = new Map(); for (const w of beam){ if (w.g === 4){ keep(w); continue; } for (const x of next(w, w.g === 3)){ if (x.g === 4){ keep(x); continue; } const key = x.m.join(''), was = nx.get(key); if (!was || x.cost < was.cost) nx.set(key, x); } }
        // nothing fits: every pair has pieces stuck in two other slots. Take one slot's out and look again
        if (!nx.size && !best) for (const w of beam) if (w.g < 4) for (let y=0;y<4;y++){ const r = act(w.s, YP[y]); if (okSlot(norm(r), 0)) continue; for (const l of LIFT){ const q = act(r, perm(l)), m = norm(q); if (solvedIn(m) < w.g) continue; const mv = Cube.simplify([YS[y], l].filter(Boolean).join(' ')); nx.set(m.join(''), {s:q, m, g:w.g, cost:w.cost + price(mv) + LOOK, from:w, mv, e:null}); } }
        beam = [...nx.values()].sort((x, y) => (x.cost - 8*x.g) - (y.cost - 8*y.g)).slice(0, 6); } }
    if (!best) return null;
    const chain = []; let w = best.w; while (w.from){ chain.unshift(w); w = w.from; } const steps = w.base.steps.slice(); let g = w.g;
    for (const x of chain){ if (!x.e){ steps.push({label:'Take a piece out of a slot', moves:x.mv, kind:'free'}); continue; } const plus = x.g - g, a = g + 1; g = x.g; steps.push({label:`${plus > 1 ? `Pairs ${a} and ${x.g}` : `Pair ${a}: ${x.pn}`} · ${x.e.c.name}`, moves:x.mv, kind:'f2l', id:x.e.c.id}); }
    const lastSet = chain.length ? (chain[chain.length-1].e || {}).set : ''; if (upAll(best.w.m) && !/^(WV|SV|OCLS)$/.test(lastSet)) steps.push({label:'OLL skip', moves:'', kind:'oll'});
    steps.push(...best.l.steps); const line = steps.map(x => x.moves).filter(Boolean).join(' '); if (!Cube.isSolved(Cube.apply(start, line))) return null;
    return {steps, total:steps.reduce((t, x) => t + count(x.moves).m, 0), cost:best.cost}; }
  return {solve};
};
