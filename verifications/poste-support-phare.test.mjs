import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/support-phare.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/support-phare.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,String(a)+" != "+String(b));
const graines=[0,46,-17,0xffffffff,'inox','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['support-phare','temoin']);
  return ctx.BITUME.poste['support-phare'];
}
function verifier(pieces,niveau,angles){
  assert.equal(pieces.length,8);const noms=new Set();let total=0,lisses=0;
  let minY=Infinity,maxY=-Infinity;
  for(const p of pieces){
    assert.match(p.nom,/^poste-support-phare-(embase|rotule|porte-phare|molette)-(gauche|droite)$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'support-phare');
    assert.ok([1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    const origine=p.tri[0][0];
    const droite=p.nom.endsWith('droite'),z=droite?.075:-.075;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of [na,nb,nc]){near(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const v of [a,b,c]){
        assert.ok(v[1]>=-1e-9&&v[1]<=.103);assert.ok(Math.abs(v[0])<.035);assert.ok(Math.abs(v[2]-z)<.039);
        minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);
      }
      for(let j=0;j<3;j++){
        const x=JSON.stringify(t[j]),y=JSON.stringify(t[(j+1)%3]),key=x<y?x+'|'+y:y+'|'+x;
        const e=aretes.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;aretes.set(key,e);
      }
      volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée orientée');
    assert.ok(volume>0,p.nom+' : volume extérieur');
    if(p.nom.includes('porte-phare')){
      const a=angles[droite?1:0]*Math.PI/180,w=[Math.sin(a),Math.cos(a),0];
      const proj=p.tri.flatMap(t=>t.slice(0,3).map(v=>dot(sub(v,[0,.057,z]),w)));
      near(Math.min(...proj),.013);near(Math.max(...proj),.043);
      const cap=p.tri.filter(t=>t.slice(3).every(n=>dot(n,w)>1-1e-10));
      assert.ok(cap.length>=2,'normale du plateau orientée à l’angle demandé');
    }
    if(p.nom.includes('rotule'))for(const t of p.tri)for(const v of t.slice(0,3))near(Math.hypot(...sub(v,[0,.057,z])),.018);
  }
  near(minY,0);assert.ok(maxY>.095);assert.ok(lisses>0);
  assert.equal(total,niveau===1?80:596);assert.ok(total<=(niveau===1?80:600));
  return maxY;
}
test('support-phare : registre autonome et placement',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
  assert.ok(m.placement.rayon>=.114);assert.equal(m.placement.recul.length,2);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|require|Image|Date|WebSocket|XMLHttpRequest|import|export)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('support-phare : volumes, angles, cotes et budget LOD '+niveau,()=>{
  const m=charger();near(verifier(m.creer({niveau}),niveau,[0,0]),.100);
  for(const graine of graines)for(const [g,d] of [[-10,15],[15,-10],[0,0],[-100,100]]){
    const borne=a=>Math.max(-10,Math.min(15,a));
    verifier(m.creer({niveau,graine,angleGauche:g,angleDroite:d}),niveau,[borne(g),borne(d)]);
  }
  verifier(m.creer({niveau,angle:12,angleGauche:NaN}),niveau,[12,12]);
});
test('support-phare : déterminisme, options invalides, saisons et indépendance',()=>{
  const m=charger(),autre=charger();
  for(const niveau of [0,1]){
    for(const graine of graines){
      const o=Object.freeze({niveau,graine,angle:-5});const p=m.creer(o),h=hash(p);
      m.creer({niveau:1-niveau,graine:'autre',angle:15});
      assert.equal(hash(m.creer(o)),h);assert.equal(hash(autre.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(m.creer({...o,saison,vent:1})),h);
      p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(m.creer(o)),h);
    }
    const h=hash(m.creer({niveau}));
    for(const angle of [null,undefined,NaN,Infinity,-Infinity,'15'])assert.equal(hash(m.creer({niveau,angle})),h);
  }
  assert.equal(hash(m.creer()),hash(m.creer(null)));assert.notEqual(hash(m.creer({graine:1})),hash(m.creer({graine:2})));
});
