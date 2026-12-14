// Mission 07 : intérieur autonome, sans moteur ni chargement de ressources.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';

const fichier = new URL('../src/poste/interieur.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const copie = valeur => JSON.parse(JSON.stringify(valeur));
const sub = (a,b) => a.map((v,k) => v-b[k]);
const dot = (a,b) => a.reduce((s,v,k) => s+v*b[k],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const points = pieces => pieces.flatMap(p => p.tri.flatMap(t => t.slice(0,3)));
const bornes = p => ({
  min:[0,1,2].map(k => p.reduce((m,q) => Math.min(m,q[k]),Infinity)),
  max:[0,1,2].map(k => p.reduce((m,q) => Math.max(m,q[k]),-Infinity))
});
function charger() {
  const voisin=Object.freeze({sentinelle:'autre pièce'}), autre=Object.freeze({sentinelle:'autre module'});
  const contexte=vm.createContext({BITUME:{poste:{voisin},autre}});
  vm.runInContext([
    "Math.random=function(){throw new Error('Math.random interdit');};",
    "for(const nom of ['window','document','Image','fetch','XMLHttpRequest','WebSocket','Worker','navigator','require'])",
    "{Object.defineProperty(globalThis,nom,{get(){throw new Error(nom+' interdit');}});}"
  ].join('\n'),contexte);
  vm.runInContext(source,contexte,{filename:fichier.pathname,timeout:5000});
  return {contexte,creer:contexte.BITUME.poste.interieur.creer,voisin,autre};
}
const charge=charger(), modele=charge.creer(), options=Object.freeze({graine:42,niveau:0});

test('enregistrement autonome et conservation des modules voisins',()=>{
  assert.equal(typeof charge.creer,'function');
  assert.strictEqual(charge.contexte.BITUME.poste.voisin,charge.voisin);
  assert.strictEqual(charge.contexte.BITUME.autre,charge.autre);
  assert(Array.isArray(modele)&&modele.length>0);
  assert(Array.isArray(charge.creer(options)));
});
test('format de pièces, matières et couleurs linéaires, groupe caisse',()=>{
  const noms=new Set(), matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,28,29.125]);
  for(const p of modele){
    assert.match(p.nom,/^poste-interieur-[a-z0-9-]+$/);
    assert(!noms.has(p.nom),'nom répété : '+p.nom);noms.add(p.nom);
    assert.equal(p.groupe,'caisse',p.nom);
    assert(matieres.has(p.mat),'matière non prévue : '+p.nom);
    assert.equal(p.couleur.length,3,p.nom);
    assert(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1),p.nom);
    assert(Array.isArray(p.tri)&&p.tri.length>0,p.nom);
  }
});
test('budget de 9 000 triangles et valeurs finies dans chaque sommet et normale',()=>{
  const total=modele.reduce((n,p)=>n+p.tri.length,0);
  assert(total>0&&total<=9000,total+' triangles');
  for(const p of modele)for(const [i,t] of p.tri.entries()){
    assert(Array.isArray(t)&&t.length===6,p.nom+' triangle '+i);
    for(const v of t){
      assert(Array.isArray(v)&&v.length===3,p.nom);
      assert(v.every(Number.isFinite),p.nom+' : NaN/Infini');
    }
  }
});
test('normales unitaires, faces non dégénérées, orientation extérieure et lissage',()=>{
  let lissage=0;
  for(const p of modele){
    let volume=0;
    for(const [i,t] of p.tri.entries()){
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])), aire=Math.hypot(...n);
      assert(aire>1e-12,p.nom+' triangle dégénéré '+i);
      for(const q of t.slice(3)){
        assert(Math.abs(Math.hypot(...q)-1)<1e-6,p.nom+' normale non unitaire');
        assert(dot(n,q)>aire*1e-7,p.nom+' face retournée '+i);
      }
      volume+=dot(t[0],cross(t[1],t[2]))/6;
      if(p.mat===29.125&&Math.hypot(...sub(t[3],t[4]))>1e-4)lissage++;
    }
    assert(volume>0,p.nom+' volume signé intérieur');
  }
  assert(lissage>0,'normales lissées du tissu');
});
test('enveloppe métrique : x 0,15–1,25 ; y 0,11–0,42 ; |z| < 0,19',()=>{
  const b=bornes(points(modele));
  assert(b.min[0]>=.15-1e-10&&b.max[0]<=1.25+1e-10,'x : '+b.min[0]+'..'+b.max[0]);
  assert(b.min[1]>=.11-1e-10&&b.max[1]<=.42+1e-10,'y : '+b.min[1]+'..'+b.max[1]);
  assert(b.min[2]>-.19&&b.max[2]<.19,'z : '+b.min[2]+'..'+b.max[2]);
});

// Projection intérieure sur la face, sinon distance aux trois arêtes.
function distanceSegment2(p,a,b){
  const ab=sub(b,a),ap=sub(p,a), t=Math.max(0,Math.min(1,dot(ap,ab)/dot(ab,ab)));
  const d=sub(ap,ab.map(v=>t*v));return dot(d,d);
}
function distanceTriangle2(p,a,b,c){
  const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),n=cross(ab,ac),n2=dot(n,n),h=dot(ap,n);
  const aq=sub(ap,n.map(v=>v*h/n2));
  const d00=dot(ab,ab),d01=dot(ab,ac),d11=dot(ac,ac),d20=dot(aq,ab),d21=dot(aq,ac),den=d00*d11-d01*d01;
  const v=(d11*d20-d01*d21)/den,w=(d00*d21-d01*d20)/den;
  if(v>=0&&w>=0&&v+w<=1)return h*h/n2;
  return Math.min(distanceSegment2(p,a,b),distanceSegment2(p,b,c),distanceSegment2(p,c,a));
}
test('aucune face ne touche le volume réservé au volant, marge de 2 mm',()=>{
  let minimum=Infinity,nom='';
  for(const p of modele)for(const t of p.tri){
    const d=Math.sqrt(distanceTriangle2([.308,.513,0],...t.slice(0,3)));
    if(d<minimum){minimum=d;nom=p.nom;}
  }
  assert(minimum>=.143-1e-10,nom+' : dégagement '+((minimum-.141)*1000)+' mm');
});
test('deux jambes sombres du bassin aux chevilles, genoux à la cote prescrite',()=>{
  for(const [cote,signe] of [['g',-1],['d',1]]){
    const jambes=modele.filter(p=>new RegExp('^poste-interieur-jambe-'+cote+'(?:-|$)').test(p.nom));
    assert(jambes.length>0,'jambe '+cote+' absente');
    for(const p of jambes){assert.equal(p.mat,29.125);assert.deepEqual(copie(p.couleur),[.030,.026,.024]);}
    const pts=points(jambes),b=bornes(pts);
    assert(b.min[0]<=.35&&b.max[0]>=.98,'bassin/cheville '+cote);
    const genou=pts.filter(p=>p[0]>=.69&&p[0]<=.77);assert(genou.length>0);
    const g=bornes(genou);assert(g.min[1]<=.36&&g.max[1]>=.36,'y genou');
    assert(signe*(g.min[2]+g.max[2])/2>0,'côté genou');
  }
  const chaussures=modele.filter(p=>p.mat===28);assert(chaussures.length>=2);
  const b=bornes(points(chaussures));
  assert(b.min[0]<1.15&&b.max[0]>1.15);assert(b.min[2]<0&&b.max[2]>0);
});
test('mécanique, gaines et pédalier avec leurs matières distinctes',()=>{
  const cherche=(motif,mat)=>modele.some(p=>motif.test(p.nom)&&p.mat===mat);
  assert(cherche(/colonne/,1.125));assert(cherche(/chassis/,17));assert(cherche(/cable/,7.25));
  assert(cherche(/soufflet|gaine-levier/,7.375));assert(cherche(/pedal/,1.125));
  assert.equal(modele.filter(p=>/chassis/.test(p.nom)).length,2);
});
test('déterminisme entre appels et environnements isolés, options conservées',()=>{
  const premier=JSON.stringify(charge.creer(options));
  assert.equal(JSON.stringify(charge.creer(options)),premier);
  assert.equal(JSON.stringify(charger().creer(options)),premier);
  assert.deepEqual(options,{graine:42,niveau:0});
  assert.equal(JSON.stringify(charge.creer()),JSON.stringify(modele));
});
test('chaque appel rend une géométrie indépendante des résultats précédents',()=>{
  const premier=charge.creer(options),second=charge.creer(options),attendu=JSON.stringify(second);
  assert.notStrictEqual(premier,second);assert.notStrictEqual(premier[0],second[0]);
  assert.notStrictEqual(premier[0].tri,second[0].tri);assert.notStrictEqual(premier[0].tri[0][0],second[0].tri[0][0]);
  premier[0].tri[0][0][0]+=10;premier[0].tri[0][3][0]+=10;premier[0].couleur[0]=1;
  premier[0].tri.pop();premier.pop();
  assert.equal(JSON.stringify(second),attendu);
  assert.equal(JSON.stringify(charge.creer(options)),attendu);
});


test('les bouchons plans portent la normale réelle de leur face',()=>{
  let fermetures=0;
  for(const p of modele)for(const tr of p.tri){
    if(Math.hypot(...sub(tr[3],tr[4]))>1e-9||Math.hypot(...sub(tr[3],tr[5]))>1e-9)continue;
    const n=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0]));
    assert(dot(n,tr[3])/Math.hypot(...n)>1-1e-6,p.nom+' bouchon mal éclairé');
    fermetures++;
  }
  assert(fermetures>0);
});
const uniques = pts => Array.from(new Map(pts.map(p=>[p.map(v=>v.toFixed(9)).join(','),p])).values());
function distanceMaillage(p,maillage){
  let minimum=Infinity;
  for(const tr of maillage){
    const lo=Math.min(tr[0][0],tr[1][0],tr[2][0]),hi=Math.max(tr[0][0],tr[1][0],tr[2][0]);
    if(p[0]<lo-.04||p[0]>hi+.04)continue;
    minimum=Math.min(minimum,distanceTriangle2(p,...tr.slice(0,3)));
  }
  return Math.sqrt(minimum);
}
test('les trois colliers restent plaqués sur la gaine',()=>{
  const colliers=modele.find(p=>/colliers-gaines$/.test(p.nom));
  const cables=modele.find(p=>/cables-gaines$/.test(p.nom));
  for(const p of uniques(points([colliers])))
    assert(distanceMaillage(p,cables.tri)<.005,'collier détaché à '+p.join(','));
});
function dedans(p,maillage){
  const intersections=new Set();
  for(const [a,b,c] of maillage){
    const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
    if(Math.abs(den)<1e-14)continue;
    const u=((b[1]-c[1])*(p[0]-c[0])+(c[0]-b[0])*(p[1]-c[1]))/den;
    const v=((c[1]-a[1])*(p[0]-c[0])+(a[0]-c[0])*(p[1]-c[1]))/den,w=1-u-v;
    if(u< -1e-9||v< -1e-9||w< -1e-9)continue;
    const z=u*a[2]+v*b[2]+w*c[2];
    if(z>p[2]+1e-8)intersections.add(z.toFixed(8));
  }
  return intersections.size%2===1;
}
test('le soufflet se dégage du pantalon et du tube de châssis droit',()=>{
  const soufflet=modele.find(p=>/gaine-levier-soufflet$/.test(p.nom));
  for(const obstacle of modele.filter(p=>/jambe-d$|chassis-d$/.test(p.nom))){
    for(const p of uniques(points([soufflet]))){
      assert(!dedans(p,obstacle.tri),'soufflet dans '+obstacle.nom);
      assert(distanceMaillage(p,obstacle.tri)>.001,'soufflet au contact de '+obstacle.nom);
    }
  }
});

// 20 relevés manuels sur 05-pause.png (1672 x 941), agrandissement x4.
// Il s'agit des OCCULTANTS, et non de contours de jambes prétendument visibles.
// Les pieds et le bassin sont hors cadre, la mécanique sous le volant n'est pas
// identifiable. Ces repères bornent les ouvertures ; ils ne prouvent pas une
// fidélité photographique à 2 px. Quatre rendus logiciels / trois corrections
// contrôlent la pose et les volumes ; les images d'atelier ne sont pas livrées.
const OUVERTURES_REFERENCE05 = [
  {y:880,gantG:688,volantG:736,volantD:942,gantD:984},
  {y:895,gantG:683,volantG:776,volantD:906,gantD:988},
  {y:910,gantG:677,volantG:799,volantD:882,gantD:993},
  {y:925,gantG:669,volantG:812,volantD:868,gantD:999},
  {y:938,gantG:665,volantG:817,volantD:864,gantD:1003}
];
function projeter(p){
  const c=Math.cos(.02245),s=Math.sin(.02245),X=p[0]+.61,Y=p[1]-.779,d=X*c+Y*s;
  return [840+1314*p[2]/d,470.5-1314*(-X*s+Y*c)/d];
}
test('caméra prescrite : genoux dans les ouvertures, ancrages projetés à moins de 2 px',()=>{
  // Cibles calculées indépendamment depuis (.73,.36,+/- .09), pas depuis la photo.
  for(const [cote,attendu] of [['g',[751.1,914.0]],['d',[928.9,914.0]]]){
    const jambe=modele.find(p=>p.nom==='poste-interieur-jambe-'+cote);
    const anneau=points([jambe]).filter(p=>Math.abs(p[0]-.73)<1e-8);
    assert(anneau.length>0,'section anatomique du genou');
    const b=bornes(anneau),centre=b.min.map((v,k)=>(v+b.max[k])/2),pixel=projeter(centre);
    assert(Math.hypot(pixel[0]-attendu[0],pixel[1]-attendu[1])<2,'ancrage genou '+cote+' : '+pixel);
    const i=OUVERTURES_REFERENCE05.findIndex((r,k)=>k<4&&pixel[1]>=r.y&&pixel[1]<=OUVERTURES_REFERENCE05[k+1].y);
    assert(i>=0,'genou dans la bande basse visible');
    const a=OUVERTURES_REFERENCE05[i],z=OUVERTURES_REFERENCE05[i+1],f=(pixel[1]-a.y)/(z.y-a.y);
    const bord=cle=>a[cle]+f*(z[cle]-a[cle]);
    assert(pixel[0]>bord(cote==='g'?'gantG':'volantD')&&pixel[0]<bord(cote==='g'?'volantG':'gantD'));
  }
});
