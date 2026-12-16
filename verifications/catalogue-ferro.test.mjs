import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const source=f=>readFileSync(new URL('../src/'+f+'.js', import.meta.url),'utf8');

require('../src/moteur/renderer.js');
require('../src/world/ferro-world.js');
globalThis.FerroSurfaces=require('../src/world/ferro-surfaces.js');
globalThis.FerroNature=require('../src/world/ferro-nature.js');
globalThis.FerroObjects=require('../src/world/ferro-objects.js');
for(const nom of ['catalogue-ferro','textures','circuit','couverts','marseille','marseille-decor','carene','botanique',
 'ecologie','saisons','vegetation','bords','decor','lieux','batiments','destinations'])require('../src/'+nom+'.js');
const B=globalThis.BITUME,D=B.catalogueFerro.decor;

test('World · le moteur installé couvre les recettes et les dimensions physiques du panneau',()=>{
  const lock=JSON.parse(readFileSync(new URL('../WORLD.lock.json',import.meta.url)));
  for(const api of [FerroWorld,FerroSurfaces,FerroNature,FerroObjects])assert.equal(api.version,lock.version);
  const fiches=FerroSurfaces.compare(FRender);
  assert.equal(fiches.length,60);
  assert.deepEqual(fiches.filter(f=>!f.present||!f.sameParams),[]);
  assert.equal(D.planches.physics,FerroWorld.materials.plank);
  assert.equal(D.ponton.physics,D.planches.physics);
  assert.equal(D.ponton.mat,FRender.materials.greyDeckWood);
  assert.notEqual(D.planches.mat,D.ponton.mat);
  assert.equal(B.catalogueFerro.motifs.filter(Number.isFinite).length,40);
  assert.deepEqual([44,45,46].map(i=>B.catalogueFerro.motifs[B.textures.lecture(i)]),[1.31,1.72,1.81]);
  assert.equal(B.catalogueFerro.motifs[B.textures.lecture(43)],undefined);
});

test('FERROVIEW · glissières et troncs empruntent la palette de l’hôte sans changer leurs pigments',()=>{
  const palette={...FRender.materials,galvanizedSteel:80,fissuredBark:81};
  const contexte=vm.createContext({FRender:{materials:palette,materialLibrary:FRender.materialLibrary}});
  for(const nom of ['world/ferro-world','world/ferro-surfaces','catalogue-ferro','poste/arbres','poste/glissiere'])
    vm.runInContext(source(nom),contexte,{filename:nom});
  const P=contexte.BITUME.poste;
  const rail=P.glissiere.creer({points:[[0,0,0],[4,0,0],[8,0,0]],niveau:0,cote:1,graine:37});
  const tronc=P.arbres.creer({essence:'chene',graine:37,niveau:2})[0];
  assert.ok(rail.some(p=>p.mat===80));
  assert.equal(tronc.mat,81);
  assert.deepEqual([...tronc.couleur],[.10,.075,.055]);
});

test('Corniche · blocs Nature dans les calanques et planches grisées du Vieux-Port',()=>{
  const c=B.marseille.creer(313);
  const decor=B.decor.construire(c,{qualite:'high',vegetation:false,saison:'ete',organique:true,solsProceduraux:true});
  const objets=decor.lots.flatMap(l=>l.objets);
  const blocs=objets.filter(o=>o.shape?.startsWith('bitume-lieu-calanque-'));
  assert.ok(objets.some(o=>o.surface==='object'&&o.mat===D.ponton.mat));
  const noms=new Set(blocs.map(o=>o.shape));
  assert.ok(blocs.length>0&&noms.size===2);
  assert.ok(blocs.every(o=>o.mat===D.calcaire.mat));
  for(const nom of noms){
    const tris=B.lieux.FORMES[nom];
    assert.equal(tris.length,FerroNature.generate('nature.rocher-calcaire',{seed:Number(nom.split('-').at(-1)),lod:1}).triangles);
    for(const t of tris){
      assert.ok(t.slice(0,3).flat().every(v=>Math.abs(v)<=.500001));
      for(const n of t.slice(3))assert.ok(Math.abs(Math.hypot(...n)-1)<1e-5);
    }
  }
});

test('Vieux-Port · emprise et hauteur des pontons aux deux niveaux de détail',()=>{
  const c=B.marseille.creer(313),terrain=B.marseilleDecor.terrain(c);
  function relever(qualite){
    const centres=[];
    B.marseilleDecor.poser(c,{terrain,qualite,ajouterArbre:()=>{},ajouter:(proches,loin,x,z)=>{
      if(proches[0]?.surface!=='object')return;
      centres.push([x,z]);
      assert.equal(loin.length,0);
      assert.ok(proches.length<=90,'seule la première travée a des fixations visibles');
      const yaw=proches[0].r[1],cos=Math.cos(yaw),sin=Math.sin(yaw);
      let debut=Infinity,fin=-Infinity,sommet=-Infinity;
      for(const o of proches){
        const dx=o.p[0]-x,dz=o.p[2]-z,u=cos*dx-sin*dz,t=sin*dx+cos*dz;
        assert.ok(Math.abs(u)+o.s[0]/2<1.200001,'plateforme de 2,40 m');
        debut=Math.min(debut,t-o.s[2]/2);
        fin=Math.max(fin,t+o.s[2]/2);
        sommet=Math.max(sommet,o.p[1]+o.s[1]/2);
        assert.ok(!o.mobilePhysX&&!o.structural);
      }
      assert.ok(Math.abs(debut+22)<.005&&Math.abs(fin-22)<.005,'conserver les 44 m du ponton');
      assert.ok(Math.abs(sommet-.175)<.00001);
      assert.equal(proches.some(o=>o.mat===D.galvanise.mat),qualite==='high');
    }});
    return centres;
  }
  const centres=relever('high');
  assert.ok(centres.length>0);
  assert.deepEqual(relever('low'),centres);
});

test('Sols · litière aux fougères, ocre des buttes et sable au phare restent propres à chaque circuit',()=>{
  const m=B.catalogueFerro.sols;
  const sols=[m.litiere,D.argile.mat,m.sable];
  for(const [theme,graine,longueur,sol] of [['foret',11,4200,m.litiere],['sierra',271,5000,D.argile.mat],['corail',283,4500,m.sable]]){
    const c=B.circuit.creer(graine,{theme,longueur}),foret=theme==='foret';
    const decor=B.decor.construire(c,{qualite:'medium',vegetation:foret,vegetationQualite:foret?'medium':'off',saison:'ete',organique:true,solsProceduraux:true});
    const particuliers=decor.lots.flatMap(l=>l.objets).filter(o=>sols.includes(o.mat));
    assert.ok(particuliers.length>0,theme);
    assert.ok(particuliers.every(o=>o.mat===sol),theme);
    if(foret)assert.ok(particuliers.every(o=>o.shape==='humus-val'));
  }
});
