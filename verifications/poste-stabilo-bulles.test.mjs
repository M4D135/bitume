import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'stabilo-bulles';
const source = readFileSync(new URL('../src/poste/stabilo-bulles.js', import.meta.url), 'utf8');
const script = new vm.Script(source, {filename: 'src/poste/stabilo-bulles.js'});
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines = [0,1,46,20261214,-17,0xffffffff,'capot',''];
const saisons = ['printemps','ete','automne','hiver'];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({intact:true});
  const ctx = vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    performance:Object.freeze({now:interdit('performance.now')})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options) {
    ctx.options = options;
    try { return vm.runInContext("BITUME.poste['stabilo-bulles'].creer(options)",ctx,{timeout:2000}); }
    finally { delete ctx.options; }
  }};
}
function verifier(piece) {
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  const aretes=new Map(); let volume=0, lisses=0;
  assert.equal(piece.groupe,nom);
  assert.match(piece.nom,/^poste-stabilo-bulles-(coque|joint)-(gauche|droite)$/);
  assert.equal(piece.mat,piece.nom.includes('coque')?16:7.375);
  assert.equal(piece.couleur.length,3);
  assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  for(const tri of piece.tri) {
    assert.equal(tri.length,6);
    for(let i=0;i<6;i++) {
      assert.equal(tri[i].length,3); assert.ok(tri[i].every(Number.isFinite));
      if(i<3) for(let j=0;j<3;j++) {
        min[j]=Math.min(min[j],tri[i][j]); max[j]=Math.max(max[j],tri[i][j]);
      } else assert.ok(Math.abs(Math.hypot(...tri[i])-1)<1e-8);
    }
    const [a,b,c,na,nb,nc]=tri, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
    assert.ok(aire>1e-12,piece.nom+' : triangle dégénéré');
    for(const n of [na,nb,nc]) assert.ok(dot(f,n)/aire>1e-8,piece.nom+' : normale inversée');
    if(Math.hypot(...sub(na,nb))>1e-5) lisses++;
    volume+=dot(a,cross(b,c))/6;
    for(let i=0;i<3;i++) {
      const a=JSON.stringify(tri[i]), b=JSON.stringify(tri[(i+1)%3]);
      const cle=a<b?a+'|'+b:b+'|'+a, valeurs=aretes.get(cle)||[];
      valeurs.push(a<b?1:-1); aretes.set(cle,valeurs);
    }
  }
  for(const sens of aretes.values()) {
    assert.equal(sens.length,2,piece.nom+' : arête ouverte');
    assert.equal(sens[0]+sens[1],0,piece.nom+' : winding');
  }
  assert.ok(volume>0,piece.nom+' : volume signé positif');
  assert.ok(lisses>0,piece.nom+' : normales lisses');
  return {min,max};
}

test('module autonome, placement et taille',()=>{
  const {poste,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const p=poste.placement;
  assert.equal(p.recul.length,2); assert.ok(p.recul.every(Number.isFinite));
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.equal(p.souplesse,0); assert.equal(p.raccord,0); assert.ok(p.pas>0&&p.rayon>=.38);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1]) test('LOD '+niveau+' : topologie, dimensions, joints, matériaux et budget',()=>{
  const {creer}=charger();
  for(const graine of graines) {
    const pieces=creer({graine,niveau});
    assert.equal(pieces.length,4); assert.equal(new Set(pieces.map(p=>p.nom)).size,4);
    const nombre=pieces.reduce((s,p)=>s+p.tri.length,0);
    assert.equal(nombre,niveau===0?1144:144);
    assert.ok(nombre<=(niveau===0?1200:150));
    for(const cote of ['gauche','droite']) {
      const coque=verifier(pieces.find(p=>p.nom.endsWith('coque-'+cote)));
      const joint=verifier(pieces.find(p=>p.nom.endsWith('joint-'+cote)));
      assert.ok(Math.abs(coque.max[1]-.15)<1e-10);
      assert.ok(Math.abs(coque.min[1]-.008)<1e-10);
      assert.equal(joint.min[1],0);
      assert.ok(joint.max[1]>=.008&&joint.max[1]<=.009);
      const longueur=coque.max[0]-coque.min[0], largeur=coque.max[2]-coque.min[2];
      assert.ok(longueur>.47&&longueur<.51);
      assert.ok(largeur>.22&&largeur<.25);
      assert.ok(joint.max[0]>coque.max[0]&&joint.min[0]<coque.min[0]);
      assert.ok(joint.max[2]>coque.max[2]&&joint.min[2]<coque.min[2]);
      assert.ok(cote==='gauche'?joint.max[2]<-.02:joint.min[2]>.02);
    }
    // Les deux bulles sont la même géométrie translatée de 312 mm.
    for(const partie of ['coque','joint']) {
      const a=pieces.find(p=>p.nom.endsWith(partie+'-gauche'));
      const b=pieces.find(p=>p.nom.endsWith(partie+'-droite'));
      for(let i=0;i<a.tri.length;i++) for(let j=0;j<3;j++) {
        assert.ok(Math.hypot(...sub(b.tri[i][j],a.tri[i][j]).map((v,k)=>v-(k===2?.312:0)))<1e-10);
      }
    }
  }
});
test('déterminisme, saisons et vent neutres, graines distinctes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const valeurs=[];
    for(const graine of graines) {
      const o=Object.freeze({graine,niveau}); const h=hash(a.creer(o)); valeurs.push(h);
      a.creer({graine:'intercalaire',niveau:1-niveau});
      assert.equal(hash(a.creer(o)),h); assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons) assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }
    assert.equal(new Set(valeurs).size,graines.length);
  }
});
test('replis hors domaine et indépendance des tableaux',()=>{
  const {creer}=charger(), h=hash(creer());
  for(const o of [null,false,0,'capot',{}]) assert.equal(hash(creer(o)),h);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]]) assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,NaN,Infinity,2,-1,'1']) assert.equal(hash(creer({niveau})),h);
  for(const niveau of [0,1]) {
    const o={graine:46,niveau}, a=creer(o),b=creer(o),attendu=hash(b);
    a[0].couleur[0]=42; a[0].tri[0][0][0]=42; a[0].tri[0][3][0]=42;
    assert.equal(hash(b),attendu); assert.equal(hash(creer(o)),attendu);
  }
});
