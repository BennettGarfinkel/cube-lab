// a case's algorithms, numbered: Alg 1 is the default, Alg 2-4 the alternates
const algList = c => [{n:1, alg:c.alg, src:c.src}, ...c.alts.filter(a=>!refsOf(c).includes(a)).map((a,i)=>({n:i+2, alg:a.alg, src:a.src}))];
const mineIdx = c => { const m=D.custom[c.id]; if(!m) return 0; return algList(c).findIndex(x=>x.alg===m); };
// Alg only with more than one of your algs: each is set up from its own angle (setup = the alg undone), so you start it
// exactly as written, with no U turn first. With one alg, the case stays at its usual angle as before.
const pracPair = c => { if (myAlgs(c).length < 2) return algPair(c); const a = pickMy(c); try { return {setup:setupFor(c, a), alg:a, ak:a}; } catch(e){ return algPair(c); } };
const tipOf = c => c.tip || '';
// setup from solved = the alg run backwards (after any top turn it needs)
// (Advanced F2L shows one position, so it's always the trick run backwards; keyhole first opens the spare slot, c.pre)
const setupFor = (c, a) => Cube.simplify((c.pre ? c.pre+' ' : '') + Cube.invert(isAF(c) ? c.alg : a));
const setupOf = c => { try { return setupFor(c, fitAlg(c, algOf(c))); } catch(e){ return ''; } };
const timedAlg = c => fitAlg(c, algOf(c));   // the alg you time, with any top turn it needs first
// fingertrick hints: simple rules for a home grip (thumbs on the front, right hand on R, left hand on L).
function fingerHints(alg){
  let raw; try { raw = alg.replace(/[()]/g,' ').trim().split(/\s+/).filter(Boolean); raw.forEach(t=>Cube.parse(t)); } catch(e){ return null; }
  let r = 0, l = 0; const out = [];
  for (const t of raw){
    const pm = Cube.parse(t); if (!pm.length) continue; const [m0,k] = pm[0], prime = k===3, dbl = k===2; let f = '?', rg = false;
    const m = {r:'R', l:'L', u:'U', d:'D', f:'F', b:'B'}[m0] || m0;
    const wrist = (cur) => { let n = cur + (prime ? -1 : k); if (n > 2 || n < -1){ rg = true; n = prime ? -1 : k; } return n; };
    if (m==='R'){ r = wrist(r); f = 'wr'; }
    else if (m==='L'){ l = wrist(l); f = 'wr'; }
    else if (m==='U'){
      if (prime){ if (l!==0){ rg = true; l = 0; } f = 'Li'; }
      else if (r>=-1 && r<=1) f = 'Ri';
      else if (dbl){ if (l!==0){ rg = true; l = 0; } f = 'Li'; }
      else { rg = true; r = 0; f = 'Ri'; } }
    else if (m==='F'){
      if (prime){ if (r===0 || r===1) f = 'Rt'; else if (l===0) f = 'Li'; else { rg = true; r = 0; l = 0; f = 'Rt'; } }
      else if (r===-1 && !dbl) f = 'Ri';
      else if (l===0) f = 'Lt';
      else { rg = true; l = 0; f = 'Lt'; } }
    else if (m==='D') f = prime ? 'Rr' : 'Lr';
    else if (m==='M') f = 'Lr';
    else if (m==='E') f = prime ? 'Rr' : 'Lr';
    else if (m==='S'){ f = prime ? 'Lr' : 'Rr'; if (!dbl && (r!==0 || l!==0)){ rg = true; r = 0; l = 0; } }
    else if (m==='B') f = prime ? 'Lr' : 'Rr';
    else if ('xyz'.includes(m)){ f = 'rot'; r = 0; l = 0; }
    out.push({t, f, rg});
  }
  return out;
}
