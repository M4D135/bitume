import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/barriere-bois.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/barriere-bois.js'});
const graines=[0,1,102,20261214,-17,0x7fffffff,0xffffffff,'foret','chêne',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),WebSocket:interdit('WebSocket'),XMLHttpRequest:interdit('XMLHttpRequest'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste['barriere-bois'];
  assert.equal(typeof poste.creer,'function');
  return {c,poste,creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['barriere-bois'].creer(options)",c,{timeout:3000});}finally{delete c.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête non fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation incohérente');}
  const vs=new Map();piece.tri.forEach((tr,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:tr[0],v:0});const q=vs.get(k),[a,b,c]=tr.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,piece.nom+' : volume sortant '+q.v);
}
function verifier(p,niveau){
  assert.ok(p.length>0&&p.length<=14);assert.equal(new Set(p.map(v=>v.nom)).size,p.length);
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],lisse=0;
  for(const piece of p){
    assert.match(piece.nom,/^poste-barriere-bois-/);assert.equal(piece.groupe,'barriere-bois');
    assert.ok([26,27].includes(piece.mat));assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(piece.tri.length);
    for(const tr of piece.tri){
      assert.equal(tr.length,6);for(let i=0;i<6;i++){
        assert.equal(tr[i].length,3);assert.ok(tr[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],tr[i][k]);max[k]=Math.max(max[k],tr[i][k]);}
        else assert.ok(Math.abs(Math.hypot(...tr[i])-1)<1e-6);
      }
      const [a,b,c,na,nb,nc]=tr,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,piece.nom+' : triangle dégénéré');for(const normal of [na,nb,nc])assert.ok(dot(f,normal)/area>1e-8,piece.nom+' : normale inversée');
      if(Math.hypot(...sub(na,nb))>1e-5)lisse++;
    }
    volumes(piece);
  }
  assert.ok(lisse>0);assert.ok(compter(p)<=(niveau?350:3200));assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);
  assert.ok(max[1]>1.1&&max[1]<1.24);assert.ok(min[2]>=-.24&&max[2]<=.22);assert.ok(p.some(x=>x.mat===27));
}
function extremite(p,x){const s=new Set();for(const q of p.filter(q=>q.nom.includes('rondins')))for(const t of q.tri)for(const v of t.slice(0,3))if(v[0]===x)s.add(JSON.stringify(v.slice(1)));return [...s].sort();}
test('registre autonome, taille et placement raccordable',()=>{
  const {c,poste}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['barriere-bois','temoin']);assert.ok(Buffer.byteLength(source)<=14000);
  const p=poste.placement;assert.equal(p.raccord,4);assert.equal(p.pas,4);assert.equal(p.souplesse,0);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.rayon>=2);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);});
test('raccord de 4 m identique entre graines, niveaux et saisons',()=>{
  const {creer}=charger(),e=extremite(creer(),2);assert.equal(e.length,22);
  for(const niveau of [0,1])for(const graine of graines)for(const saison of saisons){const p=creer({graine,niveau,saison});assert.deepEqual(extremite(p,-2),e);assert.deepEqual(extremite(p,2),e);}
});
test('déterminisme, saisons et repli pour entrées invalides',()=>{
  const a=charger(),b=charger();const def=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'},{saison:'inconnue'},{vent:NaN}])assert.equal(hash(a.creer(o)),def);
  for(const niveau of [0,1]){const variations=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);variations.add(h);}assert.equal(variations.size,graines.length);
    const p=saisons.map(saison=>a.creer({graine:102,niveau,saison}));assert.equal(new Set(p.map(hash)).size,4);assert.equal(new Set(p.map(x=>hash(x.map(q=>q.tri)))).size,1);
  }
});
test('LOD réduit et aucune donnée mutable partagée',()=>{
  const {creer}=charger();for(const graine of graines){const a=creer({graine}),b=creer({graine,niveau:1});assert.ok(compter(b)<compter(a));const h=hash(a);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(creer({graine})),h);}
});
