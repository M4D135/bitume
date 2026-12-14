import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'maitre-cylindre';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/' + nom + '.js' });
const matieres = new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const graines = [0,1,46,20261214,-17,0xffffffff,'atelier',''];
const saisons = ['printemps','ete','automne','hiver'];
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b,e=1e-8) => assert.ok(Math.abs(a-b)<e, String(a)+" ≠ "+String(b));
const compter = p => p.reduce((s,v)=>s+v.tri.length,0);
function charger() {
  const interdit = n => () => { throw Error('Dépendance interdite : '+n); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}

// Une arête appartient à deux faces de sens opposés ; chaque composante
// connexe doit enfermer un volume positif même si plusieurs volumes partagent
// la même matière. Les plis conservent leurs sommets géométriques.
function volumes(piece) {
  const ids=new Map(), aretes=new Map(), parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const l=aretes.get(k);if(l.length)parents[root(i)]=root(l[0][0]);l.push([i,a<b?1:-1]);
    }
  });
  for(const l of aretes.values()){assert.equal(l.length,2,piece.nom+' : arête fermée');assert.equal(l[0][1]+l[1][1],0,piece.nom+' : orientation');}
  const composants=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});
    const c=composants.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' : volume sortant');
  return composants.size;
}
function bornes(pieces) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.equal(compter(pieces),niveau===1?100:800);
  const parNom=Object.fromEntries(pieces.map(p=>[p.nom.slice(('poste-'+nom+'-').length),p]));
  let lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(c=>Number.isFinite(c)&&c>=0&&c<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3)){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale sortante');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);
    if(['cuves','bouchons','durites','liquide'].includes(p.nom.split('-').at(-1)))assert.equal(n,2,p.nom+' : deux composants');
  }
  for(const n of ['corps','piston','cuves','bouchons','purge','durites'])assert.ok(parNom[n],n+' conservé');
  assert.equal(parNom.corps.mat,1.125);
  assert.equal(parNom.durites.mat,7.25);
  if(niveau===0){assert.ok(parNom.liquide&&parNom.raccords&&parNom.support&&parNom.joint&&parNom.vis);}
  const b=bornes([parNom.corps]);proche(b.max[0]-b.min[0],.15);
  const {min,max}=bornes(pieces);proche(min[1],0);proche(min[0],-.105);
  assert.ok(max[0]<.080&&max[1]>=.09&&max[1]<=.095);
  assert.ok(min[2]>=-.039&&max[2]<=.079);
  const cuves=bornes([parNom.cuves]);assert.ok(cuves.min[1]>=.05&&cuves.max[1]>=.085);
  assert.ok(bornes([parNom.piston]).min[0]<b.min[0]);
  assert.ok(bornes([parNom.durites]).max[2]>.07);
  assert.ok(lisses>0);
}

test('registre isolé, placement, taille et autonomie',()=>{
  const {poste,creer}=charger();const p=poste.placement;
  assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>=.13);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('LOD '+niveau+' : géométrie, volumes, normales, cotes et budget',()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, valeurs invalides, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger(),d=hash(a.creer());
  for(const options of [null,false,0,'',{}])assert.equal(hash(a.creer(options)),d);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),d);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(hash(a.creer({niveau})),d);
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({niveau:1-niveau,graine:13});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
  }
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
});
test('les créations ne partagent pas de tableaux mutables',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);
    a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
