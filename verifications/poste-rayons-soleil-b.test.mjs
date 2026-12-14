import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/rayons-soleil-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rayons-soleil-b.js'});
const nom='rayons-soleil-b';
const soleil=[.83,.31,.46];
const graines=[0,1,430,20261214,-17,0xffffffff,'or automnal',''];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const copie=v=>JSON.parse(JSON.stringify(v));
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:Object.freeze({now:interdit('performance.now')}),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  return contexte.BITUME.poste[nom];
}
function verifier(nappes,astre){
  assert.ok(Array.isArray(nappes)); assert.equal(nappes.length,14);
  const positions=new Set(), longueurs=new Set(), largeurs=new Set();
  for(const a of nappes){
    assert.deepEqual(Object.keys(a).sort(),['direction','largeur','longueur','opacite','position']);
    for(const v of [a.position,a.direction]){
      assert.ok(Array.isArray(v)); assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));
    }
    assert.ok(Math.abs(Math.hypot(...a.direction)-1)<1e-12);
    assert.ok(Number.isFinite(a.longueur)&&a.longueur>=7&&a.longueur<=55);
    assert.ok(Number.isFinite(a.largeur)&&a.largeur>=.29&&a.largeur<=3.10);
    assert.ok(Number.isFinite(a.opacite)&&a.opacite>=0&&a.opacite<=.24);
    assert.ok(a.position[1]>=.37&&a.position[1]<=16.51);
    const fin=a.position[1]+a.direction[1]*a.longueur;
    assert.ok(fin>=.37-1e-10,'jamais sous le sol');
    if(astre){
      const n=Math.hypot(...astre);
      assert.ok(a.direction.every((v,i)=>Math.abs(v+astre[i]/n)<1e-12),'photons à l’opposé de l’astre');
    }
    positions.add(JSON.stringify(a.position));longueurs.add(a.longueur);largeurs.add(a.largeur);
  }
  assert.equal(positions.size,14);assert.ok(longueurs.size>1||nappes.every(a=>a.longueur===55));
  assert.equal(largeurs.size,14);
}
test('module autonome, 14 nappes, unités, budget et tailles',()=>{
  const effet=charger();
  assert.equal(typeof effet.calculer,'function');assert.equal(typeof effet.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  for(const graine of graines){
    const a=effet.calculer({soleil,camera:[0,1.7,0],graine,temps:1.6});
    verifier(a,soleil);
    assert.ok(new Set(a.map(v=>v.opacite)).size>=8,'opacités différenciées');
    assert.ok(a.some(v=>v.opacite>.02));assert.ok(a.some(v=>v.largeur<.8));
  }
});
test('déterminisme intercalé, graines diverses et entrées préservées',()=>{
  const a=charger(),b=charger(),h=new Set();
  for(const graine of graines){
    const o=Object.freeze({graine,soleil:Object.freeze(soleil.slice()),camera:Object.freeze({position:Object.freeze([21,1.7,-8]),direction:Object.freeze([.9,0,.4])}),temps:14.5});
    const initial=empreinte(o),attendu=empreinte(a.calculer(o));h.add(attendu);
    a.calculer({soleil:[0,1,0],graine:'autre',temps:99});
    assert.equal(empreinte(a.calculer(o)),attendu);assert.equal(empreinte(b.calculer(o)),attendu);
    assert.equal(empreinte(o),initial);
  }
  assert.equal(h.size,graines.length);
});
test('tampon et vecteurs réutilisés ; instances indépendantes',()=>{
  const e=charger(),a=e.calculer({soleil}),refs=Array.from(a),p=refs.map(v=>v.position),d=refs.map(v=>v.direction);
  const autre=e.creer(),initial=autre.calculer({soleil}),hash=empreinte(initial);
  for(let f=0;f<720;f++){
    const v=e.calculer({soleil,camera:[f*.2,1.7,-f*.1],temps:f/60});
    assert.equal(v,a);
    for(let i=0;i<14;i++){assert.equal(v[i],refs[i]);assert.equal(v[i].position,p[i]);assert.equal(v[i].direction,d[i]);}
  }
  assert.notEqual(a,initial);assert.equal(empreinte(initial),hash);
});
test('mouvement continu, axes fixes et remise en place à alpha nul',()=>{
  const e=charger();
  let avant=copie(e.calculer({soleil,camera:[0,1.7,0],graine:430,temps:0})),basculements=0;
  for(let f=1;f<=1600;f++){
    const a=e.calculer({soleil,camera:[f*.15,1.7,0],graine:430,temps:f/60});
    for(let i=0;i<14;i++){
      const v=a[i],p=avant[i],dist=Math.hypot(...v.position.map((x,j)=>x-p.position[j]));
      assert.ok(Math.abs(v.opacite-p.opacite)<.025,'pas de scintillement brutal');
      if(dist>1){basculements++;assert.ok(Math.max(v.opacite,p.opacite)<.002,'recyclage invisible');}
      else assert.ok(dist<.004,'glissement lent, non solidaire de la caméra');
      assert.ok(Math.abs(v.largeur-p.largeur)<.006);
    }
    avant=copie(a);
  }
  assert.ok(basculements>0);
});
test('horizon, nuit, zénith, formats de vecteurs et entrées non finies',()=>{
  const e=charger();
  const defaut=empreinte(e.calculer());
  for(const o of [undefined,null,{},false,{graine:NaN,temps:Infinity}])assert.equal(empreinte(e.calculer(o)),defaut);
  for(const s of [[0,1,0],[1,.001,0],[1,0,0],[.5,-.4,.2],[-1,.3,0]]){
    const a=e.calculer({soleil:s});verifier(a,s);
    if(s[1]<=0.001)assert.ok(a.every(v=>v.opacite===0));
  }
  for(const o of [{soleil:[0,0,0]},{soleil:[NaN,Infinity,-Infinity],camera:[NaN,Infinity,-Infinity]},
    {soleil:[Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE],camera:{position:[1e307,0,-1e307],direction:[Number.MAX_VALUE,0,1]},temps:Number.MAX_VALUE},
    {soleil:{x:.83,y:.31,z:.46},camera:{position:{x:1,y:2,z:3}}}])verifier(e.calculer(o));
  const a=empreinte(e.calculer({soleil,camera:[1,2,3]}));
  assert.equal(empreinte(e.calculer({soleil:{direction:{x:.83,y:.31,z:.46}},camera:{position:{x:1,y:2,z:3}}})),a);
  const niveau=y=>e.calculer({soleil:[1,y,0]}).reduce((sum,v)=>sum+v.opacite,0);
  assert.ok(niveau(.04)<niveau(.15)); assert.ok(niveau(.15)>niveau(.001));
});
