// ---- times and averages (same rules as the 2x2 and 3x3 timers) ----
const fmt = fmtTime;
const val = x => x[1]===2 ? Infinity : x[0] + (x[1]===1 ? 2000 : 0);
const showSolve = x => x[1]===2 ? (x[0] > 0 ? `DNF (${fmt(x[0])})` : 'DNF') : fmt(val(x)) + (x[1]===1 ? '+' : '');
function avgOf(list){ const t = Math.ceil(list.length*0.05), v = list.map(val).sort((a,b)=>a-b).slice(t, list.length-t); return v.some(x=>!isFinite(x)) ? Infinity : v.reduce((a,b)=>a+b,0)/v.length; }
function meanOf(list){ const v = list.map(val); return v.some(x=>!isFinite(x)) ? Infinity : v.reduce((a,b)=>a+b,0)/v.length; }
const need = n => n==='mo3' ? 3 : n;
// competition: the last n solves, WCA style. Practice: the last n solves that weren't DNFs
function aoAt(so, i, n, comp){ if (i < 0) return null;
  if (comp){ const k = need(n); if (i+1 < k) return null; const w = so.slice(i+1-k, i+1); return n==='mo3' ? meanOf(w) : avgOf(w); }
  const k = need(n), w = []; for (let j=i; j>=0 && w.length<k; j--) if (so[j][1]!==2) w.unshift(so[j]); if (w.length < k) return null; return n==='mo3' ? meanOf(w) : avgOf(w); }
const STATS = [['s','Single'],['mo3','mo3'],[5,'ao5'],[12,'ao12'],[50,'ao50'],[100,'ao100']], stats = () => blind() || rel() ? STATS.slice(0, 4) : STATS;
function bestOf(so, k, comp){ if (k==='s'){ let b = null; for (const x of so){ const v = val(x); if (isFinite(v) && (b===null || v<b)) b = v; } return b; }
  const src = comp ? so : so.filter(x=>x[1]!==2); let b = null; for (let i=need(k)-1; i<src.length; i++){ const a = aoAt(src, i, k, true); if (a!==null && isFinite(a) && (b===null || a<b)) b = a; } return b; }
// best over every session of this event and type
function eventBest(k){ const comp = isComp(); let b = null; for (const s of mates()){ const v = bestOf(s.solves, k, comp); if (v!==null && (b===null || v<b)) b = v; } return b; }

