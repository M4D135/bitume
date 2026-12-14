import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='poste-commissaire-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'commissaire','bois grisé',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,17,18.125,23,26]);
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),
    XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie la fermeture et l'orientation de chaque composante, indépendamment
// des normales de ses sommets. Les plis d'une même pièce sont autorisés.
function verifierVolumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const v=aretes.get(cle);if(v.length)parents[racine(i)]=racine(v[0].i);v.push({i,sens:a<b?1:-1});
    }
  });
  for(const [cle,v] of aretes){assert.equal(v.length,2,piece.nom+' : arête fermée '+cle);assert.equal(v[0].sens+v[1].sens,0,piece.nom+' : arête orientée');}
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{const id=racine(i);if(!volumes.has(id))volumes.set(id,{origine:tri[0],v:0});
    const volume=volumes.get(id),[a,b,c]=tri.slice(0,3).map(p=>sub(p,volume.origine));volume.v+=dot(a,cross(b,c))/6;});
  for(const volume of volumes.values())assert.ok(volume.v>0,piece.nom+' : volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const marches=[false,false,false,false];let nb=0,lisses=0;
  for(const piece of pieces){
    assert.match(piece.nom,/^poste-poste-commissaire-d-.+$/);assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.ok(matieres.has(piece.mat));mats.add(piece.mat);
    assert.ok(piece.couleur.length===3&&piece.couleur.every(c=>Number.isFinite(c)&&c>=0&&c<=1));
    assert.ok(piece.tri.length>0);nb+=piece.tri.length;
    for(const t of piece.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.ok(t[j].length===3&&t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-8);
      }
      const [a,b,c,na,nb0,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,piece.nom+' : triangle dégénéré');
      for(const n of [na,nb0,nc])assert.ok(dot(f,n)/aire>1e-8,piece.nom+' : normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb0[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      if(piece.mat===26&&f[1]>0)for(let j=0;j<4;j++){
        const x=.25+j*.1875,y=.72-j*.18;
        if(t.slice(0,3).every(p=>Math.abs(p[1]-y)<1e-8&&p[0]>=x-1e-8&&p[0]<=x+.1875+1e-8&&Math.abs(p[2])<=.396))marches[j]=true;
      }
    }
    verifierVolumes(piece);
  }
  assert.ok(nb<=(niveau===0?4500:700));assert.ok(mats.has(26)&&mats.has(17)&&mats.has(23));
  if(niveau===0)assert.ok(lisses>0,'chanfreins à normales interpolées');
  for(let i=0;i<3;i++){assert.ok(Math.abs(min[i]-[-1,0,-1][i])<1e-8);assert.ok(Math.abs(max[i]-[1,2.6,1][i])<1e-8);}
  assert.ok(marches.every(Boolean),'quatre surfaces de marche distinctes');
  return nb;
}
test('module autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const {recul,pas,souplesse,rayon,raccord}=poste.placement;
  assert.ok(recul.length===2&&recul[0]>=0&&recul[1]>=recul[0]);assert.ok(pas>0&&rayon>=Math.SQRT2&&souplesse===0&&raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require)\b/);
  assert.equal(empreinte(creer()),empreinte(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, marches et budget LOD '+niveau,()=>{
  const {creer}=charger();const nombres=new Set(graines.map(graine=>verifier(creer({graine,niveau}),niveau)));
  assert.deepEqual([...nombres],[niveau===0?4412:516]);
});
test('déterminisme, saisons et paramètres hors domaine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,46,-17,'bois grisé']){
    const o=Object.freeze({graine,niveau}),attendu=empreinte(a.creer(o));
    for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:7})),attendu,'construction non végétale et rigide');
    a.creer({graine:999,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),attendu);assert.equal(empreinte(b.creer(o)),attendu);
  }
  const defaut=empreinte(a.creer());
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),defaut);
  for(const niveau of [undefined,null,NaN,-1,2,'1'])assert.equal(empreinte(a.creer({niveau})),defaut);
  for(const niveau of [0,1])assert.ok(new Set(graines.map(graine=>empreinte(a.creer({graine,niveau})))).size>1);
});
test('créations indépendantes sans tableaux partagés entre appels',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),attendu=empreinte(b);
    a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;
    assert.equal(empreinte(b),attendu);assert.equal(empreinte(creer({niveau})),attendu);
  }
});
