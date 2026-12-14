import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='faisceau-cables';
const source=readFileSync(new URL('../src/poste/faisceau-cables.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/faisceau-cables.js'});
const graines=[0,1,194,20261214,-17,0x7fffffff,0xffffffff,'atelier','faisceau',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([7.375,7.25,17,29.125]);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),
    XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin); assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:contexte.BITUME.poste[nom],creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext("BITUME.poste['faisceau-cables'].creer(optionsDeTest)",contexte,{timeout:2000});}
    finally{delete contexte.optionsDeTest;}
  }};
}
// Vérifier chaque composante fermée, sens des arêtes et volume signé.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]); e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){
    assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');
  }
  const vs=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!vs.has(k))vs.set(k,{o:tri[0],v:0});
    const x=vs.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,x.o));x.v+=dot(a,cross(b,c))/6;
  });
  for(const x of vs.values())assert.ok(x.v>0,piece.nom+' volume extérieur');
  return vs.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  const comp=new Map();
  for(const p of pieces){
    assert.match(p.nom,/^poste-faisceau-cables-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' normale unitaire');});
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' face non dégénérée');
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    comp.set(p.nom.slice('poste-faisceau-cables-'.length),volumes(p));
  }
  assert.ok(total<=(niveau===0?1800:220));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9&&max[1]<.35);assert.ok(max[0]-min[0]>1.78&&max[0]-min[0]<2.10);
  assert.ok(max[2]-min[2]>.23&&max[2]-min[2]<.85);
  assert.equal(comp.get('derivations-capteurs'),3);assert.equal(comp.get('connecteurs'),3);
  assert.equal(comp.get('colliers-serres'),niveau===0?4:2);
  if(niveau===0){assert.equal(comp.get('film-gras'),3);assert.equal(comp.get('fibres-tresse-a'),16);assert.equal(comp.get('fibres-tresse-b'),16);}
  // Reconstituer les anneaux de la gaine, mesurer la longueur curviligne
  // et le rayon réel de la section, indépendamment de la pose.
  const g=pieces.find(p=>p.nom==='poste-faisceau-cables-gaine-tressee'),n=niveau===0?10:5,r=niveau===0?32:6;
  const centres=[];
  for(let k=0;k<r;k++){
    const anneau=Array.from({length:n},(_,j)=>k<r-1?g.tri[2*(k*n+j)][0]:g.tri[2*((k-1)*n+j)][2]);
    const c=[0,1,2].map(i=>anneau.reduce((s,p)=>s+p[i],0)/n);centres.push(c);
    for(const p of anneau){const rayon=Math.hypot(...sub(p,c));assert.ok(rayon>.0135&&rayon<.0165,'rayon nominal 15 mm');}
  }
  const longueur=centres.slice(1).reduce((s,c,i)=>s+Math.hypot(...sub(c,centres[i])),0);
  assert.ok(longueur>1.96&&longueur<2.01,'ligne médiane de 2 m : '+longueur);
  return total;
}
test('module autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=1);
  assert.ok(poste.placement.pas>2);assert.equal(poste.placement.recul.length,2);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random\b/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons et vent sans effet sur une pièce mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine}),h=empreinte(a.creer(o));
    a.creer({graine:999,niveau:1-niveau});assert.equal(empreinte(b.creer(o)),h);
    for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);
  }
});
test('replis invalides, variété des graines et indépendance des tableaux',()=>{
  const {creer}=charger(),def=empreinte(creer());
  for(const o of [undefined,null,0,false,'',{}])assert.equal(empreinte(creer(o)),def);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(creer({graine})),def);
  for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(empreinte(creer({niveau})),def);
  for(const niveau of [0,1]){
    assert.equal(new Set(graines.map(graine=>empreinte(creer({graine,niveau})))).size,graines.length);
    const a=creer({niveau}),b=creer({niveau}),h=empreinte(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(empreinte(b),h);assert.equal(empreinte(creer({niveau})),h);
  }
});
