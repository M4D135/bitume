import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='racines-pied-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,643,20261214,-17,0x7fffffff,0xffffffff,'chene','racines',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=4&&pieces.length<=14);let total=0,lisses=0,plusHaut=-Infinity,plusBas=Infinity,rayon=0;
  const noms=new Set(),mats=new Set(),tips=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-racines-pied-e-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));mats.add(p.mat);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);total++;
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){const r=Math.hypot(v[0],v[2]);rayon=Math.max(rayon,r);plusHaut=Math.max(plusHaut,v[1]);plusBas=Math.min(plusBas,v[1]);if(p.mat===26&&r>.78)tips.push(v);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale inversée');
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      const v=[a,b,c].map(x=>JSON.stringify(x));for(let i=0;i<3;i++){const j=(i+1)%3,k=v[i]<v[j]?v[i]+'|'+v[j]:v[j]+'|'+v[i],e=edges.get(k)||[0,0];e[0]++;e[1]+=v[i]<v[j]?1:-1;edges.set(k,e);}
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');for(const e of edges.values()){assert.equal(e[0],2);assert.equal(e[1],0);}
  }
  assert.ok(mats.has(26)&&mats.has(27)&&lisses>0);assert.ok(total<=(niveau===1?175:1100));
  assert.ok(rayon>=.79&&rayon<=.81,'rayon 0,8 m');assert.ok(plusBas<-.065&&plusBas>-.2&&plusHaut>.08&&plusHaut<.24,'racines semi-enterrées');
  assert.ok(tips.some(a=>tips.some(b=>Math.hypot(a[0]-b[0],a[2]-b[2])>1.58)),'empattement diamétral 1,6 m');
  return total;
}
test('enveloppe autonome, placement et limite de 14 Ko',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.rayon,.81);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.pas>=1.6&&placement.recul[0]>=placement.rayon&&placement.recul[1]>=placement.recul[0]);
  assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\b(?:document|window|fetch|require|Date)\b|Math\.random/);
});
for(const niveau of [0,1])test('géométrie, volumes, cotes et budget E : niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);
  assert.equal(verifier(creer({niveau}),niveau),niveau?172:1096);
});
test('saisons : même ancrage du bois, litière diverse',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:17,niveau,saison}));
    assert.equal(new Set(p.map(x=>hash(x.filter(q=>q.mat===26)))).size,1);assert.equal(new Set(p.map(x=>hash(x.filter(q=>q.mat===27)))).size,4);
    assert.equal(hash(p[2]),hash(creer({graine:17,niveau})));assert.equal(hash(p[2]),hash(creer({graine:17,niveau,saison:'inconnue'})));
  }
});
test('déterminisme, options intactes, indépendance entre créations',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const signatures=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);signatures.add(h);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(signatures.size,graines.length);
  }
  const def=hash(a.creer());for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);
});
