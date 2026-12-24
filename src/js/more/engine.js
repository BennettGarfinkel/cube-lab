// ---------- More puzzles: scrambles and the scrambled state for 4x4-7x7, Pyraminx, Skewb, Megaminx, Square-1, Clock, FTO ----------
// Twisty puzzles share one model: the puzzle's faces are cut into stickers by its turning planes, and each turn is the
// rotation of every sticker beyond a plane. Square-1 and Clock have small models of their own.
/*<moreeng*/const MoreEngine = (() => {
  const add = (a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub = (a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul = (a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross = (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a, 1/Math.hypot(a[0],a[1],a[2]));
  // rotation matrix about the unit vector u by th radians (right hand rule)
  function rotM(u, th){ const [x,y,z] = u, c = Math.cos(th), s = Math.sin(th), C = 1-c;
    return [[c+x*x*C, x*y*C-z*s, x*z*C+y*s],[y*x*C+z*s, c+y*y*C, y*z*C-x*s],[z*x*C-y*s, z*y*C+x*s, c+z*z*C]]; }
  const mv = (M,p)=>[M[0][0]*p[0]+M[0][1]*p[1]+M[0][2]*p[2], M[1][0]*p[0]+M[1][1]*p[1]+M[1][2]*p[2], M[2][0]*p[0]+M[2][1]*p[1]+M[2][2]*p[2]];
  const mm = (A,B)=>A.map(r=>[0,1,2].map(j=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j]));
  const EPS = 1e-9;
  const rnd = n => { if (typeof crypto !== "undefined" && crypto.getRandomValues){ const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } return Math.floor(Math.random()*n); };
  const pick = a => a[rnd(a.length)];

  // keep the part of a convex polygon where dot(p,n) <= d
  function clip(poly, n, d){ const out = [];
    for (let i=0;i<poly.length;i++){ const a = poly[i], b = poly[(i+1)%poly.length], da = dot(a,n)-d, db = dot(b,n)-d;
      if (da <= EPS) out.push(a);
      if ((da < -EPS && db > EPS) || (da > EPS && db < -EPS)){ const t = da/(da-db); out.push(add(a, mul(sub(b,a), t))); } }
    return out; }
  const area = poly => { let s = [0,0,0]; for (let i=0;i<poly.length;i++) s = add(s, cross(poly[i], poly[(i+1)%poly.length])); return Math.hypot(...s)/2; };
  const centroid = poly => mul(poly.reduce(add, [0,0,0]), 1/poly.length);
  // the faces of the convex solid {p : dot(p, n_i) <= d_i}
  function solid(normals, d){
    return normals.map((n, i) => { const a = Math.abs(n[0]) < .9 ? [1,0,0] : [0,1,0], e1 = unit(cross(n,a)), e2 = cross(n,e1), c = mul(n, d);
      let poly = [add(c, add(mul(e1,9), mul(e2,9))), add(c, add(mul(e1,-9), mul(e2,9))), add(c, add(mul(e1,-9), mul(e2,-9))), add(c, add(mul(e1,9), mul(e2,-9)))];
      normals.forEach((m, j) => { if (j!==i) poly = clip(poly, m, d); });
      return {n, poly}; }); }

  // A twisty puzzle from its faces (normals, distance), cuts [normal, distance] and turns.
  // turns: name -> [axis, d, angle in turns of the full circle, side]; side 1 turns stickers with dot(c, axis) > d, -1 those with < d.
  function twisty({normals, d, cuts, turns, colors, netTree, netBasis}){
    const faces = solid(normals, d), stickers = [];
    faces.forEach((f, fi) => { let parts = [f.poly];
      for (const [n, cd] of cuts){ const next = [];
        for (const p of parts){ const s = p.map(q => dot(q,n)-cd);
          if (s.every(x=>x <= 1e-7) || s.every(x=>x >= -1e-7)){ next.push(p); continue; }
          const a = clip(p, n, cd), b = clip(p, mul(n,-1), -cd); if (a.length>2 && area(a)>1e-7) next.push(a); if (b.length>2 && area(b)>1e-7) next.push(b); }
        parts = next; }
      for (const p of parts) stickers.push({pts:p, n:f.n, f:fi, c:centroid(p)}); });
    const key = p => p.map(x => Math.round(x*1e4)).join(',');
    const at = new Map(stickers.map((s,i)=>[key(s.c), i]));
    const perms = {};
    for (const [name, [axis, cd, frac, side]] of Object.entries(turns)){ const M = rotM(axis, -2*Math.PI*frac), p = stickers.map((_, i)=>i);
      stickers.forEach((s, i) => { if ((dot(s.c, axis) - cd)*side <= 1e-7) return; const j = at.get(key(mv(M, s.c))); if (j === undefined) throw new Error('turn ' + name + ' does not map stickers'); p[i] = j; });
      perms[name] = p; }
    const solved = () => stickers.map(s => s.f);
    // apply one named turn: the sticker at i moves to p[i]
    const turn = (st, name) => { const p = perms[name]; if (!p) throw new Error('unknown move ' + name); const o = st.slice(); for (let i=0;i<p.length;i++) o[p[i]] = st[i]; return o; };
    return {faces, stickers, perms, colors, solved, turn, netTree, netBasis};
  }

  // ---- unfolding a solid into a flat net: each face is folded flat onto its parent across their shared edge ----
  function unfold(P){
    const F = P.faces, T = F.map(()=>null), close = (a,b)=>Math.hypot(...sub(a,b)) < 1e-6;
    const [root, right, up] = [P.netTree.root, P.netBasis[0], P.netBasis[1]];
    T[root] = {M:[[1,0,0],[0,1,0],[0,0,1]], t:[0,0,0]};
    for (const [pa, ch] of P.netTree.edges){
      const shared = F[ch].poly.filter(q => F[pa].poly.some(r => close(q,r)));
      if (shared.length < 2) throw new Error('faces ' + pa + ' and ' + ch + ' do not share an edge');
      const a = shared[0], u = unit(sub(shared[1], shared[0])), ang = Math.acos(Math.max(-1, Math.min(1, dot(F[pa].n, F[ch].n))));
      let R = rotM(u, ang); if (Math.hypot(...sub(mv(R, F[ch].n), F[pa].n)) > 1e-6) R = rotM(u, -ang);
      // p -> a + R (p - a), then the parent's transform
      const tp = T[pa], M = mm(tp.M, R), t = add(mv(tp.M, sub(a, mv(R, a))), tp.t);
      T[ch] = {M, t}; }
    const c0 = mul(F[root].n, dot(F[root].poly[0], F[root].n));
    return P.stickers.map(s => { const tr = T[s.f]; if (!tr) return null; return s.pts.map(p => { const q = sub(add(mv(tr.M, p), tr.t), c0); return [dot(q, right), dot(q, up)]; }); });
  }

  // ---------- NxN cubes ----------
  const AX = {R:[1,0,0], L:[-1,0,0], U:[0,1,0], D:[0,-1,0], F:[0,0,1], B:[0,0,-1]};
  const CUBE_FACES = ['U','R','F','D','L','B'];
  const CUBE_COLORS = ['#FFFFFF','#D6322E','#1FA34A','#F5D80F','#F2851D','#2463D6'];   // white top, green front, red right
  const CUBE_NET = {root:2, edges:[[2,0],[2,3],[2,4],[2,1],[1,5]]};
  // blind: the scramble ends with wide turns that leave the cube in a random orientation, as at a competition
  function cube(n, blind){ const cuts = [], turns = {}, names = [], wide = (n===3 ? '' : n-1);
    for (const e of [[1,0,0],[0,1,0],[0,0,1]]) for (let k=1;k<n;k++) cuts.push([e, -1 + 2*k/n]);
    const maxD = Math.floor(n/2);
    for (const f of 'RUFLDB') for (let k=1;k<=maxD;k++){ if (n%2===0 && k===n/2 && 'LDB'.includes(f)) continue;
      const nm = k===1 ? f : (k===2 ? '' : k) + f + 'w'; names.push({nm, f, k}); turns[nm] = [AX[f], 1 - 2*k/n - 1e-6, .25, 1]; }
    if (blind) for (const f of 'RFU') turns[wide+f+'w'] = [AX[f], 1 - 2*(n-1)/n - 1e-6, .25, 1];
    const P = twisty({normals: CUBE_FACES.map(f=>AX[f]), d:1, cuts, turns, colors: CUBE_COLORS, netTree: CUBE_NET, netBasis: [[1,0,0],[0,1,0]]});
    const AXIS = {R:0,L:0,U:1,D:1,F:2,B:2}, LEN = {3:25, 4:40, 5:60, 6:80, 7:100}[n];
    P.scramble = () => { const out = []; let axis = -1, used = new Set();
      while (out.length < LEN){ const m = pick(names); if (AXIS[m.f]===axis && used.has(m.nm)) continue;
        if (AXIS[m.f]!==axis){ axis = AXIS[m.f]; used = new Set(); } used.add(m.nm); out.push(m.nm + pick(['', "'", '2'])); }
      if (blind) out.push(...[pick(['', 'Rw', 'Rw2', "Rw'", 'Fw', "Fw'"]), pick(['', 'Uw', 'Uw2', "Uw'"])].filter(Boolean).map(m=>wide+m));
      return out.join(' '); };
    P.parse = tok => { const m = /^(\d*)([RUFLDB])(w?)(2|'|2')?$/.exec(tok); if (!m) return null; const k = m[3] ? (+m[1] || 2) : 1; if (m[1] && !m[3]) return null;
      const nm = k===1 ? m[2] : (k===2 ? '' : k) + m[2] + 'w'; if (!turns[nm]) return null; return [nm, m[4]==='2' || m[4]==="2'" ? 2 : m[4]==="'" ? 3 : 1]; };
    return P; }

  // ---------- Pyraminx: held with a face toward you and a corner on top (green front, yellow bottom) ----------
  function pyraminx(){ const r = Math.sqrt(8/9);
    const V = {U:[0,1,0], L:[-r*Math.sqrt(3)/2, -1/3, r/2], R:[r*Math.sqrt(3)/2, -1/3, r/2], B:[0, -1/3, -r]};
    // each face is opposite one corner: F opposite B, L opposite R, R opposite L, D opposite U
    const normals = [mul(V.B,-1), mul(V.R,-1), mul(V.L,-1), mul(V.U,-1)].map(unit);
    const cuts = [], turns = {};
    for (const k of 'ULRB'){ const v = unit(V[k]); cuts.push([v, 5/9], [v, 1/9]); turns[k] = [v, 1/9, 1/3, 1]; turns[k.toLowerCase()] = [v, 5/9, 1/3, 1]; }
    const up = unit(sub([0,1,0], mul(normals[0], dot([0,1,0], normals[0]))));
    const P = twisty({normals, d:1/3, cuts, turns, colors:['#1FA34A','#D6322E','#2463D6','#F5D80F'], netTree:{root:0, edges:[[0,1],[0,2],[0,3]]}, netBasis:[[1,0,0], up]});
    P.scramble = () => { const out = []; let last = '';
      while (out.length < 11){ const m = pick(['U','L','R','B']); if (m===last) continue; last = m; out.push(m + pick(['', "'"])); }
      for (const t of 'ulrb'){ const s = rnd(3); if (s) out.push(t + (s===2 ? "'" : '')); }
      return out.join(' '); };
    P.parse = tok => { const m = /^([ULRBulrb])('?)$/.exec(tok); return m ? [m[1], m[2] ? 2 : 1] : null; };
    return P; }

  // ---------- Skewb: WCA notation turns the corners R (down-right-back), U (up-left-back), L (down-left-front), B (down-left-back) ----------
  function skewb(){ const C = {R:[1,-1,-1], U:[-1,1,-1], L:[-1,-1,1], B:[-1,-1,-1]}, cuts = [], turns = {};
    for (const k of 'RULB'){ const v = unit(C[k]); cuts.push([v, 0]); turns[k] = [v, 0, 1/3, 1]; }
    const P = twisty({normals: CUBE_FACES.map(f=>AX[f]), d:1, cuts, turns, colors: CUBE_COLORS, netTree: CUBE_NET, netBasis: [[1,0,0],[0,1,0]]});
    P.scramble = () => { const out = []; let last = '';
      while (out.length < 11){ const m = pick(['R','U','L','B']); if (m===last) continue; last = m; out.push(m + pick(['', "'"])); }
      return out.join(' '); };
    P.parse = tok => { const m = /^([RULB])('?)$/.exec(tok); return m ? [m[1], m[2] ? 2 : 1] : null; };
    return P; }

  // the 12 face directions of a dodecahedron or the 8 of an octahedron, turned so the first one points up and the
  // chosen neighbor points to the front
  function orient(dirs, up, front){
    const u = unit(up), ax = cross(u, [0,1,0]), s = Math.hypot(...ax);
    let M = s < 1e-9 ? (u[1] > 0 ? [[1,0,0],[0,1,0],[0,0,1]] : rotM([1,0,0], Math.PI)) : rotM(unit(ax), Math.asin(Math.min(1, s)) * (dot(u,[0,1,0]) < 0 ? -1 : 1));
    if (Math.hypot(...sub(mv(M,u),[0,1,0])) > 1e-6) M = rotM(unit(ax), Math.PI - Math.asin(Math.min(1,s)));
    const f = mv(M, unit(front)), yaw = Math.atan2(f[0], f[2]);
    M = mm(rotM([0,1,0], -yaw), M);
    return dirs.map(d => mv(M, unit(d))); }
  const azimuth = v => { let a = Math.atan2(v[0], v[2]) * 180/Math.PI; return (a + 360) % 360; };   // 0 front, 90 right

  // ---------- Megaminx: white top, green front. Pochmann notation: R and D turn everything but the left face or the top
  // face two fifths of a turn (++ clockwise, -- counterclockwise, seen from the right or from below); U turns the top face ----------
  function megaminx(){ const g = (1+Math.sqrt(5))/2, raw = [];
    for (const s1 of [1,-1]) for (const s2 of [1,-1]) raw.push([0,s1,s2*g],[s1,s2*g,0],[s2*g,0,s1]);
    const top = raw[0], nb = raw.filter(v => Math.abs(dot(unit(v), unit(top)) - 1/Math.sqrt(5)) < 1e-6);
    const N = orient(raw, top, nb[0]);
    const iU = N.findIndex(v=>v[1] > .99), iD = N.findIndex(v=>v[1] < -.99);
    const ring = (sign) => N.map((v,i)=>[v,i]).filter(([v])=>Math.abs(v[1] - sign/Math.sqrt(5)) < 1e-6).sort((a,b)=>azimuth(a[0])-azimuth(b[0])).map(x=>x[1]);
    const upper = ring(1), lower = ring(-1);   // upper: F (0), R (72), BR (144), BL (216), L (288); lower: 36, 108, 180, 252, 324
    const [iF, iR, iBR, iBL, iL] = upper;
    const order = [iU, iF, iR, iBR, iBL, iL, ...lower, iD];
    const normals = order.map(i=>N[i]);
    const DC = .72, cuts = normals.map(n => [n, DC]);
    const nU = normals[0], nL = normals[5];
    const turns = {U:[nU, DC, 1/5, 1], R:[mul(nL,-1), -DC, 1/5, 1], D:[mul(nU,-1), -DC, 1/5, 1]};
    // colors: U white, F green, R red, BR blue, BL yellow, L purple; lower ring and D in lighter shades
    const colors = ['#FFFFFF','#1FA34A','#D6322E','#2463D6','#F5D80F','#8E44C9','#F2851D','#9BE36A','#F59BC6','#7FC8F0','#F7EFA0','#9AA1AD'];
    // lower faces are listed by azimuth: 36 (between F and R), 108, 180, 252, 324
    const net = {root:0, edges:[[0,1],[0,2],[0,3],[0,4],[0,5],[2,7],[7,11],[11,6],[11,8],[11,9],[11,10]]};
    const P = twisty({normals, d:1, cuts, turns, colors, netTree:net, netBasis:[[1,0,0],[0,0,-1]]});
    P.scramble = () => { const lines = [];
      for (let l=0;l<7;l++){ const mvs = []; for (let i=0;i<10;i++) mvs.push((i%2 ? 'D' : 'R') + pick(['++','--'])); mvs.push(pick(['U', "U'"])); lines.push(mvs.join(' ')); }
      return lines.join('\n'); };
    P.parse = tok => { let m = /^([RD])(\+\+|--)$/.exec(tok); if (m) return [m[1], m[2]==='++' ? 2 : 3];
      m = /^U('?)$/.exec(tok); return m ? ['U', m[1] ? 4 : 1] : null; };
    return P; }

  // ---------- FTO (face-turning octahedron): white U on top, green F in front; U F BR BL on top, R L B D below ----------
  function fto(){ const raw = []; for (const a of [1,-1]) for (const b of [1,-1]) for (const c of [1,-1]) raw.push([a,b,c]);
    const N = orient(raw, [1,1,1], [1,-1,-1]);
    const find = (y, az) => N.findIndex(v => Math.abs(v[1]-y) < 1e-6 && Math.abs(((azimuth(v) - az + 540) % 360) - 180) < 1);
    const t = 1/3, idx = {U:find(1,0) < 0 ? N.findIndex(v=>v[1]>.99) : N.findIndex(v=>v[1]>.99), D:N.findIndex(v=>v[1]<-.99),
      F:find(-t,0), BR:find(-t,120), BL:find(-t,240), R:find(t,60), L:find(t,300), B:find(t,180)};
    const names = ['U','F','R','L','B','BR','BL','D'];
    if (names.some(k => idx[k] < 0)) throw new Error('FTO faces');
    const normals = names.map(k => N[idx[k]]), c = 1/(3*Math.sqrt(3)), cuts = normals.map(n=>[n, c]), turns = {};
    names.forEach((k, i) => { turns[k] = [normals[i], c, 1/3, 1]; });
    const colors = ['#FFFFFF','#1FA34A','#D6322E','#8E44C9','#2463D6','#F2851D','#9AA1AD','#F5D80F'];
    // net: U with R, L, B around it; D with F, BR, BL around it, joined at R and F
    const P = twisty({normals, d:1/Math.sqrt(3), cuts, turns, colors, netTree:{root:0, edges:[[0,2],[0,3],[0,4],[2,1],[1,7],[7,5],[7,6]]}, netBasis:[[1,0,0],[0,0,-1]]});
    const opp = {U:'D',D:'U',F:'B',B:'F',R:'BL',BL:'R',L:'BR',BR:'L'};
    P.scramble = () => { const out = []; let last = '', prev = '';
      while (out.length < 30){ const m = pick(names); if (m===last || (m===prev && opp[m]===last)) continue; prev = last; last = m; out.push(m + pick(['', "'"])); }
      return out.join(' '); };
    P.parse = tok => { const m = /^(U|F|R|L|B|BR|BL|D)('?)$/.exec(tok); return m ? [m[1], m[2] ? 2 : 1] : null; };
    return P; }

  // apply a whole scramble to a twisty puzzle
  function applyTwisty(P, scr){ let st = P.solved();
    for (const tok of scr.trim().split(/\s+/).filter(Boolean)){ const r = P.parse(tok); if (!r) throw new Error('bad move ' + tok); for (let i=0;i<r[1];i++) st = P.turn(st, r[0]); }
    return st; }

  // ---------- Square-1 ----------
  // Pieces are wedges in the top or bottom layer. Angles are measured counterclockwise seen from above, 0 = right,
  // 90 = back, 270 = front. The slash runs from 255 (front, just left of the front edge) to 75 (back) and turns the right half.
  const SQ_COL = {R:'#D6322E', B:'#2463D6', L:'#F2851D', F:'#1FA34A', U:'#FFFFFF', D:'#F5D80F', X:'#B4BAC6'};
  const side = a => { a = ((a % 360) + 360) % 360; return a < 45 || a >= 315 ? 'R' : a < 135 ? 'B' : a < 225 ? 'L' : 'F'; };
  function sq1Solved(){ const lay = col => { const p = [];
      for (const e of [0,90,180,270]){ p.push({a:e-15, w:30, sides:[side(e)], c:col}); p.push({a:e+15, w:60, sides:[side(e+30), side(e+60)], c:col}); }
      p.forEach(x => { x.a = ((x.a % 360) + 360) % 360; }); return p; };
    return {top: lay('U'), bot: lay('D'), mid: false}; }
  const CUT = 75, norm = a => ((a % 360) + 360) % 360;
  const inside = (a, lo, w) => { const d = norm(a - lo); return d > 1e-6 && d < w - 1e-6; };
  const blocks = (layer) => layer.some(p => inside(CUT, p.a, p.w) || inside(CUT + 180, p.a, p.w));
  const rightHalf = p => norm(p.a - (CUT + 180)) < 180 - 1e-6;   // from 285 round to 105
  function sqTurn(s, x, y){ return {top: s.top.map(p => ({...p, a:norm(p.a - 30*x)})), bot: s.bot.map(p => ({...p, a:norm(p.a + 30*y)})), mid: s.mid}; }
  function sqSlash(s){ if (blocks(s.top) || blocks(s.bot)) return null;
    const flip = p => ({...p, a:norm(2*(CUT + 90) - p.a - p.w), sides:p.sides.slice().reverse()});
    const top = s.top.filter(p => !rightHalf(p)).concat(s.bot.filter(rightHalf).map(flip));
    const bot = s.bot.filter(p => !rightHalf(p)).concat(s.top.filter(rightHalf).map(flip));
    return {top, bot, mid: !s.mid}; }
  function sq1Scramble(){ let s = sq1Solved(); const out = [];
    while (out.length < 13){
      const tx = [], by = []; for (let x=-5;x<=6;x++){ if (!blocks(sqTurn(s, x, 0).top)) tx.push(x); if (!blocks(sqTurn(s, 0, x).bot)) by.push(x); }
      const pairs = []; for (const x of tx) for (const y of by) if (x || y || !out.length) pairs.push([x,y]);
      const [x,y] = pick(pairs); s = sqSlash(sqTurn(s, x, y)); out.push(`(${x},${y})`); }
    return out.join(' / ') + ' /'; }
  function sq1Apply(scr){ let s = sq1Solved(); const t = scr.replace(/\s+/g, '');
    const re = /\((-?\d+),(-?\d+)\)|\//g; let m, at = 0;
    while ((m = re.exec(t))){ if (m.index !== at) throw new Error('bad square-1 scramble'); at = re.lastIndex;
      if (m[0]==='/'){ const n = sqSlash(s); if (!n) throw new Error('slash blocked'); s = n; } else s = sqTurn(s, +m[1], +m[2]); }
    if (at !== t.length) throw new Error('bad square-1 scramble');
    return s; }

  // ---------- Clock: dials are numbered 0-8 row by row as you look at that side; 0 = 12 o'clock ----------
  const QUAD = {UR:[1,2,4,5], DR:[4,5,7,8], DL:[3,4,6,7], UL:[0,1,3,4]};
  QUAD.U = [...new Set([...QUAD.UL, ...QUAD.UR])]; QUAD.R = [...new Set([...QUAD.UR, ...QUAD.DR])]; QUAD.D = [...new Set([...QUAD.DL, ...QUAD.DR])]; QUAD.L = [...new Set([...QUAD.UL, ...QUAD.DL])]; QUAD.ALL = [0,1,2,3,4,5,6,7,8];
  const MIRROR = {0:2, 2:0, 6:8, 8:6};
  function clockApply(scr){ const s = [new Array(9).fill(0), new Array(9).fill(0)]; let face = 0;
    for (const tok of scr.trim().split(/\s+/).filter(Boolean)){
      if (tok==='y2'){ face = 1 - face; continue; }
      const m = /^(UR|DR|DL|UL|U|R|D|L|ALL)(\d)([+-])$/.exec(tok); if (!m){ if (/^(UR|DR|DL|UL)$/.test(tok)) continue; throw new Error('bad clock move ' + tok); }
      const amt = (+m[2]) * (m[3]==='+' ? 1 : -1);
      for (const i of QUAD[m[1]]){ s[face][i] = (s[face][i] + amt + 12) % 12; if (MIRROR[i] !== undefined){ const j = MIRROR[i]; s[1-face][j] = (s[1-face][j] - amt + 12) % 12; } } }
    return s; }
  function clockScramble(){ const amt = () => { const v = rnd(12) - 5; return Math.abs(v) + (v < 0 ? '-' : '+'); };
    return ['UR','DR','DL','UL','U','R','D','L','ALL'].map(p => p + amt()).join(' ') + ' y2 ' + ['U','R','D','L','ALL'].map(p => p + amt()).join(' '); }

  return {cube, pyraminx, skewb, megaminx, fto, applyTwisty, unfold, sq1Solved, sq1Scramble, sq1Apply, clockApply, clockScramble, SQ_COL, rotM, mv, mm, dot, cross, unit, sub, add, mul};
})();
/*moreeng>*/
