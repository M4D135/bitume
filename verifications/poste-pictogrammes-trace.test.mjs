import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pictogrammes-trace.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pictogrammes-trace.js'});
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const attendus=['fleche','drapeau','caution','essence','pneu','chronometre','tour','radio',
  'volant','frein','moteur','batterie','temperature','phare','pluie','soleil','vent','route',
  'carte','casque','cle','son','reglages','camera'];
function charger() {
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),
    Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),
    setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['pictogrammes-trace','temoin']);
  return contexte.BITUME.poste['pictogrammes-trace'];
}

test('registre autonome, taille et catalogue exact',()=>{
  const p=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Array.from(p.noms),attendus);
  assert.equal(Object.keys(p.catalogue).length,24);
  assert.equal(p.creer(),p);
  assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.catalogue)&&Object.isFrozen(p.noms));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random/);
});

test('24 formes distinctes, 3 à 8 traits, cotes et segments non dégénérés',()=>{
  const p=charger(), hashes=new Set();
  let total=0;
  for(const nom of p.noms) {
    const d=p.obtenir(nom), plat=[];
    assert.equal(d.nom,nom);
    assert.ok(Object.isFrozen(d)&&Object.isFrozen(d.traits)&&Object.isFrozen(d.segments));
    assert.ok(d.traits.length>=3&&d.traits.length<=8,nom);
    for(const t of d.traits) {
      assert.ok(Object.isFrozen(t)&&t.length>=4&&t.length%2===0,nom);
      assert.ok(t.every(v=>Number.isFinite(v)&&v>=1&&v<=23),nom);
      for(let i=2;i<t.length;i+=2) {
        assert.ok(Math.hypot(t[i]-t[i-2],t[i+1]-t[i-1])>1e-8,nom);
        plat.push(t[i-2],t[i-1],t[i],t[i+1]);
      }
    }
    assert.deepEqual(Array.from(d.segments),plat);
    assert.equal(d.nombreSegments,plat.length/4);
    assert.ok(d.nombreSegments<=128,nom);
    total+=d.nombreSegments;
    hashes.add(empreinte(d.traits));
  }
  assert.equal(hashes.size,24);
  assert.ok(total<=1400);
});

test('tracer remplit le tampon fourni, échelle, origine, offset et réutilisation',()=>{
  const p=charger(), tampon=new Float32Array(520);
  for(const nom of p.noms) {
    const d=p.obtenir(nom);
    tampon.fill(-99);
    const n=p.tracer(nom,tampon,10,-7,48,3);
    assert.equal(n,d.nombreSegments);
    for(let i=0;i<d.segments.length;i++) {
      assert.ok(Math.abs(tampon[3+i]-((i%2===0?10:-7)+2*d.segments[i]))<1e-5,nom);
    }
    assert.equal(tampon[2],-99);
    assert.equal(tampon[3+4*n],-99);
    assert.equal(p.obtenir(nom),d);
  }
  const t=new Float64Array(12);
  assert.equal(p.tracer('fleche',t),3);
  assert.deepEqual(Array.from(t),Array.from(p.obtenir('fleche').segments));
});

test('distance exacte au trait et couverture bornée, anticrénelage monotone',()=>{
  const p=charger();
  assert.equal(p.distance('fleche',8,12),0);
  assert.equal(p.distance('fleche',8,13),1);
  assert.equal(p.couverture('fleche',8,12),1);
  assert.equal(p.couverture('fleche',8,12.75),.5);
  assert.equal(p.couverture('fleche',8,14),0);
  assert.equal(p.couverture('fleche',8,12.75,1.5,0),1);
  let avant=1;
  for(let i=0;i<=40;i++) {
    const c=p.couverture('fleche',8,12+i/20);
    assert.ok(c<=avant+1e-12); avant=c;
  }
  for(const nom of p.noms) {
    const d=p.obtenir(nom);
    for(let i=0;i<d.segments.length;i+=4) {
      const a=d.segments;
      assert.ok(p.distance(nom,(a[i]+a[i+2])/2,(a[i+1]+a[i+3])/2)<1e-10,nom);
    }
    for(let y=0;y<=24;y+=2) for(let x=0;x<=24;x+=2) {
      const a=p.couverture(nom,x,y);
      assert.ok(Number.isFinite(a)&&a>=0&&a<=1,nom);
    }
  }
});

test('entrées invalides : aucun NaN ni écriture partielle',()=>{
  const p=charger(), t=new Float32Array(16).fill(42);
  for(const nom of [null,undefined,NaN,'inconnu','__proto__','constructor']) {
    assert.equal(p.obtenir(nom),null);
    assert.equal(p.distance(nom,12,12),24);
    assert.equal(p.couverture(nom,12,12),0);
    assert.equal(p.tracer(nom,t),0);
  }
  for(const v of [NaN,Infinity,-Infinity,'1',null]) {
    assert.equal(p.tracer('fleche',t,v,0),0);
    assert.equal(p.tracer('fleche',t,0,v),0);
    assert.equal(p.tracer('fleche',t,0,0,v),0);
    assert.equal(p.distance('fleche',v,12),24);
    assert.equal(p.couverture('fleche',12,v),0);
    assert.equal(p.couverture('fleche',12,12,v),0);
  }
  for(const [x,y,s,o] of [[0,0,-1,0],[0,0,0,0],[0,0,24,-1],[0,0,24,5],[0,0,24,.5],[1e40,0,24,0]])
    assert.equal(p.tracer('fleche',t,x,y,s,o),0);
  assert.equal(p.tracer('fleche',new Uint32Array(16)),0);
  assert.equal(p.tracer('fleche',new Float32Array(11)),0);
  assert.ok(t.every(v=>v===42));
});

test('déterminisme, indépendance des saisons et aucune allocation de sortie imposée',()=>{
  const p=charger(), q=charger(), attendu=empreinte(p.catalogue);
  assert.equal(empreinte(q.catalogue),attendu);
  const t=new Float32Array(512), u=new Float32Array(512);
  for(const saison of ['printemps','ete','automne','hiver']) {
    assert.equal(p.creer({saison,graine:42}),p);
    for(const nom of p.noms) {
      assert.equal(p.tracer(nom,t),q.tracer(nom,u));
      assert.deepEqual(t,u);
      assert.equal(p.couverture(nom,10.5,11.3),q.couverture(nom,10.5,11.3));
    }
  }
  assert.equal(empreinte(p.catalogue),attendu);
});
