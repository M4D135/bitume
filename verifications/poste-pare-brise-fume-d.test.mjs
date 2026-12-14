import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pare-brise-fume-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,57,20261214,-17,0xffffffff,'cockpit',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw Error('Interdit : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
// Vérifie les arêtes par leurs coordonnées et le volume signé de chaque
// composante (notamment les sept têtes, pas seulement la somme globale).
function volumes(piece){
  const aretes=new Map(),parent=piece.tri.map((_,i)=>i),ids=new Map();
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);
    if(e.length)parent[racine(i)]=racine(e[0].i);e.push({i,s:u<v?1:-1});
  }});
  for(const [k,e] of aretes){assert.equal(e.length,2,piece.nom+' arête fermée '+k);assert.equal(e[0].s+e[1].s,0,piece.nom+' orientation '+k);}
  const comp=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,piece.nom+' volume positif');
  return comp.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=4);const noms=new Set();let nb=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-pare-brise-fume-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([16,17,7,7.25,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-8);
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' surface non dégénérée');
      for(const v of t.slice(3))assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale sortante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    const n=volumes(p);
    if(p.nom.endsWith('sept-vis-inox')||p.nom.endsWith('fentes'))assert.equal(n,7);
    if(p.nom.endsWith('polycarbonate-fume')||p.nom.endsWith('joint-gomme')||p.nom.endsWith('chant-arrondi'))assert.equal(n,1);
  }
  assert.ok(lisses>0);assert.ok(nb<=(niveau===1?350:2200));
  assert.ok(Math.abs(max[2]-min[2]-.55)<1e-8);assert.ok(Math.abs(max[1]-.14)<1e-8);assert.ok(Math.abs(min[1])<1e-8);
  assert.ok(max[0]-min[0]>.16&&max[0]-min[0]<.24,'retours enveloppants');
  for(const suffixe of ['polycarbonate-fume','joint-gomme','chant-arrondi','sept-vis-inox'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  return nb;
}
test('saute-vent : registre autonome, placement et source bornée',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Array.from(p.placement.recul),[0,0]);assert.equal(p.placement.raccord,0);assert.equal(p.placement.souplesse,0);assert.ok(p.placement.rayon>=.275&&p.placement.pas>0);
  assert.doesNotMatch(source,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|XMLHttpRequest|Image|require)\b/);
  assert.equal(empreinte(p.creer()),empreinte(p.creer({})));
});
for(const niveau of [0,1])test('saute-vent : volumes, cotes, normales et budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)assert.equal(verifier(p.creer({graine,niveau}),niveau),niveau?332:2100);
});
test('saute-vent : répétabilité, graines et saisons sans changement pour une pièce mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));hashes.add(h);
      a.creer({graine:'intercale',niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
      for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);
    }assert.equal(hashes.size,graines.length);
  }
});
test('saute-vent : défauts déterministes et créations indépendantes',()=>{
  const p=charger(),def=empreinte(p.creer());for(const g of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(p.creer({graine:g})),def);
  for(const o of [null,false,0,'',{}])assert.equal(empreinte(p.creer(o)),def);
  for(const n of [undefined,null,-1,2,'1',NaN])assert.equal(empreinte(p.creer({niveau:n})),def);
  const a=p.creer(),b=p.creer();a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(empreinte(b),def);assert.equal(empreinte(p.creer()),def);
});
