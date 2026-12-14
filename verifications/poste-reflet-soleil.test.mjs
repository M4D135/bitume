import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/reflet-soleil.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/reflet-soleil.js'});
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const presque=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<=t,a+' != '+b);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),
    Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['reflet-soleil','temoin']);
  return c.BITUME.poste['reflet-soleil'];
}
const base=Object.freeze({position:Object.freeze([1,.8,-2]),normale:Object.freeze([0,1,0]),
  vue:Object.freeze([0,1,0]),soleil:Object.freeze([0,1,0]),mat:'chrome'});
const evaluer=(fx,e=base,s=fx.creer())=>fx.evaluer(s,e);
const etat=s=>[...s.position,...s.reflet,...s.couleur,s.intensite,s.flare,s.diametre,+s.visible];
function verifier(s){
  assert.ok(etat(s).every(Number.isFinite));
  for(const x of [...s.couleur,s.intensite,s.flare])assert.ok(x>=0&&x<=1);
  assert.equal(s.diametre,.1);
  const l=Math.hypot(...s.reflet);assert.ok(l===0||Math.abs(l-1)<1e-10);
  assert.equal(s.visible,s.flare>0);
}

test('reflet : registre, autonomie et taille',()=>{
  const fx=charger();assert.equal(fx.diametre,.1);assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  verifier(fx.creer());
});
test('reflet : loi du miroir, cotes et vecteurs non unitaires',()=>{
  const fx=charger(), e={...base,soleil:[2,3,4],vue:[-2,3,-4]},s=evaluer(fx,e);
  verifier(s);assert.deepEqual(Array.from(s.position),base.position);
  const len=Math.hypot(2,3,4);[-2,3,-4].forEach((x,i)=>presque(s.reflet[i],x/len));
  assert.ok(s.intensite>.5&&s.flare>.4);
  const scale=evaluer(fx,{...e,soleil:e.soleil.map(x=>x*17),vue:e.vue.map(x=>x*.002),normale:[0,8,0]});
  presque(s.intensite,scale.intensite);presque(s.flare,scale.flare);
});
test('reflet : le maximum suit le demi-vecteur solaire sur une surface courbe',()=>{
  const fx=charger(),s=fx.creer(),e={...base,normale:[0,0,0],vue:[0,1,0],soleil:[0,1,0]};
  for(const a of [-.8,-.4,0,.4,.8]){
    e.soleil[0]=Math.sin(a);e.soleil[1]=Math.cos(a);
    let meilleur=-1,angle=0;
    for(let i=-100;i<=100;i++){
      const t=i*.005;e.normale[0]=Math.sin(t);e.normale[1]=Math.cos(t);
      fx.evaluer(s,e);verifier(s);if(s.intensite>meilleur){meilleur=s.intensite;angle=t;}
    }
    presque(angle,a/2,.006);assert.ok(meilleur>.7);
  }
});
test('reflet : chrome, inox, aliases et matières exclues',()=>{
  const fx=charger(), c=evaluer(fx),i=evaluer(fx,{...base,mat:'inox'});
  assert.ok(c.intensite>i.intensite&&c.flare>i.flare&&i.flare>0);
  const e={...base,vue:[Math.sin(.06),Math.cos(.06),0]};
  assert.ok(evaluer(fx,{...e,mat:'inox'}).intensite>evaluer(fx,e).intensite*10);
  assert.equal(empreinte(c),empreinte(evaluer(fx,{...base,mat:1.25})));
  assert.equal(empreinte(i),empreinte(evaluer(fx,{...base,mat:1.125})));
  for(const mat of [7,7.125,7.25,16,17,27,'cuir',null,NaN])assert.equal(evaluer(fx,{...base,mat}).intensite,0);
});
test('reflet : ombre immédiate, pénombre, nuit et faces arrière',()=>{
  const fx=charger(),s=evaluer(fx),plein=s.intensite,flare=s.flare;
  for(const visibilite of [.9,.5,.1,0]){
    evaluer(fx,{...base,visibilite},s);presque(s.intensite,plein*visibilite);presque(s.flare,flare*visibilite);
  }
  for(const e of [{ombre:true},{puissance:0},{soleil:[0,-1,0]},{soleil:[1,0,0]},
    {normale:[0,-1,0]},{vue:[0,-1,0]},{vue:[1,0,0]}]){
    evaluer(fx,base,s);evaluer(fx,{...base,...e},s);verifier(s);
    assert.equal(s.intensite,0);assert.equal(s.flare,0);assert.equal(s.visible,false);
    assert.deepEqual(Array.from(s.couleur),[0,0,0]);
  }
  const low=evaluer(fx,{...base,soleil:[1,.15,0],normale:[1,1,0]});
  assert.ok(low.couleur[2]<evaluer(fx).couleur[2]);
});
test('reflet : profil 10 cm compact, doux, borné et symétrique',()=>{
  const fx=charger();presque(fx.profil(0,0),1);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,dx=Math.cos(a),dy=Math.sin(a);let precedent=1;
    for(let j=1;j<=51;j++){
      const r=j/1000,p=fx.profil(r*dx,r*dy);assert.ok(p>=0&&p<=precedent+1e-12);
      presque(p,fx.profil(-r*dx,-r*dy));precedent=p;
    }
    presque(fx.profil(.05*dx,.05*dy),0);assert.equal(fx.profil(.051*dx,.051*dy),0);
  }
  assert.equal(fx.profil(NaN,0),0);assert.equal(fx.profil(0,Infinity),0);
});
test('reflet : valeurs non finies, entrées dégénérées et tampon toujours propre',()=>{
  const fx=charger(),s=fx.creer();
  for(const k of ['normale','vue','soleil','position'])for(const v of [null,[],[NaN,1,0],[Infinity,0,0],[-Infinity,0,0]]){
    evaluer(fx,base,s);evaluer(fx,{...base,[k]:v},s);verifier(s);assert.equal(s.intensite,0);
  }
  for(const k of ['normale','vue','soleil']){evaluer(fx,{...base,[k]:[0,0,0]},s);verifier(s);assert.equal(s.flare,0);}
  for(const e of [null,{}, {...base,visibilite:NaN},{...base,puissance:Infinity}]){
    fx.evaluer(s,e);verifier(s);assert.equal(s.intensite,0);
  }
});
test('reflet : déterminisme inter-VM, sans allocation de tampon par image ni mutation des entrées',()=>{
  const a=charger(),b=charger(),s=a.creer(),t=b.creer();
  const refs=[s.position,s.reflet,s.couleur],h=empreinte(base),attendu=empreinte(evaluer(a,base,s));
  for(let i=0;i<1000;i++){
    const e={...base,soleil:[Math.sin(i*.01),1,0],visibilite:(i%11)/10};
    assert.equal(a.evaluer(s,e),s);b.evaluer(t,e);
    assert.equal(empreinte(s),empreinte(t));
    assert.equal(s.position,refs[0]);assert.equal(s.reflet,refs[1]);assert.equal(s.couleur,refs[2]);verifier(s);
  }
  assert.equal(empreinte(evaluer(a,base,s)),attendu);assert.equal(empreinte(base),h);
  const u=a.creer();for(const k of ['position','reflet','couleur'])assert.notEqual(s[k],u[k]);
});
