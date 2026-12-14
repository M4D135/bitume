import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/tyre-status.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const roues=['av-g','av-d','ar-g','ar-d'];
const inserts=p=>roues.map(n=>p.find(x=>x.nom==='poste-tyre-status-'+n));
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return contexte.BITUME.poste['tyre-status'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let total=0,lisses=0;const bornes=[[],[],[],[]];
  for(const p of pieces){
    assert.match(p.nom,/^poste-tyre-status-/);assert.equal(p.groupe,'tyre-status');
    assert.ok([7.375,1.25,16].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),volumes=[0,0,0,0];
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12);for(const v of ns){proche(Math.hypot(...v),1);assert.ok(dot(v,n)/aire>1e-8,p.nom+': normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      const id=(a[0]>0?0:2)+(a[2]>0?1:0);
      for(const v of [a,b,c]){
        assert.equal((v[0]>0?0:2)+(v[2]>0?1:0),id);
        assert.ok(v[1]>=0&&v[1]<=.002);bornes[id].push(v);
      }
      const o=[id<2?.009:-.009,0,id%2?.006:-.006];
      volumes[id]+=dot(sub(a,o),cross(sub(b,o),sub(c,o)))/6;
      for(let j=0;j<3;j++){
        const x=JSON.stringify(t[j]),y=JSON.stringify(t[(j+1)%3]),key=x<y?x+'|'+y:y+'|'+x;
        const e=aretes.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;aretes.set(key,e);
      }
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],p.nom+': arête ouverte ou mal orientée');
    assert.ok(volumes.some(v=>v>0)&&volumes.every(v=>v>=0),p.nom+': volume extérieur');
  }
  assert.equal(total,niveau===1?192:1664);assert.ok(total<=(niveau===1?220:1800));assert.ok(lisses>0);
  for(let i=0;i<4;i++){
    const vs=bornes[i];assert.ok(vs.length);
    const min=k=>Math.min(...vs.map(v=>v[k])),max=k=>Math.max(...vs.map(v=>v[k]));
    proche(max(0)-min(0),.012);proche(max(2)-min(2),.008);proche(min(1),0);
    proche((max(0)+min(0))/2,i<2?.009:-.009);proche((max(2)+min(2))/2,i%2?.006:-.006);
  }
}
test('registre isolé, placement et source autonome',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.equal(typeof m.actualiser,'function');
  const p=m.placement;assert.ok(p.rayon>=Math.hypot(.015,.010));assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(p.pas>=2*p.rayon);assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\.random/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget niveau '+niveau,()=>{
  verifier(charger().creer({niveau,temperatures:[0,.3,.7,1]}),niveau);
});
test('quatre couleurs indépendantes, clamp et unités explicites',()=>{
  const m=charger(),couleurs=o=>inserts(m.creer(o)).map(p=>p.couleur);
  const c=couleurs({temperatures:[0,.3,.7,1]});
  for(let i=1;i<4;i++)assert.ok(c[i][1]<c[i-1][1]);assert.ok(c[0][1]>.3&&c[3][1]<.02);
  assert.equal(hash(c),hash(couleurs({temperaturesC:[60,78,102,120]})));
  assert.equal(hash(couleurs({temperatures:[-9,9,NaN,Infinity]})),hash(couleurs({temperatures:[0,1,.25,.25]})));
  assert.equal(hash(couleurs({temperaturesC:[NaN,-Infinity,undefined,'90']})),hash(couleurs()));
});
test('actualiser conserve géométrie, couleurs et tableaux en place',()=>{
  const m=charger(),p=m.creer(),tri=p.map(x=>x.tri),c=p.map(x=>x.couleur),avant=hash(tri),options={temperatures:[1,.8,.2,0]};
  assert.equal(m.actualiser(p,options),p);assert.equal(hash(p),hash(m.creer(options)));assert.equal(hash(tri),avant);
  for(let i=0;i<p.length;i++){assert.equal(p[i].tri,tri[i]);assert.equal(p[i].couleur,c[i]);}
});
test('déterminisme, saisons neutres, options invalides, créations indépendantes',()=>{
  const m=charger(),m2=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,graine:42,temperatures:Object.freeze([0,.3,.7,1])}),h=hash(m.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(m.creer({...o,saison,vent:1})),h);
    assert.equal(hash(m2.creer(o)),h);const p=m.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
    assert.equal(hash(m.creer(o)),h);
  }
  const h=hash(m.creer());for(const o of [null,NaN,Infinity,false,'',{}, {niveau:NaN,graine:NaN}])assert.equal(hash(m.creer(o)),h);
});
