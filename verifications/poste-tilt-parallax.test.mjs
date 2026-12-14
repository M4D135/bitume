import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tilt-parallax.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tilt-parallax.js'});
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit,performance:{now:interdit},fetch:interdit,XMLHttpRequest:interdit,
    Image:interdit,WebSocket:interdit,require:interdit,setTimeout:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin','tilt-parallax']);
  return c.BITUME.poste['tilt-parallax'];
}
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const fin=(s)=>{for(const [k,v] of Object.entries(s)){
  if(k==='matrice'){assert.equal(v.length,16);assert.ok(v.every(Number.isFinite));}
  else assert.ok(Number.isFinite(v),k);
}};

test('module autonome, API et taille',()=>{
  const p=charger();
  for(const k of ['creer','calculer','projeter'])assert.equal(typeof p[k],'function');
  assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Math\s*\.\s*random)\b/);
  assert.doesNotMatch(code.slice(code.indexOf('function calculer')),/\bnew\s+/);
});
test('centre, coins, saturation et dimensions en pixels',()=>{
  const p=charger(),s=p.creer();
  assert.equal(s.perspective,800);
  p.calculer(s,160,90,320,180);proche(s.rotationX,0);proche(s.rotationY,0);
  for(const [x,y,rx,ry] of [[0,0,-8,8],[320,0,-8,-8],[0,180,8,8],[320,180,8,-8],[-1e6,1e6,8,8]]){
    p.calculer(s,x,y,320,180);proche(s.rotationX,rx);proche(s.rotationY,ry);fin(s);
  }
  p.calculer(s,480,135,640,180);const a=JSON.stringify(s);
  p.calculer(s,240,67.5,320,90);assert.equal(JSON.stringify(s),a);
  let dernier=-Infinity;
  for(let i=0;i<=1000;i++){
    p.calculer(s,160,i*.18,320,180);
    assert.ok(Math.abs(s.rotationX)<=8);assert.ok(s.rotationX>=dernier);dernier=s.rotationX;
  }
  p.calculer(s,160,179.99,320,180);assert.ok(8-s.rotationX<1e-6);
});
test('matrice orthonormale et projection perspective à 800 px',()=>{
  const p=charger(),s=p.creer(),q=new Float64Array(3);
  assert.equal(p.projeter(q,s,160,-90,0),true);assert.deepEqual([...q],[160,-90,0]);
  assert.equal(p.projeter(q,s,100,50,400),true);assert.deepEqual([...q],[200,100,800]);
  for(const x of [0,80,160,240,320])for(const y of [0,45,90,135,180]){
    p.calculer(s,x,y,320,180);const m=s.matrice;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      let d=0;for(let k=0;k<3;k++)d+=m[4*i+k]*m[4*j+k];proche(d,i===j?1:0);
    }
    for(let i=0;i<3;i++)proche(m[4*i+3],-m[4*i+2]/800);
    assert.equal(p.projeter(q,s,0,0),true);assert.deepEqual([...q],[0,0,0]);
    for(const xx of [-160,160])for(const yy of [-90,90]){
      assert.equal(p.projeter(q,s,xx,yy),true);assert.ok(q.every(Number.isFinite));
    }
  }
  p.calculer(s,320,90,320,180);p.projeter(q,s,160,0);const droite=q[0];
  p.projeter(q,s,-160,0);assert.ok(droite>Math.abs(q[0]));
});
test('ombres dynamiques cohérentes et bornées',()=>{
  const p=charger(),s=p.creer();p.calculer(s,160,90,320,180);
  const base={...s};
  p.calculer(s,0,0,320,180);assert.ok(s.ombreX>base.ombreX&&s.ombreY>base.ombreY);
  assert.ok(s.ombreFlou>base.ombreFlou&&s.ombreOpacite>base.ombreOpacite);
  assert.ok(s.ombreContactFlou>base.ombreContactFlou);
  p.calculer(s,320,180,320,180);assert.ok(s.ombreX<base.ombreX&&s.ombreY<base.ombreY);
  for(let i=0;i<=100;i++)for(let j=0;j<=100;j++){
    p.calculer(s,i*3.2,j*1.8,320,180);fin(s);
    for(const k of ['ombreOpacite','ombreContactOpacite'])assert.ok(s[k]>=0&&s[k]<=1);
    assert.ok(s.ombreFlou>=s.ombreContactFlou&&s.ombreContactFlou>0);
  }
});
test('entrées non finies, caméra et repli sans NaN',()=>{
  const p=charger(),s=p.creer(),q=new Float64Array(3);
  for(const v of [undefined,null,NaN,Infinity,-Infinity,'x',0,-1]){
    p.calculer(s,10,10,v,v);fin(s);proche(s.rotationX,0);proche(s.rotationY,0);
  }
  for(const v of [undefined,null,NaN,Infinity,-Infinity,'x']){
    p.calculer(s,v,v,320,180);fin(s);proche(s.rotationX,0);proche(s.rotationY,0);
  }
  for(const z of [800,801,1e100,Infinity,NaN]){
    assert.equal(p.projeter(q,s,0,0,z),false);assert.deepEqual([...q],[0,0,0]);
  }
  assert.equal(p.projeter(q,s,NaN,0),false);assert.ok(q.every(Number.isFinite));
  p.calculer(s,Number.MAX_VALUE,-Number.MAX_VALUE,Number.MIN_VALUE,Number.MIN_VALUE);fin(s);
});
test('déterminisme inter-VM, isolation et réemploi des sorties sur 10000 images',()=>{
  const a=charger(),b=charger(),s=a.creer(),t=b.creer(),q=new Float64Array(3),m=s.matrice;
  assert.notEqual(s,a.creer());assert.notEqual(m,a.creer().matrice);
  for(let i=0;i<10000;i++){
    const x=(i*17)%321,y=(i*29)%181;
    assert.equal(a.calculer(s,x,y,320,180),s);assert.equal(s.matrice,m);
    assert.equal(a.projeter(q,s,50,-40),true);
    b.calculer(t,x,y,320,180);assert.equal(JSON.stringify(s),JSON.stringify(t));
  }
  const fixe=JSON.stringify(t);a.calculer(s,0,0,320,180);assert.equal(JSON.stringify(t),fixe);
});
