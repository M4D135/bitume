import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/drs-indicator.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/drs-indicator.js' });
const nom = 'drs-indicator';
const saisons = ['printemps','ete','automne','hiver'];
const matieres = new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const empreinte = p => createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b,tol=1e-10) => assert.ok(Math.abs(a-b)<=tol, String(a)+' ≠ '+String(b));

function charger() {
  const interdit = n => () => { throw new Error('Dépendance interdite : '+n); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    performance:Object.freeze({now:interdit('performance.now')})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte, poste:contexte.BITUME.poste[nom], creer(options) {
    contexte.optionsDeTest=options;
    try {return vm.runInContext('BITUME.poste["drs-indicator"].creer(optionsDeTest)',contexte,{timeout:1000});}
    finally {delete contexte.optionsDeTest;}
  }};
}

function bornes(pieces) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let j=0;j<3;j++) {
    min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);
  }
  return {min,max};
}
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces)&&pieces.length>=2&&pieces.length<=14);
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-drs-indicator-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    const origine=p.tri[0][0];
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t)assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
      const [a,b,c,na,nb,nc]=t;
      const f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-20,'face non dégénérée');
      for(const n of [na,nb,nc]) {
        proche(Math.hypot(...n),1,1e-8);assert.ok(dot(f,n)/aire>1e-9,'normale extérieure');
      }
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      const points=[a,b,c].map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++) {
        const u=points[i],v=points[(i+1)%3];
        const cle=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);
      }
      volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],'volume fermé, arête orientée');
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.ok(lisses>0,'normales interpolées');
  assert.ok(total<=(niveau===1?50:400),'budget triangles');
  const {min,max}=bornes(pieces);
  proche(min[1],0);proche(max[1],.005);proche(min[2],-.040);proche(max[2],.040);
  proche(min[0],0);assert.ok(max[0]<=.003&&max[0]>.001);
  return total;
}
const ambre = pieces => pieces.find(p=>p.nom.endsWith('diffuseur-ambre'));
function largeur(pieces) {
  const p=ambre(pieces);if(!p)return 0;
  const {min,max}=bornes([p]);return max[2]-min[2];
}

test('DRS : registre autonome, placement et source bornée',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const p=poste.placement;
  assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite)&&p.recul[0]<=p.recul[1]);
  assert.ok(p.pas>0&&p.rayon>=.04&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  assert.equal(empreinte(creer()),empreinte(creer({ouvert:false})));
});

for(const niveau of [0,1])test('DRS : maillage, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const ouvert of [false,true])for(const tempsMs of [-1,0,.001,.1,1,20,40,60,79.9,79.999,80,81,NaN,Infinity]) {
    verifier(creer({niveau,ouvert,tempsMs}),niveau);
  }
  assert.equal(verifier(creer({niveau,ouvert:true}),niveau),niveau===1?48:352);
  assert.equal(verifier(creer({niveau,ouvert:false}),niveau),niveau===1?32:192);
});

for(const niveau of [0,1])test('DRS : coulissement réversible de 80 ms LOD '+niveau,()=>{
  const {creer}=charger();
  for(const tempsMs of [0,10,20,40,60,70,80,100]) {
    const f=Math.min(1,tempsMs/80);
    const a=creer({niveau,ouvert:true,tempsMs}), b=creer({niveau,ouvert:false,tempsMs});
    proche(largeur(a),.07890*f);proche(largeur(b),.07890*(1-f));
    if(ambre(a))proche(bornes([ambre(a)]).min[2],-.03945);
    assert.equal(empreinte(a),empreinte(creer({niveau,ouvert:true,temps:tempsMs/1000})), 'temps s ou ms');
  }
  const ferme=creer({niveau,ouvert:false}), ouvert=creer({niveau,ouvert:true});
  assert.ok(!ambre(ferme));assert.ok(ambre(ouvert));
  assert.ok(ferme.every(p=>Math.max(...p.couleur)<.06));
  const c=ambre(ouvert).couleur;assert.ok(c[0]>.9&&c[1]>.25&&c[1]<.65&&c[2]<.1);
  assert.equal(empreinte(ferme),empreinte(creer({niveau,ouvert:true,tempsMs:0})));
  assert.equal(empreinte(ouvert),empreinte(creer({niveau,ouvert:false,tempsMs:0})));
  assert.equal(empreinte(ferme),empreinte(creer({niveau,ouvert:false,tempsMs:80})));
  assert.equal(empreinte(ouvert),empreinte(creer({niveau,ouvert:true,tempsMs:80})));
});

test('DRS : déterminisme, saisons sans influence et entrées invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const ouvert of [false,true]) {
    const options=Object.freeze({niveau,ouvert,tempsMs:33});
    const h=empreinte(a.creer(options));
    for(const saison of saisons)for(const graine of [0,46,-7,'bitume',NaN,Infinity]) {
      const o=Object.freeze({...options,saison,graine,vent:NaN});
      assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
    }
    const p=a.creer(options);p[0].couleur[0]=123;p[0].tri[0][0][0]=123;
    assert.equal(empreinte(a.creer(options)),h);
  }
  for(const o of [undefined,null,0,false,'DRS',{}, {niveau:NaN,tempsMs:NaN,ouvert:NaN}])
    assert.equal(empreinte(a.creer(o)),empreinte(a.creer()));
});
