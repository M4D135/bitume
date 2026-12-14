import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/harnais.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/harnais.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,196,20261214,0xffffffff,'harnais',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['harnais','temoin']);
  return {poste:contexte.BITUME.poste.harnais,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste.harnais.creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie la fermeture et l'orientation de chaque composante indépendante.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);}
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const components=new Map();
  for(const [i,t] of piece.tri.entries()){const k=root(i);if(!components.has(k))components.set(k,{o:t[0],v:0});const c=components.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;}
  for(const c of components.values())assert.ok(c.v>0,piece.nom+' : volume extérieur positif');
  return components.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-harnais-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'harnais');assert.ok([29.125,7.125,1.125,1.25].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)v.forEach((n,j)=>{min[j]=Math.min(min[j],n);max[j]=Math.max(max[j],n);});else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(n,v)/a>1e-8);
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const nb=volumes(p);
    if(p.nom.endsWith('-toile')){assert.equal(nb,4);assert.equal(p.mat,29.125);
      // Les premières arêtes du premier anneau mesurent la largeur de la bande.
      // Au LOD0, deux sommets opposés sur les pans biseautés sont espacés de 50 mm.
      const nbAnneau=niveau===0?8:4,parBrin=niveau===0?[76,60,76,60]:[12,12,12,12];let offset=0;
      for(const count of parBrin){
        const ring=[];for(let i=0;i<nbAnneau;i++)ring.push(p.tri[offset+2*i][0]);
        let d=0;for(const a of ring)for(const b of ring)d=Math.max(d,Math.hypot(...sub(a,b)));
        assert.ok(d>=.05-1e-8&&d<.0502,'largeur 50 mm, épaisseur 3,6 mm');offset+=count;
      }
    }
    if(p.nom.endsWith('-carbone'))assert.equal(nb,4);
  }
  assert.ok(mats.has(29.125)&&mats.has(7.125)&&mats.has(1.25));assert.ok(lisses>0);
  assert.equal(total,niveau===0?792:100);assert.ok(total<=(niveau===0?800:100));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.77&&max[1]<.85);assert.ok(max[0]-min[0]>.43&&max[0]-min[0]<.51);assert.ok(max[2]-min[2]>.68&&max[2]-min[2]<.73);
}
test('enveloppe autonome, placement et limite de taille',()=>{const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite)&&p.pas>0&&p.souplesse===0&&p.rayon>=.4&&p.raccord===0);verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|require|import|export)\b|Math\s*\.\s*random/);});
for(const niveau of [0,1])test('géométrie, normales, cotes, volumes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité de graines, invariance saisonnière du textile',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));hashes.add(h);a.creer({graine:199,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);}assert.equal(hashes.size,graines.length);}});
test('repli des options invalides et créations indépendantes',()=>{const {creer}=charger(),h=hash(creer());for(const o of [null,false,0,'',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),h);for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=10;a[0].tri[0][0][0]=10;a[0].tri[0][3][0]=10;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
