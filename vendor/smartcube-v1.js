// Cube Lab smart cubes over Web Bluetooth (Chrome and Edge on computers and Android; Bluefy on iPhone and iPad).
// Loaded only when someone taps Connect, so it never slows the page down.
//
// Brands and where each protocol comes from:
//  - GAN Gen2, Gen3 and Gen4 cubes, and the MoYu AI 2023 (which speaks GAN's Gen2 protocol with its own key):
//    ported from gan-web-bluetooth by Andy Fedotov (MIT, https://github.com/afedotov/gan-web-bluetooth).
//  - QiYi cubes (QY-SC, Tornado AI, XMD): from Flying-Toast's protocol notes (https://codeberg.org/Flying-Toast/qiyi_smartcube_protocol).
//  - GiiKER / Xiaomi (unencrypted firmware): from giiker by Koki Takahashi (MIT, https://github.com/hakatashi/giiker).
// AES-128 below is written for this file (checked against the FIPS-197 test vector in tests/test_site.py).
//
// SmartCube.connect(h) asks the browser for a cube and returns {name, brand, markSolved(), disconnect()}.
// h.onMove(move, hostMs, cubeMs)  one quarter or half turn in WCA letters, white on top and green in front (R, U', F2...)
// h.onFacelets(str)               the whole cube, 54 letters in URFDLB order (null = the cube can't say)
// h.onBattery(percent), h.onDisconnect(), h.askMac(deviceName, guess) → Promise<'AA:BB:CC:DD:EE:FF' | null>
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
const bitsOf = msg => Array.from(msg, b => (b + 0x100).toString(2).slice(1)).join('');
// a bit reader over a message: n bits from bit `at`, 16 and 32 bit words big or little endian
function reader(msg){ const bits = bitsOf(msg);
  return (at, n, le) => { if (n <= 8) return parseInt(bits.slice(at, at + n), 2);
    const by = []; for (let i = 0; i < n/8; i++) by.push(parseInt(bits.slice(at + 8*i, at + 8*i + 8), 2)); if (le) by.reverse();
    return by.reduce((v, b) => v * 256 + b, 0); }; }
// corners and edges (Kociemba numbering) to 54 facelets in URFDLB order
const CF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
function facelets(cp, co, ep, eo){ const f = 'URFDLB'.split('').flatMap(c => Array(9).fill(c));
  for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) f[CF[i][(k + co[i]) % 3]] = 'URFDLB'[Math.floor(CF[cp[i]][k] / 9)];
  for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) f[EF[i][(k + eo[i]) % 2]] = 'URFDLB'[Math.floor(EF[ep[i]][k] / 9)];
  return f.join(''); }
const SOLVED = 'URFDLB'.split('').map(c => c.repeat(9)).join('');
const macBytes = mac => (mac || '').split(/[:\-\s]+/).map(x => parseInt(x, 16));
const okMac = mac => { const b = macBytes(mac); return b.length === 6 && b.every(x => x >= 0 && x <= 255); };

// ---------- GAN (Gen2, Gen3, Gen4) and MoYu AI 2023 ----------
const GAN = {
  gen2: {svc:'6e400001-b5a3-f393-e0a9-e50e24dc4179', cmd:'28be4a4a-cd67-11e9-a32f-2a2ae2dbcce4', st:'28be4cb6-cd67-11e9-a32f-2a2ae2dbcce4'},
  gen3: {svc:'8653000a-43e6-47b7-9cb0-5fc21d4ae340', cmd:'8653000c-43e6-47b7-9cb0-5fc21d4ae340', st:'8653000b-43e6-47b7-9cb0-5fc21d4ae340'},
  gen4: {svc:'00000010-0000-fff7-fff6-fff5fff4fff0', cmd:uuid('fff5'), st:uuid('fff6')}};
const GAN_CIC = Array.from({length:256}, (_, i) => (i << 8) | 0x01);
const GAN_KEYS = [
  {key:[0x01,0x02,0x42,0x28,0x31,0x91,0x16,0x07,0x20,0x05,0x18,0x54,0x42,0x11,0x12,0x53], iv:[0x11,0x03,0x32,0x28,0x21,0x01,0x76,0x27,0x20,0x95,0x78,0x14,0x32,0x12,0x02,0x43]},
  {key:[0x05,0x12,0x02,0x45,0x02,0x01,0x29,0x56,0x12,0x78,0x12,0x76,0x81,0x01,0x08,0x03], iv:[0x01,0x44,0x28,0x06,0x86,0x21,0x22,0x28,0x51,0x05,0x08,0x31,0x82,0x02,0x21,0x06]}];
// the key and iv are salted with the cube's MAC address (bytes reversed); a 16 byte block at the start and one at the end are AES-CBC'd
function ganCrypt(k, mac){ const salt = macBytes(mac).reverse(), key = k.key.slice(), iv = k.iv.slice();
  for (let i = 0; i < 6; i++){ key[i] = (k.key[i] + salt[i]) % 0xff; iv[i] = (k.iv[i] + salt[i]) % 0xff; }
  const w = AES.expand(key);
  const enc = (buf, at) => { const b = buf.slice(at, at + 16); for (let i = 0; i < 16; i++) b[i] ^= iv[i]; buf.set(AES.encBlock(w, b), at); };
  const dec = (buf, at) => { const b = AES.decBlock(w, buf.slice(at, at + 16)); for (let i = 0; i < 16; i++) b[i] ^= iv[i]; buf.set(b, at); };
  return { encrypt(d){ const r = Uint8Array.from(d); enc(r, 0); if (r.length > 16) enc(r, r.length - 16); return r; },
           decrypt(d){ const r = Uint8Array.from(d); if (r.length > 16) dec(r, r.length - 16); dec(r, 0); return r; } }; }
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
        for (let i = diff - 1; i >= 0; i--){ const face = rd(12 + 5*i, 4), dir = rd(16 + 5*i, 1); let el = rd(47 + 16*i, 16); if (!el) el = t - lastMove; cubeT += el;
          if (face < 6) out.move('URFDLB'[face] + (dir ? "'" : ''), i === 0 ? t : null, cubeT); }
        if (diff > 0) lastMove = t; }
      else if (type === 0x04){ const serial = rd(4, 8); if (lastSerial === -1) lastSerial = serial; out.facelets(ganState(rd, 12, 33, 47, 91)); }
      else if (type === 0x09) out.battery(Math.min(rd(8, 8), 100));
      else if (type === 0x0D) out.bye(); } }; }

// Gen3 (GAN356 i Carry 2) and Gen4 (GAN12 ui Maglev, GAN14 ui FreePlay): moves carry a 16 bit serial; a missed one is asked for again
function gen34(g4){ let serial = -1, lastSerial = -1, lastLocal = null, buf = [];
  const H = g4 ? {mv:0x01, hist:0xD1, fl:0xED, bat:0xEF, bye:0xEA} : {mv:0x01, hist:0x06, fl:0x02, bat:0x10, bye:0x11};
  const inRange = (a, b, s, ca, cb) => ((b - a) & 0xff) >= ((s - a) & 0xff) && (ca || ((a - s) & 0xff) > 0) && (cb || ((b - s) & 0xff) > 0);
  function history(send, s, n){ const m = new Uint8Array(g4 ? 20 : 16); if (s % 2 === 0) s = (s - 1) & 0xff; if (n % 2 === 1) n++; n = Math.min(n, s + 1);
    m.set([g4 ? 0xD1 : 0x68, g4 ? 0x04 : 0x03, s, 0, n, 0]); send(m); }
  function evict(out, send){ while (buf.length){ const h = buf[0], d = lastSerial === -1 ? 1 : (h.serial - lastSerial) & 0xff;
      if (d > 1){ if (send) history(send, h.serial, d); break; } buf.shift(); lastSerial = h.serial; out.move(h.move, h.local, h.cube); }
    if (send && buf.length > 16) out.bye(); }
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
      else if (type === H.fl){ const s = serial = rd(b, 16, true);
        if (lastSerial !== -1 && lastLocal !== null && t - lastLocal > 500){ const d = ((s & 0xff) - lastSerial) & 0xff; if (d > 0 && (s & 0xff) !== 0) history(send, buf.length ? buf[0].serial : ((s & 0xff) + 1) & 0xff, d + 1); }
        if (lastSerial === -1) lastSerial = s & 0xff;
        out.facelets(ganState(rd, b + 16, b + 37, b + 53, b + 97)); }
      else if (type === H.bat) out.battery(Math.min(g4 ? rd(8 + len*8, 8) : rd(b, 8), 100));
      else if (type === H.bye) out.bye(); } }; }

// ---------- QiYi ----------
const QIYI = {svc:uuid('fff0'), ch:uuid('fff6'), key:[0x57,0xb1,0xf9,0xab,0xcd,0x5a,0xe8,0xa7,0x9c,0xb9,0x8c,0xe7,0x57,0x8c,0x51,0x08]};
const QIYI_SOLVED = [0x33,0x33,0x33,0x33,0x13,0x11,0x11,0x11,0x11,0x44,0x44,0x44,0x44,0x24,0x22,0x22,0x22,0x22,0x00,0x00,0x00,0x00,0x50,0x55,0x55,0x55,0x55];
const QIYI_MOVES = {1:"L'",2:'L',3:"R'",4:'R',5:"D'",6:'D',7:"U'",8:'U',9:"F'",10:'F',11:"B'",12:'B'};
// CRC-16/MODBUS: reflected 0x8005 (0xA001), starts at 0xFFFF
function crc16(b){ let c = 0xffff; for (const x of b){ c ^= x; for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xa001 : c >>> 1; } return c; }
function qiyiFrame(body){ const n = body.length + 2, m = new Uint8Array(n); m.set(body); const c = crc16(body); m[n - 2] = c & 0xff; m[n - 1] = c >> 8; return m; }
function qiyiCrypt(){ const w = AES.expand(QIYI.key);
  return { encrypt(m){ const n = Math.ceil(m.length / 16) * 16, p = new Uint8Array(n); p.set(m); const r = new Uint8Array(n); for (let i = 0; i < n; i += 16) r.set(AES.encBlock(w, p.slice(i, i + 16)), i); return r; },
           decrypt(m){ const r = new Uint8Array(m.length - m.length % 16); for (let i = 0; i < r.length; i += 16) r.set(AES.decBlock(w, m.slice(i, i + 16)), i); return r; } }; }
function qiyi(mac){
  const setMac = m => { mac = m; };
  const hello = () => { const b = new Uint8Array(19); b[0] = 0xfe; b[1] = 21; b.set(macBytes(mac).reverse(), 13); return qiyiFrame(b); };
  const ack = msg => qiyiFrame(new Uint8Array([0xfe, 0x09, msg[3], msg[4], msg[5], msg[6], msg[7]]));
  let t0c = null;
  return {
    hello, setMac,
    handle(msg, out, send){ if (msg[0] !== 0xfe) return; const n = msg[1]; if (n < 9 || n > msg.length) return;
      const body = msg.slice(0, n - 2), c = crc16(body); if ((msg[n - 2] | msg[n - 1] << 8) !== c) return;
      const op = msg[2], ts = ((msg[3] << 24) | (msg[4] << 16) | (msg[5] << 8) | msg[6]) >>> 0, t = now(), ms = ts * 1.6;
      if (t0c === null) t0c = ms;
      const solved = n >= 34 && QIYI_SOLVED.every((x, i) => msg[7 + i] === x);
      if (op === 0x02 || op === 0x04 || op === 0x05){ if (op === 0x02) send(ack(msg)); if (n >= 36) out.battery(Math.min(msg[35], 100)); out.facelets(solved ? SOLVED : null); }
      else if (op === 0x03){ const mv = QIYI_MOVES[msg[34]]; if (mv) out.move(mv, t, ms - t0c); if (n >= 36) out.battery(Math.min(msg[35], 100));
        if (msg[91]) send(ack(msg)); out.solved(solved); } } }; }

// ---------- GiiKER / Xiaomi ----------
const GII = {svc:uuid('aadb'), ch:uuid('aadc'), sys:uuid('aaaa'), sysR:uuid('aaab'), sysW:uuid('aaac')};
const G_FACES = 'BDLURF', G_TURN = {1:'', 2:'2', 3:"'", 9:'2'};
function giikerFacelets(v){ // the giiker library's state, written out as 54 facelets (URFDLB)
  const y=1,r=4,g=5,w=3,o=2,b=0, cc=[[y,r,g],[r,w,g],[w,o,g],[o,y,g],[r,y,b],[w,r,b],[o,w,b],[y,o,b]], ec=[[g,y],[g,r],[g,w],[g,o],[y,r],[w,r],[w,o],[y,o],[b,y],[b,r],[b,w],[b,o]];
  const cpos=[], cori=[], epos=[], eori=[];
  for (let i = 0; i < 16; i++){ const x = v[i], hi = x >> 4, lo = x & 15;
    if (i < 4) cpos.push(hi, lo); else if (i < 8) cori.push(hi, lo); else if (i < 14) epos.push(hi, lo);
    else { for (let k = 7; k >= (i === 14 ? 0 : 4); k--) eori.push(!!(x >> k & 1)); } }
  const CF2=[[29,15,26],[9,8,20],[6,38,18],[44,27,24],[17,35,51],[2,11,45],[36,0,47],[33,42,53]], EF2=[[25,28],[23,12],[19,7],[21,41],[32,16],[5,10],[3,37],[30,43],[52,34],[48,14],[46,1],[50,39]];
  const COL = {0:'B',1:'D',2:'L',3:'U',4:'R',5:'F'}, f = [];
  for (let i = 0; i < 8; i++){ const cols = cc[cpos[i] - 1]; if (!cols) return null; let o2 = cori[i];
    if (o2 !== 3 && [0,2,5,7].includes(i)) o2 = 3 - o2; const m = o2 === 1 ? [cols[1],cols[2],cols[0]] : o2 === 2 ? [cols[2],cols[0],cols[1]] : cols;
    CF2[i].forEach((p, k) => { f[p] = COL[m[k]]; }); }
  for (let i = 0; i < 12; i++){ const cols = ec[epos[i] - 1]; if (!cols) return null; const m = eori[i] ? [cols[1], cols[0]] : cols; EF2[i].forEach((p, k) => { f[p] = COL[m[k]]; }); }
  f[4]='U'; f[13]='R'; f[22]='F'; f[31]='D'; f[40]='L'; f[49]='B';
  return f.some(x => !x) ? null : f.join(''); }

// ---------- connecting ----------
const supported = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
async function available(){ if (!supported()) return false; try { return navigator.bluetooth.getAvailability ? await navigator.bluetooth.getAvailability() : true; } catch (e) { return true; } }

// try to read the MAC address from the cube's advertisement (Chrome needs the Experimental Web Platform features flag for this)
function advertisedMac(dev, cics){ return new Promise(res => {
  if (typeof dev.watchAdvertisements !== 'function') return res(null);
  const ac = new AbortController(); let done = false;
  const fin = v => { if (done) return; done = true; dev.removeEventListener('advertisementreceived', on); try { ac.abort(); } catch (e) {} res(v); };
  const on = e => { const md = e.manufacturerData; let dv = null;
    if (md instanceof DataView) dv = new DataView(md.buffer.slice(2, 11)); else if (md) for (const id of cics) if (md.has(id)){ dv = new DataView(md.get(id).buffer.slice(0, 9)); break; }
    if (!dv || dv.byteLength < 6) return fin(null);
    const mac = []; for (let i = 1; i <= 6; i++) mac.push(dv.getUint8(dv.byteLength - i).toString(16).toUpperCase().padStart(2, '0')); fin(mac.join(':')); };
  dev.addEventListener('advertisementreceived', on);
  dev.watchAdvertisements({signal: ac.signal}).catch(() => fin(null));
  setTimeout(() => fin(null), 6000); }); }

async function connect(h){
  if (!supported()) throw new Error('nobt');
  const dev = await navigator.bluetooth.requestDevice({
    filters: ['GAN','MG','AiCube','QY-','XMD','Gi','Mi Smart'].map(p => ({namePrefix:p})),
    optionalServices: [GAN.gen2.svc, GAN.gen3.svc, GAN.gen4.svc, QIYI.svc, GII.svc, GII.sys],
    optionalManufacturerData: GAN_CIC.concat([0x0504])});
  const name = dev.name || 'Smart cube';
  let closed = false, chars = [];
  const out = { move:(m, t, ct) => { if (!closed) h.onMove(m, t === null ? now() : t, ct); }, facelets:f => { if (!closed) h.onFacelets(f); },
    battery:p => { if (!closed && h.onBattery) h.onBattery(p); }, solved:s => { if (!closed && h.onSolved) h.onSolved(s); }, bye:() => conn.disconnect() };
  const conn = { name, brand:'', disconnect(){ if (closed) return; closed = true; for (const [c, f] of chars){ try { c.removeEventListener('characteristicvaluechanged', f); } catch (e) {} }
      try { if (dev.gatt.connected) dev.gatt.disconnect(); } catch (e) {} if (h.onDisconnect) h.onDisconnect(); },
    mac:'', markSolved(){}, refresh(){}, setMac(){}, battery(){} };
  dev.addEventListener('gattserverdisconnected', () => { if (!closed){ closed = true; if (h.onDisconnect) h.onDisconnect(); } });
  const needMac = async (guess) => { let mac = h.cachedMac ? h.cachedMac(name) : null; if (okMac(mac)) return mac;
    mac = await advertisedMac(dev, GAN_CIC.concat([0x0504])); if (okMac(mac)) return mac;
    mac = await h.askMac(name, guess || ''); if (!okMac(mac)) throw new Error('nomac'); return mac; };
  const listen = async (c, f) => { c.addEventListener('characteristicvaluechanged', f); chars.push([c, f]); await c.startNotifications(); };

  const isGan = /^(GAN|MG|AiCube)/i.test(name), isQiyi = /^(QY-|XMD)/i.test(name);
  // QiYi and GAN cubes need the MAC address before talking; ask before the connection opens, so the browser doesn't time out
  // QiYi cubes are usually CC:A3:00:00 plus the last four letters of their name, so that guess is tried first
  const qGuess = /^QY-QYSC.*[0-9A-F]{4}$/i.test(name) ? 'CC:A3:00:00:' + name.slice(-4).toUpperCase().replace(/(..)(..)/, '$1:$2') : '';
  const mac = isGan ? await needMac('') : isQiyi ? (okMac(h.cachedMac && h.cachedMac(name)) ? h.cachedMac(name) : qGuess || await needMac('')) : null;
  conn.mac = mac || '';
  const gatt = await dev.gatt.connect();
  const svcs = (await gatt.getPrimaryServices()).map(s => [s.uuid.toLowerCase(), s]);
  const has = u => (svcs.find(([id]) => id === u) || [])[1];
  try {
    for (const g of ['gen2','gen3','gen4']){ const s = has(GAN[g].svc); if (!s) continue;
      conn.brand = /^AiCube/i.test(name) ? 'MoYu' : 'GAN';
      const key = GAN_KEYS[/^AiCube/i.test(name) ? 1 : 0], drv = g === 'gen2' ? gen2() : gen34(g === 'gen4'); let crypt = ganCrypt(key, mac);
      const cmd = await s.getCharacteristic(GAN[g].cmd), st = await s.getCharacteristic(GAN[g].st);
      const send = m => cmd.writeValue(crypt.encrypt(m)).catch(() => {});
      await listen(st, e => { const v = e.target.value; if (!v || v.byteLength < 16) return; drv.handle(crypt.decrypt(new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength))), out, send); });
      for (const t of ['hardware', 'facelets', 'battery']){ const m = drv.cmd(t); if (m) await send(m); }
      conn.markSolved = () => { const m = drv.cmd('reset'); if (m) send(m).then(() => { const f = drv.cmd('facelets'); if (f) send(f); }); };
      conn.refresh = () => { const f = drv.cmd('facelets'); if (f) send(f); };
      conn.battery = () => { const m = drv.cmd('battery'); if (m) send(m); };
      // a wrong address scrambles every message: try another one without reconnecting
      conn.setMac = async m => { if (!okMac(m)) return; crypt = ganCrypt(key, m); for (const t of ['hardware', 'facelets', 'battery']){ const c = drv.cmd(t); if (c) await send(c); } };
      return conn; }
    const q = has(QIYI.svc);
    if (q && isQiyi){ conn.brand = 'QiYi'; const crypt = qiyiCrypt(), drv = qiyi(mac), ch = await q.getCharacteristic(QIYI.ch);
      const send = m => ch.writeValue(crypt.encrypt(m)).catch(() => {});
      await listen(ch, e => { const v = e.target.value; if (!v) return; drv.handle(crypt.decrypt(new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength))), out, send); });
      await send(drv.hello());
      conn.setMac = async m => { if (!okMac(m)) return; drv.setMac(m); await send(drv.hello()); };
      conn.refresh = () => send(qiyiFrame(new Uint8Array([0xfe, 0x09, 0x05, 0x05, 0x05, 0x05, 0x05])));
      return conn; }
    const gs = has(GII.svc);
    if (gs){ conn.brand = 'GiiKER'; const ch = await gs.getCharacteristic(GII.ch);
      const read = v => { const b = new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)); return b; };
      const first = read(await ch.readValue());
      if (first[18] === 0xa7) throw new Error('giikerenc');
      out.facelets(giikerFacelets(first));
      await listen(ch, e => { const b = read(e.target.value); if (b[18] === 0xa7) return; const x = b[16], face = G_FACES[(x >> 4) - 1], turn = G_TURN[x & 15];
        if (face && turn !== undefined) out.move(face + turn, now(), null); const f = giikerFacelets(b); if (f) out.facelets(f); });
      try { const sys = has(GII.sys); if (sys){ const r = await sys.getCharacteristic(GII.sysR), w = await sys.getCharacteristic(GII.sysW);
          await listen(r, e => { const b = read(e.target.value); if (b[0] === 0xb5) out.battery(b[1]); }); conn.battery = () => w.writeValue(new Uint8Array([0xb5])).catch(() => {}); conn.battery(); } } catch (e) {}
      return conn; }
    throw new Error('unknown');
  } catch (e) { conn.disconnect(); throw e; } }

window.SmartCube = { supported, available, connect, okMac, _t:{AES, crc16, facelets, giikerFacelets, ganCrypt, qiyiCrypt, qiyiFrame, GAN_KEYS, SOLVED} };
})();
