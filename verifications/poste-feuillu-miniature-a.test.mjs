import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='feuillu-miniature-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'maquette 02','feuillu',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie la fermeture et le volume signé de chaque houppe ou rameau indépendant.
function verifierVolumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((t,i)=>{const ids=t.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);const voisines=aretes.get(k);
    if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);voisines.push([i,sens]);
  }});
  for(const a of aretes.values()){assert.equal(a.length,2,piece.nom+' : arête fermée');assert.equal(a[0][1]+a[1][1],0,piece.nom+' : orientation cohérente');}
  const volumes=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const vol=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,vol.o));vol.v+=dot(a,cross(b,c))/6;});
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,h=0,sol=Infinity,rayon=0,lisses=0;
  const noms=new Set();let feuillage=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-feuillu-miniature-a-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;if(p.mat===27)feuillage+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){h=Math.max(h,v[1]);sol=Math.min(sol,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.ok(lisses>0);assert.ok(Math.abs(sol)<1e-8);assert.ok(rayon<=placement.rayon+1e-8);
  assert.ok(total<=(niveau===1?150:900));
  if(saison==='hiver'){assert.equal(feuillage,0);assert.ok(h>.85&&h<1.04);}else{assert.ok(feuillage>0);assert.ok(Math.abs(h-1)<1e-8);assert.equal(total,niveau===1?148:882);}
  return total;
}
test('module autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0);assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer,placement}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,placement);
});
test('saisons : palette changeante, défeuillaison hivernale, baisse réelle du LOD',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:46,niveau,saison}));assert.equal(new Set(p.map(hash)).size,4);
    const couleurs=p.slice(0,3).map(a=>hash(a.filter(x=>x.mat===27).map(x=>x.couleur)));assert.equal(new Set(couleurs).size,3);
    assert.ok(p[3].every(x=>x.mat===26));
  }
  for(const saison of saisons)assert.ok(creer({niveau:1,saison}).reduce((a,p)=>a+p.tri.length,0)<creer({niveau:0,saison}).reduce((a,p)=>a+p.tri.length,0));
});
test('déterminisme, graines, vent et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const uniques=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const attendu=hash(a.creer(o));a.creer({graine:123,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);uniques.add(attendu);}assert.equal(uniques.size,graines.length);
    assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));
  }
  for(const o of [null,false,NaN,'arbre',{},undefined,{graine:NaN,saison:'invalide',vent:Infinity,niveau:'1'},{graine:Infinity,saison:null,vent:NaN}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('aucun partage de données mutables entre créations',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
