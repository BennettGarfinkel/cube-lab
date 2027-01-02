// ---- telling ZBLL cases apart: a Spot it line no other case in the set shares, and the cases that look most alike ----
const ZBL = (() => {
  const SIDES = ['F','R','L','B'].flatMap(f => [0,1,2].map(k => Cube.FACES.indexOf(f)*9 + k)), TOPS = [0,2,6,8], OPP = {F:'B', B:'F', R:'L', L:'R'}, NEXT = {F:'R', R:'B', B:'L', L:'F'};
  const face = i => Cube.FACES[Math.floor(i/9)], isC = i => i%9 !== 1, WORD = {F:'front', R:'right', L:'left', B:'back'}, AT = {F:'In front', R:'On the right', L:'On the left', B:'At the back'};
  const ENDS = {F:['left','right'], R:['front','back'], B:['right','left'], L:['back','front']};   // a side's first and last sticker, by where they are on the cube
  const end = i => ENDS[face(i)][i%9 === 2 ? 1 : 0], cap = t => t[0].toUpperCase() + t.slice(1);
  const rel = (s, i, j) => s[i] === 'U' || s[j] === 'U' ? null : s[i] === s[j] ? 0 : OPP[s[i]] === s[j] ? 1 : 2;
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
  // H looks the same from the front and the back, so its cases can be met either way around
  const turn = s => Cube.apply(s, 'U2'), views = c => c.set === 'ZBLL H' ? [c.state, turn(c.state)] : [c.state];
  const SETS = {}, setOf = name => SETS[name] = SETS[name] || ALL_CASES.filter(c => c.g === 'ZBLL' && c.set === name).flatMap(c => views(c).map((s, v) => ({c, s, v, base:base(s)})));
  function tip(c){ const s = c.state, b = base(s); let left = setOf(c.set).filter(x => x.c !== c && x.base === b).map(x => x.s); if (!left.length) return b;
    const facts = PAIRS.map(p => ({p, r:rel(s, p.i, p.j)})).filter(x => x.r !== null).map(x => ({...x, n:costOf(x.p, x.r), out:left.map(o => rel(o, x.p.i, x.p.j) !== x.r)})).filter(x => x.out.some(Boolean)).sort((x, y) => x.n - y.n);
    let best = null; const all = l => left.every((_, k) => l.some(f => f.out[k])), cost = l => l.reduce((t, f) => t + f.n + 2, 0), take = l => { if (all(l) && (!best || cost(l) < cost(best))) best = l; };
    facts.forEach((f, i) => { take([f]); for (let j=i+1;j<facts.length;j++) take([f, facts[j]]); });
    if (!best){ best = []; while (!all(best)){ const open = left.map((_, k) => k).filter(k => !best.some(f => f.out[k])), f = facts.filter(f => !best.includes(f)).map(f => ({f, v:open.filter(k => f.out[k]).length/(f.n + 2)})).sort((x, y) => y.v - x.v)[0]; if (!f || !f.v) break; best.push(f.f); } }
    return [b, ...best.map(f => say(s, f.p))].join(' · '); }
  // the closest cases: turn the colors of the other one until the fewest stickers differ, then name the easiest difference
  const SEEN = {};
  function alike(c){ if (SEEN[c.id]) return SEEN[c.id]; const s = c.state, b = base(s), by = new Map(), at = [...SIDES, ...TOPS];
    for (const o of setOf(c.set)){ if (o.c === c) continue; let m = {U:'U', D:'D', F:'F', R:'R', B:'B', L:'L'}; for (let k=0;k<4;k++){ const d = at.filter(i => m[o.s[i]] !== s[i]), n = d.length + (o.base === b ? -.5 : 0), was = by.get(o.c); if (!was || n < was.n) by.set(o.c, {c:o.c, s:o.s, v:o.v, map:m, diff:d, n}); m = Object.fromEntries(Object.entries(m).map(([x, y]) => [x, NEXT[y] || y])); } }
    const l = [...by.values()].sort((x, y) => x.n - y.n || x.diff.filter(i => 'LB'.includes(face(i))).length - y.diff.filter(i => 'LB'.includes(face(i))).length).slice(0, 3);
    for (const x of l){ const p = PAIRS.filter(p => { const a = rel(s, p.i, p.j), o = rel(x.s, p.i, p.j); return a !== null && o !== null && a !== o; }).sort((p, q) => costOf(p, rel(s, p.i, p.j)) + costOf(p, rel(x.s, p.i, p.j)) - costOf(q, rel(s, q.i, q.j)) - costOf(q, rel(x.s, q.i, q.j)))[0]; x.here = p ? say(s, p) : ''; x.there = p ? say(x.s, p) : ''; }
    return SEEN[c.id] = l; }
  function html(c){ if (c.g !== 'ZBLL') return ''; const l = alike(c); if (!l.length) return '';
    return `<div class="setgroup zblike"><span class="glabel">Looks like</span><span class="stats">The cases easiest to mix up with this one. Circles mark the stickers that differ.</span>${l.map(x => `<div class="zbrow"><figure>${topSVG(c, c.state, {ring:x.diff})}<figcaption>${esc(c.name)}</figcaption></figure><a href="#case-${x.c.id}"><figure>${topSVG(x.c, x.s, {cmap:x.map, ring:x.diff})}<figcaption>${esc(x.c.name)} ›</figcaption></figure></a><div><p><b>${esc(c.name)}</b> ${esc(x.here)}.</p><p><b>${esc(x.c.name)}</b> ${esc(x.there)}.${x.v ? ' (Shown turned halfway around.)' : ''}</p></div></div>`).join('')}</div>`; }
  return {tip, alike, html, base, setOf, rel, say, PAIRS, SIDES}; })();
