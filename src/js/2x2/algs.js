// setup = the algorithm reversed, with any U/D turn first so a solved cube (yellow top, green front) lands on the case exactly as drawn
function setupFor(state, alg){ try { const inv=Cube.invert(alg), want=state.join('');
  for (const u of ['','U','U2',"U'"]) for (const d of ['','D','D2',"D'"]) { const a=[u,d,inv].filter(Boolean).join(' '); if (Cube.apply(S0,a).join('')===want) return simp(a); } } catch(e){}
  try { return Cube.invert(alg); } catch(e){ return ''; } }
// a case's algorithms, numbered: Alg 1 is the default, Alg 2-4 the alternates
const algList = c => [{n:1, alg:c.alg, src:c.src, state:c.state, setup:c.setup}, ...c.alts.map((a,i)=>({n:i+2, alg:a.alg, src:a.src, state:a.state, setup:a.setup}))];
// which one you use: an index into algList, or -1 for an alg you typed yourself
const mineIdx = c => { const m=D.custom[c.id]; if(!m) return 0; const i=algList(c).findIndex(x=>x.alg===m); return i; };
// Alg only with more than one of your algs: each is set up from its own angle (setup = the alg undone), so you start it
// exactly as written, with no U turn first. With one alg, the case stays at its usual angle as before.
const pracPair = c => { if (myAlgs(c).length < 2) return algPair(c); const a = pickMy(c); try { return {setup:Cube.simplify ? Cube.simplify(Cube.invert(a)) : simp(Cube.invert(a)), alg:a, ak:a}; } catch(e){ return algPair(c); } };
// a case as a 3x3 with no edges, for the clues and descriptions both puzzles share
const as3 = s => { const o = Array(54).fill('X'); for (let f=0;f<6;f++) [0,2,6,8].forEach((k, i)=>{ o[f*9+k] = s[f*4+i]; }); return o; };
// TCLL and LEG-1 have one line for each group, so the cases in it are told apart by their side colors
const CLUE2 = {};
const tipOf = c => { if (c.tip!==undefined && !/^(TCLL|LEG)/.test(c.g)) return c.tip; if (c.tip===undefined) return ((DATA.tips||{})[c.id]||[]).join(' · '); if (CLUE2[c.id]) return CLUE2[c.id]; if (!CubeLab.cornerClues) return c.tip;
  const line = (x, s) => { const up = [0,2,6,8].filter(i=>s[i]==='U').length, at = [['front', 2], ['right', 1], ['back', 5], ['left', 4]].map(([n, f])=>[n, [0, 2].filter(k=>s[f*9+k]==='U').length]).filter(q=>q[1]).map(q=>q.join(' ')).join(', '); const spin = [2, 1, 5, 4].every(f=>s[f*9]==='U' && s[f*9+2]!=='U') ? 'left' : [2, 1, 5, 4].every(f=>s[f*9]!=='U' && s[f*9+2]==='U') ? 'right' : '';
    return [x.g==='LEG-1' ? `${x.tip} · ${up||'no'} yellow corner${up===1?'':'s'} up` : x.tip, at && (spin ? `Every side has yellow on its ${spin} corner` : `Yellow on the sides: ${at}`)].filter(Boolean).join(' · '); };
  const s = as3(c.state), t = line(c, s), l = ALL_CASES2.filter(x=>x!==c && x.g===c.g).map(x=>[x, as3(x.state)]).filter(([x, o])=>line(x, o)===t).map(x=>x[1]); return CLUE2[c.id] = [t, ...CubeLab.cornerClues(s, l)].join(' · '); };
// About this case: the top layer in words, and what the bottom needs
function aboutOf(c){ if (!/^(CLL|EG-1|EG-2|LEG-1)$/.test(c.g)) return ''; const s = as3(c.state), at = {F:2, R:1, B:5, L:4};
  return CaseAbout.html({sides:Object.fromEntries(Object.entries(at).map(([f, i])=>[f, [0,1,2].map(k=>s[i*9+k])])), top:{FR:s[8], FL:s[6], BL:s[0], BR:s[2]}, edges:'none'}, {note:' ', more:[['Bottom', c.g==='CLL' ? 'already solved' : c.g==='EG-2' ? 'two corners across from each other are swapped' : c.g==='LEG-1' ? 'the two corners on the right are swapped' : 'the two corners in front are swapped']]}); }
const setupOf = c => { const i=mineIdx(c), l=algList(c); if (i>=0 && l[i].setup) return l[i].setup; return setupFor(c.state, fitAlg(c.state, algOf(c), c.set)); };
// fingertrick hints: simple rules for a home grip (thumbs on the front, right hand on R, left hand on L).
// Tracks how far each wrist has turned; when a turn can't be reached from where the hand is, it marks a regrip first.
function fingerHints(alg){
  let raw; try { raw = alg.replace(/[()]/g,' ').trim().split(/\s+/).filter(Boolean); raw.forEach(t=>Cube.parse(t)); } catch(e){ return null; }
  let r = 0, l = 0; const out = [];
  for (const t of raw){
    const [m,k] = Cube.parse(t)[0], prime = k===3, dbl = k===2; let f = '?', rg = false;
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
    else if (m==='B') f = prime ? 'Lr' : 'Rr';
    else if ('xyz'.includes(m)){ f = 'rot'; r = 0; l = 0; }
    out.push({t, f, rg});
  }
  return out;
}
