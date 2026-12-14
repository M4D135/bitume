import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='canal-diffuseur';
const source=readFileSync(new URL('../src/poste/canal-diffuseur.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/canal-diffuseur.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'carbone',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),
    XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    require:interdit('require'),setTimeout:interdit('setTimeout'),
    performance:Object.freeze({now:interdit('performance.now')})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste[nom];
  return {c,poste,creer(options){
    c.options=options;
    try{return vm.runInContext('BITUME.poste["canal-diffuseur"].creer(options)',c,{timeout:2000});}
    finally{delete c.options;}
  }};
}
function bornes(p){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){
    min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);
  }
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length===2&&pieces.length<=14);
  let nombre=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-canal-diffuseur-(canal|splitter)$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,7.125);
    assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);nombre+=p.tri.length;
    const aretes=new Map(), sommets=new Map();let volume=0;
    const sommet=v=>{const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t, f=cross(sub(b,a),sub(c,a)), norme=Math.hypot(...f);
      assert.ok(norme>1e-12);
      for(const n of [na,nb,nc]){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/norme>1e-8);}
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(sommet);
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3], k=Math.min(u,v)+','+Math.max(u,v);
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);
      }
    }
    for(const [k,e] of aretes){assert.equal(e[0],2,p.nom+' arête fermée '+k);assert.equal(e[1],0,p.nom+' orientation '+k);}
    assert.ok(volume>0,p.nom+' volume orienté vers extérieur');
  }
  assert.ok(lisses>0);assert.ok(nombre<=(niveau===0?2200:280));
  const canal=pieces.find(p=>p.nom.endsWith('-canal')), lame=pieces.find(p=>p.nom.endsWith('-splitter'));
  const c=bornes(canal), l=bornes(lame);
  proche(c.max[0]-c.min[0],.30);proche(c.min[0],-.15);proche(c.max[0],.15);
  proche(l.min[1],0);proche(l.max[1]-l.min[1],.05);
  assert.ok(c.min[1]>=0&&c.max[1]<.23&&c.max[2]-c.min[2]<.42);
  assert.ok(l.min[0]>.06&&l.max[0]<=.15);
  // Un rayon longitudinal central traverse l'ouverture : aucune cloison pleine.
  for(const p of pieces)for(const [a,b,c] of p.tri){
    const u=sub(b,a),v=sub(c,a),d=[1,0,0],h=cross(d,v),det=dot(u,h);
    if(Math.abs(det)<1e-12)continue;
    const s=sub([-.20,.075,0],a),q=cross(s,u),alpha=dot(s,h)/det,beta=dot(d,q)/det,t=dot(v,q)/det;
    assert.ok(!(alpha>=-1e-10&&beta>=-1e-10&&alpha+beta<=1+1e-10&&t>=0&&t<=.4),'canal obstrué');
  }
  return nombre;
}
test('registre autonome, placement et source bornée',()=>{
  const {c,poste,creer}=charger();
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const p=poste.placement;assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite));
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0);
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, saisons et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines){
    const ref=creer({graine,niveau});assert.equal(verifier(ref,niveau),niveau?232:1684);
    for(const saison of saisons)assert.equal(hash(creer({graine,niveau,saison,vent:1})),hash(ref),'pièce inerte');
  }
});
test('déterminisme, graines et repli sur options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variations=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variations.add(h);
      a.creer({graine:17,niveau:1-niveau});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }
    assert.equal(variations.size,graines.length);
  }
  const h=hash(a.creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),h);
  for(const o of [null,false,0,'',{}])assert.equal(hash(a.creer(o)),h);
  assert.equal(hash(a.creer({niveau:'1'})),h);
});
test('créations indépendantes et LOD allégé',()=>{
  const {creer}=charger(),a=creer({graine:46}),b=creer({graine:46}),h=hash(b);
  a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer({graine:46})),h);
  assert.ok(verifier(creer({niveau:1}),1)<verifier(b,0));
});
