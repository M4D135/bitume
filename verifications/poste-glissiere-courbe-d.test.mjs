import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const NOM = 'glissiere-courbe-d';
const source = readFileSync(new URL('../src/poste/glissiere-courbe-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/glissiere-courbe-d.js' });
const graines = [0, 1, 46, 20261214, -17, 0x7fffffff, 0xffffffff, 'ferro', 'été', ''];
const matieres = new Set([1.125, 18.125]);
const empreinte = JSON.stringify;
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const abscisse = p => 25*Math.atan2(p[0],25-p[2]);
const profondeur = p => 25-Math.hypot(p[0],25-p[2]);
const compter = pieces => pieces.reduce((n,p)=>n+p.tri.length,0);
const points = piece => piece.tri.flatMap(t=>t.slice(0,3));
const parNom = (pieces,fin) => pieces.find(p=>p.nom==='poste-'+NOM+'-'+fin);

function charger(){
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({
    BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),
    Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),
    WebSocket:interdit('WebSocket'),performance:Object.freeze({now:interdit('performance.now')}),
    crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')})
  },{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const api=contexte.BITUME.poste[NOM];
  assert.equal(typeof api.creer,'function');
  return {contexte,api,creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext('BITUME.poste["glissiere-courbe-d"].creer(optionsDeTest)',contexte,{timeout:2000});}
    finally{delete contexte.optionsDeTest;}
  }};
}

// Vérification topologique par coordonnées, y compris les volumes séparés
// regroupés dans une même matière. Le volume signé doit être positif partout.
function verifierVolumes(piece){
  const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      const e=edges.get(k)||[];
      if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);edges.set(k,e);
    }
  });
  for(const e of edges.values()){
    assert.equal(e.length,2,piece.nom+' : arête fermée');
    assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');
  }
  const composants=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);
    if(!composants.has(k))composants.set(k,{o:tri[0],v:0});
    const c=composants.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' : volume extérieur positif');
}

function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const piece of pieces){
    assert.match(piece.nom,/^poste-glissiere-courbe-d-.+$/);
    assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,NOM);assert.ok(matieres.has(piece.mat));
    assert.equal(piece.couleur.length,3);
    assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(piece.tri.length>0);
    for(const t of piece.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,piece.nom+' : triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,piece.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    verifierVolumes(piece);
  }
  const total=compter(pieces);
  assert.ok(total<=(niveau===1?500:3500));
  assert.equal(total,niveau===1?488:3472);
  assert.ok(lisses>0);
  assert.ok(min[0]<-1.99&&max[0]>1.99&&min[0]>-2.02&&max[0]<2.02);
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.912)<1e-8);
  assert.ok(min[2]>-.11&&max[2]<.29);
  for(const fin of ['acier','recouvrement','poteaux','entretoises','boulons'])assert.ok(parNom(pieces,fin));
  if(!niveau)for(const fin of ['rondelles','zinc','poussiere','oxydation'])assert.ok(parNom(pieces,fin));

  const amont=points(parNom(pieces,'recouvrement')),aval=points(parNom(pieces,'acier'));
  const anneau=(pts,s)=>pts.filter(p=>Math.abs(abscisse(p)-s)<1e-8);
  const profil=(pts,s)=>[...new Set(anneau(pts,s).map(p=>p[1].toFixed(8)+','+profondeur(p).toFixed(8)))].sort();
  assert.ok(anneau(amont,-2).length&&anneau(aval,2).length);
  assert.deepEqual(profil(amont,-2),profil(aval,2),'profils de raccord identiques dans leur repère tangent');
  for(const s of [-.08,.08])for(const y of [.39+.069,.76+.069]){
    const face=pts=>Math.min(...anneau(pts,s).filter(p=>Math.abs(p[1]-y)<1e-8).map(profondeur));
    assert.ok(Math.abs(face(aval)-face(amont)-.006)<1e-8,'amont devant aval dans la marche');
  }
  // 4 m d'arc de rayon 25 : extrémités à +/- 0,08 rad et flèche de 79,96 mm.
  const p=anneau(aval,2).find(p=>Math.abs(p[1]-.912)<1e-8&&Math.abs(profondeur(p)-.008)<1e-8);
  assert.ok(p);
  assert.ok(Math.abs(p[0]-(25-.008)*Math.sin(.08))<1e-8);
  assert.ok(Math.abs(p[2]-(25-(25-.008)*Math.cos(.08)))<1e-8);
  const poteaux=points(parNom(pieces,'poteaux')).map(abscisse);
  for(const s of [-1,1]){
    const cote=poteaux.filter(x=>Math.abs(x-s)<.2);
    assert.ok(Math.abs(Math.min(...cote)-(s-.055))<1e-8);
    assert.ok(Math.abs(Math.max(...cote)-(s+.055))<1e-8);
  }
}

test('registre autonome, taille et placement',()=>{
  const {contexte,api,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[NOM,'temoin'].sort());
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.equal(api.placement.raccord,4);assert.equal(api.placement.pas,4);
  assert.equal(api.placement.souplesse,0);assert.ok(api.placement.rayon>=2&&api.placement.rayon<2.2);
  assert.ok(api.placement.recul[0]>=0&&api.placement.recul[1]>=api.placement.recul[0]);
  assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, recouvrement et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, diversité des graines et saisons invariantes pour le métal',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const signatures=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),p=empreinte(a.creer(o));
      signatures.add(p);
      a.creer({graine:'intercalée',niveau:1-niveau});
      assert.equal(empreinte(a.creer(o)),p);
      assert.equal(empreinte(b.creer(o)),p);
      for(const saison of ['printemps','ete','automne','hiver'])
        assert.equal(empreinte(a.creer({...o,saison,vent:.7})),p);
    }
    assert.equal(signatures.size,graines.length);
  }
});
test('repli déterministe des entrées invalides et absence de partage mutable',()=>{
  const {creer}=charger(),defaut=empreinte(creer());
  for(const o of [undefined,null,false,0,'',{}])assert.equal(empreinte(creer(o)),defaut);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])
    assert.equal(empreinte(creer({graine})),defaut);
  for(const niveau of [undefined,null,-1,2,'1',NaN,Infinity])
    assert.equal(empreinte(creer({niveau})),defaut);
  for(const niveau of [0,1]){
    const options={graine:46,niveau},a=creer(options),b=creer(options),ref=empreinte(b);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(empreinte(b),ref);assert.equal(empreinte(creer(options)),ref);
  }
});
