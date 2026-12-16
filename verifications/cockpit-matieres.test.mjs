// L'adaptateur doit changer la réponse des surfaces, jamais la géométrie ou
// l'animation. La même suite couvre le repli 0.3.14 et les recettes FERRO opt-in.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const renderer=process.env.FERRO_RENDERER||path.join(root,'src/moteur/renderer.js');
function charger(adapter=true,moteur=true){
  const c=vm.createContext({console});vm.runInContext('globalThis.window=globalThis;',c);
  if(moteur)vm.runInContext(readFileSync(renderer,'utf8'),c,{filename:renderer});
  const files=['carene.js','main.js','world/ferro-human.js','pilote-anatomie.js','ferro/vehicle-dynamics.js',
    'pneus.js','usure-pneus.js','conduite.js',...(adapter?['cockpit-matieres.js']:[]),'voiture.js'];
  for(const file of files)vm.runInContext(readFileSync(path.join(root,'src',file),'utf8'),c,{filename:file});
  return c;
}
const reference=charger(false),candidat=charger(),V=candidat.BITUME.voiture,A=candidat.BITUME.cockpitMatieres;
const livres=[{couleur:[.82,.12,.08],combinaison:[.88,.84,.72],numero:27},
  {couleur:[.94,.93,.86],combinaison:[.12,.18,.34],numero:3}];
const json=x=>JSON.parse(JSON.stringify(x));
const sansMatiere=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k!=='mat'));
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pose=i=>({p:[i*31,i*.02,-i*13],cap:i*.31,tangage:Math.sin(i)*.15,roulis:Math.cos(i)*.09,
  braquage:Math.sin(i)*.45,roule:i*8,v:i*7,pilote:{volant:Math.sin(i),rapport:1+i%6,
    rapportAvant:Math.max(1,i%6),passage:(i%7)/6}});

test('formes et dimensions inchangées, y compris gants, jante et instruments',()=>{
  assert.equal(empreinte(V.FORMES),empreinte(reference.BITUME.voiture.FORMES));
  for(const livre of livres){
    const a=reference.BITUME.voiture.modele(livre),b=V.modele(livre);
    for(const key of ['corps','simples','moyens','epave'])
      assert.deepEqual(json(b[key].map(sansMatiere)),json(a[key].map(sansMatiere)),key);
  }
});

test('cuir, tissu, métal brossé et peinture restent distincts dans les objets rendus',()=>{
  const m=V.modele({...livres[0],robe:'ancienne'}),h=m.objetsRendu.habitacle;
  const M=candidat.FRender.materials;
  assert.equal(A.cuir,M.alcantara??M.fineLeather??7);
  assert.equal(A.tissu,M.nomexSuit??M.wovenFabric??18);
  assert.equal(A.cuirGraine,M.grainedLeather??M.fineLeather??7);
  assert.equal(h.planche[0].objet.mat,A.cuir);assert.equal(h.jante.objet.mat,A.cuir);
  assert.equal(h.branches.objet.mat,0);assert.equal(h.tige.objet.mat,0);assert.equal(h.pommeau.objet.mat,0);
  for(const main of h.mains){
    for(const piece of main.pieces) {assert.equal(piece.objet.mat,A.tissu);assert.deepEqual(Array.from(piece.objet.color),Array.from(candidat.BITUME.main.couleurGant));}
    assert.equal(main.pieces.length,1,'une peau monobloc par gant');
  }
  // Les manches sont deux segments articulés par côté. Le même costume doit être attribué
  // au poste classique, à la carrosserie courte et aux trois modèles extérieurs de chacun.
  for (const modele of [m,V.modele(livres[0])]) {
    const pilote=modele.objetsRendu.pilote;
    for(const variant of [...pilote.variantes,pilote.cockpit]){
      const pieces=variant.pieces;
      if(variant!==pilote.cockpit) {
        assert.equal(pieces.find(p=>p.role==='volant').objet.mat,A.cuir);
        for (const h of [0,1]) assert.equal(pieces.find(p=>p.role==='gant-'+h+'-0').objet.mat,A.tissu);
      }
      for(const h of [0,1]) for(const role of ['bras-','avant-bras-']) {
        const segment=pieces.find(p=>p.role===role+h);
        assert.ok(segment?.segment, role+h);
        assert.equal(segment.objet.mat,A.tissu);
        assert.deepEqual(Array.from(segment.objet.color),livres[0].combinaison);
      }
      if(variant.niveau>0)assert.equal(pieces.find(p=>p.role==='buste').objet.mat,A.tissu);
    }
  }
  // Comme sur la 0.2.501, la flèche est en émail et l'arceau en inox poli.
  // La peinture, l'inox et la laque du casque doivent être trois familles distinctes.
  for (const modele of [m,V.modele(livres[0])]) {
    const matiere=nom=>modele.corps.find(p=>p.shape===V.FORMES[nom].nom).mat;
    assert.equal(matiere('fleche'),17.125);
    assert.equal(matiere(modele.robe?'robe-arceau':'arceau'),1.25);
    assert.equal(matiere('pilote-casque'),16);
  }
});

test('la peinture des livrées du catalogue suit le même rouge au garage et aux trois distances',()=>{
  const livree={couleur:[.86,.10,.08],seconde:[.95,.93,.88],numero:1};
  const modele=V.modele(livree,{peintureSRVB:true});
  const attendu=livree.couleur.map(v=>((v+.055)/1.055)**2.4);
  // Mission, lot 4 : la caisse est en inox poli ; le rouge de livrée vit sur les dérives et la bande
  // (email1), posées aux trois niveaux. Les anciens échantillons (fleche, goutte peintes en émail)
  // décrivaient la carrosserie peinte d'avant mission ; loin-caisse reste émaillé en lointain jusqu'au lot 5.
  // Carrosserie des maquettes (14/12/2026) : le rouge de livrée vit sur la coque, l'aileron arrière et le capot.
  for(const [liste,nom] of [[modele.corps,'robe-goutte-vive'],[modele.moyens,'robe-aile-vive'],[modele.simples,'robe-capot-vif']]) {
    const panneau=liste.find(p=>p.shape===V.FORMES[nom].nom);
    assert.equal(panneau.mat,17.125);
    assert.deepEqual(Array.from(panneau.color),attendu);
  }
  assert.deepEqual(livree.couleur,[.86,.10,.08]);
});

test('toutes les poses et enveloppes sont identiques avant/après, cockpit et trois LOD',()=>{
  let changed=0,poses=0;
  for(const livre of livres){
    const a=reference.BITUME.voiture.modele(livre),b=V.modele(livre);
    for(let i=0;i<14;i++)for(const option of [{detail:'complet'},{detail:'moyen'},{detail:'simple'},'cockpit']){
      const p=pose(i),initial=JSON.stringify(p),aa=[],bb=[];
      if(option==='cockpit'){
        const state={...p.pilote,regime:8000,kmh:120};
        reference.BITUME.voiture.cockpit(a,p,aa,state);V.cockpit(b,p,bb,state);
      }else{reference.BITUME.voiture.poser(a,p,aa,option);V.poser(b,p,bb,option);}
      assert.equal(JSON.stringify(p),initial,'animation modifie la simulation');
      assert.equal(bb.length,aa.length);poses++;
      for(let n=0;n<bb.length;n++){
        assert.deepEqual(json(sansMatiere(bb[n])),json(sansMatiere(aa[n])),`pose ${i}, objet ${n}`);
        if(bb[n].mat!==aa[n].mat)changed++;
      }
    }
  }
  assert.equal(poses,112);assert(changed>112,'adaptateur absent du rendu');
});

test('le repli sans moteur garde les mêmes maillages et ne crée rien pendant une pose',()=>{
  const c=charger(true,false),v=c.BITUME.voiture,a=c.BITUME.cockpitMatieres;
  assert.equal(a.cuir,7);assert.equal(a.tissu,18);
  const m=v.modele(livres[0]),p=pose(4),first=[],second=[];
  v.cockpit(m,p,first,p.pilote);v.cockpit(m,pose(5),second,pose(5).pilote);
  assert.equal(first.length,second.length);
  for(let i=0;i<first.length;i++)assert.equal(first[i],second[i],'nouvel objet à chaque image');
});
