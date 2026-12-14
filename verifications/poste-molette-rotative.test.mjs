import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/molette-rotative.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/molette-rotative.js'});
const nom='molette-rotative', TAU=2*Math.PI, PAS=TAU/48;
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rayon=p=>Math.hypot(p[0],p[2]);
const proches=(a,b,e=1e-10)=>Math.abs(a-b)<e;
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),
    XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['molette-rotative'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let nb=0,lisses=0,yMin=Infinity,yMax=-Infinity,rMax=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-molette-rotative-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.match(p.groupe,/^molette-rotative-(fixe|rotatif)$/);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const nn of ns){assert.ok(proches(Math.hypot(...nn),1,1e-6));assert.ok(dot(nn,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){yMin=Math.min(yMin,v[1]);yMax=Math.max(yMax,v[1]);rMax=Math.max(rMax,rayon(v));}
      volume+=dot(a,cross(b,c))/6;
      for(const [v,w] of [[a,b],[b,c],[c,a]]){
        const x=JSON.stringify(v),y=JSON.stringify(w),cle=x<y?x+'|'+y:y+'|'+x;
        const q=aretes.get(cle)||[0,0];q[0]++;q[1]+=x<y?1:-1;aretes.set(cle,q);
      }
    }
    for(const [nombre,sens] of aretes.values()){assert.equal(nombre,2,p.nom+' : arête fermée');assert.equal(sens,0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume signé positif');
  }
  assert.ok(nb<=(niveau===1?250:2200));assert.ok(lisses>0);
  assert.ok(proches(rMax,.011));assert.ok(proches(yMin,0));assert.ok(yMax>=.007&&yMax<=.0071);
  return nb;
}
const rotor=p=>p.find(x=>x.groupe===nom+'-rotatif');
const fixes=p=>p.filter(x=>x.groupe===nom+'-fixe');
const sommets=p=>[...new Map(p.tri.flatMap(t=>t.slice(0,3)).map(v=>[JSON.stringify(v),v])).values()];
const angle=v=>Math.atan2(v[2],v[0]);
const ecart=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
function encoche(p){
  const vs=sommets(rotor(p)).filter(v=>proches(v[1],.007)&&rayon(v)<.009);
  return vs.reduce((a,b)=>rayon(a)>=rayon(b)-1e-12?a:b);
}
test('molette : module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.03,souplesse:0,rayon:.011,raccord:0});
  assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1])test('molette : géométrie, cotes, normales, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const a of [0,.28,-1.7,TAU*8,NaN,Infinity]){
    const p=creer({niveau,angle:a});assert.equal(verifier(p,niveau),niveau?248:2156);
  }
});
test('molette : exactement 48 dents usinées',()=>{
  const {creer}=charger(),vs=sommets(rotor(creer())).filter(v=>proches(v[1],.00255));
  assert.equal(vs.length,144);
  assert.equal(vs.filter(v=>proches(rayon(v),.01047)).length,48);
  assert.equal(vs.filter(v=>proches(rayon(v),.011)).length,96);
  const creux=vs.filter(v=>proches(rayon(v),.01047));
  for(let i=0;i<48;i++)assert.ok(creux.some(v=>ecart(angle(v),i*PAS)<1e-8));
});
test('molette : rotation libre ou crantée, index et moyeu fixes',()=>{
  const {poste,creer}=charger();
  for(const niveau of [0,1]){
    const origine=creer({niveau}),a=.81,libre=creer({niveau,angle:a}),cran=creer({niveau,angle:a,crantee:true});
    assert.equal(empreinte(fixes(origine)),empreinte(fixes(libre)));assert.equal(empreinte(fixes(origine)),empreinte(fixes(cran)));
    assert.notEqual(empreinte(rotor(origine)),empreinte(rotor(libre)));
    const v0=encoche(origine),v1=encoche(libre),v2=encoche(cran);
    assert.ok(rayon(v0)>.008);assert.ok(ecart(angle(v1),angle(v0)+a)<1e-8);
    assert.ok(ecart(angle(v2),angle(v0)+Math.round(a/PAS)*PAS)<1e-8);
    for(let i=-49;i<=49;i++)assert.ok(ecart(poste.angleEffectif((i+.24)*PAS,true),i*PAS)<1e-10);
    const ambre=fixes(origine).find(p=>p.nom.endsWith('index-ambre'));assert.ok(ambre.couleur[0]>ambre.couleur[1]&&ambre.couleur[1]>ambre.couleur[2]);
  }
});
test('molette : déterminisme, saisons, vent et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,angle:-.45,crantee:true,graine:'atelier'}),attendu=empreinte(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver']){
      a.creer({angle:2,niveau:1-niveau});assert.equal(empreinte(a.creer({...o,saison,vent:1})),attendu);
      assert.equal(empreinte(b.creer(o)),attendu);
    }
    for(const angle of [null,undefined,NaN,Infinity,-Infinity,'2',{}])assert.equal(empreinte(a.creer({niveau,angle})),empreinte(a.creer({niveau})));
    const p=a.creer(o),q=a.creer(o);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;
    assert.equal(empreinte(q),attendu);assert.equal(empreinte(a.creer(o)),attendu);
  }
});
