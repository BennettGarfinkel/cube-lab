const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Alg parts: finds triggers (sexy, sledge…) and whole algs you may already know inside a longer alg, so it can be shown
// as labeled chunks (Y perm: Mounted fish alt, then Shoelaces). Pure text matching on moves; both puzzles use it.
// Also builds the trigger buttons and Known algs picker under "Your own algorithm".
const AlgParts = (() => {
  const TRIG = [['Sexy',"R U R' U'"],['Reverse sexy',"U R U' R'"],['Sledge',"R' F R F'"],['Hedge',"F R' F' R"]], MAIN = new Set(TRIG.map(x=>x[0]));
  const MORE = [['Anti sexy',"R' U' R U"],['Wide sexy',"r U R' U'"],['Left sexy',"L' U' L U"],['Left anti sexy',"L U L' U'"],['Left sledge',"L F' L' F"],['Wide sledge',"r' F R F'"]];
  // hand-checked breakdowns, used instead of the automatic one when an alg matches exactly
  const HAND = {};
  const toks = alg => Array.isArray(alg) ? alg : splitMoves(String(alg||'').replace(/[()[\]]/g,' ').replace(/[’`´′]/g,"'").trim()).map(t=>{
    let m = t.match(/^([RLUDFB])w(.*)$/); if (m) t = m[1].toLowerCase()+m[2];
    return t.replace(/^(\w)3$/,"$1'").replace(/^(\w)(3'|'3)$/,'$1').replace(/^(\w)1$/,'$1').replace(/^(\w)2'$/,'$1'+'2').replace(/^(\w)'2$/,'$1'+'2').replace(/^(\w)1'$/,"$1'"); });
  const lib = new Map();   // moves joined by spaces -> {name, t, kind}
  // a U turn at the start only lines up the top layer, so it isn't part of the alg: Sune's Alg 2 is found with or without it
  const noAuf = t => t.length > 1 && t[0][0] === 'U' ? t.slice(1) : t;
  function add(name, alg, kind, id){ const t = kind==='trig' ? toks(alg) : noAuf(toks(alg)), k = t.join(' '); if (t.length < (kind==='trig'?2:5) || lib.has(k)) return; lib.set(k, {name, t, kind, id}); }
  TRIG.forEach(([n,a])=>add(n,a,'trig')); MORE.forEach(([n,a])=>add(n,a,'trig'));
  function hand(parts){ HAND[toks(parts.map(p=>p[1]).join(' ')).join(' ')] = parts.map(([n,a])=>({name:n||null, t:toks(a), kind:n?'alg':null})); }
  // best split: longer matches count for more (len²), so Shoelaces beats Sexy + Sledge; a match is never the whole alg
  // self: the case on screen; its own algs never count as parts of it (no "Reverse lightning" inside Reverse lightning)
  function split(alg, extra, whole, self){ const t = toks(alg), n = t.length, key = t.join(' ');
    if (HAND[key]) return HAND[key].map(p=>p.name ? {...p, sub: p.kind==='alg' ? inner(p.t) : null} : p);
    const ents = [...lib.values(), ...(extra||[])].filter(e => !self || e.id !== self);
    const byFirst = {}; for (const e of ents) if (e.t.length < n || (whole && e.t.length === n)) (byFirst[e.t[0]] = byFirst[e.t[0]] || []).push(e);
    const f = new Array(n+1).fill(0), pick = new Array(n).fill(null); f[n] = 0;
    for (let i = n-1; i >= 0; i--){ f[i] = f[i+1]; pick[i] = null;
      for (const e of byFirst[t[i]]||[]){ const L = e.t.length; if (i+L > n) continue; let ok = true; for (let j=1;j<L;j++) if (t[i+j]!==e.t[j]){ ok=false; break; }
        // a main trigger wins a tie with an overlapping one (R U R' U' R U R' is Sexy, not Anti sexy)
        const sc = L*L + (MAIN.has(e.name) ? .5 : 0) + f[i+L]; if (ok && sc > f[i]){ f[i] = sc; pick[i] = e; } } }
    const out = []; let raw = [];
    for (let i = 0; i < n;){ const e = pick[i]; if (e){ if (raw.length){ out.push({name:null, t:raw}); raw = []; } out.push({name:e.name, t:e.t, kind:e.kind, sub: e.kind==='trig' ? null : inner(e.t)}); i += e.t.length; } else { raw.push(t[i]); i++; } }
    if (raw.length) out.push({name:null, t:raw});
    return out; }
  // what an alg-sized part is made of, written the way cubers say it: F (Sexy) F', Shoelaces: (Sexy) (Sledge)
  function inner(t){ const tr = [...lib.values()].filter(e=>e.kind==='trig' && e.t.length < t.length); const out = []; let hit = 0;
    for (let i = 0; i < t.length;){ const e = tr.find(e=>i+e.t.length<=t.length && e.t.every((m,j)=>t[i+j]===m)); if (e){ out.push('('+e.name+')'); hit += e.t.length; i += e.t.length; } else { out.push(t[i]); i++; } }
    return hit*2 >= t.length ? out.join(' ') : null; }
  // worth showing: a known alg inside it, any of the four main triggers (OLL 9 starts with Sexy), or other triggers covering at least 40% of its moves
  const has = (alg, extra, whole, self) => { try { const ps = split(alg, extra, whole, self), n = ps.reduce((a,p)=>a+p.t.length,0), hit = ps.filter(p=>p.name);
    return hit.some(p=>p.kind!=='trig' || MAIN.has(p.name)) || hit.reduce((a,p)=>a+p.t.length,0)*5 >= n*2; } catch(e){ return false; } };
  const box = (p, pz) => p.near ? `<span class="ap blk known near"><code>${esc(p.t.join(' '))}</code><small>${esc(p.name)}<b class="apk"> ✓</b> <em>without its ${p.near.end ? 'last' : 'first'} ${esc(p.near.cut.join(' '))}</em>${p.sub?`<i>${esc(p.sub)}</i>`:''}</small></span>` : p.name ? `<span class="ap ${p.kind==='trig'?'trig':'blk'}${isKnown(p.t, pz) ? ' known' : ''}"><code>${esc(p.t.join(' '))}</code><small>${esc(p.name)}${isKnown(p.t, pz) ? `<b class="apk"> ✓ ${knownAs(p.t, pz) === p.name.replace(/ \(Alg \d+\)$/,'') ? 'you know it' : 'you know it as ' + esc(knownAs(p.t, pz))}</b>` : ''}${p.sub?`<i>${esc(p.sub)}</i>`:''}</small></span>` : `<span class="apraw">${esc(p.t.join(' '))}</span>`;
  // moves that flow together, by hand: the alg as plain text -> where each group starts and ends. Algs not listed stay in one piece
  const GROUPS = new Map(), addGroups = l => l.forEach(g => { const r = []; let n = 0; for (const x of g.match(/\([^)]*\)|\S+/g)){ const w = x.replace(/[()]/g, '').split(' ').length; if (x[0] === '(') r.push([n, n + w]); n += w; } GROUPS.set(g.replace(/[()]/g, ''), r); });
  // t: some of an alg's moves, from place i on. A group shows as one only when all of it is in t
  const groupHTML = (t, r, i = 0) => { const out = []; for (let j=0;j<t.length;){ const g = r.find(x => x[0] === i+j && x[1] <= i + t.length); if (g){ out.push(`<span class="mvg">${esc(t.slice(j, g[1]-i).join(' '))}</span>`); j = g[1]-i; } else out.push(esc(t[j++])); } return out.join(' '); };
  const grouped = alg => { const r = GROUPS.get(String(alg)); return r ? groupHTML(String(alg).split(' '), r) : esc(alg); };
  // boxes for the parts with a name; whatever is between them keeps its groups
  const row = (ps, pz) => { const r = GROUPS.get(ps.flatMap(p=>p.t).join(' ')); let n = 0; return `<div class="aparts">${ps.map(p=>{ const i = n; n += p.t.length; return r && !p.name ? `<span class="apraw">${groupHTML(p.t, r, i)}</span>` : box(p, pz); }).join('')}</div>`; };
  const html = (alg, extra, whole, self, pz) => row(split(alg, extra, whole, self), pz);
  // the near match to box in an alg: only when it covers more than the whole algs that are in it
  function nearIn(alg, extra, self, pz){ const x = near(alg, pz, self); if (!x || x.cov <= knownCov(alg, knownBut(pz, self)).cov) return null;
    return split(alg, extra, false, self).some(p=>p.kind==='alg' && p.t.length >= x.len) ? null : x; }
  // detail: also box the triggers inside and around it (Show parts)
  function nearHTML(x, pz, detail){ const side = t => !t.length ? [] : detail ? split(t.join(' '), null, true) : [{name:null, t}];
    return row([...side(x.pre), {name:x.name, t:x.mid, near:x, sub: detail ? inner(x.mid) : null}, ...side(x.post)], pz); }
  // remembered on/off for the parts view (shared by both puzzles)
  const PK = 'cube-lab-parts'; let on = false; try { on = localStorage.getItem(PK) === '1'; } catch(e){}
  const setOn = v => { on = !!v; try { localStorage.setItem(PK, on ? '1' : '0'); } catch(e){} };
  // the editor bar: four trigger buttons and a picker of algs you know
  function editorHTML(known, self, trig){ const TR = trig || TRIG;
    return `<div class="apbar" data-self="${esc(self||'')}">${TR.length ? '<span class="apl">Insert</span>' : ''}${TR.map(([n,a])=>`<button type="button" class="apb" data-apins="${esc(a)}" title="${esc(a)}">${esc(n)}</button>`).join('')}
      <details class="apknown"><summary>Known algs</summary>${known.length ? `${known.length > 8 ? '<input class="textin apq" type="search" placeholder="Search by name, number or moves" aria-label="Search your algs" autocomplete="off">' : ''}<div class="aplist">${known.map(k=>`<button type="button" data-apins="${esc(k.alg)}" data-apn="${esc((k.name+' '+(k.nick||'')).toLowerCase())}"><b>${esc(k.name)}${k.nick?` <span class="apnick">${esc(k.nick)}</span>`:''}</b><code>${esc(k.alg)}</code></button>`).join('')}</div>` : '<p class="stats">Cases you mark learning, learned or mastered show up here.</p>'}</details></div>
      <div class="apprev" aria-live="polite"></div>`; }
  // typing or inserting shows the parts found so far under the box
  const caret = new WeakMap(), extraFor = {};
  const extraOf = el => { const r = el.closest('#app2,#app3,#appM'); const f = r && extraFor[r.id]; return f ? f() : []; };
  let toksM = v => toks(v); const setToks = f => { toksM = f; };
  const inpOf = el => { const r = el.closest('.srow'); return r && r.querySelector('input.mono'); };
  function preview(inp){ const r = inp.closest('.srow'), box = r && r.querySelector('.apprev'); if (!box) return; const v = inp.value.trim();
    const x = extraOf(inp), bar = r.querySelector('.apbar'), me = bar && bar.dataset.self || null, m = !!inp.closest('#appM'), pz = m ? x : inp.closest('#app3') ? '3' : '2', w = m ? toksM(v) : v;
    box.innerHTML = v && has(w, x, true, me) ? '<span class="apl">Parts</span>' + html(w, x, true, me, pz) : ''; }
  document.addEventListener('click', e=>{ const b = e.target.closest('[data-apins]'); if (!b) return; const inp = inpOf(b); if (!inp) return;
    const v = inp.value, at = caret.has(inp) ? Math.min(caret.get(inp), v.length) : v.length, ins = b.dataset.apins;
    const left = v.slice(0, at).replace(/\s+$/,''), right = v.slice(at).replace(/^\s+/,'');
    inp.value = [left, ins, right].filter(Boolean).join(' '); caret.set(inp, (left ? left.length+1 : 0) + ins.length);
    const k = b.closest('details.apknown'); if (k && k.contains(b) && !b.classList.contains('apb')) k.open = false;
    preview(inp); });
  ['input','keyup','click','select'].forEach(ev=>document.addEventListener(ev, e=>{ const t = e.target; if (!t || !t.matches) return;
    if (t.matches('.srow input.mono')){ caret.set(t, t.selectionStart ?? t.value.length); if (ev==='input') preview(t); }
    if (ev==='input' && t.matches('input.apq')){ const q = t.value.trim().toLowerCase(); t.parentNode.querySelectorAll('.aplist button').forEach(b=>{ b.hidden = !!q && !b.dataset.apn.includes(q) && !b.dataset.apins.toLowerCase().includes(q); }); } }, true));
  const mk = (name, alg, id) => ({name, t:noAuf(toks(alg)), kind:'alg', id});
  // algs you've learned, from both puzzles (each registers its own), for suggesting alts built from them
  const knownFor = {};
  // what you know apart from one case's own algs. One from the other puzzle says so (2x2 CLL L 3), as names overlap
  const knownBut = (pz, self) => knownAll(pz).filter(e=>e.id!==self && (Array.isArray(pz) || e.t.length >= 5));
  // OCLL cases are linked across puzzles, so learning one marks the other learned too, but its alg can be different moves.
  // Only the side you've really used (timed it, or picked an alg for it) counts; if neither, the puzzle you're looking at
  const usedFor = {}, used = (pz, id) => { try { return !!usedFor[pz] && usedFor[pz](id); } catch(e){ return false; } };
  let kc = null, kt = 0;
  document.addEventListener('click', () => { kc = null; }, true);  // a tap may change a status, so start fresh
  const fresh = () => { kc = null; };   // after a restore, a reset or changes from another tab
  const knownAll = pz => { if (Array.isArray(pz)) return pz; const now = performance.now(); if (!(kc && kc.pz === pz && now - kt < 400)){ kt = now;
      const keys = Object.keys(knownFor).sort((a,b)=>(b===pz)-(a===pz)), seen = new Set(), list = [];
      for (const k of keys){ let l = []; try { l = knownFor[k](pz); } catch(e){} for (const e of l){ const key = e.t.join(' '); if (!seen.has(key)){ seen.add(key); list.push(k===pz ? e : {...e, name:`${k}x${k} ${e.name}`}); } } }
      kc = {pz, list}; } return kc.list; };
  // the name you know these exact moves by (another case's alg can be the same moves: Mounted fish's Alg 2 is also an alg for CLL L 1)
  const knownAs = (t, pz) => { const e = knownAll(pz).find(e => e.t.length === t.length && e.t.every((m,i)=>m===t[i])); return e ? e.name : null; };
  const isKnown = (t, pz) => (t.length >= 5 || Array.isArray(pz)) && !!knownAs(t, pz);
  // almost a whole alg you know: F perm is R' U' F', T perm without its last F' (it cancels), then U R.
  // Counts with 9+ moves in a row and up to 3 missing from one end, or 7+ with only one missing (6+ if that move merged
  // into the next one, like a Sune ending R2). Shorter than that is mostly shared triggers.
  const baseOf = t => t.replace(/[2']+$/, '');
  const nearIdx = new WeakMap();
  function nearOf(list){ if (!nearIdx.has(list)){ const m = new Map(); for (const e of list){ const L = e.t.length;
        for (let k = 1; k <= 3 && L-k >= (k===1 ? 6 : 9); k++) for (const end of [true, false]){ const key = (end ? e.t.slice(0, L-k) : e.t.slice(k)).join(' '); if (!m.has(key)) m.set(key, []); m.get(key).push({e, k, end}); } }
      nearIdx.set(list, m); } return nearIdx.get(list); }
  function near(alg, pz, self){ const t = toks(alg), n = t.length, m = nearOf(knownAll(pz)), key = ' ' + t.join(' ') + ' ';
    for (let L = Math.min(n, 30); L >= 6; L--) for (let i = 0; i+L <= n; i++) for (const {e, k, end} of m.get(t.slice(i, i+L).join(' ')) || []){
      if (e.id === self || key.includes(' ' + e.t.join(' ') + ' ')) continue;
      const nb = end ? t[i+L] : t[i-1], cut = end ? e.t.slice(-k) : e.t.slice(0, k);
      if (L < 9 && !(k === 1 && (L >= 7 || (nb && baseOf(nb) === baseOf(cut[0]))))) continue;
      // a one or two letter OLL name (H, Pi) could be a perm or a ZBLL set, so its number goes with it
      const o = /^OLL-(\d+)$/.exec(e.id||''), name = o && e.name.length < 3 ? `OLL ${o[1]} (${e.name})` : e.name;
      return {name, len:L, cov:L/n, end, cut, mid:t.slice(i, i+L), pre:t.slice(0, i), post:t.slice(i+L)}; }
    return null; }
  const nearText = (x, your) => (x.cov >= .5 ? 'Mostly ' : 'Has most of ') + (your ? 'your ' : '') + x.name;
  // one short line for a Learn card: the algs you know inside its alg, or else an alt built from them
  // out.near: the near match when it's in an alternate, so the case page can draw it (that alg is further down)
  // (if your alg has none, the alternate with the most of them is named instead)
  function glance(c, mine, algs, moves, pz, out){ const K = knownBut(pz, c.id), k = knownCov(mine, K), two = n => n.slice(0,2).join(' and ') + (n.length>2?' and more':'');
    const nr = near(mine, pz, c.id); if (nr && nr.cov > k.cov) return nearText(nr);
    if (k.names.length) return k.cov >= .99 && k.hits.length === 1 ? `Same as ${k.names[0]}` : `Has ${two(k.names)}`;
    let best = null; for (const x of algs){ if (x.alg === mine) continue; const a = knownCov(x.alg, K); if (a.names.length && (!best || a.cov > best.cov)) best = {...a, n:x.n}; }
    if (best) return `Alg ${best.n} has ${two(best.names)}`;
    for (const x of algs){ if (x.alg === mine) continue; const a = near(x.alg, pz, c.id); if (a && (!best || a.cov > best.cov)) best = {...a, n:x.n}; }
    if (best && out) out.near = best; const tx = best && nearText(best); return best ? `Alg ${best.n}: ${tx[0].toLowerCase()}${tx.slice(1)}` : ''; }
  // how much of an alg is algs you know: only your learned algs count (triggers alone never make a suggestion)
  function knownCov(alg, K){ const t = toks(alg), n = t.length; if (!n) return {cov:0, names:[]};
    const byFirst = {}; for (const e of K) if (e.t.length <= n) (byFirst[e.t[0]] = byFirst[e.t[0]] || []).push(e);
    const f = new Array(n+1).fill(0), pick = new Array(n).fill(null);
    for (let i = n-1; i >= 0; i--){ f[i] = f[i+1];
      for (const e of byFirst[t[i]]||[]){ const L = e.t.length; if (i+L > n) continue; let ok = true; for (let j=1;j<L;j++) if (t[i+j]!==e.t[j]){ ok=false; break; }
        if (ok && L + f[i+L] > f[i]){ f[i] = L + f[i+L]; pick[i] = e; } } }
    const names = [], hits = []; for (let i = 0; i < n;){ const e = pick[i]; if (e && f[i] === e.t.length + f[i+e.t.length]){ if (!names.includes(e.name)) names.push(e.name); hits.push([i, e]); i += e.t.length; } else i++; }
    return {cov: f[0]/n, names, hits}; }
  // Builds on what you know (Learn): cases with a whole alg you know inside, then ones with almost all of one. Your alg for the case
  // counts first; if it has nothing, the listed alternate with the most. items: [{c, id, mine, algs:[{n, alg}]}]; more: puts ties in order
  function builds(items, pz, more){ const has = [], almost = [];
    for (const x of items){ const K = knownBut(pz, x.id), alts = x.algs.filter(a=>a.alg !== x.mine); let k = knownCov(x.mine, K), n = 0, alg = x.mine;
      if (!k.names.length){ const nr = near(x.mine, pz, x.id); for (const a of alts){ const b = knownCov(a.alg, K); if (b.names.length && b.cov > k.cov){ k = b; n = a.n; alg = a.alg; } }
        if (nr && nr.cov >= k.cov){ almost.push({...x, cov:nr.cov, nr, alg:x.mine, n:0}); continue; } }
      if (k.names.length){ has.push({...x, cov:k.cov, k, alg, n}); continue; }
      let best = null; for (const a of alts){ const nr = near(a.alg, pz, x.id); if (nr && (!best || nr.cov > best.cov)) best = {...x, cov:nr.cov, nr, alg:a.alg, n:a.n}; }
      if (best) almost.push(best); }
    const by = (a, b) => Math.round(b.cov*10) - Math.round(a.cov*10) || (more ? more(b.c) - more(a.c) : 0) || b.cov - a.cov;
    return {has:has.sort(by), near:almost.sort(by), any:knownBut(pz, null).length > 0}; }
  const buildsWhy = x => x.nr ? nearText(x.nr, true) : x.k.cov >= .99 && x.k.hits.length === 1 ? `Same moves as your ${x.k.names[0]}` : `Uses your ${x.k.names.slice(0,2).join(' and ')}${x.k.names.length > 2 ? ' and more' : ''}`;
  // the alg with the part you know boxed, and whatever is different or extra left plain
  function buildsRow(x, pz){ if (x.nr) return nearHTML(x.nr, pz, false); const t = toks(x.alg), ps = []; let at = 0;
    for (const [i, e] of x.k.hits){ if (i > at) ps.push({name:null, t:t.slice(at, i)}); ps.push({name:e.name, t:e.t, kind:'alg'}); at = i + e.t.length; } if (at < t.length) ps.push({name:null, t:t.slice(at)}); return row(ps, pz); }
  // the two lists. o: pz, res, lim (how many of each show), pic, name, group, status, note: ways to draw a case
  function buildsHTML(o){ const {res} = o; if (!res.any) return '<p class="rec lkmsg">Nothing to build on yet. Mark a few algs Learned, and the ones that use them show up here.</p>';
    const card = x => { const c = x.c, st = o.status(c); return `<article class="case lkcase" data-id="${c.id}">${o.pic(c)}
      <div class="meta"><h3>${esc(c.full)}</h3><button class="status ${st}" ${o.attr ? `${o.attr}="${c.id}"` : 'data-act="status"'} aria-label="Status for ${esc(c.full)}: ${st}">${st}</button></div><span class="rec">${esc([o.group(c), o.note(c)].filter(Boolean).join(' · '))}</span>
      <span class="apin">${esc((x.n ? `Alg ${x.n}: ` : '') + buildsWhy(x))}</span>${buildsRow(x, o.pz)}<a class="morelink" href="#case-${c.id}">Details<span aria-hidden="true">›</span></a></article>`; };
    const all = [...res.has, ...res.near], rest = all.filter(x => !o.here(x.c)).length, open = moreOpen === o.key;
    const lists = (here, pre) => [['has','Contains one you know','The whole alg is in there. The box shows where.'],['near','Almost contains one','It has all but a few moves of one you know.']].map(([k, t, d])=>{ const l = res[k].filter(x => o.here(x.c) === here); return !l.length ? '' :
      `<div class="setblock"><div class="sethead"><div><h2>${pre}${t} · ${l.length}</h2><p>${d} The biggest overlap is first.</p></div></div><div class="grid">${l.map(card).join('')}</div></div>`; }).join('');
    const none = o.left ? `None of the cases left in ${esc(o.set)} use the algs you know yet.` : `You've learned every case in ${esc(o.set)}.`;
    return (all.length > rest ? lists(true, '') : `<p class="rec lkmsg">${none}</p>`)
      + (rest ? `<div class="row lkmore"><button class="btn alt sm" data-lkmore="${esc(o.key)}" aria-expanded="${open}">${open ? 'Hide other sets' : `Show ${rest}${all.length > rest ? ' more' : ''} from other sets`}</button></div>${open ? lists(false, 'Other sets: ') : ''}` : ''); }
  // the set whose list also shows the other sets. Going to another set closes it
  let moreOpen = ''; const flipMore = key => { moreOpen = moreOpen === key ? '' : key; };
  // the listed alg that reuses the most of what you know: at least half its moves, clearly more than yours, at most 2 moves longer
  function suggest(algs, mine, moves, selfId, pz){ const K = knownBut(pz, selfId), base = knownCov(mine, K).cov, mm = moves(mine);
    let best = null; algs.forEach(x => { if (x.alg === mine) return; const k = knownCov(x.alg, K), m = moves(x.alg);
      if (k.cov >= .5 && k.cov >= base + .25 && m <= mm + 2 && (!best || k.cov > best.cov || (k.cov === best.cov && m < best.m))) best = {n:x.n, alg:x.alg, cov:k.cov, names:k.names, one:k.hits.length === 1, m}; });
    return best; }
  const sugText = s => { const nm = s.names.slice(0,2); return s.cov >= .99 && s.one ? `It's the same as ${nm[0]}, which you know` : `Built from ${nm.join(' and ')}${s.names.length>2?' and more':''}, which you know`; };
  return { addGroups, grouped, groupEnds: alg => (GROUPS.get(String(alg)) || []), toks, add, hand, mk, fresh, near, nearText, nearIn, nearHTML, knownCov, builds, buildsHTML, flipMore, known: knownBut, used, setUsed: (id, f) => { usedFor[id] = f; }, suggest, glance, isKnown, sugText, setKnown: (id, f) => { knownFor[id] = f; }, split, has, html, editorHTML, preview, get on(){ return on; }, setOn, setExtra: (id, f) => { extraFor[id] = f; }, setToks };
})();
