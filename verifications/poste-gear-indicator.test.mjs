import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/gear-indicator.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gear-indicator.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);
const matieres=new Set([1.125,7.25,7.375,16,17]);

function charger() {
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {poste:contexte.BITUME.poste,creer(options){
    contexte.options=options;
    try{return vm.runInContext("BITUME.poste['gear-indicator'].creer(options)",contexte,{timeout:2000});}
    finally{delete contexte.options;}
  }};
}

// Une arête appartient à deux faces orientées en sens opposés. Les
// composantes disjointes doivent toutes être fermées et de volume positif.
function volumes(piece) {
  const edges=new Map(), parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const points=new Map();
  const id=p=>{const cle=JSON.stringify(p);if(!points.has(cle))points.set(cle,points.size);return points.get(cle);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(cle))edges.set(cle,[]);
      const voisins=edges.get(cle);
      if(voisins.length)parents[root(i)]=root(voisins[0][0]);
      voisins.push([i,a<b?1:-1]);
    }
  });
  for(const voisins of edges.values()){
    assert.equal(voisins.length,2,piece.nom+' : arête fermée');
    assert.equal(voisins[0][1]+voisins[1][1],0,piece.nom+' : arête orientée');
  }
  const composants=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=root(i);
    if(!composants.has(r))composants.set(r,{origine:tri[0],v:0,zmin:Infinity,zmax:-Infinity});
    const c=composants.get(r), [a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));
    c.v+=dot(a,cross(b,d))/6;
    for(const p of tri.slice(0,3)){c.zmin=Math.min(c.zmin,p[2]);c.zmax=Math.max(c.zmax,p[2]);}
  });
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return Array.from(composants.values());
}
function verifier(pieces,niveau) {
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let count=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-gear-indicator-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'gear-indicator');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3)){
        proche(Math.hypot(...n),1);assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    const composants=volumes(p);
    if(p.nom.endsWith('-positions')||p.nom.endsWith('-bagues')){
      assert.equal(composants.length,6);
      composants.sort((a,b)=>a.zmin-b.zmin).forEach((c,i)=>proche((c.zmin+c.zmax)/2,(i-2.5)*.012));
    }else assert.equal(composants.length,1);
  }
  assert.equal(count,niveau===1?172:1376);assert.ok(count<=(niveau===1?180:1400));
  assert.ok(lisses>0);proche(min[0],0);proche(max[0],.0101);proche(min[1],0);proche(max[1],.017);
  proche(min[2],-.04);proche(max[2],.04);
  const actif=pieces.find(p=>p.nom.endsWith('-actif'));
  assert.ok(actif.couleur[0]>.9&&actif.couleur[1]>.2&&actif.couleur[2]<.1);
  const sombre=pieces.find(p=>p.nom.endsWith('-positions'));
  assert.ok(sombre.couleur.every(v=>v<.05));
}
const centre=pieces=>{
  const c=volumes(pieces.find(p=>p.nom.endsWith('-actif')))[0];
  return (c.zmin+c.zmax)/2;
};

test('enveloppe autonome, placement, taille et options par défaut',()=>{
  const {poste,creer}=charger();
  assert.deepEqual(Object.keys(poste).sort(),['gear-indicator','temoin']);
  const p=poste['gear-indicator'].placement;
  assert.deepEqual(JSON.parse(JSON.stringify(p)),{recul:[0,0],pas:.1,souplesse:0,rayon:.041,raccord:0});
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1]){
  test('géométrie, six positions, cotes, normales et budget LOD '+niveau,()=>{
    const {creer}=charger();
    for(let rapport=1;rapport<=6;rapport++){
      const pieces=creer({niveau,rapport,graine:rapport});verifier(pieces,niveau);proche(centre(pieces),(rapport-3.5)*.012);
    }
    verifier(creer({niveau,rapport:6,rapportPrecedent:1,tempsMs:37}),niveau);
  });
  test('transition glissée de 100 ms et saturation LOD '+niveau,()=>{
    const {creer}=charger();
    for(const [rapportPrecedent,rapport] of [[1,6],[6,1],[2,3]]){
      let prev;
      for(const tempsMs of [-1,0,10,25,50,75,90,100,150]){
        const t=Math.max(0,Math.min(1,tempsMs/100)),e=t*t*(3-2*t);
        const pieces=creer({niveau,rapport,rapportPrecedent,tempsMs});
        const z=centre(pieces);proche(z,(rapportPrecedent-3.5+(rapport-rapportPrecedent)*e)*.012);
        if(prev!==undefined)assert.ok((z-prev)*(rapport-rapportPrecedent)>=-1e-10);
        prev=z;
      }
    }
    proche(centre(creer({niveau,rapport:-99})),-.03);proche(centre(creer({niveau,rapport:99})),.03);
  });
}
test('déterminisme, saisons sans effet sur une pièce mécanique, valeurs non finies',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,rapport:5,rapportPrecedent:2,tempsMs:23,graine:'atelier'});
    const h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver']){
      assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      assert.equal(hash(b.creer({...o,saison,graine:42})),h);
    }
    assert.equal(hash(a.creer(o)),h);
    for(const v of [NaN,Infinity,-Infinity,null,undefined,{},'3']){
      const p=a.creer({niveau,rapport:v,rapportPrecedent:v,tempsMs:v,graine:v});verifier(p,niveau);proche(centre(p),-.03);
    }
    const p=a.creer(o),q=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
    assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);
  }
});
