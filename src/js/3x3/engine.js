/*<engine3*/// 3x3 cube engine: 54-sticker model. Sticker order is U R F D L B, nine each, read like the standard facelet layout
// (U seen from above with B at the top, D seen from below with F at the top, side faces with U at the top).
const Cube = (() => {
  const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
  const FN = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  const FRI = { U: [1, 0, 0], F: [1, 0, 0], R: [0, 0, -1], B: [-1, 0, 0], L: [0, 0, 1], D: [1, 0, 0] };
  const FDN = { U: [0, 0, 1], F: [0, -1, 0], R: [0, -1, 0], B: [0, -1, 0], L: [0, -1, 0], D: [0, 0, -1] };
  const ST = [];
  const key = (p, n) => p.join(',') + '|' + n.join(',');
  const lookup = {};
  FACES.forEach((f) => {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const n = FN[f], R = FRI[f], D = FDN[f];
      const p = [0, 1, 2].map((i) => 3 * n[i] + 2 * R[i] * (c - 1) + 2 * D[i] * (r - 1));
      lookup[key(p, n)] = ST.length;
      ST.push({ p, n, f, r, c });
    }
  });
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rot = (v, n) => { const c = cross(n, v), d = dot(n, v); return [0, 1, 2].map((i) => -c[i] + n[i] * d); };
  // each move: the axis it turns around (clockwise seen from that side) and which layers move (1 = that face, 0 = middle, -1 = far face)
  const MV = {
    U: ['U', [1]], D: ['D', [1]], R: ['R', [1]], L: ['L', [1]], F: ['F', [1]], B: ['B', [1]],
    u: ['U', [1, 0]], d: ['D', [1, 0]], r: ['R', [1, 0]], l: ['L', [1, 0]], f: ['F', [1, 0]], b: ['B', [1, 0]],
    M: ['L', [0]], E: ['D', [0]], S: ['F', [0]],
    x: ['R', [1, 0, -1]], y: ['U', [1, 0, -1]], z: ['F', [1, 0, -1]],
  };
  const layerOf = (p, n) => { const d = dot(p, n); return d >= 2 ? 1 : d <= -2 ? -1 : 0; };
  const PERM = {};
  Object.keys(MV).forEach((m) => {
    const [ax, layers] = MV[m], n = FN[ax];
    PERM[m] = ST.map((s, i) => layers.includes(layerOf(s.p, n)) ? lookup[key(rot(s.p, n), rot(s.n, n))] : i);
  });
  const solved = () => ST.map((s) => s.f);
  const TOK = /^(?:[RLUDFB]w?|[rludfbMESxyz])(?:\d*'?|'\d*)$/;
  const parse = (alg) => splitMoves(String(alg).replace(/[()\[\]]/g, ' ').replace(/[’`´′]/g, "'").trim()).map((t) => {
    if (!TOK.test(t)) throw new Error('bad move ' + t);
    let m = t[0]; if (t[1] === 'w') m = m.toLowerCase();
    const num = t.match(/\d+/); let k = num ? (+num[0]) % 4 : 1;
    if (t.includes("'")) k = (4 - k) % 4;
    return [m, k];
  }).filter(([, k]) => k !== 0);
  const fmt = (mv) => mv.map(([m, k]) => m + (k === 1 ? '' : k === 2 ? '2' : "'")).join(' ');
  const invert = (alg) => fmt(parse(alg).reverse().map(([m, k]) => [m, (4 - k) % 4]));
  const apply = (state, alg) => {
    let s = state.slice();
    for (const [m, k] of (typeof alg === 'string' ? parse(alg) : alg)) {
      const P = PERM[m];
      for (let t = 0; t < k; t++) { const ns = s.slice(); for (let i = 0; i < 54; i++) ns[P[i]] = s[i]; s = ns; }
    }
    return s;
  };
  // merge neighboring turns of the same move (R R → R2, R R' → nothing)
  const simplify = (alg) => { const out = []; for (const [m, k] of parse(alg)) { const l = out[out.length - 1]; if (l && l[0] === m) { l[1] = (l[1] + k) % 4; if (!l[1]) out.pop(); } else out.push([m, k]); } return fmt(out); };
  const CENTERS = [4, 13, 22, 31, 40, 49];
  // whole-cube rotation that puts the U and F centers back home
  const ROTS = (() => { const out = []; for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) out.push((a + ' ' + b).trim()); return out; })();
  const reorient = (s) => { if (s[4] === 'U' && s[22] === 'F') return { s, rot: '' }; for (const r of ROTS) { const t = apply(s, r); if (t[4] === 'U' && t[22] === 'F') return { s: t, rot: r }; } return { s, rot: '' }; };
  // every face one color (in any orientation)
  const isSolved = (s) => { for (let f = 0; f < 6; f++) { const c = s[f * 9]; for (let k = 1; k < 9; k++) if (s[f * 9 + k] !== c) return false; } return true; };
  return { FACES, FN, ST, PERM, MV, solved, parse, fmt, invert, apply, simplify, reorient, isSolved, CENTERS, ROTS };
})();
if (typeof module !== 'undefined') module.exports = Cube;
/*engine3>*/
