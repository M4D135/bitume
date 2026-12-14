import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tableau-bord-b', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'cockpit','tableau',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {module:c.BITUME.poste[nom],creer(options){c.options=options;try{return vm.runInContext('BITUME.poste["tableau-bord-b"].creer(options)',c,{timeout:3000});}finally{delete c.options;}}};
}
function volumes(piece){
  const points=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i),racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=p.map(v=>Math.round(v*1e10)).join(',');if(!points.has(k))points.set(k,points.size);return points.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[racine(i)]=racine(e[0][0]);e.push([i,v<w?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const composants=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});const q=composants.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of composants.values())assert.ok(q.v>0,piece.nom+' : volume extérieur positif');return composants.size;
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let nb=0,lisses=0;
  assert.ok(pieces.length>=5&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-tableau-bord-b-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,7.375,1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : triangle non dégénéré');
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0,p.nom+' : normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-vis'))assert.equal(n,8);if(p.nom.endsWith('-bascules')||p.nom.endsWith('-bagues'))assert.equal(n,2);if(p.nom.endsWith('-panneau')||p.nom.endsWith('-bord-roule'))assert.equal(n,1);
  }
  assert.ok(nb<=(niveau===0?4500:700),"budget "+nb);assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.13&&max[1]<.17);assert.ok(max[2]-min[2]>.54&&max[2]-min[2]<.56);assert.ok(max[0]-min[0]<.065);
  // Trois ouvertures traversantes : aucun triangle du panneau ne couvre leur centre.
  const panneau=pieces.find(p=>p.nom.endsWith('-panneau'));
  for(const [y,z] of [[.082,-.176],[.084,-.012],[.086,.144]])for(const t of panneau.tri){const [a,b,c]=t;const d=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);if(Math.abs(d)<1e-12)continue;const u=((y-a[1])*(c[2]-a[2])-(z-a[2])*(c[1]-a[1]))/d,v=((b[1]-a[1])*(z-a[2])-(b[2]-a[2])*(y-a[1]))/d;assert.ok(u<0||v<0||u+v>1,'ouverture non obturée');}
  return nb;
}
test('registre autonome, taille et placement',()=>{const {module,creer}=charger();assert.equal(typeof module.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=module.placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.pas>0&&p.rayon>=.275);assert.equal(p.recul.length,2);assert.equal(empreinte(creer()),empreinte(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, ouvertures et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons inertes (pièce mécanique), graines et LOD',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=empreinte(a.creer(o));hashes.add(h);a.creer({graine:999,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:.9})),h);}assert.equal(hashes.size,graines.length);}assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));});
test('repli des options invalides et indépendance des tableaux',()=>{const {creer}=charger();const h=empreinte(creer());for(const o of [undefined,null,0,false,'abc',{graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(empreinte(creer(o)),h);const a=creer(),b=creer();a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(empreinte(b),h);assert.equal(empreinte(creer()),h);});
