// moves typed with no spaces (R U R'U', RUR'U') split into single moves; anything else stays as typed so it's still caught as a bad move
/*<moves*/const splitMoves = s => s.split(/\s+/).filter(Boolean).flatMap(t => { const p = t.match(/(?:[RLUDFB]w|[RLUDFBrludfbMESxyz])(?:\d*'?|'\d*)/g); return p && p.join('') === t ? p : [t]; });/*moves>*/
// Learn search, for both puzzles. Moves (R U R' U') are looked for in every alg of a case, in that order. Anything else is matched by name:
// each word has to start a word of the case's name, nickname or set, and numbers have to match exactly, so "t perm" isn't
// every case with a t in it. In a group where a case is called exactly what you typed, only that case shows.
// Returns the ids that match, each with the alg the moves were in ([name, moves]; no name when it's the one the card shows).
const caseSearch = (() => {
  const words = new WeakMap(), MOVE = /^(?:[rludfb]w|[rludfbmesxyz])(?:2'?|'2?)?$/i, low = x => String(x||'').toLowerCase().replace(/’/g, "'"), tight = x => low(x).replace(/[^a-z0-9+]/g, '');
  const split = x => low(x).split(/[^a-z0-9+-]+/).filter(Boolean).flatMap(w => { const t = tight(w), i = w.indexOf('-'); return i > 0 ? [t, tight(w.slice(0, i))] : [t]; }).filter(Boolean);
  const info = (c, label) => { let w = words.get(c); if (!w) words.set(c, w = {own:[...new Set([c.full, c.name, c.nick, c.g].flatMap(split))], set:split(c.set + ' ' + label(c.set)), exact:new Set([c.full, c.name, c.nick].map(tight).filter(Boolean))}); return w; };
  const movesIn = q => { const t = low(q).replace(/[()]/g, ' ').split(/\s+/).filter(Boolean); if (t.length === 1 && !/['2]/.test(t[0])) return null; if (t.some(x => /^f2l/.test(x))) return null;
    const m = t.flatMap(x => MOVE.test(x) ? [x] : /['2]/.test(x) ? splitMoves(x) : [x]); return m.length && m.every(x => MOVE.test(x)) ? m : null; };
  const hit = (w, t) => /^\d+$/.test(t) ? w.own.includes(t) : w.own.some(x => x.startsWith(t)) || (t.length > 2 && w.set.some(x => x.startsWith(t)));
  // the first of a case's algs ([name, moves], the one you use first) with these moves in it
  const flat = a => ' ' + low(a).replace(/\s*,\s*/g, ',').replace(/[()]/g, ' ').replace(/\//g, ' / ').trim().split(/\s+/).join(' ') + ' ';
  const algHit = (want, algs) => algs.find(x => flat(x[1]).includes(want));
  // moves -> which cases have them, and in which alg. ids are what you get for a name
  const find = (q, list, label, algs) => { const out = new Map(), mv = movesIn(q);
    if (mv){ const want = ' ' + mv.join(' ') + ' '; for (const c of list) { const h = algHit(want, algs(c)); if (h) out.set(c.id, h); } if (out.size) return out; }
    const toks = low(q).split(/[^a-z0-9+-]+/).map(tight).filter(Boolean), all = tight(q), by = {}; if (!toks.length) return out;
    for (const c of list){ const w = info(c, label), g = by[c.g] || (by[c.g] = {exact:[], some:[]});
      if (w.exact.has(all)) g.exact.push(c.id);
      else if (toks.every(t => { if (hit(w, t)) return true; const m = t.match(/^([a-z]{1,2})(perms?)$/) || t.match(/^(f2l|[a-z]+)(\d+)$/); return !!m && hit(w, m[1]) && hit(w, m[2].replace(/^perms$/, 'perm')); })) g.some.push(c.id); }
    for (const g of Object.values(by)) for (const id of g.exact.length ? g.exact : g.some) out.set(id, null);
    return out; };
  // under a card's alg: the one that matched, when it isn't the one shown
  find.note = h => h && h[0] ? `<span class="apin qhit">${esc(h[0])}: ${esc(h[1])}</span>` : '';
  // the same for the other puzzles, where moves can look like anything (3Rw, BR', DFR2, 3,0), so there's no telling them from a name first
  find.inAlgs = (q, algs) => { const t = flat(q), one = t.trim(); if (one.includes(' ')) return algHit(t, algs) || null; if (!/['2,]/.test(one)) return null; if (one.length < 3) return algHit(t, algs) || null;
    return algHit(t, algs) || algs.find(x => { const a = flat(x[1]).replace(/ /g, ''), at = a.indexOf(one); return at >= 0 && !/['2]/.test(a[at + one.length] || ''); }) || null; };
  return find;
})();
// text going into HTML: escape it (every puzzle uses these)
