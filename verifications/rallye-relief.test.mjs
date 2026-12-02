// Les itinéraires en terre suivent le relief, avec une même assiette en qualité
// légère/fine, après rechargement du décor et au recouvrement des fenêtres.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {catalogueJeu,creerCircuitCatalogue} from '../tools/qualification/circuit-catalogue.mjs';
const req=createRequire(import.meta.url);
for(const f of ['circuit','rallye','carene','bords','route-sans-fin','route-sans-fin-fenetre','couverts',
  'route-des-cimes-decor','larche-relief','coniferes-alpins','pietraporzio-data','argentera-data','pietraporzio',
  'larche-vinadio-decor','marseille-decor','destinations','virages','botanique','ecologie','saisons','vegetation',
  'bosquets','baikal','batiments','lieux','lagon','ovale-forges-decor','signalisation-course','equipe-stands','decor']) req('../src/'+f+'.js');
const B=globalThis.BITUME;
const profil=c=>c.rallye.chemins.map(p=>({distance:p.distance,trace:p.trace.map(q=>[q.x,q.y,q.z,q.s,q.pente])}));
const terrain={qualite:'high',organique:true,saison:'ete',vegetation:false};
function pente(c){
 for(const p of c.rallye.chemins){
  for(let i=1;i<p.trace.length;i++){
   const a=p.trace[i-1],b=p.trace[i],dy=Math.abs(b.y-a.y),ds=Math.hypot(b.x-a.x,b.z-a.z);
   assert(dy<=.180001*ds,c.id+' : pente du détour '+p.id+' à '+b.s);
  }
  const premier=p.trace[0],dernier=p.trace.at(-1);
  assert.equal(premier.y,premier.yTrace,'raccord entrée conservé');
  assert.equal(dernier.y,dernier.yTrace,'raccord sortie conservé');
  assert.equal(premier.s,p.debut);assert(Math.abs(dernier.s-p.fin)<1e-8);
 }
}
// Contrôle indépendant dans les triangles affichés, en été et sous le voile
// d'hiver. Le bord de terre reprend le rocher, le sable ou l'herbe qui le touche.
function pigments(d,id){
 const chemins=d.nappes.filter(n=>n.surfaceType==='chemin');
 for(const n of chemins)assert.equal(n.vertexTint,'smooth',id+' : transition de couleur continue, sans triangles plats');
 for(const ix of new Set([Math.floor(chemins.length/4),Math.floor(chemins.length/2),Math.floor(3*chemins.length/4)])){
  const nap=chemins[ix],s=nap.sommets,milieu=91*Math.floor(s.length/182);
  for(const k of [milieu,milieu+78]){
   const x=s[k],y=s[k+1]+.015,z=s[k+2];let ecart=Infinity,couleur=null;
   for(const n of d.nappes){
    if(n.surfaceType!=='terrain' && n.surfaceType!=='panorama')continue;
    if(Math.hypot(x-n.centre[0],z-n.centre[2])>n.rayon)continue;
    const v=n.sommets,indices=n.indices;
    for(let i=0;i<indices.length;i+=3){
     const a=13*indices[i],b=13*indices[i+1],c=13*indices[i+2];
     const det=(v[b+2]-v[c+2])*(v[a]-v[c])+(v[c]-v[b])*(v[a+2]-v[c+2]);
     if(Math.abs(det)<1e-9)continue;
     const u=((v[b+2]-v[c+2])*(x-v[c])+(v[c]-v[b])*(z-v[c+2]))/det;
     const w=((v[c+2]-v[a+2])*(x-v[c])+(v[a]-v[c])*(z-v[c+2]))/det, r=1-u-w;
     if(Math.min(u,w,r)<-.00001)continue;
     const e=Math.abs(y-u*v[a+1]-w*v[b+1]-r*v[c+1]);
     if(e>=ecart)continue;
     ecart=e;couleur=[10,11,12].map(j=>u*v[a+j]+w*v[b+j]+r*v[c+j]);
    }
   }
   assert(couleur && ecart<.003,id+' : terrain présent sous la rive colorée');
   for(let j=0;j<3;j++)assert(Math.abs(s[k+10+j]-couleur[j])<.000002,id+' : pigment du terrain au bord '+j);
  }
 }
}
// À la sortie du premier chemin des Cimes, les triangles restent des vibreurs pour les
// roues. Les bandes rouges/blanches s'arrêtent aux endroits réellement couverts de terre.
function verifierSortieCimes(c,decor) {
 const chemin=c.rallye.chemins[0], fin=chemin.trace.at(-1), sonde={};
 let couverts=0, exterieurs=0;
 for (const n of decor.nappes.filter(n=>n.surfaceType==='accotement')) {
  const v=n.sommets;
  for (let i=0;i<n.indices.length;i+=3) {
   if (n.surfacesPhysX[i/3]!==2) continue;
   for (const indice of n.indices.subarray(i,i+3)) {
    const k=indice*13, x=v[k], z=v[k+2];
    if (Math.hypot(x-fin.x,z-fin.z)>75) continue;
    const q=B.rallye.projeter(c,x,z,v[k+1],sonde,2);
    if (q && q.chemin===chemin && q.distance<chemin.largeur/2 && Math.abs(q.y-v[k+1])<.7) {
     assert.equal(v[k+9],25.125,'aucune dent de peinture au milieu du passage');couverts++;
    } else if (!q) {
     assert.equal(v[k+9],14.25,'peinture conservée de part et d’autre du passage');exterieurs++;
    }
   }
  }
 }
 assert(couverts>20 && exterieurs>20,'vibreurs présents dans le passage et de part et d’autre');
}
// Une route haute n'impose plus sa cote à une piste de terre traversant la plaine.
const test={rallye:{chemins:[{debut:0,fin:400,longueur:400,largeur:6.7,
 trace:Array.from({length:81},(_,i)=>({x:i*5,y:8,z:0,cap:0,pente:0,courbure:0,s:i*5}))}]}};
B.rallye.suivreTerrain(test,()=>0);
assert(Math.abs(test.rallye.chemins[0].trace[40].y-.08)<1e-9,'terre posée dans la plaine au milieu');
pente(test);
const temoin=profil(test);B.rallye.suivreTerrain(test,()=>0);assert.deepEqual(profil(test),temoin);
// Une pente entre deux futures jonctions peut imposer plus de 18 %. La borne
// s'adapte alors explicitement, sans déplacer le raccord pour feindre ce plafond.
const raide={rallye:{chemins:[{debut:0,fin:400,longueur:400,largeur:6.7,
 trace:Array.from({length:81},(_,i)=>({x:i*5,y:i*150/80,z:0,cap:0,pente:.375,courbure:0,s:i*5}))}]}};
B.rallye.suivreTerrain(raide,()=>0);
const t=raide.rallye.chemins[0].trace;
assert.equal(t[0].y,0);assert.equal(t.at(-1).y,150);
for(let i=1;i<t.length;i++)assert(Math.abs(t[i].y-t[i-1].y)<=.385001*(t[i].x-t[i-1].x));
for(const entree of catalogueJeu){
 const c=creerCircuitCatalogue(B,entree),d=B.decor.construire(c,terrain), reference=profil(c);
 pente(c);pigments(d,entree.id+' été');
 if(entree.id==='route-des-cimes')verifierSortieCimes(c,d);
 if(!d.niveauEauA && Number.isFinite(d.niveauEau)) for(const p of c.rallye.chemins)for(const q of p.trace)
  assert(q.y>d.niveauEau+.1,entree.id+' : la terre reste émergée');
 if(d.niveauEauA) for(const p of c.rallye.chemins)for(const q of p.trace){
  const eau=d.niveauEauA(q.x,q.z);
  if(Number.isFinite(eau))assert(q.y>eau+.1,entree.id+' : le chemin ne plonge pas dans une baie');
 }
 B.decor.construire(c,terrain);assert.deepEqual(profil(c),reference,entree.id+' : pas de dérive au rechargement');
 const leger=creerCircuitCatalogue(B,entree);
 const hiver=B.decor.construire(leger,{qualite:'low',organique:false,saison:'hiver',vegetation:false,decorCinema:true});
 pigments(hiver,entree.id+' hiver');
 assert.deepEqual(profil(leger),reference,entree.id+' : qualité, neige et cadrage ne changent pas les hauteurs roulées');
 // Les pieds des talus touchent réellement les triangles de la grille, pas une
 // approximation bilinéaire qui laisse un jour au milieu d'une maille en pente.
 const g=d.maillageSol;
 if(g){
  let points=0;
  for(const nap of d.nappes)if(nap.surfaceType==='chemin')for(let k=0;k<nap.sommets.length;k+=91*13){
   const v=nap.sommets,x=v[k],z=v[k+2],fx=(x-g.x0)/g.pas,fz=(z-g.z0)/g.pas;
   const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,w=fz-j,l=j*g.nx+i;
   const a=g.H[l],b=g.H[l+1],dd=g.H[l+g.nx],e=g.H[l+g.nx+1];
   const h=g.alterne&&((i+j)&1)?(u+w<=1?a+(b-a)*u+(dd-a)*w:e+(dd-e)*(1-u)+(b-e)*(1-w)):
    (u>=w?a+(b-a)*u+(e-b)*w:a+(e-dd)*u+(dd-a)*w);
   assert(Math.abs(v[k+1]-h+.015)<.003,entree.id+' : rive en contact avec le terrain');points++;
  }
  assert(points>8);
 }
 console.log(entree.id+' : relief, raccords, qualité et rechargement');
}
const F=B.routeSansFinFenetre,fenetre=F.creer(31,{devant:1600,derriere:650,maxSegments:7}),memoire=new Map();
let recouvrements=0,actif=null,profilActif=null;
for(const distance of [0,900,1800,2700,3600]){
 F.avancer(fenetre,[distance]);
 const c=fenetre.c;B.decor.construire(c,terrain);pente(c);
 if(actif) assert.deepEqual(profil(actif),profilActif,'la préparation suivante ne déplace pas le circuit déjà cuit');
 actif=c;profilActif=profil(c);
 for(const p of c.rallye.chemins){
  const v=p.trace.map(q=>[q.x,q.y,q.z,q.s+fenetre.sOrigine,q.pente]);
  if(memoire.has(p.id)){
   const avant=memoire.get(p.id);assert.equal(v.length,avant.length);
   for(let i=0;i<v.length;i++)for(let k=0;k<5;k++)assert(Math.abs(v[i][k]-avant[i][k])<1e-7,'Route sans fin : déplacement au raccord '+p.id+' point '+i+' champ '+k);
   recouvrements++;
  }else memoire.set(p.id,v);
 }
}
assert(recouvrements>5);
console.log('Route sans fin : '+recouvrements+' recouvrements identiques');
