// Roux auto solve and block drills: first block (search), second block (a full distance table over R, r, U and M),
// CMLL (the person's algs), then the last six edges with the LSE solver.
const makeRoux = (Cube, LSEK, cmllCases) => {
  const S0 = Cube.solved();
  const ids = Cube.ST.map((_, i) => i);
  const mp = m => { const a = Cube.apply(ids, m), to = new Array(54); a.forEach((orig, k) => { to[orig] = k; }); return to; };   // to[i]: where the sticker at i goes
  const FBM = []; ['U', 'R', 'F', 'D', 'L', 'B', 'M'].forEach(f => [f, f + '2', f + "'"].forEach(m => FBM.push(m)));
  const SBM = []; ['R', 'r', 'U', 'M'].forEach(f => [f, f + '2', f + "'"].forEach(m => SBM.push(m)));
  const FBP = FBM.map(mp), SBP = SBM.map(mp);
  const axis = m => 'UDMRLFBr'.indexOf(m[0]);
  // the pieces of each block, one sticker each (with the solved state's letters): edges DL FL BL / DR FR BR, corners DLF DLB / DRF DRB
  const FB_E = [30, 21, 50], FB_C = [27, 33], SB_E = [32, 23, 48], SB_C = [29, 35];
  // which sticker of each piece to follow: the piece's sticker that sits on that home spot when solved
  const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const pieceOf = i => EDGES.find(e => e.includes(i)) || CORNERS.find(c => c.includes(i));
  // where the sticker that belongs at home spot h is in s (s uses the solved letters)
  function find(s, h) { const want = pieceOf(h).map(i => S0[i]), k = pieceOf(h).indexOf(h);
    for (const p of (want.length === 2 ? EDGES : CORNERS)) { const cols = p.map(i => s[i]);
      for (let r = 0; r < p.length; r++) { const rot = cols.slice(r).concat(cols.slice(0, r)); if (rot.every((c, j) => c === want[j])) return p[(k + r) % p.length]; } }
    return -1; }
  // pruning tables: distance of a group of followed stickers to home, over a move set
  function prune(homes, P) { const n = homes.length, K = 54 ** n, d = new Uint8Array(K).fill(255), key = a => a.reduce((x, v) => x * 54 + v, 0);
    let fr = [homes.slice()]; d[key(homes)] = 0; let k = 0;
    while (fr.length) { k++; const nx = []; for (const a of fr) for (const t of P) { const b = a.map(v => t[v]), kb = key(b); if (d[kb] === 255) { d[kb] = k; nx.push(b); } } fr = nx; }
    return { d, key }; }
  let FBT = null;
  const fbTables = () => FBT || (FBT = { e: prune(FB_E, FBP), c: prune(FB_C, FBP) });
  // shortest first block (face turns and M), at most maxD moves
  function fbSearch(s, maxD = 10) { const T = fbTables(); const e = FB_E.map(h => find(s, h)), c = FB_C.map(h => find(s, h)); if (e.includes(-1) || c.includes(-1)) return null;
    const h = () => Math.max(T.e.d[T.e.key(e)], T.c.d[T.c.key(c)]), sol = [];
    const dfs = (dep, last) => { const hv = h(); if (hv === 0) return true; if (hv > dep) return false;
      for (let m = 0; m < FBM.length; m++) { const ax = axis(FBM[m]); if (ax === last) continue; const t = FBP[m], se = e.slice(), sc = c.slice();
        for (let i = 0; i < 3; i++) e[i] = t[e[i]]; for (let i = 0; i < 2; i++) c[i] = t[c[i]]; sol.push(FBM[m]);
        if (dfs(dep - 1, ax)) return true; sol.pop(); for (let i = 0; i < 3; i++) e[i] = se[i]; for (let i = 0; i < 2; i++) c[i] = sc[i]; }
      return false; };
    for (let dep = h(); dep <= maxD; dep++) { sol.length = 0; if (dfs(dep, -1)) return sol.join(' '); }
    return null; }
  // second block: every position of its five pieces under R, r, U and M, as one table
  let SBT = null;
  function sbTable() { if (SBT) return SBT;
    const homes = [...SB_E, ...SB_C], pos = new Set(homes); let fr = [...homes];
    while (fr.length) { const nx = []; for (const v of fr) for (const t of SBP) if (!pos.has(t[v])) { pos.add(t[v]); nx.push(t[v]); } fr = nx; }
    const E = [...pos].filter(i => EDGES.some(e => e.includes(i))), C = [...pos].filter(i => CORNERS.some(c => c.includes(i)));
    const ei = new Map(E.map((v, i) => [v, i])), ci = new Map(C.map((v, i) => [v, i])), nE = E.length, nC = C.length;
    // per move: where each followed edge or corner sticker goes, as list positions
    const ET = SBP.map(t => Int32Array.from(E, v => ei.get(t[v]))), CT = SBP.map(t => Int32Array.from(C, v => ci.get(t[v])));
    const enc = a => (((ei.get(a[0]) * nE + ei.get(a[1])) * nE + ei.get(a[2])) * nC + ci.get(a[3])) * nC + ci.get(a[4]);
    const N = nE * nE * nE * nC * nC, d = new Uint8Array(N).fill(255), q = new Int32Array(N); let head = 0, tail = 0;
    const s0 = enc(homes); d[s0] = 0; q[tail++] = s0;
    while (head < tail) { const j = q[head++], dj = d[j] + 1; let r = j; const c2 = r % nC; r = (r - c2) / nC; const c1 = r % nC; r = (r - c1) / nC; const e3 = r % nE; r = (r - e3) / nE; const e2 = r % nE, e1 = (r - e2) / nE;
      for (let m = 0; m < ET.length; m++) { const et = ET[m], ct = CT[m], k = (((et[e1] * nE + et[e2]) * nE + et[e3]) * nC + ct[c1]) * nC + ct[c2]; if (d[k] === 255) { d[k] = dj; q[tail++] = k; } } }
    return SBT = { d, enc }; }
  function sbSolve(s) { const T = sbTable(); let a = [...SB_E, ...SB_C].map(h => find(s, h)); if (a.includes(-1)) return null;
    let j = T.enc(a); if (T.d[j] === 255) return null; const sol = []; let last = -1;
    const PREF = ["R", "R'", "U", "U'", "r", "r'", "M'", "M", "R2", "U2", "M2", "r2"];
    while (T.d[j] > 0) { let pick = null;
      for (const mv of PREF) { const m = SBM.indexOf(mv), ax = axis(mv); if (ax === last) continue; const b = a.map(v => SBP[m][v]), k = T.enc(b); if (T.d[k] === T.d[j] - 1) { pick = { mv, b, k, ax }; break; } }
      if (!pick) return null; sol.push(pick.mv); a = pick.b; j = pick.k; last = pick.ax; }
    return sol.join(' '); }
  // CMLL: both blocks intact, top corners solved after some U turn
  const CUB = Cube.ST.map(t => t.p.map((v, i) => Math.round((v - t.n[i]) / 2)));
  const BLOCKS = CUB.map((p, i) => i).filter(i => CUB[i][0] !== 0 && CUB[i][1] !== 1), TOPC = CUB.map((p, i) => i).filter(i => CUB[i][1] === 1 && CUB[i][0] !== 0 && CUB[i][2] !== 0);
  const blocksOK = s => BLOCKS.every(i => s[i] === S0[i]);
  const AUF = ['', 'U', 'U2', "U'"];
  function cmll(s) { if (AUF.some(a => { const t = a ? Cube.apply(s, a) : s; return TOPC.every(i => t[i] === S0[i]); })) return { name: 'CMLL skip', mv: '', t: s };
    for (const c of cmllCases()) for (const a of AUF) { const mv = (a + ' ' + c.alg).trim(); let t; try { t = Cube.apply(s, mv); } catch (e) { continue; }
      if (blocksOK(t) && AUF.some(b => { const u = b ? Cube.apply(t, b) : t; return TOPC.every(i => u[i] === S0[i]); })) return { name: c.name, mv, t }; }
    return null; }
  // the whole cube relabeled so its centers read as solved (taken before any M turn, so it's the solve's own frame)
  const relabel = s => { const m = {}; Cube.CENTERS.forEach(i => { m[s[i]] = S0[i]; }); return s.map(c => m[c]); };
  const ORIENT = { D: '', U: 'x2', F: "x'", B: 'x', R: 'z', L: "z'" };   // the turn that puts that face on the bottom
  const NAMES = { U: 'yellow', D: 'white', F: 'green', B: 'blue', R: 'orange', L: 'red' };
  // best first block over the four (or, color neutral, 24) ways to hold the cube
  function bestFB(start, any) { let best = null;
    for (const [f, r0] of Object.entries(ORIENT)) { if (!any && start[Cube.CENTERS[Cube.FACES.indexOf(f)]] !== 'D') continue;
      for (const y of ['', 'y', 'y2', "y'"]) { const rot = [r0, y].filter(Boolean).join(' '), s = relabel(rot ? Cube.apply(start, rot) : start), sol = fbSearch(s, best ? Math.min(10, best.n) : 10);
        if (sol === null) continue; const n = sol ? sol.split(' ').length : 0; if (!best || n < best.n) best = { rot, s, sol, n, bot: start[Cube.CENTERS[Cube.FACES.indexOf(f)]], side: (rot ? Cube.apply(start, rot) : start)[40] }; } }
    return best; }
  function solve(start, opts) { opts = opts || {}; const steps = [], b = bestFB(start, opts.any); if (!b) return null;
    if (b.rot) steps.push({ label: `Hold ${NAMES[b.bot]} on the bottom, ${NAMES[b.side]} on the left`, moves: b.rot, kind: 'rot' });
    let s = b.sol ? Cube.apply(b.s, b.sol) : b.s; steps.push({ label: 'First block', moves: b.sol, kind: 'cross' });
    const sb = sbSolve(s); if (sb === null) return null; s = sb ? Cube.apply(s, sb) : s; steps.push({ label: 'Second block', moves: sb, kind: 'f2l' });
    const cm = cmll(s); if (!cm) return null; steps.push({ label: cm.name === 'CMLL skip' ? cm.name : 'CMLL ' + cm.name, moves: cm.mv, kind: 'oll' }); s = cm.t;
    let x = LSEK.read(s); if (!x) return null;
    for (const [g, label] of [['eo', 'EO (4a)'], ['lr', 'UL and UR (4b)'], ['done', 'Last four (4c)']]) { const i = LSEK.enc(x), mv = LSEK.solutions(i, g, 1)[0];
      if (mv === undefined) return null; steps.push({ label: mv ? label : label + ' skip', moves: mv, kind: 'pll' }); s = mv ? Cube.apply(s, mv) : s; x = LSEK.read(s); if (!x) return null; }
    if (!Cube.isSolved(s)) return null;
    const total = steps.reduce((n, st) => n + (st.moves ? Cube.parse(st.moves).filter(([m]) => !'xyz'.includes(m)).length : 0), 0);
    return { steps, total }; }
  return { solve, fbSearch, sbSolve, bestFB, relabel, find, FB_E, FB_C, sbTable, fbTables };
};
const RX = makeRoux(Cube, LSEK, () => ALL_CASES.filter(c=>c.g==='CMLL').map(c=>({name:c.name, alg:algOf(c)})));
