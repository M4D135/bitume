'use strict';
// BITUME, Direct3D 11. Ne pas entretenir deux moteurs de matériaux.
// Seules les conventions de coordonnées, de types et d'accès GPU changent.
// Chaque entrée est compilée séparément avec la définition BITUME_<nom>.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function argumentsDe(liste) {
  let debut=0, niveau=0;
  const args=[];
  for(let i=0;i<liste.length;i++){
    if(liste[i]==='(')niveau++;
    if(liste[i]===')')niveau--;
    if(!niveau&&liste[i]===','){
      args.push(liste.slice(debut,i).trim());
      debut=i+1;
    }
  }
  assert.equal(niveau,0,liste);
  return [...args,liste.slice(debut).trim()];
}

// Appels sans présumer la profondeur des parenthèses. Parcours des expressions
// internes avant les appels englobants (constructeurs et lectures de textures).
function appels(source) {
  const re=/\b((?:float|int|uint)[234]|\w+\.sample)\(/g;
  let m,fin=0,resultat='';
  while((m=re.exec(source))){
    let j=re.lastIndex,niveau=1;
    while(j<source.length&&niveau){
      if(source[j]==='(')niveau++;
      if(source[j]===')')niveau--;
      j++;
    }
    assert.equal(niveau,0,m[1]);
    resultat+=source.slice(fin,m.index);
    const args=argumentsDe(appels(source.slice(re.lastIndex,j-1)));
    // Metal autorise float3(0) et float3(autreVecteur).
    if(m[1].endsWith('.sample'))resultat+=lire(m[1].split('.')[0],args);
    else if(args.length===1)resultat+='(('+m[1]+')('+args[0]+'))';
    else resultat+=m[1]+'('+args.join(',')+')';
    re.lastIndex=fin=j;
  }
  return resultat+source.slice(fin);
}

const samplers={
  lin:'sRepet', bord:'sBord', comparaison:'sOmbre', profondeurBrute:'sProfond',
  compositionLineaire:'sBord', compositionProche:'sProfond'
};
function lire(texture,[s,uv,mode,minimum]) {
  const filtre=samplers[s]||s;
  if(s==='compositionLineaire'||s==='compositionProche'){
    // Les trois cibles de la composition n'ont pas de mipmaps. Le rayon
    // spéculaire sort de la boucle à des moments différents par pixel.
    return texture+'.SampleLevel('+filtre+','+uv+',0'+(mode?','+mode:'')+')';
  }
  if(texture==='foret')return 'foret.Sample('+filtre+',float3('+uv+','+mode+'))';
  if(!mode)return texture+'.Sample('+filtre+','+uv+')';
  if(/^level\(/.test(mode))return texture+'.SampleLevel('+filtre+','+uv+','+mode.slice(6,-1)+')';
  if(/^gradient2d\(/.test(mode))return texture+'.SampleGrad('+filtre+','+uv+','+mode.slice(11,-1)+')';
  assert.match(mode,/^bias\(.+\)$/);assert.match(minimum,/^min_lod_clamp\(.+\)$/);
  return 'motifFiltre('+texture+','+filtre+','+uv+','+mode.slice(5,-1)+','+minimum.slice(14,-1)+')';
}

const entete=`// BITUME. Generated from Piste.metal and Composition.metal.
SamplerState feuillage : register(s0);
SamplerState filtreMatiere : register(s1);
SamplerState sRepet : register(s2);
SamplerState sBord : register(s3);
SamplerComparisonState sOmbre : register(s4);
SamplerState sProfond : register(s5);

cbuffer Lot : register(b3) { uint programme,baseInstance,baseSommet,reserveLot; };

float largeurOmbres(Texture2D<float> t) {
    uint w,h;
    t.GetDimensions(w,h);
    return float(w);
}
float4 motifFiltre(Texture2D<float4> t,SamplerState f,float2 uv,float biais,float minimumLOD) {
    if(minimumLOD>0.f)biais=max(biais,minimumLOD-t.CalculateLevelOfDetailUnclamped(f,uv));
    return t.SampleBias(f,uv,biais);
}
`;

// Conserver chaque sémantique une seule fois dans la structure commune VS/PS.
function interpolants(source,formats) {
  return source.replace(/struct (\w+)\s*\{([^{}]+)\};/g,(bloc,nom,corps)=>{
    if(!corps.includes('[[position]]'))return bloc;
    let indice=0;
    const noms=[], lignes=[];
    for(const ligne of corps.split(';').map(x=>x.trim()).filter(Boolean)){
      const [,type,liste]=ligne.match(/^(\w+)\s+(.+)$/s);
      for(const membre of liste.split(',')){
        const [,cle,attribut]=membre.trim().match(/^(\w+)(?:\s*\[\[(\w+)\]\])?$/);
        noms.push(cle);
        const mode=attribut==='flat'?'nointerpolation ':attribut==='centroid_perspective'?'centroid ':'';
        const emplacement=attribut==='position'?'SV_Position':'TEXCOORD'+indice++;
        lignes.push('    '+mode+type+' '+cle+' : '+emplacement+';');
      }
    }
    formats.set(nom,noms);
    return 'struct '+nom+' {\n'+lignes.join('\n')+'\n};';
  });
}

// Un StructuredBuffer est lu dans le repère du tracé entier. Les offsets
// en éléments du lot ne sont appliqués qu'ici, y compris pour le semis.
const donnees={1:8,2:9,4:10};
function entree(etape,sortie,nom,params,corps,formats) {
  const declarations=[], entree=[], index=[];
  for(const arg of argumentsDe(params)){
    const m=arg.match(/^(.+?)\s+(\w+)\s*\[\[(\w+)(?:\((\d+)\))?\]\]$/s);
    assert.ok(m,arg);
    const [,type,variable,attribut,n]=m;
    switch(attribut){
      case 'vertex_id':
      case 'instance_id': {
        const inst=attribut==='instance_id';
        entree.push('uint brut_'+variable+' : SV_'+(inst?'Instance':'Vertex')+'ID');
        index.push('    uint '+variable+'=brut_'+variable+'+'+(inst?'baseInstance':'baseSommet')+';');
        break;
      }
      case 'position': entree.push(type+' '+variable+' : SV_Position');break;
      case 'stage_in': entree.push(type+' '+variable);break;
      case 'texture':
        declarations.push(type+' '+variable+' : register(t'+n+');');
        break;
      case 'sampler':
        assert.equal(variable,n==='0'?'feuillage':'filtre');
        if(variable==='filtre')corps=corps.replace(/\bfiltre\b/g,'filtreMatiere');
        break;
      case 'buffer': {
        const [,element,acces]=type.match(/^(?:device const|constant)\s+(\w+)([&*])$/);
        if(acces==='*'){
          assert.ok(donnees[n],arg);
          declarations.push('StructuredBuffer<'+element+'> '+variable+' : register(t'+donnees[n]+');');
        }else if(n==='3')assert.equal(variable,'programme');
        else declarations.push('cbuffer Uniforme'+n+' : register(b'+n+') { '+element+' '+variable+'; };');
        break;
      }
      default: throw new Error('Attribut Metal inconnu '+arg);
    }
  }
  const semantic=etape==='vertex'?(sortie==='float4'?' : SV_Position':''):(sortie==='void'?'':' : SV_Target0');
  // Affecter les champs au lieu de compter sur les conversions implicites
  // des listes d'initialisation, différentes entre MSL et le compilateur FXC.
  corps=corps.replace(/return\s*\{([^{}]+)\};/g,(_,liste)=>{
    const champs=formats.get(sortie), valeurs=argumentsDe(liste);
    assert.equal(champs.length,valeurs.length,nom);
    return '{ '+sortie+' resultat; '+champs.map((champ,i)=>'resultat.'+champ+'='+valeurs[i]+';').join(' ')+' return resultat; }';
  });
  return ['#ifdef BITUME_'+nom,...declarations,sortie+' '+nom+'('+entree.join(', ')+')'+semantic+' {',
    ...index,corps.trimEnd(),'}','#endif'].join('\n');
}

// Les constructeurs de matrices Metal prennent les colonnes, ceux de HLSL
// les lignes. Le produit * est terme à terme en HLSL, d'où les appels à mul.
function matrices(s){
  const regles=[
    ['return float3x3(a,b,cross(a,b));','return transpose(float3x3(a,b,cross(a,b)));'],
    ['avantBras(poignet,cote)*transpose(avantBras(repos,cote))','mul(avantBras(poignet,cote),transpose(avantBras(repos,cote)))'],
    ['p=poignet+m*(p-repos);n=m*n;','p=poignet+mul(m,p-repos);n=mul(m,n);'],
    ['p.yz=origine+pivot*(p.yz-origine);','p.yz=origine+mul(p.yz-origine,pivot);'],
    ['n.yz=pivot*n.yz;','n.yz=mul(n.yz,pivot);']
  ];
  for(const [a,b] of regles){assert.ok(s.includes(a),'Matrice à adapter '+a);s=s.replace(a,b);}
  return s;
}

// FXC signale X4000 lorsque plusieurs retours anticipés rencontrent
// un accès indexé à un tableau. Conserver un résultat défini à l’entrée
// et une seule sortie. Les formules et l’ordre des tests restent en MSL.
function retours(source) {
  return source.replace(/^inline float articuler\([\s\S]*?^\}/m,bloc=>bloc
    .replace('int g=int(groupe);','int g=int(groupe);float facteurArticulation=1.f;')
    .replace('g%2==1','(uint(g)&1u)==1u')
    .replace('return 1.f;', '')
    .replace('if(g>=1&&g<=6||g==10)', 'else if((g>=1&&g<=6)||g==10)')
    .replace('return lerp(', 'facteurArticulation=lerp(')
    .replace('return 1.f;', 'return facteurArticulation;'))
    .replace(/^inline uint coucheSite\([\s\S]*?^\}/m,bloc=>{
      const debut=bloc.indexOf('if(pente<');
      const milieu=bloc.indexOf('uint couche=finitionFerro');
      assert.ok(debut>0&&milieu>debut);
      const partie=texte=>texte.replace(/return /g,'choix=')
        .replace(/;\s*if\(/g,';\n        else if(')
        .replace(/(choix=[^;]*;)\s*choix=/g,'$1\n        else choix=');
      const fin=partie(bloc.slice(milieu,bloc.lastIndexOf('}'))).replace('else if(couche)','if(couche)')
        .replace(/\}\s*if\(/g,'}else if(');
      return bloc.slice(0,debut).replace('float m=', 'uint choix=0u;float m=')
        +partie(bloc.slice(debut,milieu))+'else{\n        '+fin+'    }\n    return choix;\n}';
    });
}

// La profondeur MSAA d'une surface D24/D32 ne se résout pas comme une
// couleur sous D3D11. Même échantillon de référence que la passe Metal.
const profondeurMS=`
#ifdef BITUME_profondeurMS
Texture2DMS<float,4> profondeur : register(t0);
float profondeurMS(EcranMetal f) : SV_Target0 {
    return profondeur.Load(int2(f.position.xy),0);
}
#endif
`;

// Les voitures extérieures sont soumises aussi aux ombres, aux reflets et
// aux rétroviseurs. Sur les modèles sans groupes 5, 6, 10, 11, 12, garder
// uniquement les transformations des trains roulants. Le choix du VS se
// fait au chargement du modèle. Extraire les formules du même texte que le
// cockpit pour conserver les pivots, la livrée et les quinze lentilles.
function exterieur(s){
  const entre=(texte,a,b)=>{
    const i=texte.indexOf(a),j=texte.indexOf(b,i+a.length);
    assert.ok(i>=0&&j>i,'Spécialisation extérieure à revoir entre '+a+' et '+b);
    return texte.slice(i,j);
  };
  const articulation=entre(s,'inline float articuler(','#ifdef BITUME_silhouette');
  const suspension=entre(articulation,'    if(g>=15&&g<=18){','    else if(');
  const roues=entre(articulation,'            bool av=g<=2;', '        }else if(g==6)');
  const mouvement=entre(articulation,'            p=tourner(p-centre,axe,angle);','\n        }\n    }');
  const simplifier=bloc=>bloc.replace(/^    /gm,'');
  const fonction=`
inline void articulerExterne(inout float3 p,inout float3 n,float groupe,Objet o){
    int g=int(groupe);
${suspension.trimEnd()}else if(g>=1&&g<=4){
        float3 centre,axe;
        float angle;
${simplifier(roues)}${simplifier(mouvement)}
    }
}
`;
  const variante=nom=>entre(s,'#ifdef BITUME_'+nom+'\n','#endif')
    .replace('BITUME_'+nom,'BITUME_'+nom+'Externe')
    .replace(' '+nom+'(',' '+nom+'Externe(')
    .replace(/(?:float contact=)?articuler\(/,'articulerExterne(')+'#endif\n';
  const silhouette=variante('silhouette');
  let voiture=variante('voiture');
  voiture=voiture.replace(entre(voiture,'    if(g==11||g==12){','    float mat=g==13?'),'')
    .replace('(gant||doublure||g==10)?-s.mat:s.mat','s.mat');
  return fonction+silhouette+voiture;
}

function generer(dossier=path.resolve(__dirname,'../../macos')){
  const noms=['Piste','Composition'];
  let s=noms.map(nom=>fs.readFileSync(path.join(dossier,nom+'.metal'),'utf8')).join('\n')
    .replace(/\r/g,'').replace(/\/\/[^\n]*/g,'').replace(/^#include.*|^using namespace.*|^constexpr sampler.*$/gm,'')
    .replace(/\bpacked_/g,'').replace(/\bhalf([234]?)\b/g,'float$1').replace(/(\d\.?)h\b/g,'$1f')
    .replace(/\btexture2d_array<float>/g,'Texture2DArray<float4>').replace(/\btexture2d<float>/g,'Texture2D<float4>')
    .replace(/\bdepth2d<float>/g,'Texture2D<float>').replace(/\bsampler\b(?=\s)/g,'SamplerState')
    .replace(/\bfract\(/g,'frac(').replace(/\bmix\(/g,'lerp(')
    .replace(/\bdfd([xy])\(/g,'dd$1(').replace(/\bdiscard_fragment\(\)/g,'discard')
    .replace(/\bpoint\b/g,'coordonnee').replace(/\bclip\b/g,'projete')
    .replace(/\bconstexpr\b/g,'static const')
    .replace(/\bthread (\w+)&/g,'inout $1')
    .replace(/\.sample_compare\(comparaison,/g,'.SampleCmpLevelZero(sOmbre,')
    .replace(/\.gather\(profondeurBrute,/g,'.GatherRed(sProfond,')
    .replace('float(ombres.get_width())','largeurOmbres(ombres)')
    .replace('ramage(f,foret,bord)','ramage(f,foret,sBord)')
    .replace('constant float2 coin','static const float2 coin')
    .replace('float reflet=pow','float eclatEau=pow').replace('+reflet*soleil;','+eclatEau*soleil;')
    // simd_all n'est pas disponible en SM5. Le calcul des dérivées doit
    // toujours précéder la branche qui applique le reflet.
    .replace(/^\s*if\(c.effets.y==0.f&&simd_all.*$/m,'')
    .replace(/constant uchar recettesFerro\[30\]\[8\]=\{([\s\S]*?)\};/,(_,table)=>{
      const lignes=[...table.matchAll(/\{([^{}]+)\}/g)].map(([,row])=>{
        const valeurs=row.split(',');assert.ok(valeurs.length<=8);
        return valeurs.concat(Array(8-valeurs.length).fill('0')).join(',');
      });
      assert.equal(lignes.length,30);
      return 'static const uint recettesFerro[240]={\n'+lignes.join(',\n')+'\n};';
    })
    .replace('recettesFerro[i>>3u][i&7u]','recettesFerro[i]');
  s=retours(appels(matrices(s)));
  const formats=new Map(), etapes=[];
  s=interpolants(s,formats);
  // Les points d'entrée ferment leur corps à la colonne zéro.
  s=s.replace(/^(vertex|fragment) (\w+) (\w+)\(([^{}]+?)\)\s*\{([\s\S]*?)^\}/gm,
    (_,etape,type,nom,params,corps)=>{
      etapes.push({nom,profil:etape==='vertex'?'vs_5_0':'ps_5_0'});
      return entree(etape,type,nom,params,corps,formats);
    });
  s=s.replace(/\bconstant (\w+)&/g,'$1').replace(/^[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n');
  assert.doesNotMatch(s,/\[\[|\b(?:device|constant|simd_all|vertex|fragment|half|discard_fragment)\b|\.sample\(/);
  etapes.push({nom:'profondeurMS',profil:'ps_5_0'});
  for(const nom of ['silhouetteExterne','voitureExterne'])etapes.push({nom,profil:'vs_5_0'});
  return {source:entete+s+profondeurMS+exterieur(s),etapes};
}

if(require.main===module){
  const sortie=process.argv[2];
  assert.ok(sortie,'node shaders/generer.cjs Ressources/Piste.hlsl');
  const {source,etapes}=generer();
  fs.writeFileSync(sortie,source);
  console.log(etapes.length+' entrées Direct3D 11 dans '+sortie);
}
module.exports={generer};
