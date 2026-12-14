import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/framboisier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/framboisier.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,38,20261214,-17,0x7fffffff,0xffffffff,'framboisier','framboisière',''];
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compte=p=>p.reduce((s,x)=>s+x.tri.length,0);
const attendu={printemps:[3228,396],ete:[3564,396],automne:[3228,396],hiver:[372,84]};
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['framboisier','temoin']);
  return {placement:c.BITUME.poste.framboisier.placement,creer(options){
    c.options=options;try{return vm.runInContext('BITUME.poste.framboisier.creer(options)',c,{timeout:2000});}finally{delete c.options;}
  }};
}
function verifier(p,saison,niveau){
  assert.ok(Array.isArray(p)&&p.length>=1&&p.length<=14);
  const noms=new Set(),aretes=new Map();let minY=Infinity,maxY=-Infinity,rayon=0,lisses=0,volume=0;
  // Les deux matières des folioles se rejoignent : contrôler les arêtes sur
  // l'ensemble des pièces, et non séparément sur le dessus et le revers.
  for(const x of p){
    assert.match(x.nom,/^poste-framboisier-.+$/);assert.ok(!noms.has(x.nom));noms.add(x.nom);
    assert.equal(x.groupe,'framboisier');assert.ok([26,27,18.125].includes(x.mat));
    assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(x.tri.length>0);
    for(const t of x.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle dégénéré');
      volume+=dot(a,cross(b,c))/6;
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale inversée');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
      }
    }
  }
  for(const e of aretes.values()){assert.equal(e[0],2,'arête ouverte ou dupliquée');assert.equal(e[1],0,'orientation de l’arête');}
  assert.ok(volume>0&&lisses>0);
  assert.equal(compte(p),attendu[saison][niveau]);assert.ok(compte(p)<=(niveau?400:3600));
  assert.ok(Math.abs(minY)<1e-8&&maxY>=1.49&&maxY<=1.53&&rayon<=.93);
  assert.equal(noms.has('poste-framboisier-revers'),saison!=='hiver');
  assert.equal(noms.has('poste-framboisier-petales'),saison==='printemps');
  assert.equal(noms.has('poste-framboisier-fruits'),saison==='ete'||saison==='automne');
  if(saison==='hiver')assert.equal(p.length,1);
  else{const rev=p.find(x=>x.nom.endsWith('revers')),feuilles=p.filter(x=>x.nom.includes('feuille-'));assert.ok(feuilles.every(x=>rev.couleur.reduce((s,v)=>s+v,0)>x.couleur.reduce((s,v)=>s+v,0)));}
}
test('framboisier : module autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Array.from(placement.recul),[.65,3.8]);assert.ok(placement.pas>0&&placement.rayon>0&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  verifier(creer(), 'automne',0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|importScripts)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('framboisier : géométrie, normales, cotes, saisons, LOD '+niveau,()=>{
  const {creer}=charger();for(const saison of saisons)for(const graine of graines)verifier(creer({graine,saison,niveau,vent:typeof graine==='number'?(graine%2?1:-1):0}),saison,niveau);
});
test('framboisier : déterminisme, graine, vent et repli',()=>{
  const a=charger(),b=charger();
  for(const saison of saisons)for(const niveau of [0,1]){
    const o=Object.freeze({graine:38,saison,niveau,vent:.4}),h=hash(a.creer(o));
    a.creer({graine:39,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:39})),h);assert.notEqual(hash(a.creer({...o,vent:-.4})),h);
    const p=a.creer(o);p[0].couleur[0]=123;assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN,vent:Infinity,niveau:'1',saison:'inconnue'}])assert.equal(hash(a.creer(o)),h);
  assert.notEqual(hash(a.creer({saison:'ete'})),h);
});
