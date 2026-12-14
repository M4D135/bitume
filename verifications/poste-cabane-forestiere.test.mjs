import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'cabane-forestiere';
const source = readFileSync(new URL('../src/poste/cabane-forestiere.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/cabane-forestiere.js' });
const matieres = new Set([7,17,23,26]);
const graines = [0,1,27,110,20261214,-17,0xffffffff,'foret',''];
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter = p => p.reduce((n,x)=>n+x.tri.length,0);
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,
    require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function verifier(pieces,niveau,graine,rayon) {
  const lieu=`LOD ${niveau}, graine ${graine}`;
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=11,lieu);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set();let lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-cabane-forestiere-.+$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);
    assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    // Les primitives peuvent se toucher, donc une arête commune peut être
    // parcourue quatre fois. Les orientations doivent néanmoins s'annuler.
    const aretes=new Map();let volume=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),lieu);}
      const [a,b,c,na,nb,nc]=t;
      const face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,`${lieu} ${p.nom}: triangle dégénéré`);
      for(const n of [na,nb,nc]) {
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
        assert.ok(dot(face,n)/aire>1e-8,`${lieu} ${p.nom}: normale inversée`);
      }
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
      for(const v of [a,b,c]) {
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8,lieu+' : encombrement');
      }
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++) {
        const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]);
        const cle=u<v?u+'|'+v:v+'|'+u;
        aretes.set(cle,(aretes.get(cle)||0)+(u<v?1:-1));
      }
    }
    assert.ok(volume>0,`${p.nom}: volume extérieur positif`);
    for(const val of aretes.values())assert.equal(val,0,`${p.nom}: arêtes orientées fermées`);
  }
  assert.ok(lisses>0);
  for(const k of ['pierre','gris','menuiserie','ardoise','brique','vitre','fer','lampe','ecorce','coupe'])
    assert.ok(noms.has('poste-'+nom+'-'+k),`${lieu}: ${k}`);
  if(niveau===0)assert.ok(noms.has('poste-'+nom+'-cerne'));
  assert.ok(compter(pieces)<=(niveau===0?7000:900),lieu+' : budget');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>=4.34&&max[1]<=4.41,lieu+' : hauteur et sol');
  assert.ok(min[0]>=-2.73&&max[0]<=3.21&&min[2]>=-2.24&&max[2]<=2.24,lieu+' : débords');
  const pierre=pieces.find(p=>p.nom.endsWith('-pierre'));
  const points=new Set(pierre.tri.flatMap(t=>t.slice(0,3).map(v=>JSON.stringify(v))));
  for(const x of [-2.5,2.5])for(const z of [-2,2])
    assert.ok(points.has(JSON.stringify([x,0,z])),lieu+' : assise exacte 5 × 4 m');
}
test('module autonome, taille et placement',()=>{
  const p=charger(), a=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(typeof p.creer,'function');
  assert.ok(a.recul[0]>=a.rayon&&a.recul[1]>=a.recul[0]&&a.pas>0);
  assert.equal(a.souplesse,0);assert.equal(a.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();
  for(const graine of graines)verifier(p.creer({graine,niveau}),niveau,graine,p.placement.rayon);
});
test('déterminisme, variabilité et indépendance des appels',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const variantes=new Set();
    for(const graine of graines) {
      const o=Object.freeze({graine,niveau}),x=a.creer(o),h=hash(x);
      a.creer({graine:42,niveau:1-niveau});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      x[0].couleur[0]=99;x[0].tri[0][0][0]=99;x[0].tri[0][3][0]=99;
      assert.equal(hash(a.creer(o)),h);variantes.add(h);
    }
    assert.equal(variantes.size,graines.length);
  }
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer()));
});
test('saisons et vent sans effet sur la construction rigide ; replis invalides',()=>{
  const p=charger(),h=hash(p.creer());
  for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(p.creer({graine})),h);
  for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(p.creer({niveau})),h);
  for(const niveau of [0,1]) {
    const attendu=hash(p.creer({graine:110,niveau,saison:'automne'}));
    for(const saison of ['printemps','ete','automne','hiver'])
      assert.equal(hash(p.creer({graine:110,niveau,saison,vent:1})),attendu);
  }
});
