import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/bache-vent.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bache-vent.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,11,20261214,-17,0xffffffff,'rafales',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([26,29.125,7.25,1.125]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),
    XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['bache-vent','temoin']);
  const poste=contexte.BITUME.poste['bache-vent'];
  return {placement:poste.placement,creer(options){contexte.options=options;
    try{return vm.runInContext("BITUME.poste['bache-vent'].creer(options)",contexte,{timeout:2000});}
    finally{delete contexte.options;}}};
}
// Vérifie chaque composante fermée par incidence des arêtes et volume signé.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);const voisines=aretes.get(cle);
      if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);voisines.push([i,a<b?1:-1]);}});
  for(const [cle,a] of aretes){assert.equal(a.length,2,piece.nom+' : arête fermée '+cle);assert.equal(a[0][1]+a[1][1],0,piece.nom+' : arête orientée '+cle);}
  const comp=new Map();piece.tri.forEach((tri,i)=>{const id=racine(i);if(!comp.has(id))comp.set(id,{o:tri[0],v:0});
    const c=comp.get(id),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comp.values())assert.ok(c.v>1e-12,piece.nom+' : volume extérieur '+c.v);
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>=5&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-bache-vent-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'bache-vent');assert.ok(matieres.has(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){
      assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' : NaN');
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
        assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8,'rayon de placement');}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale du côté extérieur');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(total<=(niveau===1?350:2600),'budget '+total);assert.ok(lisses>0);
  for(const m of [26,29.125,7.25])assert.ok(mats.has(m),'bois, toile, sandow aux deux niveaux');
  if(niveau===0)assert.ok(mats.has(1.125));
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.69&&max[1]<1.16,'sol et hauteur');
  assert.ok(max[0]-min[0]>1.55&&max[0]-min[0]<1.82,'longueur');
  assert.ok(max[2]-min[2]>.75&&max[2]-min[2]<.99,'largeur');
  return total;
}
const toile=p=>p.find(x=>x.mat===29.125);
const haut=p=>Math.max(...toile(p).tri.flatMap(t=>t.slice(0,3).map(v=>v[1])));
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);

test('bâche : registre autonome, placement et source bornée',()=>{
  const {placement,creer}=charger();assert.equal(placement.recul.length,2);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>2*placement.rayon&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('bâche : géométrie, cotes, volumes et budget LOD '+niveau,()=>{
  const {creer,placement}=charger();const totaux=new Set();
  for(const graine of graines)for(const vent of [0,.45,1])for(const phase of [0,1.9,4.7])
    totaux.add(verifier(creer({graine,niveau,vent,phase}),niveau,placement.rayon));
  assert.equal(totaux.size,1,'coût constant');
});
test('bâche : vent gonfle, phase déforme, bois immobile et quatre saisons invariantes',()=>{
  const {creer}=charger();for(const niveau of [0,1])for(const graine of graines){
    const base={niveau,graine},a=creer({...base,vent:0}),b=creer({...base,vent:1}),c=creer({...base,vent:1,phase:2});
    assert.ok(haut(b)>haut(a)+.15,'gonflement réel');assert.notEqual(hash(toile(b)),hash(toile(c)),'phase réelle');
    const bois=p=>p.filter(x=>x.mat===26);assert.equal(hash(bois(a)),hash(bois(c)),'cagettes statiques');
    assert.equal(hash(toile(b)),hash(toile(creer({...base,vent:1,phase:2*Math.PI}))), 'phase cyclique');
    for(const saison of saisons)assert.equal(hash(creer({...base,vent:1,saison})),hash(b),'objet non végétal');
  }
});
test('bâche : déterminisme inter-VM, options immuables, graines et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){const o=Object.freeze({niveau,graine,vent:.7,phase:1.2});const p=a.creer(o),attendu=hash(p);h.add(attendu);
      a.creer({graine:333,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
      p[0].tri[0][0][0]=123;p[0].couleur[0]=123;assert.equal(hash(a.creer(o)),attendu);}
    assert.equal(h.size,graines.length);}
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer()));
});
test('bâche : options hors domaine, vent borné',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [null,false,0,'toile',undefined,{}])assert.equal(hash(creer(o)),def);
  for(const v of [NaN,Infinity,-Infinity,null,{},'1'])assert.equal(hash(creer({vent:v,phase:v,graine:v=== '1'?undefined:v})),def);
  assert.equal(hash(creer({vent:-3})),def);assert.equal(hash(creer({vent:3})),hash(creer({vent:1})));
  for(const niveau of ['1',-1,2,null,NaN])assert.equal(hash(creer({niveau})),def);
});
