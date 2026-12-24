// LSE (Roux last six edges): UF UL UB UR DF DB, the middle-slice centers and the top-layer turn, as numbers.
// Every position reachable with M and U turns fits in one index, so each goal gets a full distance table
// (one byte per position) and the shortest M/U solution is read straight off it.
const makeLSE = (Cube) => {
  const S0 = Cube.solved();
  const CUB = Cube.ST.map(s => s.p.map((v, i) => Math.round((v - s.n[i]) / 2)));
  const at = xyz => CUB.map((p, i) => i).filter(i => CUB[i][0] === xyz[0] && CUB[i][1] === xyz[1] && CUB[i][2] === xyz[2]);
  const NAMES = ['UF', 'UL', 'UB', 'UR', 'DF', 'DB'];
  const POS = [[0, 1, 1], [-1, 1, 0], [0, 1, -1], [1, 1, 0], [0, -1, 1], [0, -1, -1]];
  // each slot: [U/D facelet, side facelet]
  const SLOT = POS.map(xyz => { const st = at(xyz), ud = st.find(i => Cube.ST[i].f === 'U' || Cube.ST[i].f === 'D'); return [ud, st.find(i => i !== ud)]; });
  const TOPC = CUB.map((p, i) => i).filter(i => CUB[i][1] === 1 && CUB[i][0] !== 0 && CUB[i][2] !== 0);
  const CEN = [4, 22, 31, 49];   // U F D B centers (the middle slice)
  const lab = m => Cube.apply(S0.map((_, i) => i), m);
  // what one turn does to the slots: new slot j holds the piece from slot src[j], flipped if flip[j]
  const MOVES = ['U', 'U2', "U'", 'M', 'M2', "M'"];
  const T = MOVES.map(m => { const p = lab(m), src = [], flip = [];
    SLOT.forEach(([ud], j) => { const from = p[ud]; const k = SLOT.findIndex(s => s.includes(from)); src.push(k); flip.push(SLOT[k][1] === from ? 1 : 0); });
    return { m, src, flip, dc: m[0] === 'M' ? ({ M: 1, M2: 2, "M'": 3 })[m] : 0, du: m[0] === 'U' ? ({ U: 1, U2: 2, "U'": 3 })[m] : 0 }; });
  // the center turn and corner turn of a sticker state
  const cenOf = s => { for (let c = 0; c < 4; c++) { const t = c ? Cube.apply(S0, ['', 'M', 'M2', "M'"][c]) : S0; if (CEN.every(i => t[i] === s[i])) return c; } return -1; };
  const topOf = s => { for (let u = 0; u < 4; u++) { const t = u ? Cube.apply(S0, ['', 'U', 'U2', "U'"][u]) : S0; if (TOPC.every(i => t[i] === s[i])) return u; } return -1; };
  const HOME = SLOT.map(([a, b]) => S0[a] + S0[b]);
  // read a sticker state: piece in each slot, its flip, center turn, top turn (null if it isn't an LSE position)
  function read(s) { const p = [], o = [];
    for (const [a, b] of SLOT) { const k = HOME.indexOf(s[a] + s[b]), k2 = HOME.indexOf(s[b] + s[a]); if (k >= 0) { p.push(k); o.push(0); } else if (k2 >= 0) { p.push(k2); o.push(1); } else return null; }
    const c = cenOf(s), u = topOf(s); if (c < 0 || u < 0 || new Set(p).size < 6) return null; return { p, o, c, u }; }
  const F = [1, 1, 2, 6, 24, 120];
  const rank = p => { let r = 0; const used = Array(6).fill(false); for (let i = 0; i < 6; i++) { let k = 0; for (let j = 0; j < p[i]; j++) if (!used[j]) k++; used[p[i]] = true; r += k * F[5 - i]; } return r; };
  const unrank = r => { const left = [0, 1, 2, 3, 4, 5], p = []; for (let i = 0; i < 6; i++) { const f = F[5 - i], k = Math.floor(r / f); r %= f; p.push(left.splice(k, 1)[0]); } return p; };
  const N = 720 * 64 * 16;
  const enc = x => ((rank(x.p) * 64 + x.o.reduce((a, b, i) => a | (b << i), 0)) * 4 + x.c) * 4 + x.u;
  const dec = i => { const u = i & 3, c = (i >> 2) & 3, ob = (i >> 4) & 63, r = i >> 10; return { p: unrank(r), o: [0, 1, 2, 3, 4, 5].map(k => (ob >> k) & 1), c, u }; };
  const step = (x, t) => ({ p: t.src.map(k => x.p[k]), o: t.src.map((k, j) => x.o[k] ^ t.flip[j]), c: (x.c + t.dc) & 3, u: (x.u + t.du) & 3 });
  // move table over every index (built once, on first use): permutations and flips go through small lookup tables
  let NX = null, REACH = null;
  function table() { if (NX) return NX;
    const PERMS = [], RK = new Map(); for (let r = 0; r < 720; r++) { const p = unrank(r); PERMS.push(p); RK.set(p.join(''), r); }
    const PT = new Int32Array(6 * 720), OT = new Int32Array(6 * 64);
    T.forEach((t, m) => { for (let r = 0; r < 720; r++) PT[m * 720 + r] = RK.get(t.src.map(k => PERMS[r][k]).join(''));
      for (let ob = 0; ob < 64; ob++) { let v = 0; for (let j = 0; j < 6; j++) v |= (((ob >> t.src[j]) & 1) ^ t.flip[j]) << j; OT[m * 64 + ob] = v; } });
    NX = new Int32Array(N * 6); REACH = new Uint8Array(N);
    const start = enc({ p: [0, 1, 2, 3, 4, 5], o: [0, 0, 0, 0, 0, 0], c: 0, u: 0 }); let fr = [start]; REACH[start] = 1;
    while (fr.length) { const nx = []; for (const i of fr) { const u = i & 3, c = (i >> 2) & 3, ob = (i >> 4) & 63, r = i >> 10;
        for (let m = 0; m < 6; m++) { const t = T[m], j = ((PT[m * 720 + r] * 64 + OT[m * 64 + ob]) * 4 + ((c + t.dc) & 3)) * 4 + ((u + t.du) & 3); NX[i * 6 + m] = j; if (!REACH[j]) { REACH[j] = 1; nx.push(j); } } }
      fr = nx; }
    return NX; }
  // goals
  const eoOK = x => (x.c & 1) === 0 && x.o.every(v => !v);
  const lrHome = x => x.p[1] === 1 && x.p[3] === 3 && !x.o[1] && !x.o[3];
  const GOALS = {
    eo: eoOK,                                                             // 4a: every edge oriented, centers on (or off by M2)
    lr: x => eoOK(x) && x.u === 0 && lrHome(x),                           // 4b, and EOLRb: UL and UR solved
    eolr: x => eoOK(x) && [x.p[4], x.p[5]].sort().join() === '1,3',       // EOLR: oriented, UL and UR on the bottom
    done: x => x.u === 0 && x.c === 0 && x.p.every((v, i) => v === i) && x.o.every(v => !v),
  };
  const DIST = {};
  function dist(goal) { if (DIST[goal]) return DIST[goal]; const nx = table(), d = new Uint8Array(N).fill(255), g = GOALS[goal]; let fr = [];
    for (let i = 0; i < N; i++) if (REACH[i] && g(dec(i))) { d[i] = 0; fr.push(i); }
    let k = 0; while (fr.length) { k++; const n2 = []; for (const i of fr) for (let m = 0; m < 6; m++) { const j = nx[i * 6 + m]; if (d[j] === 255) { d[j] = k; n2.push(j); } } fr = n2; }
    return DIST[goal] = d; }
  // the shortest solutions from an index, best first (ring-finger M' and plain U turns read easiest), at most lim of them
  const PREF = { "M'": 0, M: 1, U: 2, "U'": 3, M2: 4, U2: 5 };
  // every shortest solution is gathered (up to a cap), then the ones with the fewest plain M turns win: M' is the easier flick
  const nM = a => a.split(' ').filter(t => t === 'M').length;
  function solutions(i, goal, lim = 1) { const d = dist(goal), nx = table(), out = [], CAP = 4000;
    if (d[i] === 255) return out;
    const go = (j, path, last) => { if (out.length >= CAP) return; if (d[j] === 0) { out.push(path.join(' ')); return; }
      const opts = []; for (let m = 0; m < 6; m++) { if (last >= 0 && (m < 3) === (last < 3)) continue; const k = nx[j * 6 + m]; if (d[k] === d[j] - 1) opts.push(m); }
      opts.sort((a, b) => PREF[MOVES[a]] - PREF[MOVES[b]]); for (const m of opts) go(nx[j * 6 + m], path.concat(MOVES[m]), m); };
    go(i, [], -1); return out.map((a, k) => [nM(a), k, a]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).slice(0, lim).map(x => x[2]); }
  return { read, enc, dec, dist, solutions, GOALS, N, NAMES, SLOT, MOVES, step, T, table, reach: i => (table(), REACH[i] === 1) };
};
