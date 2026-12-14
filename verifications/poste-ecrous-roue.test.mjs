import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/ecrous-roue.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/ecrous-roue.js' });
const empreinte = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const graines = [0, 1, 46, 20261214, -17, 0x7fffffff, 0xffffffff, 'roue', 'écrou', ''];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b,tol=1e-8) => assert.ok(Math.abs(a-b)<tol, `${a} ≠ ${b}`);
const compte = ps => ps.reduce((n,p) => n+p.tri.length,0);

function charger() {
  const interdit = nom => () => { throw Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({intact:true});
  const contexte = vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),
    XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),
    setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste = contexte.BITUME.poste['ecrous-roue'];
  return {contexte,poste,creer(options){
    contexte.optionsDeTest=options;
    try {return vm.runInContext("BITUME.poste['ecrous-roue'].creer(optionsDeTest)",contexte,{timeout:2000});}
    finally {delete contexte.optionsDeTest;}
  }};
}

// Les plages d'alu nu remplacent des faces anodisées, sans surépaisseur.
// La fermeture doit donc être contrôlée sur l'union des sous-maillages.
function verifierVolumes(tris) {
  const ids = new Map(), aretes = new Map(), parents = tris.map((_,i)=>i);
  const racine = i => {while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id = p => {const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  tris.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j], b=v[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const voisins=aretes.get(k);
      if(voisins.length)parents[racine(i)]=racine(voisins[0].i);
      voisins.push({i,sens:a<b?1:-1});
    }
  });
  for(const voisins of aretes.values()){
    assert.equal(voisins.length,2,'surface fermée sans chevauchement');
    assert.equal(voisins[0].sens+voisins[1].sens,0,'orientation cohérente');
  }
  const volumes=new Map();
  tris.forEach((t,i)=>{
    const r=racine(i);
    if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0,n:0});
    const v=volumes.get(r), [a,b,c]=t.slice(0,3).map(p=>sub(p,v.origine));
    v.v+=dot(a,cross(b,c))/6;v.n++;
  });
  assert.equal(volumes.size,5,'cinq écrous disjoints');
  for(const {v,n} of volumes.values()){assert.ok(v>0);assert.ok(n===120||n===16);}
}

function verifier(ps,niveau){
  assert.ok(Array.isArray(ps));assert.equal(ps.length,niveau?5:6);
  assert.equal(compte(ps),niveau?80:600);
  const noms=new Set(), centres=[], points=[], tris=[];
  let lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-ecrous-roue-(?:ecrou-[1-5]|alu-nu)$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'ecrous-roue');assert.ok(p.mat===1.125||p.mat===1.25);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    if(p.nom.endsWith('alu-nu'))assert.equal(p.tri.length,10,'deux marques par écrou');
    else {
      assert.ok(p.couleur[0]>p.couleur[1]&&p.couleur[1]>p.couleur[2]);
      const sommet=p.tri.flatMap(t=>t.slice(0,3)).find(v=>v[2]===.030);
      assert.ok(sommet);centres.push(sommet);
    }
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of ns){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      points.push(a,b,c);tris.push(t);
    }
  }
  assert.ok(lisses>0,'calotte lissée');
  proche(Math.min(...points.map(p=>p[1])),0);
  proche(Math.min(...points.map(p=>p[2])),0);
  proche(Math.max(...points.map(p=>p[2])),.030);
  const milieu=[0,.07215];
  for(const c of centres)proche(Math.hypot(c[0]-milieu[0],c[1]-milieu[1]),.05715);
  for(let i=0;i<5;i++)proche(Math.hypot(...sub(centres[i],centres[(i+1)%5])),2*.05715*Math.sin(Math.PI/5));
  const rayons=centres.map(()=>0);
  for(const p of points){
    const d=centres.map(c=>Math.hypot(p[0]-c[0],p[1]-c[1]));
    const min=Math.min(...d),i=d.indexOf(min);
    assert.ok(min<=.015+1e-8);rayons[i]=Math.max(rayons[i],min);
    assert.ok(Math.hypot(p[0],p[1]-milieu[1],p[2])<=.09);
  }
  for(const r of rayons)proche(2*r,.030);
  verifierVolumes(tris);
}

test('écrous : autonomie, registre et placement',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['ecrous-roue','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);
  assert.ok([...p.recul,p.pas,p.souplesse,p.rayon,p.raccord].every(Number.isFinite));
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0);
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
});
for(const niveau of [0,1])test('écrous : géométrie, cotes, normales, volume, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('écrous : saisons et vent neutres, aucun état partagé entre VM',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));
    for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);
    a.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
  }
});
test('écrous : options non finies, niveaux invalides, variantes et isolation',()=>{
  const {creer}=charger(),h=empreinte(creer());
  for(const o of [undefined,null,0,false,'',{}, {graine:NaN},{graine:Infinity},{graine:-Infinity},{graine:{}},{niveau:NaN},{niveau:Infinity},{niveau:'1'},{niveau:2}])assert.equal(empreinte(creer(o)),h);
  for(const niveau of [0,1]){
    assert.equal(new Set(graines.map(graine=>empreinte(creer({graine,niveau})))).size,graines.length);
    const a=creer({niveau}),b=creer({niveau}),attendu=empreinte(b);
    a[0].couleur[0]=100;a[0].tri[0][0][0]=100;a[0].tri[0][3][0]=100;
    assert.equal(empreinte(b),attendu);assert.equal(empreinte(creer({niveau})),attendu);
  }
});
