/*<solver3*/// Two-phase solver (Kociemba's method) for random-state scrambles and case scrambles.
// Needs the sticker engine (Cube) for move definitions. Runs in a worker on the page.
const Solver = (() => {
  // facelets of each corner and edge position, in the standard facelet order Cube uses
  const CF = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const EF = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  const S0 = Cube.solved();
  const CC = CF.map((f) => f.map((i) => S0[i]).join(''));
  const EC = EF.map((f) => f.map((i) => S0[i]).join(''));
  const FACE = ['U', 'R', 'F', 'D', 'L', 'B'];
  // cubie-level effect of the six face turns, read off the sticker model
  const BASIC = FACE.map((m) => {
    const lab = Cube.apply(Cube.ST.map((_, i) => i), m), cs = [], ct = [], es = [], et = [];
    CF.forEach((f, i) => { const g = lab[f[0]]; const j = CF.findIndex((x) => x.includes(g)); cs.push(j); ct.push((3 - CF[j].indexOf(g)) % 3); });
    EF.forEach((f, i) => { const g = lab[f[0]]; const j = EF.findIndex((x) => x.includes(g)); es.push(j); et.push(EF[j].indexOf(g)); });
    return { cs, ct, es, et };
  });
  const mul = (c, b) => ({
    cp: b.cs.map((j) => c.cp[j]), co: b.cs.map((j, i) => (c.co[j] + b.ct[i]) % 3),
    ep: b.es.map((j) => c.ep[j]), eo: b.es.map((j, i) => (c.eo[j] + b.et[i]) % 2),
  });
  const ident = () => ({ cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
  // 18 moves: face*3 + (0 quarter, 1 half, 2 inverse)
  const MOVES = [];
  for (let f = 0; f < 6; f++) { let b = BASIC[f]; const one = b; const two = { cs: [], ct: [], es: [], et: [] };
    // compose b with itself to get the half and three-quarter turns
    const comp = (a, c) => ({ cs: c.cs.map((j) => a.cs[j]), ct: c.cs.map((j, i) => (a.ct[j] + c.ct[i]) % 3), es: c.es.map((j) => a.es[j]), et: c.es.map((j, i) => (a.et[j] + c.et[i]) % 2) });
    const t2 = comp(one, one), t3 = comp(t2, one); MOVES.push(one, t2, t3); }
  const NAME = []; FACE.forEach((f) => { NAME.push(f, f + '2', f + "'"); });
  const fromFacelets = (s) => {
    const c = ident();
    CF.forEach((f, i) => { const col = f.map((k) => s[k]); const o = col.findIndex((x) => x === 'U' || x === 'D');
      const rotd = [col[o], col[(o + 1) % 3], col[(o + 2) % 3]].join(''); c.cp[i] = CC.indexOf(rotd); c.co[i] = o; });
    EF.forEach((f, i) => { const col = f.map((k) => s[k]).join(''); let j = EC.indexOf(col); if (j >= 0) { c.ep[i] = j; c.eo[i] = 0; } else { c.ep[i] = EC.indexOf(col[1] + col[0]); c.eo[i] = 1; } });
    return c;
  };
  const valid = (c) => {
    if (c.cp.some((x) => x < 0) || c.ep.some((x) => x < 0)) return false;
    if (new Set(c.cp).size !== 8 || new Set(c.ep).size !== 12) return false;
    if (c.co.reduce((a, b) => a + b, 0) % 3 || c.eo.reduce((a, b) => a + b, 0) % 2) return false;
    return parity(c.cp) === parity(c.ep);
  };
  function parity(p) { let s = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) s++; return s % 2; }
  // coordinates
  const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
  const permRank = (p) => { const n = p.length; let r = 0; for (let i = 0; i < n; i++) { let c = 0; for (let j = i + 1; j < n; j++) if (p[j] < p[i]) c++; r += c * FACT[n - 1 - i]; } return r; };
  const permUnrank = (r, n) => { const pool = []; for (let i = 0; i < n; i++) pool.push(i); const out = []; for (let i = 0; i < n; i++) { const f = FACT[n - 1 - i], q = Math.floor(r / f); r %= f; out.push(pool.splice(q, 1)[0]); } return out; };
  const twistOf = (co) => { let r = 0; for (let i = 0; i < 7; i++) r = r * 3 + co[i]; return r; };
  const twistSet = (r) => { const co = new Array(8); let s = 0; for (let i = 6; i >= 0; i--) { co[i] = r % 3; s += co[i]; r = Math.floor(r / 3); } co[7] = (3 - s % 3) % 3; return co; };
  const flipOf = (eo) => { let r = 0; for (let i = 0; i < 11; i++) r = r * 2 + eo[i]; return r; };
  const flipSet = (r) => { const eo = new Array(12); let s = 0; for (let i = 10; i >= 0; i--) { eo[i] = r & 1; s += eo[i]; r >>= 1; } eo[11] = s % 2; return eo; };
  const Cnk = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return Math.round(r); };
  // which 4 of the 12 positions hold the middle-layer edges (pieces 8-11)
  const sliceOf = (ep) => { let r = 0, k = 3; for (let i = 11; i >= 0 && k >= 0; i--) if (ep[i] >= 8) { r += Cnk(i, k + 1); k--; } return r; };
  const sliceSet = (r) => { const ep = new Array(12).fill(0); let k = 3, e = 8, o = 0; for (let i = 11; i >= 0; i--) { if (k >= 0 && r >= Cnk(i, k + 1)) { r -= Cnk(i, k + 1); ep[i] = e++; k--; } else ep[i] = -1; } let f = 0; for (let i = 0; i < 12; i++) if (ep[i] < 0) ep[i] = f++; return ep; };
  const P2MOVES = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16]; // U U2 U' D D2 D' R2 F2 L2 B2
  let T = null;
  function build() {
    if (T) return T;
    const N1 = 2187, N2 = 2048, N3 = 495;
    const twM = new Uint16Array(N1 * 18), flM = new Uint16Array(N2 * 18), slM = new Uint16Array(N3 * 18);
    for (let r = 0; r < N1; r++) { const c = ident(); c.co = twistSet(r); for (let m = 0; m < 18; m++) twM[r * 18 + m] = twistOf(mul(c, MOVES[m]).co); }
    for (let r = 0; r < N2; r++) { const c = ident(); c.eo = flipSet(r); for (let m = 0; m < 18; m++) flM[r * 18 + m] = flipOf(mul(c, MOVES[m]).eo); }
    for (let r = 0; r < N3; r++) { const c = ident(); c.ep = sliceSet(r); for (let m = 0; m < 18; m++) slM[r * 18 + m] = sliceOf(mul(c, MOVES[m]).ep); }
    const cpM = new Uint16Array(40320 * 10), udM = new Uint16Array(40320 * 10), spM = new Uint8Array(24 * 10);
    for (let r = 0; r < 40320; r++) { const c = ident(); c.cp = permUnrank(r, 8); const e = ident(); e.ep = permUnrank(r, 8).concat([8, 9, 10, 11]);
      for (let k = 0; k < 10; k++) { const M = MOVES[P2MOVES[k]]; cpM[r * 10 + k] = permRank(mul(c, M).cp); udM[r * 10 + k] = permRank(mul(e, M).ep.slice(0, 8)); } }
    for (let r = 0; r < 24; r++) { const e = ident(); e.ep = [0, 1, 2, 3, 4, 5, 6, 7].concat(permUnrank(r, 4).map((x) => x + 8)); for (let k = 0; k < 10; k++) spM[r * 10 + k] = permRank(mul(e, MOVES[P2MOVES[k]]).ep.slice(8).map((x) => x - 8)); }
    const bfs = (na, nb, ma, mb, nm, start) => { const p = new Int8Array(na * nb).fill(-1); p[start] = 0; let fr = [start], d = 0;
      while (fr.length) { const nx = []; for (const x of fr) { const a = (x / nb) | 0, b = x % nb; for (let m = 0; m < nm; m++) { const y = ma[a * nm + m] * nb + mb[b * nm + m]; if (p[y] < 0) { p[y] = d + 1; nx.push(y); } } } fr = nx; d++; } return p; };
    const SL0 = sliceOf(ident().ep);
    const p1a = bfs(N1, N3, twM, slM, 18, SL0), p1b = bfs(N2, N3, flM, slM, 18, SL0);
    const p2a = bfs(40320, 24, cpM, spM, 10, 0), p2b = bfs(40320, 24, udM, spM, 10, 0);
    T = { twM, flM, slM, cpM, udM, spM, p1a, p1b, p2a, p2b, SL0 };
    return T;
  }
  const FACEOF = (m) => (m / 3) | 0;
  const allowed = (last, f) => last < 0 || (f !== last && !(f % 3 === last % 3 && f < last));
  // returns a move string that solves the cubie state c, at most maxLen moves if it can find one within the time budget
  function solveCubie(c0, maxLen, ms) {
    const t = build(), t0 = Date.now(); maxLen = maxLen || 22; ms = ms || 3000;
    const tw0 = twistOf(c0.co), fl0 = flipOf(c0.eo), sl0 = sliceOf(c0.ep);
    const sol1 = [], sol2 = []; let best = null, limit = maxLen;
    const h1 = (tw, fl, sl) => Math.max(t.p1a[tw * 495 + sl], t.p1b[fl * 495 + sl]);
    const h2 = (cp, ud, sp) => Math.max(t.p2a[cp * 24 + sp], t.p2b[ud * 24 + sp]);
    let nodes = 0, out = false;
    function phase2(cp, ud, sp, depth, lastF) {
      if (depth === 0) return cp === 0 && ud === 0 && sp === 0;
      for (let k = 0; k < 10; k++) { const m = P2MOVES[k], f = FACEOF(m); if (!allowed(lastF, f)) continue;
        const ncp = t.cpM[cp * 10 + k], nud = t.udM[ud * 10 + k], nsp = t.spM[sp * 10 + k];
        if (h2(ncp, nud, nsp) >= depth) continue; sol2.push(m); if (phase2(ncp, nud, nsp, depth - 1, f)) return true; sol2.pop(); }
      return false;
    }
    function startPhase2() {
      let c = c0; for (const m of sol1) c = mul(c, MOVES[m]);
      const cp = permRank(c.cp), ud = permRank(c.ep.slice(0, 8)), sp = permRank(c.ep.slice(8).map((x) => x - 8));
      const lastF = sol1.length ? FACEOF(sol1[sol1.length - 1]) : -1;
      for (let d = h2(cp, ud, sp); d < limit - sol1.length; d++) { sol2.length = 0; if (phase2(cp, ud, sp, d, lastF)) { best = sol1.concat(sol2); limit = best.length; return true; } }
      return false;
    }
    function phase1(tw, fl, sl, depth, lastF) {
      if ((++nodes & 1023) === 0 && Date.now() - t0 > ms) { out = true; }
      if (out) return false;
      if (depth === 0) { if (tw === 0 && fl === 0 && sl === t.SL0) { const lm = sol1[sol1.length - 1]; if (sol1.length && P2MOVES.includes(lm) ) return false; return startPhase2() && best.length <= maxLen; } return false; }
      for (let m = 0; m < 18; m++) { const f = FACEOF(m); if (!allowed(lastF, f)) continue;
        const a = t.twM[tw * 18 + m], b = t.flM[fl * 18 + m], s = t.slM[sl * 18 + m];
        if (h1(a, b, s) >= depth) continue; sol1.push(m); if (phase1(a, b, s, depth - 1, f)) return true; sol1.pop(); if (out) return false; }
      return false;
    }
    if (tw0 === 0 && fl0 === 0 && sl0 === t.SL0) { sol1.length = 0; startPhase2(); }
    else for (let d = h1(tw0, fl0, sl0); d <= 14 && !out; d++) { sol1.length = 0; if (phase1(tw0, fl0, sl0, d, -1)) break; }
    if (!best) return null;
    return best.map((m) => NAME[m]).join(' ');
  }
  const solve = (facelets, maxLen, ms) => { const c = fromFacelets(facelets); if (!valid(c)) return null; return solveCubie(c, maxLen, ms); };
  function randomCubie(rnd) {
    rnd = rnd || Math.random; const sh = (n) => { const a = []; for (let i = 0; i < n; i++) a.push(i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const c = ident(); c.cp = sh(8); c.ep = sh(12); if (parity(c.cp) !== parity(c.ep)) [c.ep[0], c.ep[1]] = [c.ep[1], c.ep[0]];
    let s = 0; for (let i = 0; i < 7; i++) { c.co[i] = Math.floor(rnd() * 3); s += c.co[i]; } c.co[7] = (3 - s % 3) % 3;
    s = 0; for (let i = 0; i < 11; i++) { c.eo[i] = Math.floor(rnd() * 2); s += c.eo[i]; } c.eo[11] = s % 2;
    return c;
  }
  // a random-state scramble: the inverse of a solution to a uniformly random position
  function scramble() { for (;;) { const c = randomCubie(); const sol = solveCubie(c, 22, 1500) || solveCubie(c, 26, 4000); if (sol && sol.split(' ').length >= 15) return Cube.invert(sol); } }
  return { solve, solveCubie, fromFacelets, valid, scramble, randomCubie, build, mul, MOVES, NAME };
})();
if (typeof module !== 'undefined') module.exports = Solver;
/*solver3>*/
