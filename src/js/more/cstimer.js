// ---- csTimer import: each csTimer session comes in as a new session of the event picked for it ----
// a csTimer solve is [[penalty, ms], scramble, comment, unix seconds]; the session's scramble type says which event it was
const CST_EV = {'333oh':'333oh','444wca':'444','444':'444','444o':'444','444m':'444','444bld':'444bf','333ni':'333bf','555wca':'555','555':'555','555bld':'555','666wca':'666','666si':'666','666p':'666','777wca':'777','777si':'777','777p':'777',
  pyrso:'pyram',pyrm:'pyram',pyrl4e:'pyram',skbso:'skewb',skb:'skewb',mgmp:'minx',mgmc:'minx',mgmo:'minx',sqrs:'sq1',sq1h:'sq1',sq1t:'sq1',clkwca:'clock',clk:'clock',clkwcab:'clock',fto:'fto',ftoso:'fto',rmngf:'rmini',r234:'r24',r234w:'r24',r2345:'r25',r2345w:'r25',r234567:'r27',r234567w:'r27'};
const CST_NAME = [[/\boh\b|one.?hand/i,'333oh'],[/(4x4|444).*(bl|bf)|4bld/i,'444bf'],[/3bld|(3x3|333).*(bl|bf)/i,'333bf'],[/4x4|444/i,'444'],[/5x5|555/i,'555'],[/6x6|666/i,'666'],[/7x7|777/i,'777'],[/pyra/i,'pyram'],[/skewb|skb/i,'skewb'],[/mega|minx/i,'minx'],[/sq(uare)?[- ]?1/i,'sq1'],[/clock|clk/i,'clock'],[/fto|face.turning/i,'fto']];
let ctFound = [];
function parseCst(text){ const o = JSON.parse(text); if (!o || typeof o!=='object' || Array.isArray(o)) throw 0;
  let meta = {}; const pr = o.properties || {}; try { meta = typeof pr.sessionData==='string' ? JSON.parse(pr.sessionData) : (pr.sessionData||{}); } catch(e){}
  const out = [];
  for (const k of Object.keys(o)){ const m = /^session(\d+)$/.exec(k); if (!m) continue; let list = o[k]; if (typeof list==='string'){ try { list = JSON.parse(list); } catch(e){ continue; } } if (!Array.isArray(list)) continue;
    const md = (meta && meta[m[1]]) || {}, type = String((md.opt && md.opt.scrType) || ''), name = md.name!=null && md.name!=='' ? String(md.name) : String(m[1]);
    const solves = list.filter(x=>Array.isArray(x) && Array.isArray(x[0])).map(x=>{ const pen = +x[0][0], ms = Math.round(+x[0][1]);
      return [ms, pen===-1 ? 2 : pen>0 ? 1 : 0, Math.round(+x[3]) || Math.round(Date.now()/1000), typeof x[1]==='string' ? x[1].slice(0, /^r/.test(type) ? 9000 : 2000) : '', ...(x[0].length===3 && +x[0][2] > 0 && +x[0][2] < ms ? [Math.round(+x[0][2])] : [])]; }).filter(x=>isFinite(x[0]) && x[0]>=0 && x[0] < 36e6);   // a third number is where a two-phase solve was split (blind: memo)
    const ev = CST_EV[type] || (!type || type==='333' ? (CST_NAME.find(([r])=>r.test(name))||[])[1] : null) || '';
    out.push({rank:+md.rank||+m[1], name, type, ev, solves}); }
  if (!out.length) throw 0;
  return out.sort((a,b)=>a.rank-b.rank); }
const evKeys = ev => { const h = new Set(), e = D.events[ev]; if (e) for (const z of e.sessions) for (const x of z.solves) h.add(x[0]+'|'+x[2]); return h; };
function showPick(found){ ctFound = found;
  const fresh = f => f.ev ? f.solves.filter(x=>!evKeys(f.ev).has(x[0]+'|'+x[2])).length : f.solves.length;
  const opts = f => `<option value="">Skip</option>` + EVENTS.filter(([id])=>id!=='rmine').map(([id, nm])=>`<option value="${id}"${f.ev===id?' selected':''}>${nm}</option>`).join('');
  $('#ctPick').innerHTML = `<span class="label">Sessions in the file</span>` + found.map((f,i)=>{ const n = fresh(f), dup = f.ev && f.solves.length && !n;
    return `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:nowrap"><span style="min-width:0">${esc(f.name)} <span class="stats">${f.solves.length} solve${f.solves.length===1?'':'s'}${dup?' · already imported':''}</span></span><select data-cev="${i}" aria-label="Event for ${esc(f.name)}"${f.solves.length?'':' disabled'}>${dup ? '<option value="">Skip</option>' : opts(f)}</select></div>`; }).join('')
    + `<div class="row"><button class="btn sm" id="ctImport">Import</button></div>`;
  const got = found.filter(f=>f.ev && fresh(f)).length;
  $('#ctMsg').className = 'msg'; $('#ctMsg').textContent = got ? 'Sessions that match an event here are set to it. Pick an event for any others you want, or leave them on Skip.' : 'Pick the event each session is for, or leave it on Skip.'; }
function readCst(text){ try { showPick(parseCst(text)); } catch(e){ ctFound = []; $('#ctPick').innerHTML = ''; $('#ctMsg').className = 'msg err'; $('#ctMsg').textContent = "That doesn't look like a csTimer export. In csTimer use Export, then Export to file."; } }
$('#ctFileM').addEventListener('change', e=>{ const f = e.target.files && e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => readCst(String(rd.result)); rd.onerror = () => { $('#ctMsg').className='msg err'; $('#ctMsg').textContent="Couldn't read that file. Try pasting its text instead."; }; rd.readAsText(f); e.target.value = ''; });
$('#ctPasteGo').addEventListener('click', ()=>readCst($('#ctPaste').value.trim()));
$('#ctPick').addEventListener('click', e=>{ if (!e.target.closest('#ctImport')) return;
  const pick = [...$('#ctPick').querySelectorAll('select[data-cev]')].map(sel=>[ctFound[+sel.dataset.cev], sel.value]).filter(([f, ev])=>f && EV[ev]);
  if (!pick.length){ $('#ctMsg').className='msg err'; $('#ctMsg').textContent='Pick an event for at least one session.'; return; }
  let n = 0, made = 0, t = Date.now(), last = null; const evs = new Set();
  for (const [f, ev] of pick){ const h = evKeys(ev), so = f.solves.filter(x=>!h.has(x[0]+'|'+x[2])).sort((a,b)=>a[2]-b[2]), base = ('csTimer '+f.name).slice(0, 34); if (!so.length) continue;
    const e = evData(ev);
    // a csTimer session bigger than one session here comes in as parts: csTimer 4x4, csTimer 4x4 (2), ...
    for (let i=0, part=1; i<so.length; i+=SESS_CAP, part++){ const id = 's'+(t++); e.sessions.push({id, name: part===1 ? ('csTimer '+f.name).slice(0,40) : `${base} (${part})`, solves:so.slice(i, i+SESS_CAP).map(x=>BLIND[ev] ? x : x.slice(0, 4))}); e.cur = id; made++; }
    n += so.length; evs.add(EV[ev].name); last = ev; }
  if (last){ D.ev = last; if (Object.keys(BLIND).some(b=>evs.has(EV[b].name))) D.prefs.blind = true; }
  open = null; pbNote = ''; save(); if (started) render(false); $('#ctPick').innerHTML = ''; ctFound = []; $('#ctPaste').value = '';
  $('#ctMsg').className = 'msg ok'; $('#ctMsg').textContent = n ? `Imported ${n} solve${n===1?'':'s'} into ${made} new session${made>1?'s':''} (${[...evs].join(', ')}).` : 'Those solves are already here, so nothing new was imported.'; });

