'use strict';
// Régression du pont Metal → Shader Model 5. À compléter sur Windows par
// shaders.exe qui compile et réfléchit les programmes avec D3DCompiler.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {generer}=require('../shaders/generer.cjs');

const {source,etapes}=generer();
const mac=path.resolve(__dirname,'../../macos');
const msl=['Piste','Composition'].map(n=>fs.readFileSync(path.join(mac,n+'.metal'),'utf8')).join('\n');
const cible=fs.readFileSync(path.join(__dirname,'shaders.cpp'),'utf8');
const attendues=Array.from(msl.matchAll(/^(vertex|fragment) \w+ (\w+)\(/gm),
                           ([,t,nom])=>({nom,profil:t==='vertex'?'vs_5_0':'ps_5_0'}));
attendues.push({nom:'profondeurMS',profil:'ps_5_0'});
for(const nom of ['silhouetteExterne','voitureExterne'])attendues.push({nom,profil:'vs_5_0'});
const compilation=Array.from(cible.matchAll(/\{"(\w+)","((?:vs|ps)_5_0)"\}/g),
                             ([,nom,profil])=>({nom,profil}));
assert.equal(new Set(etapes.map(e=>e.nom)).size,attendues.length);
assert.deepEqual(etapes,attendues);
assert.deepEqual(compilation,attendues);
const programmes=new Map(Array.from(source.matchAll(/^#ifdef BITUME_(\w+)\n([\s\S]*?)^#endif/gm),
                                    ([,nom,texte])=>[nom,texte]));
for(const {nom,profil} of etapes){
  const prog=programmes.get(nom);
  assert.ok(prog?.includes(' '+nom+'('),nom);
  if(profil==='vs_5_0'){
    assert.match(prog,/: SV_VertexID/);
    assert.match(prog,/brut_\w+\+baseSommet;/);
    if(prog.includes(': SV_InstanceID'))assert.match(prog,/brut_inst\+baseInstance;/);
  }else if(nom!=='masque')assert.match(prog,/: SV_Target0/);
  const ressources=Array.from(prog.matchAll(/register\((\w+)\)/g),m=>m[1]);
  assert.equal(new Set(ressources).size,ressources.length,nom);
}
// Même structure des deux côtés du rasteriseur, y compris pour les passes
// qui ne produisent que de la profondeur. SV_Position reste en pixels en PS.
const passes={
  fond:['ciel'],piste:['sol'],arbre:['masque','feuilles'],herbe:['brin'],
  voiture:['matiere'],voitureExterne:['matiere'],contact:['tache'],echappement:['combustion'],gerbe:['embruns'],
  averse:['goutte'],visiere:['menisque'],tableau:['pixel'],environnement:['animal','paysage'],
  empreinte:['caoutchouc'],ecranMetal:['compositionMetal','vitrineMetal','profondeurMS']
};
for(const [vs,pixels] of Object.entries(passes)){
  const type=programmes.get(vs).match(new RegExp('^(\\w+) '+vs+'\\(','m'))[1];
  if(type==='float4')assert.match(programmes.get(vs),/\) : SV_Position/);
  else {
    const corps=source.match(new RegExp('struct '+type+' \\{([^}]+)\\}'))[1];
    assert.equal((corps.match(/ : SV_Position/g)||[]).length,1,vs);
  }
  for(const ps of pixels){
    const entree=type==='float4'?'float4 pos : SV_Position':type+' f';
    assert.ok(programmes.get(ps).includes(' '+ps+'('+entree+')'),vs+' → '+ps);
  }
}
assert.match(programmes.get('silhouette'),/\) : SV_Position/);
assert.match(programmes.get('silhouetteExterne'),/\) : SV_Position/);
assert.match(source,/\.045f-z\*\(\.045f\/\(v\.distances\.z\+32\.f\)\),z\)/);
assert.match(source,/uv=q\.xy\*float2\(\.5f,-\.5f\)\+\.5f/);
assert.match(source,/struct Sommet \{float3 p,n;float4 rgba;float mat,g;\};/);
assert.match(source,/struct TerrainSommet \{float3 p;uint normale,teinte;\};/);
// Les pointeurs Metal de sommets, d'instances et de couleurs restent
// distincts des textures. Les ombres voient le même groupe de roue.
const cases={
  arbre:['Plante'],piste:['Sol'],voiture:['Sommet'],silhouette:['float4'],
  voitureExterne:['Sommet'],silhouetteExterne:['float4'],
  environnement:['TerrainSommet','PieceSite','uint'],herbe:['Semis','uint4'],
  echappement:['SortieGaz'],gerbe:[null,'Objet'],empreinte:['Empreinte']
};
for(const [nom,tampons] of Object.entries(cases)){
  for(const [i,t] of tampons.entries())if(t)
    assert.match(programmes.get(nom),new RegExp('StructuredBuffer<'+t+'> \\w+ : register\\(t'+(8+i)+'\\)'),nom);
}
assert.match(source,/uint programme,baseInstance,baseSommet,reserveLot;/);
assert.match(source,/float4 matieres\[47\]/);
assert.match(source,/nointerpolation uint espece/);
assert.match(source,/centroid float3 p/);
assert.match(source,/nointerpolation float3 pigment/);
assert.match(source,/mul\(m,p-repos\)/);
assert.match(source,/p\.y\+=o\.debattement/);
assert.match(source,/o\.h\.xyz\*p\.y/);
assert.match(programmes.get('voiture'),/g==7&&o\.a\.w>/);
const court=source.split('inline void articulerExterne(')[1].split('\n}')[0];
assert.match(court,/g>=15&&g<=18/);
assert.match(court,/g>=1&&g<=4/);
assert.doesNotMatch(court,/avantBras|pilote\.[zw]|g==(?:5|6|10)/);
for(const ligne of court.split('\n').filter(l=>/tourner\(|o\.debattement|centre=float3|angle=-/.test(l)))
  assert.ok(source.split('inline float articuler(')[1].split('\n}')[0].includes(ligne.trim()),ligne);
for(const nom of ['silhouetteExterne','voitureExterne']){
  const etape=programmes.get(nom);
  assert.match(etape,/articulerExterne\(p,n,/);
  assert.doesNotMatch(etape,/gant|doublure|g==(?:5|6|10|11|12)\b/);
}
assert.match(programmes.get('voitureExterne'),/g==7&&o\.a\.w>/);
assert.match(programmes.get('voitureExterne'),/g==8\|\|amortisseur/);
assert.match(programmes.get('voitureExterne'),/g==13\?16\.0625f:g==14\?16\.1875f:s\.mat/);
assert.match(programmes.get('feuilles'),/diffusionRamure\(f\.droite/);
assert.match(source,/\.SampleLevel\(sRepet,p,0.f\)/);
assert.match(source,/\.SampleCmpLevelZero\(sOmbre/);
assert.match(source,/\.GatherRed\(sProfond/);
assert.match(source,/\.SampleBias\(f,uv,biais\)/);
assert.match(source,/\.Sample\(filtre,float3\(uvBois\(f\.uv\),f\.espece\)\)/);
assert.equal((source.match(/\.Sample(?:CmpLevelZero|Bias|Level)?\(/g)||[]).length,
             (msl.match(/\.sample(?:_compare)?\(/g)||[]).length);
assert.doesNotMatch(source,/\b(?:level|bias|min_lod_clamp|simd_all|discard_fragment|dfdx|dfdy|fract|mix|texture2d|depth2d)\(/);
for(const nom of ['gauche','droite'])assert.ok(programmes.get('matiere').includes(nom+'.Sample(sBord,f.uv)'));
assert.match(programmes.get('gerbe'),/voitures\[inst\]/);
assert.match(programmes.get('echappement'),/sorties\[inst\]/);
assert.match(programmes.get('herbe'),/inst\+=uint\(t.db.w\)/);
assert.match(programmes.get('herbe'),/smoothstep\(42.f,145.f/);
assert.match(programmes.get('profondeurMS'),/Texture2DMS<float,4> profondeur : register\(t0\)/);
assert.match(programmes.get('profondeurMS'),/profondeur\.Load\(int2\(f\.position\.xy\),0\)/);
for(const nom of ['articuler','coucheSite']){
  const bloc=source.slice(source.indexOf(' '+nom+'(')).split('\n}')[0];
  assert.equal((bloc.match(/\breturn\b/g)||[]).length,1,nom);
}
// Le journal facultatif vient de shaders.exe. Vérifier les liaisons que
// le compilateur a effectivement retenues sur le PC après optimisation.
if(process.argv[2]){
  const journal=fs.readFileSync(process.argv[2],'utf8');
  assert.doesNotMatch(journal,/\b(?:warning|error) X\d+\b/i);
  for(const {nom,profil} of etapes){
    const ligne=journal.match(new RegExp('^'+nom+' +'+profil+' +\\d+ instructions(.*)$','m'));
    assert.ok(ligne,nom+' absent de la réflexion Direct3D');
    const actifs=(ligne[1].match(/[bt]\d+/g)||[]).sort();
    const requis=Array.from(programmes.get(nom).matchAll(/register\(([bt]\d+)\)/g),m=>m[1]);
    if(profil==='vs_5_0')requis.push('b3');
    assert.deepEqual(actifs,requis.sort(),nom);
  }
}
console.log(etapes.length+' entrées HLSL validées, liaisons et formules communes conservées.');
