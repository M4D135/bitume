import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='enrobe-relief-b';
const source=readFileSync(new URL('../src/poste/enrobe-relief-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/enrobe-relief-b.js'});
const graines=[0,1,384,20261214,-17,0x7fffffff,0xffffffff,'asphalte','enrobé','',...Array.from({length:24},(_,i)=>Math.imul(i+1,0x9e3779b1))];
const empreinte=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=n=>()=>{throw Error('Interdit : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste[nom],creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['enrobe-relief-b'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérification des arêtes orientées et du volume signé de chaque composante.
function volumes(piece){
  const p=[],ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function id(v){const k=JSON.stringify(v);if(!ids.has(k)){ids.set(k,p.length);p.push(v);}return ids.get(k);}
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const fs=piece.tri.map((t,i)=>{
    const f=t.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=f[k],b=f[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(key))edges.set(key,[]);
      const list=edges.get(key);if(list.length)parents[root(i)]=root(list[0][0]);list.push([i,sens]);
    }
    return f;
  });
  for(const list of edges.values()){
    assert.equal(list.length,2,piece.nom+' : arête fermée');assert.equal(list[0][1]+list[1][1],0,piece.nom+' : arête orientée');
  }
  const comps=new Map();
  fs.forEach((f,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{points:new Set(),origine:p[f[0]],v:0});
    const c=comps.get(k);f.forEach(j=>c.points.add(j));const [a,b,d]=f.map(j=>sub(p[j],c.origine));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume signé '+c.v);
  return [...comps.values()].map(c=>[...c.points].map(i=>p[i]));
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let grains=0, lisses=0, joints=0, fissures=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-enrobe-relief-b-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),l=Math.hypot(...n);assert.ok(l>1e-12,p.nom+' : aire');
      for(let j=0;j<3;j++){
        const v=t[j],nn=t[j+3];assert.ok(Math.abs(Math.hypot(...nn)-1)<1e-6);assert.ok(dot(nn,n)/l>1e-8,p.nom+' : normale extérieure');
        for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        if(p.nom.endsWith('-liant')&&(Math.abs(v[0])===1||Math.abs(v[2])===1)){
          assert.ok(v[1]===0||v[1]===.014,'bord continu à y=.014');
          if(n[1]>0){assert.equal(nn[1],1);joints++;}
        }
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    const composantes=volumes(p);
    if(p.nom.endsWith('-liant'))assert.equal(composantes.length,1);
    if(p.nom.endsWith('-fissures')){assert.equal(composantes.length,2);fissures+=composantes.length;}
    if(p.mat===23)for(const c of composantes){
      let d=0;for(const a of c)for(const b of c)d=Math.max(d,Math.hypot(a[0]-b[0],a[2]-b[2]));
      assert.ok(d>=.008-1e-9&&d<=.014+1e-9,'diamètre granulat : '+d);grains++;
    }
  }
  assert.equal(fissures,2);assert.ok(grains>=(niveau===0?450:25));assert.ok(lisses>0&&joints>0);
  assert.ok(compter(pieces)<=(niveau===0?5000:700));
  assert.deepEqual(min,[-1,0,-1]);assert.equal(max[0],1);assert.equal(max[2],1);assert.ok(max[1]>.014&&max[1]<.023);
}
test('registre autonome, taille et placement raccordable dans les deux axes',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(poste.placement.pas,2);assert.equal(poste.placement.raccord,2);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.rayon,Math.SQRT2);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, joints, volumes, granulats et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons minérales et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const options=Object.freeze({graine:384,niveau}), p=a.creer(options),h=empreinte(p);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...options,saison,vent:.9})),h);
    assert.equal(empreinte(b.creer(options)),h);assert.notEqual(empreinte(a.creer({...options,graine:385})),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(empreinte(a.creer(options)),h);
  }
  for(const o of [undefined,null,false,0,{}, {graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(empreinte(a.creer(o)),empreinte(a.creer()));
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer()));
});
