import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/rang-rivets.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rang-rivets.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'rivets',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),
    Image:interdit('Image'),performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste['rang-rivets'],creer(options){
    c.options=options;
    try{return vm.runInContext("BITUME.poste['rang-rivets'].creer(options)",c,{timeout:2000});}
    finally{delete c.options;}
  }};
}
function verifierTete(triangles,niveau,centres){
  const a=triangles[0][0],s=Math.sign(a[2]),rang=a[1]>.42?1:0;
  const j=Math.round(a[0]/.04+14.5),x=(j-14.5)*.04,y=.30+rang*.24;
  assert.ok(j>=0&&j<30&&Math.abs(s)===1);
  const cle=[s,rang,j].join(',');assert.ok(!centres.has(cle));centres.add(cle);
  const origine=[x,y,s*.9],aretes=new Map(),points=new Map();
  let volume=0,rayon=0,min=Infinity,max=-Infinity,lisses=0;
  for(const tri of triangles){
    assert.equal(tri.length,6);
    for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,na,nb,nc]=tri;
    const f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-12,'triangle non dégénéré');
    for(const n of [na,nb,nc]){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
    if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
    volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
    if(niveau===1)assert.ok(f[2]*s>0,'surface visible vers le flanc extérieur');
    const ids=[a,b,c].map(p=>{
      const r=Math.hypot(p[0]-x,p[1]-y),h=s*p[2]-.9;
      assert.ok(r<=.003+1e-10&&h>=-1e-10&&h<=.0018&&p[1]>=0);
      rayon=Math.max(rayon,r);min=Math.min(min,h);max=Math.max(max,h);
      const key=JSON.stringify(p);if(!points.has(key))points.set(key,points.size);return points.get(key);
    });
    for(let i=0;i<3;i++){
      const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
      const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);
    }
  }
  proche(rayon,.003);assert.ok(lisses>0);
  let bord=0;
  for(const [n,sens] of aretes.values()){
    if(n===1){bord++;assert.equal(niveau,1);}else{assert.equal(n,2);assert.equal(sens,0);}
  }
  if(niveau===0){assert.equal(points.size,13);assert.equal(bord,0);assert.ok(volume>0);proche(min,0);assert.ok(max>.0015);}
  else{assert.equal(points.size,4);assert.equal(bord,4);assert.ok(min>0&&max>min);}
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const centres=new Set(),noms=new Set();let total=0;
  const parTete=niveau===1?2:22;
  for(const p of pieces){
    assert.match(p.nom,/^poste-rang-rivets-alu-[0-2]$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'rang-rivets');assert.equal(p.mat,1.125);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length&&p.tri.length%parTete===0);total+=p.tri.length;
    for(let i=0;i<p.tri.length;i+=parTete)verifierTete(p.tri.slice(i,i+parTete),niveau,centres);
  }
  assert.equal(total,niveau===1?240:2640);assert.ok(total<=(niveau===1?350:2800));
  assert.equal(centres.size,120);
  for(const s of [-1,1])for(let r=0;r<2;r++)for(let j=0;j<30;j++)assert.ok(centres.has([s,r,j].join(',')));
}
test('rang-rivets : registre autonome, placement et taille',()=>{
  const {c,poste,creer}=charger();
  assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['rang-rivets','temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:1.2,souplesse:0,rayon:1.08,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('rang-rivets : 120 têtes, pas, diamètre, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('rang-rivets : déterminisme, saisons et vent sans effet sur le métal',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),e=empreinte(a.creer(o));variantes.add(e);
      for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:1})),e);
      assert.equal(empreinte(b.creer(o)),e);assert.equal(empreinte(a.creer(o)),e);
    }
    assert.equal(variantes.size,graines.length);
  }
});
test('rang-rivets : options invalides et tableaux indépendants',()=>{
  const {creer}=charger(),e=empreinte(creer());
  for(const o of [undefined,null,42,'',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:NaN},{niveau:'1'}])assert.equal(empreinte(creer(o)),e);
  const a=creer();a[0].couleur[0]=100;a[0].tri[0][0][0]=100;a[0].tri[0][3][0]=100;
  assert.equal(empreinte(creer()),e);
});
