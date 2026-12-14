import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tribune-bois-d';
const source=readFileSync(new URL('../src/poste/tribune-bois-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tribune-bois-d.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const graines=[0,1,613,20261214,-17,0xffffffff,'tribune','été',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,require:interdit,performance:{now:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer:o=>{ctx.options=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let compte=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tribune-bois-d-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);compte+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(Math.hypot(...sub(na,nb))>1e-6||Math.hypot(...sub(na,nc))>1e-6)lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),k=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
    }
    for(const e of aretes.values()){assert.ok(e[0]>=2&&e[0]%2===0&&e[1]===0,p.nom+' : arête ouverte ou inversée');}
    assert.ok(volume>0,p.nom+' : volume signé positif');
  }
  assert.ok(compte<=(niveau===0?6000:900),`budget ${compte}`);
  assert.ok(mats.has(26)&&mats.has(29.125));assert.ok(lisses>0);
  assert.ok(Math.abs(max[0]-min[0]-8)<1e-6);assert.ok(Math.abs(min[0]+4)<1e-6);
  assert.ok(Math.abs(min[1])<1e-7&&max[1]>3.5&&max[1]<3.9);
  assert.ok(min[2]>=-1.85&&max[2]<=1.85&&max[2]-min[2]>3.45);
  // Quatre niveaux d'assise, de part et d'autre de l'allée centrale.
  for(let i=0;i<4;i++){const y=.29+i*.39+.422,z=-1.42+i*.75+.55;
    for(const signe of [-1,1])assert.ok(pieces.some(p=>p.mat===26&&p.tri.some(t=>t.slice(0,3).some(v=>signe*v[0]>2&&Math.abs(v[1]-y)<.012&&Math.abs(v[2]-z)<.18))),`assise ${i+1}`);}
  return compte;
}
test('enveloppe autonome, placement et taille du module',()=>{
  const {poste,creer}=charger(),p=poste.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]&&p.pas>=8&&p.rayon>=4&&p.rayon<=5&&p.raccord===0);
  assert.ok(p.souplesse>=0&&p.souplesse<=1);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|\bMath\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budgets LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité des graines et réduction effective du LOD',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});
    const p=a.creer(o),h=hash(p);hashes.add(h);a.creer({graine:'intercalée',niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }assert.ok(hashes.size>1);}
  const n=p=>p.reduce((s,v)=>s+v.tri.length,0);assert.ok(n(a.creer({niveau:1}))<n(a.creer({niveau:0}))/4);
});
test('saisons : toile patinée, aucune variation dimensionnelle',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const automne=creer({niveau,saison:'automne'}),geom=hash(automne.map(p=>p.tri)),couleurs=new Set();
    for(const saison of ['printemps','ete','automne','hiver']){const p=creer({niveau,saison});verifier(p,niveau);assert.equal(hash(p.map(p=>p.tri)),geom);couleurs.add(hash(p.find(p=>p.mat===29.125).couleur));}
    assert.equal(couleurs.size,4);assert.equal(hash(creer({niveau})),hash(automne));assert.equal(hash(creer({niveau,saison:'inconnue'})),hash(automne));}
});
test('options non valides et absence de NaN',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const graine of [NaN,Infinity,-Infinity,undefined,null,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [NaN,Infinity,null,undefined,-1,2,'1'])assert.equal(hash(creer({niveau})),h);
  for(const o of [false,null,0,'invalide'])assert.equal(hash(creer(o)),h);
});
