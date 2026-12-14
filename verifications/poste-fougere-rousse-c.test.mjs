import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='fougere-rousse-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,459,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const verts=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!verts.has(k))verts.set(k,verts.size);return verts.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const components=new Map();
  piece.tri.forEach((tri,i)=>{const k=root(i);if(!components.has(k))components.set(k,{p:tri[0],v:0});const c=components.get(k);const [a,b,d]=tri.slice(0,3).map(v=>sub(v,c.p));c.v+=dot(a,cross(b,d))/6;});
  for(const c of components.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return components.size;
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(Array.isArray(pieces)&&pieces.length>=3&&pieces.length<=14);
  let total=0,lisses=0,frondes=0,min=Infinity,max=-Infinity,rayon=0;
  const noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-rachis'))frondes=n;
  }
  assert.equal(frondes,10);assert.ok(lisses>0);
  assert.ok(total<=(niveau===0?2400:350));
  assert.ok(Math.abs(min)<1e-8,'pieds au sol');
  assert.ok(max>(saison==='hiver'?.44:.62)&&max<=.84,'hauteur de la touffe '+max);
  assert.ok(rayon<=placement.rayon,'rayon '+rayon);
  return total;
}
test('module autonome, placement et valeurs par défaut',()=>{
  const {poste,creer}=charger();const p=poste.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
  const def=hash(creer());for(const o of [undefined,null,false,0,{}, {graine:NaN},{graine:Infinity},{saison:'inconnue'},{niveau:'1'},{vent:NaN}])assert.equal(hash(creer(o)),def);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const saison of saisons)for(const graine of graines){
    const total=verifier(creer({graine,niveau,saison}),niveau,saison,poste.placement);
    if(saison!=='hiver')assert.equal(total,niveau===0?2360:340);
  }
  for(const vent of [-1,1])verifier(creer({graine:459,niveau,vent}),niveau,'automne',poste.placement);
});
test('saisons : vert au cœur, cuivre aux pointes, hiver plus dégarni',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const options={graine:459,niveau},p=saisons.map(saison=>creer({...options,saison}));
    assert.equal(new Set(p.map(hash)).size,4);
    const coeur=p[2].find(x=>x.nom.endsWith('-coeur')),cuivre=p[2].find(x=>x.nom.endsWith('-cuivre'));
    assert.ok(coeur.couleur[1]>coeur.couleur[0]&&cuivre.couleur[0]>cuivre.couleur[1]);
    assert.ok(p[3].reduce((s,p)=>s+p.tri.length,0)<p[2].reduce((s,p)=>s+p.tri.length,0));
  }
});
test('déterminisme, graines distinctes, LOD distincts et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const signatures=[];
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);signatures.push(h);a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(new Set(signatures).size,graines.length);
  }
  assert.notEqual(hash(a.creer({niveau:0})),hash(a.creer({niveau:1})));
});
