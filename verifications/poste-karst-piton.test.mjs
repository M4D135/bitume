import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/karst-piton.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/karst-piton.js'});
const nom='karst-piton', graines=[0,1,139,20261214,-17,0x7fffffff,0xffffffff,'karst',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,performance:{now:interdit},fetch:interdit,XMLHttpRequest:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];}
// Les couleurs de la roche sont des sous-maillages du même solide fermé.
function ferme(tris){const ids=new Map(),edges=new Map();let volume=0;
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  for(const [a,b,c] of tris){const t=[a,b,c].map(id);volume+=dot(a,cross(b,c))/6;
    for(let i=0;i<3;i++){const u=t[i],v=t[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);}}
  for(const [n,s] of edges.values()){assert.equal(n,2,'arête fermée');assert.equal(s,0,'arête opposée');}assert.ok(volume>0,'volume orienté vers extérieur');}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=7);const noms=new Set(),roche=[];let total=0,max=-Infinity,min=Infinity,rayon=0,sommet=0,failles=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-karst-piton-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([23,7,26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    if(p.mat===23)roche.push(...p.tri);else ferme(p.tri);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-10);
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){max=Math.max(max,v[1]);min=Math.min(min,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));if(p.mat===27){if(v[1]>40)sommet++;if(v[1]>3&&v[1]<37)failles++;}}}}
  ferme(roche);assert.ok(total<=(niveau===1?1500:12000));assert.ok(Math.abs(min)<1e-8);assert.ok(Math.abs(max-45)<1e-8);assert.ok(rayon<=17);assert.ok(lisses>0&&sommet>0&&failles>0);return total;}
test('module autonome, taille et placement',()=>{const p=charger(),pl=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(pl.recul[0]>=pl.rayon&&pl.recul[1]>=pl.recul[0]&&pl.pas>2*pl.rayon);assert.equal(pl.raccord,0);assert.ok(pl.souplesse>=0&&pl.souplesse<=1);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|require|Image|WebSocket|XMLHttpRequest)\b|Math\s*\.\s*random/);assert.equal(empreinte(p.creer()),empreinte(p.creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('saisons : jungle tropicale persistante, palettes distinctes, roche stable',()=>{const p=charger();for(const niveau of [0,1]){const sorties=saisons.map(saison=>p.creer({niveau,saison,graine:139}));assert.equal(new Set(sorties.map(v=>empreinte(v.filter(x=>x.mat===27).map(x=>x.couleur)))).size,4);assert.equal(new Set(sorties.map(v=>empreinte(v.filter(x=>x.mat===23)))).size,1);assert.equal(empreinte(sorties[2]),empreinte(p.creer({niveau,graine:139})));}});
test('graine, répétition intercalée, deux VM, options invalides et vent',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau,vent:.4});const a=empreinte(p.creer(o));p.creer({graine:7,niveau:1-niveau});assert.equal(empreinte(p.creer(o)),a);assert.equal(empreinte(q.creer(o)),a);h.push(a);}assert.equal(new Set(h).size,graines.length);const d=empreinte(p.creer({niveau}));for(const graine of [null,NaN,Infinity,{},[]])assert.equal(empreinte(p.creer({graine,niveau,vent:NaN,saison:'invalide'})),d);assert.notEqual(empreinte(p.creer({niveau,vent:1})),d);}});
test('indépendance des créations et réduction effective du LOD',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=empreinte(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=999;assert.equal(empreinte(b),h);assert.equal(empreinte(p.creer()),h);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(b,0));});
