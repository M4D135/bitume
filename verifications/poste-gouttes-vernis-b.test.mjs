import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/gouttes-vernis-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gouttes-vernis-b.js'});
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['gouttes-vernis-b','temoin']);
  return c.BITUME.poste['gouttes-vernis-b'];
}
const empreinte=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
function verifier(e){
  let actifs=0,eau=0;
  for(const [nom,t] of Object.entries(e)){
    if(ArrayBuffer.isView(t))for(const v of t)assert.ok(Number.isFinite(v),nom+' non fini');
    else if(typeof t==='number')assert.ok(Number.isFinite(t),nom+' non fini');
  }
  for(let i=0;i<e.n;i++){
    assert.ok(e.x[i]>=0&&e.x[i]<=e.longueur+1e-7);
    assert.ok(Math.abs(e.z[i])<=e.largeur/2+1e-7);
    assert.ok(Math.hypot(e.vx[i],e.vz[i])<=.550001);
    assert.ok(e.etirement[i]>=1&&e.etirement[i]<=1.950001);
    assert.ok(Math.abs(e.asymetrie[i])<=.240001);
    assert.ok(Math.abs(e.angle[i])<=Math.PI+1e-6);
    assert.ok(e.trainee[i]>=0&&e.trainee[i]<=.022001);
    assert.ok(e.actif[i]===0||e.actif[i]===1);
    if(e.actif[i]){
      actifs++;eau+=e.volume[i];
      assert.ok(e.rayon[i]>0&&e.rayon[i]<=.007501);
      assert.ok(e.hauteur[i]>0&&e.hauteur[i]<=1.18*e.rayon[i]);
      assert.ok(Math.abs(e.volume[i]-2.8*e.rayon[i]**3)<1e-12);
    }else assert.equal(e.rayon[i]+e.volume[i]+e.hauteur[i]+e.trainee[i],0);
  }
  assert.equal(actifs,e.nombreActifs);
  assert.ok(Math.abs(eau+e.eauEvacuee-e.eauRecue)<1e-11,'bilan eau');
}
function fixer(e,i,x,z,r){
  e.x[i]=e.ancienX[i]=x;e.z[i]=e.ancienZ[i]=z;e.rayon[i]=r;
  e.eauRecue-=e.volume[i];e.volume[i]=2.8*r**3;e.eauRecue+=e.volume[i];
  e.hauteur[i]=r*1.17;e.ancrage[i]=1;e.etirement[i]=1;
  e.vx[i]=e.vz[i]=0;e.croissance[i]=0;
}
test('enveloppe autonome, taille et entrées limites',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  for(const n of [0,1,-1,1.9,NaN,Infinity,8192]){const e=p.creer(n,NaN);verifier(e);}
  const e=p.creer(16,0),avant=empreinte(e);
  for(const dt of [0,-1,NaN,Infinity,undefined])assert.equal(p.avancer(e,dt,NaN,NaN),e);
  assert.equal(empreinte(e),avant);
  p.avancer(e,100,Infinity,{tangage:NaN,roulis:Infinity});assert.ok(Math.abs(e.temps-.25)<1e-9);verifier(e);
});
test('déterminisme inter-VM, graines diverses, aucun tableau partagé',()=>{
  const p=charger(),q=charger();
  for(const g of [0,1,-17,0xffffffff,'pluie','',NaN]){
    const a=p.creer(120,g),b=q.creer(120,g);assert.equal(empreinte(a),empreinte(b));
    p.creer(5,99);for(let f=0;f<120;f++){const incl=[.1,.07*Math.sin(f/20)];p.avancer(a,1/60,f*.4,incl);q.avancer(b,1/60,f*.4,incl);}
    verifier(a);assert.equal(empreinte(a),empreinte(b));a.x[0]=42;assert.notEqual(b.x[0],42);
  }
  assert.notEqual(empreinte(p.creer(100,1)),empreinte(p.creer(100,2)));
});
test('croissance sans dérive au repos',()=>{
  const p=charger(),e=p.creer(1,10),r=e.rayon[0],x=e.x[0],z=e.z[0];
  for(let i=0;i<120;i++)p.avancer(e,1/60,0,0);
  assert.ok(e.rayon[0]>r);assert.equal(e.x[0],x);assert.equal(e.z[0],z);verifier(e);
});
test('coalescence : volume et barycentre conservés',()=>{
  const p=charger(),e=p.creer(2,3);fixer(e,0,.2,0,.002);fixer(e,1,.203,0,.0015);
  const eau=e.eauRecue,x=(e.x[0]*e.volume[0]+e.x[1]*e.volume[1])/eau;
  p.avancer(e,1/120,0,0);assert.equal(e.fusions,1);assert.equal(e.nombreActifs,1);
  assert.ok(Math.abs(e.volume[0]-eau)<1e-18);assert.ok(Math.abs(e.x[0]-x)<1e-7);verifier(e);
});
test('petites perles ancrées, grosses perles entraînées et queues orientées',()=>{
  const p=charger(),e=p.creer(2,9);fixer(e,0,.3,.06,.0005);fixer(e,1,.3,-.06,.004);
  for(let i=0;i<30;i++)p.avancer(e,1/120,25,[.25,0]);
  assert.ok(Math.abs(e.x[0]-.3)<1e-6);assert.ok(e.x[1]<.28&&e.vx[1]<0);
  assert.ok(e.trainee[1]>.001&&e.etirement[1]>1.15);verifier(e);
  const r=p.creer(1,5);fixer(r,0,.2,0,.004);for(let i=0;i<30;i++)p.avancer(r,1/120,0,{roulis:-.4});
  assert.ok(r.z[0]>.01&&r.vz[0]>0);verifier(r);
});
test('évacuation, renouvellement, bilan eau et buffers réutilisés sous pluie',()=>{
  const p=charger(),e=p.creer(420,435);
  const buffers=Object.entries(e).filter(([,v])=>ArrayBuffer.isView(v));
  const n=e.n;for(let f=0;f<360;f++){
    assert.equal(p.avancer(e,1/60,30+45*Math.sin(f/70),[.22,.16*Math.sin(f/40)]),e);
    if(f%30===0)verifier(e);
  }
  verifier(e);assert.equal(e.n,n);assert.ok(e.fusions>0&&e.sorties>0&&e.eauEvacuee>0);
  assert.ok(e.nombreActifs>0);for(const [k,v] of buffers)assert.equal(e[k],v,k);
});
