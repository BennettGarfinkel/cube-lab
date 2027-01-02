// ---- splits an alg into groups of moves that flow together: (R U R' U') D (R2 U' R U') … ----
// In order: parentheses typed by you, then a split listed by hand (also with a U turn added at either end, or as a piece of a
// longer alg), then these patterns. It only reads the text, so any alg can be split; moves that fit no pattern stay on their own
const AlgGroups = (() => {
  const HAND = new Map();
  const norm = a => String(a).replace(/[()]/g, ' ').trim().replace(/\s+/g, ' ');
  // "(R U) R'" -> [[0, 2]]. null when the parentheses don't pair up
  const read = g => { const r = []; let n = 0, at = -1; for (const x of String(g).match(/[()]|[^\s()]+/g) || []){ if (x === '('){ if (at >= 0) return null; at = n; } else if (x === ')'){ if (at < 0) return null; if (n > at) r.push([at, n]); at = -1; } else n++; } return at >= 0 ? null : r; };
  // 4Lw on a 5x5 and l on a 3x3 are the same turn here, so a big cube's PLLs find the 3x3's splits
  const plain = k => k.replace(/\d*([RLUDFB])w/g, (_, f) => f.toLowerCase());
  const addHand = l => l.forEach(g => HAND.set(plain(norm(g)), read(g)));
  // one move: which layer, how far. r and Rw count as R here, as the same hand does them
  const P = t => { const m = /^((?:\d-)?\d*)([A-Za-z]{1,2}?)(w?)(\d*)('?)(\d*)$/.exec(t); if (!m || /^[xyz]$/.test(m[2])) return null; const n = m[4] || m[6] || '1'; return {f:/^[A-Z]{2}$/.test(m[2]) ? m[2] : m[2].toUpperCase(), raw:m[1] + m[2] + m[3], n, d:n === '2' && !/'/.test(t) ? 0 : m[5] ? -1 : 1, two:n !== '1'}; };
  const back = (a, b) => a.f === b.f && (a.two && b.two ? a.n === b.n : !a.two && !b.two && a.d === -b.d), same = (a, b) => a.f === b.f && a.n === b.n && a.d === b.d;
  const HANDS = {R:1, L:1}, TOP = {U:1, D:1};
  // how well a run of moves works as one group. 0: not a group
  function score(m){ const n = m.length, [a, b, c, d] = m; if (m.some(x => !x)) return 0; const mix = (x, y) => x.raw === y.raw ? 0 : .5;
    if (n === 5){ const s = m.map(x => x.f + (x.n === '1' ? '' : x.n) + (x.d < 0 ? "'" : '')).join(' '); return s === "R' F R2 U' R'" || s === "R' F' R2 U' R'" ? 21 : 0; }
    if (a.f === b.f || b.f === c.f) return 0; const low = b.f === 'D' && !/^[a-z]/.test(b.raw) ? 2.4 : 0;
    if (n === 4){ if (a.f === 'R' && c.f === 'R' && b.f === 'U' && d.f === 'F' && a.d === 1 && b.d === 1 && c.d === -1 && d.d === -1 && !b.two) return 16.6;   // R U R' F', from J and F perms
      if (c.f === d.f || a.f !== c.f || b.f !== d.f || (d.two && !b.two)) return 0; const w = mix(a, c) + mix(b, d), top = TOP[b.f] || TOP[a.f] ? 0 : .3;
      if (back(a, c) && back(b, d)) return (a.two || b.two ? 13 : 17) - w - (TOP[a.f] ? .6 : 0) - (top && a.f === 'F' ? .1 : 0);
      if (TOP[a.f]) return 0;
      if (back(a, c)) return (b.two || d.two ? 12 : 13) - w - top - low;
      if (a.two !== c.two) return (!a.two ? 0 : back(b, d) ? 15 : 12) - w - top - low;
      return (same(a, c) && b.two === d.two ? 11 : 0) - w - top; }
    if (n === 3){ if (a.f === c.f){ const w = mix(a, c); if (TOP[a.f] && TOP[b.f]) return 0; return (back(a, c) ? (TOP[a.f] ? 6 : 8.4) : TOP[a.f] ? 0 : a.two !== c.two ? 4.5 : 4) - w - low; }
      return HANDS[a.f] && HANDS[c.f] && TOP[b.f] ? 7 : 0; }
    return 0; }
  function auto(t){ const m = t.map(P), n = t.length, f = new Array(n + 1).fill(0), pick = new Array(n).fill(0);
    // (R2 U') (R2 U') …: the same two moves again and again
    const pair = i => { const eq = (i, j) => i >= 0 && j >= 0 && i + 1 < n && j + 1 < n && m[i] && m[i+1] && m[j] && m[j+1] && t[i] === t[j] && t[i+1] === t[j+1]; return m[i] && m[i+1] && !TOP[m[i].f] && (m[i].two || m[i].f === 'M') && m[i].f !== m[i+1].f && (eq(i, i+2) || eq(i, i-2)) ? 6.6 : 0; };
    for (let i=n-1;i>=0;i--){ f[i] = f[i+1]; const p = pair(i); if (p && p + f[i+2] > f[i]){ f[i] = p + f[i+2]; pick[i] = 2; }
      for (const L of [3, 4, 5]){ if (i + L > n) break; let s = score(m.slice(i, i+L)); if (!s) continue; if (i === 0 && m[0].f === 'U') s -= 9;   // a U at the start only lines up the top
        const a = m[i-1], z = m[i+L]; if (a && z && back(a, z) && t[i-1] !== 'U') s += 1.5;   // F ( … ) F'
        if (s + f[i+L] > f[i] + 1e-9){ f[i] = s + f[i+L]; pick[i] = L; } } }
    const r = []; for (let i=0;i<n;){ if (pick[i]){ r.push([i, i + pick[i]]); i += pick[i]; } else i++; } return r; }
  const memo = new Map(), isU = x => /^U('|2'?)?$/.test(x);
  function of(alg){ alg = String(alg); if (memo.has(alg)) return memo.get(alg); if (memo.size > 9000) memo.clear(); let r = [];
    if (!/[\/,]/.test(alg)){ const own = /[()]/.test(alg) && read(alg), key = norm(alg), raw = key.split(' '); let t = plain(key).split(' '); r = own && own.length ? own : HAND.get(t.join(' '));
      if (!r && t.length > 5){ let a = 0, b = t.length; if (isU(t[0])) a = 1; if (isU(t[b-1])) b--; let hit = null;
        for (const [i, j] of [[0, b], [a, t.length], [a, b]]){ const h = HAND.get(t.slice(i, j).join(' ')); if (h){ hit = [i, j, h]; break; } }
        if (!hit) for (const u of ['U ', 'U2 ', "U' "]){ const h = HAND.get(u + t.slice(a, b).join(' ')); if (h){ hit = [a, b, h.map(x => x.map(k => k - 1)).filter(x => x[0] >= 0)]; break; } }
        for (let L=t.length-1;!hit && L>=9;L--) for (let i=0;i+L<=t.length;i++){ const h = HAND.get(t.slice(i, i+L).join(' ')); if (h){ hit = [i, i+L, h]; break; } }
        if (hit){ const [i, j, h] = hit; t = raw; r = [...auto(t.slice(0, i)), ...h.map(x => [x[0]+i, x[1]+i]), ...auto(t.slice(j)).map(x => [x[0]+j, x[1]+j])]; } }
      t = raw; if (!r) r = auto(t);
      if (r.length === 1 && r[0][0] === 0 && r[0][1] === t.length) r = []; }
    memo.set(alg, r); return r; }
  // the alg with its parentheses written in
  const text = alg => { const t = norm(alg).split(' '), o = new Set(), e = new Set(); of(alg).forEach(([a, b]) => { o.add(a); e.add(b-1); }); return t.map((x, i) => (o.has(i) ? '(' : '') + x + (e.has(i) ? ')' : '')).join(' '); };
  return {of, addHand, auto, read, norm, text}; })();
