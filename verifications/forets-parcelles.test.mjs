// Les parcelles forestières gardent le même semis sur le terrain, dans la glace et au raccord.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const charger=createRequire(import.meta.url);
for(const nom of ['ferro/render-shared','carene','circuit','rallye','circuit-raccords-data','circuit-raccords',
  'route-sans-fin','route-sans-fin-fenetre','destinations','saisons','botanique','ecologie','bosquets','forets','bords','decor'])
  charger('../src/'+nom+'.js');
const B=globalThis.BITUME, R=globalThis.FRender.shared, F=B.forets;
for(let v=0;v<F.VARIANTES;v++){
  const racines=new Set();
  for(let i=0;i<F.SUJETS;i++){
    const p=F.sujet(i,v);
    assert(p.x>-.5&&p.z>-.5&&p.x+p.z<=1e-10);
    assert(p.h>0&&p.h<=1);
    racines.add(p.x+','+p.z);
  }
  assert.equal(racines.size,128);
}
for(const type of ['feuillu','pin','sapin']){
  const proche=R.shapes.get('futaie-'+type+'-0'),loin=R.shapes.get('futaie-'+type+'-0-loin');
  assert(proche.length>loin.length*3);
  assert(loin.some(t=>t.some(p=>p[0]<-.1)));
  for(const tri of proche.concat(loin)){
    assert.equal(tri.length,6);
    for(const p of tri)assert(p.every(Number.isFinite));
  }
}
// Une parcelle sur un triangle oblique. Trois bandes voisines sont protégées
// respectivement par la chaussée, l'eau et les bâtiments.
const triangles=[],sommets=[],indices=[];
for(let z=0;z<480;z+=60)for(let x=0;x<1000;x+=60){
  triangles.push(indices.length);
  for(const [px,pz] of [[x,z],[x+14,z+1],[x+2,z+16]]){
    indices.push(sommets.length/13);
    sommets.push(px,.2*px+.14*pz,pz,0,1,0,0,0,0,8,0,0,0);
  }
}
const sol={liste:[{surfaceType:'terrain',herbeTriangles:triangles,sommets,indices}],
  niveauEauA:x=>x>280&&x<490?0:NaN};
const batiments=[{objets:[{p:[670,0,215],s:[125,5,320],collision:'cabane'}]}];
const axe=()=>({i:-1});axe.dansRayon=(x,z,r)=>({i:x+r>850?0:-1});
const circuit={theme:'foret',largeur:12,graine:37};
const creer=saison=>F.construireEtapes(circuit,sol,batiments,axe,saison,{vegetationQualite:'high'},null).next().value;
const peuple=creer(B.saisons.profil('ete','foret'));
assert(peuple.length>0);
for(const l of peuple)for(const o of l.preparerLoin().filter(o=>o.mat===26)){
  const [rx,ry,rz]=o.r, cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
  const ax=[cy*cz,cy*sz,-sy], ay=[cz*sy*sx-sz*cx,sz*sy*sx+cz*cx,cy*sx],az=[cz*sy*cx+sz*sx,sz*sy*cx-cz*sx,cy*cx];
  for(let i=0;i<F.SUJETS;i++){
    const p=F.sujet(i,l.varianteForet);
    const [x,y,z]=o.p.map((n,k)=>n+p.x*o.s[0]*ax[k]-.5*o.s[1]*ay[k]+p.z*o.s[2]*az[k]);
    assert(Math.abs(y-.2*x-.14*z)<.0001);
    const dx=x-Math.floor(x/60)*60,dz=z-Math.floor(z/60)*60;
    const u=(16*dx-2*dz)/222,v=(14*dz-dx)/222;
    assert(u>=0&&v>=0&&u+v<=1);
    assert(x<850&&(x<280||x>490));
    assert(Math.abs(x-670)>125/2||Math.abs(z-215)>160);
  }
}
const nus=creer(B.saisons.profil('hiver','foret'));
assert(nus.every(l=>l.nu&&l.preparerDetail().objets.every(o=>o.mat===26)));

const options={organique:true,qualite:'low',vegetation:true,vegetationQualite:'low',saison:'ete',decorProgressif:true};
const jeu=readFileSync(new URL('../src/jeu.js',import.meta.url),'utf8');
const [longuesOmbres]=Function('return '+jeu.match(/const CATALOGUE = (\[[\s\S]*?\n  \]);/)[1])();
const ferme=B.raccords.creer({...longuesOmbres,graine:31});
assert(ferme.tronconsThemes?.length&&!ferme.sansFinFenetre);
const decorFerme=B.decor.construire(ferme,options);
const bois=decorFerme.lots.filter(l=>l.foret);
assert(bois.length>32);
assert.deepEqual(new Set(bois.map(l=>l.typeForet)),new Set([0,2]));
assert(bois.every(l=>l.objets.length===0&&l.loin.length===0&&l.population===128*l.parcelles));
assert(bois.every(l=>!decorFerme.lotsHerbier.includes(l)));

// Deux caméras regardent dans des directions opposées au même instant. FERRO utilise un BVH
// indépendant dans chaque vue et ne crée les deux matières que pour les lots sélectionnés.
const oeil=[ferme.x[100],ferme.y[100]+2,ferme.z[100]], vue=yaw=>{
  const camera={yaw,pitch:0},axes=R.cameraAxes(camera),tan=Math.tan(Math.PI/6),radii={};
  R.setFrustumRadii(radii,tan*1.6,tan);
  const etat=R.lotViewState();etat.reset(bois,true);etat.prepare(bois,oeil,60,1080);
  const accepte=b=>R.visible(b,oeil,axes,tan*1.6,tan,440,radii);
  return etat.candidates(accepte).filter(e=>e.distance<e.range&&accepte(e.bounds)).map(e=>e.lot);
};
const avant=vue(0),glace=vue(Math.PI);
assert(avant.length&&glace.length);
const miroirSeul=glace.find(l=>!avant.includes(l));assert(miroirSeul);
for(const l of avant)l.preparerLoin();
assert.equal(miroirSeul.loin.length,0);
const graines=B.bosquets.serialiser(miroirSeul);
const copie=B.bosquets.rehydrater(structuredClone(graines));
assert.deepEqual(copie.preparerLoin(),miroirSeul.preparerLoin());
assert.deepEqual(copie.preparerDetail().objets,miroirSeul.preparerDetail().objets);
assert.equal(copie.objets.length,2*copie.parcelles);
const procheDabord=B.bosquets.rehydrater(structuredClone(graines));
procheDabord.preparerDetail();assert(procheDabord.loin.length);
assert.deepEqual(copie.objets.map(o=>o.p),copie.loin.map(o=>o.p));
assert.deepEqual(copie.objets.map(o=>o.s),copie.loin.map(o=>o.s));
assert.deepEqual(copie.objetsOmbreLointaine(),copie.loin);
assert(bois.some(l=>!l.loin.length&&!l.objets.length));

const fenetre=B.routeSansFinFenetre.creer(4242,{maxSegments:4});
function parcellesProches(decor,p){
  const empreintes=[];
  for(const lot of decor.lots){
    if(!lot.foret||Math.hypot(lot.centre[0]-p.x,lot.centre[2]-p.z)>150+lot.rayon)continue;
    const semis=B.forets.serialiser(lot).semisProgressif.semis;
    for(let i=0;i<semis.length;i+=12)if(Math.hypot(semis[i]-p.x,semis[i+2]-p.z)<150)
      empreintes.push([lot.typeForet,lot.varianteForet,...semis.subarray(i,i+12)].join('/'));
  }
  return empreintes.sort();
}
let dernier=B.decor.construire(fenetre.c,options),extensions=0,retraits=0,total=0;
for(let s=0;s<8000;s+=140){
  const ancien=fenetre.c,c=B.routeSansFinFenetre.avancer(fenetre,[s]);
  if(ancien===c)continue;
  const p=B.circuit.echantillon(c,s-c.sansFinFenetre.sOrigine);
  const courant=B.decor.construire(c,options),a=parcellesProches(dernier,p),b=parcellesProches(courant,p);
  assert.equal(a.length,b.length,'quantité au raccord '+s);
  assert.deepEqual(a,b,'pieds, essences, hauteurs et pigments au raccord '+s);
  if(!a.length){dernier=courant;continue;}
  total+=a.length;
  if(ancien.sansFinFenetre.k0===c.sansFinFenetre.k0)extensions++;else retraits++;
  dernier=courant;
}
assert(extensions>=2&&retraits>=2);
console.log('Forêt, parcelles visibles avant/glace',avant.length,glace.length,'; parcelles communes vérifiées aux raccords',total);
