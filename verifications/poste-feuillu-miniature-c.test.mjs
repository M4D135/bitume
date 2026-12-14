import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='feuillu-miniature-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,514,-17,0xffffffff,20261214,'chêne',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const module=contexte.BITUME.poste[nom];
  assert.equal(typeof module.creer,'function');
  return {contexte,module,creer:o=>module.creer(o)};
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>=2&&pieces.length<=14);
  const noms=new Set();let compte=0,haut=0,bas=Infinity,rayon=0,lisses=0,feuilles=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    if(p.mat===27)feuilles++;
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);compte+=p.tri.length;
    const aretes=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
    function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,'normale du côté extérieur');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const v of [a,b,c]){haut=Math.max(haut,v[1]);bas=Math.min(bas,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      const k=[a,b,c].map(x=>JSON.stringify(x));
      for(let j=0;j<3;j++){
        const x=k[j],y=k[(j+1)%3],cle=x<y?x+'|'+y:y+'|'+x,sens=x<y?1:-1;
        if(!aretes.has(cle))aretes.set(cle,[]);const es=aretes.get(cle);
        if(es.length)parents[racine(i)]=racine(es[0].i);es.push({i,sens});
      }
    }
    for(const es of aretes.values()){assert.equal(es.length,2,'volume fermé');assert.equal(es[0].sens+es[1].sens,0,'orientation cohérente');}
    for(const [i,t] of p.tri.entries()){
      const r=racine(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const vol=volumes.get(r);
      const [a,b,c]=t.slice(0,3).map(v=>sub(v,vol.o));vol.v+=dot(a,cross(b,c))/6;
    }
    for(const vol of volumes.values())assert.ok(vol.v>0,'volume orienté vers extérieur');
  }
  assert.ok(noms.has('poste-'+nom+'-tronc')&&noms.has('poste-'+nom+'-ramures'));
  assert.ok(Math.abs(bas)<1e-8&&Math.abs(haut-1)<1e-8,'sol à 0, hauteur 1 m');
  assert.ok(rayon<=placement.rayon+1e-8,'encombrement');assert.ok(lisses>0);
  assert.ok(compte<=(niveau===1?150:900),'budget : '+compte);
  if(saison==='hiver')assert.equal(feuilles,0);else assert.ok(feuilles>=3);
  return compte;
}
test('feuillu : autonomie, contrat de placement et taille du module',()=>{
  const {contexte,module}=charger(),p=module.placement;
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|Date|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>0);assert.equal(p.raccord,0);
});
for(const niveau of [0,1])test('feuillu : volumes, normales, cotes, saisons, budget LOD '+niveau,()=>{
  const {creer,module}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,module.placement);
});
test('feuillu : saisons distinctes, automne par défaut, trois masses lointaines',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const o={graine:514,niveau},p=saisons.map(saison=>creer({...o,saison}));
    assert.equal(hash(creer(o)),hash(p[2]));assert.equal(new Set(p.map(hash)).size,4);
    if(niveau===1)assert.equal(p[2].filter(x=>x.mat===27).length,3);
    assert.ok(p[0].some(x=>x.mat===27)&&p[1].some(x=>x.mat===27));
    assert.ok(!p[3].some(x=>x.mat===27));
  }
});
test('feuillu : graines, vent et déterminisme entre VM, sans mutation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,vent:.7,saison:'automne'}),p=a.creer(o),h=hash(p);empreintes.add(h);
      a.creer({graine:999,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
      assert.notEqual(hash(a.creer({...o,vent:-.7})),h);
    }assert.equal(empreintes.size,graines.length);
  }
});
test('feuillu : repli NaN, options absentes et vent borné',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{vent:NaN},{vent:Infinity},{niveau:NaN},{niveau:'1'},{saison:'inconnue'}])assert.equal(hash(creer(o)),h);
  assert.equal(hash(creer({vent:9})),hash(creer({vent:1})));
  assert.ok(creer({niveau:1}).reduce((a,p)=>a+p.tri.length,0)<creer().reduce((a,p)=>a+p.tri.length,0));
});
