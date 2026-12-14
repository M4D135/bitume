import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/frein-main.js',import.meta.url),'utf8');
const interdit=()=>{throw Error('dépendance interdite');};
const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
const temoin={};const contexte=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
new vm.Script(source).runInContext(contexte,{timeout:1000});
const poste=contexte.BITUME.poste['frein-main'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a),json=JSON.stringify;
const graines=[0,1,-17,0xffffffff,203,'frein','',NaN];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.375]);
function volumes(p){
  const edges=new Map();let volume=0;
  for(const [a,b,c] of p.tri){
    volume+=dot(a,cross(b,c))/6;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const x=json(u),y=json(v),k=x<y?x+'|'+y:y+'|'+x;
      const e=edges.get(k)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(k,e);
    }
  }
  for(const e of edges.values())assert.ok(e[0]===2&&e[1]===0,p.nom+' arête fermée orientée');
  assert.ok(volume>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0;const noms=new Set();let bas=Infinity;
  for(const p of pieces){
    assert.match(p.nom,/^poste-frein-main-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'frein-main');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(norm(n)>1e-10,p.nom+' triangle non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(norm(v)-1)<1e-9);assert.ok(dot(n,v)>0,p.nom+' normale sortante');}
      for(const v of t.slice(0,3)){bas=Math.min(bas,v[1]);assert.ok(v[1]>=-1e-9&&Math.hypot(v[0],v[2])<=poste.placement.rayon);}
    }volumes(p);
  }
  assert.equal(bas,0);assert.equal(total,niveau===1?68:500);assert.ok(total<=(niveau===1?70:500));
}
// Regroupe les sections distantes le long de x et récupère leur barycentre.
function centres(p){
  const pts=Array.from(new Map(p.tri.flatMap(t=>t.slice(0,3)).map(v=>[json(v),v])).values()).sort((a,b)=>b[0]-a[0]);
  const groupes=[];for(const v of pts){let g=groupes.at(-1);if(!g||g.at(-1)[0]-v[0]>.02){g=[];groupes.push(g);}g.push(v);}
  return groupes.map(g=>[0,1,2].map(i=>g.reduce((s,v)=>s+v[i],0)/g.length));
}
test('enveloppe isolée, placement et source',()=>{
  assert.equal(contexte.BITUME.poste.temoin,temoin);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.pas>0&&p.rayon>0);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
});
test('triangles, normales, volumes, budgets et déterminisme',()=>{
  for(const niveau of [0,1])for(const graine of graines){
    const o={niveau,graine};const p=poste.creer(o);verifier(p,niveau);assert.equal(json(p),json(poste.creer(o)));
  }
  assert.notEqual(json(poste.creer({graine:0})),json(poste.creer({graine:1})));
  verifier(poste.creer(),0);verifier(poste.creer(null),0);
});
test('cotes : levier 200 mm et âme de câble 1 m aux deux LOD',()=>{
  for(const niveau of [0,1]){
    const p=poste.creer({niveau}),find=n=>p.find(x=>x.nom==='poste-frein-main-'+n);
    const a=centres(find('ame-acier')),b=centres(find('gaine-noire'));
    assert.equal(a.length,2);assert.equal(b.length,4);assert.ok(norm(sub(a[1],b[0]))<1e-9);
    const c=[...a,...b.slice(1)];let longueur=0;for(let i=1;i<c.length;i++)longueur+=norm(sub(c[i],c[i-1]));
    assert.ok(Math.abs(longueur-1)<1e-9);assert.ok(Math.abs(norm(sub(a[0],a[1]))-.04)<1e-9);
    const d=[Math.cos(.43),Math.sin(.43),0],pivot=[0,.043,0];
    const fin=find(niveau===1?'poignee-moletee':'bouton-deverrouillage');
    const l=Math.max(...fin.tri.flatMap(t=>t.slice(0,3).map(v=>dot(sub(v,pivot),d))));assert.ok(Math.abs(l-.2)<1e-9);
    assert.ok(find('secteur-crante'));assert.ok(find('poignee-moletee'));
  }
});
test('invariance saisonnière mécanique et vent',()=>{
  for(const niveau of [0,1])for(const saison of saisons)assert.equal(json(poste.creer({niveau,saison,vent:1})),json(poste.creer({niveau,saison:'automne',vent:0})));
});
test('cran synthétique : PCM déterministe, crête, DC et extrémités',()=>{
  for(const taux of [8000,44100,48000,96000]){
    const o={taux,graine:203,force:1};const s=poste.creerSonCran(o);assert.equal(json(s),json(poste.creerSonCran(o)));
    for(const c of [s.gauche,s.droite]){
      assert.equal(Object.prototype.toString.call(c),'[object Float32Array]');assert.equal(c.length,Math.round(.065*taux));
      let max=0,somme=0;for(const x of c){assert.ok(Number.isFinite(x));max=Math.max(max,Math.abs(x));somme+=x;}
      assert.ok(max>.05&&max<.9);assert.ok(Math.abs(somme/c.length)<1e-7);assert.equal(Math.abs(c[0]),0);assert.equal(Math.abs(c.at(-1)),0);
    }
  }
  assert.ok(poste.creerSonCran({force:0}).gauche.every(x=>x===0));
});
