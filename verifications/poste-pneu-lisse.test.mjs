import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pneu-lisse.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pneu-lisse.js' });
const graines = [0,1,46,20261214,-17,0x7fffffff,0xffffffff,'slick','pneu lisse',''];
const saisons = ['printemps','ete','automne','hiver'];
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b,e=1e-8) => assert.ok(Math.abs(a-b)<e, a+" != "+b);
const compteur = p => p.reduce((s,v) => s+v.tri.length,0);

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),
    crypto:{getRandomValues:interdit('crypto.getRandomValues')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste = contexte.BITUME.poste['pneu-lisse'];
  assert.equal(typeof poste?.creer,'function');
  return {contexte,poste,creer(options) {
    contexte.optionsDeTest=options;
    try { return vm.runInContext('BITUME.poste["pneu-lisse"].creer(optionsDeTest)',contexte,{timeout:2000}); }
    finally { delete contexte.optionsDeTest; }
  }};
}

// Les frontières de matière découpent un unique tore fermé, pas des volumes superposés.
// On vérifie les arêtes, la continuité des normales, le volume signé et Euler sur l'ensemble.
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length>0 && pieces.length<=14);
  assert.equal(compteur(pieces),niveau===1?280:2400);
  const noms=new Set(), mats=new Set(), sommets=new Map(), aretes=new Map();
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let volume=0, lisses=0, traces=0;
  function sommet(p,n) {
    const cle=JSON.stringify(p);
    if (!sommets.has(cle)) sommets.set(cle,{id:sommets.size,n});
    const ancien=sommets.get(cle);
    proche(dot(ancien.n,n),1,1e-6);
    return ancien.id;
  }
  for(const p of pieces) {
    assert.match(p.nom,/^poste-pneu-lisse-(bande|flanc|talon|interieur|gomme|gommeClaire|gommeFoncee)$/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,'pneu-lisse');
    assert.ok([16,17,7.25].includes(p.mat)); mats.add(p.mat);
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    if(p.nom.endsWith('-bande')) assert.equal(p.mat,16);
    if(p.nom.endsWith('-flanc')) assert.equal(p.mat,17);
    const gomme=p.nom.includes('-gomme');
    if(gomme) { assert.equal(p.mat,7.25); assert.ok(p.couleur[0]>.06); traces+=p.tri.length; }
    for(const tri of p.tri) {
      assert.equal(tri.length,6);
      for(let i=0;i<6;i++) {
        const v=tri[i]; assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));
        if(i>=3) proche(Math.hypot(...v),1,1e-6);
        else {
          for(let k=0;k<3;k++) {min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
          const rayon=Math.hypot(v[0],v[1]-.2);
          assert.ok(rayon>=.119-1e-8&&rayon<=.2+1e-8,'anneau sans moyeu');
          if(gomme) assert.ok(Math.abs(v[2])<=.105+1e-8 && rayon>.19,'gomme sur bande seulement');
        }
      }
      const [a,b,c,na,nb,nc]=tri, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of [na,nb,nc]) assert.ok(dot(f,n)/aire>0.5,'normale extérieure');
      if(dot(na,nb)<.999999||dot(na,nc)<.999999) lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=[sommet(a,na),sommet(b,nb),sommet(c,nc)];
      for(let i=0;i<3;i++) {
        const u=ids[i],v=ids[(i+1)%3]; assert.notEqual(u,v);
        const cle=Math.min(u,v)+','+Math.max(u,v), sens=u<v?1:-1;
        const e=aretes.get(cle)||[0,0]; e[0]++; e[1]+=sens; aretes.set(cle,e);
      }
    }
  }
  assert.ok(mats.has(16)&&mats.has(17)&&mats.has(7.25));
  assert.equal(traces,niveau===1?4:48);
  assert.ok(lisses>0);
  for(const [cle,[n,sens]] of aretes) {assert.equal(n,2,'arête fermée '+cle);assert.equal(sens,0,'arête orientée '+cle);}
  assert.equal(sommets.size-aretes.size+compteur(pieces),0,'caractéristique d’Euler du tore');
  assert.ok(volume>.015&&volume<.035,'volume signé positif');
  proche(min[0],-.2);proche(max[0],.2);proche(min[1],0);proche(max[1],.4);
  proche(min[2],-.15);proche(max[2],.15);
}

test('pneu lisse : module isolé, placement et taille',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['pneu-lisse','temoin']);
  const p=poste.placement; assert.equal(p.recul.length,2);
  assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]>=0&&p.recul[0]<=p.recul[1]);
  assert.ok(p.pas>=.4&&p.rayon>=.25);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1]) {
  test('pneu lisse : cotes, normales, maillage fermé et budget LOD '+niveau,()=>{
    const {creer}=charger();
    for(const graine of [...graines,...Array.from({length:32},(_,i)=>i+100)]) verifier(creer({graine,niveau}),niveau);
  });
}
test('pneu lisse : déterminisme, saisons inertes et graines distinctes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const variantes=new Set();
    for(const graine of graines) {
      const o=Object.freeze({graine,niveau}); const h=hash(a.creer(o));variantes.add(h);
      for(const saison of saisons) assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
      a.creer({graine:'intercalé',niveau:1-niveau});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      assert.deepEqual(o,{graine,niveau});
    }
    assert.equal(variantes.size,graines.length);
  }
});
test('pneu lisse : défauts, NaN, niveau strict et indépendance des tableaux',()=>{
  const {creer}=charger();const h=hash(creer());
  for(const o of [undefined,null,false,0,'pneu',{}]) assert.equal(hash(creer(o)),h);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]]) assert.equal(hash(creer({graine})),h);
  for(const niveau of [undefined,null,-1,0,2,'1',NaN,Infinity]) assert.equal(hash(creer({niveau})),h);
  for(const niveau of [0,1]) {
    const o={graine:46,niveau};const a=creer(o),b=creer(o),attendu=hash(b);
    a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
    assert.equal(hash(b),attendu);assert.equal(hash(creer(o)),attendu);
  }
});
