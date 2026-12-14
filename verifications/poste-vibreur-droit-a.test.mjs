import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='vibreur-droit-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bitume','',...Array.from({length:20},(_,i)=>i*8191+37)];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {api:ctx.BITUME.poste[nom],creer(options){ctx.options=options;return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}};
}
function verifierVolumes(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  piece.tri.forEach((tri,i)=>{
    const p=tri.slice(0,3).map(v=>JSON.stringify(v));
    for(let j=0;j<3;j++){
      const a=p[j],b=p[(j+1)%3],cle=a<b?a+'|'+b:b+'|'+a,sens=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);
      const voisin=aretes.get(cle);if(voisin.length)parents[racine(i)]=racine(voisin[0][0]);voisin.push([i,sens]);
    }
  });
  for(const voisin of aretes.values()){assert.equal(voisin.length,2,piece.nom+' : arête fermée');assert.equal(voisin[0][1]+voisin[1][1],0,piece.nom+' : arête orientée');}
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{const id=racine(i);if(!volumes.has(id))volumes.set(id,{o:tri[0],v:0});const e=volumes.get(id),[a,b,c]=tri.slice(0,3).map(p=>sub(p,e.o));e.v+=dot(a,cross(b,c))/6;});
  for(const e of volumes.values())assert.ok(e.v>0,piece.nom+' : volume extérieur positif');
  return volumes.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let nb=0,lisses=0,blocs=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const cotes={route:[],exterieur:[]};
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,7.25,18.125,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3)){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        if(/-(rouge|rougePale|blanc|blancPatine)$/.test(p.nom)){
          if(v[2]===-.420)cotes.route.push(v[1]);if(v[2]===.420)cotes.exterieur.push(v[1]);
        }
      }
    }
    const volumes=verifierVolumes(p);if(/-(rouge|rougePale|blanc|blancPatine)$/.test(p.nom))blocs+=volumes;
  }
  assert.equal(blocs,6);assert.ok(lisses>0);assert.ok(nb<=(niveau===0?3500:500));
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8);
  assert.ok(Math.abs(min[2]+.45)<1e-8&&Math.abs(max[2]-.45)<1e-8);
  assert.equal(min[1],0);assert.ok(max[1]>.09&&max[1]<.12);
  assert.ok(Math.min(...cotes.exterieur)-Math.max(...cotes.route)>.04,'pente vers la route');
  assert.ok(Math.max(...cotes.route)-Math.min(...cotes.route)>.012,'dents basses conservées');
  // Les six blocs alternent, et le module suivant se raccorde sans changement de phase.
  for(let i=0;i<6;i++){
    const x=-2+(i+.5)*4/6;
    const teintes=pieces.filter(p=>/-(rouge|rougePale|blanc|blancPatine)$/.test(p.nom)&&p.tri.some(t=>t.slice(0,3).some(v=>Math.abs(v[0]-x)<.30)));
    assert.equal(teintes.length,1);assert.match(teintes[0].nom,i%2?/-blanc/:/-rouge/);
  }
  return nb;
}
test('module autonome, taille et placement raccordable',()=>{
  const {api,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(api.placement.raccord,4);assert.equal(api.placement.pas,4);assert.equal(api.placement.souplesse,0);assert.ok(api.placement.rayon>=2);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, graines, saisons neutres, options invalides et LOD',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,46,-17,'bitume']){
    const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    assert.notEqual(hash(a.creer({...o,graine:47})),ref);
  }
  const def=hash(a.creer());for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),def);
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
test('pas de partage mutable entre créations',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
