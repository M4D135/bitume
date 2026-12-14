import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pneu-arriere-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'slick arrière',''];
const saisons=['printemps','ete','automne','hiver'];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<=e,`${a} ≠ ${b}`);
function charger() {
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),
    XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    require:interdit('require'),performance:{now:interdit('performance.now')}},
  {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){
    contexte.options=options;
    try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:3000});}
    finally{delete contexte.options;}
  }};
}
// Vérifier chaque composante fermée, y compris les grains indépendants.
function verifierVolumes(piece) {
  const sommets=new Map(), aretes=new Map(), parent=piece.tri.map((_,i)=>i);
  function racine(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      assert.notEqual(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const v=aretes.get(k);
      if(v.length)parent[racine(i)]=racine(v[0].i);
      v.push({i,sens:a<b?1:-1});
    }
  });
  for(const [k,v] of aretes){assert.equal(v.length,2,piece.nom+' arête '+k);assert.equal(v[0].sens+v[1].sens,0);}
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=racine(i);
    if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});
    const c=volumes.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of volumes.values())assert.ok(c.v>0,piece.nom+' volume positif');
  return volumes.size;
}
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces)&&pieces.length===4);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0,rayonInterieur=Infinity,grains=0;
  for(const piece of pieces){
    assert.ok(piece.nom.startsWith('poste-'+nom+'-')&&!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.ok([7.25,18.125].includes(piece.mat));
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(piece.tri.length);total+=piece.tri.length;
    const carcasse=piece.nom.endsWith('-carcasse');
    for(const tri of piece.tri){
      assert.equal(tri.length,6);
      for(const [i,p] of tri.entries()){
        assert.equal(p.length,3);assert.ok(p.every(Number.isFinite));
        if(i>=3)proche(Math.hypot(...p),1,1e-6);
        else{
          for(let a=0;a<3;a++){min[a]=Math.min(min[a],p[a]);max[a]=Math.max(max[a],p[a]);}
          const r=Math.hypot(p[0],p[1]-.34);
          assert.ok(r>=.18-1e-8,'aucun disque ne bouche le talon');
          if(carcasse)rayonInterieur=Math.min(rayonInterieur,r);
        }
      }
      const [a,b,c,na,nb,nc]=tri,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(face,n)/aire>1e-8,'normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
    }
    const n=verifierVolumes(piece);
    if(carcasse)assert.equal(n,1,'carcasse annulaire continue');else grains+=n;
  }
  assert.ok(total<=(niveau===0?5500:900));
  assert.equal(total,niveau===0?5472:896);
  assert.equal(grains,niveau===0?204:16);
  assert.ok(lisses>total/2);
  proche(rayonInterieur,.18);
  [-.34,0,-.22].forEach((v,i)=>proche(min[i],v));
  [.34,.68,.22].forEach((v,i)=>proche(max[i],v));
}

test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;
  assert.deepEqual(Array.from(p.recul),[0,0]);assert.ok(p.pas>=.68&&p.rayon>=.34);
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, indépendance entre VM et graines',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines){
      const options=Object.freeze({graine,niveau}),h=hash(a.creer(options));empreintes.add(h);
      a.creer({graine:'intercalée',niveau:1-niveau});
      assert.equal(hash(a.creer(options)),h);assert.equal(hash(b.creer(options)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...options,saison,vent:.9})),h);
    }
    assert.equal(empreintes.size,graines.length);
  }
});
test('options invalides et niveaux : repli stable, tableaux non partagés',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const options of [null,false,0,'slick',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:2},{niveau:'1'}])assert.equal(hash(creer(options)),h);
  for(const niveau of [0,1]){
    const options={graine:46,niveau};const a=creer(options),b=creer(options),attendu=hash(b);
    a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;
    assert.equal(hash(b),attendu);assert.equal(hash(creer(options)),attendu);
  }
});
