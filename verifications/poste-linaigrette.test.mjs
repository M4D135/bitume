import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/linaigrette.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/linaigrette.js' });
const graines = [0, 1, 67, 20261214, -17, 0x7fffffff, 0xffffffff, 'nord', 'linaigrette', ''];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const compter = p => p.reduce((n, q) => n + q.tri.length, 0);
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({intact:true});
  const contexte = vm.createContext({Math:Object.freeze(math), BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'), performance:{now:interdit('performance.now')},
    crypto:{getRandomValues:interdit('crypto')}, fetch:interdit('fetch'),
    XMLHttpRequest:interdit('XMLHttpRequest'), WebSocket:interdit('WebSocket'),
    Image:interdit('Image'), require:interdit('require'), setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste = contexte.BITUME.poste.linaigrette;
  assert.equal(typeof poste?.creer,'function');
  return {contexte,poste,creer(options) {
    contexte.options = options;
    try { return vm.runInContext('BITUME.poste.linaigrette.creer(options)',contexte,{timeout:3000}); }
    finally { delete contexte.options; }
  }};
}

// Toute composante connexe doit être étanche, cohérente et de volume positif.
// La soudure est par position exacte, indépendamment des normales de pli.
function verifierVolumes(piece) {
  const ids=new Map(), aretes=new Map(), parents=piece.tri.map((_,i)=>i);
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k)) ids.set(k,ids.size);return ids.get(k);};
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  piece.tri.forEach((t,i)=>{
    const s=t.slice(0,3).map(id);
    for(let j=0;j<3;j++) {
      const a=s[j], b=s[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k)) aretes.set(k,[]);
      const v=aretes.get(k);
      if(v.length) parents[racine(i)]=racine(v[0].i);
      v.push({i,sens:a<b?1:-1});
    }
  });
  for(const v of aretes.values()) {
    assert.equal(v.length,2,piece.nom+' : arête fermée');
    assert.equal(v[0].sens+v[1].sens,0,piece.nom+' : arête orientée');
  }
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{
    const r=racine(i);
    if(!volumes.has(r)) volumes.set(r,{origine:t[0],v:0});
    const comp=volumes.get(r), [a,b,c]=t.slice(0,3).map(p=>sub(p,comp.origine));
    comp.v+=dot(a,cross(b,c))/6;
  });
  for(const c of volumes.values()) assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return volumes.size;
}

function verifier(pieces,niveau,saison,placement) {
  assert.ok(Array.isArray(pieces) && pieces.length>0 && pieces.length<=14);
  const noms=new Set();let haut=0, bas=Infinity, lisses=0, hampes=0, cotons=0, epis=0;
  for(const piece of pieces) {
    assert.match(piece.nom,/^poste-linaigrette-[a-z0-9]+$/);
    assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,'linaigrette');assert.equal(piece.mat,27);
    assert.equal(piece.couleur.length,3);
    assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(piece.tri.length>0);
    for(const t of piece.tri) {
      assert.equal(t.length,6);
      for(const v of t) assert.ok(v.length===3&&v.every(Number.isFinite),'vecteur fini');
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])), aire=Math.hypot(...face);
      assert.ok(aire>1e-12,piece.nom+' : aire non dégénérée');
      for(const v of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
        assert.ok(dot(face,v)/aire>1e-8,'normale extérieure');
      }
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5)) lisses++;
      for(const [x,y,z] of t.slice(0,3)) {
        assert.ok(Math.hypot(x,z)<=placement.rayon+1e-8,'encombrement');
        bas=Math.min(bas,y);haut=Math.max(haut,y);
      }
    }
    const volumes=verifierVolumes(piece);
    if(piece.nom.includes('-hampe')) hampes+=volumes;
    if(piece.nom.endsWith('-coton0')) cotons+=volumes;
    if(piece.nom.endsWith('-epi')) epis+=volumes;
  }
  assert.ok(lisses>0);
  assert.ok(Math.abs(bas)<1e-9,'ancrage y=0');
  assert.ok(haut<=.51&&haut>=(saison==='hiver'?.35:saison==='printemps'?.40:.45),'hauteur '+haut);
  assert.equal(hampes,niveau===0?13:5);
  assert.equal(cotons+epis,hampes);
  assert.equal(cotons,saison==='hiver'||saison==='printemps'?(niveau===0?4:2):hampes);
  assert.ok(compter(pieces)<=(niveau===0?2200:220));
  assert.equal(compter(pieces),niveau===1?220:(saison==='hiver'||saison==='printemps'?1636:2176));
}

test('linaigrette : registre isolé, placement et source autonome',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['linaigrette','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;
  assert.deepEqual(Object.keys(p).sort(),['pas','raccord','rayon','recul','souplesse']);
  assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(|\bexport\s/);
  verifier(creer(),0,'automne',p);
});

for(const niveau of [0,1]) test('linaigrette : saisons, cotes, volumes et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();
  for(const saison of saisons) for(const [i,graine] of graines.entries()) {
    verifier(creer({graine,niveau,saison,vent:[-1,0,1][i%3]}),niveau,saison,poste.placement);
  }
});

test('linaigrette : saisons phénologiques et vent déterministe',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) {
    const p=saisons.map(saison=>creer({graine:67,niveau,saison}));
    assert.equal(new Set(p.map(hash)).size,4);
    const feuille=q=>q.find(x=>x.nom.endsWith('feuille0')).couleur;
    assert.equal(new Set(p.map(q=>hash(feuille(q)))).size,4);
    assert.ok(compter(p[1])>=compter(p[3]));
    assert.notEqual(hash(creer({niveau,vent:-1})),hash(creer({niveau,vent:1})));
    assert.equal(hash(creer({niveau,vent:100})),hash(creer({niveau,vent:1})));
    assert.equal(hash(creer({niveau,vent:NaN})),hash(creer({niveau,vent:0})));
  }
});

test('linaigrette : déterminisme inter-VM, diversification, absence de partage mutable',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const h=[];
    for(const graine of graines) {
      const options=Object.freeze({graine,niveau,saison:'automne',vent:.4});
      const x=a.creer(options), attendu=hash(x);h.push(attendu);
      a.creer({graine:'intercalée',niveau:1-niveau});
      assert.equal(hash(a.creer(options)),attendu);
      assert.equal(hash(b.creer(options)),attendu);
      const y=a.creer(options);x[0].couleur[0]=123;x[0].tri[0][0][0]=123;x[0].tri[0][3][0]=123;
      assert.equal(hash(y),attendu);assert.equal(hash(a.creer(options)),attendu);
    }
    assert.equal(new Set(h).size,graines.length);
  }
});

test('linaigrette : replis explicites',()=>{
  const {creer}=charger(), defaut=hash(creer());
  for(const o of [undefined,null,0,false,'linaigrette',{}]) assert.equal(hash(creer(o)),defaut);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]]) assert.equal(hash(creer({graine})),defaut);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity]) assert.equal(hash(creer({niveau})),defaut);
  for(const saison of [undefined,null,'automne','inconnue','constructor','__proto__']) assert.equal(hash(creer({saison})),defaut);
});
