import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/badge-notification.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/badge-notification.js' });
const NOM = 'badge-notification';
const empreinte = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b,eps=1e-10) => assert.ok(Math.abs(a-b)<eps, `${a} != ${b}`);
const graines = [0,1,-17,0xffffffff,20261214,'ambre',''];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin = Object.freeze({intact:true});
  const c = vm.createContext({BITUME:{poste:{temoin},temoin}, Math:Object.freeze(math), Date:interdit('Date'),
    fetch:interdit('fetch'), Image:interdit('Image'), require:interdit('require'),
    setTimeout:interdit('setTimeout'), performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[NOM,'temoin']);
  const poste = c.BITUME.poste[NOM];
  return {poste, creer: o => poste.creer(o), etat: (o,s) => poste.etat(o,s)};
}
function verifier(pieces,niveau,echelle) {
  assert.ok(pieces.length>1 && pieces.length<=14);
  const noms = new Set(); let total = 0, minY = Infinity;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-badge-notification-/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,NOM); assert.ok([16,17].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Number.isFinite(p.emissive)&&p.emissive>0);
    if(p.fx) assert.ok(p.alpha>0&&p.alpha<.5&&p.fog===0);
    const aretes = new Map(); let volume=0, lisses=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) {assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of [na,nb,nc]) {proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(Math.hypot(...sub(na,nb))>1e-5) lisses++;
      for(const v of [a,b,c]) minY=Math.min(minY,v[1]);
      const ids=[a,b,c].map(v=>JSON.stringify(v));
      for(let j=0;j<3;j++) {
        const x=ids[j], y=ids[(j+1)%3], k=x<y?x+'|'+y:y+'|'+x;
        const [n,s]=aretes.get(k)||[0,0];aretes.set(k,[n+1,s+(x<y?1:-1)]);
      }
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [n,s] of aretes.values()) {assert.equal(n,2);assert.equal(s,0);}
    assert.ok(volume>0); assert.ok(lisses>0);total+=p.tri.length;
  }
  assert.equal(total,niveau===1?80:592); assert.ok(total<=(niveau===1?80:600));
  proche(minY,0);
  const coeur=pieces[0], points=coeur.tri.flatMap(t=>t.slice(0,3));
  assert.equal(coeur.fx,undefined);
  const ys=points.map(v=>v[1]), xs=points.map(v=>v[0]), cy=(Math.max(...ys)+Math.min(...ys))/2;
  proche(Math.max(...ys)-Math.min(...ys),.01*echelle);
  proche(Math.max(...points.map(v=>Math.hypot(v[1]-cy,v[2]))),.005*echelle);
  proche(Math.min(...xs),0); proche(Math.max(...xs),.0017*echelle);
  for(const p of pieces.slice(1)) assert.ok(p.tri.every(t=>t.slice(0,3).every(v=>v[0]<0)), 'halo derrière le coeur');
}

test('module autonome, placement et taille du fichier',()=>{
  const {poste,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.02,souplesse:0,rayon:.0078*1.1,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0,1);
});
for(const niveau of [0,1]) test('maillage fermé, normales, cotes, budget et saisons LOD '+niveau,()=>{
  const {creer,etat}=charger();
  for(const graine of graines) for(const ageMs of [0,40,100,160,220,900]) {
    const o={graine,niveau,ageMs}; const e=etat(o); const p=creer(o);
    verifier(p,niveau,e.echelle);
    const h=empreinte(p);
    for(const saison of ['printemps','ete','automne','hiver']) assert.equal(empreinte(creer({...o,saison,vent:1})),h);
  }
});
test('animation pop, continuité et pulsation indépendante',()=>{
  const {etat,creer}=charger();
  proche(etat({ageMs:0}).echelle,.72);
  proche(etat({ageMs:100}).echelle,1.1);
  proche(etat({ageMs:220}).echelle,1);
  for(let t=0;t<=100;t++) assert.ok(etat({ageMs:t+1}).echelle>=etat({ageMs:t}).echelle-1e-12||t===100);
  for(let t=100;t<220;t++) assert.ok(etat({ageMs:t+1}).echelle<=etat({ageMs:t}).echelle+1e-12);
  proche(etat({ageMs:100-1e-3}).echelle,etat({ageMs:100+1e-3}).echelle,1e-8);
  const a=etat({tempsMs:0}),b=etat({tempsMs:600}),c=etat({tempsMs:1200});
  assert.ok(b.emissive>a.emissive&&b.halo>a.halo);proche(a.emissive,c.emissive);
  const p=creer({tempsMs:0}),q=creer({tempsMs:600});
  assert.ok(q[0].emissive>p[0].emissive&&q[1].alpha>p[1].alpha);
  assert.notEqual(empreinte(p[0].couleur),empreinte(q[0].couleur));
  assert.equal(empreinte(p.map(x=>x.tri)),empreinte(q.map(x=>x.tri)));
  const sortie={};assert.equal(etat({ageMs:100},sortie),sortie);proche(sortie.echelle,1.1);
});
test('déterminisme, options invalides et absence de partage mutable',()=>{
  const a=charger(),b=charger(),defaut=empreinte(a.creer());
  for(const o of [undefined,null,false,0,'ambre',{}, {ageMs:NaN,tempsMs:Infinity,graine:NaN,niveau:'1'}, {graine:{},ageMs:Infinity}]) assert.equal(empreinte(a.creer(o)),defaut);
  for(const niveau of [0,1]) for(const graine of graines) {
    const o=Object.freeze({graine,niveau,ageMs:160,tempsMs:600});
    const p=a.creer(o), attendu=empreinte(p);a.creer({graine:'autre',niveau:1-niveau});
    assert.equal(empreinte(a.creer(o)),attendu);assert.equal(empreinte(b.creer(o)),attendu);
    p[0].couleur[0]=0;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;
    assert.equal(empreinte(a.creer(o)),attendu);
  }
});
