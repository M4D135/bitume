import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/selection-highlight.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/selection-highlight.js'});
const liste=Array.from;
const empreinte=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['selection-highlight','temoin']);
  return contexte.BITUME.poste['selection-highlight'];
}
function verifier(s){
  const [x,y,w,h]=s.rectangle;
  assert.ok(w>=s.minLargeur&&h>=s.minHauteur);
  assert.ok([...s.rectangle,...s.poignees,...s.depart].every(Number.isFinite));
  for(let i=0;i<4;i++)assert.deepEqual(liste(s.poignees.slice(i*4,i*4+4)),
    [x+(i===1||i===2?w:0)-2,y+(i>=2?h:0)-2,4,4]);
}
test('registre autonome, cotes et palette',()=>{
  const e=charger(),s=e.creer({x:20,y:30,largeur:100,hauteur:60});
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(s.opacite,.2);assert.equal(s.contour,1);assert.equal(s.opacitePoignees,1);
  assert.ok(s.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.ok(s.couleurPoignees.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.ok(s.couleurPoignees[1]>s.couleur[1]);
  assert.ok(s.couleur[0]>s.couleur[1]&&s.couleur[1]>s.couleur[2]);
  assert.deepEqual(liste(s.rectangle),[20,30,100,60]);verifier(s);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|require)\b|Math\s*\.\s*random/);
});
test('prise aux quatre coins, marge et départ invalide',()=>{
  const e=charger(),s=e.creer({x:20,y:30,largeur:100,hauteur:60});
  for(let i=0;i<4;i++){
    const x=s.poignees[i*4]+2,y=s.poignees[i*4+1]+2;
    assert.equal(e.toucher(s,x,y),i);assert.equal(e.toucher(s,x+4,y),i);
    assert.equal(e.toucher(s,x+4,y,0),-1);
  }
  assert.equal(e.toucher(s,70,60),-1);assert.equal(e.toucher(s,NaN,0),-1);
  assert.equal(e.debuter(s,4,0,0),false);assert.equal(e.redimensionner(s,0,0),false);
});
test('glisser chaque coin, ancre opposée, décalage initial et taille minimale',()=>{
  const e=charger();
  for(let i=0;i<4;i++){
    const s=e.creer({x:20,y:30,largeur:100,hauteur:60,minLargeur:12,minHauteur:10});
    const gauche=i===0||i===3,haut=i<2;
    const x=gauche?20:120,y=haut?30:90;
    assert.equal(e.debuter(s,i,x+1,y-1),true);
    assert.equal(e.redimensionner(s,x+1,y-1),true);assert.deepEqual(liste(s.rectangle),[20,30,100,60]);
    e.redimensionner(s,x+1+(gauche?-15:15),y-1+(haut?-20:20));
    assert.deepEqual(liste(s.rectangle),[gauche?5:20,haut?10:30,115,80]);verifier(s);
    e.redimensionner(s,x+(gauche?200:-200),y+(haut?200:-200));
    assert.deepEqual(liste(s.rectangle),[gauche?108:20,haut?80:30,12,10]);verifier(s);
    e.redimensionner(s,x+1,y-1);assert.deepEqual(liste(s.rectangle),[20,30,100,60]);
    e.terminer(s);assert.equal(e.redimensionner(s,x+100,y),false);
  }
});
test('entrées dégénérées, NaN, infinies, limites et dimensions inversées',()=>{
  const e=charger();
  for(const v of [undefined,null,NaN,Infinity,-Infinity,0,1e308,-1e308]){
    const s=e.creer({x:v,y:v,largeur:v,hauteur:v,minLargeur:v,minHauteur:v});
    verifier(s);e.actualiser(s,v,v,v,v);verifier(s);
    e.debuter(s,2,0,0);e.redimensionner(s,1e308,-1e308);verifier(s);
    assert.equal(e.redimensionner(s,NaN,Infinity),false);
  }
  const petit=e.creer({minLargeur:1,minHauteur:1});
  assert.deepEqual(liste(petit.rectangle),[0,0,6,6]);verifier(petit);
  const s=e.creer({x:20,y:30,largeur:-100,hauteur:-60});
  assert.deepEqual(liste(s.rectangle),[-80,-30,100,60]);verifier(s);
});
test('déterminisme, saisons sans effet et réutilisation des buffers',()=>{
  const e=charger(),f=charger();
  const o=Object.freeze({x:12,y:23,largeur:64,hauteur:82});
  const s=e.creer(o),t=f.creer(o),r=s.rectangle,p=s.poignees,d=s.depart;
  const initial=empreinte(s);
  for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(e.creer({...o,saison})),initial);
  e.debuter(s,2,76,105);f.debuter(t,2,76,105);
  for(let i=0;i<10000;i++){
    e.redimensionner(s,i%100,i%120);f.redimensionner(t,i%100,i%120);
    assert.equal(s.rectangle,r);assert.equal(s.poignees,p);assert.equal(s.depart,d);
  }
  assert.equal(empreinte(s),empreinte(t));verifier(s);
  assert.notEqual(s.rectangle,t.rectangle);assert.notEqual(s.depart,t.depart);
  const code=source.slice(source.indexOf('function toucher'));
  assert.doesNotMatch(code,/\bnew\s|\.\s*(?:map|slice|filter|reduce)\s*\(/);
});
