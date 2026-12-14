import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='branche-tombee-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,468,-17,0x7fffffff,0xffffffff,20261214,'chêne',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// La lèvre et le bois clair appartiennent à des matières distinctes mais
// partagent les mêmes arêtes. Vérifier la fermeture sur leur union.
function verifierVolumes(pieces){
  const pts=new Map(),edges=new Map(),tri=pieces.flatMap(p=>p.tri),parent=tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),dir=x<y?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,dir]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,'arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,'arête orientée '+k);}
  const v=new Map();tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-branche-tombee-c-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){
      const a=t[j];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite),'NaN ou infini');
      if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[k]);max[k]=Math.max(max[k],a[k]);}
      else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6,'normale unitaire');
    }
    const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-12,'triangle dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale côté extérieur');
    if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }
  }
  assert.ok(lisses>0);assert.ok(noms.has('poste-'+nom+'-aubier'));assert.ok(pieces.some(p=>p.mat===27));
  assert.ok(compter(pieces)<=(niveau===0?1800:300));
  assert.ok(Math.abs(min[0]+1.2)<1e-8&&Math.abs(max[0]-1.2)<1e-8,'longueur 2,40 m');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.22&&max[1]<.55,'au sol, hauteur plausible');
  assert.ok(min[2]>-.75&&max[2]<.75&&max[2]-min[2]>.85,'envergure latérale');
  assert.ok(pieces.flatMap(p=>p.tri).every(t=>t.slice(0,3).every(v=>Math.hypot(v[0],v[2])<=1.35)),'rayon de placement');
  verifierVolumes(pieces);
}
test('registre autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]&&placement.pas>0&&placement.rayon>=1.2&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons et budget du niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.65}),niveau);
});
test('déterminisme, graines, options et saisons',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const signatures=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=empreinte(p);signatures.add(h);a.creer({graine:'interruption',niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);p[0].couleur[0]=1;assert.equal(empreinte(a.creer(o)),h);}
    assert.equal(signatures.size,graines.length);const saisonsH=saisons.map(saison=>empreinte(a.creer({graine:468,niveau,saison})));assert.equal(new Set(saisonsH).size,4);
    assert.equal(empreinte(a.creer({niveau})),empreinte(a.creer({niveau,saison:'automne'})));
    const hiver=a.creer({niveau,saison:'hiver'}),automne=a.creer({niveau,saison:'automne'});assert.ok(compter(hiver)<compter(automne));assert.notEqual(empreinte(a.creer({niveau,vent:-1})),empreinte(a.creer({niveau,vent:1})));
  }
  const defaut=empreinte(a.creer());for(const o of [undefined,null,{},false,0,{graine:NaN,saison:'inconnue',niveau:NaN,vent:Infinity}])assert.equal(empreinte(a.creer(o)),defaut);
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
