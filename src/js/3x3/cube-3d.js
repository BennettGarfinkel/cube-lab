// ---------- 3D cube for Cards and One-look: shows any position; drag to turn it ----------
function springBack(theta, phi){ const T=0.62, P=0.5, k=0.14; let dt=(T-theta)%(2*Math.PI); if(dt>Math.PI) dt-=2*Math.PI; if(dt<-Math.PI) dt+=2*Math.PI;
  return Math.abs(dt)<1e-3 && Math.abs(P-phi)<1e-3 ? [T,P] : [theta+dt*k, phi+(P-phi)*k]; }
const Cube3D = (() => {
  const HEX = {U:0xF5D80F,F:0x1FA34A,R:0xF2851D,B:0x2463D6,L:0xD6322E,D:0xFFFFFF,X:0x9AA1AD};
  const ok = () => typeof THREE !== 'undefined'; let r = null, scene, cam, stickers = [], theta = 0.62, phi = 0.5, raf = 0, held = false, spring = false;
  const FAIL = '<div class="err">The 3D view could not load on this device. Try Top or Two sides.</div>';
  function init(){
    r = new THREE.WebGLRenderer({antialias:true, alpha:true}); r.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const body = new THREE.BoxGeometry(0.98,0.98,0.98), bm = new THREE.MeshBasicMaterial({color:0x16181e});
    const sh = new THREE.Shape(), w = 0.42, q = 0.09; sh.moveTo(-w+q,-w); sh.lineTo(w-q,-w); sh.quadraticCurveTo(w,-w,w,-w+q); sh.lineTo(w,w-q); sh.quadraticCurveTo(w,w,w-q,w); sh.lineTo(-w+q,w); sh.quadraticCurveTo(-w,w,-w,w-q); sh.lineTo(-w,-w+q); sh.quadraticCurveTo(-w,-w,-w+q,-w);
    const sg = new THREE.ShapeGeometry(sh), groups = {};
    Cube.ST.forEach((s,i)=>{ (groups[CUBIE[i]] = groups[CUBIE[i]] || []).push(i); });
    for (const [k, idx] of Object.entries(groups)){ const p = k.split(',').map(Number), g = new THREE.Group(); g.position.set(p[0], p[1], p[2]); g.add(new THREE.Mesh(body, bm));
      idx.forEach(i=>{ const n = Cube.ST[i].n, m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({color:0x888888, side:THREE.DoubleSide}));
        m.position.set(n[0]*0.495, n[1]*0.495, n[2]*0.495); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(n[0],n[1],n[2])); g.add(m); stickers[i] = m; });
      scene.add(g); }
    const el = r.domElement; let drag = null;
    el.addEventListener('pointerdown', e=>{ drag = {x:e.clientX, y:e.clientY}; held = true; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e=>{ if (!drag) return; theta -= (e.clientX-drag.x)*0.01; phi = Math.max(-1.45, Math.min(1.45, phi + (e.clientY-drag.y)*0.01)); drag = {x:e.clientX, y:e.clientY}; });
    const end = () => { drag = null; held = false; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  function loop(){ const el = r.domElement; if (!el.isConnected){ raf = 0; return; } const w = el.parentNode.clientWidth;
    if (w && el.width !== Math.round(w*r.getPixelRatio())) r.setSize(w, w, false);
    if (spring && !held) [theta, phi] = springBack(theta, phi);
    const d = 10.6; cam.position.set(d*Math.cos(phi)*Math.sin(theta), d*Math.sin(phi), d*Math.cos(phi)*Math.cos(theta)); cam.lookAt(0,0,0); cam.aspect = 1; cam.updateProjectionMatrix();
    r.render(scene, cam); raf = requestAnimationFrame(loop); }
  // fresh: a new position. Cards start at a random angle (find the case yourself); 'home' starts at the usual front-right view
  // sprung: eases back to the home view after you let go (One-look)
  function mount(box, st, fresh, home, sprung){ if (!box) return;
    if (!ok()){ box.innerHTML = threeFailed ? FAIL : '<div class="err">Loading 3D…</div>';
      if (!threeFailed) loadThree().then(()=>{ if (box.isConnected) mount(box, st, fresh, home, sprung); }, ()=>{ if (box.isConnected) box.innerHTML = FAIL; });
      return; }
    box.querySelectorAll('.err').forEach(x=>x.remove());
    if (!r) init(); spring = !!sprung;
    if (fresh){ if (home){ theta = 0.62; phi = 0.5; } else { theta = Math.random()*Math.PI*2; phi = 0.15 + Math.random()*0.6; } }
    st.forEach((c,i)=>stickers[i].material.color.setHex(HEX[c]!==undefined ? HEX[c] : HEX.X)); box.appendChild(r.domElement);
    cancelAnimationFrame(raf); loop(); }
  return { mount };
})();

