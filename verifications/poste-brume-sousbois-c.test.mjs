import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/brume-sousbois-c.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/brume-sousbois-c.js' });
function charger(){
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),
    Image:interdit('Image'),performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['brume-sousbois-c','temoin']);
  return contexte.BITUME.poste['brume-sousbois-c'];
}
const borne = v => Number.isFinite(v)&&v>=0&&v<=1;
const proche = (a,b,tol) => assert.ok(Math.abs(a-b)<=tol,a+' / '+b+', tolérance '+tol);

test('effet autonome, deux fonctions pures, taille et dépendances',()=>{
  const e=charger();
  assert.deepEqual(Object.keys(e).sort(),['couleur','densite']);
  assert.equal(typeof e.densite,'function');assert.equal(typeof e.couleur,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random\b/);
});
test('densité bornée, relief réel et extinction à 4 m',()=>{
  const {densite}=charger();let bas=0,haut=0,n=0,min=1,max=0;
  for(let x=-90;x<=90;x+=3)for(let z=-24;z<=24;z+=3){
    for(const y of [-1,0,.1,.3,.5,1,1.5,2,2.5,3.8,4,8]){
      const d=densite(x,y,z,7);assert.ok(borne(d));
      if(y<=0||y>=4)assert.equal(d,0);
      if(y===.5){bas+=d;n++;min=Math.min(min,d);max=Math.max(max,d);}
      if(y===2.5)haut+=d;
    }
  }
  assert.ok(bas/n>.04&&bas/n<.23);
  assert.ok(haut<bas*.12);
  assert.ok(max-min>.12&&max/min>5);
});
test('continuité aux cellules, au sol, au plafond et dans le temps',()=>{
  const {densite}=charger(),e=1e-4;
  for(let i=-30;i<=30;i++)for(const y of [.12,.4,1,1.6,2.4,3.9]){
    const x=i/.51,z=i/.73,t=i*.7,d=densite(x,y,z,t);
    for(const p of [[x+e,y,z,t],[x,y+e,z,t],[x,y,z-e,t],[x,y,z,t+e]])proche(d,densite(...p),.0003);
    assert.ok(densite(x,e,z,t)<1e-5);
    assert.ok(densite(x,4-e,z,t)<1e-5);
  }
});
test('nappes advectées lentement et non stationnaires',()=>{
  const {densite}=charger();let changement=0;
  for(let i=-20;i<=20;i++){
    const x=i*2.7,z=i*1.1,t=12.5,d=densite(x,.6,z,0);
    proche(d,densite(x+.26*t,.6,z+.095*t,t),1e-12);
    changement+=Math.abs(d-densite(x,.6,z,t));
  }
  assert.ok(changement>.2);
});
test('couleurs linéaires dorées, atténuées par la profondeur, sans allocation',()=>{
  const {couleur}=charger();
  for(let d=0;d<=160;d+=2)for(let s=0;s<=1;s+=.025){
    const c=couleur(d,s);assert.ok(Array.isArray(c)&&c.length===3&&c.every(borne));
    assert.ok(c[0]>=c[1]&&c[1]>=c[2]);assert.ok(Object.isFrozen(c));
    assert.equal(c,couleur(d,s));
    for(let i=0;i<3;i++)proche(c[i],couleur(d+.01,s+.0001)[i],.015);
  }
  const ombre=couleur(2,0),soleil=couleur(2,1),loin=couleur(120,1);
  assert.ok(soleil[0]>ombre[0]*2&&soleil[0]>soleil[2]*3);
  assert.ok(loin[0]-loin[2]<soleil[0]-soleil[2]);
  assert.equal(couleur(2,true),soleil);
  assert.ok(couleur(2,[1,.3,0]).every(borne));
  assert.throws(()=>{soleil[0]=0;},TypeError);
});
test('déterminisme inter-VM, sans dépendance à l’ordre des appels',()=>{
  const a=charger(),b=charger();
  for(let i=-60;i<=60;i++){
    const p=[i*4.32,.8+i%3*.15,i*2.9,i*.12],d=a.densite(...p);
    a.densite(i,2,-i,100);assert.equal(d,a.densite(...p));assert.equal(d,b.densite(...p));
    assert.equal(JSON.stringify(a.couleur(i,.4)),JSON.stringify(b.couleur(i,.4)));
  }
});
test('entrées non finies, très grandes et replis déterministes',()=>{
  const {densite,couleur}=charger();
  for(const v of [undefined,null,NaN,Infinity,-Infinity,'x',Number.MAX_VALUE,-Number.MAX_VALUE]){
    assert.ok(borne(densite(v,.5,v,v)));assert.ok(borne(densite(1,v,2,3)));
    assert.ok(borne(densite(1,.5,2,v)));assert.ok(couleur(v,v).every(borne));
  }
  assert.ok(couleur(2,[Infinity,NaN,undefined]).every(borne));
  assert.equal(densite(2,.5,3,NaN),densite(2,.5,3,0));
  assert.equal(couleur(-10,1),couleur(0,1));
});
