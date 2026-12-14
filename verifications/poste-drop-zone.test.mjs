import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/drop-zone.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/drop-zone.js' });
const proche = (a,b,tol=1e-8) => assert.ok(Math.abs(a-b)<tol, a+" != "+b);
const copie = x => JSON.parse(JSON.stringify(x));
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math), BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),
    require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['drop-zone','temoin']);
  return c.BITUME.poste['drop-zone'];
}

test('drop-zone : module autonome, API et taille',()=>{
  const d=charger();
  assert.deepEqual(Object.keys(d).sort(),['abscisseContour','creer','distanceContour','echantillonner','evaluer']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});

test('drop-zone : cotes, SDF, angles et boucle sans couture',()=>{
  const d=charger(),z=d.creer({largeur:320,hauteur:180,rayon:12});
  assert.equal(z.largeur,320); assert.equal(z.hauteur,180); assert.equal(z.rayon,12);
  const H=296,V=156,A=Math.PI*6,P=2*H+2*V+4*A;
  proche(z.perimetre,P); proche(P/z.periode,Math.round(P/z.periode));
  const points=[[12,0,0],[308,0,H],[320,12,H+A],[320,168,H+A+V],
    [308,180,H+2*A+V],[12,180,2*H+2*A+V],[0,168,2*H+3*A+V],
    [0,12,2*H+3*A+2*V]];
  for(const [x,y,s] of points){proche(d.distanceContour(z,x,y),0); proche(d.abscisseContour(z,x,y),s);}
  for(let i=0;i<=64;i++){
    const a=-Math.PI/2+i*Math.PI/128;
    const x=308+12*Math.cos(a),y=12+12*Math.sin(a);
    proche(d.distanceContour(z,x,y),0); proche(d.abscisseContour(z,x,y),H+12*(a+Math.PI/2));
  }
  proche(d.distanceContour(z,160,90),-90); proche(d.distanceContour(z,160,-3),3);
  const t=173,cycle=1000*z.periode/z.vitesse;
  const a=copie(d.evaluer(z,t,false,-1));const b=d.evaluer(z,t+cycle,false,-1);
  proche(a.decalage,b.decalage); proche(d.evaluer(z,100,false,-1).decalage,3.2);
  const p1=copie(d.echantillonner(z,12-1e-5,0,d.evaluer(z,t,false,-1)));
  const p2=d.echantillonner(z,12+1e-5,0);
  proche(p1.contour,p2.contour,1e-3); proche(p1.halo,p2.halo,1e-3);
});

test('drop-zone : pointillés mobiles, contour continu et remplissage au survol',()=>{
  const d=charger(),z=d.creer({largeur:240,hauteur:120,rayon:10});
  d.evaluer(z,0,false,-1);
  const x=z.rayon+z.periode*2;
  const espace=d.echantillonner(z,x,0).contour;
  const tiret=d.echantillonner(z,x+z.periode/2,0).contour;
  assert.equal(espace,0); assert.ok(tiret>.6);
  assert.equal(d.echantillonner(z,120,60).remplissage,0);
  d.evaluer(z,z.periode/2/z.vitesse*1000,false,-1);
  assert.ok(d.echantillonner(z,x,0).contour>.6);
  d.evaluer(z,0,true,-1);
  for(let i=0;i<100;i++) assert.ok(d.echantillonner(z,10+i*2,0).contour>.99);
  assert.ok(d.echantillonner(z,120,60).remplissage>0);
  assert.equal(d.echantillonner(z,120,-20).remplissage,0);
});

test('drop-zone : pulse accepté, expansion puis retour strict au repos',()=>{
  const d=charger(),z=d.creer(),repos=copie(d.evaluer(z,124,false,-1));
  const depart=copie(d.evaluer(z,124,false,0));
  assert.equal(depart.pulse,1); assert.equal(depart.plein,1); assert.equal(depart.distancePulse,0);
  let dernier=1,rayon=0;
  for(let age=1;age<550;age+=7){
    const s=d.evaluer(z,124,false,age);
    assert.ok(s.pulse<dernier && s.distancePulse>rayon && s.distancePulse<14);
    const anneau=d.echantillonner(z,160,-s.distancePulse).anneau;
    proche(anneau,.62*s.pulse);
    dernier=s.pulse;rayon=s.distancePulse;
  }
  assert.deepEqual(copie(d.evaluer(z,124,false,550)),repos);
  assert.deepEqual(copie(d.evaluer(z,124,false,9000)),repos);
});

test('drop-zone : entrées extrêmes, amplitudes finies et bornées',()=>{
  const d=charger(),vals=[undefined,null,NaN,Infinity,-Infinity,-1,0,1,1e-320,1e308,-1e308];
  for(const v of vals){
    const z=d.creer({largeur:v,hauteur:v,rayon:v,vitesse:v});
    assert.ok(z.largeur>=1 && z.largeur<=16384 && z.rayon<=z.largeur/2);
    for(const t of vals){
      const s=d.evaluer(z,t,true,t);
      assert.ok(Object.values(s).every(Number.isFinite));
      assert.ok(s.decalage>=0 && s.decalage<=z.periode+1e-8);
      for(const x of vals){
        assert.ok(Number.isFinite(d.distanceContour(z,x,t)));
        assert.ok(Number.isFinite(d.abscisseContour(z,x,t)));
        const a=d.echantillonner(z,x,t,s);
        assert.ok(Object.values(a).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
      }
    }
  }
  for(const rayon of [0,0.5,50]){
    const z=d.creer({largeur:100,hauteur:100,rayon});
    proche(d.distanceContour(z,50,0),0);
    proche(d.distanceContour(z,100,50),0);
  }
});

test('drop-zone : sorties réutilisées, indépendance et déterminisme inter-VM',()=>{
  const a=charger(),b=charger(),options=Object.freeze({largeur:320,hauteur:180,rayon:12});
  const z=a.creer(options),w=b.creer(options),s=z.etat,e=z.echantillon;
  const cible={},ech={};
  const attendu=copie(a.evaluer(z,173,true,77,cible));
  const couleur=copie(a.echantillonner(z,150,0,cible,ech));
  assert.equal(a.evaluer(z,173,true,77,cible),cible);
  assert.equal(a.echantillonner(z,150,0,cible,ech),ech);
  assert.notEqual(a.creer().etat,s);
  assert.notEqual(a.creer().echantillon,e);
  for(let i=0;i<10000;i++){
    assert.equal(a.evaluer(z,i*17,i%3===0,i%700),s);
    assert.equal(a.echantillonner(z,i%320,i%180),e);
  }
  assert.deepEqual(copie(a.evaluer(z,173,true,77)),attendu);
  assert.deepEqual(copie(a.echantillonner(z,150,0)),couleur);
  assert.deepEqual(copie(b.evaluer(w,173,true,77)),attendu);
  assert.deepEqual(copie(b.echantillonner(w,150,0)),couleur);
});
