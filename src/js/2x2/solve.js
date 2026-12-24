// for Stats: cases timed 3+ times that are at least 10% (and 0.1s) over your usual for their set, which needs 4 of its cases timed.
// Ranked by the time they cost you per solve: how far over, times how often the case comes up
function slowCases(){ const by = {}, seen = new Set(), out = []; for (const c of CASES) if ((D.times[c.id]||[]).length >= 3) (by[c.g] = by[c.g] || []).push({c, a:avg(c.id)});
  const sets = Object.values(by).filter(l=>l.length >= 4); if (!sets.length) return null;
  for (const l of sets){ const u = median(l.map(x=>x.a)); for (const {c, a} of l) if (a-u >= .1 && a >= u*1.1){ const o = {p:1/CASES.filter(x=>x.g===c.g).length, text:''}; out.push({id:c.id, name:c.full, set:c.g, avg:a, usual:u, odds:o.text, cost:(a-u)*o.p, key:c.id}); } }
  return out.sort((x,y)=>y.cost-x.cost).filter(x=>!seen.has(x.key) && seen.add(x.key)).slice(0, 5); }
// ---------- full solves ----------
const SPLIT_STEPS = ['First side','Last layer'], SPLIT_SAY = ['the first side','the last layer'];
const SV = makeSV({pz:'2', sfx:'', document, window, $, D, save, esc, Cube, S0, SPLIT_STEPS, SPLIT_SAY,
  SKIPS:[{name:'LL skip', steps:[1]}], SKIP_HINT:{1:800},
  drillName:k=>{ const m = /^fs-(cn-)?(face|layer)$/.exec(k); return m ? `First ${m[2]}${m[1]?' (any color)':''}` : null; },
  slowCases, drillCase(id){ drillCase(id); location.hash = '#timer'; },
  get AutoSolve(){ return AutoSolve; }, get netSVG(){ return netSVG; }, get shareSet(){ return shareSet; }, get touchDay(){ return touchDay; }, get GROUPS(){ return GROUPS; }, get CASES(){ return CASES; }, get Toast(){ return Toast; }, get status(){ return status; }, get OL3D(){ return OL3D; }, get wcaScramble(){ return wcaScramble; }, get whenReady(){ return whenReady; }, get rnd(){ return rnd; }, get tState(){ return tState; }});

