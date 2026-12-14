import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pit-request.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pit-request.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-10)=>assert.ok(Math.abs(a-b)<=e,String(a)+" != "+String(b));
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
const saisons=['printemps','ete','automne','hiver'];
function charger() {
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),
    WebSocket:interdit('WebSocket'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['pit-request','temoin']);
  return ctx.BITUME.poste['pit-request'];
}
function verifier(pieces,niveau) {
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set();let lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-pit-request-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'pit-request');assert.ok([1.125,1.25,7.375,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);const aretes=new Map();let volume=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(let i=0;i<6;i++) {
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
        else proche(Math.hypot(...t[i]),1,1e-8);
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++) {
        const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),cle=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);
      }
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée orientée');
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.ok(lisses>0);assert.equal(compter(pieces),niveau===1?80:488);
  assert.ok(compter(pieces)<=(niveau===1?80:600));
  proche(min[1],0);assert.ok(max[1]<.03);assert.ok(min[2]>-.018&&max[2]<.018);
  assert.ok(max[0]-min[0]<=.0033+1e-10);
}

test('registre isolé, limites de taille et placement',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.equal(typeof m.animer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|Date|require|importScripts)\b|\bMath\s*\.\s*random/);
  assert.deepEqual(Array.from(m.placement.recul),[0,0]);assert.ok(m.placement.pas>0&&m.placement.rayon>0);
  assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
});
for(const niveau of [0,1])test('géométrie fermée, cotes et budget LOD '+niveau,()=>{
  const m=charger();
  for(const temps of [0,.0625,.125,.25,.375,.5,-.125,NaN,Infinity,-Infinity])verifier(m.creer({niveau,temps}),niveau);
  const p=m.creer({niveau}),f=p.find(q=>q.nom.endsWith('-fanion'));
  const z=f.tri.flatMap(t=>t.slice(0,3).map(v=>v[2]));
  proche(Math.max(...z)-Math.min(...z),.020);
  assert.ok(f.couleur[0]>f.couleur[1]&&f.couleur[1]>f.couleur[2]);
});
test('oscillation sinusoïdale ±15 degrés, 500 ms et repli fini',()=>{
  const m=charger();
  proche(m.angle(0),0);proche(m.angle(.125),Math.PI/12);proche(m.angle(.375),-Math.PI/12);
  for(let i=0;i<=100;i++){const t=i/100;assert.ok(Math.abs(m.angle(t))<=Math.PI/12);proche(m.angle(t),m.angle(t+.5));}
  for(const t of [NaN,Infinity,undefined,null,'0.125'])assert.equal(m.angle(t),0);
});
test('pose absolue, sans remplacement des vecteurs ni dérive',()=>{
  const m=charger();
  for(const niveau of [0,1]) {
    const p=m.creer({niveau}),v=p[1].tri[0][0],n=p[1].tri[0][3],a=v.slice(),b=n.slice(),h=hash(p[0]);
    m.animer(p,.125);const c=Math.cos(Math.PI/12),s=Math.sin(Math.PI/12);
    proche(v[1],.002+(a[1]-.002)*c-(a[2]+.010)*s);
    proche(v[2],-.010+(a[1]-.002)*s+(a[2]+.010)*c);
    proche(n[1],b[1]*c-b[2]*s);proche(n[2],b[1]*s+b[2]*c);
    assert.equal(hash(p),hash(m.creer({niveau,temps:.125})));
    for(let i=0;i<500;i++)assert.equal(m.animer(p,i/93),p);
    m.animer(p,0);assert.equal(hash(p),hash(m.creer({niveau})));
    assert.equal(p[1].tri[0][0],v);assert.equal(p[1].tri[0][3],n);assert.equal(hash(p[0]),h);
  }
});
test('saisons et graines sans effet sur cet indicateur industriel, déterminisme entre VM',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const attendu=hash(a.creer({niveau,temps:.125}));
    for(const saison of saisons)for(const graine of [0,46,-7,'stand',NaN]) {
      const o=Object.freeze({niveau,temps:.125,saison,graine,vent:Infinity});
      assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    }
  }
  for(const o of [undefined,null,{},'stand',false,0,{temps:NaN,niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('créations indépendantes et LOD simplifié',()=>{
  const m=charger(),a=m.creer(),b=m.creer(),h=hash(b);
  m.animer(a,.125);a[0].couleur[0]=1;a[1].tri[0][0][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(m.creer()),h);
  assert.ok(compter(m.creer({niveau:1}))<compter(b));
});
