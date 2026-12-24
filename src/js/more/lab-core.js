/*<labcore*/// ---------- puzzles in More: moves, case checks and solvers (no page access, so it also runs in the worker and in tests) ----------
const LabCore = E => {
  const {dot, unit, mv, rotM, mul} = E, AX = {R:[1,0,0], L:[-1,0,0], U:[0,1,0], D:[0,-1,0], F:[0,0,1], B:[0,0,-1]};
  const key = p => p.map(x => Math.round(x*1e4) + 0).join(',');
  // which stickers move where when everything between lo and hi along an axis turns by frac of a circle, clockwise seen from the axis
  function permOf(P, at, axis, lo, hi, frac){ const M = rotM(axis, -2*Math.PI*frac), p = new Uint16Array(P.stickers.length);
    P.stickers.forEach((s, i) => { const d = dot(s.c, axis); if (d <= lo + 1e-6 || d >= hi - 1e-6){ p[i] = i; return; } const j = at.get(key(mv(M, s.c))); if (j === undefined) throw new Error('turn does not fit'); p[i] = j; }); return p; }
  const compose = (a, b) => { const o = new Uint16Array(a.length); for (let i=0;i<a.length;i++) o[i] = b[a[i]]; return o; };   // a, then b
  const invP = a => { const o = new Uint16Array(a.length); for (let i=0;i<a.length;i++) o[a[i]] = i; return o; };
  const toks = a => a.replace(/[()\[\]]/g, ' ').replace(/[’`]/g, "'").trim().split(/\s+/).filter(Boolean);
  // a token's letter part and how many turns; order = turns in a full circle
  const amt = (t, order) => { const m = /^(.*?)(\d*)('?)$/.exec(t); return m; };
  function puzzle(ev, P, resolve, order){ const at = new Map(P.stickers.map((s, i) => [key(s.c), i])), base = new Map(), full = new Map(), N = P.stickers.length, face = P.stickers.map(s => s.f);
    const id = Uint16Array.from({length:N}, (_, i) => i);
    // spec: [axis, lo, hi, order] for one clockwise turn
    const spec = nm => { if (!base.has(nm)){ const r = resolve(nm); base.set(nm, r ? {s:r, p:permOf(P, at, r[0], r[1], r[2], 1/r[3])} : null); } return base.get(nm); };
    const split = t => { const m = /^(.*?[A-Za-z])(\d?)('?)$/.exec(t); if (!m || (m[2] && !+m[2])) return null; const b = spec(m[1]); if (!b) return null; const n = b.s[3], k = ((+(m[2]||1))*(m[3] ? -1 : 1) % n + n) % n; return {nm:m[1], k, n, b, raw:(+(m[2]||1))*(m[3] ? -1 : 1)}; };
    const move = t => { let p = full.get(t); if (p === undefined){ const m = split(t); if (!m) p = null; else { p = id; for (let i=0;i<m.k;i++) p = compose(p, m.b.p); } full.set(t, p); } return p; };
    const alg = a => { let p = id; for (const t of toks(a)){ const m = move(t); if (!m) return null; p = compose(p, m); } return p; };
    // states hold which sticker is at each place, so colors, pieces and masks can all be read from them
    const run = (st, p) => { const o = new Uint16Array(N); for (let i=0;i<N;i++) o[p[i]] = st[i]; return o; };
    const inv = a => toks(a).reverse().map(t => { const m = /^(.*?)(\d?)('?)$/.exec(t); return m[1] + m[2] + (m[3] || (m[2] && split(t) && split(t).n === 2*+m[2]) ? '' : "'"); }).join(' ');
    return {ev, P, N, face, id, spec, split, move, alg, run, inv, toks, order,
      apply:(st, a) => { const p = alg(a); return p ? run(st, p) : null; }, solved:() => id.slice(), colors:st => Array.from(st, i => face[i]),
      turnInfo: t => { const m = split(t); return m && {axis:m.b.s[0], lo:m.b.s[1], hi:m.b.s[2], angle:-2*Math.PI*m.raw/m.n}; }}; }
  // ---- NxN: R, Rw, 3Rw, r (the second layer alone), 3r (the third alone), M E S (every inner layer), x y z. 2R is read as r too.
  // A 3x3 has no second layer to turn by itself, so there r means wide, the way everyone writes it ----
  function nxn(n){ const W = 2/n; return puzzle(''+n, E.cube(n), nm => { let m;
      if ((m = /^([xyz])$/.exec(nm))) return [AX[{x:'R', y:'U', z:'F'}[nm]], -9, 9, 4];
      if ((m = /^(\d)-(\d)([RUFLDB])w$/.exec(nm))) return +m[1] < +m[2] && +m[2] <= n ? [AX[m[3]], 1 - m[2]*W, 1 - (m[1]-1)*W, 4] : null;   // 2-3Rw: layers 2 and 3 only
      if ((m = /^([MES])$/.exec(nm))) return n < 3 ? null : [AX[{M:'L', E:'D', S:'F'}[nm]], -1 + W, 1 - W, 4];
      m = /^(\d*)([RUFLDB])(w?)$/.exec(nm); if (!m && (m = /^(\d?)([rufldb])$/.exec(nm))){ if (n < 4 && m[1]) return null; m = n < 4 ? [0, '', m[2].toUpperCase(), 'w'] : [0, m[1] || '2', m[2].toUpperCase(), '']; } if (!m) return null;
      const k = +m[1] || (m[3] ? 2 : 1); if (k > n || k < 1) return null; return m[3] ? [AX[m[2]], 1 - k*W, 9, 4] : [AX[m[2]], 1 - k*W, k === 1 ? 9 : 1 - (k-1)*W, 4]; }, 4); }
  function pyra(){ const P = E.pyraminx(), r = Math.sqrt(8/9), V = {U:[0,1,0], L:[-r*Math.sqrt(3)/2,-1/3,r/2], R:[r*Math.sqrt(3)/2,-1/3,r/2], B:[0,-1/3,-r]};
    return puzzle('pyram', P, nm => /^[ULRB]$/.test(nm) ? [unit(V[nm]), 1/9, 9, 3] : /^[ulrb]$/.test(nm) ? [unit(V[nm.toUpperCase()]), 5/9, 9, 3] : nm === 'y' ? [V.U, -9, 9, 3] : null, 3); }
  // Skewb: s = the way algs are written (R and F are the top corners in front, on the right and left); otherwise WCA scramble letters
  function skewb(s){ const C = s ? {R:[1,1,1], F:[-1,1,1], L:[-1,1,-1], B:[1,1,-1], r:[1,-1,1], f:[-1,-1,1], l:[-1,-1,-1], b:[1,-1,-1]} : {R:[1,-1,-1], U:[-1,1,-1], L:[-1,-1,1], B:[-1,-1,-1]};
    return puzzle('skewb', E.skewb(), nm => C[nm] ? [unit(C[nm]), 0, 9, 3] : /^[xyz]$/.test(nm) ? [AX[{x:'R', y:'U', z:'F'}[nm]], -9, 9, 4] : null, 3); }
  const MF = ['U','F','R','BR','BL','L','DFR','DBR','DB','DBL','DFL','D'];
  function mega(){ const P = E.megaminx(), n = P.faces.map(f => f.n), q = puzzle('minx', P, nm => { const i = MF.indexOf(nm); return i >= 0 ? [n[i], .72, 9, 5] : nm === 'y' ? [n[0], -9, 9, 5] : null; }, 5); q.gens = MF; return q; }
  const FF = ['U','F','R','L','B','BR','BL','D'];
  function fto(){ const P = E.fto(), n = P.faces.map(f => f.n), c = 1/(3*Math.sqrt(3)), q = puzzle('fto', P, nm => { const i = FF.indexOf(nm); return i >= 0 ? [n[i], c, 9, 3] : nm === 'y' ? [n[0], -9, 9, 3] : /w$/.test(nm) && FF.includes(nm.slice(0, -1)) ? [n[FF.indexOf(nm.slice(0, -1))], -c, 9, 3] : null; }, 3); q.gens = FF; return q; }
  // ---------- Square-1: 24 places of 30 degrees, clockwise from the slash. Top 0-11, bottom 12-23. A corner fills two places ----------
  // pieces: corners 0-3 top, 4-7 bottom; edges 8-11 top, 12-15 bottom
  const sq = (() => { const parse = a => { const t = a.replace(/\s+/g, ''), out = [], re = /\(?(-?\d+),(-?\d+)\)?|\//g; let m, at = 0; while ((m = re.exec(t))){ if (m.index !== at) return null; at = re.lastIndex; out.push(m[0] === '/' ? '/' : [+m[1], +m[2]]); } return at === t.length ? out : null; };
    // both layers are listed clockwise seen from above, from the slash at the front: left half (0-5), then right half (6-11)
    const solved = () => ({s:Uint8Array.from([0,0,8,1,1,9,2,2,10,3,3,11, 4,4,12,5,5,13,6,6,14,7,7,15]), m:0});
    const turn = (st, x, y) => { const o = new Uint8Array(24); for (let i=0;i<12;i++){ o[(i + x + 24) % 12] = st.s[i]; o[12 + (i - y + 24) % 12] = st.s[12+i]; } return {s:o, m:st.m}; };
    const cut = (s, o, i) => s[o+i] < 8 && s[o+i] === s[o+(i+11)%12], can = st => !cut(st.s,0,0) && !cut(st.s,0,6) && !cut(st.s,12,0) && !cut(st.s,12,6);
    const slash = st => { if (!can(st)) return null; const o = st.s.slice(); for (let j=0;j<6;j++){ o[6+j] = st.s[23-j]; o[23-j] = st.s[6+j]; } return {s:o, m:1-st.m}; };
    const run = (st, a) => { const l = typeof a === 'string' ? parse(a) : a; if (!l) return null; for (const t of l){ st = t === '/' ? slash(st) : turn(st, t[0], t[1]); if (!st) return null; } return st; };
    const str = l => l.map(t => t === '/' ? '/' : `(${t[0]},${t[1]})`).join(' ');
    const wrap = v => { v = ((v % 12) + 12) % 12; return v > 6 ? v - 12 : v; };
    const inv = a => str(parse(a).reverse().map(t => t === '/' ? t : [wrap(-t[0]), wrap(-t[1])]));
    // merge neighboring turns and drop empty ones and double slashes
    const tidy = l => { const o = []; for (const t of l){ const z = o[o.length-1]; if (t === '/'){ if (z === '/') o.pop(); else o.push(t); continue; } if (z && z !== '/'){ o.pop(); const n = [wrap(z[0]+t[0]), wrap(z[1]+t[1])]; if (n[0] || n[1]) o.push(n); } else { const n = [wrap(t[0]), wrap(t[1])]; if (n[0] || n[1]) o.push(n); } } return o; };
    const shape = s => { let k = ''; for (let i=0;i<24;i++) k += s[i] < 8 ? (s[i] === s[(i<12?0:12)+(i+11)%12] ? '2' : '1') : '0'; return k; };   // 1 starts a corner, 2 ends it, 0 is an edge
    return {parse, solved, turn, can, slash, run, str, inv, tidy, shape, wrap}; })();
  // ---------- the step solver ----------
  // Pieces go in one step at a time. For each step it keeps the short move groups (words) that leave everything already solved
  // alone, then finds the cheapest chain of them that brings the wanted pieces home (Dijkstra over where those pieces are).
  function pieces(q){ if (q.pcs) return q.pcs; const S = q.P.stickers, sup = new Map(), P = [];   // stickers that always move together
    const gens = q.gens.map(g => q.move(g)), sig = S.map((_, i) => gens.map(p => p[i] !== i ? 1 : 0).join('')); 
    const by = new Map(); sig.forEach((s, i) => { if (!by.has(s)) by.set(s, []); by.get(s).push(i); });
    q.pcs = [...by.values()]; q.pcOf = new Uint16Array(q.N); q.pcs.forEach((p, k) => p.forEach(i => { q.pcOf[i] = k; })); return q.pcs; }
  function words(q, lists){ const seen = new Set(), out = []; for (const w of lists){ let p = q.id, ok = true; for (const t of w){ const m = q.move(t); if (!m){ ok = false; break; } p = compose(p, m); } if (!ok) continue;
      const k = String.fromCharCode(...p); if (seen.has(k)) continue; seen.add(k); out.push({w, p, n:w.length}); } return out; }
  const flip = t => t.endsWith("'") ? t.slice(0, -1) : t + "'";
  const back = w => w.slice().reverse().map(flip);
  // cancel and merge neighboring turns of the same face (and across one turn that doesn't touch it)
  function tidy(q, w){ const o = []; for (const t of w){ const m = q.split(t); if (!m || /[xyz]/.test(m.nm)){ o.push(t); continue; } let j = o.length-1, z = j >= 0 && q.split(o[j]);
      if (z && z.nm !== m.nm && j > 0 && Math.abs(dot(z.b.s[0], m.b.s[0])) > .999){ const y = q.split(o[j-1]); if (y && y.nm === m.nm){ j--; z = y; } }
      if (z && z.nm === m.nm){ const k = (z.k + m.k) % m.n; if (k) o[j] = m.nm + suf(k, m.n); else o.splice(j, 1); } else o.push(m.nm + suf(m.k, m.n)); } return o; }
  const suf = (k, n) => k === 1 ? '' : k === n-1 ? "'" : k === 2 ? '2' : k === n-2 ? "2'" : ''+k;
  // want: stickers that should come home, one per piece (home place = its own number). keep: places that must stay as they are (by color where same = true)
  function step(q, st, keep, want, lib, max){ const N = q.N, f = q.face, k = want.length, at = new Uint16Array(N); st.forEach((v, i) => { at[v] = i; });
    const start = want.map(w => at[w]), code = l => { let c = 0; for (const x of l) c = c*N + x; return c; }, goal = code(want); if (code(start) === goal) return [];
    const kept = new Uint8Array(N); for (const i of keep) kept[i] = 1;
    const L = lib.filter(x => { const p = x.p; for (const i of keep) if (p[i] !== i && !(q.same && kept[p[i]] && f[p[i]] === f[i])) return false; return true; });
    const dist = new Map([[code(start), {d:0, l:start}]]), B = [[code(start)]]; max = max || 60;
    for (let d=0; d<B.length && d<=max; d++) for (const c of B[d] || []){ const e = dist.get(c); if (e.d !== d || e.done) continue; e.done = true;
        if (c === goal){ const o = []; let x = e; while (x.x){ o.unshift(...x.x.w); x = dist.get(x.from); } return o; }
        for (const x of L){ const n = e.l.map(i => x.p[i]), cc = code(n), nd = d + x.n, z = dist.get(cc); if (z && z.d <= nd) continue; dist.set(cc, {d:nd, l:n, x, from:c}); (B[nd] = B[nd] || []).push(cc); } }
    return null; }
  // the same, trying several choices of piece and taking the shortest
  function best(q, st, keep, choices, lib){ let b = null; for (const c of choices){ const r = step(q, st, keep, c, lib, b ? b.w.length - 1 : 60); if (r && (!b || r.length < b.w.length)) b = {w:r, want:c}; if (b && !b.w.length) break; } return b; }
  return {pieces, words, tidy, step, best, back, flip, suf, puzzle, nxn, pyra, skewb, mega, fto, sq, compose, invP, toks, MF, FF, key, permOf};
};
