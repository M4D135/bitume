import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/volume-slider.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/volume-slider.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,7.375,16,17]);
const saisons=['printemps','ete','automne','hiver'];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,String(a)+" ≠ "+String(b));
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin','volume-slider']);
  return ctx.BITUME.poste['volume-slider'];
}
function bornes(p,axe){const v=p.tri.flatMap(t=>t.slice(0,3).map(a=>a[axe]));return [Math.min(...v),Math.max(...v)];}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.ok(compter(pieces)<=(niveau===1?150:1200));
  for(const p of pieces){
    assert.match(p.nom,/^poste-volume-slider-/);assert.equal(p.groupe,'volume-slider');
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(a=>a.length===3&&a.every(Number.isFinite)));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){proche(Math.hypot(...v),1);assert.ok(dot(v,n)>aire*1e-8,p.nom+' : normale inversée');}
      for(const v of [a,b,c])assert.ok(v[0]>=-1e-10&&v[0]<=.0075+1e-10&&v[1]>=-1e-10&&v[1]<=.020+1e-10&&v[2]>=-.057-1e-10&&v[2]<=.059+1e-10);
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),sens=a<b?1:-1,k=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=sens;aretes.set(k,e);
      }
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,p.nom+' : arête ouverte');assert.equal(sens,0,p.nom+' : arête inversée');}
    assert.ok(volume>0,p.nom+' : volume signé positif');
  }
  const rail=pieces.find(p=>p.nom.endsWith('-rail')),coque=pieces.find(p=>p.nom.endsWith('-coque'));
  const [a,b]=bornes(rail,2);proche(a,-.027);proche(b,.053);proche(b-a,.08);proche(bornes(coque,1)[0],0);
}
test('module autonome, placement et limite de taille',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(typeof p.cliquer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.059);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer(null)),hash(p.creer()));
  assert.doesNotMatch(source,/\bMath\.random\b|\b(?:document|window|fetch|require|Date)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();
  for(const volume of [0,.00002,.001,.1,.5,.65,.99,1,-1,2,NaN,Infinity,-Infinity,undefined,'0.5'])for(const muet of [false,true])verifier(p.creer({niveau,volume,muet}),niveau);
  assert.equal(compter(p.creer({niveau,volume:.65})),niveau===0?1088:136);
});
test('longueur proportionnelle, molette et état muet',()=>{
  const p=charger();
  for(const niveau of [0,1])for(const volume of [0,.001,.1,.5,.65,1])for(const muet of [false,true]){
    const q=p.creer({niveau,volume,muet}),ambre=q.find(a=>a.nom.endsWith('-ambre')),molette=q.find(a=>a.nom.endsWith('-collerette'));
    const [a,b]=bornes(molette,2);proche((a+b)/2,-.027+.08*volume);
    if(muet||volume===0){assert.equal(ambre,undefined);assert.ok(q.some(a=>a.nom.endsWith('-sourdine')));}
    else{const [a,b]=bornes(ambre,2);proche(a,-.027);proche(b-a,.08*volume);assert.ok(q.some(a=>a.nom.endsWith('-ondes')));}
  }
});
test('clics locaux : sourdine, restauration, glissière et zones mortes',()=>{
  const p=charger(),init=Object.freeze({volume:.72,muet:false});
  const mute=p.cliquer(init,-.044,.01);assert.equal(mute.muet,true);proche(mute.volume,.72);assert.equal(init.muet,false);
  const restore=p.cliquer(mute,-.044,.01);assert.equal(restore.muet,false);proche(restore.volume,.72);
  for(const [z,v] of [[-.027,0],[.013,.5],[.053,1],[-.031,0],[.057,1]]){const e=p.cliquer(mute,z,.01);assert.equal(e.muet,false);proche(e.volume,v);}
  for(const [z,y] of [[-.0318,.01],[.01,.001],[1,.01],[NaN,.01],[.01,Infinity]])assert.equal(hash(p.cliquer(init,z,y)),hash(init));
});
test('déterminisme, saisons sans effet, graines et créations indépendantes',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,volume:.37,muet:false}),attendu=hash(p.creer(o));
    for(const saison of saisons)for(const graine of [0,46,-17,'ambre',NaN]){p.creer({niveau:1-niveau,volume:1,muet:true});assert.equal(hash(p.creer({...o,saison,graine,vent:.8})),attendu);}
    assert.equal(hash(q.creer(o)),attendu);
    const a=p.creer(o),b=p.creer(o);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),attendu);assert.equal(hash(p.creer(o)),attendu);
  }
});
