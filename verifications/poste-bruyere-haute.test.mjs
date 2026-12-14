import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'bruyere-haute';
const source = readFileSync(new URL('../src/poste/bruyere-haute.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/bruyere-haute.js' });
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const graines = [0, 1, 73, -17, 0x7fffffff, 0xffffffff, 'callune', 'lande', ''];
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit = n => () => { throw Error('Accès interdit : '+n); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({ intact:true });
  const contexte = vm.createContext({ BITUME:{ poste:{temoin}, temoin }, Math:Object.freeze(math),
    Date:interdit('Date'), fetch:interdit('fetch'), Image:interdit('Image'), require:interdit('require'),
    XMLHttpRequest:interdit('XMLHttpRequest'), WebSocket:interdit('WebSocket'),
    performance:Object.freeze({now:interdit('performance.now')}) },{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const module=contexte.BITUME.poste[nom];
  return { contexte,module,creer(options) {
    contexte.options=options;
    try { return vm.runInContext('BITUME.poste["bruyere-haute"].creer(options)',contexte,{timeout:2000}); }
    finally { delete contexte.options; }
  } };
}
// Vérifie chaque composante fermée par incidence des arêtes et volume signé.
function verifierVolumes(tris) {
  const sommets=new Map(), aretes=new Map(), parents=tris.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  tris.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++) {
      const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const ls=aretes.get(cle);
      if(ls.length)parents[racine(i)]=racine(ls[0][0]);
      ls.push([i,a<b?1:-1]);
    }
  });
  for(const ls of aretes.values()) {
    assert.equal(ls.length,2,'volume fermé');
    assert.equal(ls[0][1]+ls[1][1],0,'arête orientée');
  }
  const volumes=new Map();
  tris.forEach((tri,i)=>{
    const r=racine(i);
    if(!volumes.has(r))volumes.set(r,{origine:tri[0],v:0});
    const o=volumes.get(r), [a,b,c]=tri.slice(0,3).map(p=>sub(p,o.origine));
    o.v+=dot(a,cross(b,c))/6;
  });
  for(const o of volumes.values())assert.ok(o.v>0,'faces extérieures');
}
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(), mats=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let n=0,lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-bruyere-haute-.+$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);
    assert.ok([7,26,27].includes(p.mat));mats.add(p.mat);
    assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);
    n+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const [j,v] of t.entries()) {
        assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),'vecteur fini');
        if(j<3) {
          assert.ok(Math.hypot(v[0],v[2])<=1+1e-8,'rayon maximal');
          for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        }else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])), aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(face,v)/aire>1e-8,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5||Math.abs(v-t[5][i])>1e-5))lisses++;
    }
    verifierVolumes(p.tri);
  }
  assert.equal(n,niveau===0?3400:348);
  assert.ok(n<=(niveau===0?3400:350));
  assert.ok(mats.has(7)&&mats.has(27)&&lisses>0);
  if(niveau===0)assert.ok(mats.has(26));
  assert.ok(Math.abs(min[1])<1e-8,'sol y=0');
  assert.ok(max[1]>=.50&&max[1]<=.60,'hauteur nominale 0,6 m');
  for(const k of [0,2])assert.ok(Math.abs(max[k]-min[k]-2)<1e-8,'coussin de 2 m');
  return n;
}

test('callune : registre autonome, contrat de placement et taille',()=>{
  const {contexte,module,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(typeof module.creer,'function');
  const p=module.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1);
  assert.equal(p.rayon,1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('callune : géométrie, normales, cotes, saisons, LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau);
});
test('callune : violet estival, roux automnal, capsules et feuillage saisonniers',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) {
    const v=saisons.map(saison=>creer({graine:73,niveau,saison}));
    assert.equal(new Set(v.map(hash)).size,4);
    const grappes=p=>p.filter(x=>x.nom.includes('-grappe'));
    assert.ok(grappes(v[1]).every(p=>p.couleur[2]>p.couleur[1]));
    assert.ok(grappes(v[2]).filter(p=>p.couleur[0]>2*p.couleur[2]).length>=2);
    assert.ok(grappes(v[3]).every(p=>p.couleur[0]>p.couleur[1]&&p.couleur[1]>p.couleur[2]));
    assert.notEqual(hash(grappes(v[0]).map(x=>x.tri)),hash(grappes(v[1]).map(x=>x.tri)));
    assert.equal(hash(creer({niveau})),hash(creer({niveau,saison:'automne'})));
  }
});
test('callune : déterminisme inter-VM, graine, vent et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,saison:'ete',vent:.42}), h=hash(a.creer(o));
    a.creer({graine:'autre',niveau:1-niveau,saison:'hiver'});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  }
  for(const niveau of [0,1]) {
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
    assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));
    assert.equal(hash(a.creer({niveau,vent:200})),hash(a.creer({niveau,vent:1})));
  }
  const defaut=hash(a.creer());
  for(const options of [null,false,0,'callune',{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{saison:'inconnue'},{vent:NaN},{vent:Infinity}])assert.equal(hash(a.creer(options)),defaut);
});
test('callune : tableaux indépendants entre créations',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);
  a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
