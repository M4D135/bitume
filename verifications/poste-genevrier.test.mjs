import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/genevrier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/genevrier.js'});
const graines=[0,1,36,-17,0xffffffff,'garrigue',''];
const saisons=['printemps','ete','automne','hiver'];
const variantes=['colonne','etale'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),document:undefined,window:undefined,performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.equal(c.BITUME.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['genevrier','temoin']);assert.equal(c.BITUME.poste.temoin,temoin);
  return {poste:c.BITUME.poste.genevrier,creer(options){c.options=options;try{return vm.runInContext('BITUME.poste.genevrier.creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(piece){
  const indices=new Map(), aretes=new Map(), parents=piece.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!indices.has(k))indices.set(k,indices.size);return indices.get(k);}
  piece.tri.forEach((tri,i)=>{const ids=tri.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);const v=aretes.get(k);if(v.length)parents[racine(i)]=racine(v[0].i);v.push({i,sens});
  }});
  for(const [k,v] of aretes){assert.equal(v.length,2,piece.nom+' : arête fermée '+k);assert.equal(v[0].sens+v[1].sens,0,piece.nom+' : orientation '+k);}
  const comps=new Map();piece.tri.forEach((tri,i)=>{const id=racine(i);if(!comps.has(id))comps.set(id,{origine:tri[0],v:0});const comp=comps.get(id);const [a,b,c]=tri.slice(0,3).map(p=>sub(p,comp.origine));comp.v+=dot(a,cross(b,c))/6;});
  for(const {v} of comps.values())assert.ok(v>0,piece.nom+' : volume orienté vers extérieur');
}
function verifier(pieces,niveau,variante,rayon){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=5);
  const noms=new Set();let triangles=0,lisses=0,minY=Infinity,maxY=-Infinity,r=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-genevrier-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'genevrier');assert.ok([26,27].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);triangles+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' : face non dégénérée');
      for(let i=0;i<3;i++){const [x,y,z]=t[i];minY=Math.min(minY,y);maxY=Math.max(maxY,y);r=Math.max(r,Math.hypot(x,z));}
      for(let i=3;i<6;i++){assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);assert.ok(dot(n,t[i])/a>0,p.nom+' : normale extérieure');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-6))lisses++;
    }
    volumes(p);
  }
  assert.ok(noms.has('poste-genevrier-tronc')&&noms.has('poste-genevrier-aiguilles-0'));
  assert.ok([...noms].some(n=>n.includes('baies-')||n.includes('cones-pollen')));
  assert.ok(lisses>0);assert.ok(Math.abs(minY)<1e-8&&Math.abs(maxY-2.5)<.01,'hauteur '+minY+'/'+maxY);
  assert.ok(r<=rayon+1e-6,'rayon '+r);
  assert.ok(variante==='colonne'?r<1.01:r>.95,'port '+variante+' : rayon '+r);
  assert.equal(triangles,niveau===0?4000:446);assert.ok(triangles<=(niveau===0?4000:450));return r;
}
test('enveloppe autonome, taille et placement',()=>{
  const {poste}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const c=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(c,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const {recul,pas,souplesse,rayon,raccord}=poste.placement;assert.ok(recul.length===2&&recul[0]>=0&&recul[1]>=recul[0]);assert.ok(pas>=2*rayon&&souplesse>=0&&souplesse<=1&&rayon>0&&raccord===0);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et saisons LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons){
    const r=variantes.map(variante=>verifier(creer({graine,niveau,saison,variante,vent:graine===1?1:graine===-17?-1:0}),niveau,variante,poste.placement.rayon));
    assert.ok(r[1]>r[0]*1.3,'le port étalé est distinct du port colonne');
  }
});
test('saisons : aiguilles persistantes, maturation et pollen printanier',()=>{
  const {creer}=charger();for(const niveau of [0,1])for(const variante of variantes){
    const p=saisons.map(saison=>creer({graine:36,niveau,variante,saison}));
    assert.equal(new Set(p.map(v=>hash(v.filter(x=>x.nom.includes('aiguilles-')).map(x=>x.couleur)))).size,4);
    for(const ps of p)assert.ok(ps.some(x=>x.nom.includes('aiguilles-')));
    if(!niveau){assert.ok(p[0].some(x=>x.nom.endsWith('cones-pollen')));assert.ok(p[2].some(x=>x.nom.endsWith('baies-mures')));assert.ok(p[3].some(x=>x.nom.endsWith('baies-pruine')));assert.ok(!p[3].some(x=>x.nom.endsWith('cones-pollen')));}
  }
});
test('déterminisme, diversité, vent, options invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger(),def=hash(a.creer());for(const o of [null,false,{},NaN,''])assert.equal(hash(a.creer(o)),def);
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);
  for(const niveau of [0,1])for(const variante of variantes){
    const o=Object.freeze({graine:36,niveau,variante,saison:'automne',vent:.4}), x=a.creer(o), empreinte=hash(x);
    a.creer({graine:5,niveau:1-niveau});assert.equal(hash(a.creer(o)),empreinte);assert.equal(hash(b.creer(o)),empreinte);
    assert.notEqual(hash(a.creer({...o,graine:37})),empreinte);assert.notEqual(hash(a.creer({...o,vent:-.4})),empreinte);
    assert.equal(hash(a.creer({...o,vent:Infinity})),hash(a.creer({...o,vent:0})));
    assert.equal(hash(a.creer({...o,saison:'inconnue'})),empreinte);
    x[0].couleur[0]=10;x[0].tri[0][0][0]=10;assert.equal(hash(a.creer(o)),empreinte);
  }
  assert.equal(hash(a.creer({graine:0})),hash(a.creer({graine:0,variante:'colonne'})));
  assert.equal(hash(a.creer({graine:1})),hash(a.creer({graine:1,variante:'etale'})));
});
