// ---- About this case: a last layer case in words. What shows on each side, and what has to move ----
// v: {sides:{F:[left, edge, right], ...} as seen from that side, top:{FR, FL, BL, BR}, edges}. Colors are the side they belong on (F R B L), or U for the top color.
// edges: 'all' (they matter), 'none' (this step leaves them for later, or there are none). more: [heading, text] lines for the end
const CaseAbout = (() => {
  const OPP = {F:'B', B:'F', R:'L', L:'R'}, WORD = {F:'front', R:'right', L:'left', B:'back'}, ENDS = {F:['left','right'], R:['front','back'], B:['right','left'], L:['back','front']}, RING = ['F','L','B','R'];
  const CORN = [['FR','F',2,'R',0], ['FL','L',2,'F',0], ['BL','B',2,'L',0], ['BR','R',2,'B',0]], CN = {FR:'front-right', FL:'front-left', BL:'back-left', BR:'back-right'};   // clockwise from above: name, one side and its sticker, the other
  const list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length-1], cap = t => t[0].toUpperCase() + t.slice(1);
  function side(r, f, edges, yel){ const [a, e, b] = r, [A, B] = ENDS[f], ya = a === 'U', yb = b === 'U';
    if (!edges) return ya && yb ? `${yel} on both corners` : ya || yb ? `${yel} on the ${ya ? A : B} corner` : a === b ? 'headlights (the corners match)' : OPP[a] === b ? 'corners in opposite colors' : 'neighboring colors';
    const how = (x, y) => x === y ? 'matches' : OPP[x] === y ? 'is the opposite of' : 'is a neighboring color of';
    if (ya && yb) return `${yel} on both corners`;
    if (ya || yb) return `${yel} on the ${ya ? A : B} corner, and the edge ${how(e, ya ? b : a)} the ${ya ? B : A} corner`;
    if (a === b) return e === a ? 'a full bar' : `headlights, with ${OPP[a] === e ? 'the opposite color' : 'a neighboring color'} between them`;
    if (e === a || e === b) return `a block of two with the ${e === a ? A : B} corner, and the other corner is ${OPP[a] === b ? 'the opposite color' : 'a neighboring color'}`;
    return OPP[a] === b ? 'three colors, and the corners are opposites' : `three colors, and the edge is the opposite of the ${OPP[e] === a ? A : B} corner`; }
  // where each piece goes, once the top is turned so the fewest are out of place. Corners first: in order, two neighbors swapped, or two across from each other swapped
  function moves(v){ const two = CORN.map(([n, f, i, g, j]) => [v.top[n], v.sides[f][i], v.sides[g][j]].filter(x => x !== 'U').sort().join('')), home = CORN.map(([n]) => n.split('').sort().join('')), cp = two.map(x => home.indexOf(x)); if (cp.includes(-1)) return null;
    const ep = v.edges === 'all' ? RING.map((f, i) => ({f, to:RING.indexOf(v.sides[f][1])})) : null; if (ep && ep.some(x => x.to < 0)) return null;   // RING[i] is the edge after corner i
    let best = null; for (let k=0;k<4;k++){ const c = cp.map((x, i) => (x - i + k + 8) % 4), cw = c.map((d, i) => d ? i : -1).filter(i => i >= 0), e = ep ? ep.map((x, i) => (x.to - i + k + 8) % 4) : [], ew = e.map((d, i) => d ? i : -1).filter(i => i >= 0); const n = (cw.length + ew.length)*10 + cw.length; if (!best || n < best.n) best = {n, c, cw, ew, e}; }
    if (!best) return null; const {cw, ew, e} = best, nm = i => CN[CORN[i][0]], near = cw.length === 2 && (cw[1] - cw[0]) % 2 === 1, sideOf = () => WORD[CORN[cw[0]][0].split('').find(x => CORN[cw[1]][0].includes(x))];
    const cyc = (l, W, step) => { const seen = new Set(), parts = []; for (const i of l){ if (seen.has(i)) continue; const r = [i]; seen.add(i); let j = (i + step[i]) % 4; while (j !== i){ r.push(j); seen.add(j); j = (j + step[j]) % 4; } parts.push(r.length === 2 ? `swap ${W(r[0])} and ${W(r[1])}` : r.map((x, q) => `${W(x)} to ${W(r[(q+1) % r.length])}`).join(', ')); } return parts.join(', and '); };
    const ct = cw.length > 2 ? cyc(cw, nm, best.c) : !cw.length ? 'already in the right order' : near ? `swap the two ${sideOf() === 'front' ? 'in front' : sideOf() === 'back' ? 'at the back' : 'on the ' + sideOf()}` : `swap ${nm(cw[0])} and ${nm(cw[1])}, across from each other`;
    const et = !ep ? null : !ew.length ? 'already in the right order' : cyc(ew, i => WORD[RING[i]], e);
    return {c:ct, e:et, cw, ew}; }
  function yellow(v, yel){ const off = CORN.filter(([n]) => v.top[n] !== 'U'), up = CORN.filter(([n]) => v.top[n] === 'U').map(x => CN[x[0]]); if (!off.length) return '';
    const at = ([n, f, i, g, j]) => { const s = v.sides[f][i] === 'U' ? f : v.sides[g][j] === 'U' ? g : ''; return s && `at the ${CN[n]} it faces ${WORD[s]}`; };
    return `${up.length ? `on top at the ${list(up)}` : 'not on top of any corner'}. ${cap(list(off.map(at)))}`; }
  const rows = l => `<dl class="about">${l.filter(x => x && x[1]).map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(cap(b))}.</dd></div>`).join('')}</dl>`;
  const box = (l, note) => `<div class="setgroup aboutbox"><span class="glabel">About this case</span>${rows(l)}${note ? `<p class="stats">${esc(note)}</p>` : ''}</div>`;
  function html(v, o = {}){ const yel = o.top || 'yellow', all = v.edges === 'all', m = moves(v), y = yellow(v, yel);
    const L = ['F','R','B','L'].map(f => [cap(WORD[f]), side(v.sides[f], f, all, yel)]), near = L.some(x => x[1].includes('neighboring')) ? ' Neighboring colors are different but not opposite, like red and green.' : '';
    return box([y && [cap(yel), y], ...L, m && ['Corners', m.c], m && m.e && ['Edges', m.e], ...(o.more || [])], m ? `${v.edges === 'none' ? 'Corners says' : 'Corners and edges say'} what the alg moves${o.note === ' ' ? ' on top' : ''}. ${all ? 'A turn of the top may be left at the end.' : o.note || 'The edges come later, so they don\'t matter here.'}${near}` : near.trim()); }
  // OLL: only where the top color is
  function oll(v, o = {}){ const yel = o.top || 'yellow', E = ['B','R','F','L'].filter(f => v.up[f]), C = ['BL','BR','FR','FL'].filter(n => v.up[n]), line = f => { const on = v.sides[f].map(x => x === 'U'), [A, B] = ENDS[f], k = on.join(); return {'true,true,true':`${yel} all the way across`, 'true,true,false':`${yel} on the edge and the ${A} corner`, 'false,true,true':`${yel} on the edge and the ${B} corner`, 'true,false,true':`${yel} on both corners`, 'true,false,false':`${yel} on the ${A} corner`, 'false,false,true':`${yel} on the ${B} corner`, 'false,true,false':`${yel} on the edge only`}[k] || `no ${yel}`; };
    return box([['Edges up', E.length === 4 ? 'all four' : !E.length ? 'none' : list(E.map(f => WORD[f]))], ['Corners up', C.length === 4 ? 'all four' : !C.length ? 'none' : list(C.map(n => CN[n]))], ...['F','R','B','L'].map(f => [cap(WORD[f]), line(f)])]); }
  return {html, oll, moves, side, box, cap, list}; })();
