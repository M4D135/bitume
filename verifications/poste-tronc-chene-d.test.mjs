import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tronc-chene-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,548,20261214,-17,0xffffffff,'chene',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const contexte=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin',nom].sort());
  const modele=contexte.BITUME.poste[nom];
  return {modele,creer(o){contexte.o=o;return vm.runInContext("BITUME.poste['tronc-chene-d'].creer(o)",contexte,{timeout:2500});}};
}
function volumes(piece){
  // Chaque composante fermee conserve ses aretes orientees et un volume positif.
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : fermeture');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const vs=new Map();piece.tri.forEach((t,i)=>{
    const r=root(i);if(!vs.has(r))vs.set(r,{o:t[0],v:0});const p=vs.get(r);
    const [a,b,c]=t.slice(0,3).map(x=>sub(x,p.o));p.v+=dot(a,cross(b,c))/6;
  });
  for(const p of vs.values())assert.ok(p.v>0,piece.nom+' : volume sortant');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let count=0,ymin=Infinity,ymax=-Infinity,rad=0,rootRad=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tronc-chene-d-/);assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle non degenere');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/area>0,p.nom+' : normale sortante');}
      if(Math.hypot(...sub(ns[0],ns[1]))>1e-5)lisses++;
      for(const [x,y,z] of [a,b,c]){
        const r=Math.hypot(x,z);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
        assert.ok(y>=-1e-9&&y<=5+1e-9&&r<=.98+1e-9);
        if(y>1&&y<4.8)rad=Math.max(rad,r);if(y<.15)rootRad=Math.max(rootRad,r);
      }
    }
    volumes(p);
  }
  assert.equal(count,niveau===1?588:3484);assert.ok(count<=(niveau===1?600:3500));
  assert.ok(Math.abs(ymin)<1e-9&&Math.abs(ymax-5)<1e-9);
  assert.ok(rad>.30&&rad<.42,'diametre nominal 0,7 m');assert.ok(rootRad>.60&&rootRad<.98,'empattement');
  assert.ok(lisses>0);
}
test('module autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\b(?:document|window|fetch|require|Date)\b|Math\.random/);
  const {modele,creer}=charger();const p=modele.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.9&&p.souplesse===0&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({graine:NaN,saison:'inconnue'})));
});
for(const niveau of [0,1]){
  test('geometrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
    const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
  });
  test('saisons et determinisme LOD '+niveau,()=>{
    const a=charger(),b=charger(),o=Object.freeze({graine:548,niveau,saison:'automne'}),h=hash(a.creer(o));
    const variantes=saisons.map(saison=>hash(a.creer({...o,saison})));
    assert.equal(new Set(variantes).size,4);assert.equal(h,variantes[2]);
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:549})),h);
    assert.equal(hash(a.creer({graine:548,niveau})),h);
    const p=a.creer(o);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;
    assert.equal(hash(a.creer(o)),h);
  });
}
