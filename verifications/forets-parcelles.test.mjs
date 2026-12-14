// Les parcelles forestières gardent le même semis sur le terrain, dans la glace et au raccord.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const charger=createRequire(import.meta.url);
for(const nom of ['ferro/render-shared','carene','circuit','circuit-raccords-data','circuit-raccords',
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
const tailles=[];
for(const type of ['feuillu','pin','sapin','bouleau']){
  const e=type==='sapin'?'conifere':type;
  const adulte=['bois','feuillage','clair'].reduce((n,k)=>n+R.shapes.get(B.botanique.nomForme(e,false,'medium',k,0)).length,0);
  const compte=age=>['','-bois'].reduce((n,s)=>n+R.shapes.get('futaie-'+type+'-0-'+age+s).length,0);
  assert(compte('loin')<=100);assert(compte('lisiere')>compte('loin')*4);
  assert(compte('lisiere')<adulte/3);
  assert(compte('pousse')<compte('jeune'));assert(compte('jeune')<250);
  tailles.push({type,adulte,lisiere:compte('lisiere'),loin:compte('loin'),jeune:compte('jeune'),pousse:compte('pousse')});
  for(const age of ['pousse','jeune','lisiere','loin'])for(const fin of ['','-bois']){
    const tri=R.shapes.get('futaie-'+type+'-0-'+age+fin);
    for(const t of tri){
      assert.equal(t.length,6);assert(t.every(p=>p.every(Number.isFinite)));
      assert(t.slice(3).every(n=>Math.abs(Math.hypot(...n)-1)<1e-6));
    }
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
// Boîte locale mesurée sur les vrais sommets. Une borne de lot trop courte
// ferait disparaître le haut d'un arbre encore visible au bord du champ.
const formes=new Map();
function enveloppe(shape){
  if(formes.has(shape))return formes.get(shape);
  const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
  for(const tri of R.shapes.get(shape))for(const p of tri.slice(0,3))for(let k=0;k<3;k++){
    min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);
  }
  const coins=[];
  for(const x of [min[0],max[0]])for(const y of [min[1],max[1]])for(const z of [min[2],max[2]])coins.push([x,y,z]);
  formes.set(shape,coins);return coins;
}
function verifierEnveloppe(l){
  const detail=l.preparerDetail();
  for(const o of [...detail.objets,...detail.loin]){
    const c=Math.cos(o.r[1]),s=Math.sin(o.r[1]);
    for(const [x,y,z] of enveloppe(o.shape)){
      const dx=o.p[0]-l.centre[0]+c*x*o.s[0]+s*z*o.s[2];
      const dy=o.p[1]-l.centre[1]+y*o.s[1];
      const dz=o.p[2]-l.centre[2]-s*x*o.s[0]+c*z*o.s[2];
      assert(Math.hypot(dx,dy,dz)<=l.rayon+1e-5,'houppier hors du volume '+o.shape);
    }
  }
}
const peuple=creer(B.saisons.profil('ete','foret'));
assert(peuple.length>0);
for(const l of peuple){
  verifierEnveloppe(l);
  const detail=l.preparerDetail(),semis=F.serialiser(l).semisProgressif.semis;
  const arbres=detail.objets.filter(o=>Math.floor(o.mat)===26),loin=detail.loin.filter(o=>Math.floor(o.mat)===26);
  assert.equal(arbres.length,l.parcelles*128);assert.equal(loin.length,l.parcelles*5);
  for(let parcelle=0;parcelle<l.parcelles;parcelle++){
    const n=parcelle*12,[rx,ry,rz]=semis.subarray(n+3,n+6),cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
    const ax=[cy*cz,cy*sz,-sy], ay=[cz*sy*sx-sz*cx,sz*sy*sx+cz*cx,cy*sx],az=[cz*sy*cx+sz*sx,sz*sy*cx-cz*sx,cy*cx];
    for(let i=0;i<F.SUJETS;i++){
      const a=F.sujet(i,l.varianteForet),o=arbres[parcelle*128+i],h=o.s[1],[x,,z]=o.p,y=o.p[1]-h*.5;
      const racine=ay.map((_,k)=>semis[n+k]+a.x*semis[n+6]*ax[k]-.5*semis[n+7]*ay[k]+a.z*semis[n+8]*az[k]);
      assert(Math.hypot(x-racine[0],y-racine[1],z-racine[2])<1e-7);
      assert(Math.abs(y-.2*x-.14*z)<.0001);
      const dx=x-Math.floor(x/60)*60,dz=z-Math.floor(z/60)*60;
      const u=(16*dx-2*dz)/222,v=(14*dz-dx)/222;
      assert(u>=0&&v>=0&&u+v<=1);
      assert(x<850&&(x<280||x>490));
      assert(Math.abs(x-670)>125/2||Math.abs(z-215)>160);
      assert.equal(o.r[0],0);assert.equal(o.r[2],0);assert.equal(o.s[0],o.s[2]);
      assert(Math.abs(h-semis[n+7]*a.h)<1e-9);
      if(i<F.ADULTES){
        assert.equal(o.shape,B.botanique.nomForme('feuillu',false,'medium','bois',l.varianteForet));
        assert.deepEqual(loin[parcelle*5+i].p,o.p);assert.deepEqual(loin[parcelle*5+i].s,o.s);
        assert.equal(detail.objets.filter(m=>m.p===o.p&&m.mat===27).length,2);
      }
    }
  }
}
// Dans les glaces, le centre de la base des trois faces d'un tronc groupé
// retombe sur la racine du sujet principal, y compris si le sol est incliné.
function positionMonde(o,local){
  const [rx,ry,rz]=o.r,cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
  const ax=[cy*cz,cy*sz,-sy], ay=[cz*sy*sx-sz*cx,sz*sy*sx+cz*cx,cy*sx],az=[cz*sy*cx+sz*sx,sz*sy*cx-cz*sx,cy*cx];
  return o.p.map((p,k)=>p+local[0]*o.s[0]*ax[k]+local[1]*o.s[1]*ay[k]+local[2]*o.s[2]*az[k]);
}
let groupesVerifies=0,piedsMiroir=0;
const carree=F.serialiser(peuple[0]);carree.lisiere=false;
const reg=carree.semisProgressif.semis;
for(let n=0;n<reg.length;n+=12)reg[n+8]=reg[n+6];
for(const lot of [...peuple,F.rehydrater(carree)]){
  const glace=F.lotMiroir(lot);assert.notEqual(glace,lot);
  assert.deepEqual([glace.centre,glace.rayon,glace.portee,glace.bascule],[lot.centre,lot.rayon,lot.portee,lot.bascule]);
  const original=lot.preparerDetail(),miroir=glace.preparerDetail(),futs=miroir.loin.filter(o=>Math.floor(o.mat)===26);
  assert.deepEqual(miroir.objets.map(o=>[o.p,o.r,o.s]).filter((o,i)=>Math.floor(miroir.objets[i].mat)===26),
    original.objets.filter(o=>Math.floor(o.mat)===26).map(o=>[o.p,o.r,o.s]));
  const adultes=original.loin.filter(o=>Math.floor(o.mat)===26);
  assert(new Set(miroir.loin.map(o=>o.shape)).size<=2,'deux appels par lot de miroir');
  assert(miroir.loin.every(o=>R.shapes.has(o.shape)));
  if(futs[0].shape.includes('parcelle')){
    groupesVerifies++;assert.equal(futs.length*5,adultes.length);
    futs.forEach((g,n)=>{
      const geo=R.shapes.get(g.shape),pas=geo.length/F.ADULTES;
      for(let i=0;i<F.ADULTES;i++){
        const pied=[0,0,0];
        for(let j=0;j<3;j++)for(let k=0;k<3;k++)pied[k]+=geo[pas*i+j][0][k]/3;
        const racine=positionMonde(g,pied),a=adultes[n*5+i];
        assert(Math.hypot(racine[0]-a.p[0],racine[1]-(a.p[1]-a.s[1]/2),racine[2]-a.p[2])<1e-4);
        piedsMiroir++;
      }
    });
  }else{
    assert.deepEqual(futs.map(o=>[o.p,o.r,o.s]),adultes.map(o=>[o.p,o.r,o.s]));
  }
  assert.deepEqual(miroir.loin,glace.preparerLoin());
  assert.deepEqual(miroir.loin,F.lotMiroir(F.rehydrater(F.serialiser(lot))).preparerLoin());
}
assert(groupesVerifies>0&&piedsMiroir>=5);
const pente=F.serialiser(peuple[0]);pente.lisiere=false;pente.semisProgressif.semis[3]=.81;
const escarpe=F.rehydrater(pente),refPente=F.lotMiroir(escarpe).preparerLoin().filter(o=>Math.floor(o.mat)===26);
assert(refPente.every(o=>o.r[0]===0&&o.r[2]===0&&!o.shape.includes('parcelle')));
assert.deepEqual(refPente.map(o=>o.p),escarpe.preparerLoin().filter(o=>Math.floor(o.mat)===26).map(o=>o.p));
const nus=creer(B.saisons.profil('hiver','foret'));
assert(nus.every(l=>l.nu&&l.preparerDetail().objets.every(o=>Math.floor(o.mat)===26)));
assert(nus.every(l=>F.lotMiroir(l).preparerLoin().every(o=>Math.floor(o.mat)===26)));

// Toutes les espèces rejoignent le même chemin de pose. Les persistants gardent
// leurs aiguilles en hiver, y compris au niveau de détail économique.
for(const [theme,type,essence] of [['cote',1,'pin'],['pacifique',2,'conifere']]){
  for(const q of ['low','high']){
    const lots=F.construireEtapes({...circuit,theme},sol,batiments,axe,B.saisons.profil('hiver',theme),
      {vegetationQualite:q},null).next().value;
    assert(lots.length);
    assert(lots.every(l=>l.typeForet===type&&!l.nu));
    const l=lots[0],o=l.preparerDetail().objets;
    assert.equal(o[0].shape,B.botanique.nomForme(essence,false,q==='low'?'low':'medium','bois',l.varianteForet));
    assert.deepEqual(o.slice(0,3).map(x=>Math.floor(x.mat)),[26,27,27]);
    verifierEnveloppe(l);
  }
}
// T4 : islande (Landes-Noire) et écosse (Route sans fin) plantent le bouleau.
// Caduc comme le feuillu : nu en hiver, aiguilles jamais, mêmes chemins de pose.
for(const theme of ['islande','ecosse']){
  for(const q of ['low','high']){
    const ete=F.construireEtapes({...circuit,theme},sol,batiments,axe,B.saisons.profil('ete',theme),
      {vegetationQualite:q},null).next().value;
    assert(ete.length,'des parcelles de bouleau pour '+theme);
    assert(ete.every(l=>l.typeForet===3&&!l.nu));
    const l=ete[0],o=l.preparerDetail().objets;
    assert.equal(o[0].shape,B.botanique.nomForme('bouleau',false,q==='low'?'low':'medium','bois',l.varianteForet));
    assert.deepEqual(o.slice(0,3).map(x=>Math.floor(x.mat)),[26,27,27]);
    verifierEnveloppe(l);
    const hiver=F.construireEtapes({...circuit,theme},sol,batiments,axe,B.saisons.profil('hiver',theme),
      {vegetationQualite:q},null).next().value;
    assert(hiver.length);
    assert(hiver.every(l=>l.typeForet===3&&l.nu));
    assert(hiver.every(l=>l.preparerDetail().objets.every(x=>Math.floor(x.mat)===26)));
    assert(hiver.every(l=>F.lotMiroir(l).preparerLoin().every(x=>Math.floor(x.mat)===26)));
  }
}
// « Rideau vert aplati » : chaque sujet porte sa propre nuance (teinte élargie, écart
// de teinte par canal de moyenne 1). Aucune valeur hors domaine, vraie diversité dans un lot.
for(const l of peuple){
  const couleurs=l.preparerDetail().objets.filter(x=>x.mat===27).map(x=>x.color);
  assert(couleurs.length);
  const distincts=new Set(couleurs.map(c=>c.join(',')));
  assert(distincts.size>20,'les houppiers d’un lot ne partagent pas la même teinte');
  for(const c of couleurs)for(const v of c){assert(Number.isFinite(v)&&v>=0&&v<=1.2,'teinte foliaire dans le domaine');}
  const miroir=F.lotMiroir(l);
  if(!miroir.preparerLoin().some(x=>x.shape.includes('parcelle'))){
    assert.deepEqual(l.preparerLoin().filter(x=>x.mat===27).map(x=>x.color),
      miroir.preparerLoin().filter(x=>x.mat===27).map(x=>x.color),'même nuance au miroir que dans la vue');
  }
}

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
const A=copie.preparerDetail(),B0=miroirSeul.preparerDetail();assert.deepEqual(A,B0);
assert.equal(A.objets.filter(o=>Math.floor(o.mat)===26).length,128*copie.parcelles);
const procheDabord=B.bosquets.rehydrater(structuredClone(graines));
assert(procheDabord.preparerDetail().loin.length);
assert.deepEqual(copie.objetsOmbreLointaine(),A.loin);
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
console.log('Triangles par âge et essence',tailles);
console.log('Forêt, parcelles visibles avant/glace',avant.length,glace.length,'; parcelles communes vérifiées aux raccords',total);
