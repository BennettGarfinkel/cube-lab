// The worked examples in the guides (LabWalk): every step can be done, does what its text says, and each solve ends where it claims
const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), cut = n => { const a = html.indexOf('/*<' + n + '*/'), b = html.indexOf('/*' + n + '>*/'); return html.slice(a, b); };
const SETS = JSON.parse(html.slice(html.indexOf('const MORE_SETS = ') + 18, html.indexOf('};\n', html.indexOf('const MORE_SETS = ')) + 1));
const {E, C, S, I, W} = new Function('SETS', cut('moreeng') + '\n' + cut('labcore') + '\n' + cut('walk') + '\nconst C = LabCore(MoreEngine), S = LabSolve(MoreEngine, C, SETS), I = LabInfo(MoreEngine, C, S, SETS); return {E:MoreEngine, C, S, I, W:LabWalk(MoreEngine, C, S, SETS, I)};')(SETS);
const bad=[],N=+process.argv[2]||4;let steps=0;const T={'333oh':['ll'],'444':['cen','edges','yau'],'555':['cen','edges','yau'],'666':['cen','edges','yau'],'777':['cen','edges','yau'],pyram:['v'],skewb:['layer'],minx:['star','ll'],fto:['fcen','ftri','fc2','flbt','ll'],sq1:['shape','last']};
for(const [ev,ks] of Object.entries(T))for(const k of ks){let mx=0;const M=ev==='777'||ev==='666'?Math.ceil(N/3):N;for(let i=0;i<M;i++){const t=Date.now(),r=W.walk(ev,k);if(i)mx=Math.max(mx,Date.now()-t);const say=x=>bad.push(`${ev} ${k}: ${x} | ${r&&r.scr}`);if(!r){say('none');continue}
 const z=ev==='sq1'?null:I.q(ev);let prev=null;r.parts.forEach((p,pi)=>{let s=z?(p.st||z.apply(z.id,p.scr)):C.sq.run(C.sq.solved(),p.scr);
  if(prev&&p.st&&[...prev].some((v,j)=>z.face[v]!==z.face[p.st[j]]))say('parts do not follow on');
  for(const q of p.steps){steps++;if(!q.why||/undefined|null|NaN|\$\{|  |\.\./.test(q.why)||/undefined/.test(q.k))say('text: '+q.k+' '+q.why);if(!q.w.length&&!/already|All four/.test(q.why))say('empty step '+q.k);
   if(z)for(const w of q.w){s=z.apply(s,w);if(!s){say('cannot read '+w);return}}else{s=C.sq.run(s,q.w);if(!s){say('blocked');return}}
   for(const w of q.why.match(/(?<![\w-])\d?[RUFLDB]w?2?'?(?![\w'-])|(?<![\w-])\d?[rufldb][2'](?![\w'])/g)||[])if(z&&ev!=='fto'&&!q.w.includes(w)&&!/^\w$/.test(w))say(`says ${w} but does ${q.w.join(' ')}`);
   if(k==='cen'){const m=/(\w+) (?:pair|bar): (\d) of (\d)/.exec(q.k);const NM=['White','Red','Green','Yellow','Orange','Blue'],n=+ev[0],cs=z.P.stickers.map(x=>x.c);if(m){const c=NM.indexOf(m[1]);let best=0;for(const ax of [0,1])for(let o=1;o<n-1;o++){let a=0;cs.forEach((v,j)=>{if(z.face[j]!==2)return;const l=[0,1].map(d=>Math.round((v[d]+1-1/n)*n/2));if(l[ax]===o&&l[1-ax]>0&&l[1-ax]<n-1&&z.face[s[j]]===c)a++});best=Math.max(best,a)}if(best<+m[2])say(q.k+' not true, has '+best)}
     const d=/^(\w+) center done/.exec(q.k);if(d&&!cs.every((v,j)=>z.face[j]!==0||v.filter(x=>Math.abs(x)>1-1.5/n).length>1||z.face[s[j]]===NM.indexOf(d[1])))say('center not done')}
   if(k==='edges'){const m=/(\w+|\d+) edges? (?:is|are) finished/.exec(q.why);}}
  prev=s;});
 // the end
 const f=z&&z.face,s=prev;if(k==='cen'){const n=+ev[0];z.P.faces.forEach((_,fc)=>{const l=z.P.stickers.map((x,j)=>j).filter(j=>f[j]===fc&&z.P.stickers[j].c.filter(v=>Math.abs(v)>1-1.5/n).length<2);if(new Set(l.map(j=>f[s[j]])).size>1)say('centers not solved')});if(!S.holds(z).some(h=>z.P.faces.every((_,fc)=>{const j=z.P.stickers.findIndex((x,j)=>f[j]===fc&&x.c.filter(v=>Math.abs(v)>1-1.5/n).length<2);return f[s[j]]===S.faceIn(z,h,fc)})))say('colors in the wrong order')}
 if(k==='ll'&&!f.every((c,j)=>{return f[s[j]]===f[s[f.indexOf(c)]]}))say('not solved');
 if(k==='star'){const P=C.pieces(z),D=f.indexOf(11);for(const p of P.filter(p=>p.length===2&&p.some(j=>f[j]===11)))for(const j of p){const mid=P.find(q=>q.length>3).find(x=>f[x]===f[j]);if(f[s[j]]!==f[s[mid]])say('the star is not done')}}
 if(k==='v'){const l=[...Array(z.N).keys()].filter(j=>f[j]===3);if(z.P.stickers.length!==36||r.parts[0].steps.length<2)say('the V')}
 if(k==='yau'){const n=+ev[0],G=I.Y.geo(z,n),cen=G.cen.map(l=>new Set(l.map(j=>f[s[j]])));if(cen.some(x=>x.size>1))say('centers not solved');if([...cen[3]][0]!==0)say('white is not on the bottom');for(const b of [1,2,4,5])for(const [x,y] of G.P.slots[G.at(3,b)].map(p=>f[p[0]]===3?p:[p[1],p[0]]))if(f[s[x]]!==0||f[s[y]]!==[...cen[b]][0]){say('the cross is not solved');break}}
 if(k==='edges'||k==='yau'){const n=+ev[0],m=new Map();z.P.stickers.forEach((x,j)=>{const b=x.c.map(v=>Math.abs(v)>1-1.5/n);if(b.filter(Boolean).length!==2)return;const key=f[j]+':'+x.c.map((v,a)=>b[a]?Math.sign(v):'').join();if(!m.has(key))m.set(key,new Set());m.get(key).add(f[s[j]])});if([...m.values()].some(x=>x.size>1))say('edges not paired')}
 if(k==='shape'&&S.sqx.D.get(S.sqx.cls(s.s)))say('not a cube');if(k==='last'&&!S.sqx.goal.all(s))say('not solved');}
}
console.log(JSON.stringify({bad:bad.slice(0, 10), steps}));
