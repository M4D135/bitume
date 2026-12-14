import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tapis-feuilles-e';
const source=readFileSync(new URL('../src/poste/tapis-feuilles-e.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0xffffffff,'lisière',''];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  let nb=0, feuilles=0, courbe=0, aire=0, lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set();assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-tapis-feuilles-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    // Les triangles d'un limbe sont contigus : fan du dessus, puis dessous.
    let i=0;
    while(i<p.tri.length){
      const debut=i, centre=p.tri[i][0];
      while(i<p.tri.length&&p.tri[i][0]===centre)i++;
      const n=i-debut;assert.ok(n===4||n===5);
      i+=n-2;assert.ok(i<=p.tri.length);feuilles++;
      const tris=p.tri.slice(debut,i),edges=new Map();let volume=0;
      let hmin=Infinity,hmax=-Infinity;
      for(const [j,t] of tris.entries()){
        assert.equal(t.length,6);
        for(const [k,v] of t.entries()){
          assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
          if(k<3){for(let a=0;a<3;a++){min[a]=Math.min(min[a],v[a]);max[a]=Math.max(max[a],v[a]);}
            hmin=Math.min(hmin,v[1]);hmax=Math.max(hmax,v[1]);}
          else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);
        }
        const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),d=Math.hypot(...f);
        assert.ok(d>1e-10);assert.ok(j<n?f[1]>0:f[1]<0);
        for(const v of [na,nb,nc])assert.ok(dot(f,v)/d>1e-7);
        if(j<n){aire+=f[1]/2;if(Math.hypot(...sub(na,nb))>1e-5)lisses++;}
        volume+=dot(sub(a,centre),cross(sub(b,centre),sub(c,centre)))/6;
        for(let k=0;k<3;k++){
          const a=JSON.stringify(t[k]),b=JSON.stringify(t[(k+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
          const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);
        }
      }
      for(const e of edges.values())assert.deepEqual(e,[2,0]);
      assert.ok(volume>0);assert.ok(hmin>=0&&hmin<.003);
      if(hmax-hmin>.015)courbe++;
    }
  }
  assert.equal(nb,niveau===0?1750:246);assert.equal(feuilles,niveau===0?250:41);
  assert.ok(courbe>0&&lisses>0);assert.ok(aire>.8&&aire<3.6,'terre visible sans socle');
  for(const a of [0,2]){assert.ok(min[a]>=-1-1e-9&&max[a]<=1+1e-9);assert.ok(max[a]-min[a]>1.8);}
  assert.ok(min[1]>=0&&max[1]<.07);return nb;
}
test('module autonome, taille et placement raccordable',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);
  assert.equal(p.placement.pas,2);assert.equal(p.placement.raccord,2);assert.ok(p.placement.rayon>=Math.SQRT2);
  assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);
  assert.ok(p.placement.souplesse>=0&&p.placement.souplesse<=1);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer()),hash(p.creer({graine:NaN,saison:'inconnue'})));
});
for(const niveau of [0,1])test('volumes, cotes, normales, nombre de feuilles et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('saisons et déterminisme entre VM, sans mutation',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau,saison:'automne'}),a=p.creer(o),h=hash(a);
    assert.equal(hash(q.creer(o)),h);const couleurs=new Set();
    for(const saison of ['printemps','ete','automne','hiver']){
      const b=p.creer({...o,saison});couleurs.add(hash(b.map(p=>p.couleur)));
      assert.equal(hash(b.map(p=>p.tri)),hash(a.map(p=>p.tri)));
    }
    assert.equal(couleurs.size,4);assert.equal(hash(p.creer(o)),h);
    assert.notEqual(hash(p.creer({...o,graine:47})),h);
    a[0].tri[0][0][0]=42;assert.equal(hash(p.creer(o)),h);
    assert.equal(hash(p.creer({...o,saison:undefined})),h);
  }
});
