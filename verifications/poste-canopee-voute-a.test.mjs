import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'canopee-voute-a';
const source = readFileSync(new URL('../src/poste/canopee-voute-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: nom + '.js' });
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines = [0,1,279,20261214,-17,0x7fffffff,0xffffffff,'futaie','automne',''];
const compte = ps => ps.reduce((s,p)=>s+p.tri.length,0);
const feuilles = ps => ps.filter(p=>p.mat===27);
function charger() {
  const interdit = n => () => { throw Error('Interdit : '+n); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),setTimeout:interdit('timer'),
    XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WS')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {ctx,poste,creer(o) {
    ctx.options=o;
    try { return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:5000}); }
    finally { delete ctx.options; }
  }};
}
// Vérifie la fermeture et le sens des faces de chaque composante, y compris
// les petits limbes pliés ; les coordonnées partagées identifient les arêtes.
function volumes(p) {
  const sommets=new Map(), aretes=new Map(), parents=p.tri.map((_,i)=>i);
  function id(v) { const k=JSON.stringify(v); if(!sommets.has(k)) sommets.set(k,sommets.size); return sommets.get(k); }
  function root(i) { while(parents[i]!==i) { parents[i]=parents[parents[i]]; i=parents[i]; } return i; }
  for(const [i,t] of p.tri.entries()) {
    const ids=t.slice(0,3).map(id);
    for(let k=0;k<3;k++) {
      const a=ids[k],b=ids[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle)) aretes.set(cle,[]);
      const e=aretes.get(cle);
      if(e.length) parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  }
  for(const e of aretes.values()) { assert.equal(e.length,2,'volume fermé'); assert.equal(e[0][1]+e[1][1],0,'arêtes opposées'); }
  const comps=new Map();
  for(const [i,t] of p.tri.entries()) {
    const r=root(i); if(!comps.has(r)) comps.set(r,{o:t[0],v:0});
    const c=comps.get(r), [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o)); c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of comps.values()) assert.ok(c.v>0,'volume orienté vers extérieur : '+p.nom);
}
function verifier(ps,niveau,saison='automne') {
  assert.ok(Array.isArray(ps)&&ps.length>=2&&ps.length<=14);
  const noms=new Set(), mini=[Infinity,Infinity,Infinity], maxi=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const p of ps) {
    assert.match(p.nom,/^poste-canopee-voute-a-.+$/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,nom); assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()) {
        assert.equal(v.length,3); assert.ok(v.every(Number.isFinite),'NaN/infini');
        if(i<3) for(let j=0;j<3;j++) { mini[j]=Math.min(mini[j],v[j]); maxi[j]=Math.max(maxi[j],v[j]); }
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])), aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3)) assert.ok(dot(face,n)/aire>1e-8,'normale du bon côté');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5) lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0,'normales interpolées');
  assert.ok(compte(ps)<=(niveau?900:6000),'budget');
  assert.ok(mini[0]>=-3.5&&maxi[0]<=3.5&&mini[2]>=-5&&maxi[2]<=5,'encombrement horizontal');
  assert.ok(mini[1]>=5&&maxi[1]<=9,'aucune collision avec la chaussée');
  assert.ok(maxi[2]-mini[2]>9.6&&maxi[0]-mini[0]>6.2,'largeur et profondeur conservées');
  assert.ok(mini[1]<5.35&&maxi[1]>8.3,'voûte haute de 5 à 9 m');
  if(saison!=='hiver') assert.ok(feuilles(ps).length>=3,'plusieurs couleurs de feuilles');
}
function couvre(t,x,z) {
  const [a,b,c]=t;
  const d=(p,q)=>(x-p[0])*(q[2]-p[2])-(z-p[2])*(q[0]-p[0]);
  const u=d(a,b),v=d(b,c),w=d(c,a);
  return (u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0);
}

test('registre autonome, taille et placement',()=>{
  const {ctx,poste}=charger();
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.equal(typeof poste.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(poste.placement.pas,7); assert.equal(poste.placement.raccord,0);
  assert.ok(poste.placement.rayon>=Math.hypot(3.5,5));
  assert.ok(poste.placement.souplesse>=0&&poste.placement.souplesse<=1);
  assert.ok(poste.placement.recul.length===2&&poste.placement.recul.every(Number.isFinite));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|require|Image|Date|WebSocket|XMLHttpRequest)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
});
for(const niveau of [0,1]) test('cotes, normales, volumes, budgets LOD'+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines) verifier(creer({graine,niveau}),niveau);
});
test('saisons : charpente stable, couleurs et chute hivernale',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) {
    const saisons=['printemps','ete','automne','hiver'].map(saison=>creer({graine:279,niveau,saison}));
    for(const [i,ps] of saisons.entries()) verifier(ps,niveau,i===3?'hiver':'automne');
    assert.equal(new Set(saisons.map(ps=>hash(ps.filter(p=>p.mat===26)))).size,1);
    assert.equal(new Set(saisons.map(ps=>hash(feuilles(ps)))).size,4);
    assert.ok(compte(feuilles(saisons[3]))<compte(feuilles(saisons[2]))*.25);
    assert.equal(hash(saisons[2]),hash(creer({graine:279,niveau})));
  }
});
test('trouée irrégulière ouverte vers la lumière et deux rives garnies',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) for(const graine of graines) {
    const ts=feuilles(creer({graine,niveau})).flatMap(p=>p.tri);
    const lumiere=[[.65,1.35],[.40,1.33],[.80,1.48]];
    assert.ok(lumiere.some(([x,z])=>!ts.some(t=>couvre(t,x,z))),'au moins un rayon direct dans la trouée');
    for(const signe of [-1,1]) assert.ok(ts.some(t=>t.some((v,i)=>i<3&&signe*v[2]>3.1)),'feuillage en rive');
  }
});
test('déterminisme, vent borné, options non modifiées et appels indépendants',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const options=Object.freeze({graine:'futaie',niveau,saison:'automne',vent:.5});
    const premier=a.creer(options), attendu=hash(premier);
    a.creer({graine:2,niveau:1-niveau});
    assert.equal(hash(a.creer(options)),attendu); assert.equal(hash(b.creer(options)),attendu);
    assert.notEqual(hash(a.creer({...options,graine:'autre'})),attendu);
    assert.notEqual(hash(a.creer({...options,vent:0})),attendu);
    assert.equal(hash(a.creer({...options,vent:99})),hash(a.creer({...options,vent:1})));
    premier[0].couleur[0]=42; premier[0].tri[0][0][0]=42;
    assert.equal(hash(a.creer(options)),attendu);
  }
  for(const options of [null,false,{}, {graine:NaN,niveau:'1',saison:'inconnue',vent:Infinity}]) assert.equal(hash(a.creer(options)),hash(a.creer()));
  assert.ok(compte(a.creer({niveau:1}))<compte(a.creer()));
});
