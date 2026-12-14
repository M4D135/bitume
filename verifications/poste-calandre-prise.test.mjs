import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/calandre-prise.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/calandre-prise.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,46,-17,0xffffffff,'fusée',''];
const saisons=['printemps','ete','automne','hiver'];
const groupes=['calandre-prise-centre','calandre-prise-gauche','calandre-prise-droite'];
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste['calandre-prise'],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['calandre-prise'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function topologie(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  }
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume positif');
  return {composantes:volumes.size,chi:ids.size-edges.size+piece.tri.length};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces));assert.equal(pieces.length,niveau?6:9);assert.ok(pieces.length<=14);
  assert.deepEqual([...new Set(pieces.map(p=>p.groupe))].sort(),groupes.slice().sort());
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-calandre-prise-(centre|gauche|droite)-(carbone|inox|fixations)$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.mat,p.nom.endsWith('carbone')?7.125:p.nom.endsWith('inox')?1.125:1.25);
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        assert.ok(t[i].length===3&&t[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[i][k]);hi[k]=Math.max(hi[k],t[i][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' : aire');
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    const {composantes,chi}=topologie(p);
    if(p.nom.endsWith('inox')){const trous=niveau?3:p.groupe.endsWith('centre')?21:24;assert.equal(composantes,1);assert.equal(chi,2-2*trous,p.nom+' : vrais trous traversants');}
    else if(p.nom.endsWith('carbone')){assert.equal(composantes,1);assert.equal(chi,0);}
    else{assert.equal(composantes,2);assert.equal(chi,4);}
  }
  assert.equal(total,niveau?600:4908);assert.ok(total<=(niveau?600:5200));assert.ok(lisses>0);
  assert.ok(lo[0]>=-.31&&hi[0]<=.21);assert.ok(Math.abs(lo[1])<1e-9);assert.ok(Math.abs(hi[1]-.245)<1e-9);
  assert.ok(lo[2]>=-.575&&hi[2]<=.575&&Math.abs(lo[2]+hi[2])<1e-9);
  assert.ok(hi[0]-lo[0]>.46&&hi[2]-lo[2]>1.12);
  return total;
}
test('calandre : registre isolé, placement, taille et autonomie',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['calandre-prise','temoin']);
  const p=poste.placement;assert.ok(p.recul.length===2&&p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.575);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|import|export|XMLHttpRequest)\b|Math\s*\.\s*random/);verifier(creer(),0);
});
for(const niveau of [0,1])test('calandre : maillage, normales, cotes, alvéoles et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('calandre : déterminisme inter-VM, options invalides et saisons neutres',()=>{
  const a=charger(),b=charger(),def=hash(a.creer());for(const o of [undefined,null,0,false,'calandre',{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),def);
  for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine}),h=hash(a.creer(o));a.creer({niveau:1-niveau,graine:'autre'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('calandre : aucune donnée mutable partagée entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
