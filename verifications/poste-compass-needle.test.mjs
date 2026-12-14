import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const nom='compass-needle';
const source=readFileSync(new URL('../src/poste/compass-needle.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/compass-needle.js'});
const interdit=()=>{throw new Error('Dépendance interdite');};
const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
const temoin=Object.freeze({intact:true});
const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
script.runInContext(ctx,{timeout:1000});
const poste=ctx.BITUME.poste[nom];
const creer=o=>poste.creer(o);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const proche=(a,b,e=1e-10)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
const compter=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
const chercher=(ps,s)=>ps.find(p=>p.nom==='poste-'+nom+'-'+s);
const sommets=p=>p.tri.flatMap(t=>t.slice(0,3));
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(compter(pieces),niveau===1?248:1848);
  assert.ok(compter(pieces)<=(niveau===1?250:2000));
  const noms=new Set(),pts=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-compass-needle-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-13,p.nom+' : triangle dégénéré');
      for(const v of ns){proche(Math.hypot(...v),1);assert.ok(dot(v,n)>-1e-12,p.nom+' : normale retournée');}
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const A=JSON.stringify(t[i]),B=JSON.stringify(t[(i+1)%3]),k=A<B?A+'|'+B:B+'|'+A;
        const [q,s]=aretes.get(k)||[0,0];aretes.set(k,[q+1,s+(A<B?1:-1)]);
      }
      pts.push(a,b,c);
    }
    for(const [q,s] of aretes.values()){assert.equal(q,2,p.nom+' : fermé');assert.equal(s,0,p.nom+' : orienté');}
    assert.ok(volume>0,p.nom+' : volume positif');
  }
  for(const [x,y,z] of pts){assert.ok(y>=0&&y<=.0067);assert.ok(Math.hypot(x,z)<=.0200000001);}
  for(const i of [0,2]){proche(Math.max(...pts.map(p=>p[i]))-Math.min(...pts.map(p=>p[i])),.04);}
  proche(Math.min(...pts.map(p=>p[1])),0);
  assert.ok(chercher(pieces,'verre-bombe'));assert.ok(chercher(pieces,'aiguille-ambre'));assert.ok(chercher(pieces,'pivot'));
}

test('enveloppe isolée, taille et placement',()=>{
  assert.equal(ctx.BITUME.poste.temoin,temoin);assert.equal(typeof poste.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(poste.placement.rayon,.02);
  assert.ok(poste.placement.souplesse===0&&poste.placement.pas>=.04&&poste.placement.raccord===0);
});
test('maillages fermés, normales, cotes et budgets des deux niveaux',()=>{
  for(const niveau of [0,1])for(const cap of [0,Math.PI/2,-1.7,NaN,Infinity])verifier(creer({niveau,cap}),niveau);
});
test('cap positif vers +z et rotation limitée aux deux aiguilles',()=>{
  for(const niveau of [0,1]){
    const a=creer({niveau,cap:0}),b=creer({niveau,cap:Math.PI/2});
    for(let i=0;i<a.length;i++){
      const p=a[i],q=b[i];
      if(!/aiguille-ambre|contrepoids/.test(p.nom)){assert.equal(hash(p),hash(q));continue;}
      for(let j=0;j<p.tri.length;j++)for(let k=0;k<6;k++){
        const [x,y,z]=p.tri[j][k],v=q.tri[j][k];proche(v[0],-z);proche(v[1],y);proche(v[2],x);
      }
    }
    proche(Math.max(...sommets(chercher(a,'aiguille-ambre')).map(p=>p[0])),.0142);
    proche(Math.max(...sommets(chercher(b,'aiguille-ambre')).map(p=>p[2])),.0142);
  }
});
test('déterminisme, saisons sans effet mécanique et entrées invalides',()=>{
  for(const niveau of [0,1])for(const graine of [0,1,-17,0xffffffff,'bitume',NaN]){
    const o={niveau,graine,cap:.73};const h=hash(creer(o));assert.equal(hash(creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({...o,saison,vent:1})),h);
  }
  assert.equal(hash(creer()),hash(creer(null)));assert.equal(hash(creer({cap:NaN})),hash(creer({cap:0})));
});
