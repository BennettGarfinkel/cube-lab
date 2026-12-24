// EOCross (ZZ): the shortest way to solve the cross with all 12 edges oriented. Edges are followed by position and flip (an F or B
// quarter turn flips the four it moves); IDA* guided by exact tables for the cross alone, and for every flip together with two cross edges.
const makeEOCross = (Cube) => {
  const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]], HOME = ['U','R','F','D','L','B'];
  const MOVES = []; 'RULDFB'.split('').forEach(f=>['', "'", '2'].forEach(k=>MOVES.push(f+k)));   // easy turns first, so ties come out nicer
  const FACE = MOVES.map(m=>'URFDLB'.indexOf(m[0])), id = Cube.ST.map((_,i)=>i), where = {}; EF.forEach(([a,b],i)=>{ where[a] = where[b] = i; });
  // P[m][i]: where the edge at i goes
  const P = MOVES.map(m=>{ const a = Cube.apply(id, m), p = new Int8Array(12); EF.forEach(([x],k)=>{ p[where[a[x]]] = k; }); return p; });
  const X = MOVES.map((m,j)=>/^[FB]'?$/.test(m) ? P[j].reduce((x,v,i)=>v!==i ? x|1<<v : x, 0) : 0);
  const M = MOVES.map((m,j)=>{ const t = new Uint16Array(4096); for (let s=0; s<4096; s++){ let r = 0; for (let i=0; i<12; i++) if (s>>i & 1) r |= 1<<P[j][i]; t[s] = r ^ X[j]; } return t; });
  const [DF, DR, DB, DL] = [5, 4, 7, 6]; let TC = null, TA = null, TB = null;
  // the cross alone: four edges as place*2 + flip
  function crossTable(){ const E = MOVES.map((m,j)=>{ const t = new Uint8Array(24); for (let v=0; v<24; v++){ const q = P[j][v>>1]; t[v] = q*2 + ((v&1) ^ (P[j][v>>1]!==(v>>1) && X[j] ? 1 : 0)); } return t; });
    const T = new Uint8Array(331776).fill(99), s = ((DF*2*24 + DR*2)*24 + DB*2)*24 + DL*2; let fr = [s], d = 0; T[s] = 0;
    while (fr.length){ d++; const nx = []; for (const k of fr){ const a = (k/13824)|0, b = ((k/576)|0)%24, c = ((k/24)|0)%24, e = k%24;
        for (let j=0; j<18; j++){ const t = E[j], q = ((t[a]*24 + t[b])*24 + t[c])*24 + t[e]; if (T[q]===99){ T[q] = d; nx.push(q); } } } fr = nx; } return T; }
  // every flip with two of the cross edges' places
  function flipTable(x, y){ const T = new Uint8Array(4096*144).fill(99), s = x*12 + y; let fr = [s], d = 0; T[s] = 0;
    while (fr.length){ d++; const nx = []; for (const k of fr){ const f = (k/144)|0, a = ((k%144)/12)|0, b = k%12;
        for (let j=0; j<18; j++){ const q = M[j][f]*144 + P[j][a]*12 + P[j][b]; if (T[q]===99){ T[q] = d; nx.push(q); } } } fr = nx; } return T; }
  const ready = () => { if (!TC){ TC = crossTable(); TA = flipTable(DF, DB); TB = flipTable(DL, DR); } };
  const isUD = c => c==='U' || c==='D', isFB = c => c==='F' || c==='B';
  // s: colors as letters, held so the centers read as solved. Up to max turns; null if it takes more
  function solve(s, max){ ready(); let f = 0; EF.forEach(([a,b],i)=>{ if (!(isUD(s[a]) || (isFB(s[a]) && !isUD(s[b])))) f |= 1<<i; });
    const at = c => EF.findIndex(([a,b])=>(s[a]==='D' && s[b]===c) || (s[b]==='D' && s[a]===c)), p = ['F','R','B','L'].map(at); if (p.some(v=>v<0)) return null;
    const h = (f, a, b, c, e) => Math.max(TC[(((a*2 + (f>>a&1))*24 + b*2 + (f>>b&1))*24 + c*2 + (f>>c&1))*24 + e*2 + (f>>e&1)], TA[f*144 + a*12 + c], TB[f*144 + e*12 + b]), path = [];
    const dfs = (f, a, b, c, e, left, last) => { const v = h(f, a, b, c, e); if (v===0) return true; if (v > left) return false;
      for (let j=0; j<18; j++){ const fc = FACE[j]; if (fc===last || (last >= 0 && fc%3===last%3 && fc > last)) continue; const q = P[j]; path.push(MOVES[j]);
        if (dfs(M[j][f], q[a], q[b], q[c], q[e], left-1, fc)) return true; path.pop(); } return false; };
    for (let d = h(f, ...p); d <= (max===undefined ? 12 : max); d++) if (dfs(f, ...p, d, -1)) return path.join(' ');
    return null; }
  const recolor = s => { const m = {}; HOME.forEach((f,i)=>{ m[s[i*9+4]] = f; }); return s.map(c=>m[c]); };
  // the best of several ways to hold the cube: [{col, rot}] → {col, rot, sol, n}, the first one on ties
  function best(s, holds){ let b = null; for (const {col, rot} of holds){ const sol = solve(recolor(rot ? Cube.apply(s, rot) : s), b ? b.n-1 : 12); if (sol!==null) b = {col, rot, sol, n: sol ? sol.split(' ').length : 0}; if (b && !b.n) break; } return b; }
  return { solve, best, recolor };
};
