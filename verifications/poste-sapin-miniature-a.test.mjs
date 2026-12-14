import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'sapin-miniature-a';
const source = readFileSync(new URL('../src/poste/sapin-miniature-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/sapin-miniature-a.js' });
const graines = [0,1,46,20261214,-17,0x7fffffff,0xffffffff,'sapin','maquette 02',''];
const saisons = ['printemps','ete','automne','hiver'];
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter = p => p.reduce((n,x)=>n+x.tri.length,0);
function charger() {
  const interdit = () => { throw Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin = Object.freeze({intact:true});
  const contexte = vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit,
    performance:Object.freeze({now:interdit})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const poste = contexte.BITUME.poste[nom];
  return {poste,creer(options) {
    contexte.options = options;
    try {return vm.runInContext("BITUME.poste['sapin-miniature-a'].creer(options)",contexte,{timeout:2000});}
    finally {delete contexte.options;}
  }};
}
// Vérifie chaque arête et le volume orienté de chaque composante fermée.
function verifierVolumes(piece) {
  const sommets=new Map(), aretes=new Map(), parents=piece.tri.map((_,i)=>i);
  function racine(i) {while(parents[i]!==i) {parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(p) {const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++) {
      const a=ids[j],b=ids[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const v=aretes.get(k);
      if(v.length)parents[racine(i)]=racine(v[0].i);
      v.push({i,sens:a<b?1:-1});
    }
  });
  for(const [k,v] of aretes) {
    assert.equal(v.length,2,piece.nom+' : arête fermée '+k);
    assert.equal(v[0].sens+v[1].sens,0,piece.nom+' : arête orientée '+k);
  }
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=racine(i);
    if(!volumes.has(r))volumes.set(r,{origine:tri[0],v:0});
    const vol=volumes.get(r), [a,b,c]=tri.slice(0,3).map(p=>sub(p,vol.origine));
    vol.v+=dot(a,cross(b,c))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' : volume extérieur');
  return volumes.size;
}
function verifier(pieces,niveau,saison,placement) {
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let lisses=0, touffes=0, troncs=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-sapin-miniature-a-.+$/);
    assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(let i=0;i<6;i++) {
        assert.equal(t[i].length,3);
        assert.ok(t[i].every(Number.isFinite),'ni NaN ni infini');
        if(i<3) {
          for(let a=0;a<3;a++) {min[a]=Math.min(min[a],t[i][a]);max[a]=Math.max(max[a],t[i][a]);}
          assert.ok(Math.hypot(t[i][0],t[i][2])<=placement.rayon+1e-8,'rayon de placement');
        } else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])), aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,'normale vers extérieur');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const composantes=verifierVolumes(p);
    if(p.mat===27)touffes+=composantes;
    if(p.nom.endsWith('-tronc')) {assert.equal(composantes,1);assert.equal(p.mat,26);troncs++;}
  }
  assert.equal(troncs,1);
  assert.ok(lisses>0);
  assert.equal(touffes,niveau===1?33:141,'rameaux et flèche conservés');
  assert.ok(Math.abs(min[1])<1e-8,'ancrage y=0');
  assert.ok(Math.abs(max[1]-1.2)<1e-8,'hauteur 1,20 m');
  const diametre=Math.max(max[0]-min[0],max[2]-min[2]);
  assert.ok(diametre>=.43&&diametre<=.74,'envergure miniature');
  const total=compter(pieces);
  assert.equal(total,niveau===1?148:((saison==='ete'||saison==='automne')?896:884));
  assert.ok(total<=(niveau===1?150:900));
}

test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();
  const p=poste.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  verifier(creer(),0,'automne',p);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, saisons et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])
    verifier(creer({graine,niveau,saison,vent}),niveau,saison,poste.placement);
});
test('saisons : aiguilles persistantes, palettes distinctes, cônes saisonniers',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) {
    const p=saisons.map(saison=>creer({graine:46,niveau,saison}));
    const palettes=p.map(x=>empreinte(x.filter(y=>y.mat===27).map(y=>y.couleur)));
    assert.equal(new Set(palettes).size,4);
    assert.equal(new Set(p.map(x=>empreinte(x.filter(y=>y.mat===27).map(y=>y.tri)))).size,1,'aiguilles persistantes');
    for(let i=0;i<4;i++)assert.equal(p[i].some(y=>y.nom.endsWith('-cones')),niveau===0&&(i===1||i===2));
  }
});
test('déterminisme, vent, graines et créations indépendantes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const hashes=new Set();
    for(const graine of graines) {
      const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});
      const p=a.creer(o), h=empreinte(p);
      a.creer({graine:123,niveau:1-niveau});
      assert.equal(empreinte(a.creer(o)),h);
      assert.equal(empreinte(b.creer(o)),h);
      hashes.add(h);
      p[0].couleur[0]=123;p[0].tri[0][0][0]=123;p[0].tri[0][3][0]=123;
      assert.equal(empreinte(a.creer(o)),h);
      assert.notEqual(empreinte(a.creer({...o,vent:-.4})),h);
    }
    assert.equal(hashes.size,graines.length);
  }
});
test('valeurs invalides et défaut automne',()=>{
  const {creer}=charger(), h=empreinte(creer());
  for(const o of [undefined,null,false,0,'sapin',{}])assert.equal(empreinte(creer(o)),h);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(creer({graine})),h);
  for(const saison of [undefined,null,'inconnue','constructor','__proto__'])assert.equal(empreinte(creer({saison})),h);
  for(const vent of [undefined,NaN,Infinity,-Infinity,{},'1'])assert.equal(empreinte(creer({vent})),h);
  for(const niveau of [undefined,null,NaN,2,-1,'1'])assert.equal(empreinte(creer({niveau})),h);
});
