import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/frost-gradient.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/frost-gradient.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'givre',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    crypto:{getRandomValues:interdit('crypto.getRandomValues')},fetch:interdit('fetch'),
    XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),
    setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['frost-gradient','temoin']);
  return contexte.BITUME.poste['frost-gradient'];
}
function empreinte(f,z){
  const a=[];
  for(let y=0;y<=16;y++) for(let x=0;x<=24;x++)
    a.push(f.opacite(z,x*z.largeur/24,y*z.hauteur/16));
  return createHash('sha256').update(JSON.stringify(a)).digest('hex');
}

test('givre : registre autonome et taille du module',()=>{
  const f=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  for(const nom of ['creer','gradient','opacite','echantillonner']) assert.equal(typeof f[nom],'function');
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\b(?:import|export)\b/);
});
test('givre : dégradé exact, bornes et couleur blanche linéaire',()=>{
  const f=charger();
  for(let i=0;i<=100;i++) assert.equal(f.gradient(i/100),.4*(i/100));
  assert.equal(f.gradient(-1),0);assert.equal(f.gradient(2),.4);
  assert.equal(f.gradient(NaN),0);
  for(const graine of graines){
    const z=f.creer({graine,largeur:467,hauteur:233});
    assert.deepEqual(Array.from(z.couleur),[1,1,1]);
    for(let i=0;i<=40;i++){
      const x=z.largeur*i/40;
      assert.equal(f.opacite(z,x,0),0);
      assert.equal(f.opacite(z,x,z.hauteur),.4);
      for(let j=0;j<=40;j++){
        const y=z.hauteur*j/40,a=f.opacite(z,x,y);
        assert.ok(Number.isFinite(a)&&a>=0&&a<=.4);
        assert.ok(Math.abs(a-f.gradient(y/z.hauteur))<=.039);
      }
    }
  }
});
test('givre : cotes, hors panneau et entrées non finies',()=>{
  const f=charger();
  for(const options of [null,undefined,NaN,false,'givre',{}, {largeur:NaN,hauteur:Infinity,graine:NaN,grain:NaN,condensation:Infinity}]){
    const z=f.creer(options);assert.equal(z.largeur,320);assert.equal(z.hauteur,180);
    assert.equal(z.graine,46);assert.equal(z.grain,1);assert.equal(z.condensation,1);
  }
  const z=f.creer({largeur:-5,hauteur:1e30,grain:-1,condensation:20});
  assert.equal(z.largeur,1);assert.equal(z.hauteur,16384);
  assert.equal(z.grain,0);assert.equal(z.condensation,1);
  for(const [x,y] of [[-1,2],[2,2],[.5,-1],[.5,16385],[NaN,0],[0,NaN],[Infinity,0],[0,-Infinity],[null,1]])
    assert.equal(f.opacite(z,x,y),0);
});
test('givre : grain et condensation réglables indépendamment',()=>{
  const f=charger();
  const o={graine:118,largeur:640,hauteur:320};
  const plat=f.creer({...o,grain:0,condensation:0});
  const grain=f.creer({...o,grain:1,condensation:0});
  const buee=f.creer({...o,grain:0,condensation:1});
  const complet=f.creer(o);
  const valeurs=new Set([plat,grain,buee,complet].map(z=>empreinte(f,z)));
  assert.equal(valeurs.size,4);
  for(let y=0;y<=320;y+=10) assert.equal(f.opacite(plat,137,y),.4*(y/320));
  let precedente=-1;
  for(let y=0;y<=320;y+=16){
    let somme=0;
    for(let x=0;x<640;x+=2) somme+=f.opacite(complet,x,y);
    assert.ok(somme/320>=precedente,'progression verticale moyenne');
    precedente=somme/320;
  }
});
test('givre : bruit continu en sous-pixel et sans scintillement',()=>{
  const f=charger(),z=f.creer({graine:118});
  for(let y=1;y<179;y+=3) for(let x=1;x<319;x+=4){
    const a=f.opacite(z,x,y);
    assert.ok(Math.abs(a-f.opacite(z,x+.0001,y))<.00002);
    assert.ok(Math.abs(a-f.opacite(z,x,y+.0001))<.00002);
    assert.equal(f.opacite(z,x,y),a);
  }
});
test('givre : déterminisme inter-VM, options intactes et graines distinctes',()=>{
  const f=charger(),g=charger(),variantes=new Set();
  for(const graine of graines){
    const o=Object.freeze({graine,largeur:480,hauteur:200});
    const a=f.creer(o),b=g.creer(o),attendu=empreinte(f,a);
    f.creer({graine:77});
    assert.equal(empreinte(f,a),attendu);assert.equal(empreinte(g,b),attendu);
    assert.equal(empreinte(f,f.creer(o)),attendu);
    variantes.add(attendu);
  }
  assert.equal(variantes.size,graines.length);
});
test('givre : sortie réutilisable, aucun tableau créé par échantillonnage',()=>{
  const f=charger(),z=f.creer(),autre=f.creer(),sortie={opacite:0,couleur:null};
  assert.notEqual(z.echantillon,autre.echantillon);
  const couleur=z.couleur;
  for(let i=0;i<2000;i++){
    const x=i%320,y=i%180;
    assert.equal(f.echantillonner(z,x,y,sortie),sortie);
    assert.equal(sortie.opacite,f.opacite(z,x,y));assert.equal(sortie.couleur,couleur);
    assert.equal(f.echantillonner(z,x,y),z.echantillon);
    assert.equal(z.echantillon.couleur,couleur);
  }
  assert.equal(autre.echantillon.opacite,0);
  assert.ok(Object.isFrozen(couleur));
  // Les fonctions chaudes ne construisent ni objets, ni tableaux, ni closures.
  for(const nom of ['gradient','opacite','echantillonner']){
    const corps=String(f[nom]);
    assert.doesNotMatch(corps,/\bnew\s|=>|\breturn\s*\[|\breturn\s*\{|\b(?:const|let|var)\s+\w+\s*=\s*[\[{]/);
  }
});
