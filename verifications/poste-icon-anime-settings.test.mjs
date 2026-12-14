import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='icon-anime-settings';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proches=(a,b,e=1e-10)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
function charger(){
  const interdit=n=>()=>{throw Error('Interdit : '+n);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),
    document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,1);
  const p=pieces[0];
  assert.equal(p.nom,'poste-'+nom+'-trait');assert.equal(p.groupe,nom);
  assert.equal(p.mat,17);assert.equal(p.couleur.length,3);
  assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.ok(p.couleur[0]>p.couleur[1]&&p.couleur[1]>p.couleur[2]);
  assert.equal(p.tri.length,niveau===1?64:512);
  assert.ok(p.tri.length<=(niveau===1?80:600));
  let rmax=0,volume=0,lisses=0;
  const ids=new Map(),edges=new Map();
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const tr of p.tri){
    assert.equal(tr.length,6);
    for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    for(const v of tr.slice(0,3)){
      assert.ok(v[1]>=-1e-12);assert.ok(Math.abs(v[0])<=.00024+1e-12);
      rmax=Math.max(rmax,Math.hypot(v[1]-.01,v[2]));
    }
    const [a,b,c,...ns]=tr,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
    assert.ok(aire>1e-12);
    for(const n of ns){proches(Math.hypot(...n),1,1e-6);assert.ok(dot(n,face)/aire>1e-8);}
    if(ns.some(n=>Math.hypot(...sub(n,ns[0]))>1e-5))lisses++;
    if(niveau===1)assert.ok(face[0]>0);
    volume+=dot(a,cross(b,c))/6;
    const v=[id(a),id(b),id(c)];
    for(let i=0;i<3;i++){
      const a=v[i],b=v[(i+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(cle))edges.set(cle,[]);
      edges.get(cle).push(a<b?1:-1);
    }
  }
  proches(rmax,.01);
  if(niveau===0){assert.ok(lisses>0&&volume>0);for(const v of edges.values()){assert.equal(v.length,2);assert.equal(v[0]+v[1],0);}}
  else assert.equal([...edges.values()].filter(v=>v.length===1).length,64);
}
// Rayon externe du tracé sur une demi-droite centrée ; utilise les arêtes du maillage.
function rayon(pieces,a){
  const u=[Math.cos(a),Math.sin(a)];let max=0;
  for(const tr of pieces[0].tri)for(let i=0;i<3;i++){
    const a=tr[i],b=tr[(i+1)%3],p=[a[1]-.01,a[2]],d=[b[1]-a[1],b[2]-a[2]];
    const den=u[0]*d[1]-u[1]*d[0];if(Math.abs(den)<1e-15)continue;
    const t=(p[1]*u[0]-p[0]*u[1])/-den;
    if(t>=-1e-10&&t<=1+1e-10)max=Math.max(max,dot([p[0]+t*d[0],p[1]+t*d[1]],u));
  }
  return max;
}
test('module autonome, placement et limite de taille',()=>{
  const m=charger();assert.equal(m.periodeMs,8000);assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(m.placement.rayon,.01);assert.equal(m.placement.pas,.02);assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
  assert.equal(JSON.stringify(m.placement.recul),'[0,0]');
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\b(?:import|export)\s/);
});
for(const niveau of [0,1]){
  test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
    const m=charger();for(const temps of [0,123,1375,2000,7999.999,-123,NaN,Infinity,-Infinity])verifier(m.creer({niveau,temps}),niveau);
  });
  test('huit dents, creux et diamètre LOD '+niveau,()=>{
    const p=charger().creer({niveau});
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,dent=rayon(p,a),creux=rayon(p,a+Math.PI/8);
      assert.ok(dent>.009&&dent-creux>.001,`${dent} / ${creux}`);
    }
  });
}
test('rotation continue, absolue, sans dérive et périodique',()=>{
  const m=charger();proches(m.angle(2000),Math.PI/2);proches(m.angle(4000),Math.PI);proches(m.angle(8000),0);
  proches(m.angle(-2000),3*Math.PI/2);proches(m.angle(50)-m.angle(49),2*Math.PI/8000);
  for(const niveau of [0,1]){
    const p=m.creer({niveau}),base=hash(p),tr=p[0].tri,refs=tr.flat();
    assert.equal(m.animer(p,2000),p);assert.equal(hash(p),hash(m.creer({niveau,temps:2000})));assert.notEqual(hash(p),base);
    const a=m.creer({niveau})[0].tri[0][0],b=p[0].tri[0][0];
    proches(b[0],a[0]);proches(b[1],.01-a[2]);proches(b[2],a[1]-.01);
    for(let i=0;i<1000;i++)m.animer(p,i*17.3);
    m.animer(p,8000);assert.equal(hash(p),base);assert.equal(p[0].tri,tr);
    tr.flat().forEach((v,i)=>assert.equal(v,refs[i]));
    m.animer(p,7999.999);const avant=p[0].tri[0][0].slice();m.animer(p,8000);
    assert.ok(Math.hypot(...sub(avant,p[0].tri[0][0]))<1e-8);
  }
});
test('déterminisme, saisons neutres, options invalides et instances isolées',()=>{
  const m=charger(),autre=charger(),base=hash(m.creer());
  for(const o of [undefined,null,0,'engrenage',{}, {temps:NaN},{temps:Infinity},{niveau:'1'}])assert.equal(hash(m.creer(o)),base);
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,temps:1347,graine:42});const h=hash(m.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,1,-1,'abc',NaN])assert.equal(hash(m.creer({...o,saison,graine,vent:1})),h);
    assert.equal(hash(autre.creer(o)),h);
    const a=m.creer(o),b=m.creer(o);m.animer(a,100);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(m.creer(o)),h);
  }
});
