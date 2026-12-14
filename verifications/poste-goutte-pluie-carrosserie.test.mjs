import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/goutte-pluie-carrosserie.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/goutte-pluie-carrosserie.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const surfaces=Object.freeze([
  Object.freeze({mat:'carbone',longueur:.12,largeur:.09,normale:Object.freeze([0,1,0])}),
  Object.freeze({mat:'inox',longueur:.12,largeur:.09,origine:Object.freeze([.2,.3,.4]),normale:Object.freeze([1,1,0]),u:Object.freeze([1,0,0])})
]);
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),performance:{now:interdit('now')},require:interdit('require')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return contexte.BITUME.poste['goutte-pluie-carrosserie'];
}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-12)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
function verifier(f,e){
  const n=f.dessiner(e);assert.equal(n,e.actives);assert.ok(n<=e.capacite);
  let total=0;
  for(const g of e.gouttes){
    if(!g.active)continue;
    const {d,u,v,du,dv,objet:o}=g,s=e.surfaces[g.surface];
    assert.ok([d,u,v,du,dv,...o.p,...o.s,...o.r,...o.color].every(Number.isFinite));
    assert.ok(d>=f.MIN&&d<=f.MAX);
    assert.ok(Math.hypot(du,dv)<=.024+1e-12);
    for(const k of [0,2])assert.ok(o.s[k]>=f.MIN-1e-12&&o.s[k]<=f.MAX+1e-12);
    proche(o.s[0]*o.s[2],d*d);proche(o.s[1],.84*d);
    const w=Math.hypot(du,dv),c=w>1e-8?du/w:1,k=w>1e-8?dv/w:0;
    assert.ok(Math.abs(u)+.5*Math.hypot(o.s[0]*c,o.s[2]*k)<=s.L*.5+1e-12);
    assert.ok(Math.abs(v)+.5*Math.hypot(o.s[0]*k,o.s[2]*c)<=s.l*.5+1e-12);
    proche(dot(sub(o.p,s.origine),s.n),.00003);
    assert.equal(o.mat,19);assert.equal(o.shape,f.NOM);
    total+=f.volume(d);
  }
  proche(total+e.ecoule+e.evapore,e.recu,1e-11);
  assert.equal(new Set(e.objets.slice(0,n)).size,n);
  assert.ok(e.objets.slice(n).every(x=>x===null));
}
test('enveloppe autonome, calotte ouverte orientée et budget',()=>{
  const f=charger();assert.equal(f.FORME.length,140);assert.ok(Buffer.byteLength(source)<=14000);
  assert.ok(f.FORME.length*256<=35840);
  for(const t of f.FORME){
    assert.equal(t.length,6);assert.ok(t.flat().every(Number.isFinite));
    for(const p of t.slice(0,3)){proche(Math.hypot(...p),.5);assert.ok(p[1]>=0);}
    const face=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...face)>1e-6);
    for(const n of t.slice(3)){proche(Math.hypot(...n),1);assert.ok(dot(face,n)>0);}
  }
});
test('fusion, conservation de volume et excès évacué',()=>{
  const f=charger(),e=f.creer({surfaces,densite:0});
  assert.ok(f.deposer(e,0,0,0,.003));assert.ok(f.deposer(e,0,.001,0,.003));
  f.mettreAJour(e,1/60,1);assert.equal(e.actives,1);assert.equal(e.fusion,1);
  proche(e.gouttes[0].d,Math.cbrt(2)*.003);proche(e.gouttes[0].u,.0005);verifier(f,e);
  assert.ok(f.deposer(e,0,.0005,0,.005));f.mettreAJour(e,1/60,1);
  assert.equal(e.actives,0);assert.equal(e.fusion,2);proche(e.ecoule,e.recu);verifier(f,e);
});
test('glissement dirigé, rétention, bords et séchage',()=>{
  const f=charger(),e=f.creer({surfaces,densite:0});
  assert.ok(f.deposer(e,0,0,0,.004));assert.ok(f.deposer(e,1,0,0,.004));
  f.mettreAJour(e,1,1);proche(e.gouttes[0].u,0);assert.ok(e.gouttes[1].u>.001);
  f.mettreAJour(e,1,1,[0,-9.81,0],[90,0,0]);assert.ok(e.gouttes[0].u>.001);verifier(f,e);
  for(let i=0;i<30;i++)f.mettreAJour(e,1,1,[0,-9.81,0],[90,0,0]);assert.equal(e.actives,0);assert.ok(e.ecoule>0);verifier(f,e);
  assert.ok(f.deposer(e,0,0,0,.0021));for(let i=0;i<6;i++)f.mettreAJour(e,1,0);assert.equal(e.actives,0);assert.ok(e.evapore>0);verifier(f,e);
});
test('déterminisme, cadence fixe et pools inchangés',()=>{
  const f=charger(),h=charger();
  for(const graine of [0,1,236,-17,'pluie','']){
    const a=f.creer({surfaces,graine}),b=h.creer({surfaces,graine}),g=a.gouttes.slice(),o=g.map(x=>x.objet),p=o.map(x=>x.p),r=o.map(x=>x.r),s=o.map(x=>x.s),sortie=a.objets;
    for(let i=0;i<120;i++){f.mettreAJour(a,1/60,.8,[0,-9.81,0],[20,0,5]);f.dessiner(a);}
    for(let i=0;i<240;i++)h.mettreAJour(b,1/120,.8,[0,-9.81,0],[20,0,5]);
    verifier(f,a);verifier(h,b);assert.equal(hash(a.gouttes),hash(b.gouttes));assert.equal(a.graine,b.graine);assert.equal(a.objets,sortie);
    for(let i=0;i<g.length;i++){assert.equal(a.gouttes[i],g[i]);assert.equal(g[i].objet,o[i]);assert.equal(o[i].p,p[i]);assert.equal(o[i].r,r[i]);assert.equal(o[i].s,s[i]);}
  }
});
test('bornes, paramètres non finis, surfaces non compatibles, saisons et état sec',()=>{
  const f=charger(),e=f.creer({surfaces:[...surfaces,{mat:16,longueur:1,largeur:1},{mat:'inox',longueur:NaN,largeur:1}],capacite:999});
  assert.equal(e.capacite,256);assert.equal(e.surfaces.length,2);
  for(const t of [NaN,Infinity,-1,0])assert.equal(f.mettreAJour(e,t,1),0);
  assert.equal(f.deposer(e,0,NaN,0,.003),false);assert.equal(f.deposer(e,0,0,0,Infinity),false);assert.equal(f.deposer(e,'length',0,0,.003),false);
  f.mettreAJour(e,1,NaN,[NaN,Infinity,-Infinity],[NaN,Infinity,-Infinity]);assert.equal(e.actives,0);verifier(f,e);
  const hashes=['printemps','ete','automne','hiver'].map(saison=>{const a=f.creer({surfaces,graine:236,saison});f.mettreAJour(a,1,1);verifier(f,a);return hash(a.gouttes);});assert.equal(new Set(hashes).size,1,'pluie liquide indépendante de la saison');
  const vide=f.creer({surfaces:[]});f.mettreAJour(vide,1,1);verifier(f,vide);
});
