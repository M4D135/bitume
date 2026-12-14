import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'muret-pierre-b';
const source = readFileSync(new URL('../src/poste/'+nom+'.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/'+nom+'.js' });
const graines = [0,1,46,20261214,-17,0x7fffffff,0xffffffff,'calcaire','grès',''];
const saisons = ['printemps','ete','automne','hiver'];
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b,e=1e-8)=>Math.abs(a-b)<e;
function charger() {
  const interdit = n => () => { throw new Error('Dépendance interdite : '+n); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:Object.freeze({now:interdit('performance.now')}),
    crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')}),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const module=contexte.BITUME.poste[nom];
  assert.equal(typeof module?.creer,'function');
  return {contexte,placement:module.placement,creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext('BITUME.poste["muret-pierre-b"].creer(optionsDeTest)',contexte,{timeout:2000});}
    finally{delete contexte.optionsDeTest;}
  }};
}
// Contrôle topologique par volume distinct, indépendamment du lot de couleur.
function volumes(piece) {
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée '+k);}
  const map=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);
    if(!map.has(k))map.set(k,{origin:tri[0],volume:0,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
    const v=map.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,v.origin));
    v.volume+=dot(a,cross(b,c))/6;
    for(const p of tri.slice(0,3))for(let j=0;j<3;j++){v.min[j]=Math.min(v.min[j],p[j]);v.max[j]=Math.max(v.max[j],p[j]);}
  });
  for(const v of map.values())assert.ok(v.volume>1e-9,piece.nom+' volume positif');
  return [...map.values()];
}
function verifier(pieces,niveau,graine,placement) {
  const message='niveau '+niveau+', graine '+graine;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set(),comp=[];
  const raccord=[0,0];let total=0,lisses=0;
  assert.ok(Array.isArray(pieces)&&pieces.length>=2&&pieces.length<=14,message);
  for(const piece of pieces){
    assert.match(piece.nom,/^poste-muret-pierre-b-.+$/);assert.ok(!names.has(piece.nom));names.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.equal(piece.mat,23);
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(piece.tri.length);total+=piece.tri.length;
    for(const tri of piece.tri){
      assert.equal(tri.length,6);
      tri.forEach((p,i)=>{assert.equal(p.length,3);assert.ok(p.every(Number.isFinite),message+' vecteur fini');
        if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],p[j]);max[j]=Math.max(max[j],p[j]);}
          assert.ok(Math.hypot(p[0],p[2])<=placement.rayon+1e-8,message+' rayon');}
        else assert.ok(proche(Math.hypot(...p),1,1e-6),message+' normale unitaire');});
      const [a,b,c,na,nb,nc]=tri,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,message+' triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(face,n)/aire>1e-8,message+' normale extérieure');
      if(na.some((v,i)=>!proche(v,nb[i],1e-5)||!proche(v,nc[i],1e-5)))lisses++;
      for(let k=0;k<2;k++)if(tri.slice(0,3).every(p=>proche(p[0],k?1.5:-1.5)))raccord[k]+=aire/2;
    }
    comp.push(...volumes(piece));
  }
  assert.equal(total,niveau===0?3452:492,message+' nombre exact');
  assert.ok(total<=(niveau===0?3500:500),message+' budget');assert.ok(lisses>0);
  assert.ok(proche(min[0],-1.5)&&proche(max[0],1.5),message+' longueur 3 m');
  assert.ok(proche(min[1],0)&&proche(max[1],.9),message+' hauteur 90 cm');
  assert.ok(min[2]>=-.34&&max[2]<=.65,message+' emprise transversale');
  const tombes=comp.filter(v=>v.min[2]>.27&&proche(v.min[1],0)&&v.max[1]<.2);
  assert.equal(tombes.length,2,message+' deux pierres tombées distinctes');
  assert.equal(comp.length,niveau===0?48:41,message+' 35 blocs, cœur, cales et deux pierres au sol');
  assert.ok(proche(raccord[0],raccord[1],1e-7)&&raccord[0]>.3,message+' section identique aux deux bouts');
  return raccord[0];
}
test('module autonome, placement raccordable et taille',()=>{
  const {contexte,placement,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(placement.raccord,3);assert.equal(placement.pas,3);assert.equal(placement.souplesse,0);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer,placement}=charger();let section;
  for(const graine of graines){const s=verifier(creer({graine,niveau}),niveau,graine,placement);if(section===undefined)section=s;else assert.ok(proche(s,section,1e-7),'raccord indépendant de la graine');}
});
test('raccord continu entre LOD et graines',()=>{
  const {creer,placement}=charger();
  assert.ok(proche(verifier(creer({graine:17,niveau:0}),0,17,placement),verifier(creer({graine:83,niveau:1}),1,83,placement),1e-7));
});
test('déterminisme, diversité, saisons sans effet sur la pierre et vent',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){
      const options=Object.freeze({graine,niveau}),attendu=hash(a.creer(options));hashes.add(attendu);
      for(const saison of saisons)assert.equal(hash(a.creer({graine,niveau,saison,vent:.8})),attendu);
      a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
      assert.deepEqual(options,{graine,niveau});
    }
    assert.equal(hashes.size,graines.length);
  }
});
test('valeurs invalides et indépendance des tableaux',()=>{
  const {creer}=charger(),defaut=hash(creer());
  for(const o of [undefined,null,0,false,'pierre',{}])assert.equal(hash(creer(o)),defaut);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),defaut);
  for(const niveau of [undefined,null,-1,0,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),defaut);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
