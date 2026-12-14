import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/trahee-sable.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/trahee-sable.js' });
const empreinte = e => createHash('sha256').update(JSON.stringify(e)).digest('hex');
const somme = a => a.reduce((s,v) => s+v,0);
function charger(){
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({intact:true});
  const contexte = vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),
    document:undefined,window:undefined,Image:interdit('Image'),require:interdit('require')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','trahee-sable']);
  return contexte.BITUME.poste['trahee-sable'];
}
function verifier(e){
  assert.ok(e.nombre>=0&&e.nombre<=e.capacite);
  assert.equal(e.diametre,.001);
  assert.equal(e.pas,.10);
  for(const a of Object.values(e))if(ArrayBuffer.isView(a))assert.ok(a.every(Number.isFinite));
  for(let i=0;i<e.nombre;i++){
    assert.ok(e.positions[3*i+1]>=e.sol[i]+e.diametre/2-1e-8);
    assert.ok(e.positions[3*i+1]-e.sol[i]<.30);
    assert.ok(e.teinte[i]>=0&&e.teinte[i]<=1);
  }
  assert.ok(e.masse.every(x=>Number.isInteger(x)&&x>=0&&x<=4096));
}
function retomber(m,e){for(let i=0;i<60;i++)m.avancer(e,1/60);assert.equal(e.nombre,0);}
function cellule(e){let i=0;for(let j=1;j<e.masse.length;j++)if(e.masse[j]>e.masse[i])i=j;return i;}
function scenario(m,graine){
  const e=m.creer({graine,capacite:1024,cellules:4096});let neuf=0;
  for(let i=0;i<120;i++){
    for(let r=0;r<4;r++){
      const avant=e.rejoues;
      neuf+=m.emettre(e,r,1/60,i*.22+(r<2?1:0),0,r%2?.7:-.7,1,0,13,.4,i<80?1:0)-(e.rejoues-avant);
    }
    m.avancer(e,1/60);verifier(e);
  }
  retomber(m,e);assert.equal(somme(e.masse)+e.perdus,neuf);
  return e;
}

test('module autonome, bornes de mémoire et contrat de type E',()=>{
  const m=charger(),e=m.creer();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(e.capacite,2048);assert.equal(e.masse.length,8192);
  assert.deepEqual(Object.keys(m).sort(),['avancer','creer','densite','emettre','opacite','reinitialiser','rejouer']);
  assert.equal(e.positions.length,e.capacite*3);verifier(e);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest)\b|\bMath\s*\.\s*random\b/);
  assert.equal(m.creer({capacite:Infinity,cellules:NaN}).capacite,2048);
  assert.equal(m.creer({capacite:1e9,cellules:1e9}).masse.length,65536);
  assert.equal(m.creer({capacite:-10,cellules:-5}).capacite,1);
});

test('éventail arrière, 1 mm, chute rapide et couche accumulée',()=>{
  const m=charger(),e=m.creer({graine:231});
  const n=m.emettre(e,0,.2,0,.2,0,1,0,28,.8);assert.ok(n>200);
  let gauche=0,droite=0;
  for(let i=0;i<n;i++){
    assert.ok(e.vitesses[3*i]<0);assert.ok(e.vitesses[3*i+1]>0);
    if(e.vitesses[3*i+2]<0)gauche++;else droite++;
  }
  assert.ok(gauche>droite&&droite>0);m.avancer(e,.2);verifier(e);
  m.avancer(e,.25);assert.equal(e.nombre,0);assert.equal(somme(e.masse),n);
  const i=cellule(e),x=(e.celluleX[i]+.5)*e.pas,z=(e.celluleZ[i]+.5)*e.pas;
  assert.equal(m.densite(e,x,z),e.masse[i]);assert.ok(m.opacite(e,x,z,.2)>0);
  assert.equal(m.opacite(e,x,z,1),0);
  assert.ok(Math.abs(m.opacite(e,x+.05-1e-8,z,.2)-m.opacite(e,x+.05+1e-8,z,.2))<1e-5);
  assert.ok(m.opacite(e,x,z,.2)<=.72);
  m.avancer(e,.25);assert.equal(somme(e.masse),n);
});

test('reprise du dépôt, balayage entre images et conservation de masse',()=>{
  const m=charger(),e=m.creer({graine:12});
  const n=m.emettre(e,0,.25,0,0,0,1,0,30,1);retomber(m,e);
  const i=cellule(e),x=(e.celluleX[i]+.5)*e.pas,z=(e.celluleZ[i]+.5)*e.pas;
  let min=Infinity,max=-Infinity;
  for(let j=0;j<e.masse.length;j++)if(e.masse[j]){min=Math.min(min,e.celluleX[j]*e.pas);max=Math.max(max,(e.celluleX[j]+1)*e.pas);}
  assert.equal(m.emettre(e,1,.2,min-.3,0,z,1,0,35,.5,0),0);
  const repris=m.emettre(e,1,.2,max+.3,0,z,1,0,35,.5,0);
  assert.ok(repris>0);assert.equal(e.rejoues,repris);
  assert.equal(somme(e.masse)+e.nombre+e.perdus,n);
  retomber(m,e);assert.equal(somme(e.masse)+e.perdus,n);
  assert.equal(m.rejouer(e,0,.1,x,2,z,1,0,20,1),0);
  assert.equal(m.emettre(e,3,.1,1000,0,1000,1,0,25,1,0),0);
});

test('déterminisme inter-VM, graine, saisons neutres et remise à zéro',()=>{
  const m=charger(),m2=charger();
  for(const g of [0,231,-17,0xffffffff,'sable','']){
    const a=scenario(m,g),b=scenario(m2,g);assert.equal(empreinte(a),empreinte(b));
  }
  assert.notEqual(empreinte(scenario(m,1)),empreinte(scenario(m,2)));
  const e=m.creer({graine:7});const avant=empreinte(e);
  for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(m.creer({graine:7,saison})),avant);
  m.emettre(e,0,.2,0,0,0,1,0,30,1);retomber(m,e);m.reinitialiser(e);
  assert.equal(empreinte(e),avant);
});

test('pas d’allocation de tampons en cours de jeu, entrées invalides et saturation',()=>{
  const m=charger(),e=m.creer({capacite:8,cellules:4,graine:3});
  const tampons=Object.entries(e).filter(([,v])=>ArrayBuffer.isView(v));
  for(const v of [NaN,Infinity,-Infinity,undefined]){
    assert.equal(m.emettre(e,0,.1,v,0,0,1,0,20,1),0);
    assert.equal(m.emettre(e,0,.1,0,0,0,v,0,20,1),0);
    assert.equal(m.densite(e,v,0),0);assert.equal(m.opacite(e,0,v),0);
    m.avancer(e,v);verifier(e);
  }
  let neuf=0;
  for(let i=0;i<20;i++){
    neuf+=m.emettre(e,0,.25,100*i,0,0,1,0,100,1);assert.equal(e.nombre,8);
    retomber(m,e);verifier(e);
  }
  assert.ok(e.perdus>0);assert.equal(somme(e.masse)+e.perdus,neuf);
  m.reinitialiser(e);for(const [k,v] of tampons)assert.equal(e[k],v);
  const autre=m.creer({capacite:8,cellules:4,graine:3});
  for(const [k,v] of tampons)assert.notEqual(autre[k],v);
});

test('impact indépendant du pas de simulation et absence de grains à l’arrêt',()=>{
  const m=charger(),a=m.creer({graine:1}),b=m.creer({graine:1});
  assert.equal(m.emettre(a,0,.2,0,0,0,1,0,0,1),0);
  for(const e of [a,b])m.emettre(e,1,.2,0,0,0,1,0,20,.6);
  for(let i=0;i<4;i++)m.avancer(a,.25);
  for(let i=0;i<100;i++)m.avancer(b,.01);
  assert.equal(a.nombre,0);assert.equal(b.nombre,0);
  for(let i=0;i<a.masse.length;i++)if(a.masse[i]>0){
    const x=(a.celluleX[i]+.5)*a.pas,z=(a.celluleZ[i]+.5)*a.pas;
    assert.equal(m.densite(b,x,z),a.masse[i]);
  }
  assert.equal(somme(a.masse),somme(b.masse));
});
