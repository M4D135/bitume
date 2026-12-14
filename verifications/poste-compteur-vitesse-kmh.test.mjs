import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='compteur-vitesse-kmh';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  for(const [i,t] of p.tri.entries()){
    const ids=t.slice(0,3).map(v=>{const k=v.map(x=>Math.round(x*1e12)).join(',');if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);});
    for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}
  }
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+k);}
  const v=new Map();for(const [i,t] of p.tri.entries()){const id=root(i);if(!v.has(id))v.set(id,{o:t[0],s:0});const q=v.get(id),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;}
  for(const q of v.values())assert.ok(q.s>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' face non dégénérée');
      for(let j=0;j<3;j++){assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-6);assert.ok(dot(f,t[j+3])/a>1e-8,p.nom+' normale sortante');for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-6))lisses++;
    }volumes(p);
  }
  assert.ok(total<=(niveau===1?500:4500),String(total));assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.09)<1e-9);assert.ok(Math.abs(min[2]+.045)<1e-9);assert.ok(Math.abs(max[2]-.045)<1e-9);assert.ok(max[0]-min[0]<.032);
  return total;
}
test('registre autonome, taille et placement',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(p.placement.rayon,.045);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.pas>=.09);assert.equal(p.placement.recul.length,2);});
for(const niveau of [0,1])test('cotes, budget, topologie, normales LOD '+niveau,()=>{const p=charger();for(const vitesse of [0,90,126,180,270,360,NaN,Infinity,-10,400])verifier(p.creer({niveau,vitesse,graine:46}),niveau);});
test('saisons inertes, déterminisme inter-VM, options invalides et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opt=Object.freeze({niveau,graine:42});const attendu=hash(a.creer(opt));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opt,saison,vent:1})),attendu);for(const graine of [0,-17,'test',NaN,Infinity,null])assert.equal(hash(b.creer({niveau,graine})),attendu);assert.equal(hash(b.creer(opt)),attendu);const p=a.creer(opt);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(opt)),attendu);}assert.equal(hash(a.creer()),hash(a.creer(null)));});
test('gravure en retrait, chrome, aiguilles et demi-échelle',()=>{const p=charger();const a=p.creer({vitesse:0}),b=p.creer({vitesse:360});const trouver=(ps,s)=>ps.find(x=>x.nom.endsWith(s));const blanc=trouver(a,'chiffres-incrustes-et-graduations');const noir=trouver(a,'fond-grave');assert.ok(noir.tri.some(t=>t.slice(0,3).every(v=>Math.abs(v[0]+.00395)<1e-12)));assert.ok(blanc.tri.some(t=>t.slice(0,3).every(v=>Math.abs(v[0]+.00426)<1e-12)));assert.equal(trouver(a,'lunette-chromee').mat,1.25);assert.notEqual(hash(trouver(a,'aiguilles')),hash(trouver(b,'aiguilles')));assert.equal(hash(a),hash(p.creer({vitesse:-1})));assert.equal(hash(b),hash(p.creer({vitesse:500})));assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer(),0));});
