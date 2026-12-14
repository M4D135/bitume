import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/projection-gravier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/projection-gravier.js'});
const nom='projection-gravier';
const proche=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const empreinte=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),
    require:interdit('require'),setTimeout:interdit('setTimeout'),
    XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function placer(p,x,y,z,vx,vy,vz){
  const e=p.creer({capacite:1});
  e.actifs[0]=1;e.nombre=1;e.sommet=0;
  e.positions.set([x,y,z]);e.vitesses.set([vx,vy,vz]);return e;
}
function verifier(e){
  assert.equal(e.diametre,.002);
  assert.ok(e.nombre>=0&&e.nombre<=e.capacite);
  assert.equal(e.nombre+e.sommet,e.capacite);
  assert.equal(e.actifs.reduce((a,b)=>a+b,0),e.nombre);
  for(const a of [e.positions,e.vitesses,e.ages,e.delais,e.dernierImpact,e.banque,e.gainG,e.gainD])
    assert.ok(a.every(Number.isFinite));
  for(let i=0;i<e.capacite;i++)if(e.actifs[i]){
    assert.ok(e.positions[i*3+1]>=.001-1e-10);
    assert.ok(e.nuances[i]<4&&e.rebonds[i]<=1);
  }
  assert.equal(new Set(e.libres.slice(0,e.sommet)).size,e.sommet);
  for(let i=0;i<e.sommet;i++)assert.equal(e.actifs[e.libres[i]],0);
}
test('module autonome, taille et options',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  const e=p.creer({capacite:Infinity,taux:NaN,graine:NaN});
  assert.equal(e.capacite,512);assert.equal(e.taux,48000);
  assert.equal(empreinte(e),empreinte(p.creer()));
  assert.equal(p.creer({capacite:1e6}).capacite,1024);
  assert.equal(p.creer({capacite:-8}).capacite,1);
  assert.equal(p.diametre,.002);verifier(e);
  assert.equal(p.emettre(e,NaN,0,0,0,50),0);
  assert.equal(p.emettre(e,.1,NaN,0,0,50),0);
  assert.equal(p.emettre(e,.1,0,0,0,0,1),0);
  assert.equal(p.emettre(e,.1,0,0,0,50,1,0,1,0),0);
  assert.equal(p.avancer(e,Infinity),0);
});
test('parabole exacte, partition du temps, rayon et repos',()=>{
  const p=charger(),a=placer(p,0,.2,0,-5,2,.4),b=placer(p,0,.2,0,-5,2,.4);
  p.avancer(a,.2);for(let i=0;i<4;i++)p.avancer(b,.05);
  proche(a.positions[0],-1);proche(a.positions[1],.2+2*.2-.5*9.81*.2**2);
  proche(a.positions[2],.08);proche(a.vitesses[1],2-9.81*.2);
  for(let i=0;i<3;i++){proche(a.positions[i],b.positions[i]);proche(a.vitesses[i],b.vitesses[i]);}
  for(let i=0;i<16;i++)p.avancer(a,.25);
  assert.equal(a.nombre,0);assert.equal(a.impacts,0);proche(a.positions[1],.001);verifier(a);
});
test('collision continue exacte : flanc fin, hauteur, tangence et cap',()=>{
  const p=charger(),box=[0,.1,-.4,.001,.7,.4];
  proche(p.collision(-1,.4,0,100,0,0,.03,box),.00999);
  assert.equal(p.collision(-1,.4,.5,100,0,0,.03,box),Infinity);
  const t=p.collision(0,.01,0,0,3,0,.2,box);
  proche(.01+3*t-.5*9.81*t*t,.099);
  const desc=p.collision(0,1,0,0,0,0,.5,box);
  proche(1-.5*9.81*desc*desc,.701);
  assert.equal(p.collision(-1,.4,0,100,0,0,.005,box),Infinity);
  const e=placer(p,0,.4,-1,0,0,100);
  const hit=p.avancer(e,.03,0,box,[0,0,0,Math.PI/2,0,0,20]);
  assert.equal(hit,1);assert.equal(e.nombre,0);assert.equal(e.impacts,1);
  proche(e.dernierImpact[2],-1+100*.999/80);
  assert.ok(e.dernierImpact[3]>=80);verifier(e);
});
test('impact sec stéréo, banque sans DC, silence hors contact',()=>{
  const p=charger();
  for(const taux of [8000,44100,48000,96000]){
    const e=p.creer({taux});
    for(let k=0;k<8;k++){
      const a=e.banque.subarray(k*e.longueur,(k+1)*e.longueur);
      assert.equal(a[0],0);assert.equal(a[a.length-1],0);
      assert.ok(Math.max(...a.map(Math.abs))<.65);
      assert.ok(Math.abs(a.reduce((s,v)=>s+v,0)/a.length)<1e-7);
    }
  }
  const e=placer(p,-1,.4,.25,100,0,0),g=new Float32Array(4096),d=new Float32Array(4096);
  p.rendreSon(e,g,d);assert.ok(g.every(v=>v===0)&&d.every(v=>v===0));
  assert.equal(p.avancer(e,.02,0,[0,.1,-.5,.1,.7,.5]),1);
  p.rendreSon(e,g,d);
  const energie=a=>a.reduce((s,v)=>s+v*v,0);
  assert.ok(energie(d)>energie(g)&&energie(g)>0);
  assert.ok(g.every(v=>Number.isFinite(v)&&Math.abs(v)<.9));
  assert.ok(d.every(v=>Number.isFinite(v)&&Math.abs(v)<.9));
  assert.ok(g.slice(e.longueur).every(v=>v===0)&&d.slice(e.longueur).every(v=>v===0));
  p.rendreSon(e,g,d);assert.ok(g.every(v=>v===0)&&d.every(v=>v===0));
});
function scenario(p,graine,capacite=512){
  const e=p.creer(Object.freeze({graine,capacite})),dt=1/120,v=22;
  const boite=new Float64Array([-1.6,.14,-.65,1.65,.55,.65]),pose=new Float64Array(7);
  pose[4]=v;
  const g=new Float32Array(400),d=new Float32Array(400);
  const buffers=[e.positions,e.vitesses,e.actifs,e.libres,e.phase,e.banque,e.delais];
  let emissions=0,pic=0;
  for(let i=0;i<120;i++){
    const x=i*dt*v;pose[0]=x;
    emissions+=p.emettre(e,dt,x-1.3,0,.79,v,.65,0,1);
    emissions+=p.emettre(e,dt,x-1.3,0,-.79,v,.65,0,-1);
    p.avancer(e,dt,0,boite,pose);p.rendreSon(e,g,d);verifier(e);
    for(let j=0;j<g.length;j++)pic=Math.max(pic,Math.abs(g[j]),Math.abs(d[j]));
  }
  assert.ok(emissions>0&&emissions<=360);
  assert.ok(e.nombre<=capacite);
  assert.deepEqual(buffers,[e.positions,e.vitesses,e.actifs,e.libres,e.phase,e.banque,e.delais]);
  return {e,pic,emissions};
}
test('éventail de deux roues, impact et déterminisme entre VM',()=>{
  const a=charger(),b=charger();
  for(const graine of [0,235,-17,'gravier','']){
    const x=scenario(a,graine),y=scenario(b,graine);
    assert.equal(empreinte(x),empreinte(y));
    assert.ok(x.e.impacts>0&&x.pic>0&&x.pic<.9);
  }
  assert.notEqual(empreinte(scenario(a,1)),empreinte(scenario(a,2)));
});
test('saturation puis réutilisation, buffers persistants et saisons sans effet',()=>{
  const p=charger(),e=p.creer({capacite:3});
  assert.equal(p.emettre(e,.25,0,0,0,100,1),3);verifier(e);
  assert.equal(p.emettre(e,.25,0,0,0,100,1),0);
  for(let i=0;i<20;i++)p.avancer(e,.25);
  assert.equal(e.nombre,0);verifier(e);
  assert.equal(p.emettre(e,.25,0,0,0,100,1),3);verifier(e);
  const defaut=empreinte(p.creer({graine:235}));
  for(const saison of ['printemps','ete','automne','hiver'])
    assert.equal(empreinte(p.creer({graine:235,saison})),defaut);
});
