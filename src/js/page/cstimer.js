// csTimer import and export, in every puzzle's Settings. One file can hold sessions for any of them: each one is matched
// to its puzzle (from the scramble type csTimer saved, or its name), and you can change that before importing.
const CsTimer = (() => {
  // csTimer's scramble types for each puzzle
  const TYPE = {'333oh':'333oh','333ni':'333bf','444bld':'444bf','444wca':'444','444':'444','444o':'444','444m':'444','555wca':'555','555':'555','555bld':'555','666wca':'666','666si':'666','666p':'666','777wca':'777','777si':'777','777p':'777',
    pyrso:'pyram',pyrm:'pyram',pyrl4e:'pyram',skbso:'skewb',skb:'skewb',mgmp:'minx',mgmc:'minx',mgmo:'minx',sqrs:'sq1',sq1h:'sq1',sq1t:'sq1',clkwca:'clock',clk:'clock',clkwcab:'clock',fto:'fto',ftoso:'fto',rmngf:'rmini',r234:'r24',r234w:'r24',r2345:'r25',r2345w:'r25',r234567:'r27',r234567w:'r27'};
  // a session on csTimer's usual 3x3 scrambles may still be for something else, so its name decides
  const NAME = [[/\boh\b|one.?hand/i,'333oh'],[/(4x4|444).*(bl|bf)|4bld/i,'444bf'],[/3bld|(3x3|333).*(bl|bf)/i,'333bf'],[/2x2|222/i,'2'],[/4x4|444/i,'444'],[/5x5|555/i,'555'],[/6x6|666/i,'666'],[/7x7|777/i,'777'],[/pyra/i,'pyram'],[/skewb|skb/i,'skewb'],[/mega|minx/i,'minx'],[/sq(uare)?[- ]?1/i,'sq1'],[/clock|clk/i,'clock'],[/fto|face.turning/i,'fto']];
  const appOf = id => id === '2' || id === '3' ? id : 'm';
  // every puzzle a session can go to. Your own relay isn't one: its sessions need to know which puzzles are in it
  const targets = () => [{id:'2', name:'2x2', cst:'222so'}, {id:'3', name:'3x3', cst:'333'}, ...CubeLab.events().filter(e => e.id !== 'rmine')];
  function guess(name, type, T){
    // a file saved here: its sessions start with the puzzle's name
    const own = T.filter(t => t.cst === type && name.startsWith(t.name + ' ')).sort((a, b) => b.name.length - a.name.length)[0]; if (own) return own.id;
    if (TYPE[type]) return TYPE[type]; if (/^222/.test(type)) return '2';
    if (!type || type === '333') return (NAME.find(([r]) => r.test(name)) || [0, '3'])[1];
    return /^333/.test(type) ? '3' : ''; }
  // a csTimer solve is [[penalty, ms, ...splits], scramble, comment, unix seconds]; penalty 0 ok, 2000 for +2, -1 for DNF
  function parse(text){ const o = JSON.parse(text); if (!o || typeof o !== 'object' || Array.isArray(o)) throw 0;
    let meta = {}; const pr = o.properties || {}, T = targets(), out = []; try { meta = (typeof pr.sessionData === 'string' ? JSON.parse(pr.sessionData) : pr.sessionData) || {}; } catch (e) {}
    for (const k of Object.keys(o)){ const m = /^session(\d+)$/.exec(k); if (!m) continue; let list = o[k]; if (typeof list === 'string'){ try { list = JSON.parse(list); } catch (e) { continue; } } if (!Array.isArray(list)) continue;
      const md = meta[m[1]] || {}, type = String((md.opt && md.opt.scrType) || ''), name = md.name != null && md.name !== '' ? String(md.name) : m[1];
      const solves = list.filter(x => Array.isArray(x) && Array.isArray(x[0])).map(x => ({ms: Math.round(+x[0][1]), pen: +x[0][0] === -1 ? 2 : +x[0][0] > 0 ? 1 : 0, at: Math.round(+x[3]) || Math.round(Date.now()/1000), scr: typeof x[1] === 'string' ? x[1] : '', note: typeof x[2] === 'string' ? x[2] : '', extra: x[0].slice(2).map(v => Math.round(+v))})).filter(x => isFinite(x.ms) && x.ms >= 0 && x.ms < 36e6);
      out.push({rank: +md.rank || +m[1], name, ev: guess(name, type, T), solves}); }
    if (!out.length) throw 0; return out.sort((a, b) => a.rank - b.rank); }
  // solves already here (same time and same moment) aren't imported again, so importing a file twice adds nothing
  const keyOf = x => x.ms + '|' + x.at, have = ev => { const h = new Set(); for (const s of CubeLab.cstIn(appOf(ev)).sessions(ev)) for (const x of s.solves) h.add(x[0] + '|' + x[2]); return h; };
  const fresh = (f, ev, h = have(ev)) => f.solves.filter(x => !h.has(keyOf(x)));
  // each one comes in as a new session. One bigger than a session holds here comes in as parts: csTimer 4x4, csTimer 4x4 (2), ...
  function bring(picks){ let n = 0, made = 0, t = Date.now(); const to = new Set(), by = new Map();
    for (const [f, ev] of picks){ if (!by.has(ev)) by.set(ev, {h: have(ev), add: []}); const b = by.get(ev), so = fresh(f, ev, b.h).sort((x, y) => x.at - y.at); if (!so.length) continue; so.forEach(x => b.h.add(keyOf(x)));
      for (let i = 0, part = 1; i < so.length; i += SESS_CAP, part++){ b.add.push({id: 's' + (t++), name: part === 1 ? ('csTimer ' + f.name).slice(0, 40) : `${('csTimer ' + f.name).slice(0, 34)} (${part})`, solves: so.slice(i, i + SESS_CAP)}); made++; } n += so.length; }
    const T = targets(); for (const app of ['2', '3', 'm']){ const l = [...by].filter(([ev, b]) => appOf(ev) === app && b.add.length); if (!l.length) continue; CubeLab.cstIn(app).add(l.map(([ev, b]) => [ev, b.add])); for (const [ev] of l) to.add(T.find(x => x.id === ev).name); }
    return {n, made, to: [...to]}; }

  const esc = t => String(t).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c])), s = n => n === 1 ? '' : 's';
  for (const root of ['app2', 'app3', 'appM']){ const box = document.querySelector(`#${root} #ctBox`), $ = q => box.querySelector(q); let found = [], T = [];
    box.insertAdjacentHTML('beforeend', `<h3>Bring your csTimer times here</h3>
      <p class="lede" style="font-size:13.5px">In csTimer, open Export, choose Export to file, then pick that file here. Every puzzle in it can come in at once, each csTimer session as a new session. Nothing already here changes.</p>
      <div class="row"><label class="btn alt sm" for="ctFile-${root}" style="cursor:pointer">Choose csTimer file</label><input type="file" id="ctFile-${root}" accept=".txt,.json,text/plain,application/json" hidden></div>
      <details><summary class="rec" style="cursor:pointer">Or paste the file's text</summary><div style="display:flex;flex-direction:column;gap:6px;padding-top:6px"><textarea id="ctPaste" rows="3" placeholder='{"session1":[...' spellcheck="false" autocomplete="off" aria-label="csTimer file text"></textarea><div class="row"><button class="btn alt sm" id="ctPasteGo">Read it</button></div></div></details>
      <div id="ctPick" class="pickbox"></div>
      <p class="msg" id="ctMsg" aria-live="polite"></p>
      <h3 style="padding-top:6px">Take your times to csTimer</h3>
      <p class="lede" style="font-size:13.5px">Saves every session here, for every puzzle, as one csTimer file, scrambles included. In csTimer, open Export and choose Import from file. csTimer replaces everything it has with what's in the file, so export your csTimer data first if you want to keep it.</p>
      <div class="row"><button class="btn alt sm" id="ctExport">Save csTimer file</button><span class="msg" id="ctExpMsg" aria-live="polite"></span></div>
      <textarea id="ctOut" rows="3" readonly hidden aria-label="csTimer file contents"></textarea>`);
    const say = (t, c = '') => { $('#ctMsg').className = 'msg' + (c && ' ' + c); $('#ctMsg').textContent = t; }, clear = () => { found = []; $('#ctPick').innerHTML = ''; };
    const note = (f, ev) => { const n = f.solves.length, k = ev ? fresh(f, ev).length : n; return `${n} solve${s(n)}${!n || k === n ? '' : k ? `, ${k} new` : ', already imported'}`; };
    function read(text){ try { found = parse(text); } catch (e) { clear(); return say("That doesn't look like a csTimer export. In csTimer use Export, then Export to file.", 'err'); }
      T = targets(); $('#ctPick').innerHTML = '<span class="label">Sessions in the file</span>' + found.map((f, i) => { const was = f.ev && f.solves.length && !fresh(f, f.ev).length, on = was || !f.solves.length ? '' : f.ev;
        return `<div class="ctRow"><span><b>${esc(f.name)}</b><span class="stats">${note(f, f.ev)}</span></span><select data-cev="${i}" aria-label="Puzzle for ${esc(f.name)}"${f.solves.length ? '' : ' disabled'}><option value="">Skip</option>${T.map(t => `<option value="${t.id}"${on === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>`; }).join('') + '<div class="row"><button class="btn sm" id="ctImport">Import</button></div>';
      say('Check the puzzle for each session, or set it to Skip.'); }
    $('input[type=file]').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => read(String(rd.result)); rd.onerror = () => say("Couldn't read that file. Try pasting its text instead.", 'err'); rd.readAsText(f); e.target.value = ''; });
    $('#ctPasteGo').addEventListener('click', () => read($('#ctPaste').value.trim()));
    $('#ctPick').addEventListener('change', e => { const i = e.target.dataset.cev; if (i !== undefined) e.target.closest('.ctRow').querySelector('.stats').textContent = note(found[+i], e.target.value); });
    $('#ctPick').addEventListener('click', e => { if (!e.target.closest('#ctImport')) return; const picks = [...box.querySelectorAll('[data-cev]')].map(x => [found[+x.dataset.cev], x.value]).filter(([f, ev]) => f && ev);
      if (!picks.length) return say('Pick a puzzle for at least one session.', 'err');
      const r = bring(picks); clear(); $('#ctPaste').value = '';
      say(r.n ? `Imported ${r.n} solve${s(r.n)} into ${r.made} new session${s(r.made)} (${r.to.join(', ')}).` : 'Those solves are already here, so nothing new was imported.', 'ok'); });
    $('#ctExport').addEventListener('click', async () => { const txt = CubeLab.cstFile(), m = $('#ctExpMsg'), d = new Date(), two = v => String(v).padStart(2, '0'), name = `cstimer_cubelab_${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}.txt`, put = (t, c = '') => { m.className = 'msg' + (c && ' ' + c); m.textContent = t; };
      const back = why => { const out = $('#ctOut'); out.hidden = false; out.value = txt; out.focus(); out.select(); put(why + ' The file text is below: copy it into a .txt file.'); };
      let dl = null; try { dl = await CubeLabHost.use('downloads'); } catch (e) {} if (!dl) return back("Saving files isn't available here.");
      try { await dl.save({filename: name, data: txt}); put('Saved ' + name + '.', 'ok'); } catch (e) { const c = e && e.code; if (c === 'declined') put('Not saved.'); else if (c === 'rate_limited') put('A save prompt is already open.'); else back("Couldn't save the file."); } });
  }
  return {parse, guess};
})();
