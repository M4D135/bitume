import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/track-map-full.js', import.meta.url), 'utf8');
const contexte = vm.createContext({});
vm.runInContext(source, contexte);
const poste = contexte.BITUME.poste['track-map-full'];
const creer = o => poste.creer(o);
const nombre = p => p.reduce((n, a) => n + a.tri.length, 0);
const json = x => JSON.stringify(x);
const parNom = (p, suffixe) => p.find(a => a.nom === 'poste-track-map-full-' + suffixe);
const matieres = new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const minus = (a,b) => a.map((v,i) => v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const tour = Array.from({length: 1024}, (_,i) => {
  const t = 2*Math.PI*i/1024;
  return [190*Math.cos(t)*(1+.12*Math.sin(3*t)),90*Math.sin(t)];
});
const six = Array.from({length: 6}, (_,i) => ({position:i/6,equipe:i%4}));
function verifier(pieces, niveau) {
  assert.ok(pieces.length>0 && pieces.length<=14);
  assert.ok(nombre(pieces)<= (niveau===1?500:4000));
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const mini=[Infinity,Infinity,Infinity],maxi=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces) {
    assert.match(p.nom,/^poste-track-map-full-/);
    assert.equal(p.groupe,'track-map-full');
    assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3 && p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const aretes=new Map();
    let volume=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) assert.ok(v.length===3 && v.every(Number.isFinite));
      const [a,b,c,...ns]=t;
      const f=cross(minus(b,a),minus(c,a));
      assert.ok(Math.hypot(...f)>1e-16, 'triangle non dégénéré '+p.nom);
      volume+=dot(a,cross(b,c))/6;
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)>0,'normale extérieure '+p.nom);}
      for(const [u,v] of [[a,b],[b,c],[c,a]]) {
        const x=json(u),y=json(v),k=x<y?x+'|'+y:y+'|'+x;
        const n=aretes.get(k)||[0,0];n[0]++;n[1]+=x<y?1:-1;aretes.set(k,n);
      }
      for(const v of [a,b,c]) for(let i=0;i<3;i++){mini[i]=Math.min(mini[i],v[i]);maxi[i]=Math.max(maxi[i],v[i]);}
    }
    assert.ok(volume>0,'volume orienté '+p.nom);
    for(const n of aretes.values()) assert.ok(n[0]===2 && n[1]===0,'arête fermée '+p.nom);
  }
  assert.ok(Math.abs(maxi[2]-mini[2]-.2)<1e-9,'largeur');
  assert.ok(Math.abs(maxi[1]-mini[1]-.15)<1e-9,'hauteur');
  assert.ok(Math.abs(mini[1])<1e-9 && mini[0]>=0 && maxi[0]<=.010001);
}
test('enveloppe, placement et limite du fichier',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/Math\.random\b|\bDate\b|\bfetch\s*\(|\bdocument\b/);
  assert.ok(poste.placement.recul.length===2 && poste.placement.recul.every(Number.isFinite));
  assert.ok(poste.placement.pas>0 && poste.placement.souplesse===0 && poste.placement.rayon>=.125 && poste.placement.raccord===0);
});
test('maillages fermés, normales, cotes et budgets sur les deux LOD',()=>{
  for(const niveau of [0,1]) for(const o of [{},{curseurs:six},{curseurs:[]},{circuit:tour,curseurs:six},{circuit:{x:Float32Array.from(tour,p=>p[0]),z:Float32Array.from(tour,p=>p[1])},curseurs:six},{circuit:[[NaN,0],[Infinity,0],[1,1]],curseurs:[null,{position:NaN,equipe:Infinity}]},{curseurs:[0,1,2,3].map(equipe=>({equipe,position:.2}))}]) verifier(creer({...o,niveau}),niveau);
});
test('double boucle, départ et trois secteurs identifiables aux deux niveaux',()=>{
  for(const niveau of [0,1]) {
    const p=creer({niveau}), n=niveau===1?18:112;
    assert.equal(parNom(p,'double-ambre').tri.length,16*n);
    assert.equal(parNom(p,'depart').tri.length,12);
    assert.equal(parNom(p,'secteurs').tri.length,60);
    const q=creer({niveau,secteurs:[.05,.4,.7]});
    assert.notEqual(json(parNom(p,'secteurs')),json(parNom(q,'secteurs')));
    assert.equal(json(parNom(p,'double-ambre')),json(parNom(q,'double-ambre')));
  }
});
test('curseurs par équipe, déplacement, boucle et carte fournie par FERRO',()=>{
  for(const niveau of [0,1]) {
    const p=creer({niveau});
    const couleurs=p.filter(x=>x.nom.includes('-equipe-')).map(x=>json(x.couleur));
    assert.equal(new Set(couleurs).size,4);
    const a=creer({niveau,circuit:tour,curseurs:[{position:.25,equipe:1}]});
    const b=creer({niveau,circuit:tour,curseurs:[{position:.5,equipe:1}]});
    const c=creer({niveau,circuit:tour,curseurs:[{position:1.25,equipe:1}]});
    assert.notEqual(json(parNom(a,'equipe-1')),json(parNom(b,'equipe-1')));
    assert.equal(json(a),json(c));
    assert.notEqual(json(parNom(a,'double-ambre')),json(parNom(p,'double-ambre')));
  }
});
test('déterminisme, saisons neutres, aucun état partagé entre les créations',()=>{
  for(const niveau of [0,1]){
    const reference=json(creer({niveau,graine:86}));
    for(const saison of ['printemps','ete','automne','hiver']) assert.equal(json(creer({niveau,graine:86,saison,vent:1})),reference);
    const p=creer({niveau,graine:86});p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
    assert.equal(json(creer({niveau,graine:86})),reference);
  }
});
