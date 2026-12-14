import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/feuilles-vol-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/feuilles-vol-c.js'});
const champs=['x','y','z','vx','vy','vz','lacet','tangage','roulis','phase','frequence','taille','seuil','repos','forme','mode','couleur'];
const hash=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {api:contexte.BITUME.poste['feuilles-vol-c'],contexte};
}
function verifier(e){
  for(const k of champs){assert.ok(ArrayBuffer.isView(e[k]),k);assert.equal(e[k].length,e.n*(k==='couleur'?3:1));assert.ok(e[k].every(Number.isFinite),k);}
  for(let i=0;i<e.n;i++){
    assert.ok(e.x[i]>=-12.00001&&e.x[i]<=12.00001);assert.ok(e.z[i]>=-7.00001&&e.z[i]<=7.00001);
    assert.ok(e.y[i]>=0&&e.y[i]<25);assert.ok(e.taille[i]>=.055-1e-7&&e.taille[i]<=.14+1e-7);
    assert.ok(e.mode[i]<=2&&e.forme[i]<3);
    for(const k of ['lacet','tangage','roulis','phase'])assert.ok(Math.abs(e[k][i])<=Math.PI+1e-6||k==='phase'&&e.temps===0);
    const p=e.maillages[e.forme[i]].positions,a=e.tangage[i],b=e.roulis[i];
    const s=Math.sin(a),u=Math.cos(a)*Math.cos(b),v=-Math.cos(a)*Math.sin(b);
    let min=Infinity;for(let j=0;j<p.length;j+=3)min=Math.min(min,e.y[i]+e.taille[i]*(s*p[j]+u*p[j+1]+v*p[j+2]));
    assert.ok(min>=-1e-6,'aucun sommet sous la route');
    if(e.mode[i]!==1){assert.equal(e.vy[i],0);assert.ok(min<.014,'contact de la feuille au sol');}
  }
  assert.ok(e.couleur.every(v=>v>=0&&v<=1));
}
const avancer=(api,e,s,v,dt=1/60)=>{for(let i=0;i<Math.round(s/dt);i++)assert.equal(api.avancer(e,dt,v),e);};
const compter=(e,m)=>e.mode.reduce((a,v)=>a+(v===m),0);

test('registre autonome, taille et interface du module',()=>{
  const {api,contexte}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['feuilles-vol-c','temoin']);
  assert.deepEqual(Object.keys(api).sort(),['avancer','creer']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  for(const n of [0,1,16,128])verifier(api.creer(n,'automne'));
  assert.equal(api.creer(-1).n,0);assert.equal(api.creer(3.9).n,3);
});

test('maillages fermés, relief, normales unitaires, couleurs, budget des trois gabarits',()=>{
  const {api}=charger();const e=api.creer(4,17);assert.equal(e.maillages.length,3);
  for(const m of e.maillages){
    const {positions:p,normales:n,indices:f,nuances}=m;
    assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite));assert.equal(n.length,p.length);
    assert.equal(f.length/3,512);assert.ok(f.every(v=>3*v<p.length));assert.equal(nuances.length,p.length/3);
    assert.ok(nuances.every(v=>v>=.64-1e-6&&v<=1.15+1e-6));
    let ymin=Infinity,ymax=-Infinity;for(let i=0;i<p.length;i+=3){
      assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-6);
      ymin=Math.min(ymin,p[i+1]);ymax=Math.max(ymax,p[i+1]);
    }
    assert.ok(ymax-ymin>.08);assert.ok(ymax-ymin<.28);
    let volume=0;const aretes=new Map();
    for(let i=0;i<f.length;i+=3){
      const a=3*f[i],b=3*f[i+1],c=3*f[i+2];
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      assert.ok(Math.hypot(nx,ny,nz)>1e-8);volume+=(p[a]*nx+p[a+1]*ny+p[a+2]*nz)/6;
      for(let j=0;j<3;j++){const u=f[i+j],v=f[i+(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);const acc=aretes.get(k)||[0,0];acc[0]++;acc[1]+=u<v?1:-1;aretes.set(k,acc);}
    }
    assert.ok(volume>0);for(const v of aretes.values())assert.deepEqual(v,[2,0]);
  }
});

test('chute en balancier, repos, roulage, rafale et retombée',()=>{
  const {api}=charger(),e=api.creer(256,42);assert.ok(compter(e,1)>100);
  let i=e.mode.findIndex((v,j)=>v===1&&e.y[j]>2.5),x=e.x[i],z=e.z[i],b=e.roulis[i];
  avancer(api,e,.5,0);assert.ok(Math.hypot(e.x[i]-x,e.z[i]-z)>.01);assert.ok(Math.abs(e.roulis[i]-b)>.03);
  avancer(api,e,4,0);assert.equal(compter(e,0),256);verifier(e);
  avancer(api,e,3,2);assert.ok(compter(e,2)>100);assert.equal(compter(e,1),0);verifier(e);
  avancer(api,e,4,{x:6,z:2,rafale:3});assert.ok(compter(e,1)>80);assert.ok(Math.max(...e.y)>.6);verifier(e);
  avancer(api,e,5,[0,0,0]);assert.equal(compter(e,0),256);verifier(e);
});

test('pas fixe indépendant du découpage, graines et créations indépendantes',()=>{
  const {api}=charger(),autre=charger().api;
  for(const graine of [0,1,-17,0xffffffff,'feuilles','',NaN]){
    const a=api.creer(32,graine),b=autre.creer(32,graine);assert.equal(hash(a),hash(b));
    avancer(api,a,1,[3,0,-1],1/30);avancer(autre,b,1,[3,0,-1],1/120);
    assert.equal(hash(a),hash(b));
    const h=hash(b);a.x[0]=88;a.maillages[0].positions[0]=88;assert.equal(hash(b),h);
  }
  assert.notEqual(hash(api.creer(32,1)),hash(api.creer(32,2)));
});

test('réutilisation des tableaux et stabilité sous valeurs extrêmes',()=>{
  const {api,contexte}=charger(),e=api.creer(96,527),refs=champs.map(k=>e[k]),meshes=e.maillages;
  const h=hash(e);for(const dt of [0,-1,NaN,Infinity])api.avancer(e,dt,9);assert.equal(hash(e),h);
  vm.runInContext('Float32Array=Uint8Array=Uint16Array=Array=function(){throw Error("allocation après création")}',contexte);
  for(const v of [undefined,NaN,[NaN,Infinity,-Infinity],{x:1e90,y:1e90,z:-1e90,rafale:1e90},-20,{x:-4,y:-1,z:4},0]){
    avancer(api,e,2,v);verifier(e);
  }
  champs.forEach((k,i)=>assert.equal(e[k],refs[i]));assert.equal(e.maillages,meshes);
});
