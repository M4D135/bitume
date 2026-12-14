import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='siege-baquet-c';
const source=readFileSync(new URL('../src/poste/siege-baquet-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/siege-baquet-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'baquet',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {api:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['siege-baquet-c'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifierVolume(p){
  const sommets=new Map(),aretes=new Map(),parent=p.tri.map((_,i)=>i);
  function racine(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(v){const c=JSON.stringify(v);if(!sommets.has(c))sommets.set(c,sommets.size);return sommets.get(c);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);const voisines=aretes.get(k);
    if(voisines.length)parent[racine(i)]=racine(voisines[0][0]);voisines.push([i,sens]);
  }});
  for(const a of aretes.values()){assert.equal(a.length,2,p.nom+' arête fermée');assert.equal(a[0][1]+a[1][1],0,p.nom+' arête orientée');}
  const volumes=new Map();p.tri.forEach((t,i)=>{const r=racine(i);if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0});const q=volumes.get(r),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.origine));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>1e-10,p.nom+' volume positif '+q.v);
  if(/coque-carbone|cuir-capitonne/.test(p.nom)){
    assert.equal(volumes.size,1,p.nom+' peau continue');
    // Une peau fermée percée de quatre tunnels : caractéristique d'Euler -6.
    assert.equal(sommets.size-aretes.size+p.tri.length,-6,p.nom+' quatre vrais ajours');
  }
  if(p.nom.endsWith('passes-harnais'))assert.equal(volumes.size,4);
  if(p.nom.endsWith('bord-roule'))assert.equal(volumes.size,1);
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=3&&pieces.length<=14);
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisse=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-siege-baquet-c-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7.125,7.375,28].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' normale unitaire');
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' triangle dégénéré');
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>1e-8,p.nom+' normale vers extérieur');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse++;
    }
    verifierVolume(p);
  }
  assert.equal(total,niveau===0?4472:680);assert.ok(total<=(niveau===0?4500:700));assert.ok(lisse>0);
  assert.ok(mats.has(7.125)&&mats.has(28));if(niveau===0)assert.ok(mats.has(7.375));
  const [long,haut,larg]=max.map((v,i)=>v-min[i]);
  assert.equal(min[1],0);assert.ok(long>.80&&long<.90&&haut>.78&&haut<.88&&larg>.48&&larg<.58,JSON.stringify({long,haut,larg}));
  assert.ok(Math.abs(min[2]+max[2])<.002);
}
test('module autonome, placement et taille',()=>{
  const {api,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(typeof api.creer,'function');assert.equal(api.placement.recul.length,2);
  assert.ok(api.placement.recul.every(Number.isFinite));assert.ok(api.placement.pas>0&&api.placement.rayon>0);assert.equal(api.placement.souplesse,0);assert.equal(api.placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|\bMath\s*\.\s*random|\bimport\s/);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, volumes, quatre ouvertures et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres et vent sans effet sur une pièce rigide',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of [0,46,-17,'baquet']){
    const options=Object.freeze({graine,niveau}),attendu=hash(a.creer(options));a.creer({graine:'autre',niveau:1-niveau});
    assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
    for(const saison of saisons)assert.equal(hash(a.creer({...options,saison,vent:10})),attendu);
  }
});
test('valeurs invalides et tableaux indépendants',()=>{
  const {creer}=charger(),defaut=hash(creer());for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),defaut);
  for(const niveau of [null,NaN,-1,2,'1'])assert.equal(hash(creer({niveau})),defaut);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=1;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
