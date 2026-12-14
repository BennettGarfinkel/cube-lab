// A pretend smart cube for the browser tests: stands in for navigator.bluetooth and speaks the real protocols
// (GAN Gen2, Gen3 and Gen4, MoYu AI 2023, QiYi), so the page connects to it exactly as it would to a cube.
// Set window.__fakeCube = {kind:'gan3', name:'GANicV2_1234', mac:'AB:12:34:56:78:9A', adv:true} before connecting.
// window.__fakeCube.turn("R U R'", 120) sends turns (quarter turns; R2 goes as two), 120 ms apart on the cube's clock.
(() => {
  const SV = {gan2:'6e400001-b5a3-f393-e0a9-e50e24dc4179', gan3:'8653000a-43e6-47b7-9cb0-5fc21d4ae340', gan4:'00000010-0000-fff7-fff6-fff5fff4fff0', qiyi:'0000fff0-0000-1000-8000-00805f9b34fb'};
  const CH = {gan2:['28be4a4a-cd67-11e9-a32f-2a2ae2dbcce4','28be4cb6-cd67-11e9-a32f-2a2ae2dbcce4'], gan3:['8653000c-43e6-47b7-9cb0-5fc21d4ae340','8653000b-43e6-47b7-9cb0-5fc21d4ae340'],
    gan4:['0000fff5-0000-1000-8000-00805f9b34fb','0000fff6-0000-1000-8000-00805f9b34fb'], qiyi:['0000fff6-0000-1000-8000-00805f9b34fb','0000fff6-0000-1000-8000-00805f9b34fb']};
  // bit writer: n bits at a time, big endian, or 16/32 bit little endian words
  function bits(len){ const b = new Uint8Array(len); let at = 0;
    const put = (v, n, le) => { if (le){ for (let i = 0; i < n/8; i++) put((v >>> (8*i)) & 0xff, 8); return; }
      for (let i = n - 1; i >= 0; i--){ if ((v >>> i) & 1) b[at >> 3] |= 0x80 >> (at & 7); at++; } };
    return {put, skipTo: p => { at = p; }, b}; }
  const solvedCubies = (w, cpAt, coAt, epAt, eoAt) => { w.skipTo(cpAt); for (let i = 0; i < 7; i++) w.put(i, 3); w.skipTo(coAt); for (let i = 0; i < 7; i++) w.put(0, 2);
    w.skipTo(epAt); for (let i = 0; i < 11; i++) w.put(i, 4); w.skipTo(eoAt); for (let i = 0; i < 11; i++) w.put(0, 1); };
  const FACE6 = {U:2, R:32, F:8, D:1, L:16, B:4}, QM = {"L'":1, L:2, "R'":3, R:4, "D'":5, D:6, "U'":7, U:8, "F'":9, F:10, "B'":11, B:12};
  const QSOLVED = [0x33,0x33,0x33,0x33,0x13,0x11,0x11,0x11,0x11,0x44,0x44,0x44,0x44,0x24,0x22,0x22,0x22,0x22,0x00,0x00,0x00,0x00,0x50,0x55,0x55,0x55,0x55];
  const crc16 = b => { let c = 0xffff; for (const x of b){ c ^= x; for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xa001 : c >>> 1; } return c; };
  const qframe = body => { const n = body.length + 2, m = new Uint8Array(n); m.set(body); const c = crc16(body); m[n-2] = c & 0xff; m[n-1] = c >> 8; return m; };
  class Ch extends EventTarget {
    constructor(uuid, dev){ super(); this.uuid = uuid; this.dev = dev; this.value = null; }
    async startNotifications(){ return this; } async stopNotifications(){ return this; }
    async writeValue(buf){ this.dev.got(new Uint8Array(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf)); }
    async readValue(){ return new DataView(new Uint8Array(20).buffer); }
    fire(bytes){ this.value = new DataView(bytes.buffer); this.dispatchEvent(new Event('characteristicvaluechanged')); } }
  class Dev extends EventTarget {
    constructor(o){ super(); Object.assign(this, {o, name:o.name, serial:7, ct:1000, sent:[], heardHello:false});
      const k = o.kind; this.svcUuid = SV[k]; this.cmd = new Ch(CH[k][0], this); this.st = k==='qiyi' ? this.cmd : new Ch(CH[k][1], this);
      this.gatt = {connected:false, connect: async () => { this.gatt.connected = true; return this.server; }, disconnect: () => { this.gatt.connected = false; this.dispatchEvent(new Event('gattserverdisconnected')); }};
      this.server = {getPrimaryServices: async () => [{uuid:this.svcUuid, getCharacteristic: async u => u===this.cmd.uuid ? this.cmd : this.st}]};
      if (o.adv) this.watchAdvertisements = async () => { setTimeout(() => { const mac = o.mac.split(':').map(x=>parseInt(x,16)); const d = new Uint8Array([1,2,3, ...mac.slice().reverse()]);
        const e = new Event('advertisementreceived'); e.manufacturerData = new Map([[0x0001, new DataView(d.buffer)]]); this.dispatchEvent(e); }, 30); }; }
    crypt(){ const T = window.SmartCube._t, k = this.o.kind;
      return k==='qiyi' ? T.qiyiCrypt() : T.ganCrypt(T.GAN_KEYS[/^AiCube/.test(this.name) ? 1 : 0], this.o.mac); }
    send(bytes){ if (this.o.silent) return; this.st.fire(this.crypt().encrypt(bytes)); }
    got(enc){ const k = this.o.kind, m = this.crypt().decrypt(enc); this.sent.push(Array.from(m));
      if (k==='qiyi'){ if (m[0]!==0xfe) return; if (m[1]===21){ const mac = Array.from(m.slice(13, 19)).reverse().map(x=>x.toString(16).toUpperCase().padStart(2,'0')).join(':');
          if (mac!==this.o.mac.toUpperCase()) return; this.heardHello = true; this.qsend(0x02, QSOLVED, 88); } return; }
      const t = k==='gan2' ? m[0] : k==='gan3' ? m[1] : m[3];
      if ((k==='gan2' && t===0x04) || (k==='gan3' && m[0]===0x68 && t===0x01) || (k==='gan4' && m[0]===0xDD && t===0xED)) this.facelets();
      if ((k==='gan2' && t===0x09) || (k==='gan3' && m[0]===0x68 && t===0x07) || (k==='gan4' && m[0]===0xDD && t===0xEF)) this.battery(77); }
    facelets(){ const k = this.o.kind, w = bits(20);
      if (k==='gan2'){ w.put(0x4, 4); w.put(this.serial, 8); solvedCubies(w, 12, 33, 47, 91); }
      else if (k==='gan3'){ w.put(0x55, 8); w.put(0x02, 8); w.put(14, 8); w.put(this.serial, 16, true); solvedCubies(w, 40, 61, 77, 121); }
      else { w.put(0xED, 8); w.put(14, 8); w.put(this.serial, 16, true); solvedCubies(w, 32, 53, 69, 113); }
      this.send(w.b); }
    battery(p){ const k = this.o.kind, w = bits(20);
      if (k==='gan2'){ w.put(0x9, 4); w.put(0, 4); w.put(p, 8); } else if (k==='gan3'){ w.put(0x55, 8); w.put(0x10, 8); w.put(1, 8); w.put(p, 8); } else { w.put(0xEF, 8); w.put(1, 8); w.put(p, 8); }
      this.send(w.b); }
    qsend(op, state, batt, mv, ack){ const b = new Uint8Array(op===0x03 ? 92 : 36); b[0] = 0xfe; b[1] = b.length + 2; b[2] = op; const ts = Math.round(this.ct / 1.6);
      b[3] = ts >>> 24 & 0xff; b[4] = ts >>> 16 & 0xff; b[5] = ts >>> 8 & 0xff; b[6] = ts & 0xff; b.set(state, 7); if (op===0x03){ b[34] = mv; b[35] = batt; b[91] = ack ? 1 : 0; } else b[35] = batt;
      this.send(qframe(b)); }
    move(m){ const k = this.o.kind, dir = m.endsWith("'") ? 1 : 0, f = m[0]; this.serial = (this.serial + 1) & 0xff;
      if (k==='qiyi'){ this.qsend(0x03, this.o.solvedAfter && this.o.solvedAfter() ? QSOLVED : new Array(27).fill(0x12), 88, QM[m], 0); return; }
      const w = bits(20);
      if (k==='gan2'){ w.put(0x2, 4); w.put(this.serial, 8); w.put('URFDLB'.indexOf(f), 4); w.put(dir, 1); w.skipTo(47); w.put(this.lastGap || 100, 16); }
      else if (k==='gan3'){ w.put(0x55, 8); w.put(0x01, 8); w.put(9, 8); w.put(this.ct, 32, true); w.put(this.serial, 16, true); w.put(dir, 2); w.put(FACE6[f], 6); }
      else { w.put(0x01, 8); w.put(9, 8); w.put(this.ct, 32, true); w.put(this.serial, 16, true); w.put(dir, 2); w.put(FACE6[f], 6); }
      this.send(w.b); } }
  let dev = null;
  const fc = window.__fakeCube = window.__fakeCube || {kind:'gan3', name:'GANicV2_1234', mac:'AB:12:34:56:78:9A', adv:true};
  fc.turn = async (alg, gap) => { const qs = []; for (const t of alg.trim().split(/\s+/).filter(Boolean)){ const f = t[0]; if (t.endsWith('2')) qs.push(f, f); else qs.push(t); }
    for (const q of qs){ dev.ct += gap || 120; dev.lastGap = gap || 120; dev.move(q); await new Promise(r => setTimeout(r, 15)); } };
  fc.dev = () => dev;
  // turns as the solver says them, holding the cube some way (start: yellow on top, green in front), sent as the cube's own faces
  const ROT = {x:{U:'F',F:'D',D:'B',B:'U'}, y:{F:'R',R:'B',B:'L',L:'F'}, z:{U:'L',L:'D',D:'R',R:'U'}};
  const WIDE = {r:"L x", l:"R x'", u:"D y", d:"U y'", f:"B z", b:"F z'", M:"R L' x'", E:"U D' y'", S:"F' B z"};
  fc.held = (alg, start) => { let H = start || {U:'D', D:'U', R:'L', L:'R', F:'F', B:'B'}; const out = [];
    const toks = alg.replace(/[()]/g, ' ').trim().split(/\s+/).filter(Boolean).flatMap(t => { let m = t[0]; if (t[1]==='w') m = m.toLowerCase(); const suf = t.replace(/^[A-Za-z]w?/, '');
      const n = suf.includes('2') ? 2 : 1, inv = suf.includes("'");
      const one = WIDE[m] ? WIDE[m].split(' ') : [m]; const seq = inv ? one.slice().reverse().map(x => x.endsWith("'") ? x[0] : x + "'") : one;
      return Array(n).fill(seq).flat(); });
    for (const t of toks){ const m = t[0], inv = t.endsWith("'");
      if ('xyz'.includes(m)){ const R = ROT[m]; for (let k = 0; k < (inv ? 3 : 1); k++){ const o = Object.assign({}, H); for (const [to, from] of Object.entries(R)) H[to] = o[from]; H = Object.assign({}, H); } continue; }
      out.push(H[m] + (inv ? "'" : '')); }
    return out.join(' '); };
  fc.turnHeld = (alg, gap) => fc.turn(fc.held(alg), gap);
  Object.defineProperty(navigator, 'bluetooth', {configurable:true, value:{
    getAvailability: async () => true,
    requestDevice: async opts => { const o = window.__fakeCube; if (o.cancel) throw Object.assign(new Error('User cancelled the requestDevice() chooser.'), {name:'NotFoundError'});
      if (!opts.filters.some(f => o.name.startsWith(f.namePrefix))) throw Object.assign(new Error('no match'), {name:'NotFoundError'});
      dev = new Dev(o); return dev; } }});
})();
