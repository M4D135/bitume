// Mission 14 : contrat autonome du massif de ronces, en mètres (x avant, y haut, z droite).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/ronces.js',import.meta.url),'utf8');
let controles=0;
const ok=(nom,f)=>{f();controles++;console.log('ok '+nom);};
const empreinte=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const geometrie=pieces=>empreinte(pieces.map(p=>p.tri.map(t=>t.slice(0,3))));
const nombre=pieces=>pieces.reduce((n,p)=>n+p.tri.length,0);
const graines=[0,1,14,42,-1,4294967295];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,28,29.125]);

function charger() {
  let appelsHasard=0;
  const temoin=Object.freeze({present:true});
  const contexte=vm.createContext({
    BITUME:{poste:{temoin},temoin},
    __hasardInterdit:()=>{appelsHasard++;throw new Error('Math.random interdit');}
  },{codeGeneration:{strings:false,wasm:false}});
  vm.runInContext("Object.defineProperty(Math,'random',{value:__hasardInterdit,writable:false,configurable:false});delete globalThis.__hasardInterdit;",contexte);
  // Aucun DOM, chargeur de dépendances, accès réseau ou image n'est fourni au module.
  vm.runInContext(source,contexte,{filename:'src/poste/ronces.js',timeout:2000});
  return {contexte,temoin,hasard:()=>appelsHasard};
}

const hote=charger(),autreHote=charger();
let creer;
ok('module JavaScript autonome, API et voisins préservés',()=>{
  for(const h of [hote,autreHote]) {
    const B=h.contexte.BITUME;
    assert.equal(B.temoin,h.temoin);
    assert.equal(B.poste.temoin,h.temoin);
    assert.equal(typeof B.poste.ronces.creer,'function');
    assert.deepEqual(Object.keys(h.contexte).sort(),['BITUME']);
    assert.equal(h.hasard(),0);
  }
  creer=hote.contexte.BITUME.poste.ronces.creer;
});

const cas=[];
for(const graine of graines)for(const niveau of [0,1]) {
  const options=Object.freeze({graine,niveau});
  cas.push({graine,niveau,options,pieces:creer(options),etiquette:`graine ${graine}, niveau ${niveau}`});
}

ok('graine 14 et niveau 0 par défaut, options facultatives',()=>{
  const complet=empreinte(creer(Object.freeze({graine:14,niveau:0})));
  assert.equal(empreinte(creer()),complet);
  assert.equal(empreinte(creer(Object.freeze({}))),complet);
  assert.equal(empreinte(creer(Object.freeze({graine:14}))),complet);
  assert.equal(empreinte(creer(Object.freeze({niveau:0}))),complet);
  assert.equal(empreinte(creer(Object.freeze({niveau:1}))),empreinte(creer(Object.freeze({graine:14,niveau:1}))));
});

ok('pièces nommées, un matériau et une couleur linéaire par pièce',()=>{
  for(const c of cas) {
    assert(Array.isArray(c.pieces)&&c.pieces.length>0,c.etiquette);
    const noms=new Set();
    for(const p of c.pieces) {
      assert(p&&typeof p==='object',c.etiquette);
      assert.match(p.nom,/^poste-ronces-.+$/);
      assert(!noms.has(p.nom),`nom répété : ${p.nom}`);noms.add(p.nom);
      assert.equal(p.groupe,'ronces');
      assert(matieres.has(p.mat),`${p.nom} : matériau ${p.mat}`);
      assert(Array.isArray(p.couleur)&&p.couleur.length===3,`${p.nom} : couleur RVB`);
      assert(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1),`${p.nom} : couleur linéaire hors domaine`);
      assert(Array.isArray(p.tri)&&p.tri.length>0,`${p.nom} : géométrie vide`);
    }
  }
});

ok('triangles finis, non dégénérés, normales unitaires et orientées vers les faces',()=>{
  for(const c of cas)for(const p of c.pieces)for(let i=0;i<p.tri.length;i++) {
    const t=p.tri[i],nom=`${c.etiquette}, ${p.nom}, triangle ${i}`;
    assert(Array.isArray(t)&&t.length===6,`${nom} : six vecteurs attendus`);
    for(const v of t) {
      assert(Array.isArray(v)&&v.length===3,`${nom} : vecteur 3D attendu`);
      assert(v.every(Number.isFinite),`${nom} : NaN ou infini`);
    }
    const u=t[1].map((v,k)=>v-t[0][k]),v=t[2].map((v,k)=>v-t[0][k]);
    const face=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const aireDouble=Math.hypot(...face);
    assert(aireDouble>1e-14,`${nom} : triangle dégénéré`);
    for(const n of t.slice(3)) {
      assert(Math.abs(Math.hypot(...n)-1)<1e-6,`${nom} : normale non unitaire`);
      const accord=(face[0]*n[0]+face[1]*n[1]+face[2]*n[2])/aireDouble;
      assert(accord>0,`${nom} : normale opposée ou tangente à la face (${accord})`);
    }
  }
});

ok('enveloppe de 3 m × 1,5 m × 1,2 m occupée à au moins 95 %',()=>{
  const bas=[-1.5,0,-.75],haut=[1.5,1.2,.75],cibles=[3,1.2,1.5],axes=['x','y','z'];
  for(const c of cas) {
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const p of c.pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++) {
      min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);
      assert(v[k]>=bas[k]-1e-7&&v[k]<=haut[k]+1e-7,`${c.etiquette} : ${axes[k]} hors enveloppe (${v[k]})`);
    }
    for(let k=0;k<3;k++)assert(max[k]-min[k]>=.95*cibles[k]-1e-7,`${c.etiquette} : portée ${axes[k]} insuffisante (${max[k]-min[k]})`);
  }
});

ok('budgets 3600/420 respectés, niveau 1 strictement allégé',()=>{
  for(const c of cas)assert(nombre(c.pieces)<=(c.niveau===0?3600:420),`${c.etiquette} : ${nombre(c.pieces)} triangles`);
  for(const graine of graines) {
    const proche=cas.find(c=>c.graine===graine&&c.niveau===0);
    const loin=cas.find(c=>c.graine===graine&&c.niveau===1);
    assert(nombre(loin.pieces)<nombre(proche.pieces),`graine ${graine} : niveau 1 non allégé`);
  }
});

ok('déterminisme après intercalage et dans deux contextes, options gelées',()=>{
  const ailleurs=autreHote.contexte.BITUME.poste.ronces.creer;
  for(const c of cas) {
    const attendu=empreinte(c.pieces);
    creer(Object.freeze({graine:123456,niveau:1-c.niveau}));
    assert.equal(empreinte(creer(c.options)),attendu,c.etiquette);
    assert.equal(empreinte(ailleurs(c.options)),attendu,c.etiquette+' dans un autre contexte');
    assert.deepEqual(c.options,{graine:c.graine,niveau:c.niveau});
  }
  for(const h of [hote,autreHote])assert.equal(h.hasard(),0,'aucun appel à Math.random, même intercepté');
});

ok('la graine modifie les positions des triangles aux deux niveaux',()=>{
  // -1 et 4294967295 peuvent représenter la même graine uint32.
  for(const niveau of [0,1])for(const [a,b] of [[0,1],[14,42]]) {
    const ma=cas.find(c=>c.graine===a&&c.niveau===niveau);
    const mb=cas.find(c=>c.graine===b&&c.niveau===niveau);
    assert.notEqual(geometrie(ma.pieces),geometrie(mb.pieces),`niveau ${niveau} : graines ${a}/${b}`);
  }
});

ok('aucune pièce, couleur, position ou normale partagée entre deux appels',()=>{
  for(const niveau of [0,1]) {
    const options=Object.freeze({graine:14,niveau}),a=creer(options),b=creer(options);
    const premiers=new WeakSet(),vus=new WeakSet();
    function relever(v) {
      if(!v||typeof v!=='object'||premiers.has(v))return;
      premiers.add(v);for(const enfant of Object.values(v))relever(enfant);
    }
    function verifier(v) {
      if(!v||typeof v!=='object'||vus.has(v))return;
      assert(!premiers.has(v),`niveau ${niveau} : objet partagé entre appels`);
      vus.add(v);for(const enfant of Object.values(v))verifier(enfant);
    }
    relever(a);verifier(b);
    assert.equal(empreinte(a),empreinte(b));
  }
});

console.log(JSON.stringify({controles,graines:graines.length,triangles:[0,1].map(niveau=>nombre(cas.find(c=>c.graine===14&&c.niveau===niveau).pieces))}));
