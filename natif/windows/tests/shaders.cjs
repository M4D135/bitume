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
// Le jeu crée chaque programme au démarrage et le retrouve ensuite par son nom.
{
  const direct3D=fs.readFileSync(path.join(__dirname,'../Direct3D.hpp'),'utf8');
  const listes=Array.from(direct3D.matchAll(/for\(auto n:\{([^}]+)\}\)creer\(n,(true|false)\);/g),
                          ([,noms,sommet])=>({noms:noms.match(/\w+/g),profil:sommet==='true'?'vs_5_0':'ps_5_0'}));
  for(const profil of ['vs_5_0','ps_5_0'])
    assert.deepEqual(listes.filter(l=>l.profil===profil).flatMap(l=>l.noms).sort(),
                     etapes.filter(e=>e.profil===profil).map(e=>e.nom).sort(),'Programmes chargés par Direct3D.hpp');
  const rendu=fs.readFileSync(path.join(__dirname,'../Rendu.hpp'),'utf8');
  const connus=new Set(etapes.map(e=>e.nom));
  for(const [,vs,ps] of rendu.matchAll(/\bpasse\((?:"(\w+)"|\w+),([^;]*?),?[^;]*\);/g))
    for(const nom of [vs,...(ps.match(/"(\w+)"/g)||[]).map(n=>n.slice(1,-1))])
      if(nom)assert.ok(connus.has(nom),'Programme inconnu dans Rendu.hpp : '+nom);
}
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
  voiture:['matiere'],voitureExterne:['matiere'],contact:['tache'],echappement:['combustion'],gerbe:['embruns'],feuilleMorte:['limbe'],brasier:['incendie'],
  averse:['goutte'],visiere:['menisque'],tableau:['pixel'],environnement:['animal','paysage'],batiment:['facade'],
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
assert.match(programmes.get('masqueReflet'),/\) : SV_Position/);
assert.match(programmes.get('silhouetteExterne'),/\) : SV_Position/);
assert.match(source,/\.045f-z\*\(\.045f\/\(v\.distances\.z\+32\.f\)\),z\)/);
assert.match(source,/uv=q\.xy\*float2\(\.5f,-\.5f\)\+\.5f/);
assert.match(source,/struct Sommet \{float3 p,n;float4 rgba;float mat,g;\};/);
assert.match(source,/struct TerrainSommet \{float3 p;uint normale,teinte;\};/);
// Bâti de Marseille : sommets de 24 octets et fiches de 48 octets, lus tels
// que Bati.hpp les range. La portée de l'anneau arrive par « programme ».
assert.match(source,/struct BatiSommet \{float3 p;uint normale,facade,mot;\};/);
assert.match(source,/struct Immeuble \{uint mur,toit,menuiserie,accent;float sol,egout,rdc,etage,travee,recul;uint style,graine;\};/);
assert.match(source,/nointerpolation uint mot : TEXCOORD4;\s+nointerpolation uint immeuble : TEXCOORD5;/);
// Les pointeurs Metal de sommets, d'instances et de couleurs restent
// distincts des textures. Les ombres voient le même groupe de roue.
const cases={
  arbre:['Plante'],piste:['Sol'],voiture:['Sommet'],silhouette:['float4'],masqueReflet:['float4'],
  voitureExterne:['Sommet'],silhouetteExterne:['float4'],
  environnement:['TerrainSommet','PieceSite','uint'],batiment:['BatiSommet','Immeuble'],herbe:['Semis','uint4'],
  echappement:['SortieGaz'],gerbe:['GrainEau'],feuilleMorte:['GrainEau'],brasier:['GrainFeu'],empreinte:['Empreinte']
};
for(const [nom,tampons] of Object.entries(cases)){
  for(const [i,t] of tampons.entries())if(t)
    assert.match(programmes.get(nom),new RegExp('StructuredBuffer<'+t+'> \\w+ : register\\(t'+(8+i)+'\\)'),nom);
}
// Le voile du soleil lit la carte d'ombre depuis ses sommets : Rendu.hpp y lie
// la texture t1 et Direct3D.hpp le filtre s4, tous deux aussi pour les sommets.
assert.match(programmes.get('visiere'),/Texture2D<float> ombres : register\(t1\)/);
assert.match(source.split('inline float soleilAuCasque(')[1].split('\n}')[0],/ombres\.SampleCmpLevelZero\(sOmbre,/);
assert.match(source,/SamplerComparisonState sOmbre : register\(s4\)/);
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
// Les aiguilles sont abritées derrière les verres de la planche. La
// spécialisation des voitures extérieures ne doit pas les rechercher.
assert.match(programmes.get('voiture'),/s\.mat==16\.f&&abs\(s\.p\.x-\.596f\).*s\.mat=18\.1875f/);
assert.doesNotMatch(programmes.get('voitureExterne'),/18\.1875f/);
assert.match(programmes.get('matiere'),/if\(k==18\.1875f\)/);
assert.match(programmes.get('matiere'),/if\(k==18\.0625f\)[\s\S]*f\.repos\.zy-cadran\.xy/);
// Carte d'ombres : le ciseau de Rendu.hpp (bord = côté*15/1000 - 9) suppose
// ces constantes d'eclat(). Une seule lecture de la largeur de la carte.
assert.match(source,/smoothstep\(\.52f,\.97f,bord\)/);
assert.match(source,/min\(1\.05f\*pixel/);
assert.match(source,/float pas=\.40f\*pixel;/);
assert.match(source,/clamp\(5\.8f\*pixel\/length\(v\.ombreX\.xyz\)\*sqrt\(saturate\(1\.f-incidence\*incidence\)\)-\s+240\.f\*biais\*incidence,0\.f,\.10f\)/);
assert.match(source,/GatherRed\(sProfond,\(floor\(q\)\+1\.f\)\*pixel\)/);
// L'ombre de contact des voitures est rangée au-dessus de l'opacité. Les deux
// versions du sommet la séparent avant que le pixel ne teste les vitres.
for(const nom of ['voiture','voitureExterne']){
  assert.match(programmes.get(nom),/float abri=2\.f-clamp\(couleur\.w,1\.f,2\.f\);\s+couleur\.w=min\(couleur\.w,1\.f\);/,nom);
  assert.match(programmes.get(nom),/couleur,s\.p,abri\};|couleur;[\s\S]*abri;/,nom);
}
assert.match(programmes.get('matiere'),/f\.abri/);
assert.match(programmes.get('matiere'),/if\(versSoleil>-\.12f\)e=smoothstep\(-\.12f,\.03f,versSoleil\)\*eclat\(/);
assert.equal(source.split('largeurOmbres(ombres)').length,2);
assert.doesNotMatch(source,/get_width/);
// Passage de rapport : la main droite marquée 5,5 lâche la jante, les doigts
// marqués 5,625 se desserrent, l'index marqué 5,6875 garde sa forme. Rien de
// tout cela dans les voitures extérieures.
{
  const geste=source.split('inline float articuler(')[1].split('\n}')[0];
  assert.match(geste,/bool droite=o\.d\.w>0\.f&&\(\(g==5&&groupe>5\.25f\)\|\|\(g==10&&p\.z>0\.f\)\)/);
  assert.match(geste,/float tenu=1\.f-lacher;[\s\S]*float tour=angle\*tenu;/);
  assert.match(geste,/lacher\*\(float3\(-\.035f,-\.125f,\.022f\+\.10f\*tenu\*tenu\)\+axe\*\(\.15f\*lacher\*tenu\)\)/);
  assert.match(geste,/poignet=centre\+tourner\(repos-centre\+passage,axe,tour\);/);
  assert.match(geste,/else if\(droite\)\{[\s\S]*float marque=frac\(groupe\);\s+bool doigt=marque>\.5625f;[\s\S]*marque>\.65625f\?0\.f:[\s\S]*p=centre\+tourner\(p-centre\+passage,axe,tour\);n=tourner\(n,axe,tour\);/);
  const externe=source.split('inline void articulerExterne(')[1].split('\n}')[0];
  assert.doesNotMatch(externe,/o\.d\.w|passage|droite|lacher/);
}
assert.match(programmes.get('voitureExterne'),/g==8\|\|amortisseur/);
assert.match(programmes.get('voitureExterne'),/g==13\?16\.0625f:g==14\?16\.1875f:s\.mat/);
assert.match(programmes.get('feuilles'),/diffusionRamure\(f\.droite/);
// La même couronne persiste à l'horizon. Les faces supplémentaires
// commencent à épaisseur nulle, sans crible de pixels ni seconde silhouette.
const arbre=programmes.get('arbre');
assert.doesNotMatch(source,/garderRamure|nointerpolation float volume : TEXCOORD/);
assert.match(arbre,/float taille=min\(120\.f,t\.p\.w\*10\.f\);/);
assert.match(arbre,/float limite=120\.f\+taille\+12\.f\*saturate\(t\.d\.z\);/);
assert.match(arbre,/approche=\(limite-distancePied\)\/\(78\.f\+\.42f\*taille\);/);
assert.match(arbre,/genre==2\.f&&\(id<36u\*6u\|\|id>=84u\*6u\)/);
assert.match(arbre,/1\.f-smoothstep\(230\.f\+120\.f\*retard,420\.f,distancePied\)/);
assert.match(arbre,/pan==2u&&b!=15u\?deploiement:1\.f/);
assert.match(arbre,/bool finitions=quad>=84u;/);
assert.match(arbre,/sapin&&b!=15u\?pan\*7u:0u/);
assert.match(arbre,/smoothstep\(0\.f,\.68f,approche-retard\)/);
assert.match(arbre,/smoothstep\(0\.f,\.68f,approche-retard-\.01f\)/);
assert.match(arbre,/rayon\*detail/);
assert.match(arbre,/epaisseur=\(\.078f\+l\*\.157f\)\*ouverture/);
assert.match(arbre,/sapin&&b==15u/);
for(const nom of ['masque','feuilles'])assert.match(programmes.get(nom),/ramage\(f,foret,/);
assert.match(source,/\.SampleLevel\(sRepet,p,0.f\)/);
assert.match(source,/\.SampleCmpLevelZero\(sOmbre/);
assert.match(source,/\.GatherRed\(sProfond/);
assert.match(source,/\.SampleBias\(f,uv,biais\)/);
assert.match(source,/\.Sample\(filtre,float3\(uvBois\(q\),aiguilles\?2u:buisson\?3u:0u\)\)/);
assert.match(source,/\.SampleGrad\(filtre,uv\*echelle,dx,dy\)/);
assert.equal((source.match(/\.Sample(?:CmpLevelZero|Bias|Level|Grad)?\(/g)||[]).length,
             (msl.match(/\.sample(?:_compare)?\(/g)||[]).length);
assert.doesNotMatch(source,/\b(?:level|bias|min_lod_clamp|simd_all|discard_fragment|dfdx|dfdy|fract|mix|texture2d|depth2d)\(/);
for(const nom of ['gauche','droite'])assert.ok(programmes.get('matiere').includes(nom+'.Sample(sBord,f.uv)'));
assert.match(programmes.get('gerbe'),/grains\[inst\]/);
assert.match(programmes.get('brasier'),/foyers\[inst\]/);
assert.match(programmes.get('echappement'),/sorties\[inst\]/);
assert.match(programmes.get('herbe'),/inst\+=uint\(t.db.w\)/);
assert.match(programmes.get('herbe'),/smoothstep\(42.f,145.f/);
assert.match(programmes.get('profondeurMS'),/Texture2DMS<float,4> profondeur : register\(t0\)/);
assert.match(programmes.get('profondeurMS'),/profondeur\.Load\(int2\(f\.position\.xy\),0\)/);
{
  const vs=programmes.get('batiment'),ps=programmes.get('facade');
  assert.match(vs,/float portee=float\(programme&65535u\);/);
  assert.match(vs,/if\(\(programme&65536u\)!=0u\)[\s\S]*0x80000000u/);
  assert.match(ps,/f\.mot&0x80000000u/);
  assert.match(vs,/\(\(float2\)\(int2\(int\(t\.facade<<16u\),int\(t\.facade\)\)>>16\)\)\/64\.f/);
  assert.match(vs,/uint mot=\(t\.mot>>16u\)\|\(partie<<16u\);/);
  // Garde-corps : même code que l'archive, rendus comme le mur qu'ils précèdent.
  const {GARDE_CORPS,VISAVIS}=require('../../macos/bati.cjs');
  assert.ok(vs.includes('if(partie==3u&&genre>='+GARDE_CORPS+'u){'));
  // Genres 48 à 55 : le mur que précède ce garde-corps n'a pas de porte.
  assert.match(vs,/mot=\(mot&1023u\)\|\(\(\(genre>=48u\?3u:1u\)\|\(\(genre&7u\)<<3u\)\)<<10u\);/);
  // Couche de matière choisie au sommet, après la réécriture des garde-corps.
  assert.match(vs,/mot\|=coucheSite\(teinte\.w,teinte\.rgb,n\.y\)<<18u;\s*\{ Mur resultat;/);
  assert.match(ps,/uint partie=\(f\.mot>>16u\)&3u,genre=\(f\.mot>>10u\)&63u;/);
  assert.match(ps,/motif\(fibres,sRepet,plan\*\.142f,f\.mot>>18u,/);
  // Faces arrière des volumes fermés poussées derrière le plan lointain.
  assert.match(vs,/if\(ferme&&v\.oeil\.w!=1\.f&&dot\(n,v\.oeil\.xyz-p\)<-\.3f\)ecran\.z=-1\.f;/);
  // Une seule sortie par le rejet tramé, avant toute lecture de texture.
  assert.ok(ps.indexOf('discard;')>0&&ps.indexOf('discard;')<ps.indexOf('.Sample'));
  assert.equal(ps.split('discard;').length,2);
  assert.doesNotMatch(ps,/StructuredBuffer/);
  // FXC refuse un gradient dans une branche dynamique (X3570, X4014) : les
  // dérivées précèdent le rejet, les lectures filtrées précèdent la première
  // branche, les fonctions du bâti n'en contiennent aucune.
  const gradient=/\b(?:ddx|ddy|fwidth)\(|\.Sample(?:Bias)?\(|\bmotif\(/g;
  const branche=ps.indexOf('if(partie==0u){');
  assert.ok(branche>0);
  for(const m of ps.matchAll(gradient)){
    assert.ok(m.index<branche,'Gradient dans une branche de façade : '+m[0]);
    if(/^(?:ddx|ddy|fwidth)/.test(m[0]))assert.ok(m.index<ps.indexOf('discard;'),m[0]);
  }
  for(const nom of ['bande','cumulBaies','baies','raies','lamelles','genoise','coulure','caseLettre','rangeeLettre','enseigne','etalage','cielVitre']){
    const bloc=source.split(' '+nom+'(')[1].split('\n}')[0];
    assert.doesNotMatch(bloc,gradient,nom);
    assert.equal((bloc.match(/\breturn\b/g)||[]).length,1,nom);
  }
  // Les filtres de Metal ne se traduisent que dans l'appel .sample : passés
  // en argument, ils laisseraient à FXC un nom inconnu.
  assert.match(ps,/motif\(fibres,sRepet,/);
  assert.doesNotMatch(ps,/\b(?:lin|bord|comparaison|profondeurBrute)\b/);
  // Police et mots des enseignes : tables statiques, indices bornés.
  const enseigne=source.split(' enseigne(')[1].split('\n}')[0];
  assert.match(enseigne,/static const uint police\[27\]=\{/);
  assert.match(enseigne,/static const uint mots\[64\]=\{/);
  assert.match(enseigne,/uint mot=tirage&31u,debut=mots\[2u\*mot\],reste=mots\[2u\*mot\+1u\];/);
  assert.match(enseigne,/police\[min\([^;]+,26u\)\];/);
  for(const nom of ['police','mots']){
    const [,n,valeurs]=enseigne.match(new RegExp(nom+'\\[(\\d+)\\]=\\{([^}]+)\\}'));
    assert.equal(valeurs.split(',').length,+n,nom);
  }
  // Natures de mur et bits de style de bati.cjs : travée d'entrée, portes de
  // service, garages. Les deux versions du mur lisent la même nature aveugle.
  const {DRAPEAU}=require('../../macos/bati.cjs');
  assert.deepEqual([DRAPEAU.rue,DRAPEAU.aveugle,DRAPEAU.sansPorte,DRAPEAU.nature],[1,2,3,3]);
  assert.equal(ps.split('aveugle=(genre&3u)==2u').length,3);
  assert.match(ps,/\(style>>22u\)&7u/);
  assert.match(ps,/bool entree=surRue\?\(genre&3u\)==1u:\(style&33554432u\)!=0u&&\(tirageMur&768u\)==0u;/);
  assert.match(ps,/garage=!boutique&&!porte&&entree&&surRue&&\(style&67108864u\)!=0u/);
  // Le fond d'une vitrine suit le mot de l'enseigne : un seul genre par mot.
  const genres=['ff86840d','004863c2','00010000'].map(h=>{
    assert.ok(ps.includes('mot&0x'+h+'u'),h);return parseInt(h,16)>>>0;
  });
  genres.forEach((a,i)=>genres.slice(i+1).forEach(b=>assert.equal((a&b)>>>0,0)));
  // Rétroviseurs et reflet : version courte du mur, mêmes tirages par baie.
  assert.ok(ps.includes('if(partie==0u&&!fin){'));
  assert.equal(ps.split('tirerBaie(').length,3);
  // Vis-à-vis : la table du fragment est celle de bati.cjs.
  const table=ps.match(/enFaces\[8\]=\{([\s\S]*?)\};/)[1];
  assert.deepEqual(Array.from(table.matchAll(/float2\(([\d.]+),([\d.]+)\)/g),m=>[+m[1],+m[2]]),VISAVIS);
}
// Sol et roches : les dérivées précèdent la boucle des projections, où seules
// des lectures à gradient explicite sont permises.
{
  const ps=programmes.get('paysage'),debut=ps.indexOf('for(int i=0;i<3;++i){'),boucle=ps.slice(debut).split('\n    }')[0];
  assert.ok(debut>0&&ps.indexOf('px=ddx(f.p),py=ddy(f.p)')>0&&ps.indexOf('px=ddx(f.p),py=ddy(f.p)')<debut);
  assert.doesNotMatch(boucle,/\b(?:ddx|ddy|fwidth)\(|\.Sample(?:Bias)?\(/);
  assert.match(boucle,/bruit\.SampleGrad\(sRepet,/);
  for(const nom of ['semis','motifPente'])
    assert.doesNotMatch(source.split(' '+nom+'(')[1].split('\n}')[0],/\b(?:ddx|ddy|fwidth)\(|\.Sample(?:Bias)?\(/,nom);
  // Le sol de Marseille (solVille, decor.cjs) : 25,25 nu, 25,375 à garrigue.
  assert.match(ps,/abs\(f\.teinte\.w-25\.3125f\)<\.12f/);
  assert.match(programmes.get('environnement'),/\(t\.teinte>>25u\)==101u/);
  for(const m of [25.25,25.375])assert.equal(Math.round(m*8)>>1,101);
}
// Genre de surface, matière, lampe allumée : ces codes sont constants sur un
// triangle, mais Direct3D les rend de l'interpolation à un arrondi près. Un
// « == » envoyait un pixel de route sur sept dans la mauvaise matière.
assert.doesNotMatch(source,/\bf\.(?:uv|teinte|repos)\.\w+\s*[!=]=|[!=]=\s*f\.(?:uv|teinte|repos)\./);
assert.match(source,/bool est\(float code,float valeur\)\{return abs\(code-valeur\)<\.01f;\}/);
assert.match(programmes.get('sol'),/float k=round\(f\.teinte\.x\);/);
assert.match(programmes.get('matiere'),/if\(f\.teinte\.w>1\.5f\)/);
assert.match(programmes.get('matiere'),/k=round\(abs\(f\.uv\.x\)\*16\.f\)\*\.0625f/);
assert.match(programmes.get('paysage'),/terrain=est\(f\.uv\.x,0\.f\),chaussee=est\(f\.uv\.x,1\.f\),ouvrage=est\(f\.uv\.x,4\.f\);/);
// Plusieurs retours autour d'une lecture de texture : FXC signale X4000.
for(const nom of ['articuler','coucheSite','motifFile']){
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
console.log(etapes.length+(process.argv[2]?' entrées HLSL compilées par FXC sans avertissement, liaisons relues.':
  ' entrées HLSL traduites, liaisons et formules communes conservées. Compilation FXC à faire sur Windows.'));
