// Cube Lab smart cubes over Web Bluetooth (Chrome and Edge on computers and Android; Bluefy on iPhone and iPad).
// Loaded only when someone taps Connect, so it never slows the page down.
//
// Brands and where each protocol comes from:
//  - GAN Gen2, Gen3 and Gen4 cubes, and the MoYu AI 2023 (which speaks GAN's Gen2 protocol with its own key):
//    ported from gan-web-bluetooth by Andy Fedotov (MIT, https://github.com/afedotov/gan-web-bluetooth).
//  - QiYi cubes (QY-SC, Tornado V4 AI), the MoYu WeiLong V10 AI (MoYu32) and GiiKER / Xiaomi cubes: written for this file
//    from published protocol details (Flying-Toast's QiYi notes, the giiker library by Koki Takahashi, MIT), each checked
//    field by field against csTimer's working implementation (GPL; facts only, no code copied).
// AES-128 below is written for this file (checked against the FIPS-197 test vector in tests/test_site.py).
//
// SmartCube.connect(h) asks the browser for a cube and returns {name, brand, proto, markSolved(), disconnect(), log()}.
// h.onMove(move, hostMs, cubeMs)  one quarter or half turn in WCA letters, white on top and green in front (R, U', F2...)
// h.onFacelets(str)               the whole cube, 54 letters in URFDLB order (null = the cube can't say)
// h.onBattery(percent), h.onDisconnect(), h.onReconnect(state: 'trying' | 'back' | 'gone'), h.onInfo(text)
// h.askMac(deviceName, guess) → Promise<'AA:BB:CC:DD:EE:FF' | null>, h.cachedMac(deviceName)
(function(){
'use strict';

// ---------- AES-128 ----------
const SBOX = new Uint8Array(256), INV = new Uint8Array(256);
(() => { let p = 1, q = 1;
  do { p = p ^ ((p << 1) & 0xff) ^ (p & 0x80 ? 0x1b : 0);
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff; if (q & 0x80) q ^= 0x09;
    const x = q ^ ((q << 1 | q >> 7) & 0xff) ^ ((q << 2 | q >> 6) & 0xff) ^ ((q << 3 | q >> 5) & 0xff) ^ ((q << 4 | q >> 4) & 0xff) ^ 0x63;
    SBOX[p] = x; INV[x] = p; } while (p !== 1);
  SBOX[0] = 0x63; INV[0x63] = 0; })();
const xt = b => ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 0xff;
const mul = (a, b) => { let r = 0; while (b){ if (b & 1) r ^= a; a = xt(a); b >>= 1; } return r; };
function expand(key){ const w = new Uint8Array(176); w.set(key); let rc = 1;
  for (let i = 16; i < 176; i += 4){ let t = w.slice(i - 4, i);
    if (i % 16 === 0){ t = new Uint8Array([SBOX[t[1]] ^ rc, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]]); rc = xt(rc); }
    for (let j = 0; j < 4; j++) w[i + j] = w[i - 16 + j] ^ t[j]; }
  return w; }
function encBlock(w, b){ const s = Uint8Array.from(b); for (let i = 0; i < 16; i++) s[i] ^= w[i];
  for (let r = 1; r <= 10; r++){ const t = new Uint8Array(16);
    for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) t[c*4 + row] = SBOX[s[((c + row) % 4)*4 + row]];
    if (r < 10) for (let c = 0; c < 4; c++){ const a = t.slice(c*4, c*4 + 4);
      t[c*4] = xt(a[0]) ^ xt(a[1]) ^ a[1] ^ a[2] ^ a[3]; t[c*4+1] = a[0] ^ xt(a[1]) ^ xt(a[2]) ^ a[2] ^ a[3];
      t[c*4+2] = a[0] ^ a[1] ^ xt(a[2]) ^ xt(a[3]) ^ a[3]; t[c*4+3] = xt(a[0]) ^ a[0] ^ a[1] ^ a[2] ^ xt(a[3]); }
    for (let i = 0; i < 16; i++) s[i] = t[i] ^ w[r*16 + i]; }
  return s; }
function decBlock(w, b){ const s = Uint8Array.from(b); for (let i = 0; i < 16; i++) s[i] ^= w[160 + i];
  for (let r = 9; r >= 0; r--){ const t = new Uint8Array(16);
    for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) t[((c + row) % 4)*4 + row] = INV[s[c*4 + row]];
    for (let i = 0; i < 16; i++) t[i] ^= w[r*16 + i];
    if (r > 0) for (let c = 0; c < 4; c++){ const a = t.slice(c*4, c*4 + 4);
      t[c*4] = mul(a[0],14) ^ mul(a[1],11) ^ mul(a[2],13) ^ mul(a[3],9); t[c*4+1] = mul(a[0],9) ^ mul(a[1],14) ^ mul(a[2],11) ^ mul(a[3],13);
      t[c*4+2] = mul(a[0],13) ^ mul(a[1],9) ^ mul(a[2],14) ^ mul(a[3],11); t[c*4+3] = mul(a[0],11) ^ mul(a[1],13) ^ mul(a[2],9) ^ mul(a[3],14); }
    s.set(t); }
  return s; }
const AES = { expand, encBlock, decBlock };

// ---------- shared ----------
const now = () => performance.now();
const uuid = s => s.length === 4 ? `0000${s}-0000-1000-8000-00805f9b34fb` : s;
const sum = a => a.reduce((x, y) => x + y, 0);
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const bitsOf = msg => Array.from(msg, b => (b + 0x100).toString(2).slice(1)).join('');
// a bit reader over a message: n bits from bit `at`, 16 and 32 bit words big or little endian
function reader(msg){ const bits = bitsOf(msg);
  return (at, n, le) => { if (n <= 8) return parseInt(bits.slice(at, at + n), 2);
    const by = []; for (let i = 0; i < n/8; i++) by.push(parseInt(bits.slice(at + 8*i, at + 8*i + 8), 2)); if (le) by.reverse();
    return by.reduce((v, b) => v * 256 + b, 0); }; }
// corners and edges (Kociemba numbering by default) to 54 facelets in URFDLB order
const CF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
function facelets(cp, co, ep, eo, cf, ef){ cf = cf || CF; ef = ef || EF; const f = 'URFDLB'.split('').flatMap(c => Array(9).fill(c));
  for (let i = 0; i < 8; i++){ if (!(cp[i] >= 0 && cp[i] < 8)) return null; for (let k = 0; k < 3; k++) f[cf[i][(k + co[i]) % 3]] = 'URFDLB'[Math.floor(cf[cp[i]][k] / 9)]; }
  for (let i = 0; i < 12; i++){ if (!(ep[i] >= 0 && ep[i] < 12)) return null; for (let k = 0; k < 2; k++) f[ef[i][(k + eo[i]) % 2]] = 'URFDLB'[Math.floor(ef[ep[i]][k] / 9)]; }
  return f.join(''); }
const SOLVED = 'URFDLB'.split('').map(c => c.repeat(9)).join('');
const macBytes = mac => (mac || '').split(/[:\-\s]+/).map(x => parseInt(x, 16));
const okMac = mac => { const b = macBytes(mac); return b.length === 6 && b.every(x => x >= 0 && x <= 255); };
const macStr = b => Array.from(b, x => x.toString(16).toUpperCase().padStart(2, '0')).join(':');
// the two-block AES-CBC used by GAN and MoYu: the key and iv are salted with the cube's MAC (bytes reversed), then
// a 16 byte block at the start and one at the end are each CBC'd with that iv
function cbcCrypt(k, mac){ const salt = macBytes(mac).reverse(), key = k.key.slice(), iv = k.iv.slice();
  for (let i = 0; i < 6; i++){ key[i] = (k.key[i] + salt[i]) % 0xff; iv[i] = (k.iv[i] + salt[i]) % 0xff; }
  const w = AES.expand(key);
  const enc = (buf, at) => { const b = buf.slice(at, at + 16); for (let i = 0; i < 16; i++) b[i] ^= iv[i]; buf.set(AES.encBlock(w, b), at); };
  const dec = (buf, at) => { const b = AES.decBlock(w, buf.slice(at, at + 16)); for (let i = 0; i < 16; i++) b[i] ^= iv[i]; buf.set(b, at); };
  return { encrypt(d){ const r = Uint8Array.from(d); enc(r, 0); if (r.length > 16) enc(r, r.length - 16); return r; },
           decrypt(d){ const r = Uint8Array.from(d); if (r.length > 16) dec(r, r.length - 16); dec(r, 0); return r; } }; }

// ---------- GAN (Gen2, Gen3, Gen4) and MoYu AI 2023 ----------
const GAN = {
  gen2: {svc:'6e400001-b5a3-f393-e0a9-e50e24dc4179', cmd:'28be4a4a-cd67-11e9-a32f-2a2ae2dbcce4', st:'28be4cb6-cd67-11e9-a32f-2a2ae2dbcce4'},
  gen3: {svc:'8653000a-43e6-47b7-9cb0-5fc21d4ae340', cmd:'8653000c-43e6-47b7-9cb0-5fc21d4ae340', st:'8653000b-43e6-47b7-9cb0-5fc21d4ae340'},
  gen4: {svc:'00000010-0000-fff7-fff6-fff5fff4fff0', cmd:uuid('fff5'), st:uuid('fff6')}};
const GAN_CIC = Array.from({length:256}, (_, i) => (i << 8) | 0x01);
const GAN_KEYS = [
  {key:[0x01,0x02,0x42,0x28,0x31,0x91,0x16,0x07,0x20,0x05,0x18,0x54,0x42,0x11,0x12,0x53], iv:[0x11,0x03,0x32,0x28,0x21,0x01,0x76,0x27,0x20,0x95,0x78,0x14,0x32,0x12,0x02,0x43]},
  {key:[0x05,0x12,0x02,0x45,0x02,0x01,0x29,0x56,0x12,0x78,0x12,0x76,0x81,0x01,0x08,0x03], iv:[0x01,0x44,0x28,0x06,0x86,0x21,0x22,0x28,0x51,0x05,0x08,0x31,0x82,0x02,0x21,0x06]}];
const ganCrypt = cbcCrypt;
const ganState = (rd, cpAt, coAt, epAt, eoAt) => { const cp = [], co = [], ep = [], eo = [];
  for (let i = 0; i < 7; i++){ cp.push(rd(cpAt + i*3, 3)); co.push(rd(coAt + i*2, 2)); } cp.push(28 - sum(cp)); co.push((3 - sum(co) % 3) % 3);
  for (let i = 0; i < 11; i++){ ep.push(rd(epAt + i*4, 4)); eo.push(rd(eoAt + i, 1)); } ep.push(66 - sum(ep)); eo.push((2 - sum(eo) % 2) % 2);
  return facelets(cp, co, ep, eo); };
const FACE6 = [2, 32, 8, 1, 16, 4], HIST6 = [1, 5, 3, 0, 4, 2];

// Gen2: GAN Mini ui FreePlay, GAN12 ui (FreePlay), GAN356 i Carry (S), GAN356 i3, Monster Go 3Ai, MoYu AI 2023
function gen2(){ let lastSerial = -1, lastMove = 0, cubeT = 0;
  return {
    cmd(t){ const m = new Uint8Array(20); if (t==='facelets') m[0] = 0x04; else if (t==='hardware') m[0] = 0x05; else if (t==='battery') m[0] = 0x09;
      else if (t==='reset') m.set([0x0A,0x05,0x39,0x77,0x00,0x00,0x01,0x23,0x45,0x67,0x89,0xAB]); else return null; return m; },
    handle(msg, out){ const rd = reader(msg), type = rd(0, 4), t = now();
      if (type === 0x02 && lastSerial !== -1){ const serial = rd(4, 8), diff = Math.min((serial - lastSerial) & 0xff, 7); lastSerial = serial;
        if (diff > 1) out.log(`missed ${diff - 1} turn${diff > 2 ? 's' : ''}, recovered from the message`);
        for (let i = diff - 1; i >= 0; i--){ const face = rd(12 + 5*i, 4), dir = rd(16 + 5*i, 1); let el = rd(47 + 16*i, 16); if (!el) el = t - lastMove; cubeT += el;
          if (face < 6) out.move('URFDLB'[face] + (dir ? "'" : ''), i === 0 ? t : null, cubeT); }
        if (diff > 0) lastMove = t; }
      else if (type === 0x04){ const serial = rd(4, 8), first = lastSerial === -1; if (first) lastSerial = serial;
        // only a state that's caught up with the turns already read (a later one would count turns twice)
        if (first || serial === lastSerial) out.facelets(ganState(rd, 12, 33, 47, 91)); }
      else if (type === 0x05){ let nm = ''; for (let i = 0; i < 8; i++) nm += String.fromCharCode(rd(40 + i*8, 8)); out.info(`hardware ${nm.replace(/\0/g, '').trim()} hw ${rd(8,8)}.${rd(16,8)} sw ${rd(24,8)}.${rd(32,8)}`); }
      else if (type === 0x09) out.battery(Math.min(rd(8, 8), 100));
      else if (type === 0x0D) out.bye(); } }; }

// Gen3 (GAN356 i Carry 2) and Gen4 (GAN12 ui Maglev, GAN14 ui FreePlay): moves carry a 16 bit serial; a missed one is asked for again
function gen34(g4){ let serial = -1, lastSerial = -1, lastLocal = null, buf = [], hw = {};
  const H = g4 ? {mv:0x01, hist:0xD1, fl:0xED, bat:0xEF, bye:0xEA} : {mv:0x01, hist:0x06, fl:0x02, bat:0x10, bye:0x11, hw:0x07};
  const inRange = (a, b, s, ca, cb) => ((b - a) & 0xff) >= ((s - a) & 0xff) && (ca || ((a - s) & 0xff) > 0) && (cb || ((b - s) & 0xff) > 0);
  function history(send, s, n){ const m = new Uint8Array(g4 ? 20 : 16); if (s % 2 === 0) s = (s - 1) & 0xff; if (n % 2 === 1) n++; n = Math.min(n, s + 1);
    m.set([g4 ? 0xD1 : 0x68, g4 ? 0x04 : 0x03, s, 0, n, 0]); send(m); }
  function evict(out, send){ while (buf.length){ const h = buf[0], d = lastSerial === -1 ? 1 : (h.serial - lastSerial) & 0xff;
      if (d > 1){ if (send){ out.log(`missed ${d - 1} turn${d > 2 ? 's' : ''}, asking the cube for them`); history(send, h.serial, d); } break; } buf.shift(); lastSerial = h.serial; out.move(h.move, h.local, h.cube); }
    if (send && buf.length > 16){ out.log('too many missed turns, reconnecting'); out.bye(); } }
  return {
    cmd(t){ const m = new Uint8Array(g4 ? 20 : 16);
      if (g4){ if (t==='facelets') m.set([0xDD,0x04,0x00,0xED,0x00,0x00]); else if (t==='hardware') m.set([0xDF,0x03,0x00,0x00,0x00]); else if (t==='battery') m.set([0xDD,0x04,0x00,0xEF,0x00,0x00]);
        else if (t==='reset') m.set([0xD2,0x0D,0x05,0x39,0x77,0x00,0x00,0x01,0x23,0x45,0x67,0x89,0xAB,0x00,0x00,0x00]); else return null; }
      else { if (t==='facelets') m.set([0x68,0x01]); else if (t==='hardware') m.set([0x68,0x04]); else if (t==='battery') m.set([0x68,0x07]);
        else if (t==='reset') m.set([0x68,0x05,0x05,0x39,0x77,0x00,0x00,0x01,0x23,0x45,0x67,0x89,0xAB,0x00,0x00,0x00]); else return null; }
      return m; },
    handle(msg, out, send){ const rd = reader(msg), t = now(); let o = 0;
      if (!g4){ if (rd(0, 8) !== 0x55) return; o = 8; }
      const type = rd(o, 8), len = rd(o + 8, 8); if (!g4 && !len) return;
      const b = o + 16;   // first data bit
      if (type === H.mv){ if (lastSerial === -1) return; lastLocal = t;
        const ct = rd(b, 32, true), s = serial = rd(b + 32, 16, true), dir = rd(b + 48, 2), face = FACE6.indexOf(rd(b + 50, 6));
        if (face >= 0) buf.push({serial:s & 0xff, move:'URFDLB'[face] + (dir ? "'" : ''), local:t, cube:ct}); evict(out, send); }
      else if (type === H.hist){ const start = rd(b, 8), n = (len - 1) * 2;
        for (let i = 0; i < n; i++){ const face = HIST6.indexOf(rd(b + 8 + 4*i, 3)), dir = rd(b + 11 + 4*i, 1); if (face < 0) continue;
          const mv = {serial:(start - i) & 0xff, move:'URFDLB'[face] + (dir ? "'" : ''), local:null, cube:null};
          if (buf.length){ if (buf.some(e => e.serial === mv.serial) || !inRange(lastSerial, buf[0].serial, mv.serial)) continue; if (mv.serial === ((buf[0].serial - 1) & 0xff)) buf.unshift(mv); }
          else if (inRange(lastSerial, serial & 0xff, mv.serial, false, true)) buf.unshift(mv); }
        evict(out); }
      else if (type === H.fl){ const s = serial = rd(b, 16, true), first = lastSerial === -1;
        if (!first && lastLocal !== null && t - lastLocal > 500){ const d = ((s & 0xff) - lastSerial) & 0xff; if (d > 0 && (s & 0xff) !== 0) history(send, buf.length ? buf[0].serial : ((s & 0xff) + 1) & 0xff, d + 1); }
        if (first) lastSerial = s & 0xff;
        // only a state that's caught up with the turns already read (a later one would count turns twice)
        if (first || ((s & 0xff) === lastSerial && !buf.length)) out.facelets(ganState(rd, b + 16, b + 37, b + 53, b + 97)); }
      else if (type === H.bat) out.battery(Math.min(g4 ? rd(8 + len*8, 8) : rd(b, 8), 100));
      else if (!g4 && type === H.hw){ let nm = ''; for (let i = 0; i < 5; i++) nm += String.fromCharCode(rd(32 + i*8, 8)); out.info(`hardware ${nm.replace(/\0/g, '').trim()} sw ${rd(72,4)}.${rd(76,4)} hw ${rd(80,4)}.${rd(84,4)}`); }
      else if (g4 && type >= 0xFA && type <= 0xFE){ if (type === 0xFC){ let nm = ''; for (let i = 0; i < len - 1; i++) nm += String.fromCharCode(rd(24 + i*8, 8)); hw.name = nm; }
        if (type === 0xFD) hw.sw = `${rd(24,4)}.${rd(28,4)}`; if (type === 0xFE) hw.hw = `${rd(24,4)}.${rd(28,4)}`; if (hw.name && hw.sw && hw.hw){ out.info(`hardware ${hw.name.replace(/\0/g, '').trim()} sw ${hw.sw} hw ${hw.hw}`); hw = {}; } }
      else if (type === H.bye) out.bye(); } }; }

// ---------- MoYu WeiLong V10 AI and other MoYu32 cubes ----------
// The same two-block AES-CBC as GAN with MoYu's own key. 20 byte messages; the first byte says what it is.
const MOYU32 = {svc:'0783b03e-7735-b5a0-1760-a305d2795cb0', rd:'0783b03e-7735-b5a0-1760-a305d2795cb1', wr:'0783b03e-7735-b5a0-1760-a305d2795cb2',
  key:{key:[21,119,58,92,103,14,45,31,23,103,42,19,155,103,82,87], iv:[17,35,38,37,134,42,44,59,85,6,127,49,126,103,33,87]}};
// a cube bound in MoYu's app advertises under part of the account id, an unbound one under 0x0000 (which crashed Chrome before 130)
const moyuCics = () => { const l = Array.from({length:255}, (_, i) => (i + 1) << 8), b = navigator.userAgentData && navigator.userAgentData.brands;
  const old = !!b && b.some(x => (x.brand === 'Google Chrome' || x.brand === 'Chromium') && parseInt(x.version, 10) < 130); return old ? l : [0x0000].concat(l); };
function moyu32(){ let cnt = -1, devT = 0;
  return {
    cmd(t){ const m = new Uint8Array(20); m[0] = {hardware:161, facelets:163, battery:164}[t] || 0; return m[0] ? m : null; },
    handle(msg, out){ const rd = reader(msg), type = rd(0, 8), t = now();
      if (type === 161){ let nm = ''; for (let i = 0; i < 8; i++) nm += String.fromCharCode(rd(8 + i*8, 8)); out.info(`hardware ${nm.replace(/\0/g, '').trim()} hw ${rd(72,8)}.${rd(80,8)} sw ${rd(88,8)}.${rd(96,8)}`); }
      else if (type === 163){ const n = rd(152, 8);
        // faces arrive in FBUDLR order, eight 3 bit colours each (the centre isn't sent)
        const ORD = [2, 5, 0, 3, 4, 1], f = [];
        for (const fi of ORD) for (let j = 0; j < 8; j++){ f.push('FBUDLR'[rd(8 + fi*24 + j*3, 3)]); if (j === 3) f.push('FBUDLR'[fi]); }
        const st = f.join(''); if (cnt === -1 || n === cnt){ cnt = n; out.facelets(/^[URFDLB]{54}$/.test(st) ? st : null); } }
      else if (type === 164) out.battery(Math.min(rd(8, 8), 100));
      else if (type === 165){ const n = rd(88, 8); if (cnt === -1 || n === cnt) return;
        let d = (n - cnt) & 0xff; cnt = n; if (d > 5){ out.log(`missed ${d - 5} turns, asking for the whole cube`); d = 5; out.resync(); } else if (d > 1) out.log(`missed ${d - 1} turn${d > 2 ? 's' : ''}, recovered from the message`);
        // the newest turn is first; each has the gap in ms since the one before it
        const mv = [], gap = []; for (let i = 0; i < 5; i++){ const m = rd(96 + i*5, 5); mv.push(m < 12 ? 'FBUDLR'[m >> 1] + (m & 1 ? "'" : '') : null); gap.push(rd(8 + i*16, 16)); }
        let acc = 0; const at = []; for (let i = 0; i < d; i++){ at[i] = acc; acc += gap[i]; }
        // the cube's clock: each turn's gap added to the last one's time
        for (let i = d - 1; i >= 0; i--){ devT += gap[i]; if (mv[i]) out.move(mv[i], i === 0 ? t : null, devT, at[i]); } } } }; }

// ---------- QiYi ----------
// 0xFE, length, opcode, a 4 byte timestamp (in 1/1.6 ms), then the data; CRC-16/MODBUS at the end; AES-128-ECB, zero padded
const QIYI = {svc:uuid('fff0'), ch:uuid('fff6'), cic:0x0504, key:[0x57,0xb1,0xf9,0xab,0xcd,0x5a,0xe8,0xa7,0x9c,0xb9,0x8c,0xe7,0x57,0x8c,0x51,0x08]};
const QIYI_MOVES = {1:"L'",2:'L',3:"R'",4:'R',5:"D'",6:'D',7:"U'",8:'U',9:"F'",10:'F',11:"B'",12:'B'};
// CRC-16/MODBUS: reflected 0x8005 (0xA001), starts at 0xFFFF
function crc16(b){ let c = 0xffff; for (const x of b){ c ^= x; for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xa001 : c >>> 1; } return c; }
function qiyiFrame(body){ const n = body.length + 2, m = new Uint8Array(n); m.set(body); const c = crc16(body); m[n - 2] = c & 0xff; m[n - 1] = c >> 8; return m; }
function qiyiCrypt(){ const w = AES.expand(QIYI.key);
  return { encrypt(m){ const n = Math.ceil(m.length / 16) * 16, p = new Uint8Array(n); p.set(m); const r = new Uint8Array(n); for (let i = 0; i < n; i += 16) r.set(AES.encBlock(w, p.slice(i, i + 16)), i); return r; },
           decrypt(m){ const r = new Uint8Array(m.length - m.length % 16); for (let i = 0; i < r.length; i += 16) r.set(AES.decBlock(w, m.slice(i, i + 16)), i); return r; } }; }
// the cube's 54 stickers, two to a byte (low half first), in URFDLB order; colours 0-5 are L R D U F B
const qiyiFacelets = b => { const f = []; for (let i = 0; i < 54; i++) f.push('LRDUFB'[(b[i >> 1] >> ((i & 1) * 4)) & 0xf] || '?'); const s = f.join(''); return /^[URFDLB]{54}$/.test(s) ? s : null; };
function qiyi(mac){
  const setMac = m => { mac = m; };
  // hello: fixed bytes, then the MAC address backwards
  const hello = () => qiyiFrame(new Uint8Array([0xfe, 21, 0x00, 0x6b, 0x01, 0x00, 0x00, 0x22, 0x06, 0x00, 0x02, 0x08, 0x00, ...macBytes(mac).reverse()]));
  // an acknowledgement repeats the opcode and timestamp
  const ack = msg => qiyiFrame(new Uint8Array([0xfe, 0x09, msg[2], msg[3], msg[4], msg[5], msg[6]]));
  let lastTs = -1;
  return {
    hello, setMac,
    handle(msg, out, send){ if (msg[0] !== 0xfe) return; const n = msg[1]; if (n < 9 || n > msg.length) return;
      if (crc16(msg.slice(0, n)) !== 0){ out.log('message failed its checksum'); return; }
      const op = msg[2], ts = ((msg[3] << 24) | (msg[4] << 16) | (msg[5] << 8) | msg[6]) >>> 0, t = now();
      if (op === 0x02){ send(ack(msg)); if (n >= 36) out.battery(Math.min(msg[35], 100)); out.facelets(n >= 34 ? qiyiFacelets(msg.slice(7, 34)) : null); lastTs = ts; }
      else if (op === 0x04 || op === 0x05){ if (n >= 36) out.battery(Math.min(msg[35], 100)); out.facelets(n >= 34 ? qiyiFacelets(msg.slice(7, 34)) : null); }
      else if (op === 0x03){ send(ack(msg));
        // this turn, plus up to 9 earlier ones the message repeats (each a 4 byte timestamp and a turn), newest first: catches dropped messages
        const todo = [[msg[34], ts]];
        if (lastTs >= 0) while (todo.length < 10){ const o = 91 - 5 * todo.length, hts = ((msg[o] << 24) | (msg[o+1] << 16) | (msg[o+2] << 8) | msg[o+3]) >>> 0; if (hts <= lastTs) break; todo.push([msg[o+4], hts]); }
        if (todo.length > 1) out.log(`missed ${todo.length - 1} turn${todo.length > 2 ? 's' : ''}, recovered from the message`);
        for (let i = todo.length - 1; i >= 0; i--){ const mv = QIYI_MOVES[todo[i][0]]; if (mv) out.move(mv, i === 0 ? t : null, todo[i][1] / 1.6); }
        lastTs = ts;
        if (n >= 36) out.battery(Math.min(msg[35], 100));
        out.facelets(qiyiFacelets(msg.slice(7, 34))); } } }; }

// ---------- GiiKER / Xiaomi ----------
const GII = {svc:uuid('aadb'), ch:uuid('aadc'), sys:uuid('aaaa'), sysR:uuid('aaab'), sysW:uuid('aaac')};
// newer firmware adds a key stream to each byte (marked by 0xA7 in byte 18; byte 19 picks two offsets into this key)
const GII_KEY = [176,81,104,224,86,137,237,119,38,26,193,161,210,126,150,81,93,13,236,249,89,235,88,24,113,81,214,131,130,199,2,169,39,165,171,41];
// where each GiiKER corner and edge sits in the 54 facelets
const GII_CF = [[26,15,29],[20,8,9],[18,38,6],[24,27,44],[51,35,17],[45,11,2],[47,0,36],[53,42,33]];
const GII_EF = [[25,28],[23,12],[19,7],[21,41],[32,16],[5,10],[3,37],[30,43],[52,34],[48,14],[46,1],[50,39]];
function giikerNibbles(raw){ let b = Array.from(raw.slice(0, 20));
  if (b[18] === 0xa7){ const k1 = b[19] >> 4 & 0xf, k2 = b[19] & 0xf; b = b.slice(0, 18).map((x, i) => (x + GII_KEY[i + k1] + GII_KEY[i + k2]) & 0xff); }
  const v = []; for (const x of b){ v.push(x >> 4 & 0xf, x & 0xf); } return v; }
function giikerState(raw){ const v = giikerNibbles(raw), M = [-1, 1, -1, 1, 1, -1, 1, -1], cp = [], co = [], ep = [], eo = [];
  for (let i = 0; i < 8; i++){ cp.push(v[i] - 1); co.push((3 + v[i + 8] * M[i]) % 3); }
  for (let i = 0; i < 12; i++) ep.push(v[i + 16] - 1);
  for (let i = 0; i < 3; i++) for (let m = 8; m; m >>= 1) eo.push(v[i + 28] & m ? 1 : 0);
  const moves = []; for (let i = 32; i < 40; i += 2){ const f = 'BDLURF'[v[i] - 1], t = {1:'', 2:'2', 3:"'", 9:'2'}[v[i + 1]]; if (f && t !== undefined) moves.push(f + t); }
  return {facelets: facelets(cp, co, ep, eo, GII_CF, GII_EF), moves}; }

// ---------- connecting ----------
const supported = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
async function available(){ if (!supported()) return false; try { return navigator.bluetooth.getAvailability ? await navigator.bluetooth.getAvailability() : true; } catch (e) { return true; } }
const PREFIXES = ['GAN','MG','AiCube','QY-','XMD','WCU_MY3','Gi','Mi Smart','Hi-'];
const brandOf = n => /^(GAN|MG)/i.test(n) ? 'GAN' : /^AiCube/i.test(n) ? 'MoYu AI' : /^WCU_MY3/i.test(n) ? 'MoYu WeiLong' : /^(QY-|XMD)/i.test(n) ? 'QiYi' : /^(Gi|Mi Smart|Hi-)/i.test(n) ? 'GiiKER' : '';
// the MAC address from the cube's advertisement (Chrome needs the Experimental Web Platform features flag; Linux and ChromeOS never send it)
function advertisedMac(dev, kind){ return new Promise(res => {
  const plat = navigator.userAgentData && navigator.userAgentData.platform;
  if (typeof dev.watchAdvertisements !== 'function' || plat === 'Linux' || plat === 'Chrome OS') return res(null);
  const cics = kind === 'qiyi' ? [QIYI.cic] : kind === 'moyu32' ? moyuCics() : GAN_CIC;
  const ac = new AbortController(); let done = false;
  const fin = v => { if (done) return; done = true; dev.removeEventListener('advertisementreceived', on); try { ac.abort(); } catch (e) {} res(v); };
  const on = e => { const md = e.manufacturerData; if (!md || (!(md instanceof DataView) && !md.size)) return;   // some packets carry none: wait for one that does
    let dv = null;
    if (md instanceof DataView) dv = kind === 'gan' ? new DataView(md.buffer.slice(2, 11)) : new DataView(md.buffer.slice(2));
    else for (const id of cics) if (md.has(id)){ const v = md.get(id); dv = kind === 'gan' ? new DataView(v.buffer.slice(v.byteOffset, v.byteOffset + Math.min(9, v.byteLength))) : v; break; }
    if (!dv || dv.byteLength < 6) return fin(null);
    const b = []; if (kind === 'qiyi') for (let i = 5; i >= 0; i--) b.push(dv.getUint8(i)); else for (let i = 1; i <= 6; i++) b.push(dv.getUint8(dv.byteLength - i));
    fin(macStr(b)); };
  dev.addEventListener('advertisementreceived', on);
  dev.watchAdvertisements({signal: ac.signal}).catch(() => fin(null));
  setTimeout(() => fin(null), 6000); }); }

// whatever goes wrong, the error carries the log, so a report can show what happened
async function connect(h){
  const L = [], log = s => { L.push(`${(now()/1000).toFixed(2)} ${s}`); if (L.length > 120) L.shift(); };
  try { return await connect1(h, L, log); } catch (e) { if (e && typeof e === 'object') e.log = L.slice(); throw e; } }
async function connect1(h, L, log){
  if (!supported()) throw new Error('nobt');
  const dev = await navigator.bluetooth.requestDevice({
    filters: PREFIXES.map(p => ({namePrefix:p})),
    optionalServices: [GAN.gen2.svc, GAN.gen3.svc, GAN.gen4.svc, QIYI.svc, MOYU32.svc, GII.svc, GII.sys],
    optionalManufacturerData: [...new Set(GAN_CIC.concat(moyuCics(), [QIYI.cic]))]});
  const name = (dev.name || 'Smart cube').trim(), brand = brandOf(name);
  log(`picked ${name} (${brand || 'unknown brand'})`);
  let closed = false, chars = [], tries = 0, session = 0;
  const out = { move:(m, t, ct, ago) => { if (!closed){ log(`turn ${m}${ct != null ? ` @${Math.round(ct)}` : ''}`); h.onMove(m, t === null ? now() - (ago || 0) : t, ct); } },
    facelets:f => { if (!closed){ log(`state ${f === SOLVED ? 'solved' : f ? 'read' : 'unreadable'}`); h.onFacelets(f); } },
    battery:p => { if (!closed && h.onBattery) h.onBattery(p); }, solved:s => { if (!closed && h.onSolved) h.onSolved(s); },
    info:s => { log(s); if (h.onInfo) h.onInfo(s); }, log, resync:() => conn.refresh(), bye:() => { log('the cube asked to disconnect'); try { dev.gatt.disconnect(); } catch (e) {} } };
  const conn = { name, brand, proto:'', mac:'', log:() => L.slice(), disconnect(){ if (closed) return; closed = true; unlisten(); log('disconnected by you');
      try { if (dev.gatt.connected) dev.gatt.disconnect(); } catch (e) {} if (h.onDisconnect) h.onDisconnect(); },
    markSolved(){}, refresh(){}, setMac(){}, battery(){} };
  const unlisten = () => { for (const [c, f] of chars){ try { c.removeEventListener('characteristicvaluechanged', f); } catch (e) {} } chars = []; };
  const listen = async (c, f) => { c.addEventListener('characteristicvaluechanged', f); chars.push([c, f]); await c.startNotifications(); };
  const view = v => new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
  const needMac = async (kind, guess) => { let mac = h.cachedMac ? h.cachedMac(name) : null; if (okMac(mac)){ log('address remembered from before'); return mac; }
    mac = await advertisedMac(dev, kind); if (okMac(mac)){ log('address read from the cube'); return mac; }
    if (guess){ log('address guessed from the name'); return guess; }
    log('asking for the address'); mac = await h.askMac(name, ''); if (!okMac(mac)) throw new Error('nomac'); return mac; };
  // QiYi cubes are usually CC:A3:00:00 plus the last four letters of their name; MoYu32 ones CF:30:16:00 plus theirs
  const nameMac = (pre, re) => re.test(name) ? pre + name.slice(-4).toUpperCase().replace(/(..)(..)/, '$1:$2') : '';
  const kind = /^(GAN|MG|AiCube)/i.test(name) ? 'gan' : /^WCU_MY3/i.test(name) ? 'moyu32' : /^(QY-|XMD)/i.test(name) ? 'qiyi' : 'giiker';
  if (kind !== 'giiker') conn.mac = await needMac(kind, kind === 'qiyi' ? nameMac('CC:A3:00:00:', /^(QY-QYSC|XMD-TornadoV4-i)-.-[0-9A-F]{4}$/i) : kind === 'moyu32' ? nameMac('CF:30:16:00:', /^WCU_MY32_[0-9A-F]{4}$/i) : '');

  // talk to the cube: find its service, start listening and say hello. Run again after a dropped connection.
  async function setup(){ const my = ++session; unlisten();
    const gatt = await dev.gatt.connect(); log('connected');
    const svcs = (await gatt.getPrimaryServices()).map(s => [s.uuid.toLowerCase(), s]), has = u => (svcs.find(([id]) => id === u) || [])[1];
    log('services ' + svcs.map(([id]) => id.slice(0, 8)).join(' '));
    for (const g of ['gen2','gen3','gen4']){ const s = has(GAN[g].svc); if (!s) continue;
      conn.proto = g === 'gen2' && /^AiCube/i.test(name) ? 'MoYu AI (GAN Gen2)' : 'GAN ' + g.replace('gen', 'Gen');
      const key = GAN_KEYS[/^AiCube/i.test(name) ? 1 : 0], drv = g === 'gen2' ? gen2() : gen34(g === 'gen4'); let crypt = ganCrypt(key, conn.mac);
      const cmd = await s.getCharacteristic(GAN[g].cmd), st = await s.getCharacteristic(GAN[g].st);
      const send = m => cmd.writeValue(crypt.encrypt(m)).catch(() => {});
      let first = 0;
      await listen(st, e => { if (my !== session) return; const v = view(e.target.value); if (v.length < 16) return; const d = crypt.decrypt(v); if (first++ < 6) log('got ' + hex(d.slice(0, 20))); drv.handle(d, out, send); });
      for (const t of ['hardware', 'facelets', 'battery']){ const m = drv.cmd(t); if (m) await send(m); }
      conn.markSolved = () => { const m = drv.cmd('reset'); if (m) send(m).then(() => { const f = drv.cmd('facelets'); if (f) send(f); }); };
      conn.refresh = () => { const f = drv.cmd('facelets'); if (f) send(f); };
      conn.battery = () => { const m = drv.cmd('battery'); if (m) send(m); };
      // a wrong address scrambles every message: try another one without reconnecting
      conn.setMac = async m => { if (!okMac(m)) return; conn.mac = m; crypt = ganCrypt(key, m); log('trying another address'); for (const t of ['hardware', 'facelets', 'battery']){ const c = drv.cmd(t); if (c) await send(c); } };
      return; }
    const ms = has(MOYU32.svc);
    if (ms){ conn.proto = 'MoYu32'; const drv = moyu32(); let crypt = cbcCrypt(MOYU32.key, conn.mac);
      const rc = await ms.getCharacteristic(MOYU32.rd), wc = await ms.getCharacteristic(MOYU32.wr);
      const send = m => wc.writeValue(crypt.encrypt(m)).catch(() => {});
      let first = 0;
      await listen(rc, e => { if (my !== session) return; const v = view(e.target.value); if (v.length < 16) return; const d = crypt.decrypt(v); if (first++ < 6) log('got ' + hex(d.slice(0, 20))); drv.handle(d, out, send); });
      for (const t of ['hardware', 'facelets', 'battery']) await send(drv.cmd(t));
      conn.refresh = () => send(drv.cmd('facelets'));
      conn.battery = () => send(drv.cmd('battery'));
      conn.setMac = async m => { if (!okMac(m)) return; conn.mac = m; crypt = cbcCrypt(MOYU32.key, m); log('trying another address'); for (const t of ['hardware', 'facelets', 'battery']) await send(drv.cmd(t)); };
      return; }
    const q = has(QIYI.svc);
    if (q && kind === 'qiyi'){ conn.proto = 'QiYi'; const crypt = qiyiCrypt(), drv = qiyi(conn.mac), ch = await q.getCharacteristic(QIYI.ch);
      const send = m => ch.writeValue(crypt.encrypt(m)).catch(() => {});
      let first = 0;
      await listen(ch, e => { if (my !== session) return; const d = crypt.decrypt(view(e.target.value)); if (first++ < 6) log('got ' + hex(d.slice(0, 20))); drv.handle(d, out, send); });
      await send(drv.hello());
      conn.setMac = async m => { if (!okMac(m)) return; conn.mac = m; drv.setMac(m); log('trying another address'); await send(drv.hello()); };
      conn.refresh = () => send(qiyiFrame(new Uint8Array([0xfe, 0x09, 0x05, 0x05, 0x05, 0x05, 0x05])));
      return; }
    const gs = has(GII.svc);
    if (gs){ conn.proto = 'GiiKER'; const ch = await gs.getCharacteristic(GII.ch);
      const take = (b, withMove) => { const g = giikerState(b); if (withMove && g.moves[0]) out.move(g.moves[0], now(), null); if (g.facelets) out.facelets(g.facelets); else log('state unreadable ' + hex(b)); };
      const firstVal = view(await ch.readValue()); log('got ' + hex(firstVal)); take(firstVal, false);
      await listen(ch, e => { if (my !== session) return; take(view(e.target.value), true); });
      conn.refresh = async () => { try { take(view(await ch.readValue()), false); } catch (e) {} };
      try { const sys = has(GII.sys); if (sys){ const r = await sys.getCharacteristic(GII.sysR), w = await sys.getCharacteristic(GII.sysW);
          await listen(r, e => { const b = view(e.target.value); if (b[0] === 0xb5) out.battery(b[1]); }); conn.battery = () => w.writeValue(new Uint8Array([0xb5])).catch(() => {}); conn.battery(); } } catch (e) {}
      return; }
    throw new Error('unknown'); }

  // a dropped connection (out of range, a Bluetooth hiccup): try again a few times before giving up
  dev.addEventListener('gattserverdisconnected', async () => { if (closed) return; log('connection dropped');
    if (tries >= 3){ closed = true; unlisten(); if (h.onReconnect) h.onReconnect('gone'); if (h.onDisconnect) h.onDisconnect(); return; }
    if (h.onReconnect) h.onReconnect('trying');
    while (!closed && tries < 3){ tries++; await new Promise(r => setTimeout(r, 600 * tries));
      try { await setup(); log('reconnected'); tries = 0; if (h.onReconnect) h.onReconnect('back'); return; } catch (e) { log('reconnect failed: ' + (e && e.message)); } }
    if (!closed){ closed = true; unlisten(); if (h.onReconnect) h.onReconnect('gone'); if (h.onDisconnect) h.onDisconnect(); } });

  try { await setup(); return conn; }
  catch (e) { log('connect failed: ' + (e && (e.name + ' ' + e.message))); conn.disconnect(); throw e; } }

window.SmartCube = { supported, available, connect, okMac, brandOf, _t:{AES, crc16, facelets, giikerState, ganCrypt, cbcCrypt, qiyiCrypt, qiyiFrame, qiyiFacelets, GAN_KEYS, MOYU32, SOLVED, GII_KEY} };
})();
