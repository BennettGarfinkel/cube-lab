// A pretend smart cube for the browser tests: stands in for navigator.bluetooth and speaks the real protocols
// (GAN Gen2, Gen3 and Gen4, MoYu AI 2023, MoYu32, QiYi and GiiKER), so the page connects to it exactly as it would to a cube.
// Set window.__fakeCube = {kind:'gan3', name:'GANicV2_1234', mac:'AB:12:34:56:78:9A', adv:true} before connecting.
// window.__fakeCube.turn("R U R'", 120) sends turns (quarter turns; R2 goes as two, or as one for GiiKER), 120 ms apart on the cube's clock.
// drop = n   the next n turn messages get lost (QiYi and MoYu32 repeat recent turns in each message)
// lose()     the Bluetooth link drops; the cube is still on, so the page can reconnect
(() => {
  const SV = {gan2:'6e400001-b5a3-f393-e0a9-e50e24dc4179', gan3:'8653000a-43e6-47b7-9cb0-5fc21d4ae340', gan4:'00000010-0000-fff7-fff6-fff5fff4fff0',
    qiyi:'0000fff0-0000-1000-8000-00805f9b34fb', moyu32:'0783b03e-7735-b5a0-1760-a305d2795cb0', giiker:'0000aadb-0000-1000-8000-00805f9b34fb'};
  const CH = {gan2:['28be4a4a-cd67-11e9-a32f-2a2ae2dbcce4','28be4cb6-cd67-11e9-a32f-2a2ae2dbcce4'], gan3:['8653000c-43e6-47b7-9cb0-5fc21d4ae340','8653000b-43e6-47b7-9cb0-5fc21d4ae340'],
    gan4:['0000fff5-0000-1000-8000-00805f9b34fb','0000fff6-0000-1000-8000-00805f9b34fb'], qiyi:['0000fff6-0000-1000-8000-00805f9b34fb','0000fff6-0000-1000-8000-00805f9b34fb'],
    moyu32:['0783b03e-7735-b5a0-1760-a305d2795cb2','0783b03e-7735-b5a0-1760-a305d2795cb1'], giiker:['0000aadc-0000-1000-8000-00805f9b34fb','0000aadc-0000-1000-8000-00805f9b34fb']};
  const GSYS = '0000aaaa-0000-1000-8000-00805f9b34fb', GSYS_R = '0000aaab-0000-1000-8000-00805f9b34fb', GSYS_W = '0000aaac-0000-1000-8000-00805f9b34fb';
  // bit writer: n bits at a time, big endian, or 16/32 bit little endian words
  function bits(len){ const b = new Uint8Array(len); let at = 0;
    const put = (v, n, le) => { if (le){ for (let i = 0; i < n/8; i++) put((v >>> (8*i)) & 0xff, 8); return; }
      for (let i = n - 1; i >= 0; i--){ if ((v >>> i) & 1) b[at >> 3] |= 0x80 >> (at & 7); at++; } };
    return {put, skipTo: p => { at = p; }, b}; }
  // the cube's corners and edges (standard numbering), worked out from its 54 stickers
  const KCF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
  const KEF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
  const fc_ = i => 'URFDLB'[Math.floor(i / 9)];
  function cubies(fl, CFt, EFt){ const cp = [], co = [], ep = [], eo = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (let o = 0; o < 3; o++) if ([0,1,2].every(n => fl[CFt[i][(n + o) % 3]] === fc_(CFt[j][n]))){ cp[i] = j; co[i] = o; }
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) for (let o = 0; o < 2; o++) if ([0,1].every(n => fl[EFt[i][(n + o) % 2]] === fc_(EFt[j][n]))){ ep[i] = j; eo[i] = o; }
    return {cp, co, ep, eo}; }
  const cubieBits = (w, fl, cpAt, coAt, epAt, eoAt) => { const c = cubies(fl, KCF, KEF); w.skipTo(cpAt); for (let i = 0; i < 7; i++) w.put(c.cp[i], 3); w.skipTo(coAt); for (let i = 0; i < 7; i++) w.put(c.co[i], 2);
    w.skipTo(epAt); for (let i = 0; i < 11; i++) w.put(c.ep[i], 4); w.skipTo(eoAt); for (let i = 0; i < 11; i++) w.put(c.eo[i], 1); };
  const FACE6 = {U:2, R:32, F:8, D:1, L:16, B:4}, QM = {"L'":1, L:2, "R'":3, R:4, "D'":5, D:6, "U'":7, U:8, "F'":9, F:10, "B'":11, B:12};
  const crc16 = b => { let c = 0xffff; for (const x of b){ c ^= x; for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xa001 : c >>> 1; } return c; };
  const qframe = body => { const n = body.length + 2, m = new Uint8Array(n); m.set(body); const c = crc16(body); m[n-2] = c & 0xff; m[n-1] = c >> 8; return m; };
  const SOLVED = 'URFDLB'.split('').map(c => c.repeat(9)).join('');
  const apply = (f, m) => CubeLab.cube3.apply(f.split(''), m).join('');   // eslint-disable-line no-undef
  // GiiKER: where each corner and edge sits, and how its raw bytes are laid out
  const GCF = [[26,15,29],[20,8,9],[18,38,6],[24,27,44],[51,35,17],[45,11,2],[47,0,36],[53,42,33]];
  const GEF = [[25,28],[23,12],[19,7],[21,41],[32,16],[5,10],[3,37],[30,43],[52,34],[48,14],[46,1],[50,39]];
  const GKEY = [176,81,104,224,86,137,237,119,38,26,193,161,210,126,150,81,93,13,236,249,89,235,88,24,113,81,214,131,130,199,2,169,39,165,171,41];
  function giikerRaw(fl, moves, enc){ const {cp, co, ep, eo} = cubies(fl, GCF, GEF);
    const M = [-1,1,-1,1,1,-1,1,-1], v = [];
    for (let i = 0; i < 8; i++) v[i] = cp[i] + 1; for (let i = 0; i < 8; i++) v[i + 8] = co[i] === 0 ? 3 : M[i] === 1 ? co[i] : 3 - co[i];
    for (let i = 0; i < 12; i++) v[i + 16] = ep[i] + 1; for (let i = 0; i < 3; i++) v[i + 28] = eo[4*i] << 3 | eo[4*i+1] << 2 | eo[4*i+2] << 1 | eo[4*i+3]; v[31] = 0;
    for (let i = 0; i < 4; i++){ const m = moves[i] || "U"; v[32 + 2*i] = 'BDLURF'.indexOf(m[0]) + 1; v[33 + 2*i] = m.endsWith('2') ? 2 : m.endsWith("'") ? 3 : 1; }
    const b = []; for (let i = 0; i < 20; i++) b.push(v[2*i] << 4 | v[2*i + 1]);
    if (enc){ const k1 = 3, k2 = 11; for (let i = 0; i < 18; i++) b[i] = (b[i] - GKEY[i + k1] - GKEY[i + k2]) & 0xff; b[18] = 0xa7; b[19] = k1 << 4 | k2; }
    return new Uint8Array(b); }
  class Ch extends EventTarget {
    constructor(uuid, dev){ super(); this.uuid = uuid; this.dev = dev; this.value = null; }
    async startNotifications(){ return this; } async stopNotifications(){ return this; }
    async writeValue(buf){ if (!this.dev.gatt.connected) throw Object.assign(new Error('GATT Server is disconnected'), {name:'NetworkError'});
      this.dev.got(new Uint8Array(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf), this); }
    async readValue(){ return new DataView(this.dev.readRaw().buffer); }
    fire(bytes){ this.value = new DataView(bytes.buffer); this.dispatchEvent(new Event('characteristicvaluechanged')); } }
  class Dev extends EventTarget {
    constructor(o){ super(); Object.assign(this, {o, name:o.name, serial:7, ct:1000, sent:[], acks:[], fl:SOLVED, hist:[], mhist:[], moyuCnt:7, recent:[], drop:0});
      const k = o.kind; this.svcUuid = o.svc || SV[k]; this.cmd = new Ch(CH[k][0], this); this.st = CH[k][0]===CH[k][1] ? this.cmd : new Ch(CH[k][1], this);
      this.sysR = new Ch(GSYS_R, this); this.sysW = new Ch(GSYS_W, this);
      this.gatt = {connected:false, connect: async () => { if (o.off) throw Object.assign(new Error('Connection failed'), {name:'NetworkError'}); this.gatt.connected = true; return this.server; },
        disconnect: () => { if (!this.gatt.connected) return; this.gatt.connected = false; this.dispatchEvent(new Event('gattserverdisconnected')); }};
      this.server = {getPrimaryServices: async () => { const l = [{uuid:this.svcUuid, getCharacteristic: async u => u===this.cmd.uuid ? this.cmd : this.st}];
        if (k==='giiker') l.push({uuid:GSYS, getCharacteristic: async u => u===GSYS_R ? this.sysR : this.sysW}); return l; }};
      if (o.adv) this.watchAdvertisements = async () => { setTimeout(() => { const mac = o.mac.split(':').map(x=>parseInt(x,16));
        const e0 = new Event('advertisementreceived'); e0.manufacturerData = new Map(); this.dispatchEvent(e0);   // a packet with no data comes first, like on Windows
        const e = new Event('advertisementreceived');
        e.manufacturerData = k==='qiyi' ? new Map([[0x0504, new DataView(new Uint8Array([...mac.slice().reverse(), 9, 9]).buffer)]])
          : new Map([[k==='moyu32' ? 0x0200 : 0x0001, new DataView(new Uint8Array([1,2,3, ...mac.slice().reverse()]).buffer)]]);
        this.dispatchEvent(e); }, 30); }; }
    crypt(){ const T = window.SmartCube._t, k = this.o.kind;
      return k==='qiyi' ? T.qiyiCrypt() : k==='moyu32' ? T.cbcCrypt(T.MOYU32.key, this.o.mac) : T.ganCrypt(T.GAN_KEYS[/^AiCube/.test(this.name) ? 1 : 0], this.o.mac); }
    send(bytes){ if (this.o.silent || !this.gatt.connected) return; this.st.fire(this.crypt().encrypt(bytes)); }
    readRaw(){ return giikerRaw(this.fl, this.recent, this.o.enc); }
    got(enc, ch){ const k = this.o.kind;
      if (k==='giiker'){ if (ch===this.sysW && enc[0]===0xb5) this.sysR.fire(new Uint8Array([0xb5, 66])); return; }
      const m = this.crypt().decrypt(enc); this.sent.push(Array.from(m));
      if (k==='qiyi'){ if (m[0]!==0xfe) return; if (m[1]===9){ this.acks.push(Array.from(m.slice(2, 7))); return; }
        if (m[1]===21){ const mac = Array.from(m.slice(13, 19)).reverse().map(x=>x.toString(16).toUpperCase().padStart(2,'0')).join(':');
          if (mac!==this.o.mac.toUpperCase() || m[3]!==0x6b) return; this.qsend(0x02, 88); } return; }
      if (k==='moyu32'){ if (m[0]===163) this.moyuState(); if (m[0]===164){ const w = bits(20); w.put(164, 8); w.put(71, 8); this.send(w.b); } return; }
      const t = k==='gan2' ? m[0] : k==='gan3' ? m[1] : m[3];
      if ((k==='gan2' && t===0x04) || (k==='gan3' && m[0]===0x68 && t===0x01) || (k==='gan4' && m[0]===0xDD && t===0xED)) this.facelets();
      if ((k==='gan2' && t===0x09) || (k==='gan3' && m[0]===0x68 && t===0x07) || (k==='gan4' && m[0]===0xDD && t===0xEF)) this.battery(77); }
    facelets(){ const k = this.o.kind, w = bits(20);
      if (k==='gan2'){ w.put(0x4, 4); w.put(this.serial, 8); cubieBits(w, this.fl, 12, 33, 47, 91); }
      else if (k==='gan3'){ w.put(0x55, 8); w.put(0x02, 8); w.put(14, 8); w.put(this.serial, 16, true); cubieBits(w, this.fl, 40, 61, 77, 121); }
      else { w.put(0xED, 8); w.put(14, 8); w.put(this.serial, 16, true); cubieBits(w, this.fl, 32, 53, 69, 113); }
      this.send(w.b); }
    battery(p){ const k = this.o.kind, w = bits(20);
      if (k==='gan2'){ w.put(0x9, 4); w.put(0, 4); w.put(p, 8); } else if (k==='gan3'){ w.put(0x55, 8); w.put(0x10, 8); w.put(1, 8); w.put(p, 8); } else { w.put(0xEF, 8); w.put(1, 8); w.put(p, 8); }
      this.send(w.b); }
    // QiYi: 54 stickers two to a byte (colours 0-5 = L R D U F B), timestamps in 1/1.6 ms, earlier turns repeated at the end
    qstate(){ const b = new Uint8Array(27); for (let i = 0; i < 54; i++) b[i >> 1] |= 'LRDUFB'.indexOf(this.fl[i]) << ((i & 1) * 4); return b; }
    qsend(op, batt, mv){ const b = new Uint8Array(op===0x03 ? 92 : 36); b[0] = 0xfe; b[1] = b.length + 2; b[2] = op; const ts = Math.round(this.ct * 1.6);
      b[3] = ts >>> 24 & 0xff; b[4] = ts >>> 16 & 0xff; b[5] = ts >>> 8 & 0xff; b[6] = ts & 0xff; b.set(this.qstate(), 7); b[35] = batt;
      if (op===0x03){ b[34] = mv; this.hist.slice(1, 10).forEach(([code, hts], k) => { const o = 91 - 5 * (k + 1); b[o] = hts >>> 24 & 0xff; b[o+1] = hts >>> 16 & 0xff; b[o+2] = hts >>> 8 & 0xff; b[o+3] = hts & 0xff; b[o+4] = code; }); }
      if (this.drop > 0 && op===0x03){ this.drop--; return; }
      this.send(qframe(b)); }
    // MoYu32: faces in FBUDLR order, 8 stickers each (no centre), 3 bits per sticker; turns with gaps in ms, newest first
    moyuState(){ const w = bits(20); w.put(163, 8);
      for (let fi = 0; fi < 6; fi++){ const K = 'URFDLB'.indexOf('FBUDLR'[fi]); for (const p of [0,1,2,3,5,6,7,8]) w.put('FBUDLR'.indexOf(this.fl[K*9 + p]), 3); }
      w.put(this.moyuCnt, 8); this.send(w.b); }
    moyuMove(){ const w = bits(20); w.put(165, 8); for (let i = 0; i < 5; i++){ const h = this.mhist[i]; w.put(h ? h[1] : 0, 16); } w.put(this.moyuCnt, 8);
      for (let i = 0; i < 5; i++){ const h = this.mhist[i]; w.put(h ? h[0] : 0, 5); }
      if (this.drop > 0){ this.drop--; return; } this.send(w.b); }
    move(m, gap){ const k = this.o.kind, dir = m.endsWith("'") ? 1 : 0, f = m[0]; this.serial = (this.serial + 1) & 0xff; this.fl = apply(this.fl, m);
      if (k==='qiyi'){ this.hist.unshift([QM[m], Math.round(this.ct * 1.6)]); this.qsend(0x03, 88, QM[m]); return; }
      if (k==='moyu32'){ this.moyuCnt = (this.moyuCnt + 1) & 0xff; this.mhist = [['FBUDLR'.indexOf(f) * 2 + dir, gap]].concat(this.mhist).slice(0, 5); this.moyuMove(); return; }
      if (k==='giiker'){ this.recent = [m].concat(this.recent).slice(0, 4); this.cmd.fire(this.readRaw()); return; }
      const w = bits(20);
      if (k==='gan2'){ w.put(0x2, 4); w.put(this.serial, 8); w.put('URFDLB'.indexOf(f), 4); w.put(dir, 1); w.skipTo(47); w.put(gap, 16); }
      else if (k==='gan3'){ w.put(0x55, 8); w.put(0x01, 8); w.put(9, 8); w.put(this.ct, 32, true); w.put(this.serial, 16, true); w.put(dir, 2); w.put(FACE6[f], 6); }
      else { w.put(0x01, 8); w.put(9, 8); w.put(this.ct, 32, true); w.put(this.serial, 16, true); w.put(dir, 2); w.put(FACE6[f], 6); }
      this.send(w.b); } }
  let dev = null;
  const fc = window.__fakeCube = Object.assign({kind:'gan3', name:'GANicV2_1234', mac:'AB:12:34:56:78:9A', adv:true}, window.__fakeCube || {});
  fc.turn = async (alg, gap) => { const qs = []; for (const t of alg.trim().split(/\s+/).filter(Boolean)){ const f = t[0]; if (t.endsWith('2') && fc.kind !== 'giiker') qs.push(f, f); else qs.push(t); }
    for (const q of qs){ dev.ct += gap || 120;
      if (q.endsWith('2')){ dev.fl = apply(dev.fl, q); dev.recent = [q].concat(dev.recent).slice(0, 4); dev.cmd.fire(dev.readRaw()); }
      else dev.move(q, gap || 120);
      await new Promise(r => setTimeout(r, 15)); } };
  fc.dev = () => dev;
  // pretend to be another platform (Chrome on Linux and ChromeOS never shares cube addresses from advertisements)
  if (fc.platform) Object.defineProperty(navigator, 'userAgentData', {configurable:true, value:{platform:fc.platform, brands:[{brand:'Google Chrome', version:'140'}], mobile:false}});
  fc.lose = () => { if (dev) dev.gatt.disconnect(); };
  Object.defineProperty(fc, 'drop', {configurable:true, set: n => { if (dev) dev.drop = n; }, get: () => dev ? dev.drop : 0});
  // turns as the solver says them, holding the cube some way (start: yellow on top, green in front), sent as the cube's own faces
  const ROT = {x:{U:'F',F:'D',D:'B',B:'U'}, y:{F:'R',R:'B',B:'L',L:'F'}, z:{U:'L',L:'D',D:'R',R:'U'}};
  const WIDE = {r:"L x", l:"R x'", u:"D y", d:"U y'", f:"B z", b:"F z'", M:"R L' x'", E:"U D' y'", S:"F' B z"};
  fc.held = (alg, start) => { let H = Object.assign({}, start || {U:'D', D:'U', R:'L', L:'R', F:'F', B:'B'}); const out = [];
    const toks = alg.replace(/[()]/g, ' ').trim().split(/\s+/).filter(Boolean).flatMap(t => { let m = t[0]; if (t[1]==='w') m = m.toLowerCase(); const suf = t.replace(/^[A-Za-z]w?/, '');
      const n = suf.includes('2') ? 2 : 1, inv = suf.includes("'");
      const one = WIDE[m] ? WIDE[m].split(' ') : [m]; const seq = inv ? one.slice().reverse().map(x => x.endsWith("'") ? x[0] : x + "'") : one;
      return Array(n).fill(seq).flat(); });
    for (const t of toks){ const m = t[0], inv = t.endsWith("'");
      if ('xyz'.includes(m)){ const R = ROT[m]; for (let k = 0; k < (inv ? 3 : 1); k++){ const o = Object.assign({}, H); for (const [to, from] of Object.entries(R)) H[to] = o[from]; } continue; }
      out.push(H[m] + (inv ? "'" : '')); }
    fc.hold = H;   // how the cube is held afterwards, for carrying on from there
    return out.join(' '); };
  fc.turnHeld = (alg, gap, start) => fc.turn(fc.held(alg, start), gap);
  Object.defineProperty(navigator, 'bluetooth', {configurable:true, value:{
    getAvailability: async () => true,
    requestDevice: async opts => { const o = window.__fakeCube; if (o.cancel) throw Object.assign(new Error('User cancelled the requestDevice() chooser.'), {name:'NotFoundError'});
      if (!opts.filters.some(f => o.name.startsWith(f.namePrefix))) throw Object.assign(new Error('no match'), {name:'NotFoundError'});
      dev = new Dev(o); return dev; } }});
})();
