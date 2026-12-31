// ---------- auto solvers. sets: the Learn algs by set id, each case {n, a:[algs]} ----------
const LabSolve = (E, C, SETS) => {
  const sets = {}; for (const k of Object.keys(SETS)) Object.defineProperty(sets, k, {get:() => SETS[k].map(c => ({n:c[0], a:c.slice(2)})), enumerable:true});
  const perm = (q, w) => w.reduce((p, t) => C.compose(p, q.move(t)), q.id), mem = {};
  const once = (k, f) => mem[k] || (mem[k] = f());
  // every way to hold the puzzle: sticker maps, one per rotation
  const holds = q => q.syms || (q.syms = (() => { const n = q.P.faces.map(f => f.n), {dot, cross, unit} = E, out = [], b = [n[0], n.find(v => Math.abs(dot(v, n[0])) < .999)], fr = (a, c) => { const x = a, z = unit(cross(a, c)), y = cross(z, x); return [x, y, z]; }, A = fr(...b);
    const at = new Map(q.P.stickers.map((s, i) => [C.key(s.c), i]));
    for (const u of n) for (const v of n){ if (Math.abs(dot(u, v) - dot(b[0], b[1])) > 1e-6) continue; const B = fr(u, v), M = [0,1,2].map(i => [0,1,2].map(j => A[0][j]*B[0][i] + A[1][j]*B[1][i] + A[2][j]*B[2][i]));
      const p = q.P.stickers.map(s => at.get(C.key(E.mv(M, s.c)))); if (p.some(x => x === undefined)) continue; out.push(Uint16Array.from(p)); }
    out.sort((x, y) => (y.every((v, i) => v === i) ? 1 : 0) - (x.every((v, i) => v === i) ? 1 : 0)); return out; })());
  // the state as seen in another hold, with the pieces renamed so solved is still solved
  const rehold = (q, st, p) => { const o = new Uint16Array(q.N); for (let i=0;i<q.N;i++) o[p[i]] = p[st[i]]; return o; };
  const faceIn = (q, p, f) => { const i = q.face.indexOf(f); return q.face[C.invP(p)[i]]; };   // which face (color) sits at f in this hold
  // cases of a set as effects, best first; pre = the turns that may come first (AUF)
  const table = (q, id, mask, pre) => once(q.ev + id + pre.length, () => { const m = new Map(), key = st => { let s = ''; for (const i of mask) s += String.fromCharCode(48 + q.face[st[i]]); return s; };
    const post = pre.map(a => a ? q.alg(a) : q.id), list = (Array.isArray(id) ? id : [id]).flatMap(k => sets[k].map(c => ({c, set:k})));
    for (const {c, set} of list) for (const [ai, a] of c.a.slice(0, 1).entries()){ const p = q.alg(a); if (!p) continue; const n = C.toks(a).length;
      for (const [x, pa] of pre.entries()) for (const [y] of pre.entries()){ // pre, alg, post solves it
        const st = q.run(q.id, C.invP([post[x], p, post[y]].reduce(C.compose))), k = key(st), len = n + (pa ? 1 : 0) + (pre[y] ? 1 : 0), o = m.get(k); if (!o || len < o.len) m.set(k, {len, w:C.tidy(q, [pa, ...C.toks(a), pre[y]].filter(Boolean)), c, set}); } }
    m.key = key; return m; });
  const at = (q, st, w) => q.run(st, perm(q, w));

  // ---- Pyraminx: a V (two bottom edges and every center), then one last-four-edges alg ----
  function pyram(q, st0){ const N = q.N, all = [...Array(N).keys()], tips = all.filter(i => ['u','l','r','b'].some(t => q.move(t)[i] !== i)), noTip = all.filter(i => !tips.includes(i));
    const T = once('pyT', () => { const pre = ['', 'U', "U'"], t = table(q, 'l4e', noTip, pre); let k = noTip.slice(); for (const {a} of sets.l4e) for (const x of a){ const s = q.apply(q.id, x); k = k.filter(i => q.face[s[i]] === q.face[i]); } const u = q.move('U'); return {t, keep:k.filter(i => u[i] === i)}; });
    const G = ['U','L','R','B'].flatMap(f => [f, f + "'"]).map(t => [t, q.move(t)]); let best = null;
    for (const p of holds(q)){ const s = rehold(q, st0, p); let hit = null;
      const goal = x => { for (const i of T.keep) if (q.face[x[i]] !== q.face[i]) return false; return true; };
      const rec = (x, d, last, w) => { if (d === 0){ if (goal(x)){ hit = {w:w.slice(), x}; return true; } return false; } for (const [t, m] of G){ if (t[0] === last) continue; w.push(t); if (rec(q.run(x, m), d-1, t[0], w)) return true; w.pop(); } return false; };
      const cap = best ? best.v.length : 6; for (let d=0; d<=cap && !hit; d++) rec(s, d, '', []); if (!hit) continue;
      const e = T.t.get(T.t.key(hit.x)), done = noTip.every(i => q.face[hit.x[i]] === q.face[i]); if (!e && !done) continue; const w2 = done ? [] : e.w, n = hit.w.length + w2.length; if (!best || n < best.n) best = {n, v:hit.w, l:w2, c:e && e.c, p}; }
    let s = rehold(q, st0, best.p); s = at(q, s, [...best.v, ...best.l]); const tp = []; for (const t of 'ulrb') for (const x of [t, t + "'"]){ const m = q.move(t); if (tips.some(i => m[i] !== i && q.face[s[i]] !== q.face[i]) && tips.filter(i => m[i] !== i).every(i => q.face[q.run(s, q.move(x))[i]] === q.face[i])) tp.push(x); }
    return {hold:best.p, steps:[{k:'V', w:best.v, why:'Two bottom edges and all four centers.'}, {k:'Last 4 edges', w:best.l, c:best.c && best.c.n, set:'l4e'}, {k:'Tips', w:tp}]}; }
  // the fewest turns for a Pyraminx or Skewb state: a table of every state, by distance from solved (built once)
  // Pyraminx: 6 edges and 4 centers, tips left out: 933,120 states
  const pyOpt = q => once('pyO', () => { const pcs = C.pieces(Object.assign(q, {gens:['U','L','R','B','u','l','r','b']})), ed = pcs.filter(p => p.length === 2), ce = pcs.filter(p => p.length === 3 && !['u','l','r','b'].some(t => q.move(t)[p[0]] !== p[0]));
    const mv = ['U','L','R','B'].map(t => q.move(t)), code = st => { const at = new Uint16Array(q.N); st.forEach((v, i) => { at[v] = i; }); let o = 0, f = 0, c = 0; const pos = ed.map(e => { const a = at[e[0]], k = ed.findIndex(z => z.includes(a)); f = f*2 + (ed[k][0] === a ? 0 : 1); return k; }); for (let i=0;i<5;i++) o = o*6 + pos[i]; ce.forEach(z => { const a = at[z[0]], y = ce.find(v => v.includes(a)); c = c*3 + y.indexOf(a); }); return (o*32 + (f >> 1))*81 + c; };
    // move tables on (edge place, flip) and center twist
    const eT = mv.map(m => ed.map((e, k) => [0,1].map(f => { const a = m[e[f]], j = ed.findIndex(z => z.includes(a)); return [j, ed[j][0] === a ? 0 : 1]; }))), cT = mv.map(m => ce.map(z => { return z.map(i => z.indexOf(m[i])); }));
    const D = new Uint8Array(7776*32*81).fill(255); let cur = [code(q.id)], d = 0; D[cur[0]] = 0;
    const nb = (c, m) => { const ct = c % 81, r = (c - ct)/81, f = r % 32, o = (r - f)/32; const P = [0,0,0,0,0]; let x = o; for (let i=4;i>=0;i--){ P[i] = x % 6; x = (x - P[i])/6; } let o2 = 0, f2 = 0; for (let i=0;i<5;i++){ const t = eT[m][P[i]][(f >> (4-i)) & 1]; o2 = o2*6 + t[0]; f2 = f2*2 + t[1]; } let c2 = 0; const tw = [Math.floor(ct/27), Math.floor(ct/9) % 3, Math.floor(ct/3) % 3, ct % 3]; for (let i=0;i<4;i++) c2 = c2*3 + cT[m][i][tw[i]]; return (o2*32 + f2)*81 + c2; };
    while (cur.length){ d++; const nx = []; for (const c of cur) for (let m=0;m<4;m++){ let x = c; for (let k=0;k<2;k++){ x = nb(x, m); if (D[x] === 255){ D[x] = d; nx.push(x); } } } cur = nx; }
    return {D, code, nb}; });
  function pyShort(q, st){ const {D, code, nb} = pyOpt(q); let c = code(st); const w = []; while (D[c]){ let hit = false; for (let m=0;m<4 && !hit;m++){ let x = c; for (let k=1;k<=2;k++){ x = nb(x, m); if (D[x] === D[c]-1){ w.push('ULRB'[m] + (k === 2 ? "'" : '')); c = x; hit = true; break; } } } if (!hit) return null; } return w; }

  // ---- Skewb: the bottom layer, then sledgehammers and hedgeslammers. Letters are the corners in the way you hold it ----
  function skewb(q, st0){ const N = q.N, layer = q.P.stickers.map((s, i) => i).filter(i => q.P.stickers[i].c[1] < -.2), G = ['R','F','L','B'].flatMap(f => [f, f + "'"]).map(t => [t, q.move(t)]), Y = ['', 'y', 'y2', "y'"];
    const T = once('skT', () => { const all = [...Array(N).keys()], key = st => { let s = ''; for (const i of all) s += q.face[st[i]]; return s; }, m = new Map([[key(q.id), {n:0, w:[]}]]);
      const add = (a, c, set) => { const p0 = q.alg(a); for (const y of Y) for (const z of Y){ const w = [y, ...C.toks(a)].filter(Boolean); let p = perm(q, w); // bring it back to the same hold
            for (const r of Y){ const f = r ? C.compose(p, q.alg(r)) : p, st = q.run(q.id, C.invP(f)); if (!layer.every(i => q.face[st[i]] === q.face[i])) continue; const k = key(st), n = w.filter(t => !/[xyz]/.test(t)).length, o = m.get(k); if (!o || n < o.n) m.set(k, {n, w:[...w, r].filter(Boolean), c, set}); } } };
      for (const s of ['sint', 'sadv']) for (const c of sets[s]) add(c.a[0], c, s);
      // anything the sets don't list: more sledges in a row
      const base = [...m.values()].filter(e => e.set === 'sint' && e.n === 4), Q = [...m.entries()]; for (let i=0;i<Q.length;i++){ const [k, e] = Q[i]; if (e.n > 20) continue; const st = q.run(q.id, C.invP(perm(q, e.w))); for (const b of base){ const s2 = q.run(q.id, C.invP(perm(q, [...b.w, ...e.w]))), kk = key(s2); if (!m.has(kk)){ const v = {n:b.n + e.n, w:[...b.w, ...e.w], seq:1}; m.set(kk, v); Q.push([kk, v]); } } }
      return {m, key}; });
    const track = layer.filter(i => i !== undefined), one = C.pieces(Object.assign(q, {gens:['R','F','L','B','r','f','l','b']})).filter(p => p.length === 3 && p.some(i => q.P.stickers[i].c[1] < -.9)).map(p => p[0]); let best = null;
    // the bottom center never moves with these turns, so it picks the color; corners stay in their own set of four, so half the names don't fit
    const orb = once('skB', () => { const o = new Int8Array(N).fill(-1); let n = 0; for (let i=0;i<N;i++) if (o[i] < 0){ const z = [i]; o[i] = n; while (z.length){ const x = z.pop(); for (const [, m] of G) if (o[m[x]] < 0){ o[m[x]] = n; z.push(m[x]); } } n++; } return o; });
    const fix = q.P.stickers.findIndex(x => x.c[1] < -.99 && Math.abs(x.c[0]) + Math.abs(x.c[2]) < .01), cor = layer.find(i => i !== fix);
    for (const p of holds(q)) for (const r of holds(q)){ if (best && best.tried > 14 && best.n < 20) break; const s = new Uint16Array(N); for (let i=0;i<N;i++) s[p[i]] = r[st0[i]]; if (q.face[s[fix]] !== q.face[fix] || !s.every((v, i) => orb[v] === orb[i])) continue;
      const pos = one.map(w => s.indexOf(w));
      let hit = null; const rec = (P, d, last, w) => { if (!d) return P.every((x, i) => x === one[i]) ? (hit = w.slice(), true) : false; if (!d) return false; for (const [t, m] of G){ if (t[0] === last) continue; w.push(t); if (rec(P.map(x => m[x]), d-1, t[0], w)) return true; w.pop(); } return false; };
      const cap = best ? Math.min(7, best.v.length + 1) : 8; for (let d=0; d<=cap && !hit; d++) rec(pos, d, '', []); if (!hit) continue;
      const x = at(q, s, hit), e = T.m.get(T.key(x)); if (!e) continue; const n = hit.length + e.n; if (!best || n < best.n) best = {n, v:hit, e, p, tried:(best ? best.tried : 0)}; best.tried++; }
    if (!best) return null; return {hold:best.p, steps:[{k:'First layer', w:best.v, why:'One side with its four corners.'}, {k:'Last layer', w:best.e.w, c:best.e.c && best.e.c.n, set:best.e.set, why:best.e.seq ? 'Sledgehammers and hedgeslammers in a row.' : ''}]}; }

  // ---- Megaminx ----
  const megaLib = q => once('mL', () => { const L = [], F = C.MF, sf = ['', "'", '2', "2'"], T = F.flatMap(f => sf.map(s => f + s)), S = t => t.replace(/[2']/g, ''), up = ['F','R','BR','BL','L','U'].flatMap(f => sf.map(s => f + s));
    for (const a of T){ L.push([a]); for (const b of T) if (S(a) !== S(b)) L.push([a, b, C.flip(a)]); }
    for (const a of up) for (const b of up) if (S(a) !== S(b)){ L.push([a, b, C.flip(a), C.flip(b)]); if (S(a) !== 'U' && S(b) !== 'U') for (const c of ['U', "U'", 'U2', "U2'"]) L.push([a, b, c, C.flip(b), C.flip(a)]); }
    return C.words(q, L); });
  function piecesBy(q, names){ const pc = C.pieces(q), m = new Map(pc.map(p => [p.map(i => names[q.face[i]]).sort().join(), p])); return n => m.get(n.slice().sort().join()); }
  // holds that turn white down for the first steps: the one half turn that swaps U and D and keeps a face in front
  const flipHold = (q, D, f) => holds(q).find(p => q.face[p[q.face.indexOf(0)]] === D && (f === undefined || q.face[p[q.face.indexOf(f)]] === f)) || holds(q).find(p => q.face[p[q.face.indexOf(0)]] === D);
  function minx(q, st0, half){ const hold = flipHold(q, 11), P = piecesBy(q, C.MF), lib = megaLib(q), low = ['DFR','DBR','DB','DBL','DFL'], up = ['F','R','BR','BL','L'], keep = [], steps = []; let st = rehold(q, st0, hold);
    const put = (g, r, names, why) => { const w = r.w; st = at(q, st, w); names.forEach(n => keep.push(...P(n))); if (g && steps.length && steps[steps.length-1].k === g) steps[steps.length-1].w.push(...w); else steps.push({k:g, w:w.slice(), why}); };
    const any = (g, opts, why) => { opts = opts.slice(); while (opts.length){ const c = opts.map(o => o.map(n => P(n)[0])), b = C.best(q, st, keep, c, lib); if (!b) return false; const i = c.indexOf(b.want); put(g, b, opts.splice(i, 1)[0], why); } return true; };
    if (!any('Star', low.map(f => [['D', f]]), 'The five edges around the bottom face.')) return null;
    if (half) return {hold, steps};
    if (!any('First layer', low.map((f, i) => [['D', f, low[(i+1)%5]], [f, low[(i+1)%5]]]), 'Corner and edge pairs, like F2L.')) return null;
    const todo = up.slice(); while (todo.length){ let b = null; for (const u of todo) for (const l of low) if (P([u, l])){ const r = C.best(q, st, keep, [[P([u, l])[0]]], lib); if (r && (!b || r.w.length < b.r.w.length)) b = {r, u, l}; } if (!b) return null;
      put('Second layer', b.r, [[b.u, b.l]], 'Each side face: one edge, then a pair.'); todo.splice(todo.indexOf(b.u), 1); const o = low.find(x => x !== b.l && P([b.u, x])), n = [[b.u, o, b.l], [b.u, o]], r = C.best(q, st, keep, [n.map(z => P(z)[0])], lib); if (!r) return null; put('Second layer', r, n); }
    if (!any('Last pairs', up.map((u, i) => { const v = up[(i+1)%5], l = low.find(x => P([u, v, x])); return [[u, v, l], [u, v]]; }), 'The five pairs around the top.')) return null;
    const pre = ['', 'U', "U'", 'U2', "U2'"], ll = [...Array(q.N).keys()].filter(i => q.move('U')[i] !== i), topS = ll.filter(i => q.face[i] === 0);
    const oll = table(q, 'moll', ll, pre), k1 = oll.key(st).replace(/[^0]/g, 'x'), O = once('mO', () => { const m = new Map(); for (const [k, v] of oll) { const z = k.replace(/[^0]/g, 'x'), o = m.get(z); if (!o || v.len < o.len) m.set(z, v); } return m; });
    if (topS.some(i => q.face[st[i]] !== 0)){ const e = O.get(k1); if (!e) return null; const w = e.w.slice(); if (/^U/.test(w[w.length-1]) && !/^U/.test(e.c.a[0].split(' ').pop())) w.pop(); st = at(q, st, w); steps.push({k:'OLL', w, c:e.c.n, set:'moll'}); }
    const pll = table(q, 'mpll', ll, pre), k2 = pll.key(st); if (ll.some(i => q.face[st[i]] !== q.face[i])){ const e = pll.get(k2); if (e){ st = at(q, st, e.w); steps.push({k:'PLL', w:e.w, c:e.c.n, set:'mpll'}); } else { const u = pre.slice(1).find(a => ll.every(i => q.face[q.apply(st, a)[i]] === q.face[i])); if (!u) return null; st = q.apply(st, u); steps.push({k:'PLL', w:[u]}); } }
    return {hold, steps}; }
  // ---- FTO: Bencisco. One center, two triples, the other three centers, the last triple, then the last three triples ----
  const ftoPlan = q => once('fP', () => { q.same = true; const F = C.FF, f = q.face, pcs = C.pieces(q), nm = p => p.map(i => F[f[i]]).sort().join(), by = (...l) => pcs.find(p => nm(p) === l.slice().sort().join()), tri = pcs.filter(p => p.length === 1).map(p => p[0]), at3 = i => q.P.stickers[i].c, d2 = (a, b) => at3(a).reduce((s, v, k) => s + (v-at3(b)[k])**2, 0);
    const near = (X, c) => { const d = i => Math.min(...c.map(z => d2(i, z))); return tri.filter(i => F[f[i]] === X).sort((a, b) => d(a) - d(b))[0]; }, on = X => tri.filter(i => F[f[i]] === X);
    const hex = {D:['F','BR','BL'], B:['U','BR','BL'], L:['U','F','BL'], R:['U','F','BR']}, H = {}; for (const k in hex) H[k] = {ord:hex[k].map(x => by(k, x)[0]), bag:on(k), all:[...hex[k].flatMap(x => by(k, x)), ...on(k)]};
    const T = [['F','R','BR','D'], ['B','BR','BL','D'], ['F','L','BL','D']].map(n => { const c = by(...n), s = n.filter(x => ['F','BR','BL'].includes(x)); return {ord:[c[0], ...s.map(x => near(x, c))], c}; });
    const W = {}; for (const c of SETS.fben) W[c[0]] = c[2].split('|').map(w => w.split(' ')); W.one = F.flatMap(x => [[x], [x + "'"]]); const low = ['F','BR','BL'].map(X => on(X).sort((a, b) => at3(b)[1] - at3(a)[1])[0]); return {H, T, W, f, low}; });
  // how far every arrangement of one step's pieces is from home. ord: told apart; bag: three alike
  const ftoTab = (q, k, ord, bag, words) => once('fT' + k, () => { const L = C.words(q, words), g = L.length, fac = (home, same) => { const id = l => (same ? l.slice().sort((a, b) => a-b) : l).join(), ix = new Map([[id(home), 0]]), ls = [home], fw = L.map(() => []); for (let i=0;i<ls.length;i++) for (let j=0;j<g;j++){ const l = ls[i].map(x => L[j].p[x]), s = id(l); let n = ix.get(s); if (n === undefined){ n = ls.length; ix.set(s, n); ls.push(l); } fw[j][i] = n; }
      const n = ls.length, f2 = fw.map(a => Uint16Array.from(a)); return {n, fw:f2, bw:f2.map(a => { const o = new Uint16Array(n); a.forEach((v, i) => { o[v] = i; }); return o; }), at:l => ix.get(id(l))}; };
    const A = fac(ord, 0), B = bag.length ? fac(bag, 1) : {n:1, fw:L.map(() => [0]), bw:L.map(() => [0]), at:() => 0}, n = B.n, D = new Uint8Array(A.n*n).fill(255), via = new Int16Array(A.n*n).fill(-1), Q = [[0]]; D[0] = 0;
    for (let d=0;d<Q.length;d++) for (const s of Q[d] || []){ if (D[s] !== d) continue; const a = s/n | 0, b = s % n; for (let j=0;j<g;j++){ const t = A.bw[j][a]*n + B.bw[j][b], nd = d + L[j].n; if (nd < D[t]){ D[t] = nd; via[t] = j; (Q[nd] = Q[nd] || []).push(t); } } }
    const next = (s, j) => A.fw[j][s/n | 0]*n + B.fw[j][s % n], word = s => { const w = []; while (via[s] >= 0){ w.push(...L[via[s]].w); s = next(s, via[s]); } return w; };
    return {D, idx:(o, b) => { const x = A.at(o), y = B.at(b); return x === undefined || y === undefined ? -1 : x*n + y; },
      // the few best ways home that start differently
      ways(s, m){ if (s < 0 || D[s] === 255) return []; if (!D[s]) return [[]]; const o = []; for (let j=0;j<g;j++){ const v = L[j].n + D[next(s, j)]; if (v <= D[s] + 2) o.push([v, j]); } return o.sort((x, y) => x[0] - y[0]).slice(0, m).map(([, j]) => [...L[j].w, ...word(next(s, j))]); }}; });
  const ftoLast = q => once('fZ', () => { const all = [...Array(q.N).keys()], low = ftoPlan(q).low, ll = all.filter(i => q.move('U')[i] !== i || low.includes(i)), m = new Map(), key = st => { let s = ''; for (const i of ll) s += String.fromCharCode(48 + q.face[st[i]]); return s; }, U = ['', 'U', "U'"], Y = ['', 'y', "y'"], mv = a => a ? q.move(a) : q.id, cmp = (...l) => l.reduce(C.compose);
    for (const u of U.slice(1)) m.set(key(q.run(q.id, C.invP(mv(u)))), {w:[u], n:1});
    for (const c of SETS.f3t){ const w = C.toks(c[2]), p = perm(q, w); for (const y of Y) for (const a of U) for (const b of U){ const v = cmp(mv(y), mv(a), p, mv(b), C.invP(mv(y))), k = key(q.run(q.id, C.invP(v))), n = w.length + (a ? 1 : 0) + (b ? 1 : 0) + (y ? .1 : 0), o = m.get(k); if (!o || n < o.n) m.set(k, {n, w:[y, a, ...w, b].filter(Boolean), c:c[0]}); } } m.set(key(q.id), {w:[], n:0}); return {m, key}; });
  function fto(q, st0, only, from){ const {H, T, W, f} = ftoPlan(q), Z = ftoLast(q), {D, B, L, R} = H, wide = only ? 24 : 70;
    const cen = (k, c, w) => { const t = ftoTab(q, k, c.ord, c.bag, w); return st => { const o = c.ord.map(h => st.indexOf(h)), b = []; for (let i=0;i<q.N;i++) if (f[st[i]] === f[c.bag[0]] && q.pcs[q.pcOf[i]].length === 1) b.push(i); return [[t, t.idx(o, b)]]; }; };
    const kept = c => c.flatMap(x => x.all || x.ord.slice(1).concat(x.c)), trip = (k, i, w, keep) => { const t = ftoTab(q, k, T[i].ord, [], w), K = new Set(kept(keep)); return st => { const h = T[i].ord, a = st.indexOf(h[0]), c = h.slice(1).map(x => { const o = []; for (let p=0;p<q.N;p++) if (f[st[p]] === f[x] && q.pcs[q.pcOf[p]].length === 1 && !K.has(p)) o.push(p); return o; }), out = []; for (const x of c[0]) for (const y of c[1]) out.push([t, t.idx([a, x, y], [])]); return out; }; };
    const two = (a, b) => st => [a(st), b(st)];
    const need = l => l.reduce((m, [t, i]) => Math.min(m, i < 0 ? 255 : t.D[i]), 255);
    const S = [['First center', () => cen('D', D, W.one), 'Three edges and three triangles of one color.'],
      ['First two triples', o => o ? trip('t2', 2, W.d, [D]) : trip('t1', 1, W.d, [D]), 'A corner with the two triangles that belong beside it.'], ['First two triples', o => o ? trip('t1b', 1, W.a2, [D, T[2]]) : trip('t2b', 2, W.a, [D, T[1]]), ''],
      ['Second center', () => cen('B', B, W.c1), 'The center between the two triples.'], ['Last two centers', () => cen('L', L, W.c2), 'Both at once: when one is done, the other is a turn away.'], ['Last two centers', () => cen('R', R, W.c3), ''],
      ['Last bottom triple', () => trip('t0', 0, W.lb, [D, T[1], T[2], B, L, R]), 'One more corner with its two triangles.']], fn = S.map(s => [s[1](0), s[1](1)]);
    let beam = []; for (const hold of from ? [q.id] : holds(q)){ const st = rehold(q, st0, hold); for (const o of [0, 1]) beam.push({hold, o, st, n:0, l:[], h:0}); }
    const stop = only || S.length;
    for (let k=from || 0;k<stop;k++){ const nx = new Map(); for (const e of beam) for (const [t, i] of fn[k][e.o](e.st)){ if (i < 0 || t.D[i] > need(fn[k][e.o](e.st)) + 1) continue; for (const w of t.ways(i, 5)){ const st = at(q, e.st, w), n = e.n + w.length, h = k + 1 < S.length ? need(fn[k+1][e.o](st)) : (Z.m.get(Z.key(st)) || {n:99}).n; if (h > 98) continue; const id = e.o + String.fromCharCode(...e.hold.slice(0, 9)) + st.map(x => f[x]).join(), c = nx.get(id); if (!c || n < c.n) nx.set(id, {hold:e.hold, o:e.o, st, n, l:[...e.l, w], h}); } }
      beam = [...nx.values()].sort((a, b) => a.n + a.h - b.n - b.h).slice(0, wide); if (!beam.length) return null; }
    const e = beam[0], steps = []; e.l.forEach((w, i) => { i += from || 0; const s = steps[steps.length-1]; if (s && s.k === S[i][0]) s.w = C.tidy(q, [...s.w, ...w]); else steps.push({k:S[i][0], w:w.slice(), why:S[i][2]}); });
    if (!only){ const z = Z.m.get(Z.key(e.st)); if (z.w.length) steps.push({k:'Last three triples', w:z.w, c:z.c, set:z.c && 'f3t', why:''}); }
    return {hold:e.hold, steps, raw:e.l, n:steps.reduce((a, s) => a + s.w.length, 0)}; }
  const ftoFrom = (q, st, a, b) => fto(q, st, b, a);

  // ---- 4x4 to 7x7: centers, edge pairing, then a 3x3 ----
  // a set of places that should all show one color: the cheapest move groups that get any matching stickers there (works back from the places)
  function fillC(q, st, keep, homes, col, lib, max){ const N = q.N, kept = new Uint8Array(N); for (const i of keep) kept[i] = 1; const f = q.face, want = i => f[st[i]] === col, code = l => { let c = 0; for (const x of l) c = c*N + x; return c; };
    if (homes.every(want)) return []; const L = lib.filter(x => { const p = x.p; for (const i of keep) if (p[i] !== i && !(kept[p[i]] && f[p[i]] === f[i])) return false; return true; });
    const s0 = homes.slice(), D = new Map([[code(s0), {d:0, l:s0}]]), B = [[code(s0)]]; let n = 0;
    for (let d=0; d<B.length && d<=max; d++) for (const c of B[d] || []){ const e = D.get(c); if (e.done || e.d !== d) continue; e.done = true; if (e.l.every(want)){ const o = []; let x = e; while (x.x){ o.push(...x.x.w); x = D.get(x.from); } return o; } if (++n > 60000) return null;
        for (const x of L){ const l = e.l.map(i => x.b[i]), cc = code(l), nd = d + x.n, z = D.get(cc); if (z && z.d <= nd) continue; D.set(cc, {d:nd, l, x, from:c}); (B[nd] = B[nd] || []).push(cc); } }
    return null; }
  const bigLib = (q, n) => once('bL' + n, () => { const A = ['', "'", '2'], O = 'RUFLDB'.split(''), ax = {R:0, L:0, U:1, D:1, F:2, B:2}, W = [], sl = [], wd = []; for (const f of O) for (let k=2;k<=n>>1;k++){ wd.push([(k > 2 ? k : '') + f + 'w', f]); }
      const inr = (k, f) => (k > 2 ? k : '') + f.toLowerCase(); for (const f of 'RUF') for (let k=2;k<n;k++) sl.push([k <= Math.ceil(n/2) ? inr(k, f) : inr(n+1-k, {R:'L', U:'D', F:'B'}[f]), f]);
      const turns = O.flatMap(f => A.map(a => [f + a, f])); for (const [t] of turns) W.push([t]); for (const [w] of wd) for (const a of A) W.push([w + a]);
      for (const [w, f] of [...wd, ...sl]) for (const a of A) for (const [t, g] of turns) if (ax[f] !== ax[g]) W.push([w + a, t, flipS(w + a)]);
      const M = []; for (const [s1, f] of sl) for (const [s2, g] of sl) if (f === g && s1 !== s2) for (const [t, h] of turns) if (ax[h] !== ax[f]) for (const a of ['', "'"]) for (const b of ['', "'"]) M.push([s1 + a, t, s2 + b, flipS(t), flipS(s1 + a), t, flipS(s2 + b), flipS(t)]);
      for (const [s1, f] of sl) for (const [t, h] of turns) if (ax[h] !== ax[f] && !t.endsWith('2')) for (const a of ['', "'"]) for (const b of ['', "'"]) M.push([s1 + a, t, s1 + a, flipS(t), flipS(s1 + a), t, flipS(s1 + a), flipS(t)]);
      const mk = l => { const r = C.words(q, l); r.forEach(x => { x.b = C.invP(x.p); }); return r; }; const base = mk(W); return {base, all:[...base, ...mk(M)]}; });
  const flipS = t => t.endsWith('2') ? t : C.flip(t);
  const bigPlan = (q, n) => once('bP' + n, () => { const g = 1 - 1/n, cs = q.P.stickers.map(s => s.c), lay = v => Math.max(0, Math.min(n-1, Math.round((v + g)*n/2))), out = v => Math.abs(v) > 1 - 1/(2*n), cen = [[],[],[],[],[],[]], ed = [];
    // a center's bars: columns along one side, from one edge of the block to the other
    cs.forEach((c, i) => { const ax = c.map(Math.abs).findIndex(v => v > .999), o = [0,1,2].filter(a => a !== ax), l = o.map(a => lay(c[a])); if (l.every(v => v > 0 && v < n-1)) cen[q.face[i]].push([i, l]); });
    const bars = cen.map(l => { const b = []; for (let k=1;k<n-1;k++) b.push(l.filter(x => x[1][0] === k).map(x => x[0])); const mid = (n-3)/2; return n % 2 ? [b[mid], ...b.filter((_, i) => i !== mid)] : b; });
    // edges: 12 slots, each a row of [sticker, sticker] pairs
    const key = {}; cs.forEach((c, i) => { const f = q.face[i], l = c.map(lay), big = c.map((v, a) => l[a] === 0 || l[a] === n-1), in3 = big.filter(Boolean).length; if (in3 !== 2) return; const free = big.indexOf(false), k = free + ':' + l.map((v, a) => a === free ? '' : v).join(); (key[k] = key[k] || {}); (key[k][l[free]] = key[k][l[free]] || []).push(i); });
    const slots = Object.values(key).map(o => Object.keys(o).sort((a, b) => a - b).map(k => o[k].sort((x, y) => q.face[x] - q.face[y]))), pairs = slots.flatMap(s => s.slice(1).map((p, i) => [s[i][0], s[i][1], p[0], p[1]]));
    return {bars, slots, pairs, cs, lay}; });
  const edgeLib = (q, n) => once('eL' + n, () => { const A = ['', "'", '2'], L = 'RUFLDB'.split('').flatMap(x => A.map(a => [x + a])), X = ["R U R'","R U' R'","F' U F","F' U' F","L' U L","B U B'","R2 U R2","F2 U' F2"].map(C.toks); for (let k=2;k<=n>>1;k++) for (const c of [(k > 2 ? k : '') + 'u', (k > 2 ? k : '') + 'd']) for (const a of A) for (const x of X) L.push([c + a, ...x, flipS(c + a)]); return C.words(q, L); });
  // one fifth of the whole Megaminx around a face, counterclockwise as seen from it
  const around = (q, f) => once('ar' + f, () => { const n = q.P.faces[C.MF.indexOf(f)].n, at = new Map(q.P.stickers.map((s, i) => [C.key(s.c), i])); return C.permOf(q.P, at, n, -9, 9, -1/5); });
  const score = (f, st, pairs, p) => { let c = 0; for (const [a, b, x, y] of pairs) if (f[st[p[a]]] === f[st[p[x]]] && f[st[p[b]]] === f[st[p[y]]]) c++; return c; };
  function big(q, st0, n, solve3, half){ q.same = true; const hold = flipHold(q, 3, 2), P = bigPlan(q, n), {base, all} = bigLib(q, n), keep = [], steps = []; let st = rehold(q, st0, hold); const f = q.face, cn = []; const NM = ['yellow','red','green','white','orange','blue'];
    for (const [k, fc] of [[0,3],[1,0],[2,4],[3,2],[4,1],[5,5]]){ const W = []; for (let bar of P.bars[fc]){ bar = bar.filter(i => { const c = P.cs[i]; return true; }); for (let i=0;i<bar.length;i+=3){ const h = bar.slice(i, i+3); let w = fillC(q, st, keep, h, fc, base, 10); if (!w){ w = []; for (const x of h){ const v = fillC(q, st, keep, [x], fc, all, 24); if (!v) return null; st = at(q, st, v); w.push(...v); keep.push(x); } } else { st = at(q, st, w); keep.push(...h); } W.push(...w); } }
      cn.push(...W); if (W.length || k === 1 || k === 5) steps.push({k:k < 2 ? 'First two centers' : 'Last four centers', w:C.tidy(q, W)}); }
    const merged = []; for (const s of steps){ const z = merged[merged.length-1]; if (z && z.k === s.k) z.w = C.tidy(q, [...z.w, ...s.w]); else merged.push(s); }
    merged.forEach(s => { s.why = s.k[0] === 'F' ? 'White, then yellow across from it.' : 'The other four, in order around the cube.'; });
    // edges: up to two setup turns, then slice, swap, and slice back. Each round takes whatever pairs the most for its length
    const E1 = once('bE' + n, () => { const A = ['', "'", '2'], O = 'RUFLDB'.split(''), T = O.flatMap(x => A.map(a => [x + a, x])), S = [[], ...T.map(t => [t[0]])]; for (const [a, x] of T) for (const [b, y] of T) if (x !== y) S.push([a, b]);
      const X = ["R U R'","R U' R'","F' U F","F' U' F","R U2 R'","F' U2 F","L' U' L","L' U L","R U R' F R' F' R","F' U' F R' F R F'","R F' U R' F","L' U' L F' L F L'"].map(C.toks), M = [], cuts = []; for (let k=2;k<=Math.ceil(n/2);k++) cuts.push((k > 2 ? k : '') + 'u', (k > 2 ? k : '') + 'Uw'); for (let k=2;k<=n>>1;k++) cuts.push((k > 2 ? k : '') + 'd', (k > 2 ? k : '') + 'Dw');
      for (const c of cuts) for (const a of A) for (const x of X) M.push([c + a, ...x, flipS(c + a)]);
      const pure = []; for (let k=2;k<=n>>1;k++) for (const c of sets.l2e) for (const a of c.a.slice(0, 1)) pure.push(C.toks(a).map(t => t.replace(/^([rufldb])/, (k > 2 ? k : '') + '$1')));
      const inv = l => C.words(q, l).map(x => ({w:x.w, n:x.n, b:C.invP(x.p)})); return {S:[{w:[], n:0, b:q.id}, ...inv(S.slice(1))], M:inv(M), pure:inv(pure)}; });
    const need = P.pairs.length, W = [], rounds = []; let sc = score(f, st, P.pairs, q.id), guard = 0;
    while (sc < need){ if (++guard > 80) return null; let b = null; const pool = sc >= need - (n-2) ? [...E1.M, ...E1.pure] : E1.M; const cenOk = m => { for (const i of keep) if (f[m[i]] !== f[i]) return false; return true; }; pool.forEach(m => { if (m.ok === undefined) m.ok = cenOk(m.b); });
      for (const s of E1.S) for (const m of pool){ if (!m.ok) continue; const L = s.n + m.n; if (b && (need - sc)/L < b.r) continue; let c = 0; for (const [a0, b0, x0, y0] of P.pairs){ const a = s.b[m.b[a0]], x = s.b[m.b[x0]]; if (f[st[a]] === f[st[x]] && f[st[s.b[m.b[b0]]]] === f[st[s.b[m.b[y0]]]]) c++; } const r = (c - sc)/L; if (c > sc && (!b || r > b.r)) b = {r, c, s, m}; }
      if (!b){ // two edges left that no single alg fixes: bring them to the top front and top back, then chain last-two-edges algs
        let r = lastTwo(q, st, P, E1);
        if (!r){ // more than two: shuffle them a little without losing pairs, then look again
          const o = []; for (const s of E1.S) for (const m of E1.pure) if (s.n < 2){ const c = score(f, st, P.pairs, Uint16Array.from({length:q.N}, (_, i) => s.b[m.b[i]])); if (c >= sc - 1) o.push([...s.w, ...m.w]); if (o.length > 40) break; }
          for (const s of E1.S) if (s.n === 2) o.push(s.w); r = o[(guard*37 + 11) % o.length]; }
        st = at(q, st, r); W.push(...r); rounds.push({l:r}); sc = score(f, st, P.pairs, q.id); continue; }
      const w = [...b.s.w, ...b.m.w]; st = at(q, st, w); W.push(...w); rounds.push({s:b.s.w, m:b.m.w}); sc = b.c; }
    merged.push({k:'Edge pairing', w:C.tidy(q, W), why:'Every edge gets its matching pieces side by side.'});
    if (half) return {hold, steps:merged, rounds};
    const e = bigEnd(q, n, st, hold, merged); st = e.st; if (!solve3) return {hold, steps:merged, three:e.three};
    const wide = t => t.replace(/^([rufldb])/, (_, x) => (n-1) + x.toUpperCase() + 'w'), r3 = solve3(e.three); if (!r3) return null; for (const s of r3){ const w = s.w.map(wide); st = at(q, st, w); merged.push({...s, w}); } return {hold, steps:merged}; }
  // every edge is paired: read it as a 3x3, and fix parity on an even cube first
  function bigEnd(q, n, st, hold, merged){ const P = bigPlan(q, n), f = q.face;
    const three = () => { const m = (n-1)/2, c3 = [[0], [Math.floor(m)], [n-1]].map(x => x[0]), out = []; const at3 = new Map(P.cs.map((c, i) => [f[i] + ':' + c.map(P.lay).join(), i])); const L = v => c3[v]; const F3 = E.cube(3); return F3.stickers.map((s, i) => { const l = s.c.map(v => Math.round((v + 2/3)*1.5)); return f[st[at3.get(s.f + ':' + l.map((v, a) => Math.abs(s.c[a]) > .999 ? (s.c[a] > 0 ? n-1 : 0) : c3[v]).join())]]; }); };
    const mid = t => n === 4 ? t : t.replace(/^([rl])/, (_, f) => '2-3' + f.toUpperCase() + 'w').replace(/^Uw/, '3Uw');   // on the 6x6, both inner layers together
    const par = n % 2 ? [0, 0] : parity3(three());
    if (par[0]){ const w = C.toks(sets.opar[0].a[0]).map(mid); st = at(q, st, w); merged.push({k:'OLL parity', w, c:sets.opar[0].n, set:'opar', why:"One edge is flipped, which a 3x3 can't have. In a real solve you'd see this at OLL."}); }
    if (!(n % 2) && parity3(three())[1]){ const w = C.toks(sets.ppar[0].a[0]).map(mid); st = at(q, st, w); merged.push({k:'PLL parity', w, c:sets.ppar[0].n, set:'ppar', why:"Two edges are swapped, which a 3x3 can't have. In a real solve you'd see this at PLL."}); }
    return {st, three:three()}; }
  function lastTwo(q, st, P, E1){ const f = q.face, UF = P.slots.filter(s => s[0].some(i => f[i] === 0) && s[0].some(i => f[i] === 2 || f[i] === 5)), on = UF.flat(2), inn = new Set(on); let b = null;
    for (const s of E1.S){ if (b && s.n >= b.n) continue; const x = new Uint16Array(q.N); for (let i=0;i<q.N;i++) x[i] = st[s.b[i]]; if (!P.pairs.every(p => inn.has(p[0]) || (f[x[p[0]]] === f[x[p[2]]] && f[x[p[1]]] === f[x[p[3]]]))) continue;
      const pr = P.pairs.filter(p => inn.has(p[0])), ok = z => pr.every(p => f[z[p[0]]] === f[z[p[2]]] && f[z[p[1]]] === f[z[p[3]]]), key = z => on.map(i => f[z[i]]).join(''), D = new Map([[key(x), {d:0, z:x, w:[]}]]), B = [[key(x)]];
      for (let d=0; d<B.length && d<50; d++) for (const k of B[d] || []){ const e = D.get(k); if (e.d !== d || e.done) continue; e.done = true; if (ok(e.z)){ const n = s.n + d; if (!b || n < b.n) b = {n, w:[...s.w, ...e.w]}; d = 99; break; }
          for (const m of E1.pure){ const z = new Uint16Array(q.N); for (let i=0;i<q.N;i++) z[i] = e.z[m.b[i]]; const kk = key(z), nd = d + m.n, o = D.get(kk); if (o && o.d <= nd) continue; D.set(kk, {d:nd, z, w:[...e.w, ...m.w]}); (B[nd] = B[nd] || []).push(kk); } } if (b && b.n < 24) break; }
    return b && b.w; }
  // [one edge flipped, two pieces swapped] for a 3x3 read off a bigger cube
  function parity3(c){ return once('p3', () => { const q = C.nxn(3); q.gens = ['U','R','F','L','D','B']; const pc = C.pieces(q), ed = pc.filter(p => p.length === 2), co = pc.filter(p => p.length === 3), id = l => l.slice().sort().join(); const G = q.gens.map(g => q.move(g));
      // an edge is good if quarter turns of U, D, R, L (and half turns of F, B) can bring it home the right way
      const good = new Set(); { const z = ed.map(e => [e[0], e[0]]); const seen = new Set(z.map(x => x.join())); while (z.length){ const [p, h] = z.pop(); good.add(p + ',' + h); for (const t of ['U','D','R','L','F2','B2']){ const x = q.move(t)[p], k = x + ',' + h; if (!seen.has(k)){ seen.add(k); z.push([x, h]); } } } }
      return {q, ed, co, id, good}; }), parity3b(c); }
  function parity3b(c){ const {q, ed, co, id, good} = mem.p3, f = q.face, sgn = (L) => { const home = new Map(L.map((p, k) => [id(p.map(i => f[i])), k])), P = L.map(p => home.get(id(p.map(i => c[i])))); if (P.some(x => x === undefined)) return null; let s = 0; const v = new Set(); P.forEach((_, i) => { let x = i, n = 0; while (!v.has(x)){ v.add(x); x = P[x]; n++; } if (n) s += n - 1; }); return [s % 2, P]; };
    const e = sgn(ed), k = sgn(co); if (!e || !k) return [0, 0]; let fl = 0; ed.forEach((p, i) => { const h = ed[e[1][i]], a = f[h[0]] === c[p[0]] ? p[0] : p[1]; if (!good.has(a + ',' + h[0])) fl++; }); return [fl % 2, (e[0] + k[0]) % 2]; }
  // ---- Square-1: cubeshape, orient both layers, corners, edges ----
  const sqxF = () => once('sq', () => { const sq = C.sq, SOL = sq.solved(), T = v => v < 4 || (v > 7 && v < 12), shp = sq.shape, base = shp(SOL.s), AL = [0,1,2,3,4,5,6,7,8,9,10,11];
    const canonL = s => { let b = null; for (let i=0;i<12;i++){ const r = s.slice(i) + s.slice(0, i); if (b === null || r < b) b = r; } return b; }, cls = s => { const h = shp(s); return canonL(h.slice(0, 12)) + canonL(h.slice(12)); };
    // each layer turn that lets the slash through
    const turns = st => { const X = [], Y = []; for (const a of AL){ const u = sq.turn(st, a, a); if (sq.can({s:[...u.s.slice(0, 12), ...SOL.s.slice(12)], m:0})) X.push(a); if (sq.can({s:[...SOL.s.slice(0, 12), ...u.s.slice(12)], m:0})) Y.push(a); } return [X, Y]; };
    const D = new Map([[cls(SOL.s), 0]]); let cur = [SOL]; for (let d=1; cur.length; d++){ const nx = []; for (const st of cur){ const [X, Y] = turns(st); for (const x of X) for (const y of Y){ const z = sq.slash(sq.turn(st, x, y)); if (!z) continue; const k = cls(z.s); if (!D.has(k)){ D.set(k, d); nx.push(z); } } } cur = nx; }
    const square = s => D.get(cls(s)) === 0;
    // how the pieces sit, reading each layer clockwise from a corner
    const read = st => { const L = o => { const a = [...st.s.slice(o, o+12)]; let i = a.findIndex((v, k) => v < 8 && v !== a[(k+11)%12]); const r = a.slice(i).concat(a.slice(0, i)); return {c:[0,3,6,9].map(k => r[k]), e:[2,5,8,11].map(k => r[k])}; }; return [L(0), L(12)]; };
    const cyc = (l, w) => w.some((_, k) => l.every((v, i) => v === w[(i+k)%4]));
    const sgn = p => { let s = 0; for (let i=0;i<p.length;i++) for (let j=i+1;j<p.length;j++) if (p[i] > p[j]) s++; return s % 2; };
    const goal = { co: st => square(st.s) && read(st)[0].c.every(T) , ob: st => { if (!square(st.s)) return false; const r = read(st); return r[0].c.every(T) && r[0].e.every(T); },
      cp: st => { if (!goal.ob(st)) return false; const r = read(st); return cyc(r[0].c, [0,1,2,3]) && cyc(r[1].c, [4,5,6,7]); }, ep: st => { if (!square(st.s)) return false; const r = read(st), a = r[0].c.indexOf(0), b = r[1].c.indexOf(4); return a >= 0 && b >= 0 && [0,1,2,3].every(i => r[0].c[(a+i)%4] === i && r[0].e[(a+i)%4] === 8+i && r[1].c[(b+i)%4] === 4+i && r[1].e[(b+i)%4] === 12+i); },
      all: st => st.m === 0 && st.s.every((v, i) => v === SOL.s[i]) };
    const par = st => { const r = read(st); return (sgn([...r[0].c, ...r[1].c]) + sgn([...r[0].e, ...r[1].e])) % 2; };   // 1: needs parity
    return {sq, SOL, D, cls, turns, square, read, goal, par}; });
  const slashes = l => l.filter(t => t === '/').length;
  function sq1(scr){ const X = sqxF(), sq = X.sq; let st = typeof scr === 'string' ? sq.run(sq.solved(), scr) : scr; if (!st) return null; const steps = [], push = (k, l, c, set, why) => { if (l.length || steps.length) steps.push({k, w:l, c, set, why}); };
    // cubeshape: a shortest way, picking one that also leaves no parity when there is one
    const ways = []; const rec = (s, w, extra) => { const d = X.D.get(X.cls(s.s)); if (!d){ ways.push({w, s}); return; } if (ways.length > 60) return; const [A, B] = X.turns(s); for (const x of A) for (const y of B){ const z = sq.slash(sq.turn(s, x, y)); if (z && X.D.get(X.cls(z.s)) === d-1) rec(z, [...w, [sq.wrap(x), sq.wrap(y)], '/'], extra); } };
    rec(st, [], 0); const way = ways.find(w => !X.par(w.s)) || ways[0]; if (!way) return null; if (way.w.length) push('Cubeshape', sq.tidy(way.w), null, null, X.par(way.s) ? 'Back to a cube, in as few slashes as possible.' : 'Back to a cube, with no parity left over.'); st = way.s;
    const R = [0, 3, 6, -3];
    // the best listed alg that reaches the goal, trying every way to line up the layers first; two in a row if one can't
    const find = (goal, ids, deep) => { if (goal(st)) return {l:[]}; const al = once('sq' + ids, () => ids.flatMap(id => sets[id].map(c => ({c, id, l:sq.parse(c.a[0])})))), A = []; for (let x=0;x<12;x++) for (let y=0;y<12;y++){ const z = sq.turn(st, x, y); if (sq.can(z)) A.push([sq.wrap(x), sq.wrap(y)]); } let b = null;
      const A3 = A.filter(([x, y]) => true); for (const p of A3) for (const a of al){ const n = slashes(a.l); if (b && n >= b.n) continue; const z = sq.run(st, [p, ...a.l]); if (z && goal(z)) b = {n, l:sq.tidy([p, ...a.l]), c:a.c.n, set:a.id}; }
      if (b || !deep) return b; const keepOK = z => X.square(z.s), save = st; for (const p of A3) for (const a of al){ if (b && slashes(a.l) + 2 >= b.n) continue; const z = sq.run(save, [p, ...a.l]); if (!z || !keepOK(z)) continue; st = z; const r = find(goal, ids, false); st = save; if (r && r.l){ const l = sq.tidy([p, ...a.l, ...r.l]), n = slashes(l); if (!b || n < b.n) b = {n, l, c:a.c.n, set:a.id, two:r.c}; if (n < 9) break; } }
      return b; };
    const go = (k, goal, ids, why) => { const r = find(goal, ids, true); if (!r) return false; if (r.l.length){ st = sq.run(st, r.l); push(k, r.l, r.two ? r.c + ', then ' + r.two : r.c, r.set, why); } return true; };
    if (!go('Orient both layers', X.goal.ob, ['obl'], 'White on one side and yellow on the other.')) return null;
    if (!go('Corners', X.goal.cp, ['scp'], 'The corners in the right order.')) return null;
    if (!go('Edges', X.goal.ep, ['sep'], X.par(st) ? 'The edges, with parity.' : 'The edges in the right order.')) return null;
    // line the layers up, and flip the middle layer if it needs it
    const last = () => { for (let x=0;x<12;x++) for (let y=0;y<12;y++){ const z = sq.turn(st, x, y); if (X.goal.all(z)) return [[sq.wrap(x), sq.wrap(y)]]; } return null; }; let l = last();
    if (!l) for (let x=0;x<12 && !l;x++) for (let y=0;y<12 && !l;y++){ const z = sq.run(st, [[x, y], '/', [6, 0], '/', [6, 0], '/', [6, 0]]); if (!z) continue; const s0 = st; st = z; const q = last(); st = s0; if (q) l = sq.tidy([[x, y], '/', [6, 0], '/', [6, 0], '/', [6, 0], ...q]); }
    if (!l) return null; l = sq.tidy(l); if (l.length){ st = sq.run(st, l); steps.push({k:slashes(l) ? 'Middle layer' : 'Line up the layers', w:l}); }
    return {steps}; }
  return {fillC, bigEnd, holds, rehold, faceIn, table, perm, at, pyram, pyShort, skewb, minx, fto, ftoFrom, ftoPlan, big, bigPlan, bigLib, edgeLib, around, sq1, get sqx(){ return sqxF(); }, parity3, once, piecesBy, flipHold};
};
