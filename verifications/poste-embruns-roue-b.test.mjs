import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/embruns-roue-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/embruns-roue-b.js'});
const champs=['x','y','z','vx','vy','vz','rayon','opacite','age','duree','grain','phase'];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  let verrou=false;
  function garde(C){return function(...args){assert.ok(!verrou,'allocation de '+C.name);return new C(...args);};}
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),
    Image:interdit('Image'),document:undefined,window:undefined,
    Float32Array:garde(Float32Array),Uint8Array:garde(Uint8Array),Array:garde(Array)
  },{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['embruns-roue-b','temoin']);
  const mod=contexte.BITUME.poste['embruns-roue-b'];
  return {creer:(n,g)=>mod.creer(n,g),avancer(e,dt,v,m){
    verrou=true;try{return mod.avancer(e,dt,v,m);}finally{verrou=false;}
  }};
}
function empreinte(e){
  const h=createHash('sha256');
  for(const k of Object.keys(e).sort()){
    h.update(k);const v=e[k];
    h.update(ArrayBuffer.isView(v)?Buffer.from(v.buffer,v.byteOffset,v.byteLength):JSON.stringify(v));
  }
  return h.digest('hex');
}
function verifier(e){
  for(const k of champs){
    assert.ok(e[k] instanceof (k==='phase'?Uint8Array:Float32Array));
    assert.equal(e[k].length,e.n);
    assert.ok(e[k].every(Number.isFinite),k+' fini');
  }
  let actifs=0,gouttes=0,brume=0;
  for(let i=0;i<e.n;i++){
    const p=e.phase[i];assert.ok(p<=2);
    assert.ok(e.opacite[i]>=0&&e.opacite[i]<=.9);
    assert.ok(e.rayon[i]>=0&&e.rayon[i]<=.65);
    assert.ok(e.age[i]>=0&&e.duree[i]>=0);
    if(p){
      actifs++;if(p===1)gouttes++;else brume++;
      assert.ok(e.x[i]<=0&&e.x[i]>=-120,'sillage arrière borné');
      assert.ok(e.y[i]>=0&&e.y[i]<=25,'hauteur bornée');
      assert.ok(Math.abs(e.z[i])<=30,'largeur bornée');
      assert.ok(e.rayon[i]>0&&e.age[i]<=e.duree[i]+.009);
      if(p===1)assert.ok(e.rayon[i]<.006);
      if(p===2)assert.ok(e.rayon[i]>=.011);
    }else{assert.equal(e.opacite[i],0);assert.equal(e.rayon[i],0);}
  }
  assert.equal(actifs,e.actifs);
  assert.ok(e.credit>=0&&e.credit<1&&e.reste>=0&&e.reste<1/120+1e-10);
  return {actifs,gouttes,brume};
}
const sim=(m,e,nb,dt,v,w)=>{for(let i=0;i<nb;i++)m.avancer(e,dt,v,w);return e;};

test('enveloppe autonome, taille et stockage borné',()=>{
  const m=charger();assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\s*\.\s*random|\bimport\s*\(/);
  for(const n of [undefined,NaN,Infinity,-17,0,1,1.9,512,1e9]){
    const e=m.creer(n,436);verifier(e);
    assert.equal(e.n,Math.min(32768,Math.max(0,Number.isFinite(n)?Math.floor(n):0)));
    assert.equal(champs.reduce((s,k)=>s+e[k].byteLength,0),45*e.n);
  }
});
test('cône irrégulier, gouttes puis brouillard et bornes aux vitesses extrêmes',()=>{
  const m=charger();
  for(const g of [0,1,-17,0xffffffff,'pluie','']){
    const e=m.creer(384,g);let vuG=false,vuB=false;
    for(let i=0;i<180;i++){
      m.avancer(e,1/60,90,1);
      if(i%15===0){const t=verifier(e);vuG||=t.gouttes>0;vuB||=t.brume>0;}
    }
    assert.ok(vuG&&vuB);const t=verifier(e);assert.ok(t.gouttes>0&&t.brume>0);
    const lateral=e.z.filter((_,i)=>e.phase[i]===1);
    assert.ok(Math.max(...lateral)-Math.min(...lateral)>.1);
    assert.ok(lateral.reduce((a,b)=>a+b,0)>0,'biais extérieur');
  }
});
test('transition dans les mêmes slots et croissance du brouillard',()=>{
  const m=charger(),e=m.creer(256,123),origines=new Set();let conversion=false,croissance=false;
  for(let f=0;f<360;f++){
    const avant=e.phase.slice(),r=e.rayon.slice();m.avancer(e,1/120,25,1);
    for(let i=0;i<e.n;i++){
      if(avant[i]===1&&e.phase[i]===2){conversion=true;origines.add(i);}
      if(avant[i]===2&&e.phase[i]===2&&e.rayon[i]>r[i])croissance=true;
    }
  }
  assert.ok(conversion&&croissance&&origines.size>10);
});
test('route sèche, arrêt et dissipation ; débit dépend de la vitesse et de l’eau',()=>{
  const m=charger();
  for(const [v,w] of [[35,0],[0,1],[-20,1]]){
    const e=sim(m,m.creer(512,7),180,1/60,v,w);assert.equal(e.actifs,0);
  }
  const humide=sim(m,m.creer(1024,7),120,1/60,30,.25);
  const trempe=sim(m,m.creer(1024,7),120,1/60,30,1);
  const lent=sim(m,m.creer(1024,7),120,1/60,2,1);
  assert.ok(trempe.actifs>humide.actifs*3&&trempe.actifs>lent.actifs*2);
  sim(m,trempe,180,1/60,30,0);assert.equal(verifier(trempe).actifs,0);
  sim(m,lent,180,1/60,0,1);assert.equal(verifier(lent).actifs,0);
});
test('déterminisme inter-VM, graine et pas de temps fractionné',()=>{
  const a=charger(),b=charger();
  for(const g of [0,-17,'pluie',0xffffffff]){
    const e=a.creer(256,g),f=b.creer(256,g),h=a.creer(256,g);
    for(let i=0;i<90;i++){
      a.avancer(e,1/60,26,.8);b.avancer(f,1/120,26,.8);b.avancer(f,1/120,26,.8);
      a.avancer(h,1/60,26,.8);
    }
    assert.equal(empreinte(e),empreinte(f));assert.equal(empreinte(e),empreinte(h));
  }
  assert.notEqual(empreinte(sim(a,a.creer(128,1),90,1/60,25,1)),empreinte(sim(a,a.creer(128,2),90,1/60,25,1)));
});
test('identité des tableaux, isolation des états, zéro allocation de tableaux via les constructeurs',()=>{
  const m=charger(),e=m.creer(768,8),f=m.creer(768,8),avant=empreinte(f);
  const refs=champs.map(k=>e[k]),cles=Object.keys(e).sort();
  for(let i=0;i<300;i++){
    assert.equal(m.avancer(e,1/60,20+10*Math.sin(i),.8),e);
    champs.forEach((k,j)=>assert.equal(e[k],refs[j]));
  }
  assert.deepEqual(Object.keys(e).sort(),cles);assert.equal(empreinte(f),avant);verifier(e);
});
test('entrées non finies, dt nul et reprise après blocage',()=>{
  const m=charger(),e=m.creer(192,'x');sim(m,e,20,1/60,25,1);
  const avant=empreinte(e);
  for(const dt of [0,-1,NaN,Infinity,undefined]){m.avancer(e,dt,30,1);assert.equal(empreinte(e),avant);}
  const t=e.temps;m.avancer(e,1000,Infinity,NaN);assert.ok(Math.abs(e.temps-t-.25)<1e-9);verifier(e);
  m.avancer(e,1/60,NaN,Infinity);verifier(e);
  const vide=m.creer(0,0);assert.equal(m.avancer(vide,1,20,1),vide);verifier(vide);
});
