// X-cross: the shortest cross plus one pair. Pieces are followed by one reference sticker each (24 spots for edges, 24 for corners),
// with distance tables for the cross, and for the pair together with two cross edges; IDA* takes the largest as its guide.
const makeXCross = (Cube) => {
  const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
  const CF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
  const ES = EF.flat(), CS = CF.flat(), eI = {}, cI = {}; ES.forEach((s,i)=>{ eI[s] = i; }); CS.forEach((s,i)=>{ cI[s] = i; });
  const MOVES = []; 'URFDLB'.split('').forEach(f=>['', '2', "'"].forEach(k=>MOVES.push(f+k)));
  const FACE = MOVES.map(m=>'URFDLB'.indexOf(m[0]));
  const to = MOVES.map(m=>{ const id = Cube.ST.map((_,i)=>i), a = Cube.apply(id, m), t = new Array(54); a.forEach((o,k)=>{ t[o] = k; }); return t; });
  const EM = to.map(t=>Int8Array.from(ES, s=>eI[t[s]])), CM = to.map(t=>Int8Array.from(CS, s=>cI[t[s]]));
  // solved reference spots: cross edges by their bottom sticker, the front-right edge by its front sticker, its corner by its bottom sticker
  const DF = eI[28], DR = eI[32], DB = eI[34], DL = eI[30], FRE = eI[23], DFR = cI[29];
  const N = 24**4, ix = (a,b,c,d) => ((a*24+b)*24+c)*24+d;
  function table(start, kinds){ const T = new Uint8Array(N).fill(255); let fr = [start]; T[ix(...start)] = 0; let d = 0;
    while (fr.length){ const nx = []; for (const p of fr) for (let m=0; m<18; m++){ const q = p.map((v,i)=>kinds[i] ? CM[m][v] : EM[m][v]), k = ix(...q); if (T[k]===255){ T[k] = d+1; nx.push(q); } } fr = nx; d++; } return T; }
  let TC = null, TA = null, TB = null;
  const ready = () => { if (!TC){ TC = table([DF,DR,DB,DL], [0,0,0,0]); TA = table([DFR,FRE,DF,DR], [1,0,0,0]); TB = table([DFR,FRE,DB,DL], [1,0,0,0]); } };
  // where a piece is: the spot of its reference sticker (colors as letters, D = the bottom)
  const findE = (s, a, b, ref) => { for (const [x,y] of EF){ if (s[x]===a && s[y]===b) return eI[ref===a ? x : y]; if (s[x]===b && s[y]===a) return eI[ref===a ? y : x]; } return -1; };
  const findC = (s, set) => { for (const c of CF){ const v = c.map(i=>s[i]); if (set.every(x=>v.includes(x))) return cI[c[v.indexOf('D')]]; } return -1; };
  // the shortest X-cross for the front-right slot of a state whose centers read as solved
  function solveFR(s, limit){ ready();
    const st = [findE(s,'D','F','D'), findE(s,'D','R','D'), findE(s,'D','B','D'), findE(s,'D','L','D'), findC(s,['D','F','R']), findE(s,'F','R','F')];
    if (st.some(v=>v<0)) return null;
    const h = p => Math.max(TC[ix(p[0],p[1],p[2],p[3])], TA[ix(p[4],p[5],p[0],p[1])], TB[ix(p[4],p[5],p[2],p[3])]);
    const path = []; let nodes = 0;
    const dfs = (p, g, bound, last) => { const f = h(p); if (f === 0) return true; if (g + f > bound || ++nodes > 4e6) return false;
      for (let m=0; m<18; m++){ const fc = FACE[m]; if (last >= 0 && (fc === last || (fc % 3 === last % 3 && fc > last))) continue;
        const q = [EM[m][p[0]], EM[m][p[1]], EM[m][p[2]], EM[m][p[3]], CM[m][p[4]], EM[m][p[5]]];
        path.push(MOVES[m]); if (dfs(q, g+1, bound, fc)) return true; path.pop(); }
      return false; };
    for (let b = h(st); b <= (limit||12); b++){ if (dfs(st, 0, b, -1)) return path.join(' '); if (nodes > 4e6) return null; }
    return null; }
  const HOME = ['U','R','F','D','L','B'];
  const recolor = s => { const map = {}; HOME.forEach((f,i)=>{ map[s[i*9+4]] = f; }); return s.map(c=>map[c]); };
  // best over the four slots: turn the cube so each slot is at the front-right, then put the moves back in the cube's own frame
  function best(s){ let b = null;
    for (const y of ['', 'y', 'y2', "y'"]){ const r = y ? Cube.apply(s, y) : s, sol = solveFR(recolor(r), b ? b.n : 12); if (sol===null) continue;
      const face = {}; HOME.forEach((f,i)=>{ face[f] = HOME[[4,13,22,31,40,49].indexOf([4,13,22,31,40,49].find(c=>s[c]===r[i*9+4]))]; });
      const out = sol ? sol.split(' ').map(t=>face[t[0]] + t.slice(1)).join(' ') : '';
      const n = out ? out.split(' ').length : 0; if (!b || n < b.n) b = {sol: out, n, pair: [r[22], r[13]]}; }
    return b; }
  // the shortest cross plus two pairs, over the six ways to choose two slots. Each pair is followed as if its own slot were the front-right
  const YS = ['', 'y', 'y2', "y'"]; let CONJ = null;
  function best2(s, limit){ ready(); const key = a => a.join(''), S1 = Cube.solved();
    if (!CONJ) CONJ = YS.map(y=>{ const at = {}; MOVES.forEach((m,k)=>{ at[key(Cube.apply(S1, y ? `${y} ${m} ${Cube.invert(y)}` : m))] = k; }); return MOVES.map(m=>at[key(Cube.apply(S1, m))]); });
    const R = YS.map(y=>y ? Cube.apply(s, y) : s), P0 = R.map(r=>{ const q = recolor(r); return [findE(q,'D','F','D'), findE(q,'D','R','D'), findE(q,'D','B','D'), findE(q,'D','L','D'), findC(q,['D','F','R']), findE(q,'F','R','F')]; });
    if (P0.some(p=>p.some(v=>v<0))) return null;
    const h = p => Math.max(TC[ix(p[0],p[1],p[2],p[3])], TA[ix(p[4],p[5],p[0],p[1])], TB[ix(p[4],p[5],p[2],p[3])]), mv = (p, m) => [EM[m][p[0]], EM[m][p[1]], EM[m][p[2]], EM[m][p[3]], CM[m][p[4]], EM[m][p[5]]];
    let nodes = 0; const path = [];
    const dfs = (P, Q, i, j, g, b, last) => { const f = Math.max(h(P), h(Q)); if (!f) return true; if (g + f > b || ++nodes > 3e6) return false;
      for (let m=0; m<18; m++){ const fc = FACE[m]; if (last >= 0 && (fc === last || (fc % 3 === last % 3 && fc > last))) continue;
        path.push(MOVES[m]); if (dfs(mv(P, CONJ[i][m]), mv(Q, CONJ[j][m]), i, j, g+1, b, fc)) return true; path.pop(); }
      return false; };
    for (let b = 0; b <= (limit||13) && nodes <= 3e6; b++) for (let i=0; i<4; i++) for (let j=i+1; j<4; j++){ path.length = 0;
      if (dfs(P0[i], P0[j], i, j, 0, b, -1)) return {sol:path.join(' '), n:b, pairs:[i, j].map(k=>[R[k][22], R[k][13]])}; }
    return null; }
  return { best, best2, solveFR, ready };
};
if (typeof module !== 'undefined') module.exports = makeAutoSolve;

