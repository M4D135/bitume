import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/ombre-portee.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ombre-portee.js'});
const proche=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<=t,a+' != '+b+' (tolérance '+t+')');
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['ombre-portee','temoin']);
  return contexte.BITUME.poste['ombre-portee'];
}

test('module autonome, taille et contrat',()=>{
  const p=charger(),e=p.creer();
  assert.ok(Buffer.byteLength(source)<=14000);
  assert.deepEqual(Object.keys(p).sort(),['calculer','creer','echantillonner']);
  assert.equal(e.largeur,200);assert.equal(e.hauteur,120);
  assert.equal(e.flou,12);assert.equal(e.opacite,.3);
  proche(e.decalageX,0);proche(e.decalageY,4);
  assert.ok(e.couleur.every(c=>Number.isFinite(c)&&c>=0&&c<=1));
  assert.ok(Math.max(...e.couleur)-Math.min(...e.couleur)<.02);
  assert.ok(Object.isFrozen(e.couleur));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('déplacement 4 px et projection selon les deux inclinaisons',()=>{
  const p=charger(),e=p.creer({largeur:160,hauteur:100,rayon:14});
  for(const ax of [-1.2,-.6,0,.6,1.2])for(const ay of [-1.2,-.5,0,.5,1.2]){
    assert.equal(p.calculer(e,ax,ay),e);
    proche(Math.hypot(e.decalageX,e.decalageY),4);
    proche(e.cosX,Math.cos(ax));proche(e.cosY,Math.cos(ay));
    proche(e.cisaillement,Math.sin(ax)*Math.sin(ay));
    proche(e.demiLargeur,80*Math.cos(ay));
    proche(e.demiHauteur,50*Math.cos(ax)+80*Math.abs(e.cisaillement));
    assert.ok(e.decalageY>0);
    if(ay!==0)assert.equal(Math.sign(e.decalageX),-Math.sign(ay));
  }
  p.calculer(e,0,0);proche(e.decalageX,0);proche(e.decalageY,4);
});

test('opacité, symétrie, pénombre gaussienne et portée en pixels écran',()=>{
  const p=charger(),e=p.creer({largeur:180,hauteur:140,rayon:8});
  const s=(x,y)=>p.echantillonner(e,x+e.decalageX,y+e.decalageY);
  proche(s(0,0),.3,1e-6);proche(s(90,0),.15,1e-6);
  proche(s(96,0),.3*.1586552539,1e-6);proche(s(84,0),.3*.8413447461,1e-6);
  proche(s(90,0),s(-90,0),1e-10);proche(s(12,65),s(12,-65),1e-10);
  assert.equal(s(121,0),0);assert.equal(s(0,101),0);
  let precedent=1;
  for(let x=70;x<=121;x+=.5){const a=s(x,0);assert.ok(a<=precedent+1e-8);precedent=a;}
  p.calculer(e,0,.8);
  proche(s(e.demiLargeur,0),.15,1e-6);
  proche(s(e.demiLargeur+6,0),.3*.1586552539,1e-6);
  assert.ok(s(0,0)>.299);
});

test('coins arrondis et petits panneaux : convolution, non simple seuil',()=>{
  const p=charger(),rond=p.creer({largeur:40,hauteur:40,rayon:20}),carre=p.creer({largeur:40,hauteur:40,rayon:0});
  const s=(e,x,y)=>p.echantillonner(e,x+e.decalageX,y+e.decalageY);
  assert.ok(s(rond,18,18)<s(carre,18,18)*.5);
  proche(s(rond,12,16),s(rond,16,12),2e-5);
  const petit=p.creer({largeur:2,hauteur:2,rayon:0});
  assert.ok(s(petit,0,0)>0&&s(petit,0,0)<.01);
  // Intégration de contrôle indépendante en deux dimensions.
  const e=p.creer({largeur:36,hauteur:26,rayon:8,inclinaisonX:.5,inclinaisonY:-.65});
  const pas=.25,aire=pas*pas*e.cosX*e.cosY;
  for(const [x,y] of [[0,0],[12,10],[-9,-12],[24,4]]){
    let somme=0;
    for(let u=-18+pas/2;u<18;u+=pas)for(let v=-13+pas/2;v<13;v+=pas){
      if(Math.hypot(Math.max(0,Math.abs(u)-10),Math.max(0,Math.abs(v)-5))>8)continue;
      const dx=x-u*e.cosY,dy=y-v*e.cosX-u*e.cisaillement;
      somme+=Math.exp(-(dx*dx+dy*dy)/72)*aire/(72*Math.PI);
    }
    proche(s(e,x,y),.3*somme,.0005);
  }
});

test('aucun NaN, paramètres hostiles et alpha borné',()=>{
  const p=charger();
  for(const v of [undefined,null,NaN,Infinity,-Infinity,-1e300,1e300,'texte',{}]){
    const e=p.creer({largeur:v,hauteur:v,rayon:v,inclinaisonX:v,inclinaisonY:v});
    for(const n of Object.values(e).filter(x=>typeof x==='number'))assert.ok(Number.isFinite(n));
    assert.ok(e.largeur>=1&&e.hauteur>=1&&e.rayon>=0&&e.rayon<=Math.min(e.largeur,e.hauteur)/2);
    for(const x of [v,-100,-10,0,10,100])for(const y of [v,-100,0,100]){
      const a=p.echantillonner(e,x,y);assert.ok(Number.isFinite(a)&&a>=0&&a<=.3);
    }
  }
});

test('réutilisation du tampon, échantillon pur et déterminisme entre VM',()=>{
  const p=charger(),q=charger(),options=Object.freeze({largeur:96,hauteur:52,rayon:7}),e=p.creer(options),autre=p.creer(options),f=q.creer(options);
  const couleur=e.couleur,cles=Object.keys(e).join(),defaut=empreinte(autre);
  for(let i=0;i<1000;i++){
    const ax=Math.sin(i*.1),ay=Math.cos(i*.07);
    assert.equal(p.calculer(e,ax,ay),e);q.calculer(f,ax,ay);
    assert.equal(e.couleur,couleur);assert.equal(Object.keys(e).join(),cles);
    const avant=empreinte(e);const a=p.echantillonner(e,i%80-40,i%60-30);
    assert.equal(a,q.echantillonner(f,i%80-40,i%60-30));
    assert.equal(empreinte(e),avant);
  }
  assert.equal(empreinte(autre),defaut);assert.equal(empreinte(p.creer(options)),defaut);
  // Les saisons et la graine ne changent pas un effet d'interface.
  for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(p.creer({...options,saison,graine:42})),defaut);
});
