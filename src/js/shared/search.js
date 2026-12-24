// moves typed with no spaces (R U R'U', RUR'U') split into single moves; anything else stays as typed so it's still caught as a bad move
/*<moves*/const splitMoves = s => s.split(/\s+/).filter(Boolean).flatMap(t => { const p = t.match(/(?:[RLUDFB]w|[RLUDFBrludfbMESxyz])(?:\d*'?|'\d*)/g); return p && p.join('') === t ? p : [t]; });/*moves>*/
// Learn search, for both puzzles. Moves (R U R' U') are looked for in your alg, in that order. Anything else is matched by name:
// each word has to start a word of the case's name, nickname or set, and numbers have to match exactly, so "t perm" isn't
// every case with a t in it. In a group where a case is called exactly what you typed, only that case shows.
// Returns the ids that match.
const caseSearch = (() => {
  const words = new WeakMap(), MOVE = /^(?:[rludfb]w|[rludfbmesxyz])(?:2'?|'2?)?$/i, low = x => String(x||'').toLowerCase().replace(/’/g, "'"), tight = x => low(x).replace(/[^a-z0-9+]/g, '');
  const split = x => low(x).split(/[^a-z0-9+-]+/).filter(Boolean).flatMap(w => { const t = tight(w), i = w.indexOf('-'); return i > 0 ? [t, tight(w.slice(0, i))] : [t]; }).filter(Boolean);
  const info = (c, label) => { let w = words.get(c); if (!w) words.set(c, w = {own:[...new Set([c.full, c.name, c.nick, c.g].flatMap(split))], set:split(c.set + ' ' + label(c.set)), exact:new Set([c.full, c.name, c.nick].map(tight).filter(Boolean))}); return w; };
  const movesIn = q => { const t = low(q).replace(/[()]/g, ' ').split(/\s+/).filter(Boolean); if (t.length === 1 && !/['2]/.test(t[0])) return null; if (t.some(x => /^f2l/.test(x))) return null;
    const m = t.flatMap(x => MOVE.test(x) ? [x] : /['2]/.test(x) ? splitMoves(x) : [x]); return m.length && m.every(x => MOVE.test(x)) ? m : null; };
  const hit = (w, t) => /^\d+$/.test(t) ? w.own.includes(t) : w.own.some(x => x.startsWith(t)) || (t.length > 2 && w.set.some(x => x.startsWith(t)));
  return (q, list, label, algOf) => { const out = new Set(), mv = movesIn(q);
    if (mv){ const want = ' ' + mv.join(' ') + ' '; for (const c of list) if ((' ' + low(algOf(c)).replace(/[()]/g, ' ').split(/\s+/).join(' ') + ' ').includes(want)) out.add(c.id); if (out.size) return out; }
    const toks = low(q).split(/[^a-z0-9+-]+/).map(tight).filter(Boolean), all = tight(q), by = {}; if (!toks.length) return out;
    for (const c of list){ const w = info(c, label), g = by[c.g] || (by[c.g] = {exact:[], some:[]});
      if (w.exact.has(all)) g.exact.push(c.id);
      else if (toks.every(t => { if (hit(w, t)) return true; const m = t.match(/^([a-z]{1,2})(perms?)$/) || t.match(/^(f2l|[a-z]+)(\d+)$/); return !!m && hit(w, m[1]) && hit(w, m[2].replace(/^perms$/, 'perm')); })) g.some.push(c.id); }
    for (const g of Object.values(by)) for (const id of g.exact.length ? g.exact : g.some) out.add(id);
    return out; };
})();
// text going into HTML: escape it (every puzzle uses these)
