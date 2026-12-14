import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/spinner-arc.js',import.meta.url),'utf8');
const script=new vm.Script(source);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math); math.random=interdit;
  const temoin={}; const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['spinner-arc','temoin']);
  return ctx.BITUME.poste['spinner-arc'];
}
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
const hash=JSON.stringify;
const TAU=2*Math.PI;
function verifier(pieces,niveau,phase){
  const noms=new Set();let nb=0,alpha=-1,rmin=Infinity,rmax=0;
  assert.equal(pieces.length,niveau===1?5:13);
  for(const p of pieces){
    assert.match(p.nom,/^poste-spinner-arc-bande-\d+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'spinner-arc');assert.equal(p.mat,17);
    assert.ok(p.opacite>alpha&&p.opacite<=1);alpha=p.opacite;
    assert.equal(p.couleur.length,3);for(const v of p.couleur)assert.ok(Number.isFinite(v)&&v>=0&&v<=1);
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      nb++;assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12);for(const v of ns){proche(Math.hypot(...v),1);assert.ok(dot(v,n)>0);}
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const v=t[j],r=Math.hypot(v[1]-.015,v[2]);rmin=Math.min(rmin,r);rmax=Math.max(rmax,r);
        assert.ok(v[1]>=-1e-10&&v[1]<=.0300000001&&Math.abs(v[0])<=.0004500001);
        const a=JSON.stringify(v),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(key,e);
        const theta=(Math.atan2(v[2],v[1]-.015)-phase+2*TAU)%TAU;
        assert.ok(theta<=.75*TAU+1e-8||theta>=TAU-1e-8,'arc 270°');
      }
    }
    for(const [count,sens] of aretes.values()){assert.equal(count,2);assert.equal(sens,0);}
    assert.ok(volume>0,'volume orienté');
  }
  proche(rmin,.012);proche(rmax,.015);proche(alpha,1);
  assert.equal(nb,niveau===1?100:780);
  assert.ok(nb<=(niveau===1?100:800));
}
test('registre autonome, taille, placement et défaut',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(p.placement.rayon,.015);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);
  for(const o of [undefined,null,{},false,{temps:NaN},{temps:Infinity},{niveau:'1'}])assert.equal(hash(p.creer(o)),hash(p.creer()));
  assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:document|window|fetch|require|Image)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, fermeture et budget LOD'+niveau,()=>{
  const p=charger();for(const temps of [0,.15,.3,.6,.9,1.199,-.2,100])verifier(p.creer({niveau,temps}),niveau,p.angle(temps));
});
test('rotation de 1,2 s, dégradé et quatre saisons invariants',()=>{
  const p=charger();proche(p.angle(.3),Math.PI/2);proche(p.angle(.6),Math.PI);proche(p.angle(1.2),0);proche(p.angle(-.3),3*Math.PI/2);
  for(const niveau of [0,1]){
    const a=p.creer({niveau,temps:0}),b=p.creer({niveau,temps:.3});
    assert.notEqual(hash(a),hash(b));assert.equal(hash(a),hash(p.creer({niveau,temps:1.2})));
    assert.ok(a[0].opacite<.1&&a.at(-1).opacite===1);
    const v=a[0].tri[0][0],w=b[0].tri[0][0];proche(w[1]-.015,-v[2]);proche(w[2],v[1]-.015);
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,1,'arc',NaN]){
      const o=Object.freeze({niveau,saison,graine,temps:.3,vent:1});
      assert.equal(hash(b),hash(p.creer(o)));assert.equal(hash(b),hash(charger().creer(o)));
    }
    const c=p.creer({niveau});c[0].tri[0][0][0]=42;c[0].couleur[0]=42;
    assert.equal(hash(a),hash(p.creer({niveau})));
  }
});
