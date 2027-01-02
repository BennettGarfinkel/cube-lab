// color neutral: the 24 ways to hold the cube, each as a map from face label to the color you see there
const CNAME = {U:'yellow', D:'white', F:'green', B:'blue', R:'orange', L:'red'};
const CN_MAPS = Cube.ROTS.map(r=>{ const t = Cube.apply(S0, r), m = {}; HOME.forEach((f,i)=>{ m[f] = t[i*9+4]; }); m.X = 'X'; return m; });
const Y_MAPS = CN_MAPS.filter(m=>m.U==='U');
const cnOn = () => !!D.prefs.cn;
const pickMap = () => pickOne(cnOn() ? CN_MAPS : Y_MAPS);

// ---- "Spot it" lines, read straight off each case's starting position ----
const SIDE = [['left',4],['front',2],['right',1],['back',5]];
function pllTip(s){ const parts = {}; for (const [n,f] of SIDE){ const r=[0,1,2].map(k=>s[f*9+k]);
    const k = r[0]===r[1]&&r[1]===r[2] ? (r[0]===s[f*9+4] ? 'solved bar' : 'bar') : r[0]===r[2] ? 'headlights' : r[0]===r[1]||r[1]===r[2] ? 'two-color block' : ''; if (k) (parts[k]=parts[k]||[]).push(n); }
  const order = ['solved bar','bar','headlights','two-color block'], cap = t => t[0].toUpperCase()+t.slice(1);
  const out = order.filter(k=>parts[k]).map(k=>{ const p=parts[k]; return cap(k)+(p.length===4?' on every side':p.length===1?' '+(p[0]==='front'||p[0]==='back'?'at the ':'on the ')+p[0]:' on the '+p.slice(0,-1).join(', ')+' and '+p[p.length-1]); });
  return out.length ? out.join(' · ') : 'No headlights or blocks on any side'; }
const yTop = s => [0,1,2,3,5,6,7,8].map(i=>s[i]==='U');
function ollTip(s){ const t=yTop(s), e=[1,3,5,7].filter(i=>s[i]==='U').length, c=[0,2,6,8].filter(i=>s[i]==='U').length;
  const eShape = e===4?'all 4 edges':e===0?'no edges':e===2?([1,7].every(i=>s[i]==='U')||[3,5].every(i=>s[i]==='U')?'2 edges in a line':'2 edges in an L'):e+' edges';
  const sideY = SIDE.filter(([n,f])=>[0,1,2].some(k=>s[f*9+k]==='U')).map(([n,f])=>n+' '+[0,1,2].filter(k=>s[f*9+k]==='U').length);
  return `Yellow on top: ${eShape}, ${c} corner${c===1?'':'s'}`+(sideY.length?` · Yellow on the sides: ${sideY.join(', ')}`:''); }
const FACEWORD = {U:'up',R:'right',F:'front',D:'down',L:'left',B:'back'};
function f2lTip(s){ const ci = CF.findIndex(f=>f.map(i=>s[i]).sort().join('')==='DFR'), ei = EF.findIndex(f=>f.map(i=>s[i]).sort().join('')==='FR');
  const wf = Cube.ST[CF[ci].find(i=>s[i]==='D')].f;
  const cs = ci===4 ? (wf==='D' ? 'Corner in the slot, solved' : `Corner in the slot, white facing ${FACEWORD[wf]}`) : `Corner on top (${CNAME_POS[ci].replace(' top','')}), white facing ${FACEWORD[wf]}`;
  const es = ei===8 ? (s[EF[8][0]]==='F' ? 'Edge in the slot, solved' : 'Edge in the slot, flipped') : `Edge on top (${ENAME_POS[ei].replace('top ','')})`;
  return cs+' · '+es; }
// which color the pair's edge shows on top, and whether that matches the corner's top color (only when white isn't up)
function edgeTop(s){ const ei = EF.findIndex(f=>f.map(i=>s[i]).sort().join('')==='FR'); if (ei > 3) return ''; const t = s[EF[ei][0]], ci = CF.findIndex(f=>f.map(i=>s[i]).sort().join('')==='DFR'), up = ci < 4 && s[CF[ci][0]]; return ` · The edge has the ${t==='F' ? 'front' : 'right'} color on top` + (up && up !== 'D' ? (up === t ? ', the same as the corner' : ', different from the corner') : ''); }
// every first two layers piece that isn't home yet (the tricks that place more than one pair, or use another slot)
function loose(s){ const nm = ['front-right','front-left','back-left','back-right'], A = [[29,26,15],[27,44,24],[33,53,42],[35,17,51]], B = [[23,12],[21,41],[50,39],[48,14]], out = [], key = (l, x) => l.map(i=>x[i]).sort().join(''), flat = p => (p < 4 ? CNAME_POS[p].replace(' top','') + ' on top' : `the ${nm[p-4]} slot`);
  const CA = [CF[0], CF[1], CF[2], CF[3], ...A], EA = [EF[0], EF[1], EF[2], EF[3], ...B];
  nm.forEach((n, k)=>{ const c = CA.findIndex(l=>key(l, s)===key(A[k], S0)), e = EA.findIndex(l=>key(l, s)===key(B[k], S0)); if (c >= 0 && !(c===k+4 && A[k].every(i=>s[i]===S0[i]))) out.push(`The ${n} corner is ${c < 4 ? 'at the ' : 'in '}${flat(c)}, white facing ${FACEWORD[Cube.ST[CA[c].find(i=>s[i]==='D')].f]}`);
    if (e >= 0 && !(e===k+4 && B[k].every(i=>s[i]===S0[i]))){ const t = s[EA[e][0]]; out.push(e===k+4 ? `The ${n} edge is flipped in its slot` : e < 4 ? `The ${n} edge is on top (${ENAME_POS[e].replace('top ','')}), ${FACEWORD[t]} color up` : `The ${n} edge is in the ${nm[e-4]} slot, ${FACEWORD[t]} color facing ${FACEWORD[Cube.ST[EA[e][0]].f]}`); } });
  return out.join(' · '); }
// where yellow (or white, for TSLE) faces on each corner on top
const topFacing = (s, isY = v => v==='U') => [1,2,3,0].map(i=>{ const k = CF[i].find(x=>isY(s[x])); if (k === undefined) return ''; const f = Cube.ST[k].f; return `${CNAME_POS[i].replace(' top','')} ${f==='U' ? 'up' : f==='F' ? 'in front' : f==='B' ? 'at the back' : 'on the '+FACEWORD[f]}`; }).filter(Boolean).join(', ');
const SLOTWORD = ['front-right','front-left','back-left','back-right'];
function zfTip(s){ const c = cornerAt(s, 'DFR'), e = edgeAt(s, 'FR'), w = FACEWORD[Cube.ST[CF[c].find(i=>s[i]==='D')].f];
  return (c < 4 ? `Corner on top (${CNAME_POS[c].replace(' top','')})` : c===4 ? 'Corner in the slot' : `Corner in the ${SLOTWORD[c-4]} slot`) + (c===4 && w==='down' ? ', solved' : `, white facing ${w}`)
    + ' · ' + (e < 4 ? `Edge on top (${ENAME_POS[e].replace('top ','')})` : e===8 ? 'Edge in the slot, solved' : `Edge in the ${SLOTWORD[e-8]} slot`); }
// OCLS and CPLS: what the plain insert would leave. TSLE: the edge and the slot corner. TTLL: the white corner and the sides
function lsTip(c){ const s = c.state;
  if (c.g==='TTLL') return `White corner on top (${CNAME_POS[cornerAt(s, 'DFR')].replace(' top','')}) · ` + ZBL.tip(c, pllTip(s));
  if (c.g==='TSLE'){ const e = edgeAt(s, 'FR'), w = FACEWORD[Cube.ST[CF[4].find(i=>isUD(s[i]))].f], n = [0,2,6,8].filter(i=>isUD(s[i])).length; return (e===8 ? 'Edge in the slot, solved' : `Edge on top (${ENAME_POS[e].replace('top ','')})`) + ` · Slot corner facing ${w} · ${n} top corner${n===1?'':'s'} already yellow or white up · Yellow or white: ${topFacing(s, isUD)}`; }
  const zf = BYID['ZZF-'+c.pair], pre = preFor(s, zf.alg, 'zf'), t = pre===null ? null : Cube.apply(Cube.apply(s, pre), zf.alg); let left = '';
  if (t && c.g==='OCLS'){ const o = CASES.find(x=>x.set==='OCLL' && preFor(t, x.alg, 'oll')!==null); left = o ? (o.nick || o.name) : 'an OCLL skip'; }
  if (t && c.g==='CPLS'){ const id = [0,1,2,3].map(i=>[0,1,2,3].find(j=>CF[j].every(k=>CF[i].some(x=>t[x]===S0[k])))), r = id.map(v=>(v-id[0]+4)%4).join(''); left = r==='0123' ? 'the corners in order' : r==='0321' ? 'a diagonal corner swap' : `a neighboring corner swap, with the matching two ${[0,1,2,3].filter(i=>(id[(i+1)%4]-id[i]+4)%4===1).map(i=>['in front','on the left','at the back','on the right'][i])[0] || ''}`; }
  return zfTip(s) + (left ? ` · A plain insert would leave ${left}` : '') + (c.g==='OCLS' ? ` · Yellow: ${topFacing(s)}` : ''); }
// ZBLS: where the pair is, then which edges still need flipping
function zsTip(s){ const at = [0,1,2,3].filter(i=>EF[i].map(x=>s[x]).includes('U')), off = at.filter(i=>s[EF[i][0]]!=='U').map(i=>ENAME_POS[i].replace('top ','')), l = EF[8], slot = l.some(i=>s[i]==='U');
  return f2lTip(s) + ' · ' + (!off.length ? 'Every edge on top is yellow' : off.length===at.length && at.length > 1 ? `All ${at.length} top edges are flipped` : `Flipped on top: ${off.length > 1 ? off.slice(0,-1).join(', ')+' and '+off[off.length-1] : off[0]}`) + (slot ? ` · Edge in the slot has yellow facing ${s[l[0]]==='U' ? FACEWORD[Cube.ST[l[0]].f] : FACEWORD[Cube.ST[l[1]].f]}` : ''); }
// Winter and Summer Variation: where yellow faces on each of the three corners that aren't in the pair
function wvTip(s){ return [0,1,2,3].filter(i=>CF[i].some(x=>s[x]==='U')).map(i=>{ const f = Cube.ST[CF[i].find(x=>s[x]==='U')].f, n = CNAME_POS[i].replace(' top',''); return `${n[0].toUpperCase()+n.slice(1)} corner: yellow ${f==='U' ? 'up' : f==='F' ? 'in front' : f==='B' ? 'at the back' : 'on the '+FACEWORD[f]}`; }).join(' · '); }
function autoTip(c){ const s=c.state; if (c.g==='WV' || c.g==='SV') return wvTip(s); if (c.g==='ZBLS') return zsTip(s); if (isLS(c.g)) return lsTip(c); if (c.g==='ZZ F2L') return zfTip(s); if (c.g==='PLL' || c.set==='Permute edges') return ZBL.tip(c, pllTip(s)); if (c.set==='Permute corners') return pllTip(s).replace(/Two-color block[^·]*·?\s?/,'').trim().replace(/·$/,'') || 'No headlights on any side';
  if (c.g==='F2L') return f2lTip(s) + edgeTop(s);
  if (c.g==='ZBLL' || c.g==='COLL') return ZBL.tip(c);
  return ollTip(s); }
CASES.forEach(c=>{ const side = c.g==='PLL' || c.g==='COLL' || c.set==='Permute edges';   // these compare a case with the rest of its set, so they wait until every case is in
  if (side || c.g==='ZBLL' || c.g==='ZBLS' || isLS(c.g)) Object.defineProperty(c, 'tip', {configurable:true, get(){ const v = (side && c.nick ? c.nick+'. ' : '') + autoTip(c); Object.defineProperty(c, 'tip', {value:v, writable:true}); return v; }});
  else if (c.g==='Adv F2L' && c.tip) c.tip = c.tip.replace(/\.$/, '') + ' · ' + loose(c.state);
  else if (!c.tip) c.tip = (c.nick ? c.nick+'. ' : '') + autoTip(c); });
