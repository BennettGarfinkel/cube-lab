/*<engine2*/// 2x2 cube engine: sticker model (all moves) + corner coordinates (RUF, DBL fixed)
const Cube = (() => {
  const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
  const FN = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  const FRI = { U: [1, 0, 0], F: [1, 0, 0], R: [0, 0, -1], B: [-1, 0, 0], L: [0, 0, 1], D: [1, 0, 0] };
  const FDN = { U: [0, 0, 1], F: [0, -1, 0], R: [0, -1, 0], B: [0, -1, 0], L: [0, -1, 0], D: [0, 0, -1] };
  const ST = [];
  const key = (p, n) => p.join(',') + '|' + n.join(',');
  const lookup = {};
  FACES.forEach((f) => {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      const n = FN[f], R = FRI[f], D = FDN[f], sc = c ? 1 : -1, sr = r ? 1 : -1;
      const p = [0, 1, 2].map((i) => n[i] + R[i] * sc + D[i] * sr);
      lookup[key(p, n)] = ST.length;
      ST.push({ p, n, f });
    }
  });
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rot = (v, n) => { const c = cross(n, v), d = dot(n, v); return [0, 1, 2].map((i) => -c[i] + n[i] * d); };
  const AX = { R: 'R', L: 'L', U: 'U', D: 'D', F: 'F', B: 'B', x: 'R', y: 'U', z: 'F' };
  const PERM = {};
  Object.keys(AX).forEach((m) => {
    const n = FN[AX[m]], whole = m === m.toLowerCase();
    PERM[m] = ST.map((s, i) => {
      if (!whole && dot(s.p, n) <= 0) return i;
      return lookup[key(rot(s.p, n), rot(s.n, n))];
    });
  });
  const solved = () => ST.map((s) => s.f);
  const parse = (alg) => splitMoves(String(alg).replace(/[()\[\]]/g, ' ').replace(/[’`´′]/g, "'").trim()).map((t) => {
    if (!/^(?:[RLUDFBxyz]|[RLUDFB]w|[rludfb])(?:[123]'?|'[123]?)?$/.test(t)) throw new Error('bad move ' + t);
    let m = t[0]; let k = t.includes('2') ? 2 : t.includes('3') ? 3 : 1;
    if (t.includes("'")) k = (4 - k) % 4;
    // on a 2x2 a wide (two-layer) turn moves the whole cube: r = x, l = x', u = y, d = y', f = z, b = z'
    if (t[1] === 'w' || 'rludfb'.includes(m)) { const w = m.toLowerCase(); m = {r:'x',l:'x',u:'y',d:'y',f:'z',b:'z'}[w]; if ('ldb'.includes(w)) k = (4 - k) % 4; }
    return [m, k];
  });
  const fmt = (mv) => mv.map(([m, k]) => m + (k === 1 ? '' : k === 2 ? '2' : "'")).join(' ');
  const invert = (alg) => fmt(parse(alg).reverse().map(([m, k]) => [m, (4 - k) % 4]));
  const apply = (state, alg) => {
    let s = state.slice();
    for (const [m, k] of (typeof alg === 'string' ? parse(alg) : alg)) {
      for (let t = 0; t < k; t++) { const ns = s.slice(); const P = PERM[m]; for (let i = 0; i < 24; i++) ns[P[i]] = s[i]; s = ns; }
    }
    return s;
  };
  // Corners
  const CPOS = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, 1], [-1, -1, 1], [1, -1, -1], [-1, -1, -1]];
  const SLOTS = CPOS.map((p) => {
    const n1 = [0, p[1], 0];
    const others = [[p[0], 0, 0], [0, 0, p[2]]];
    const n2 = others.find((o) => dot(cross(n1, o), p) < 0), n3 = others.find((o) => o !== n2);
    return [n1, n2, n3].map((n) => lookup[key(p, n)]);
  });
  const SOLVED = solved();
  const CUBIE_KEY = SLOTS.map((sl) => sl.map((i) => SOLVED[i]).slice().sort().join(''));
  const HOME = SLOTS.map((sl) => sl.map((i) => SOLVED[i]));
  const toCubies = (s) => {
    const cp = [], co = [];
    SLOTS.forEach((sl) => {
      const cols = sl.map((i) => s[i]);
      cp.push(CUBIE_KEY.indexOf(cols.slice().sort().join('')));
      co.push(cols.findIndex((c) => c === 'U' || c === 'D'));
    });
    return { cp, co };
  };
  const fromCubies = (cp, co) => {
    const s = solved();
    SLOTS.forEach((sl, j) => { const h = HOME[cp[j]], o = co[j]; for (let k = 0; k < 3; k++) s[sl[(o + k) % 3]] = h[k]; });
    return s;
  };
  // coordinates (DBL = position 7 fixed)
  const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];
  const cpRank = (cp) => { let r = 0; for (let i = 0; i < 7; i++) { let c = 0; for (let j = i + 1; j < 7; j++) if (cp[j] < cp[i]) c++; r += c * FACT[6 - i]; } return r; };
  const cpUnrank = (r) => { const pool = [0, 1, 2, 3, 4, 5, 6], out = []; for (let i = 0; i < 7; i++) { const f = FACT[6 - i], q = Math.floor(r / f); r %= f; out.push(pool.splice(q, 1)[0]); } out.push(7); return out; };
  const coRank = (co) => { let r = 0; for (let i = 5; i >= 0; i--) r = r * 3 + co[i]; return r; };
  const coUnrank = (r) => { const out = []; let sum = 0; for (let i = 0; i < 6; i++) { out.push(r % 3); sum += r % 3; r = Math.floor(r / 3); } out.push((3 - (sum % 3)) % 3); out.push(0); return out; };
  const MOVES = ['U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'"];
  const MOVE_FACE = [0, 0, 0, 1, 1, 1, 2, 2, 2];
  let cpT, coT, prun;
  const buildMoves = () => {
    // corner-level effect of each move derived from sticker model
    const eff = MOVES.map((m) => {
      const lab = apply(ST.map((_, i) => i), m);
      const src = [], tw = [];
      SLOTS.forEach((sl, j) => {
        const l0 = lab[sl[0]];
        const i = SLOTS.findIndex((s2) => s2.includes(l0));
        src.push(i); tw.push(SLOTS[i].indexOf(l0));
      });
      return { src, tw };
    });
    cpT = new Int16Array(5040 * 9); coT = new Int16Array(729 * 9);
    for (let r = 0; r < 5040; r++) { const cp = cpUnrank(r); eff.forEach((e, m) => { cpT[r * 9 + m] = cpRank(e.src.map((i) => cp[i])); }); }
    for (let r = 0; r < 729; r++) { const co = coUnrank(r); eff.forEach((e, m) => { coT[r * 9 + m] = coRank(e.src.map((i, j) => ((co[i] - e.tw[j]) % 3 + 3) % 3)); }); }
    return eff;
  };
  const N = 5040 * 729;
  const buildPrun = (goals) => {
    if (!cpT) buildMoves();
    const p = new Uint8Array(N).fill(255);
    let frontier = [];
    goals.forEach((g) => { p[g] = 0; frontier.push(g); });
    let d = 0;
    while (frontier.length) {
      const next = [];
      for (const idx of frontier) {
        const c = (idx / 729) | 0, o = idx % 729;
        for (let m = 0; m < 9; m++) { const n = cpT[c * 9 + m] * 729 + coT[o * 9 + m]; if (p[n] === 255) { p[n] = d + 1; next.push(n); } }
      }
      frontier = next; d++;
    }
    return p;
  };
  const coordOf = (s) => { const { cp, co } = toCubies(s); return cpRank(cp) * 729 + coRank(co); };
  // the move tables are built the first time a move is stepped, not when the page opens
  const step = (idx, m) => { if (!cpT) buildMoves(); return cpT[((idx / 729) | 0) * 9 + m] * 729 + coT[(idx % 729) * 9 + m]; };
  const ensurePrun = () => { if (!prun) prun = buildPrun([coordOf(solved())]); return prun; };
  // random optimal solution (greedy descent on exact distance table)
  const solve = (s, table) => {
    const P = table || ensurePrun();
    let idx = coordOf(s); const out = []; let last = -1;
    while (P[idx] > 0) {
      const opts = [];
      for (let m = 0; m < 9; m++) { if (MOVE_FACE[m] === last) continue; const n = step(idx, m); if (P[n] === P[idx] - 1) opts.push([m, n]); }
      const [m, n] = opts[Math.floor(Math.random() * opts.length)];
      out.push(MOVES[m]); last = MOVE_FACE[m]; idx = n;
    }
    return out.join(' ');
  };
  return { FACES, ST, SLOTS, solved, parse, fmt, invert, apply, toCubies, fromCubies, coordOf, step, buildMoves, buildPrun, ensurePrun, solve, setPrun(b){ prun = new Uint8Array(b); }, cpRank, coRank, MOVES, MOVE_FACE, N, get prun() { return prun; } };
})();
if (typeof module !== 'undefined') module.exports = Cube;
/*engine2>*/
