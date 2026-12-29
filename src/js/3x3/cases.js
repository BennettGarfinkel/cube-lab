const CASES = DATA.map(c=>({...c, state:c.state.split(''), alts:c.alts||[]}));
// ZBLL: algs from SpeedCubeDB (collected in @moishy/algsets, MIT), sorted into sets by checking each case's corners.
// Each case's position comes from its first alg. Cases go in groups of 12 that share a corner case (COLL); the H set ends with two groups of 8.
{ const ZK = {t:'T',u:'U',l:'L',h:'H',pi:'Pi',s:'S',as:'AS'}, cnt = {}, HM = ['U','R','F','D','L','B'];
  for (const [k, sub, algs] of ZB_DATA){ const n = cnt[k] = (cnt[k]||0)+1;
    const c = {id:'ZB-'+ZK[k]+'-'+n, g:'ZBLL', set:'ZBLL '+ZK[k], name:ZK[k]+' '+n, nick:'', alg:algs[0], src:'SpeedCubeDB',
      alts:algs.slice(1).map(a=>({alg:a, src:'SpeedCubeDB'})), goal:'full', sub};
    Object.defineProperty(c, 'state', {configurable:true, enumerable:true, get(){
      let st = Cube.apply(Cube.solved(), Cube.invert(algs[0])); const ro = Cube.reorient(st); if (ro && ro.s) st = ro.s;
      const mp = {}; HM.forEach((f,i)=>{ mp[st[i*9+4]] = f; }); st = st.map(v=>mp[v]);
      Object.defineProperty(c, 'state', {value:st, writable:true, enumerable:true}); return st; }});
    CASES.push(c); } }
// ZBLS: a group for each F2L case, numbered the same way. Cases your normal F2L algs already solve come first in a group and say so
{ const cnt = {}, HM = ['U','R','F','D','L','B'], F2 = Object.fromEntries(CASES.filter(c=>c.g==='F2L').map(c=>[+c.id.slice(4), c]));
  for (const [n, std, ...algs] of ZS_DATA){ const k = cnt[n] = (cnt[n]||0)+1, src = i => i < std ? 'F2L '+n : 'Batten and Yu';
    const c = {id:`ZBLS-${n}-${k}`, g:'ZBLS', set:'ZBLS '+F2[n].set, name:`${n}-${k}`, nick:!std ? '' : k===1 ? `Same as F2L ${n}` : `Same as F2L ${n}, Alg ${F2[n].alts.findIndex(a=>algs.slice(0, std).includes(a.alg)) + 2}`, alg:algs[0], src:src(0), alts:algs.slice(1).map((a, i)=>({alg:a, src:src(i+1)})), goal:'eo', sub:n};
    Object.defineProperty(c, 'state', {configurable:true, enumerable:true, get(){
      let st = Cube.apply(Cube.solved(), Cube.invert(algs[0])); const mp = {}; HM.forEach((f,i)=>{ mp[st[i*9+4]] = f; }); st = st.map(v=>mp[v]);
      Object.defineProperty(c, 'state', {value:st, writable:true, enumerable:true}); return st; }});
    CASES.push(c); } }
