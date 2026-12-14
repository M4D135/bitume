import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='muret-pierre-e';
const source=readFileSync(new URL('../src/poste/muret-pierre-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/muret-pierre-e.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,668,20261214,-17,0x7fffffff,0xffffffff,'calcaire','pierre sèche','',...Array.from({length:32},(_,i)=>i*7919+2)];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    performance:Object.freeze({now:interdit('performance.now')}),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie la fermeture, l'orientation des arêtes et le volume de chaque pierre.
function volumes(piece){
  const map=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!map.has(k))map.set(k,map.size);return map.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const composants=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});const c=composants.get(k);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composants.values())assert.ok(c.v>1e-8,'volume extérieur positif');
  return composants.size;
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set();let nb=0,lisses=0,blocs=0,tombees=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-muret-pierre-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'ni NaN ni infini');
        if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}assert.ok(Math.hypot(v[0],v[2])<=1.65);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-10,'triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>0,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    const c=volumes(p);
    if(p.nom.includes('-tombee-')){
      assert.equal(c,1);tombees++;assert.equal(Math.min(...p.tri.flatMap(t=>t.slice(0,3).map(v=>v[1]))),0);
      assert.ok(p.tri.every(t=>t.slice(0,3).every(v=>v[2]<-.29&&v[1]<.2)));
    }else if(p.nom.includes('-calcaire-'))blocs+=c;
    else assert.equal(c,1);
  }
  assert.equal(tombees,2);assert.equal(blocs,niveau===0?27:17);
  assert.equal(nb,niveau===0?1720:240);assert.ok(nb<=(niveau===0?1750:250));
  assert.equal(min[0],-1.5);assert.equal(max[0],1.5);assert.equal(min[1],0);assert.equal(max[1],.9);
  assert.ok(min[2]>=-.91&&max[2]<=.38);if(niveau===0)assert.ok(lisses>0);
}
test('enveloppe, placement et indépendance',()=>{
  const {placement,creer}=charger();assert.equal(placement.raccord,3);assert.equal(placement.pas,3);
  assert.equal(placement.souplesse,0);assert.equal(placement.rayon,1.65);assert.ok(placement.recul[0]>0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, cotes et demi-budget N'+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
function profil(pieces,x){return [...new Set(pieces.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))))].sort().join(';');}
test('raccord de 3 m invariant entre deux graines',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const p=profil(creer({graine:0,niveau}),-1.5);assert.ok(p.length>10);for(const graine of graines){const m=creer({graine,niveau});assert.equal(profil(m,-1.5),p);assert.equal(profil(m,1.5),p);}}
});
test('déterminisme, saisons minérales, options invalides et aucune mutation partagée',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),attendu=hash(p);h.add(attendu);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);}
    assert.equal(h.size,graines.length);
    const o={graine:668,niveau},attendu=hash(a.creer(o));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),attendu,'mur minéral invariant');
    const p=a.creer(o),q=a.creer(o);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(q),attendu);assert.equal(hash(a.creer(o)),attendu);
  }
  const d=hash(a.creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),d);
  for(const o of [undefined,null,false,0,'',{}])assert.equal(hash(a.creer(o)),d);
});
