import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='volant-trois-branches-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,401,20261214,-17,0xffffffff,'cuir',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:5000});}finally{delete ctx.options;}}};
}
// Vérifie chaque arête et chaque composante fermée; Euler distingue les vrais
// perçages traversants des disques peints et le tore d'un volume plein.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=[],faces=[];
  const id=p=>{const key=JSON.stringify(p);if(!ids.has(key)){ids.set(key,ids.size);parents.push(parents.length);}return ids.get(key);};
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const tri of piece.tri){
    const v=tri.slice(0,3).map(id);faces.push(v);
    for(let i=0;i<3;i++){const a=v[i],b=v[(i+1)%3];parents[root(a)]=root(b);const key=Math.min(a,b)+','+Math.max(a,b);const e=edges.get(key)||{a,b,n:0,s:0};e.n++;e.s+=a<b?1:-1;edges.set(key,e);}
  }
  const comp=new Map(), get=i=>{const r=root(i);if(!comp.has(r))comp.set(r,{v:0,e:0,f:0,volume:0});return comp.get(r);};
  for(let i=0;i<parents.length;i++)get(i).v++;
  for(const e of edges.values()){assert.equal(e.n,2,piece.nom+' : arête fermée');assert.equal(e.s,0,piece.nom+' : orientation');get(e.a).e++;}
  faces.forEach((v,i)=>{const c=get(v[0]),t=piece.tri[i];c.f++;c.volume+=dot(t[0],cross(t[1],t[2]))/6;});
  for(const c of comp.values())assert.ok(c.volume>0,piece.nom+' : volume extérieur');
  return [...comp.values()].map(c=>c.v-c.e+c.f).sort();
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=5);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([28,29.125,1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');for(const normal of t.slice(3))assert.ok(dot(normal,face)/aire>1e-8,p.nom+' : normale extérieure');if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const e=volumes(p);
    if(p.nom.endsWith('-branches-percees'))assert.deepEqual(e,[0,0,0]);
    if(p.nom.endsWith('-cuir')&&!p.nom.endsWith('-joint-cuir'))assert.deepEqual(e,[0]);
    if(p.nom.endsWith('-six-vis'))assert.deepEqual(e,[2,2,2,2,2,2]);
  }
  for(const suffix of ['cuir','branches-percees','flasque','moyeu-bombe','six-vis'])assert.ok(noms.has('poste-'+nom+'-'+suffix));
  if(niveau===0)for(const suffix of ['joint-cuir','couture'])assert.ok(noms.has('poste-'+nom+'-'+suffix));
  assert.ok(n<=(niveau===0?6000:900),'budget : '+n);assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9&&Math.abs(max[1]-.30)<1e-9,'diamètre vertical et sol');
  assert.ok(Math.abs(max[2]-min[2]-.30)<.003,'diamètre latéral');assert.ok(max[0]-min[0]<.06,'épaisseur');
  return n;
}
test('registre isolé, placement, taille et autonomie',()=>{
  const a=charger(),p=a.placement;assert.deepEqual(JSON.parse(JSON.stringify(p)),{recul:[0,0],pas:.30,souplesse:0,rayon:.15,raccord:0});
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|import|export)\b|Math\s*\.\s*random/);assert.equal(hash(a.creer()),hash(a.creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité, indépendance entre VM et saisons',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const v=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),v);assert.equal(hash(b.creer(o)),v);hashes.add(v);}assert.equal(hashes.size,graines.length);const base=hash(a.creer({niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({niveau,saison,vent:1})),base,'pièce inerte');}
});
test('entrées hors domaine et absence de partage mutable',()=>{
  const a=charger(),base=hash(a.creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),base);for(const niveau of [null,NaN,Infinity,'1',2])assert.equal(hash(a.creer({niveau})),base);for(const o of [null,false,0,''])assert.equal(hash(a.creer(o)),base);
  for(const niveau of [0,1]){const p=a.creer({niveau}),q=a.creer({niveau}),h=hash(q);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer({niveau})),h);}
});
