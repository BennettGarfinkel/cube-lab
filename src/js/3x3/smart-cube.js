// ---------- smart cubes: a Bluetooth cube's turns start and stop Solve, fill in its splits and time Drill cases ----------
// The protocol code (vendor/smartcube-v2.js) loads only when you tap Connect. Everything here works on the cube as the cube
// reports it (white on top, green in front); checks that don't care how you hold it try every way of holding it.
const SC = (() => {
  const MAC_K = 'cube-lab-macs', WCA3 = {U:'D', D:'U', R:'L', L:'R', F:'F', B:'B'};
  // brands a real cube has passed the cube check on (from GitHub reports); the rest show a Beta tag
  const CONFIRMED = [], BRANDS = ['GAN', 'MoYu AI', 'MoYu WeiLong', 'QiYi', 'GiiKER'];   // MoYu's two cubes talk differently, so each is confirmed on its own
  const REPO = 'https://github.com/BennettGarfinkel/cube-lab';
  let conn = null, busy = false, st = null, bat = null, heard = false, msg = '', msgErr = false, ask = null, quiet = 0, liveFresh = true, back = false;
  let lastLog = [], lastName = '', info = [], ck = null;
  const subs = new Set(), emit = (t, a) => { for (const f of subs) { try { f(t, a); } catch(e){} } };
  const supported = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
  let loadP = null;
  const load = () => window.SmartCube ? Promise.resolve() : loadP || (loadP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = '/vendor/smartcube-v2.js';
    sc.onload = () => window.SmartCube ? res() : rej(new Error('load')); sc.onerror = () => { loadP = null; sc.remove(); rej(new Error('load')); }; document.head.appendChild(sc); }));
  const macs = () => { try { const o = JSON.parse(localStorage.getItem(MAC_K)); return o && typeof o==='object' ? o : {}; } catch(e){ return {}; } };
  const keepMac = (n, m) => { try { const o = macs(); if (o[n]===m) return; o[n] = m; localStorage.setItem(MAC_K, JSON.stringify(o)); } catch(e){} };
  const okMac = m => /^([0-9A-F]{2}[:\-]){5}[0-9A-F]{2}$/i.test(String(m||'').trim());
  // every face one color, ignoring centers (a slice turn shows up as two face turns, so the centers the cube reports can be off)
  const solvedAny = s => { for (let f = 0; f < 6; f++){ const c = s[f*9]; for (let k = 1; k < 9; k++) if (k!==4 && s[f*9+k]!==c) return false; } return true; };
  // the same position however the cube is held
  const sameAnyRot = (a, b) => { const B = recolor(b).join(''); return Cube.ROTS.some(r=>recolor(r ? Cube.apply(a, r) : a).join('')===B); };
  function heardNow(){ if (heard) return; heard = true; clearTimeout(quiet); if (conn && conn.mac) keepMac(conn.name, conn.mac); msg = ''; msgErr = false; if (ask && ask.retry) ask = null; render(); }
  const H = {
    onMove(m, t, ct){ heardNow(); const was = st && solvedAny(st); if (st) st = Cube.apply(st, m);
      if (ck && ck.step < 3){ checkTurn(m); return; }
      emit('move', {m, t, ct}); if (st && solvedAny(st)!==was) render(); else live(); },
    // the cube's own idea of where it is: wins over the turns counted here (a dropped message can't leave them out of step)
    onFacelets(f){ heardNow(); if (f && f.length===54){ const was = st && st.join('');
        if (ck && was && was!==f) ck.mismatch = (ck.mismatch||0) + 1;
        st = f.split(''); if (was!==f){ if (was) logNote('caught up with the cube'); emit('state'); live(); if (!was || solvedAny(st)!==solvedAny(was.split(''))) render(); } }
      else if (!st) render(); },
    onBattery(p){ if (p===bat) return; bat = p; render(); },
    onInfo(s){ info.push(s); if (info.length > 6) info.shift(); },
    onReconnect(k){ if (k==='trying'){ back = true; msg = 'Lost the cube for a moment. Reconnecting…'; msgErr = false; render(); }
      else if (k==='back'){ back = false; msg = ''; render(); emit('state'); } },
    onDisconnect(){ const was = conn; if (was) lastLog = was.log(); conn = null; st = null; bat = null; heard = false; ask = null; ck = null; back = false; clearTimeout(quiet);
      if (was){ msg = 'The cube disconnected. Turn it on and connect again.'; msgErr = true; } emit('conn'); render(); },
    cachedMac: n => { const m = macs()[n]; return okMac(m) ? m : null; },
    askMac: (name, guess) => new Promise(res => { ask = {name, guess, res}; render(); setTimeout(()=>{ const i = document.querySelector('.cubehost:not([hidden]) .cbmac input'); if (i) i.focus(); }, 50); })};
  const notes = [];
  const logNote = s => { notes.push(`${(performance.now()/1000).toFixed(2)} page: ${s}`); if (notes.length > 30) notes.shift(); };
  async function connect(){ if (busy || conn) return; busy = true; msg = 'Opening the cube list…'; msgErr = false; render();
    try { await load(); } catch(e){ busy = false; msg = "Couldn't load the smart cube code. Check your internet, then try again."; msgErr = true; render(); return; }
    heard = false; st = null; bat = null; info = []; ck = null; lastLog = []; notes.length = 0;
    try { conn = await window.SmartCube.connect(H); lastName = conn.name; busy = false; if (!heard){ msg = 'Connected. Waiting for the cube to say hello…'; msgErr = false; } else if (conn.mac) keepMac(conn.name, conn.mac); emit('conn'); render();
      // nothing heard: usually a wrong address (each message comes out as noise); let them fix it without reconnecting
      clearTimeout(quiet); quiet = setTimeout(()=>{ if (conn && !heard){ msg = "Connected, but the cube isn't making sense yet. If its address below is wrong, fix it."; msgErr = true; ask = {name:conn.name, guess:conn.mac, retry:true, res:m=>{ if (m && conn){ conn.mac = m; conn.setMac(m); } }}; render(); } }, 5000);
    } catch(e){ busy = false; conn = null; ask = null; const n = e && (e.name || ''), w = (e && e.message) || ''; lastLog = (e && e.log) || [];
      msg = n==='NotFoundError' && !w.includes('Bluetooth adapter') ? '' : w==='nomac' ? "Cube Lab needs the cube's address to talk to it. Try again and enter it when asked." : w==='unknown' ? "That cube isn't one Cube Lab can talk to yet."
        : n==='SecurityError' || n==='NotAllowedError' ? 'This browser has Bluetooth turned off. A school or work device may block it.'
        : n==='NotFoundError' ? 'Bluetooth is off on this device. Turn it on, then try again.' : "Couldn't connect. Make sure the cube is on and close by, then try again.";
      msgErr = !!msg; render(); } }
  function disconnect(){ if (!conn) return; const c = conn; lastLog = c.log(); conn = null; st = null; bat = null; heard = false; msg = ''; ck = null; c.disconnect(); emit('conn'); render(); }
  function markSolved(){ if (!conn) return; st = S0.slice(); logNote('marked solved'); try { conn.markSolved(); } catch(e){} emit('state'); live(); render(); }
  // ---- cube check: R U R' U' then back, white on top and green in front; checks the turns come through as made and the cube agrees where it is ----
  const STEP1 = ['R','U',"R'","U'"], STEP2 = ['U','R',"U'","R'"];
  const inv = m => m.endsWith("'") ? m[0] : m + "'";
  const OPP = {U:'D', D:'U', R:'L', L:'R', F:'B', B:'F'};
  function checkStart(){ if (!conn || !heard || !st) return; ck = {step:1, seen:[], start:st.slice(), held:false, mismatch:0, res:''}; logNote('cube check started'); render(); }
  function checkTurn(m){ const qs = m.endsWith('2') ? [m[0], m[0]] : [m]; for (const q of qs) ck.seen.push(q);
    if (ck.seen.length < 4){ render(); return; }
    const s = ck.seen.slice(0, 4), want = ck.step===1 ? STEP1 : STEP2;
    if (s.join(' ')===want.join(' ')){ if (ck.step===1){ ck.step = 2; ck.seen = []; } else checkEnd(); render(); return; }
    // the same pattern on two other side-by-side faces: held another way, which is fine
    const a = s[0][0], b = s[1][0], cw = !s[0].endsWith("'") && !s[1].endsWith("'"), pat = s[2]===inv(s[0]) && s[3]===inv(s[1]);
    if (pat && cw && a!==b && OPP[a]!==b){ ck.held = true; if (ck.step===1){ ck.step = 2; ck.seen = []; } else checkEnd(); render(); return; }
    if (ck.step===1 && pat && !cw && a!==b && OPP[a]!==b){ ck.step = 3; ck.ok = false; ck.res = `The turns came through backwards (${s.join(' ')}). This is a bug in Cube Lab for this cube.`; logNote('check failed: backwards ' + s.join(' ')); render(); return; }
    ck.step = 3; ck.ok = false; ck.res = `Cube Lab saw ${s.join(' ')} instead of ${want.join(' ')}. If you turned something else, try again. If not, please report it.`; logNote('check failed: saw ' + s.join(' ')); render(); }
  function checkEnd(){ ck.step = 3; const back = st && st.join('')===ck.start.join('');
    if (!back){ ck.ok = false; ck.res = "After turning it back, Cube Lab's copy of the cube doesn't match where it started. Please report it."; logNote('check failed: state differs'); return; }
    // ask the cube where it is, and compare with the turns counted here
    try { conn.refresh(); } catch(e){}
    ck.res = 'Checking with the cube…';
    setTimeout(()=>{ if (!ck || ck.step!==3 || ck.ok!==undefined) return;
      ck.ok = !ck.mismatch; ck.res = ck.ok ? `${conn ? conn.brand || 'This' : 'This'} cube works with Cube Lab: every turn came through and the cube agrees where it is.${ck.held ? ' (You were holding it a different way, which is fine.)' : ''}`
        : "The turns came through, but the cube's own state didn't match Cube Lab's. Please report it.";
      logNote('check ' + (ck.ok ? 'passed' : 'failed: cube state differs')); render(); }, 1500); }
  // ---- reports: everything needed to fix a cube (no address in full: it's half hidden) ----
  function reportText(kind){ const c = conn, mac = c && c.mac ? c.mac.replace(/^(.{11}).*$/, '$1:xx:xx') : '';
    const log = (c ? c.log() : lastLog).concat(notes).slice(-90);
    return [`Cube Lab ${document.documentElement.dataset.build || 'dev'} (${document.documentElement.dataset.built || ''})`,
      `What happened: ${kind==='works' ? 'the cube check passed' : ck && ck.res ? ck.res : msg || 'a problem with a smart cube'}`,
      `Cube: ${c ? c.name : lastName || 'not connected'}${c ? ` (${c.brand || 'unknown brand'}, ${c.proto || 'unknown protocol'})` : ''}${mac ? `, address ${mac}` : ''}${bat!==null ? `, battery ${bat}%` : ''}`,
      ...info.map(s=>'Cube says: ' + s),
      `Browser: ${navigator.userAgent}`,
      '', 'Log:', ...log].join('\n'); }
  function reportURL(kind){ const name = conn ? conn.name : lastName || 'smart cube';
    const title = kind==='works' ? `Smart cube works: ${name}` : `Smart cube problem: ${name}`;
    let body = reportText(kind) + '\n';
    while (encodeURIComponent(body).length > 6500){ const lines = body.split('\n'); const at = lines.indexOf('Log:'); if (at < 0 || lines.length <= at + 2) break; lines.splice(at + 1, 1); body = lines.join('\n'); }
    return `${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`; }
  async function copyReport(kind, el){ const t = reportText(kind), m = el.querySelector('.cbcopied');
    try { await navigator.clipboard.writeText(t); if (m){ m.textContent = 'Copied.'; } } catch(e){ if (m) m.textContent = "Couldn't copy here."; } }
  // the panel: drawn into every .cubehost on the page that's showing
  const reportRow = kind => `<div class="row cbrep"><a class="btn alt sm" href="${esc(reportURL(kind))}" target="_blank" rel="noopener" data-sc="gh">${kind==='works' ? 'Report that it works' : 'Report on GitHub'}</a><button class="linkbtn" data-sc="copy" data-kind="${kind}">Copy report</button><span class="stats cbcopied" aria-live="polite"></span></div>`;
  function checkHTML(){ if (!ck) return '';
    const seen = ck.seen.map(m=>`<code>${esc(m)}</code>`).join(' ');
    if (ck.step < 3) return `<div class="cbcheck"><b>Cube check, step ${ck.step} of 2</b><p class="stats">${ck.step===1 ? 'Hold the cube white on top and green in front, then turn <b>R U R\' U\'</b>.' : 'Now turn it back: <b>U R U\' R\'</b>.'}</p><p class="cbseen">${seen || '<span class="stats">Waiting for your turns…</span>'}</p><div class="row"><button class="linkbtn" data-sc="ckoff">Stop the check</button></div></div>`;
    return `<div class="cbcheck ${ck.ok===true ? 'ok' : ck.ok===false ? 'bad' : ''}"><b>${ck.ok===true ? 'Cube check passed' : ck.ok===false ? 'Cube check found a problem' : 'Cube check'}</b><p class="stats">${esc(ck.res)}</p>
      ${ck.ok===undefined ? '' : reportRow(ck.ok ? 'works' : 'problem')}<div class="row"><button class="linkbtn" data-sc="ckagain">Check again</button><button class="linkbtn" data-sc="ckoff">Done</button></div></div>`; }
  // the cube's Bluetooth address, when the browser won't read it (GAN, MoYu32 and some QiYi cubes need it to talk)
  const macHTML = () => `<div class="cbmac"><label class="label">${esc(ask.name)}'s Bluetooth address</label><div class="row"><input class="textin mono" value="${esc(ask.guess||'')}" placeholder="AB:12:34:56:78:9A" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Cube Bluetooth address"><button class="btn sm" data-sc="mac">Use it</button><button class="linkbtn" data-sc="nomac">Cancel</button></div>
    <p class="rec">${/CrOS|Linux/.test(navigator.userAgent) ? "This browser can't read it from the cube." : "Chrome doesn't share it with sites."} To find it, open <code>chrome://bluetooth-internals</code> in a new tab and look under Devices for your cube.${/CrOS|Linux/.test(navigator.userAgent) ? '' : ' To skip this step next time, turn on <code>chrome://flags/#enable-experimental-web-platform-features</code>.'} Cube Lab remembers it after this.</p></div>`;
  function barHTML(extra, canHide){
    if (!conn) return `<div class="cubebar"><div class="cbtop"><button class="btn sm" data-sc="on"${busy?' disabled':''}>${busy?'Connecting…':'Connect smart cube'}</button><span class="row" style="gap:12px">${BRANDS.every(b => CONFIRMED.includes(b)) ? '' : '<span class="beta">Beta</span>'}${canHide && !busy ? '<button class="linkbtn" data-sc="hide" title="Hide this panel. Turn it back on in Settings.">Hide</button>' : ''}</span></div>
      ${ask ? macHTML() : `<p class="stats cbmsg${msgErr?' err':''}">${esc(msg || 'GAN, MoYu (AI 2023 and WeiLong V10 AI), QiYi and GiiKER cubes. Turn the cube on, then pick it from the list.')}</p>`}${msgErr && lastLog.length && !ask ? reportRow('problem') : ''}</div>`;
    const known = !!st, sv = known && solvedAny(st), beta = !CONFIRMED.includes(conn.brand);
    const note = msg ? msg : !heard ? 'Waiting for the cube…' : !known ? "Solve the cube, then tap It's solved so Cube Lab knows where it is." : '';
    return `<div class="cubebar"><div class="cbtop"><span class="cbname"><i class="cbdot ${back ? 'wait' : heard && known ? 'on' : 'wait'}"></i>${esc(conn.name)}${bat!==null ? ` <small>${bat}%</small>` : ''}${beta ? '<span class="beta">Beta</span>' : ''}</span>
      <span class="row" style="gap:12px">${sv ? '' : `<button class="linkbtn" data-sc="solved" title="Tell Cube Lab the cube is solved right now">It's solved</button>`}${heard && known && !ck ? '<button class="linkbtn" data-sc="check" title="Check that this cube works with Cube Lab">Check it</button>' : ''}<button class="linkbtn" data-sc="off">Disconnect</button></span></div>
      ${ask ? macHTML() : ''}
      ${note ? `<p class="stats cbmsg${msgErr?' err':''}">${esc(note)}</p>` : ''}${ck ? checkHTML() : extra || ''}</div>`; }
  const hosts = new Map();   // container id → [extra HTML for that spot, what to redraw after, what Hide does there (if it can be hidden)]
  function render(){ for (const [id, [fx, after, hide]] of hosts){ const el = $('#'+id); if (!el || el.hidden) continue; el.innerHTML = barHTML(fx ? fx() : '', !!hide); const lb = el.querySelector('.cblive .stage3d'); if (lb){ liveBox = lb; liveFresh = true; } if (after && !ck) try { after(); } catch(e){} } live(); }
  function host(id, fx, after, hide){ hosts.set(id, [fx, after, hide]); const el = $('#'+id); if (!el || el.dataset.scOn) return; el.dataset.scOn = '1';
    el.addEventListener('click', e=>{ const b = e.target.closest('[data-sc]'); if (!b) return; const a = b.dataset.sc;
      if (a==='gh') return;   // the link opens the GitHub issue itself
      if (a==='hide'){ const h = (hosts.get(id) || [])[2]; if (h) h(); return; }
      if (a==='on') connect(); else if (a==='off') disconnect(); else if (a==='solved') markSolved();
      else if (a==='check' || a==='ckagain') checkStart(); else if (a==='ckoff'){ ck = null; emit('state'); render(); }
      else if (a==='copy') copyReport(b.dataset.kind, el);
      else if (a==='mac' || a==='nomac'){ const v = a==='mac' ? (el.querySelector('.cbmac input')||{}).value : null; if (a==='mac' && !okMac(v)){ msg = 'That address should look like AB:12:34:56:78:9A.'; msgErr = true; render(); return; }
        const k = ask; ask = null; msg = ''; msgErr = false; if (k) k.res(v ? v.trim().toUpperCase().replace(/-/g, ':') : null); render(); } });
    el.addEventListener('keydown', e=>{ if (e.key==='Enter' && e.target.matches('.cbmac input')){ e.preventDefault(); const b = el.querySelector('[data-sc="mac"]'); if (b) b.click(); } }); }
  // live 3D cube inside a panel (white on top, green in front)
  let liveBox = null;
  function live(){ if (!liveBox || !liveBox.isConnected || liveBox.closest('[hidden]')) return; const s = st ? st.map(c=>WCA3[c]) : Array(54).fill('X'); Cube3D.mount(liveBox, s, liveFresh, true, true); liveFresh = false; }
  const setLive = el => { if (el !== liveBox) liveFresh = true; liveBox = el; live(); };
  return { supported, connect, disconnect, markSolved, host, render, setLive, solvedAny, sameAnyRot, on:f=>subs.add(f), off:f=>subs.delete(f), reportText, reportURL,
    get state(){ return st; }, get connected(){ return !!conn && heard; }, get known(){ return !!st; }, get name(){ return conn ? conn.name : ''; }, get checking(){ return !!ck; } };
})();
