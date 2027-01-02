// ---- last layer cases by their side colors (ZBLL, COLL, PLL): a Spot it line no other case in the set shares, the cases that look most alike, and what each case is ----
const ZBL = (() => {
  const SIDES = ['F','R','L','B'].flatMap(f => [0,1,2].map(k => Cube.FACES.indexOf(f)*9 + k)), TOPS = [0,2,6,8], OPP = {F:'B', B:'F', R:'L', L:'R'}, NEXT = {F:'R', R:'B', B:'L', L:'F'};
  const face = i => Cube.FACES[Math.floor(i/9)], isC = i => i%9 !== 1, WORD = {F:'front', R:'right', L:'left', B:'back'}, AT = {F:'In front', R:'On the right', L:'On the left', B:'At the back'};
  const ENDS = {F:['left','right'], R:['front','back'], B:['right','left'], L:['back','front']};   // a side's first and last sticker, by where they are on the cube
  const end = i => ENDS[face(i)][i%9 === 2 ? 1 : 0], cap = t => t[0].toUpperCase() + t.slice(1);
  const rel = (s, i, j) => isUD(s[i]) || isUD(s[j]) ? null : s[i] === s[j] ? 0 : OPP[s[i]] === s[j] ? 1 : 2;
  // which two stickers to compare: the front and right are in view, edges are easier to find than corners, and matching or opposite colors are easier to see than neighbors
  const PAIRS = []; SIDES.forEach((i, a) => SIDES.forEach((j, b) => { if (b <= a) return; const f = [face(i), face(j)], same = f[0] === f[1]; PAIRS.push({i, j, cost:(same ? 0 : 1.2) + f.reduce((t, x) => t + ({F:0, R:.2, L:1, B:1.4})[x], 0)*(same ? .5 : 1) + (same ? 0 : (isC(i) + isC(j))*.7)}); }));
  const costOf = (p, r) => p.cost + (r === 2 ? 1.6 : 0);
  // a corner with both sides showing needs its side named
  const spotName = (s, i) => { if (!isC(i)) return `the ${WORD[face(i)]} edge`; const l = PIECE[i].filter(x => x > 8), a = [WORD[face(i)], end(i)].sort((x, y) => (y === 'front' || y === 'back') - (x === 'front' || x === 'back')).join('-'); return `the ${a} corner` + (l.every(x => s[x] !== 'U') ? `'s ${WORD[face(i)]} side` : ''); };
  function say(s, p){ const r = rel(s, p.i, p.j), f = face(p.i), W = r === 1 ? 'opposite colors' : 'different, but not opposite';
    if (f === face(p.j)){ if (isC(p.i) && isC(p.j)) return `${AT[f]}, the two corners ${r ? 'are ' + W : 'match'}`; const c = isC(p.i) ? p.i : p.j; return `${AT[f]}, the edge ${r ? `and the ${end(c)} corner are ${W}` : `matches the ${end(c)} corner`}`; }
    if (!isC(p.i) && !isC(p.j)) return `The ${WORD[f]} and ${WORD[face(p.j)]} edges are ${W}`;
    const [a, b] = isC(p.i) && !isC(p.j) ? [p.j, p.i] : [p.i, p.j]; return cap(r ? `${spotName(s, a)} and ${spotName(s, b)} are ${W}` : `${spotName(s, a)} matches ${spotName(s, b)}`); }
  // a bar says "solved bar" when it happens to sit on its own center, which changes with every U turn, so here it's only a bar
  const plain = s => pllTip(s.map((v, i) => i%9 === 4 && i > 8 ? 'X' : v)), base = s => { const up = TOPS.filter(i => s[i] === 'U').length; return `${up} yellow corner${up === 1 ? '' : 's'} up · ${plain(s)}`; };
  // COLL leaves the edges for later, so only its corners count
  const noE = c => c.g === 'COLL', lights = s => { const l = ['F','R','B','L'].filter(f => { const r = Cube.FACES.indexOf(f)*9; return s[r] !== 'U' && s[r] === s[r+2]; }).map(f => AT[f].toLowerCase()); return l.length === 4 ? 'Headlights on every side' : l.length ? 'Headlights ' + l.join(' and ') : 'No headlights'; };
  const baseOf = (c, s) => noE(c) ? base(s).split(' · ')[0] + ' · ' + lights(s) : c.g === 'ZBLL' ? base(s) : plain(s);
  // cases that can be met from more than one side: H looks the same from the front and back, and with all of the top yellow any side will do
  const isP = c => c.g === 'PLL' || c.set === 'Permute edges', turned = (s, l) => l.map(a => a ? Cube.apply(s, a) : s), views = c => isP(c) ? turned(c.state, ['', 'U', 'U2', "U'"]) : / H$/.test(c.set) ? turned(c.state, ['', 'U2']) : [c.state];
  const SETS = {}, keyOf = c => c.g === 'PLL' ? 'PLL' : c.set, setOf = c => { const k = keyOf(c); return SETS[k] = SETS[k] || ALL_CASES.filter(x => x.g === c.g && keyOf(x) === k).flatMap(x => views(x).map((s, v) => ({c:x, s, v, base:baseOf(x, s)}))); };
  const same = (a, b) => a === b || (a.g === b.g && a.name === b.name && a.set === b.set);
  // the clues that tell state s from each of left. skip: leave the edges out
  function facts(s, left, skip){ if (!left.length) return [];
    const facts = PAIRS.filter(p => !skip || (isC(p.i) && isC(p.j))).map(p => ({p, r:rel(s, p.i, p.j)})).filter(x => x.r !== null).map(x => ({...x, n:costOf(x.p, x.r), out:left.map(o => rel(o, x.p.i, x.p.j) !== x.r)})).filter(x => x.out.some(Boolean)).sort((x, y) => x.n - y.n);
    let best = null; const all = l => left.every((_, k) => l.some(f => f.out[k])), cost = l => l.reduce((t, f) => t + f.n + 2, 0), take = l => { if (all(l) && (!best || cost(l) < cost(best))) best = l; };
    facts.forEach((f, i) => { take([f]); for (let j=i+1;j<facts.length;j++) take([f, facts[j]]); });
    if (!best){ best = []; while (!all(best)){ const open = left.map((_, k) => k).filter(k => !best.some(f => f.out[k])), f = facts.filter(f => !best.includes(f)).map(f => ({f, v:open.filter(k => f.out[k]).length/(f.n + 2)})).sort((x, y) => y.v - x.v)[0]; if (!f || !f.v) break; best.push(f.f); } }
    return best.map(f => say(s, f.p)); }
  // shown: the words to start with, if they aren't the plain ones
  const tip = (c, shown) => { const s = c.state, b = baseOf(c, s); return [shown || b, ...facts(s, setOf(c).filter(x => !same(x.c, c) && x.base === b).map(x => x.s), noE(c))].join(' · '); };
  // the same for a list of states that aren't 3x3 cases (PLL parity), each met from any side
  const among = (s, others) => { const b = plain(s); return [b, ...facts(s, others.flatMap(o => turned(o, ['', 'U', 'U2', "U'"])).filter(o => plain(o) === b))].join(' · '); };
  // only cases with the same pattern at a glance count: the same headlights, blocks and yellow corners, from some side. Of those,
  // the closest: turn the colors of the other one until the fewest stickers differ, then name the easiest difference
  const SEEN = {};
  function alike(c){ if (SEEN[c.id]) return SEEN[c.id]; const s = c.state, b = baseOf(c, s), by = new Map(), at = [...SIDES.filter(i => !noE(c) || isC(i)), ...TOPS];
    for (const o of setOf(c)){ if (same(o.c, c) || o.base !== b) continue; let m = {U:'U', D:'D', F:'F', R:'R', B:'B', L:'L'}; for (let k=0;k<4;k++){ const d = at.filter(i => m[o.s[i]] !== s[i]), n = d.length, was = by.get(o.c); if (!was || n < was.n) by.set(o.c, {c:o.c, s:o.s, v:o.v, map:m, diff:d, n}); m = Object.fromEntries(Object.entries(m).map(([x, y]) => [x, NEXT[y] || y])); } }
    const l = [...by.values()].sort((x, y) => x.n - y.n || x.diff.filter(i => 'LB'.includes(face(i))).length - y.diff.filter(i => 'LB'.includes(face(i))).length).slice(0, 3);
    for (const x of l){ const p = PAIRS.filter(p => !noE(c) || (isC(p.i) && isC(p.j))).filter(p => { const a = rel(s, p.i, p.j), o = rel(x.s, p.i, p.j); return a !== null && o !== null && a !== o; }).sort((p, q) => costOf(p, rel(s, p.i, p.j)) + costOf(p, rel(x.s, p.i, p.j)) - costOf(q, rel(s, q.i, q.j)) - costOf(q, rel(x.s, q.i, q.j)))[0]; x.here = p ? say(s, p) : ''; x.there = p ? say(x.s, p) : ''; }
    return SEEN[c.id] = l; }
  const nameIn = c => c.g === 'PLL' ? c.full : c.name;
  function html(c){ if (!['ZBLL','COLL','PLL'].includes(c.g)) return ''; const l = alike(c); if (!l.length) return ''; const o = {arrows:[], ...(noE(c) ? {mode:'coll'} : {})};
    return `<div class="setgroup zblike"><span class="glabel">Looks like</span><span class="stats">${l.length > 1 ? 'These have' : 'This one has'} the same pattern at a glance. Circles mark the stickers that differ.</span>${l.map(x => `<div class="zbrow"><figure>${topSVG(c, c.state, {...o, ring:x.diff})}<figcaption>${esc(nameIn(c))}</figcaption></figure><a href="#case-${x.c.id}"><figure>${topSVG(x.c, x.s, {...o, cmap:x.map, ring:x.diff})}<figcaption>${esc(nameIn(x.c))} ›</figcaption></figure></a><div><p><b>${esc(nameIn(c))}</b> ${esc(x.here)}.</p><p><b>${esc(nameIn(x.c))}</b> ${esc(x.there)}.${x.v ? ' (Shown with the top turned.)' : ''}</p></div></div>`).join('')}</div>`; }
  // About this case, for every kind of last layer case
  const ABOUT = {ZBLL:'all', PLL:'all', TTLL:'', COLL:'none', CMLL:'none'}, sidesOf = s => Object.fromEntries(['F','R','B','L'].map(f => [f, [0,1,2].map(k => s[Cube.FACES.indexOf(f)*9 + k])]));
  function about(c){ const s = c.state, sides = sidesOf(s), eo = c.g === 'OLL' || (c.g === '2-look' && /^Orient/.test(c.set));
    if (eo) return CaseAbout.oll({sides, up:{FR:s[8] === 'U', FL:s[6] === 'U', BL:s[0] === 'U', BR:s[2] === 'U', F:s[7] === 'U', R:s[5] === 'U', L:s[3] === 'U', B:s[1] === 'U'}});
    const edges = c.set === 'Permute edges' ? 'all' : ABOUT[c.g]; if (!edges) return '';
    return CaseAbout.html({sides, top:{FR:s[8], FL:s[6], BL:s[0], BR:s[2]}, edges}, {more:c.g === 'COLL' ? [['After it', 'the top is all yellow and the corners are done. What\'s left is a U perm, H perm, Z perm or nothing']] : []}); }
  return {tip, among, facts, alike, html, about, plain}; })();
CubeLab.sideTip = ZBL.among;
// for the 2x2's extra sets: the same clues from corners alone
CubeLab.cornerClues = (s, others) => ZBL.facts(s, others, true);
