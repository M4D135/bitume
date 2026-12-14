import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const NOM = 'vibreur-courbe-b';
const source = readFileSync(new URL('../src/poste/vibreur-courbe-b.js', import.meta.url), 'utf8');
const graines = [0, 1, 378, 20261214, -17, 0x7fffffff, 0xffffffff, 'bitume', 'courbe érodée', '', 93, 1267];
const matieres = new Set([7, 18.125, 23]);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const empreinte = JSON.stringify;
const compter = pieces => pieces.reduce((s,p)=>s+p.tri.length,0);

function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const global={BITUME:{poste:{temoin},temoin}};
  new Function('globalThis','Math','Date','fetch','document','Image','require',source)(
    global,Object.freeze(math),interdit,interdit,undefined,interdit,interdit);
  assert.equal(global.BITUME.temoin,temoin);
  assert.equal(global.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(global.BITUME.poste).sort(),[NOM,'temoin'].sort());
  return global.BITUME.poste[NOM];
}

// Arêtes géométriques, orientation et volume signé de chaque composante.
function volumes(piece) {
  const parents=piece.tri.map((_,i)=>i), aretes=new Map();
  function racine(i) {
    while(parents[i]!==i) { parents[i]=parents[parents[i]]; i=parents[i]; }
    return i;
  }
  for(const [i,t] of piece.tri.entries()) for(let j=0;j<3;j++) {
    const a=JSON.stringify(t[j]), b=JSON.stringify(t[(j+1)%3]);
    const cle=a<b?a+'|'+b:b+'|'+a, sens=a<b?1:-1;
    const v=aretes.get(cle)||[];
    if(v.length) parents[racine(i)]=racine(v[0][0]);
    v.push([i,sens]); aretes.set(cle,v);
  }
  for(const v of aretes.values()) {
    assert.equal(v.length,2,piece.nom+' : arête fermée');
    assert.equal(v[0][1]+v[1][1],0,piece.nom+' : orientation');
  }
  const groupes=new Map();
  for(const [i,t] of piece.tri.entries()) {
    const id=racine(i);
    if(!groupes.has(id)) groupes.set(id,{origine:t[0],volume:0});
    const g=groupes.get(id), [a,b,c]=t.slice(0,3).map(p=>sub(p,g.origine));
    g.volume+=dot(a,cross(b,c))/6;
  }
  for(const g of groupes.values()) assert.ok(g.volume>0,piece.nom+' : volume extérieur');
  return groupes.size;
}

function verifier(pieces,niveau) {
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let lisses=0, blocs=0;
  for(const p of pieces) {
    assert.ok(p.nom.startsWith('poste-'+NOM+'-')&&!noms.has(p.nom));
    noms.add(p.nom);
    assert.equal(p.groupe,NOM);
    assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a)), l=Math.hypot(...f);
      assert.ok(l>1e-12,'triangle non dégénéré');
      for(const n of ns) {
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');
        assert.ok(dot(f,n)/l>1e-8,'normale extérieure');
      }
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5)) lisses++;
      for(const [x,y,z] of [a,b,c]) {
        const cotes=[12*Math.atan2(x,z+12),y,Math.hypot(x,z+12)-12];
        for(let i=0;i<3;i++) { min[i]=Math.min(min[i],cotes[i]); max[i]=Math.max(max[i],cotes[i]); }
      }
    }
    const composantes=volumes(p);
    if(/^poste-vibreur-courbe-b-(rouge|ivoire)(Patine)?$/.test(p.nom)) blocs+=composantes;
  }
  assert.equal(blocs,6,'six blocs indépendants');
  assert.ok(lisses>0,'normales interpolées');
  assert.ok(compter(pieces)<=(niveau===1?700:4500),'budget');
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8,'arc 4 m / rayon 12 m');
  assert.ok(Math.abs(min[2]+.45)<1e-8&&Math.abs(max[2]-.45)<1e-8,'largeur radiale 90 cm');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.075&&max[1]<.12,'ancrage et hauteur');
}

test('module autonome, taille et placement',()=>{
  const p=charger(), pl=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(typeof p.creer==='function');
  assert.deepEqual(pl.recul,[0,0]);
  assert.equal(pl.pas,4); assert.equal(pl.raccord,4); assert.equal(pl.souplesse,0);
  assert.ok(pl.rayon>=2&&pl.rayon<=2.3);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\s*\(|\b(?:fetch|require|document|window|Image)\b/);
});

for(const niveau of [0,1]) test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();
  for(const graine of graines) verifier(p.creer({graine,niveau}),niveau);
});

test('déterminisme, diversité, réduction de coût et absence de mutation',()=>{
  const a=charger(), b=charger();
  for(const niveau of [0,1]) {
    const variantes=new Set();
    for(const graine of graines) {
      const o=Object.freeze({graine,niveau}), attendu=empreinte(a.creer(o));
      a.creer({graine:999,niveau:1-niveau});
      assert.equal(empreinte(a.creer(o)),attendu);
      assert.equal(empreinte(b.creer(o)),attendu);
      variantes.add(attendu);
      assert.ok(compter(a.creer({graine,niveau:1}))<compter(a.creer({graine,niveau:0})));
    }
    assert.equal(variantes.size,graines.length);
    const p=a.creer({niveau}), q=a.creer({niveau}), attendu=empreinte(q);
    p[0].couleur[0]=123; p[0].tri[0][0][0]=123;
    assert.equal(empreinte(q),attendu);
    assert.equal(empreinte(a.creer({niveau})),attendu);
  }
});

test('béton inerte aux saisons et au vent, options invalides sûres',()=>{
  const p=charger(), defaut=empreinte(p.creer());
  for(const o of [undefined,null,false,0,'x',{}]) assert.equal(empreinte(p.creer(o)),defaut);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]]) assert.equal(empreinte(p.creer({graine})),defaut);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity]) assert.equal(empreinte(p.creer({niveau})),defaut);
  for(const niveau of [0,1]) for(const saison of ['printemps','ete','automne','hiver']) {
    assert.equal(empreinte(p.creer({graine:378,niveau,saison,vent:.9})),empreinte(p.creer({graine:378,niveau})));
  }
});
