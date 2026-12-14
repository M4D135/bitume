import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/rayons-soleil-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rayons-soleil-e.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'forêt',''];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const copier=v=>JSON.parse(JSON.stringify(v));
function charger() {
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math), appels={sin:0,cos:0,sqrt:0};
  for(const k of Object.keys(appels)) Object.defineProperty(math,k,{value:x=>{appels[k]++;return Math[k](x);}});
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:Object.freeze({now:interdit('performance.now')}),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,api:ctx.BITUME.poste['rayons-soleil-e'],appels};
}
const options=Object.freeze({soleil:Object.freeze([.68,.34,-.65]),
  camera:Object.freeze({pos:Object.freeze([0,1.35,0]),yaw:0}),graine:46,temps:0});
function verifier(nappes,soleil,sol=0) {
  assert.ok(Array.isArray(nappes));assert.equal(nappes.length,14);
  const norme=Math.hypot(...soleil);
  for(const n of nappes) {
    assert.deepEqual(Object.keys(n).sort(),['direction','largeur','longueur','opacite','position']);
    for(const v of [n.position,n.direction]) {assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    assert.ok(Math.abs(Math.hypot(...n.direction)-1)<1e-12);
    for(let i=0;i<3;i++) assert.ok(Math.abs(n.direction[i]+soleil[i]/norme)<1e-12);
    assert.ok(n.position[1]>=sol+6 && n.position[1]<=sol+15);
    assert.ok(Number.isFinite(n.longueur)&&n.longueur>0&&n.longueur<=46);
    assert.ok(Number.isFinite(n.largeur)&&n.largeur>=.39&&n.largeur<=3.25);
    assert.ok(Number.isFinite(n.opacite)&&n.opacite>=0&&n.opacite<=.125);
    if(soleil[1]>0) assert.ok(n.position[1]+n.direction[1]*n.longueur>=sol+.59);
    else assert.equal(n.opacite,0);
  }
}

test('module autonome, taille et registre',()=>{
  const {ctx,api}=charger();assert.equal(typeof api.calculer,'function');assert.equal(typeof api.creer,'function');
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['rayons-soleil-e','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random\b/);
});
test('14 nappes, vecteurs unitaires, cotes, terrain, jour et nuit',()=>{
  const {api}=charger();
  for(const graine of graines) for(const soleil of [[.68,.34,-.65],[1,.07,0],[0,1,0],[.4,-.3,-1]]) {
    for(const sol of [0,51]) verifier(api.calculer({...options,graine,soleil,camera:{pos:[4,sol+1.35,-3],yaw:.4,sol}}),soleil,sol);
  }
});
test('graines, temps, options immuables et instances indépendantes',()=>{
  const a=charger().api,b=charger().api;
  const empreintes=new Set();
  for(const graine of graines){
    const o=Object.freeze({...options,graine});const h=empreinte(a.calculer(o));empreintes.add(h);
    a.calculer({...o,graine:'autre',temps:20});assert.equal(empreinte(a.calculer(o)),h);
    assert.equal(empreinte(b.calculer(o)),h);
  }
  assert.equal(empreintes.size,graines.length);
  const p=a.creer(),q=a.creer();const n=p.calculer(options),h=empreinte(n);
  q.calculer({...options,temps:15});assert.equal(empreinte(n),h);
  assert.notEqual(empreinte(p.calculer({...options,temps:15})),h);
  assert.equal(empreinte(p.calculer(options)),h);
});
test('identités conservées, aucune création de vecteurs par calcul, budget trigonométrique',()=>{
  const {api,appels}=charger();const p=api.creer();
  const n=p.calculer(options),obj=n.slice(),pos=n.map(x=>x.position),dir=n.map(x=>x.direction);
  for(const k of Object.keys(appels)) appels[k]=0;
  for(let i=0;i<100;i++) {
    const r=p.calculer({...options,temps:i/60});assert.equal(r,n);
    for(let j=0;j<14;j++){assert.equal(r[j],obj[j]);assert.equal(r[j].position,pos[j]);assert.equal(r[j].direction,dir[j]);}
  }
  // Deux trigonométries d'animation communes + deux pour yaw, une racine solaire.
  assert.equal(appels.sin+appels.cos,400);assert.equal(appels.sqrt,100);
  p.calculer({...options,graine:'nouvelle'});assert.equal(n[0].position,pos[0]);
});
test('opacités non uniformes, variations lentes et disparition sans saut visible',()=>{
  const {api}=charger();
  for(const graine of graines) {
    const o={...options,graine};const a=copier(api.calculer(o));
    const valeurs=a.map(x=>x.opacite).filter(x=>x>1e-5);
    assert.ok(valeurs.length>=4);assert.ok(new Set(valeurs).size>=4);
    const b=api.calculer({...o,temps:1/60});
    for(let i=0;i<14;i++){assert.ok(Math.abs(a[i].opacite-b[i].opacite)<.001);assert.ok(Math.abs(a[i].largeur-b[i].largeur)<.002);}
  }
  let avant;
  let sauts=0;
  for(let i=0;i<4800;i++) {
    const o={...options,camera:{pos:[-60+i*.025,1.35,-3],yaw:0}};
    const n=copier(api.calculer(o));
    if(avant) for(let j=0;j<14;j++) {
      const a=avant[j],b=n[j],d=Math.hypot(...a.position.map((v,k)=>v-b.position[k]));
      if(d>1){sauts++;assert.ok(a.opacite<1e-5&&b.opacite<1e-5);}
      else assert.ok(d<1e-7,'pas de glissement avec la caméra');
      assert.ok(Math.abs(a.opacite-b.opacite)<.002);
    }
    avant=n;
  }
  assert.ok(sauts>=14);
});
test('entrées manquantes, vecteurs objet, grands nombres et NaN',()=>{
  const {api}=charger();const def=empreinte(api.calculer());
  for(const o of [null,{},false,{soleil:[0,0,0]},{soleil:[NaN,Infinity,-Infinity],graine:NaN,temps:NaN}]) assert.equal(empreinte(api.calculer(o)),def);
  const a=empreinte(api.calculer(options));
  assert.equal(empreinte(api.calculer({...options,soleil:{x:.68,y:.34,z:-.65},camera:{position:{x:0,y:1.35,z:0},yaw:0}})),a);
  for(const n of api.calculer({soleil:[Number.MAX_VALUE,Number.MAX_VALUE,0],camera:[Number.MAX_VALUE,0,-Number.MAX_VALUE],temps:Number.MAX_VALUE})) {
    assert.ok(n.position.every(Number.isFinite)&&n.direction.every(Number.isFinite)&&Number.isFinite(n.opacite));
  }
});
