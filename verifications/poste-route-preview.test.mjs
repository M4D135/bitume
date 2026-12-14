import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/route-preview.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/route-preview.js'});
const nom='route-preview', graines=[0,1,71,20261214,-17,0x7fffffff,0xffffffff,'lacets','route',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger() {
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return contexte.BITUME.poste[nom];
}
function verifierVolume(p) {
  // Arêtes appariées en sens opposés ; volume positif par composante connexe.
  const aretes=new Map(),parents=p.tri.map((_,i)=>i),racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  p.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(JSON.stringify);
    for(let j=0;j<3;j++) {
      const a=v[j],b=v[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a;
      if(!aretes.has(k))aretes.set(k,[]);
      const voisins=aretes.get(k);if(voisins.length)parents[racine(i)]=racine(voisins[0][0]);
      voisins.push([i,a<b?1:-1]);
    }
  });
  for(const voisins of aretes.values()){assert.equal(voisins.length,2,p.nom+' : arête fermée');assert.equal(voisins[0][1]+voisins[1][1],0,p.nom+' : orientation');}
  const volumes=new Map();p.tri.forEach((tri,i)=>{
    const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});
    const q=volumes.get(k),[a,b,c]=tri.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : volume extérieur');
}
function verifier(pieces,niveau) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces) {
    assert.match(p.nom,/^poste-route-preview-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    verifierVolume(p);
  }
  assert.equal(total,niveau===1?268:1420);assert.ok(total<=(niveau===1?280:2200));
  assert.ok(lisses>0||niveau===1);
  for(const [a,b] of [[max[2]-min[2],.1],[max[1]-min[1],.06],[min[1],0]])assert.ok(Math.abs(a-b)<1e-9);
  assert.ok(max[0]-min[0]<.010);
  for(const id of ['carter','ecran','route','angles','curseur'])assert.ok(noms.has('poste-'+nom+'-'+id));
}
const piece=(p,n)=>p.find(x=>x.nom==='poste-'+nom+'-'+n);
function centre(p) {
  const v=piece(p,'curseur').tri.flatMap(t=>t.slice(0,3));
  return [1,2].map(k=>(Math.min(...v.map(q=>q[k]))+Math.max(...v.map(q=>q[k])))/2);
}
test('registre autonome, taille et placement',()=>{
  const m=charger(),p=m.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof m.creer,'function');assert.equal(typeof m.actualiser,'function');
  assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite)&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=.05&&p.souplesse===0&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau,phase:.37}),niveau);
});
test('déterminisme, saisons neutres, valeurs invalides et graines distinctes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,phase:.31});const h=hash(a.creer(o));empreintes.add(h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.8})),h);}
    assert.equal(empreintes.size,graines.length);
    const h=hash(a.creer({niveau}));for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine,temps:NaN,phase:Infinity})),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer(null)));assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));
});
test('curseur : boucle de six secondes, même tracé aux LOD, déplacement en place',()=>{
  const m=charger();for(const graine of [0,71,'lacets']){
    const a=m.creer({graine}),b=m.creer({graine,niveau:1}),h=hash(a),route=hash(piece(a,'route')),ref=piece(a,'curseur').tri[0][0],norm=piece(a,'curseur').tri[0][3];
    assert.ok(m.actualiser(a,1));assert.ok(m.actualiser(b,1));assert.notEqual(hash(a),h);assert.equal(hash(piece(a,'route')),route);assert.equal(piece(a,'curseur').tri[0][0],ref);assert.equal(piece(a,'curseur').tri[0][3],norm);
    assert.ok(Math.hypot(...sub(centre(a),centre(b)))<1e-10);assert.equal(hash(a),hash(m.creer({graine,temps:1})));
    m.actualiser(a,6);assert.equal(hash(a),h);m.actualiser(a,-5);assert.equal(hash(a),hash(m.creer({graine,temps:1})));
    const avant=centre(m.creer({graine,phase:1-1e-6})),apres=centre(m.creer({graine,phase:1e-6}));assert.ok(Math.hypot(...sub(avant,apres))<1e-6);
    m.actualiser(a,NaN);assert.equal(hash(a),h);
  }
  assert.equal(m.actualiser([],2),false);
});
test('instances sans partage mutable',()=>{
  const m=charger(),a=m.creer(),b=m.creer(),h=hash(b);m.actualiser(a,2);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(m.creer()),h);
});
