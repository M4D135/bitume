// Arbres-suite2 (9 décembre 2026) : le mélèze des parcelles du thème baikal (Circuit de
// la Glace Vive) et le palmier des parcelles du thème corail (Baie-du-Corail), avec son
// sous-bois d'arbustes au premier plan. Géométrie finie, orientée et bornée comme les
// autres essences ; budgets par palier ; déterminisme à la graine ; aucun solide porté
// par le semis ; les géométries historiques de l'ovale et de la Stura restent intactes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const charger=createRequire(import.meta.url);
for(const nom of ['ferro/render-shared','carene','circuit','circuit-raccords-data','circuit-raccords',
  'route-sans-fin','route-sans-fin-fenetre','destinations','coniferes-alpins','saisons','botanique',
  'ecologie','bosquets','forets','ovale-forges-decor','bords','decor'])
  charger('../src/'+nom+'.js');
const B=globalThis.BITUME, R=globalThis.FRender.shared, F=B.forets, A=B.coniferesAlpins;
// ovale-forges-decor se charge après forets (comme dans la page) : on déclenche
// l'enregistrement différé des formes du palmier, que construireEtapes ferait aussi.
F.enregistrerPalmier();
const faces=n=>R.shapes.get(n)?.length??-1;
const compte=(t,v,age)=>faces('futaie-'+t+'-'+v+'-'+age+'-bois')+faces('futaie-'+t+'-'+v+'-'+age);
let controles=0;
const verifier=(nom,f)=>{f();controles++;console.log('ok '+nom);};
const hash=v=>JSON.stringify(v);

verifier('deux essences de parcelle joins : mélèze (4) et palmier (5), thèmes baikal et corail',()=>{
  assert.deepEqual(F.TYPES,['feuillu','pin','sapin','bouleau','meleze','palmier']);
  assert.equal(compte('meleze',2,'loin'),98);
  assert.equal(compte('palmier',2,'loin'),90);
});

verifier('les géométries historiques de l’ovale et de la Stura sont intactes',()=>{
  assert.deepEqual([faces('alizes-palmes'),faces('alizes-palmes-loin'),faces('alizes-stipe'),
    faces('alizes-stipe-loin'),faces('alizes-arbuste'),faces('alizes-arbuste-loin')],
    // Contour constant (David, 12/12/2026) : les palmes lointaines gardent leurs neuf paires de folioles (352 → 528)
    // et l'arbuste ses neuf rameaux et toutes ses feuilles sans talon (50 → 144). Le proche est inchangé.
    [1452,528,280,72,252,144]);
  assert.equal(faces('arbre-alpin-meleze-proche-v0-toutes'),13860);
  assert.equal(faces('arbre-alpin-meleze-moyen-v0-toutes'),5280);
  assert.equal(faces('arbre-alpin-meleze-leger-v0-toutes'),2200);
  assert.equal(faces('arbre-alpin-meleze-loin-v0-toutes'),440);
});

verifier('budgets par palier du mélèze et du palmier, les trois variantes',()=>{
  for(const v of [0,1,2]){
    // Mélèze : même emprise que les autres essences (loin <= 100, lisiere entre 4 et
    // trois fois le lointain, jeunesses sous 250, pousse plus légère que le jeune).
    assert(compte('meleze',v,'loin')<=100,'loin mélèze v'+v);
    assert(compte('meleze',v,'lisiere')>compte('meleze',v,'loin')*4);
    assert(compte('meleze',v,'pousse')<compte('meleze',v,'jeune'));
    assert(compte('meleze',v,'jeune')<250,'jeune mélèze v'+v+' : '+compte('meleze',v,'jeune'));
    // Adultes proches : les détails alpins moyen (ou léger au palier économique).
    const adulteA=A.nom('moyen',v,'bois'),adulteB=A.nom('moyen',v,'toutes');
    assert(compte('meleze',v,'lisiere')<(faces(adulteA)+faces(adulteB))/3);
    // Palmier : idem, avec ses propres noms.
    assert(compte('palmier',v,'loin')<=100,'loin palmier v'+v);
    assert(compte('palmier',v,'lisiere')>compte('palmier',v,'loin')*4);
    assert(compte('palmier',v,'pousse')<compte('palmier',v,'jeune'));
    assert(compte('palmier',v,'jeune')<250);
    // Contour constant (David, 12/12/2026) : la couronne de lisière garde les neuf paires de folioles de l'adulte.
    assert(compte('palmier',v,'lisiere')<(faces('futaie-palmier-'+v+'-adulte-bois')+faces('futaie-palmier-'+v+'-adulte'))/2.5);
    const agesPalmier=['pousse','jeune','lisiere','loin','adulte','glace','glace-parcelle0','glace-parcelle2'];
    const agesMeleze=['pousse','jeune','lisiere','loin','glace','glace-parcelle0','glace-parcelle2'];
    for(const age of agesPalmier)for(const bois of [true,false])
      assert(faces('futaie-palmier-'+v+'-'+age+(bois?'-bois':''))>0,'forme manquante palmier v'+v+' '+age);
    for(const age of agesMeleze)for(const bois of [true,false])
      assert(faces('futaie-meleze-'+v+'-'+age+(bois?'-bois':''))>0,'forme meleze manquante v'+v+' '+age);
  }
});

verifier('géométrie finie, normales unitaires, cube tenu dans la tolérance historique',()=>{
  // Les jeunes plants historiques débordent déjà du cube jusqu'à 0,5538 sur main ;
  // les nouvelles essences restent dans cette tolérance, les adultes dans le cube strict.
  const stricte=n=>!/-pousse|jeune/.test(n);
  for(const t of ['meleze','palmier'])for(let v=0;v<3;v++)
    for(const age of ['pousse','jeune','lisiere','loin','glace','glace-parcelle0','glace-parcelle1','glace-parcelle2'].concat(t==='palmier'?['adulte']:[]))
      for(const bois of [true,false]){
    const n='futaie-'+t+'-'+v+'-'+age+(bois?'-bois':'');
    const f=R.shapes.get(n);assert(f,'forme '+n);
    for(const tri of f){
      assert.equal(tri.length,6);
      for(const p of tri)assert(p.every(Number.isFinite));
      const lim=stricte(n)?.5000001:.56;
      for(let k=0;k<3;k++)for(const x of tri[k])assert(Math.abs(x)<=lim,n+' hors cube '+x);
      for(const nn of tri.slice(3))assert(Math.abs(Math.hypot(...nn)-1)<1e-6,n+' normale non unitaire');
    }
  }
});

// Terrain synthétique identique à forets-parcelles : trois bandes protégées (chaussée,
// eau, bâtiment) et des triangle de sol obliques pour l'inscription des parcelles.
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
const creer=(theme,saison,q='high')=>{
  const circuit={theme,largeur:12,graine:37};
  return F.construireEtapes(circuit,sol,batiments,axe,B.saisons.profil(saison,theme),{vegetationQualite:q},null).next().value;
};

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

verifier('corail : parcelles de palmiers, jamais nues, sous-bois au seul premier plan',()=>{
  for(const q of ['low','high']){
    const ete=creer('corail','ete',q);
    assert(ete.length,'des parcelles de palmiers au corail');
    assert(ete.every(l=>l.typeForet===5&&!l.nu));
    const l=ete[0],detail=l.preparerDetail(),loin=l.preparerLoin();
    const adultes=detail.objets.filter(o=>Math.floor(o.mat)===26&&o.shape.startsWith('futaie-palmier')&&o.shape.endsWith('-adulte-bois'));
    assert.equal(adultes.length,l.parcelles*F.ADULTES);
    if(q==='high')assert.equal(adultes[0].shape,'futaie-palmier-'+l.varianteForet+'-adulte-bois');
    // Deux objets par adulte proche : fût et couronne, tous deux mat 26/27.
    const couronnes=detail.objets.filter(o=>o.shape==='futaie-palmier-'+l.varianteForet+'-adulte');
    assert.equal(couronnes.length,adultes.length);
    // Jeunesses : jeunes plants et pousses, avec leurs deux matières.
    const jeunes=detail.objets.filter(o=>/-jeune|-pousse/.test(o.shape)&&Math.floor(o.mat)===26);
    assert(jeunes.length>adultes.length,'des jeunesses sous la couronne');
    // Sous-bois : quatre arbustes par cellule de palmier, jamais dans le lointain.
    const arbustes=detail.objets.filter(o=>o.shape==='alizes-arbuste');
    assert.equal(arbustes.length,l.parcelles*4,'sous-bois au premier plan');
    assert(!loin.some(o=>o.shape==='alizes-arbuste'),'sous-bois hors du lointain');
    for(const o of arbustes){assert(o.mat===27);assert(o.color.every(v=>Number.isFinite(v)&&v>=0));}
    // Aucun solide ne dépend du semis.
    for(const o of [...detail.objets,...loin])assert(!o.collision&&!o.solide);
    verifierEnveloppe(l);
    // Hiver : le corail suit le profil « côte », les palmiers restent verts.
    const hiver=creer('corail','hiver',q);
    assert(hiver.every(x=>!x.nu),'palmiers jamais nus');
    assert(hiver.every(x=>x.preparerDetail().objets.some(o=>o.mat===27)));
  }
});

verifier('baïkal : parcelles de mélèzes, caducs — aiguilles l’été, bois nu l’hiver',()=>{
  for(const q of ['low','high']){
    const ete=creer('baikal','ete',q);
    assert(ete.length,'des parcelles de mélèzes au baïkal');
    assert(ete.every(l=>l.typeForet===4&&!l.nu));
    const l=ete[0],detail=l.preparerDetail();
    const adultes=detail.objets.filter(o=>Math.floor(o.mat)===26&&o.shape.startsWith('arbre-alpin-meleze'));
    assert.equal(adultes.length,l.parcelles*F.ADULTES);
    const detailAttendu=A.nom(q==='low'?'leger':'moyen',l.varianteForet,'bois');
    assert.equal(adultes[0].shape,detailAttendu);
    assert(detail.objets.some(o=>o.shape===A.nom(q==='low'?'leger':'moyen',l.varianteForet,'toutes')));
    const jeunes=detail.objets.filter(o=>/-jeune|-pousse/.test(o.shape)&&Math.floor(o.mat)===26);
    assert(jeunes.length>adultes.length);
    for(const o of [...detail.objets,...l.preparerLoin()])assert(!o.collision&&!o.solide);
    verifierEnveloppe(l);
    // Hiver : nu comme les caducs du décor, bois seul, au détail comme au miroir.
    const hiver=creer('baikal','hiver',q);
    assert(hiver.every(x=>x.nu),'mélèze nu en hiver');
    assert(hiver.every(x=>x.preparerDetail().objets.every(o=>Math.floor(o.mat)===26)));
    assert(hiver.every(x=>F.lotMiroir(x).preparerLoin().every(o=>Math.floor(o.mat)===26)));
    // Automne : palette caduque (teinte saisonnière appliquée, aiguilles présentes).
    const automne=creer('baikal','automne',q);
    assert(automne.every(x=>!x.nu));
  }
});

verifier('miroirs des deux essences : silhouettes enregistrées, deux appels par lot au plus',()=>{
  for(const theme of ['corail','baikal'])for(const l of creer(theme,'ete')){
    const glace=F.lotMiroir(l);
    assert.deepEqual([glace.centre,glace.rayon],[l.centre,l.rayon]);
    const objets=[...glace.preparerDetail().objets,...glace.preparerLoin()];
    assert(objets.length);
    for(const o of objets)assert(R.shapes.has(o.shape),'forme de glace '+o.shape);
    assert(new Set(glace.preparerLoin().map(o=>o.shape)).size<=2);
  }
});

verifier('déterminisme : même graine, même semis, mêmes objets',()=>{
  for(const theme of ['corail','baikal']){
    const un=creer(theme,'ete'),deux=creer(theme,'ete');
    assert.equal(un.length,deux.length);
    for(let i=0;i<un.length;i++){
      assert.equal(hash(F.serialiser(un[i])),hash(F.serialiser(deux[i])));
      assert.equal(hash(un[i].preparerDetail().objets),hash(deux[i].preparerDetail().objets));
      assert.equal(hash(un[i].preparerLoin()),hash(deux[i].preparerLoin()));
      assert.equal(hash(F.rehydrater(F.serialiser(un[i])).preparerDetail().objets),hash(un[i].preparerDetail().objets));
    }
  }
});

verifier('les autres thèmes sont inchangés : feuillu au grand huit, sapin au pacifique',()=>{
  for(const [theme,type] of [['foret',0],['pacifique',2]]){
    const lots=creer(theme,'ete');
    assert(lots.length);
    assert(lots.every(l=>l.typeForet===type));
    const l=lots[0],o=l.preparerDetail().objets;
    assert.equal(o[0].shape,B.botanique.nomForme(type===0?'feuillu':'conifere',false,'medium','bois',l.varianteForet));
    assert(!o.some(x=>x.shape==='alizes-arbuste'));
    verifierEnveloppe(l);
  }
});

console.log('arbres-corail-baikal : '+controles+' contrôles verts');