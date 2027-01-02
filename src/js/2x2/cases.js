const $ = (s, r=document) => r.querySelector(s);
const S0 = Cube.solved();
// ---- does an alg solve a case, and which top turn it needs first ----
const uniform = s => [0,4,8,12,16,20].every(b=>s[b]===s[b+1]&&s[b]===s[b+2]&&s[b]===s[b+3]);
const oriented = s => [0,12].every(b=>s[b]===s[b+1]&&s[b]===s[b+2]&&s[b]===s[b+3]);
function validAlg(state, alg, set){
  try { Cube.parse(alg); } catch(e){ return false; }
  if (set==='OLL'){ for (const pre of ['', 'U','U2',"U'",'y','y2',"y'"]) if (oriented(Cube.apply(state, (pre+' '+alg).trim()))) return true; return false; }
  for (const pre of ['', 'U','U2',"U'",'y','y2',"y'"]) { const t = Cube.apply(state, (pre+' '+alg).trim());
    for (const post of ['', 'U','U2',"U'",'D','D2',"D'"]) if (uniform(post?Cube.apply(t,post):t)) return true; }
  return false;
}
const simp = a => { const out=[]; for (const [m,k] of Cube.parse(a)) { const l=out[out.length-1]; if(l&&l[0]===m){ l[1]=(l[1]+k)%4; if(!l[1]) out.pop(); } else out.push([m,k]); } return Cube.fmt(out); };
// keeps the groups you typed, unless the extra turn runs into the alg's own first turn
const joined = (pre, alg) => /[()]/.test(alg) && !/^[\s(]*U/.test(alg) ? pre+' '+alg : simp(pre+' '+alg);
// the alg with the top turn it needs to work from the picture. Unchanged if it already does, or if it doesn't solve the case
function fitAlg(state, alg, set){ try { for (const pre of ['', 'U','U2',"U'",'y','y2',"y'"]) { const a=(pre+' '+alg).trim(); const t=Cube.apply(state,a);
  if (set==='OLL'){ if (oriented(t)) return pre?joined(pre, alg):alg; continue; }
  for (const post of ['','U','U2',"U'",'D','D2',"D'"]) if (uniform(post?Cube.apply(t,post):t)) return pre?joined(pre, alg):alg; } } catch(e){} return alg; }
// the code shared with the 3x3 asks for these; on the 2x2 a group is called what it is
const isBig = () => false, gLab = g => g, setLabel = s => SET_NAME[s] || s, mKey = k => k, timedAlg = c => algPair(c).alg;
const GROUPS = ['CLL','EG-1','EG-2','Ortega','TCLL+','TCLL-','LEG-1'];
const SETS = ['Sune','Anti-Sune','Pi','H','U','T','L','O','OLL','PBL','T0','T1','T2','T3'];
const SET_NAME = {O:'Oriented', T0:'None up', T1:'One up', T2:'Two up', T3:'Three up'};
const SET_INFO = {
  'OLL':{spot:'The bottom face is one color, but the top face isn\'t. Read the top yellows the same way as the CLL sets.', hold:'Hold each case as drawn. A U before the alg lines it up.'},
  'PBL':{spot:'Top and bottom faces are each one color, but the layers aren\'t solved. Check each layer for headlights (a bar).', hold:'Put the bars where each case says. If only the bottom needs fixing, turn the cube over (z2) and use the top case; for a diagonal top with an adjacent bottom, z2 and use Adjacent top / diagonal bottom.'},
  'Sune':{spot:'One yellow on top. Turn it so that yellow is at the front-left: if the front side shows a yellow (on its right sticker), it\'s Sune.', hold:'Top yellow at the front-left. The front, right and back each show one yellow.'},
  'Anti-Sune':{spot:'One yellow on top. Turn it so that yellow is at the front-left: if the front side has no yellow but the left side does, it\'s Anti-Sune.', hold:'Top yellow at the back-right. The left, front and right each show one yellow.'},
  'Pi':{spot:'No yellow on top. One side has a yellow bar; on the side across from it, the two yellows face away from each other.', hold:'Yellow bar on the left. The other two yellows face front and back.'},
  'H':{spot:'No yellow on top. Two yellow bars on opposite sides.', hold:'Bars facing front and back. It looks the same turned around, so either way is fine unless the case says otherwise.'},
  'U':{spot:'Two yellows on top, side by side. The other two yellows form a bar on one side.', hold:'Top yellows on the right, so the yellow bar faces left.'},
  'T':{spot:'Two yellows on top, side by side. The other two yellows face opposite ways.', hold:'Top yellows on the right. The other yellows face front and back.'},
  'L':{spot:'Two yellows on top, diagonal from each other.', hold:'Top yellows at the back-left and front-right. The other yellows face front and right.'},
  'O':{spot:'The whole top is yellow.', hold:'Hold it as the case says.'},
  'T0':{spot:'No top corner shows yellow on top.', hold:'Twisted bottom corner at the front-right. Read where each top yellow faces.'},
  'T1':{spot:'One top corner shows yellow on top.', hold:'Twisted bottom corner at the front-right. Then read where the other yellows face.'},
  'T2':{spot:'Two top corners show yellow on top.', hold:'Twisted bottom corner at the front-right. Then read where the other yellows face.'},
  'T3':{spot:'Three top corners show yellow on top.', hold:'Twisted bottom corner at the front-right. The fourth corner\'s yellow tells the case.'}
};
const GROUP_INFO = {
  'TCLL+':{spot:'The bottom layer is done except its front-right corner, which is in place but twisted with white facing the front. Read the top yellows.', then:'One alg solves the top and fixes the twisted corner. Build the layer with a twist when it saves moves, which is often.'},
  'TCLL-':{spot:'The bottom layer is done except its front-right corner, which is in place but twisted with white facing the right. Read the top yellows.', then:'One alg solves the top and fixes the twisted corner. Learn TCLL+ first; this is its other half.'},
  'LEG-1':{spot:'The bottom face is white with the bar (headlights) on the left side; the two right corners are swapped. Read the top the same way as CLL.', then:'The same cases as EG-1, but held with the bar on the left, so there\'s no turn before the alg. Learn full EG first.'},
  'CLL':{spot:'The whole bottom layer is solved: every side of the bottom shows headlights.', then:'Read the top. How the bottom is turned doesn\'t matter, so ignore it.',
    pic:[2, ['X','X','X','X'], ['X','X','F','F'], ['X','X','R','R']], vs:[['EG-1:','only one side of the bottom has headlights.'],['EG-2:','no side of the bottom has headlights.']]},
  'EG-1':{spot:'The bottom face is white, but exactly one side of the bottom layer shows headlights (the bar).', then:'Read the top the same way as CLL. Then turn the bottom (D) so the bar is on the back before the algorithm. U 2 is the one exception: its bar goes on the right.',
    pic:[2, ['X','X','X','X'], ['X','X','F','F'], ['X','X','B','R']], vs:[['CLL:','every side of the bottom has headlights.'],['EG-2:','no side of the bottom has headlights.']]},
  'Ortega':{spot:'Solve the bottom face (any order), orient the top with an OLL, then fix both layers at once with a PBL.', then:'Only 12 algorithms, so it\'s a good first method before CLL and EG.',
    pic:[2, ['U','U','U','U'], ['L','F','X','X'], ['B','R','X','X']], vs:[['CLL and EG:','one alg does the whole top, but the bottom face has to be done first.']]},
  'EG-2':{spot:'The bottom face is white, but no side of the bottom layer shows headlights.', then:'Read the top the same way as CLL. How the bottom is turned doesn\'t matter for these algorithms.',
    pic:[2, ['X','X','X','X'], ['X','X','F','B'], ['X','X','R','L']], vs:[['CLL:','every side of the bottom has headlights.'],['EG-1:','exactly one side has them.']]}};
const OPP = {F:'B',B:'F',R:'L',L:'R',U:'D',D:'U'};
// recolor so the piece in the down-back-left slot reads as white/blue/orange (a whole-cube relabel)
const recolor = s => { const sl=Cube.SLOTS[7], map={}; sl.forEach(i=>{ map[s[i]]=Cube.ST[i].f; }); for (const c of Object.keys(map)) map[OPP[c]]=OPP[map[c]]; return s.map(c=>map[c]); };
const ID = Cube.ST.map((_,i)=>i);
const VIEWS=[]; for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++){ const q=['y '.repeat(a),'U '.repeat(b),'D '.repeat(c)].join('').trim(); VIEWS.push(q?Cube.apply(ID,q):ID); }
const H1=[]; for(let i=0;i<4;i++)for(let j=0;j<4;j++){ const q=('U '.repeat(i)+'D '.repeat(j)).trim(); H1.push(q?Cube.apply(ID,q):ID); }
const COLOF = ID.map(i=>Cube.ST[i].f);
const toLabels = s => { const {cp,co}=Cube.toCubies(s), L=new Array(24); Cube.SLOTS.forEach((sl,j)=>{ for(let k=0;k<3;k++) L[sl[(co[j]+k)%3]]=Cube.SLOTS[cp[j]][k]; }); return L; };
// the smallest recolor(view).join('') over every view (same key as before), but compared sticker by sticker on small numbers,
// stopping as soon as a view is already worse; about 10x faster, and it's run for every case while the page warms up
const caseKey = (() => { const F = Cube.FACES, FI = {}; F.forEach((f,i)=>{ FI[f]=i; });
  const CI = COLOF.map(c=>FI[c]), OI = F.map(f=>FI[OPP[f]]), SL7 = Cube.SLOTS[7], T7 = SL7.map(i=>FI[Cube.ST[i].f]), CODE = F.map(f=>f.charCodeAt(0));
  const N = COLOF.length, col = new Int8Array(N), map = new Int8Array(6), best = new Int8Array(N);
  return s => { const Lg = toLabels(s); let have = false;
    for (const H of H1) for (const P of VIEWS){
      for (let i=0;i<N;i++) col[i] = CI[H[Lg[P[i]]]];
      map.fill(-1); for (let k=0;k<3;k++) map[col[SL7[k]]] = T7[k]; for (let k=0;k<3;k++){ const c = col[SL7[k]]; map[OI[c]] = OI[map[c]]; }
      if (!have){ for (let i=0;i<N;i++) best[i] = map[col[i]]; have = true; continue; }
      for (let i=0;i<N;i++){ const a = CODE[map[col[i]]], b = CODE[best[i]]; if (a > b) break; if (a < b){ for (let j=i;j<N;j++) best[j] = map[col[j]]; break; } } }
    let k = ''; for (let i=0;i<N;i++) k += F[best[i]]; return k; }; })();
// cases
{ const per = {}; for (const [g, set, alg, st, alts] of X2_DATA){ const k = g; per[k] = (per[k]||0) + 1; DATA.cases.push([g.replace('+','P').replace('-','M') + '-' + per[k], g, set, alg, st, 'Cube Lab solver', alts.map(a=>[a, st, 'Cube Lab solver'])]); } }
const CASES = DATA.cases.map(([id,g,set,alg,st,src,alts])=>({id,g,set,alg,state:st.split(''),src:(g==='CLL'&&set==='O')?'Standard (J and Y perm style)':src,alts:alts.map(([a,s,sr])=>({alg:a,state:s.split(''),src:sr}))}));
CASES.forEach((c,i)=>{ const su=(DATA.setups||[])[i]; if(su){ c.setup=su[0]; c.alts.forEach((a,j)=>{ a.setup=su[1][j]; }); } });
// LEG-1: the set is the top's shape, found by which OLL alg (after a top turn) makes the top yellow
CASES.forEach(c=>{ if (c.set!=='?') return; const ori = s => [0,12].every(b=>s[b]===s[b+1]&&s[b]===s[b+2]&&s[b]===s[b+3]);
  if (ori(c.state)) { c.set = 'O'; return; } for (const [n, a] of [['Sune',"R U R' U R U2 R'"],['Anti-Sune',"R U2 R' U' R U' R'"],['H',"R2 U2 R U2 R2"],['Pi',"R U2 R2 U' R2 U' R2 U2 R"],['U',"F R U R' U' F'"],['T',"R U R' U' R' F R F'"],['L',"F R U' R' U' R U R' F'"]])
    if (['','U','U2',"U'"].some(u => ori(Cube.apply(c.state, (u+' '+a).trim())))) { c.set = n; return; } c.set = 'O'; });
{ const i0 = CASES.findIndex(c=>c.g==='LEG-1'); if (i0 >= 0){ const leg = CASES.splice(i0).sort((a, b) => SETS.indexOf(a.set) - SETS.indexOf(b.set)); CASES.push(...leg); } }
CASES.forEach(c=>{ if (c.g==='TCLL+' || c.g==='TCLL-') c.tip = `${SET_NAME[c.set]} on top; the twisted bottom corner's white faces ${c.g==='TCLL+' ? 'front' : 'right'}`; else if (c.g==='LEG-1') c.tip = 'Bottom bar on the left, the two right corners swapped'; });
const per={}; CASES.forEach(c=>{ const k=c.g+c.set; per[k]=(per[k]||0)+1; c.n=per[k];
  c.name = (SET_NAME[c.set]||c.set)+' '+c.n;
  if (c.set==='O' && c.g!=='LEG-1'){ const bars=[[4,5],[8,9],[20,21],[16,17]].filter(([a,b])=>c.state[a]===c.state[b]).length; c.name = bars?'Adjacent swap':'Diagonal swap'; }
  c.full = c.g+' '+c.name; });
const OLL=[['Sune',"R U R' U R U2 R'"],['Anti-Sune',"R U2 R' U' R U' R'"],['H',"R2 U2 R U2 R2"],['Pi',"R U2 R2 U' R2 U' R2 U2 R"],['U',"F R U R' U' F'"],['T',"R U R' U' R' F R F'"],['L',"F R U' R' U' R U R' F'"]];
const PBL=[['Adjacent swap on top',"R U2 R' U' R U2 L' U R' U' L",'Bar (headlights) on the left side.'],['Diagonal swap on top',"F R U' R' U' R U R' F' R U R' U' R' F R F'",'No headlights on top.'],['Adjacent / adjacent',"R2 U' B2 U2 R2 U' R2",'Line up both bars in front, as shown.'],['Diagonal / diagonal',"R2 F2 R2",'Shortest PBL.'],['Adjacent top / diagonal bottom',"R U' R F2 R' U R'",'Top bar in front, as shown.']];
// Ortega: 7 OLL cases (orient the top) and 5 PBL cases (permute both layers), as full cases
const PBL_TIP = ['Bar (headlights) on the left, bottom solved.','No headlights on top, bottom solved.','Bars on both layers. Line them up in front.','No headlights on either layer.','Bar on top in front, no bar on the bottom.'];
OLL.forEach(([n,a],i)=>{ CASES.push({id:'ORT-OLL-'+(i+1), g:'Ortega', set:'OLL', alg:a, state:Cube.apply(S0,Cube.invert(a)), src:'Standard', alts:[], name:n, full:'OLL '+n, n:i+1, tip:SET_INFO[n]?SET_INFO[n].spot:''}); });
PBL.forEach(([n,a],i)=>{ CASES.push({id:'ORT-PBL-'+(i+1), g:'Ortega', set:'PBL', alg:a, state:Cube.apply(S0,Cube.invert(a)), src:'Standard', alts:[], name:n, full:'PBL '+n, n:i+1, tip:PBL_TIP[i]}); });
const LL_GROUPS = ['CLL','EG-1','EG-2'], isLL = c => LL_GROUPS.includes(c.g), LL_CASES = CASES.filter(isLL);
// extra sets only show when they're on in Settings; progress on them is kept either way
const ALL_CASES2 = CASES.slice(), ALL_GROUPS2 = GROUPS.slice();
const g2On = g => g==='TCLL+' || g==='TCLL-' ? !!D.prefs.tcll : g==='LEG-1' ? !!D.prefs.leg : true;
function apply2(){ CASES.length = 0; ALL_CASES2.forEach(c=>{ if (g2On(c.g)) CASES.push(c); }); GROUPS.length = 0; ALL_GROUPS2.forEach(g=>{ if (g2On(g)) GROUPS.push(g); }); }
const ORT_SETS = ['OLL','PBL'], TC_SETS = ['T0','T1','T2','T3'], setKind = s => ORT_SETS.includes(s) ? 'ort' : TC_SETS.includes(s) ? 'tc' : 'll';
const BYID = Object.fromEntries(CASES.map(c=>[c.id,c]));
let KEY2ID=null; const KEYPART={}; let keyI=0;
const keyMap = () => { if (KEY2ID) return KEY2ID; for (; keyI<LL_CASES.length; keyI++){ const c=LL_CASES[keyI]; KEYPART[caseKey(c.state)]=c.id; } return KEY2ID = KEYPART; };
// warm it a few cases at a time when the page is idle
function warmKeys(){ if (KEY2ID) return; const t0=performance.now(); while (keyI<LL_CASES.length && performance.now()-t0<12){ const c=LL_CASES[keyI++]; KEYPART[caseKey(c.state)]=c.id; } if (keyI>=LL_CASES.length) KEY2ID=KEYPART; else setTimeout(warmKeys, 30); }
