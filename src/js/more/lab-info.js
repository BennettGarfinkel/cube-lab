// ---------- what each puzzle in More teaches. Pure data and checks, used by the page, the worker and the tests ----------
// a set: [id, name, one-line description, kind of goal, picture, turns that may come first (AUF), on by default]
const LabInfo = (E, C, S, SETS) => {
  const U4 = ['', 'U', "U'", 'U2'], U3 = ['', 'U', "U'"], U5 = ['', 'U', "U'", 'U2', "U2'"], NO = [''], CB = 'Yellow on top, green in front.';
  // cols: the color each side shows in Learn (which face's color). Cubes and Skewb are learned with yellow on top, like the 3x3
  const FLIP = [3,4,2,0,1,5], cubes = n => ({q:() => C.nxn(n), cols:FLIP, hold:CB, n});
  const PZ = {
    '333oh':{...cubes(3), sets:[['ooll','OLL','Top side one color, with one hand','oll','top',U4],['opll','PLL','Pieces in the right order, with one hand','all','top',U4],['ocm','CMLL','Roux corners, with one hand','cmll','top',U4]], drills:['ll']},
    '444':{...cubes(4), sets:[['c4','Last centers','The last two centers, on the top and front','cen','iso',NO],['e4','Last edges','The last two edges, side by side in front','pairs','iso',NO],['opar','OLL parity','One edge flipped','all','top',NO],['opa4','OLL with parity','The flipped edge and the corners in one alg, for when every other edge is right','oll','top',U4],['ppar','PLL parity','Pieces swapped in a way a 3x3 never has','all','top',U4],['b4ll','OLL','Your 3x3 OLL, once the edges are paired','oll','top',U4],['p4ll','PLL','Your 3x3 PLL, to finish','all','top',U4]], drills:['cen','cen2','edges']},
    '555':{...cubes(5), sets:[['c5','Last centers','The last two centers, on the top and front','cen','iso',NO],['l2e','Last edges','The last two edges, at the top front and top back','all','top',NO],['b5ll','OLL','Your 3x3 OLL, once the edges are paired','oll','top',U4],['p5ll','PLL','Your 3x3 PLL, to finish','all','top',U4]], drills:['cen','cen2','edges']},
    '666':{...cubes(6), sets:[['c6','Last centers','The last two centers, on the top and front','cen','iso',NO],['l2e','Last edges','The last two edges, for the layer next to the outside','all','top',NO],['opar6','OLL parity','One edge flipped','all','top',NO],['ppar6','PLL parity','Pieces swapped in a way a 3x3 never has','all','top',U4],['b6ll','OLL','Your 3x3 OLL, once the edges are paired','oll','top',U4],['p6ll','PLL','Your 3x3 PLL, to finish','all','top',U4]], drills:['cen','cen2','edges']},
    '777':{...cubes(7), sets:[['c7','Last centers','The last two centers, on the top and front','cen','iso',NO],['l2e','Last edges','The last two edges, for the layer next to the outside','all','top',NO],['b7ll','OLL','Your 3x3 OLL, once the edges are paired','oll','top',U4],['p7ll','PLL','Your 3x3 PLL, to finish','all','top',U4]], drills:['cen','cen2','edges']},
    pyram:{q:C.pyra, cols:[0,1,2,3], hold:'Green in front, yellow on the bottom.', sets:[['l3e','Last 3 edges','The beginner last layer, after a full bottom layer','tips','iso',U3],['l4e','Last 4 edges','After a V: two bottom edges and the centers','tips','iso',U3],['l3c','Last 3 centers','All six edges are in and only centers are twisted','tips','iso',NO]], drills:['v']},
    skewb:{q:() => C.skewb(1), cols:FLIP, hold:CB, sets:[['sint','Intermediate','Sledgehammers and hedgeslammers, one after another','all','iso',NO],['sadv',"Sarah's Advanced",'Everything after the first layer in one alg','all','iso',NO],['seg2','EG2','The first layer is one color, but its corners go around the wrong way. This solves it all in one alg','all','iso',NO]], drills:['layer']},
    sq1:{sq:1, hold:'White on top, with the slash just left of the front edge.', sets:[['scs','Cubeshape','Turn any shape back into a cube','shape','sq',NO],['sco','Corners up','Every white corner on top','co','sq',NO],['seo','Edges up','Then every white edge on top','ob','sq',NO],['obl','Both layers','Corners and edges at once, in place of the last two sets','ob','sq',NO],['scp','Corner order','Corners in the right order','cp','sq',NO],['sep','Edge order','Edges in the right order, parity included','ep','sq',NO],['csp','Shape and parity','Two algs for each shape. When one of them would leave parity, the other one does not','shape','sq',NO]], drills:['shape','last']},
    minx:{q:C.mega, cols:null, hold:'Gray on top.', sets:[['meo','Edge flip','Step 1 of 4: a star on top','meo','top',U5],['mco','Corner twist','Step 2 of 4: finish the top side','oll','top',U5],['mep','Edge order','Step 3 of 4: move edges only','all','top',U5],['mcp','Corner order','Step 4 of 4: move corners only','all','top',U5],['moll','Full OLL','The whole top side in one alg','oll','top',U5],['mpll','Full PLL','Every last piece in one alg','all','top',U5]], drills:['star','ll']},
    // learned with the first center, white, on the bottom
    fto:{q:C.fto, cols:null, hold:'White on the bottom, yellow on top, with a corner facing you.', sets:[['fpf','Pairs','Step 1 of 2: pair every top corner with a top triangle','fpf','top',U3],['ftc','Finish the triples','Step 2 of 2: put the pairs and the side triangles in place','all','top',U3],['f3t','Last three triples','Both steps in one alg','all','top',U3],['flb','Last bottom triple','The last bottom corner with its two triangles, in the front right. The picture is from above, with the sides folded out flat','flb','iso',U3],['fl2','Last two centers','The edges are in and some triangles are swapped','fl2','iso',NO]], drills:['fcen','ftri','fc2','flbt','ll']}};
  const once = S.once, q = ev => once('q' + ev, () => { const z = PZ[ev].q(); z.same = true; return z; }), all = z => [...Array(z.N).keys()];
  if (true) PZ.minx.colsOf = () => { const z = q('minx'), p = S.flipHold(z, 11); return [...Array(12).keys()].map(f => S.faceIn(z, p, f)); };
  PZ.fto.colsOf = () => { const z = q('fto'), p = S.holds(z).find(h => S.faceIn(z, h, 7) === 0) || z.id; return [...Array(8).keys()].map(f => S.faceIn(z, p, f)); };
  const cols = ev => PZ[ev].cols || once('cols' + ev, PZ[ev].colsOf);
  // the places a goal looks at, and how: 'c' = must show the right color
  const top = z => { const u = z.move('U') || z.id; return all(z).filter(i => u[i] !== i); };
  const mask = (ev, kind) => once('m' + ev + kind, () => { const z = q(ev), A = all(z), T = new Set(top(z)), low = A.filter(i => !T.has(i)), n = PZ[ev].n; let pc; const P = () => { if (!z.gens) z.gens = n ? ['U','R','F','L','D','B'] : [...new Set(['U'])]; return C.pieces(z); };
      if (kind === 'tips'){ const t = new Set(['u','l','r','b'].flatMap(x => A.filter(i => z.move(x)[i] !== i))); return A.filter(i => !t.has(i)); }
      if (kind === 'oll') return low.concat([...T].filter(i => z.face[i] === 0));
      if (kind === 'meo'){ pc = P(); return low.concat(pc.filter(p => p.length === 2).flat().filter(i => T.has(i) && z.face[i] === 0)); }
      // FTO: M.last is what the last three triples are made of
      if (kind[0] === 'f' && ev === 'fto'){ const {H, T:R, low:lo} = S.ftoPlan(z), L = new Set([...T, ...lo]); if (kind === 'fpf') return A.filter(i => !L.has(i) || (z.face[i] === 0)); if (kind === 'flb') return A.filter(i => !L.has(i)); if (kind === 'fl2') return A.filter(i => ['D','B','L','R'].some(k => H[k].all.includes(i)) || [1, 2].some(k => R[k].c.includes(i) || R[k].ord.includes(i))); }
      if (kind === 'cmll'){ const c = z.P.stickers.map(s => s.c.map(v => Math.abs(v) > .4 ? Math.sign(v) : 0)); return A.filter(i => c[i][0] !== 0 && (c[i][1] < 0 || c[i][2] !== 0 || Math.abs(z.P.stickers[i].c[0]) > .999 && c[i][1] === 0) && !(c[i][1] > 0 && c[i][2] === 0)).filter(i => !(c[i][0] !== 0 && c[i][1] === 0 && c[i][2] === 0)); }
      if (kind === 'cen') return A.filter(i => z.P.stickers[i].c.filter(v => Math.abs(v) > 1 - 1.5/n).length === 1);
      return A; });
  const paired = (ev, st) => { const z = q(ev), n = PZ[ev].n, P = S.bigPlan(z, n); return P.pairs.every(([a, b, x, y]) => z.face[st[a]] === z.face[st[x]] && z.face[st[b]] === z.face[st[y]]); };
  const def = (ev, set) => (PZ[ev].allSets || PZ[ev].sets).find(s => s[0] === set);
  // is the goal of a set reached (in any way of holding the puzzle, and with the top turned any amount)?
  function reached(ev, set, st){ const d = def(ev, set), k = d[3]; if (PZ[ev].sq){ const G = S.sqx.goal; return k === 'shape' ? S.sqx.square(st.s) : G[k](st); }
    const z = q(ev), f = z.face, M = mask(ev, k === 'pairs' ? 'cen' : k); if (k === 'pairs' && !paired(ev, st)) return false;
    const Hs = S.holds(z); for (const a of d[5]){ const s = a ? z.apply(st, a) : st; for (const p of Hs){ const m = {}; let ok = true; // p says which color belongs on which side
          for (const i of M) if (f[s[p[i]]] !== f[i]){ ok = false; break; } if (ok) return true; } }
    return false; }
  const white = (z, st) => { const D = z.face.map((f, i) => f === 3 ? i : -1).filter(i => i >= 0), f = z.face; if (!D.every(i => f[st[i]] === f[st[D[0]]])) return st; let b = null; for (const h of S.holds(z)){ const s = Uint16Array.from(st, v => h[v]); if (f[s[D[0]]] !== 3) continue; let n = 0; for (let i=0;i<z.N;i++) if (f[s[i]] === f[i]) n++; if (!b || n > b.n) b = {n, s}; } return b ? b.s : st; };
  // the state a case starts from, held the way it's taught
  function start(ev, set, a){ if (PZ[ev].sq) return C.sq.run(C.sq.solved(), C.sq.inv(a)); const z = q(ev), p = z.alg(a); if (!p) return null; const st = z.run(z.id, C.invP(p)); if (ev === 'skewb') return white(z, st); if (!/[xyzMESmrludfb]|\d*[RUFLDB]w/.test(a) || ev === 'pyram') return st;
    let b = null; for (const h of S.holds(z)){ const s = z.run(st, h); let n = 0; for (let i=0;i<z.N;i++) if (z.face[s[i]] === z.face[i]) n++; if (!b || n > b.n) b = {n, h}; }
    // turn the whole thing so most of it is where it belongs, but only if the alg still works from there
    return b.h.every((v, i) => v === i) ? st : z.run(z.id, C.invP(p)); }
  // does this alg solve that state? returns the turn needed first, or null
  function solves(ev, set, st, a){ const d = def(ev, set); if (PZ[ev].sq){ const l = C.sq.parse(a); if (!l) return null; const z = C.sq.run(st, l); return z && reached(ev, set, z) ? '' : null; }
    const z = q(ev), p = z.alg(a); if (!p) return null; for (const u of d[5]){ const s = z.run(u ? z.apply(st, u) : st, p); if (reached(ev, set, s)) return u; } return null; }
  // setup moves for a case. Pyraminx gets a different way there, so the setup doesn't spell out the alg backwards
  const R = n => Math.floor(Math.random()*n), pick = l => l[R(l.length)];
  function setup(ev, set, a){ const d = def(ev, set); if (PZ[ev].sq) return C.sq.inv(a); const z = q(ev), u = pick(d[5]), v = pick(d[5]);
    if (ev === 'pyram'){ let st = start(ev, set, a); if (u) st = z.apply(st, u); const w = S.pyShort(z, st); if (w) return C.back(w).join(' '); }
    return C.tidy(z, [...C.toks(z.inv(a)), v].filter(Boolean)).join(' '); }

  // ---- step drills: a scramble for one step, and a good answer to it ----
  const ST = {ll:['Last layer','A scramble with everything done but the last layer.'], cen:['First two centers','A full scramble. Stop when white and yellow are done.'], cen2:['Last four centers','White and yellow are done. Build the other four.'], edges:['Edge pairing','All the centers are done. Pair up every edge.'],
    v:['V','Solve two edges of one side and all four centers.'], layer:['First layer','Solve one side with its four corners.'], shape:['Cubeshape','Turn it back into a cube.'], last:['After cubeshape','It is already a cube. Solve the rest.'], star:['Star','The five edges around the bottom.'], fcen:['First center','Three edges and three triangles of one color.'], ftri:['First two triples','The first center is done. Add two corners, each with its two triangles.'], fc2:['Last three centers','One center and two triples are done. Build the other three centers.'], flbt:['Last bottom triple','Only the last bottom corner and the top are left.']};
  const rnd = (ev, n) => { const z = q(ev), g = ev === 'skewb' ? ['R','F','L','B'] : ev === 'minx' ? C.MF : C.FF, o = []; let l = ''; while (o.length < n){ const m = pick(g); if (m === l) continue; l = m; o.push(m + pick(ev === 'minx' ? ['', "'", '2', "2'"] : ['', "'"])); } return o.join(' '); };
  const algs = id => SETS[id].map(c => c[2]);
  // now and then the step is done already, so ask again
  function drill(ev, k){ let r = null; for (let i=0;i<8;i++){ r = drill1(ev, k); if (r && r.steps.reduce((n, s) => n + s.w.length, 0) > 1) return r; } return r; }
  function drill1(ev, k){ const P = PZ[ev], hold = P.hold;
    if (ev === 'sq1'){ if (k === 'shape'){ for (;;){ const scr = E.sq1Scramble(), r = S.sq1(scr); if (r && r.steps[0].k === 'Cubeshape') return {scr, hold, steps:r.steps.slice(0, 1)}; } }
      const r = S.sq1(C.sq.inv([...Array(3)].map(() => pick(algs('sep'))).concat(pick(algs('scp')), pick(algs('obl'))).slice(0, 5).reverse().slice(0, 2).join(' '))); const scr = [pick(algs('sep')), pick(algs('scp')), pick(algs('obl'))]; let st = C.sq.solved(), out = []; for (const a of scr){ const w = C.sq.parse(C.sq.inv(a)); const z = C.sq.run(st, w); if (z){ st = z; out.push(...w); } } out = C.sq.tidy(out); const s2 = S.sq1(C.sq.str(out)); return {scr:C.sq.str(out), hold, steps:s2 ? s2.steps : []}; }
    const z = q(ev);
    if (k === 'v'){ const st = z.apply(z.id, z.P.scramble().replace(/ [ulrb]'?/g, '')), w = S.pyShort(z, st), scr = C.back(w).join(' '), r = S.pyram(z, z.apply(z.id, scr)); return {scr, hold, r, steps:r.steps.slice(0, 1)}; }
    if (k === 'layer'){ const scr = rnd(ev, 9), r = S.skewb(z, z.apply(z.id, scr)); return {scr, hold:'White on top, green in front. These are alg letters: R, F, L and B are the top corners.', r, steps:r.steps.slice(0, 1)}; }
    if (k === 'star'){ const scr = rnd(ev, 30), r = S.minx(z, z.apply(z.id, scr), 1); return {scr, hold:'White on top, green in front.', r, steps:r.steps.slice(0, 1)}; }
    if (k === 'fcen'){ const scr = rnd(ev, 25), r = S.fto(z, z.apply(z.id, scr), 1); return {scr, hold:'White on top and green below it, with a corner facing you.', r, steps:r.steps}; }
    if (k === 'ftri' || k === 'fc2' || k === 'flbt'){ const W = S.ftoPlan(z).W, l = k === 'ftri' ? W.d : k === 'fc2' ? W.c1 : W.lb, o = []; let n = 0; while (o.length < (k === 'flbt' ? 16 : 26)) o.push(...pick(l)); const w = C.tidy(z, o), st = z.apply(z.id, w.join(' ')), r = S.ftoFrom(z, st, k === 'ftri' ? 1 : k === 'fc2' ? 3 : 6, k === 'ftri' ? 3 : k === 'fc2' ? 6 : 7); return r && {scr:w.join(' '), hold:'White on top and green below it, with a corner facing you. Scramble it from solved.', r, steps:r.steps}; }
    if (k === 'll'){ const u = () => pick(ev === 'minx' ? U5 : ev === 'fto' ? U3 : U4), L = LLS(ev), a = L.map(id => pick(algs(id))), w = C.tidy(z, [u(), ...a.slice().reverse().flatMap(x => [...C.toks(z.inv(x)), u()])].filter(Boolean));
      return {scr:w.join(' '), hold, ll:1, steps:llSteps(ev, L, w)}; }
    if (k === 'cen'){ const scr = z.P.scramble(), r = S.big(z, z.apply(z.id, scr), P.n, null, 1); return {scr, r, hold:'White on top, green in front.', steps:r.steps.filter(s => s.k === 'First two centers')}; }
    // cen2 and edges: shuffle with move groups that leave the finished part alone
    const lib = k === 'cen2' ? S.bigLib(z, P.n).base : S.edgeLib(z, P.n), M = mask(ev, 'cen').filter(i => k === 'edges' || z.face[i] === 0 || z.face[i] === 3), kept = new Set(M), f = z.face, ok = once('dl' + ev + k, () => lib.filter(x => M.every(i => x.p[i] === i || (kept.has(x.p[i]) && f[x.p[i]] === f[i])))), out = []; let g = 0;
    while (out.length < (k === 'cen2' ? 22 + 5*P.n : 20 + 6*P.n) && g++ < 400) out.push(...pick(ok).w); const w = C.tidy(z, out), scr = w.join(' '), r = S.big(z, z.apply(z.id, scr), P.n, null, 1);
    return {scr, r, hold:'White on top, green in front.', steps:r.steps.filter(s => s.k === (k === 'cen2' ? 'Last four centers' : 'Edge pairing'))}; }
  // the auto solver's answer to a drill scramble you've already done, the same one drill() gives with a new scramble
  function answer(ev, k, scr){ const P = PZ[ev], hold = P.hold; if (ev === 'sq1'){ const r = S.sq1(scr); return r && {scr, hold, steps:k === 'shape' ? r.steps.slice(0, 1) : r.steps}; }
    const z = q(ev), st = z.apply(z.id, scr), one = r => r && {scr, hold, r, steps:r.steps.slice(0, 1)};
    if (k === 'v') return one(S.pyram(z, st)); if (k === 'layer') return one(S.skewb(z, st)); if (k === 'star') return one(S.minx(z, st, 1)); if (k === 'fcen') return one(S.fto(z, st, 1));
    if (k === 'ftri' || k === 'fc2' || k === 'flbt'){ const r = S.ftoFrom(z, st, k === 'ftri' ? 1 : k === 'fc2' ? 3 : 6, k === 'ftri' ? 3 : k === 'fc2' ? 6 : 7); return r && {scr, hold, r, steps:r.steps}; }
    if (k === 'll') return {scr, hold, ll:1, steps:llSteps(ev, LLS(ev), C.toks(scr))};
    const r = S.big(z, st, P.n, null, 1), nm = {cen:'First two centers', cen2:'Last four centers', edges:'Edge pairing'}[k]; return r && {scr, hold, r, steps:r.steps.filter(s => s.k === nm)}; }
  const LLS = ev => ev === 'minx' ? ['moll','mpll'] : ev === 'fto' ? ['f3t'] : ['ooll','opll'];
  function llSteps(ev, L, w){ const z = q(ev); let st = z.apply(z.id, w.join(' ')); const out = []; for (const id of L){ if (reached(ev, id, st)) continue; let b = null; const d = def(ev, id); for (const c of SETS[id]){ const p = z.alg(c[2]); for (const u of d[5]){ const s = z.run(u ? z.apply(st, u) : st, p); if (reached(ev, id, s)){ const n = C.toks(c[2]).length; if (!b || n < b.n) b = {n, s, w:[u, ...C.toks(c[2])].filter(Boolean), c:c[0], set:id}; break; } } } if (!b) return out; st = b.s; out.push({k:d[1], w:b.w, c:b.c, set:id}); }
    return out; }
  // ---- auto solve ----
  // the scramble is read by the same engine that draws it. Megaminx scrambles turn the whole puzzle over, so it's put back upright first
  function solve(ev, scr){ if (ev === 'sq1') return S.sq1(scr); const z = q(ev), P = PZ[ev], M = z.P; let st = [...z.id]; for (const t of scr.trim().split(/\s+/)){ const r = M.parse(t); if (!r) return null; for (let i=0;i<r[1];i++) st = M.turn(st, r[0]); } st = Uint16Array.from(st);
    if (ev === 'minx'){ C.pieces(z); const cen = z.pcs.find(p => p.length > 3), up = S.holds(z).find(h => { const s = z.run(st, h); return cen.every(i => s[i] === i); }), r = S.minx(z, z.run(st, up)); return r && {...r, hold:C.compose(up, r.hold)}; }
    return ev === 'pyram' ? S.pyram(z, st) : ev === 'skewb' ? S.skewb(z, st) : ev === 'fto' ? S.fto(z, st) : P.n > 3 ? S.big(z, st, P.n) : null; }
  // the colors before the first move of a solve, in the hold it's written for
  const colorsAt = (ev, scr, hold) => { const z = q(ev); return {z}; };
  return {PZ, q, cols, mask, def, reached, start, solves, setup, drill, answer, solve, ST, paired}; };
/*labcore>*/
