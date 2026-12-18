#include <metal_stdlib>
using namespace metal;

struct Vue {
    float4 oeil,axe,droit,haut,soleil,gazon,cimes,temps;
    float4 centre,ombreX,ombreY,climat;
    float4 effets,ambiance,distances,pluieOptions;
    float4 matieres[47];
    float4 decalage;
};
struct Objet {float4 p,a,d,h,pilote,livree,debattement;};
struct Sol {float4 p,n,c;};
struct Plante {float4 p,d;};
struct Sommet {packed_float3 p,n;packed_float4 rgba;float mat,g;};
struct Trace {float4 pos [[position]];float3 p;float3 n;float2 uv;float4 teinte;};
constant float2 coin[6]={{0,0},{1,0},{1,1},{0,0},{1,1},{0,1}};
constexpr sampler lin(address::repeat,filter::linear,mip_filter::linear);
constexpr sampler bord(address::clamp_to_edge,filter::linear,mip_filter::linear);
constexpr sampler comparaison(address::clamp_to_edge,filter::linear,compare_func::less_equal);
constexpr sampler profondeurBrute(address::clamp_to_edge,filter::nearest);

// Indices utilisateur de src/textures.js, avant la permutation interne des couches WebGPU.
// La taille du motif modifie sa période en mètres. Les deux biais et le plafond du
// niveau de détail laissent le matériel choisir l'ellipse du filtrage anisotrope.
inline float4 motif(texture2d<float> fibres,sampler filtre,float2 uv,uint couche,float d,float2 pixel,constant Vue& v){
    if(v.effets.w<.5f)return float4(.5f);
    float4 reglage=v.matieres[couche];
    float lod=mix(reglage.y,reglage.z,smoothstep(v.distances.x,v.distances.y,d));
    if(v.pluieOptions.w>.5f&&v.oeil.w==0.f){
        float2 excentricite=2.f*pixel/v.temps.xy-1.f;
        lod+=.67f*smoothstep(.22f,1.31f,dot(excentricite,excentricite));
    }
    return fibres.sample(filtre,uv/max(.25f,reglage.x),bias(lod),min_lod_clamp(reglage.w));
}
inline float carre(float x){return x*x;}
inline float puissance4(float x){return carre(carre(x));}
inline float puissance5(float x){return puissance4(x)*x;}
inline float puissance8(float x){return carre(puissance4(x));}

inline float3 repereOmbre(float3 p,constant Vue& v){
    float3 q=p-v.centre.xyz;
    return float3(dot(v.ombreX.xyz,q),dot(v.ombreY.xyz,q),.5f-dot(v.soleil.xyz,q)/240.f);
}
inline float4 projet(float3 p,constant Vue& v){
    if(v.oeil.w==1.f)return float4(repereOmbre(p,v),1);
    float3 q=p-v.oeil.xyz;
    float z=dot(v.axe.xyz,q);
    float2 xy=float2(dot(v.droit.xyz,q)*v.droit.w,dot(v.haut.xyz,q)*v.haut.w);
    // Profondeur inversée en 32 bits flottants. Les arbres lointains
    // se départagent près de zéro sans soustraire deux valeurs proches de 1.
    return float4(xy+v.decalage.xy*z,.045f-z*(.045f/(v.distances.z+32.f)),z);
}
// Le feuillage est dessiné sur quatre pans verticaux. Quand les rayons
// longent ces pans, chaque trou de la carte s'étire en une barre sombre.
// La ramure diffuse la lumière selon sa densité et sa hauteur. La direction
// est commune à la couronne pour éviter des coutures entre les quatre pans.
inline float2 diffusionRamure(float2 droite,float lumi,float hauteur,constant Vue& v){
    float tangence=abs(dot(droite,v.soleil.xz));
    float ciel=clamp(.05f+.30f*lumi+.27f*hauteur,.12f,.62f);
    return float2(ciel,.95f*smoothstep(.78f,.96f,tangence));
}
inline float eclat(float3 p,constant Vue& v,depth2d<float> ombres,float biais=.0004f,
                   float2 diffusion=float2(0)){
    if(v.effets.x<.5f)return 1.f;
    float3 q=repereOmbre(p,v);
    float2 local=v.centre.w>1.f?q.xy*v.centre.w+float2(v.ombreX.w,v.ombreY.w):q.xy;
    // La carte est aussi bornée en profondeur (soleil rasant). Éteindre
    // le contraste avant les trois bords, y compris dans les rétroviseurs.
    float bord=max(abs(local.x),abs(local.y));
    float part=(1.f-smoothstep(.52f,.97f,bord))*(1.f-smoothstep(.38f,.84f,abs(2.f*q.z-1.f)));
    // Dans le lointain, ne garder qu’une fraction du soleil direct.
    // Le ciel diffus reste intact. Le désert et la glace sont plus ouverts.
    bool ouvert=v.cimes.w==1.f||v.cimes.w==2.f;
    float fond=(ouvert?.32f:.12f)+.19f*smoothstep(.15f,.65f,v.soleil.y);
    if(part==0.f)return fond;
    float2 uv=q.xy*float2(.5f,-.5f)+.5f;
    float z=q.z-biais;
    if(v.effets.x<1.5f)return mix(fond,mix(ombres.sample_compare(comparaison,uv,z),
                                              diffusion.x,diffusion.y),part);
    // PCSS directionnel. La profondeur est orthographique sur 240 m. Le rayon
    // apparent du soleil vaut 0,00465 rad. Le repère inclut l'éventuel partage
    // de la carte. Les quatre profondeurs du voisinage ne coûtent qu'un gather.
    float pixel=1.f/float(ombres.get_width()),pas=.40f*pixel;
    if(v.effets.x>2.5f){
        float4 espace=max(z-ombres.gather(profondeurBrute,uv),0.f);
        float4 obstacles=smoothstep(.00017f,.0015f,espace);
        float distanceMetres=240.f*dot(espace,obstacles)/max(1.f,dot(obstacles,float4(1.f)));
        float rayon=distanceMetres*.00465f*.5f*length(v.ombreX.xyz);
        pas+=min(1.05f*pixel,.45f*rayon);
    }
    float a=.25f*(ombres.sample_compare(comparaison,uv+float2(-2,1)*pas,z)
                 +ombres.sample_compare(comparaison,uv+float2(1,2)*pas,z)
                 +ombres.sample_compare(comparaison,uv+float2(2,-1)*pas,z)
                 +ombres.sample_compare(comparaison,uv+float2(-1,-2)*pas,z));
    return mix(fond,mix(a,diffusion.x,diffusion.y),part);
}
inline float3 film(float3 c){
    c=max(c,0.f);
    return sqrt(saturate(c*(2.25f*c+.09f)/(c*(2.12f*c+.70f)+.16f)));
}
inline float3 voile(float3 c,float d,constant Vue& v){
    float humidite=v.temps.w;
    float midi=smoothstep(.29f,.92f,v.climat.w);
    float3 fond=mix(mix(float3(.84,.701,.54),float3(.74,.795,.846),midi),
                    mix(float3(.685,.613,.553),float3(.608,.632,.663),midi),humidite);
    fond*=mix(float3(.092,.135,.223),float3(1),v.climat.x);
    float portee=max(510.f,v.distances.z);
    float extinction=(.0031f+.0037f*humidite)*sqrt(510.f/portee);
    return mix(c,fond,saturate(1.f-exp2(-d*extinction)+smoothstep(portee*.66f,portee,d)));
}
inline float3 source(constant Vue& v){
    float3 jour=mix(float3(2.94,1.87,.96),float3(3.24,1.91,.837),v.temps.w);
    jour=mix(jour,float3(1.79,1.69,1.53),smoothstep(.26f,.91f,v.climat.w));
    return mix(float3(.082,.124,.24),jour,v.climat.x);
}
inline float3 diffus(constant Vue& v){
    return mix(float3(.028,.039,.078),mix(float3(.29,.335,.415),float3(.232,.259,.29),v.temps.w),v.climat.x);
}
vertex float4 fond(uint id [[vertex_id]]){
    return float4(float2((id<<1u)&2u,id&2u)*2.f-1.f,0,1);
}
// Les quatre canaux de bruit sont périodiques et filtrés par Metal.
// Adoucir la pente aux limites des texels des grandes crêtes.
inline float3 pli(texture2d<float> bruit,float2 p){
    float2 t=fract(p*512.f-.5f);
    p+=t*(1.f-t)*(2.f*t-1.f)*(1.f/512.f);
    return bruit.sample(lin,p,level(0.f)).rgb;
}
inline half4 panorama(float2 pixel,constant Vue& v,texture2d<float> bruit){
    float2 ndc=pixel/v.temps.xy*float2(2,-2)+float2(-1,1)-v.decalage.xy;
    float3 r=normalize(v.axe.xyz+v.droit.xyz*(ndc.x/v.droit.w)+v.haut.xyz*(ndc.y/v.haut.w));
    float l=saturate(dot(r,v.soleil.xyz)),w=v.temps.w;
    float midi=smoothstep(.25f,.82f,v.climat.w),halo=v.effets.z;
    bool alpes=v.cimes.w>=4.f,aride=v.cimes.w==1.f,neige=v.cimes.w==2.f;
    float hauteur=alpes?.308f:aride?.17f:neige?.198f:v.cimes.w==3.f?.055f:.095f;
    float pas=2.f/(v.temps.y*v.haut.w);
    float3 nuit=mix(float3(.009,.019,.052),float3(1),v.climat.x);
    float3 couleur=float3(.102,.093,.081);
    if(r.y<=-.115f)return half4(half3(film(couleur*nuit)),1);
    // La première ligne de crête ne descend jamais sous 0,41 de la hauteur.
    if(r.y>.41f*hauteur-2.1f*pas){
        float3 azur=mix(float3(.105,.235,.48),float3(.049,.188,.456),midi);
        float3 brume=mix(float3(.95,.62,.381),float3(.574,.735,.909),midi);
        couleur=mix(brume,azur,smoothstep(-.084f,.51f,r.y));
        // Intersection d'une couche sphérique. Au ras de l'horizon la distance
        // reste finie, même quand les rétros passent sous le plan horizontal.
        float racine=sqrt(r.y*r.y+.018f),echelle=.0047f/(r.y+racine);
        // Le même niveau de détail dans le ciel et sur les dernières tuiles
        // du relief, y compris au bord des primitives et dans les deux glaces.
        float lod=log2(max(.001f,pas*512.f*echelle/racine));
        float2 p=r.xz*echelle+v.temps.z*v.climat.y*float2(.000029f,-.000007f);
        float4 masse=bruit.sample(lin,p,level(lod));
        p+=(masse.ba-.5f)*.00096f;
        float nuage=masse.r*.49f+bruit.sample(lin,p*2.7f,level(lod+1.433f)).g*.28f+
                     bruit.sample(lin,p*7.9f,level(lod+2.982f)).b*.15f+bruit.sample(lin,p*18.6f,level(lod+4.217f)).a*.08f;
        float densite=smoothstep(.464f-.265f*w,.63f-.126f*w,nuage);
        // La masse orageuse conserve des reliefs jusque dans les tons sombres.
        float epaisseur=smoothstep(.262f,.862f,nuage+.132f*w);
        float3 nuages=mix(float3(1.29,1.13,.97),float3(.064,.087,.134),epaisseur);
        nuages*=.74f+.54f*masse.g;
        float aureole=pow(l,26.f);
        // Le soleil frise la masse nuageuse et éclaire le bord des trouées.
        // Le champ continu reste le même dans le reflet et les deux miroirs.
        float ourlet=4.f*densite*(1.f-densite);
        nuages+=aureole*(1.f-epaisseur)*float3(1.86,.98,.46)*(.54f+.46f*halo+ourlet*.73f);
        couleur=mix(couleur,nuages,densite);
        couleur=mix(couleur,brume,(1.f-smoothstep(.025f,.204f,r.y))*(.36f+.13f*w));
        float percee=1.f-.78f*densite*epaisseur;
        couleur+=mix(float3(1,.50,.174),float3(1,.843,.63),midi)*percee*
                 ((aureole*.82f+pow(l,500.f)*3.3f)*halo+pow(l,44000.f)*32.f);
        couleur+=halo*float3(.52f,.217f,.061f)*percee*pow(l,7.f)*(1.f-midi)*saturate(.91f-r.y);
        if(r.y>hauteur*1.10f+2.1f*pas)return half4(half3(film(couleur*nuit)),1);
    }
    // Azimut sur le cercle unité, sans atan2 ni couture. Les six lectures
    // couvrent simultanément les trois plans du panorama (R, V et B).
    float2 a=normalize(r.xz),t=float2(-a.y,a.x);
    float3 g=pli(bruit,a*.0097f-t*.00046f),d=pli(bruit,a*.0097f+t*.00046f);
    float3 p=pli(bruit,a*.036f-t*.00049f),q=pli(bruit,a*.036f+t*.00049f);
    float3 socle=.31f*(g+d)+.135f*(p+q);
    // Les couloirs divergent vers le pied des massifs. Le changement de
    // rayon empêche une même rayure de parcourir tout le flanc vertical.
    float h=max(0.f,r.y/hauteur);
    float2 sommet=a*.132f+t*((socle.x-.45f)*.007f);
    float3 ride=bruit.sample(lin,sommet,level(0.f)).rgb;
    // Le profil ne dépend que de l’azimut. Un rayon vertical ne coupe
    // donc chaque crête qu’une fois, même sur les pentes les plus raides.
    float3 plis=.092f*ride+.018f*abs(ride*2.f-1.f);
    float2 uv=sommet*(4.15f-1.42f*h)+t*(.047f*h*h)+.0037f*ride.yz;
    float3 veine=bruit.sample(lin,uv,level(log2(max(.01f,pas*344.f)))).rgb;
    float3 roche=.54f*ride+.46f*veine;
    float3 niveau=float3(.41,.19,.018)+float3(.69,.85,.61)*(socle+plis);
    if(aride)niveau.y=.26f+.34f*smoothstep(.30f,.49f,socle.y)+.22f*socle.x+.73f*plis.y;
    // Différence centrée suivant l'azimut. Un versant dirigé vers le
    // soleil reçoit la lumière chaude, le versant opposé reste bleu-gris.
    float3 pente=hauteur*(6.55f*(d-g)+9.92f*(q-p)+2.8f*(roche-.5f));
    float3 largeur=pas*clamp(.78f+.52f*abs(pente),.75f,2.1f);
    float3 masque=smoothstep(-largeur,largeur,hauteur*niveau-r.y);
    float3 flanc=saturate((.54f*v.soleil.y-.33f*dot(a,v.soleil.xz)-pente*dot(t,v.soleil.xz))
                         *rsqrt(.4005f+pente*pente));
    float3 jour=mix(float3(1.34,.775,.375),float3(1.06,1.02,.92),midi)*(1.f-.75f*w);
    float3 ambiant=mix(float3(.275,.375,.535),float3(.42,.49,.59),midi);
    float3 pierre=aride?float3(.44,.186,.086):float3(.175,.176,.19);
    float3 soleil=halo*float3(.72,.338,.125)*(.39f+.61f*(1.f-w))*puissance8(puissance4(l));
    float3 brume=mix(mix(float3(.47,.415,.384),float3(.395,.495,.62),midi),
                      float3(.295,.327,.395),w)+soleil;
    float3 recul=saturate((niveau-h)*1.32f);
    float3 voile=saturate(float3(.54,.273,.113)+.40f*w+.38f*recul+(.28f+.24f*w)*(1.f-smoothstep(.00f,.31f,h)));
    float3 givre=float3(0);
    if(alpes||neige){
        float limite=neige?.51f:v.climat.z==3.f?.49f:v.climat.z==1.f?.82f:.705f;
        givre=smoothstep(float3(limite-.049f),float3(limite+.047f),h+.24f*(roche-.5f)+.115f*(veine-.5f)-.091f*abs(pente));
    }
    float3 erosion=.60f+.38f*roche+.33f*veine;
    for(int i=0;i<3;i++){
        float3 matiere=mix(pierre*erosion[i],float3(.81,.848,.895),givre[i]);
        float3 versant=matiere*(ambiant+jour*flanc[i]);
        couleur=mix(couleur,mix(versant,brume,voile[i]),masque[i]);
    }
    couleur=mix(float3(.102,.093,.081),couleur,smoothstep(-.115f,-.006f,r.y));
    return half4(half3(film(couleur*nuit)),1);
}
fragment half4 ciel(float4 pos [[position]],constant Vue& v [[buffer(0)]],texture2d<float> bruit [[texture(0)]]){
    return panorama(pos.xy,v,bruit);
}

vertex Trace piste(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],device const Sol* donnees [[buffer(1)]]){
    Sol s=donnees[id];
    return {projet(s.p.xyz,v),s.p.xyz,s.n.xyz,float2(s.p.w,s.n.w),s.c};
}
// Même pellicule d'eau sur les voies de service, la piste et la route sans fin.
// Les ondulations macroscopiques sont en mètres, le grain reste attaché à la
// surface. La rugosité s'efface dans les flaques et la réflexion se resserre.
inline float3 filmEau(float3 c,float2 pixel,float3 n,float3 vue,float e,float mouille,
                       float4 grain,float4 zones,float4 granulats,texture2d<float> reflet,constant Vue& v){
    float flaque=smoothstep(.24f,.75f,.64f*zones.y+.25f*granulats.z+.11f*grain.z);
    float2 pente=(grain.xy-.5f)*(.011f-.007f*flaque)+(zones.xy-.5f)*.010f+
                 (granulats.zw-.5f)*(.013f-.007f*flaque);
    float2 dv=pente*float2(.86f,1.35f);
    float3 micro=normalize(n+float3(pente.x,0,pente.y)*5.f);
    float incidence=saturate(dot(micro,vue));
    float fresnel=.073f+.81f*puissance5(1.f-incidence);
    float rugosite=mouille*(.39f+.61f*smoothstep(.21f,.76f,zones.r));
    float3 miroir=mix(float3(.49f,.389f,.345f),float3(.56f,.59f,.635f),smoothstep(.26f,.88f,v.climat.w));
    miroir*=(.45f+.55f*e)*mix(.15f,1.f,v.climat.x);
    if(v.effets.y>=.5f&&v.oeil.w==0.f)miroir=reflet.sample(bord,pixel/v.temps.xy+dv).rgb;
    // Le liant mouillé s'assombrit. La pellicule reflète la lumière incidente,
    // pas la valeur gamma de l'image réfléchie directement sur la chaussée.
    c*=1.f+mouille*(.48f*grain.y-.301f-.071f*flaque);
    c=sqrt(mix(c*c,miroir*miroir,rugosite*fresnel*(.35f+.55f*flaque)));
    float3 r=reflect(-vue,micro);
    float soleil=saturate(dot(r,v.soleil.xyz));
    float refletLarge=puissance8(soleil);
    float refletEtroit=puissance8(refletLarge);
    float chaud=refletEtroit*(.57f+refletEtroit*.94f*flaque)+.081f*refletLarge;
    float3 teinte=mix(float3(1,.588,.272),float3(1,.878,.73),smoothstep(.26f,.9f,v.climat.w));
    c+=teinte*chaud*rugosite*e*(.32f+.72f*grain.z+.34f*granulats.g)*v.climat.x;
    // Au soleil rasant, la distribution des micro-pentes étire le reflet
    // dans l'axe du rayon. La ligne brillante se rompt sur chaque granulat.
    float ecart=r.x*v.soleil.z-r.z*v.soleil.x;
    float trait=1.f/(1.f+carre(27.f*ecart)+carre(4.4f*(r.y-v.soleil.y)));
    float lumiere=puissance4(soleil)*trait*rugosite*carre(saturate(1.47f*grain.z+.47f*granulats.g-.24f));
    c+=teinte*lumiere*v.climat.x*(.97f*e+.45f*puissance4(miroir.r)*v.effets.z);
    return c;
}
// Marqueur de la passe de réflexion en espace écran. Les vitres et les
// particules conservent leur propre alpha pour le mélange matériel.
inline half alphaEau(bool humide,constant Vue& v){
    return humide&&v.oeil.w==0.f&&v.effets.y==2.f?.12h:1.h;
}
// Une chaussée sèche renvoie un lobe large au soleil rasant. La rugosité
// de chaque granulat disperse la lumière. Une flaque prend ensuite sa place.
inline float3 enrobeSec(float3 diffuse,float3 n,float3 vue,float e,float4 grain,float4 granulats,constant Vue& v){
    float3 micro=normalize(n+float3(grain.x+granulats.z-1.f,0,grain.z+granulats.x-1.f)*.129f);
    float l=saturate(dot(reflect(-vue,micro),v.soleil.xyz));
    float bord=carre(1.f-saturate(dot(n,vue)));
    float spec=(.014f+.118f*puissance8(l))*bord*(.25f+1.01f*grain.y+.56f*granulats.x);
    float3 direct=source(v)*e;
    // Dans l'ombre du sous-bois les grains orientés vers les trouées
    // reçoivent encore le ciel et la lumière réfléchie par les arbres.
    float ciel=(.005f+.027f*bord)*(.28f+.47f*grain.b+.94f*granulats.g);
    float3 indirect=mix(float3(1,.667,.407),float3(.74,.863,1),smoothstep(.26f,.89f,v.climat.w));
    return diffuse+(indirect*(ciel*v.climat.x)+direct*spec)*(1.f-v.temps.w);
}
fragment half4 sol(Trace f [[stage_in]],constant Vue& v [[buffer(0)]],
                   texture2d<float> bruit [[texture(0)]],depth2d<float> ombres [[texture(1)]],texture2d<float> reflet [[texture(2)]],
                   texture2d<float> fibres [[texture(6)]],sampler filtre [[sampler(1)]]){
    float3 delta=v.oeil.xyz-f.p;float d=length(delta);
    float3 vue=delta/max(d,.01f),n=normalize(f.n);
    float w=v.temps.w*(1.f-f.teinte.z);
    float2 uv=f.uv;
    float k=f.teinte.x;
    float2 q=k==0.f?uv*float2(f.teinte.y,1):f.p.xz;
    if(k==5.f)q+=f.p.y*float2(.84f,.53f);
    uint couche=k==0.f?43u:k==1.f?24u:k==2.f?(v.climat.z==3.f?5u:3u):k==3.f?17u:33u;
    float4 grain=motif(fibres,filtre,q*.26f,couche,d,f.pos.xy,v);
    float4 zones=bruit.sample(lin,q*.0026f);
    float4 granulats=zones;
    float3 base;
    float rugosite=0;
    float e=eclat(f.p,v,ombres,.00075f);
    float3 soleil=source(v)*saturate(dot(n,v.soleil.xyz))*e;
    if(k==0.f){
        float bordure=(1.f-abs(uv.x))*f.teinte.y;
        float gomme=1.f-.26f*exp2(-carre((abs(q.x)-1.12f)*1.6f));
        granulats=motif(fibres,filtre,q*.032f,4u,d,f.pos.xy,v);
        float4 filets=bruit.sample(lin,q*float2(.082f,.00092f));
        float a=(.050f+.033f*zones.y+.012f*granulats.g+.014f*filets.r)*gomme;
        base=a*float3(1,.977,.965)*(.37f+.81f*grain.x+.42f*granulats.x);
        float ligne=1.f-smoothstep(.059f,.062f+fwidth(bordure),abs(bordure-.135f));
        float grille=step(uv.y,1.45f)*step(.5f,fract((floor(uv.y*2.75f)+floor(q.x*2.75f))*.5f));
        base=mix(base,float3(.87,.86,.805),max(ligne,grille));
        rugosite=w;
    }else if(k==1.f){
        base=mix(float3(.52,.018,.008),float3(.83,.796,.73),step(.5f,fract(uv.y*.42f)));
        base*=.69f+.48f*grain.x;
        rugosite=w*.3f;
    }else if(k==2.f){
        base=v.gazon.xyz*(.45f+.7f*zones.y+.44f*grain.r);
        base*=mix(float3(.56,.42,.26),float3(1),smoothstep(0.f,.85f,uv.x+zones.z*.21f));
        base*=1.f-.57f*exp2(-abs(uv.x-3.3f)*2);
    }else if(k==5.f){
        // Vernis des panneaux et métal de la station. Le pigment des
        // lettres reste lisible sur les faces non éclairées de la potence.
        base=float3(f.uv.x,f.uv.y,f.teinte.y);
        float patine=.85f+.20f*grain.r+.10f*zones.y;
        float angle=saturate(dot(n,vue));
        float eclairage=puissance8(saturate(dot(reflect(-vue,n),v.soleil.xyz)));
        float vernis=(.03f+.15f*puissance4(1.f-angle))*(1.f+.65f*v.temps.w);
        soleil+=source(v)*e*puissance4(eclairage)*vernis+float3(f.teinte.w);
        base=base*patine+diffus(v)*vernis*.37f;
        if(n.y>.9f)base*=.77f+.39f*grain.g;
    }else {
        float pli=saturate((3.28f-uv.x)/.07f);
        float joint=abs(fract(uv.y/3.f+.5f)-.5f)*3.f;
        float raccord=1.f-smoothstep(.004f,.025f+fwidth(joint),joint);
        float sommet=smoothstep(.76f,.99f,pli);
        base=k==3.f?float3(.245,.263,.285)*(.42f+.66f*pli+.24f*grain.x+.31f*sommet):float3(.115,.101,.092);
        base*=1.f-.55f*raccord;
        soleil+=source(v)*e*pow(saturate(dot(reflect(-vue,n),v.soleil.xyz)),36.f);
        soleil+=float3(.17,.18,.21)*sommet;
    }
    float3 galerie=float3(.54f,.41f,.275f)*(.82f+.18f*cos(uv.y*.39f));
    if(v.climat.z==3.f&&v.cimes.w!=1.f&&v.cimes.w!=3.f&&k==0.f)
        base=mix(base,float3(.48,.52,.57),smoothstep(.78f,1.f,abs(uv.x))*.73f);
    float3 naturel=base*(diffus(v)+soleil);
    if(k==0.f&&v.temps.w<1.f)naturel=enrobeSec(naturel,n,vue,e,grain,granulats,v);
    float3 c=film(mix(naturel,base*galerie,f.teinte.z));
    if(rugosite>0.f)c=filmEau(c,f.pos.xy,n,vue,e,rugosite,grain,zones,granulats,reflet,v);
    return half4(half3(voile(c,d,v)),alphaEau(rugosite>0.f,v));
}
// Les quatre espèces partagent une texture. Chaque pied porte une seule
// couronne courbe. Sa silhouette, son pivot et son vent sont identiques
// pour le soleil, les deux glaces, le reflet de la chaussée et la caméra.
struct Houppier {
    float4 pos [[position]];
    float3 p;
    float2 droite [[flat]];
    float2 uv;
    uint espece [[flat]];
    float2 graine [[flat]];
    float2 marque [[flat]];
};
vertex Houppier arbre(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                      device const Plante* donnees [[buffer(1)]]){
    Plante t=donnees[inst];
    bool balise=t.d.w>=3.f;
    float genre=balise?t.d.w-3.f:t.d.w;
    uint espece=genre==2.f?3u:genre==1.f?2u:uint(t.d.x>3.141593f);
    float nuance=balise?fract(t.d.x*.75487766f):t.d.z;
    float2 uv=float2(float(id/2u)*.25f,float(id&1u));
    bool inverse=nuance<.5f;
    float pivot=espece==1u?.353f:espece==2u?.533f:espece==3u?.44f:.5f;
    // Une colonne passe exactement par le pivot même sur un fût excentré.
    // Sa position est indépendante du sens de projection de la couronne.
    float pied=inverse?1.f-pivot:pivot;
    float x=(uv.x-.5f)*2.f*(uv.x<.5f?pied:1.f-pied);
    uv.x=pied+x;
    float2 vue=v.oeil.w==1.f?v.soleil.xz:v.oeil.xz-t.p.xz;
    float2 face=normalize(dot(vue,vue)<1.e-6f?float2(0,1):vue);
    float2 droite=float2(face.y,-face.x);
    float l=t.p.w*t.d.y;
    if(!balise&&espece==1u)l*=.81f;
    if(espece==3u)l=min(l,t.p.w<2.4f?1.86f:t.p.w<6.71f?5.25f:16.f);
    float vent=min(v.climat.y,4.f);
    float flexion=.004f*vent*sin(v.temps.z*(.81f+.26f*vent)+t.d.x+.068f*t.p.x);
    // Les extrémités de la couronne reculent au lieu de dupliquer le tronc.
    float3 p=t.p.xyz;
    p.xz+=l*(droite*x-face*(x*x*.48f));
    p.x+=l*uv.y*flexion;
    p.y+=t.p.w*uv.y;
    if(inverse)uv.x=1.f-uv.x;
    return {projet(p,v),p,inverse?-droite:droite,uv,espece,float2(t.d.x,nuance),
            balise?float2(t.p.w,t.d.z):float2(0)};
}
inline float2 uvBois(float2 uv){return float2(uv.x,1.f-uv.y);}
// La base des obstacles de l’allée reprend la largeur du tronc de collision.
// La même couverture s’applique aux ombres et aux images réfléchies.
inline half4 ramage(Houppier f,texture2d_array<half> foret,sampler filtre){
    half4 a=foret.sample(filtre,uvBois(f.uv),f.espece);
    if(f.marque.x>0.f){
        float hauteur=f.uv.y*f.marque.x;
        float pivot=f.espece==1u?.353f:f.espece==2u?.533f:.5f;
        float bord=abs(f.uv.x-pivot)/f.marque.y;
        float fondu=1.f-smoothstep(1.48f,3.2f,hauteur);
        half bois=half(1.f-smoothstep(.47f,.52f,bord));
        a=mix(a,half4(.29h,.22h,.16h,1.h)*bois,half(fondu));
    }
    return a;
}
fragment void masque(Houppier f [[stage_in]],texture2d_array<half> foret [[texture(3)]]){
    // Les jeunes feuilles claires transmettent une partie du soleil.
    // Le pigment et la graine sont fixes dans l'arbre. Le bois et les
    // balises gardent leur ombre pleine, sans bruit animé ni autre lecture.
    half4 feuille=ramage(f,foret,bord);
    half limbe=smoothstep(.008h,.048h,feuille.g-feuille.r);
    half ajour=feuille.g+(.119h*half(f.graine.y)-.06h);
    if(feuille.a<.48h||limbe*ajour>.34h)discard_fragment();
}
fragment half4 feuilles(Houppier f [[stage_in]],constant Vue& v [[buffer(0)]],
                       depth2d<float> ombres [[texture(1)]],texture2d_array<half> foret [[texture(3)]],
                       sampler feuillage [[sampler(0)]],texture2d<float> fibres [[texture(6)]],sampler filtre [[sampler(1)]]){
    half4 a=ramage(f,foret,feuillage);
    bool msaa=v.oeil.w==0.f&&v.soleil.w!=1.f;
    if(a.a<(msaa?.12h:.38h))discard_fragment();
    // Le filtrage en alpha prémultiplié conserve les couleurs dans les trous.
    float3 dessin=float3(a.rgb/max(a.a,.1h));
    float feuille=smoothstep(.018f,.117f,dessin.g-.52f*dessin.r-.48f*dessin.b);
    float3 rayon=f.p-v.oeil.xyz;
    float d=length(rayon),k=f.graine.y;
    bool sapin=f.espece==2u,buisson=f.espece==3u;
    uint strate=feuille<.28f?(sapin?7u:6u):(sapin?9u:8u);
    float4 grain=motif(fibres,filtre,f.uv*.214f+k,strate,d,f.pos.xy,v);
    // La luminance de la ramure porte le relief des branches. Seule
    // la feuille change de couleur avec les saisons, jamais le bois.
    float lumi=dot(dessin,float3(.27f,.64f,.09f));
    float3 teinte=buisson?v.gazon.xyz*.80f:v.cimes.xyz;
    if(!sapin&&v.climat.z==2.f){
        float roux=saturate(.035f+.87f*k*k+.35f*(dessin.r-dessin.g));
        teinte=mix(teinte,float3(.322,.091,.012),roux*(buisson?.42f:1.f));
    }
    if(!sapin&&v.climat.z==0.f)
        teinte=mix(teinte,float3(.84,.59,.63),smoothstep(.72f,.95f,.6f*k+.4f*grain.r));
    if(v.climat.z==3.f&&v.cimes.w!=3.f)
        teinte=mix(float3(.060,.078,.073),float3(.78,.84,.91),smoothstep(.33f,.71f,.65f*lumi+.17f*grain.g+.20f*f.uv.y));
    float3 base=mix(dessin*dessin*.60f,teinte*lumi*(.66f+4.4f*lumi),feuille);
    if(f.marque.x>0.f){
        float bande=1.f-smoothstep(.202f,.248f,abs(f.uv.y*f.marque.x-1.10f));
        base=mix(base,float3(.84f,.78f,.62f),bande);
    }
    float2 q=(f.uv-float2(.5f,buisson?.45f:.61f))*float2(2.f,1.92f);
    float relief=saturate(1.f-dot(q,q))*lumi;
    float2 diffusion=diffusionRamure(f.droite,lumi,f.uv.y,v);
    float ombre=eclat(f.p+float3(0,relief*.46f,0),v,ombres,.0012f,diffusion);
    float lat=dot(f.droite,v.soleil.xz)*q.x;
    float incidence=saturate(.43f+.59f*lat+.50f*q.y+.25f*(grain.y-.5f));
    float soleil=saturate(dot(rayon,v.soleil.xyz)/max(d,.0001f));
    float haut=.40f+.60f*f.uv.y;
    float3 ciel=diffus(v)*haut;
    float direct=mix(ombre,incidence*.46f,.28f*feuille)*(.28f+.72f*incidence);
    float transmission=puissance4(puissance4(soleil))*feuille*(.18f+.53f*ombre);
    float3 c=film(base*(.79f+.42f*grain.r)*(ciel+source(v)*(direct+.55f*transmission)));
    if(v.effets.z>.5f){
        float lobe=1.f/(1.f+127.f*(1.f-soleil));
        c+=v.climat.x*float3(1,.659,.32)*lobe*(.13f+.45f*lobe)*(.16f+ombre+.34f*transmission);
    }
    return half4(half3(voile(c,d,v)),msaa?min(1.h,a.a*1.22h):1.h);
}
inline uint entier(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
inline float alea(uint x){return float(entier(x)>>8u)/16777216.f;}
struct Semis {float4 p,d,a,db;};
// Une lame très mince peut couvrir un seul échantillon MSAA. Au centre
// du pixel, hors de la lame, la hauteur et la position seraient extrapolées.
struct Lame {
    float4 pos [[position]];
    float3 p [[centroid_perspective]];
    float2 uv [[centroid_perspective]];
    half3 pigment [[flat]];
};
inline float3 pigmentRive(uint4 coins,float s,float z){
    // Même diagonale AC et même décodage quadratique que dans environnement.
    float4 poids=float4(1.f-max(s,z),max(z-s,0.f),min(s,z),max(s-z,0.f));
    float4 r=float4(coins&255u),g=float4((coins>>8u)&255u),b=float4((coins>>16u)&255u);
    return float3(dot(poids,r*r),dot(poids,g*g),dot(poids,b*b))*(1.f/65025.f);
}
// [[instance_id]] contient baseInstance, adresse absolue du semis dans le circuit.
// La base se referme à 145 m. La pointe et la racine restent fixes.
vertex Lame herbe(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                  device const Semis* donnees [[buffer(1)]],device const uint4* pigments [[buffer(2)]]){
    // Sous-ensemble fixe des 234 lames de chaque semis. Aucune sélection par
    // distance, vitesse ou image. Les lots et leurs identifiants restent entiers.
    if(v.ambiance.x<4.f&&id/3u>=uint(v.ambiance.x*58.5f))return {float4(2,2,2,1),0,0,0};
    Semis t=donnees[inst];
    uint local=inst;
    // En route continue, le décalage ramène la fenêtre à son origine absolue.
    inst+=uint(t.db.w);
    uint j=id/3u+inst*269u;float z=alea(j*3),u=alea(j*3+1),r=alea(j*3+2);
    float3 d=t.d.xyz+u*t.db.xyz;
    float3 p=t.p.xyz+d*(t.p.w+z*4.3f)+u*t.a.xyz;
    float3 pigment=v.gazon.xyz;
    // Le sol FERRO est fait de deux triangles ABC et ACD. Suivre la
    // diagonale AC, au lieu de tendre une surface bilinéaire sur le talus.
    if(t.a.w>0.f){
        float s=(t.d.w+u)/t.a.w;
        p+=t.db.xyz*((4.3f*t.a.w)*(min(s,z)-s*z));
    }
    if(t.a.w>0.f){
        // Dans le reflet de la chaussée, Decor emploie la couleur native.
        uint saison=v.oeil.w==2.f?2u:uint(v.climat.z);
        pigment=pigmentRive(pigments[local*4u+saison],(t.d.w+u)/t.a.w,z);
        // Moyenne de la nappe d’humidité du sol, sans lecture de texture par brin.
        pigment*=1.f-.35f*.79f*v.temps.w*v.gazon.w*(1.f-smoothstep(.48f,.78f,pigment.b));
    }
    float facteur=1.f-smoothstep(42.f,145.f,distance(v.oeil.xyz,p));
    // Seule la largeur suit le fondu. Sinon l'aire varie comme son carré et
    // le brin paraît pousser devant la voiture en deux ou trois images.
    float h=.058f+.197f*r;
    float3 b=float3(.5f-u,0,.5f-z);
    bool sommet=id%3==2;
    p+=sommet?(float3(0,h,0)+b*.42f*h):b*(id%3==0?.034f:-.034f)*facteur;
    p.y-=.019f;
    return {projet(p,v),p,float2(sommet?1.f:0.f,r),half3(pigment)};
}
fragment half4 brin(Lame f [[stage_in]],constant Vue& v [[buffer(0)]],depth2d<float> ombres [[texture(1)]]){
    float d=distance(f.p,v.oeil.xyz),e=eclat(f.p,v,ombres,.00076f);
    // Le tiers inférieur pèse davantage dans le triangle. Après enfouissement
    // de 19 mm, cette rampe conserve en moyenne la radiance du sol sous les brins.
    float fibre=.30f+saturate(f.uv.x)+.46f*f.uv.y;
    float3 c=float3(f.pigment)*fibre*(diffus(v)+source(v)*(saturate(v.soleil.y)*e));
    // Les pointes laissent passer davantage de lumière que les bases.
    // L’effet culmine sur les fibres vues à contre-jour et se confond
    // progressivement avec le sol avant la réduction de largeur à 42 m.
    float pointe=saturate(f.uv.x);
    float incidence=saturate(dot(f.p-v.oeil.xyz,v.soleil.xyz)/max(.001f,d));
    float blond=(.18f+.53f*pointe)*(.55f+.55f*f.uv.y)*(1.f-smoothstep(3.f,42.f,d));
    c+=v.gazon.xyz*blond*(.47f*diffus(v)+(.25f+.42f*puissance4(incidence))*e*source(v));
    return half4(half3(voile(film(c),d,v)),1);
}
inline float3 tourner(float3 p,float3 axe,float angle){
    float c=cos(angle),s=sin(angle);
    return p*c+cross(axe,p)*s+axe*(dot(axe,p)*(1.f-c));
}
// Repère de l’avant-bras de poste-pilotage.js. L’épaule est fixe, la
// main solidaire de la jante et le coude plie vers le bas et l’extérieur.
inline float3x3 avantBras(float3 poignet,float cote){
    const float3 epaule=float3(-.445f,.49f,cote*.24f);
    const float3 pole=float3(0,-1,cote*.22f);
    float3 u=normalize(poignet-epaule);
    float l=min(distance(poignet,epaule),.761f);
    float x=(.40f*.40f-.365f*.365f+l*l)/(2*l);
    float3 w=normalize(pole-dot(pole,u)*u);
    float3 coude=epaule+x*u+sqrt(max(0.f,.40f*.40f-x*x))*w;
    float3 a=normalize(poignet-coude),b=normalize(cross(a,w));
    return float3x3(a,b,cross(a,b));
}
inline float3 monde(float3 p,constant Objet& o){return o.a.xyz*p.x+o.h.xyz*p.y+o.d.xyz*p.z;}
// Coordonnées matière dans la pose de repos, avant rotation du volant,
// des gants et des manches. Pas de perte de précision liée au tour de piste.
struct Carrosserie {float4 pos [[position]];float3 p;float3 n;float2 uv;float4 teinte;float3 repos;};
// Le facteur renvoyé est l'ombre du revers sur le tissu du poignet.
inline float articuler(thread float3& p,thread float3& n,float groupe,constant Objet& o){
    int g=int(groupe);
    // Le même débattement pilote la roue et les points mobiles des bras.
    // Les ancrages sur le châssis restent en place, même dans la silhouette.
    if(g>=15&&g<=18){
        p.y+=o.debattement[g-15]*(2.f*fract(groupe));
        return 1.f;
    }
    if(g>=1&&g<=6||g==10){
        float3 centre,axe;
        float angle;
        if(g<=4){
            bool av=g<=2;
            centre=float3(av?1.35f:-1.02f,av?.345f:.369f,(g%2==1?-1.f:1.f)*(av?.85f:.883f));
            axe=float3(0,0,1);angle=-o.pilote.x*(av?1.f:.345f/.369f);
        }else if(g==6){
            centre=float3(.596,.51599075,.00364001);
            axe=normalize(float3(1.206,-.26300925,.00364001));angle=4.72f*o.pilote.w/13000.f;
        }else{
            centre=float3(.308,.513,0);
            axe=normalize(float3(-.9605,.2783,0));angle=-1.60f*o.pilote.z;
        }
        if(g==10){
            // Pivots anatomiques de poste/gants.js, différents sur chaque main.
            float cote=sign(p.z);
            float3 repos=cote<0?float3(.16909001f,.46249518f,-.14489043f)
                                :float3(.16904799f,.46436655f,.13606098f);
            float3 poignet=repos;
            if(angle!=0.f){
                poignet=centre+tourner(repos-centre,axe,angle);
                float3x3 m=avantBras(poignet,cote)*transpose(avantBras(repos,cote));
                p=poignet+m*(p-repos);n=m*n;
            }
            // Le plan de la doublure tourne avec le gant, tandis que le coude
            // entraîne la manche. Fondu sur les deux derniers cm de toile.
            float3 sortie=tourner(float3(-.812f,-.583f,.033f*cote),axe,angle);
            float3 q=p-poignet;
            // À fond de braquage, le plan frôle l'avant-bras. Limiter la
            // pénombre au voisinage du poignet, entre 4 et 7 cm du pivot.
            float dehors=smoothstep(.0016f,.0049f,dot(q,q));
            return mix(.36f+.64f*smoothstep(.001f,.021f,dot(q,sortie)),1.f,dehors);
        }else{
            p=tourner(p-centre,axe,angle);n=tourner(n,axe,angle);
            if(g<=2){
                p=tourner(p,float3(0,1,0),-o.pilote.y);n=tourner(n,float3(0,1,0),-o.pilote.y);
            }
            p+=centre;
            if(g<=4)p.y+=o.debattement[g-1];
        }
    }
    return 1.f;
}
vertex float4 silhouette(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],
                         device const float4* points [[buffer(1)]],constant Objet& o [[buffer(2)]]){
    float4 q=points[id];
    float3 p=q.xyz,n=0;
    articuler(p,n,q.w,o);
    return projet(o.p.xyz+monde(p,o),v);
}
vertex Carrosserie voiture(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],
                     device const Sommet* donnees [[buffer(1)]],constant Objet& o [[buffer(2)]]){
    Sommet s=donnees[id];
    float3 p=s.p,n=s.n;
    int g=int(s.g);
    float contact=articuler(p,n,s.g,o);
    float3 pos=o.p.xyz+monde(p,o);
    float4 couleur=s.rgba;
    // Le canal w distingue les lentilles allumées des surfaces opaques
    // et des deux glaces. Teinte et émission de STOP_ALLUME dans voiture.js.
    if(g==7&&o.a.w>.5f)couleur=float4(1,.014,.006,2.4);
    bool amortisseur=(g==17||g==18)&&s.mat==17.f&&couleur.r>.25f&&couleur.g<.1f&&couleur.b<.1f;
    if((g==8||amortisseur)&&o.livree.w>0.f)couleur.rgb=o.livree.rgb;
    if(g==11||g==12){
        float k=g==11?-1.f:1.f;
        float3 c=float3(.295f,g==11?.5605f:.557f,g==11?-.335f:.3377f);
        float3 h=float3(-k*sin(.179f),0,cos(.179f));
        float3 haut=float3(cos(.179f)*sin(.12f),cos(.12f),k*sin(.179f)*sin(.12f));
        float2 uv=.5f+float2(dot(p-c,h)/.093f,-dot(p-c,haut)/.056f);
        return {projet(pos,v),pos,monde(n,o),uv,float4(0,0,0,-k-2.f),s.p};
    }
    // Le volant et les mains partagent le groupe 5 et la matière 28,25.
    // Les trois patines de la jante restent sous 0,15 de rouge linéaire.
    bool doublure=g==5&&s.mat==29.125f;
    bool gant=g==5&&s.mat==28.25f&&couleur.r>.19f;
    if(g==10)couleur.rgb*=contact;
    if(doublure)couleur.rgb*=float3(2.15f,2.50f,3.04f);
    // Le signe distingue la tenue sans ajouter d'interpolant par pixel.
    // Deux variantes locales de la laque 16, à mi-chemin entre les
    // recettes FERRO au huitième. La bande conserve la livrée du pilote.
    float mat=g==13?16.0625f:g==14?16.1875f:(gant||doublure||g==10)?-s.mat:s.mat;
    return {projet(pos,v),pos,monde(n,o),float2(mat,p.y),couleur,s.p};
}
// Recettes de FRender.materialLibrary, une ligne par entier et une colonne
// par huitième. La valeur est la clé persistante de textures.js. Zéro indique
// une recette sans finition explicite (le sable relève du terrain seul).
constant uchar recettesFerro[30][8]={
    {0,0,17,31},{0,22,23},{0},{0},{0},{0},{0},{0,18,15,16},{0},{0},
    {0,29,30},{0},{0},{0},{0},{0},{0,0,0,18},{0},{0,34,35,36},{0},
    {0},{0,0,26,0,0,0,0,27},{0,25,10,24},{0,12,14,11,0,32,40,39},
    {0,33,13,38,0,0,46,45},{0,0,0,44,0,0,42,41},{0,28,6,7},
    {0,8,8,9},{0,37},{0,21,19,20}
};
inline uint finitionFerro(float m){
    // Les seizièmes du cockpit (cadrans, moyeu) ont leur propre traitement.
    uint i=uint(clamp(m*8.f,0.f,239.f));
    return float(i)==m*8.f?uint(recettesFerro[i>>3u][i&7u]):0u;
}
fragment half4 matiere(Carrosserie f [[stage_in]],constant Vue& v [[buffer(0)]],constant Objet& o [[buffer(2)]],
                       texture2d<float> bruit [[texture(0)]],depth2d<float> ombres [[texture(1)]],
                       texture2d<float> gauche [[texture(4)]],texture2d<float> droite [[texture(5)]],
                       texture2d<float> fibres [[texture(6)]],sampler filtre [[sampler(1)]]){
    if(o.livree.w>1.f){
        float bord=1.f-abs(dot(normalize(f.n),normalize(v.oeil.xyz-f.p)));
        return half4(half3(mix(float3(.21,.56,.73),float3(.77,.94,1),bord)),half((.10f+bord*.21f)*(o.livree.w-1.f)));
    }
    if(f.teinte.w>1.f){
        // Émission du plastique bombé, jusque dans les reflets. Le boîtier
        // et les espaces entre cabochons gardent leur éclairage normal.
        float3 delta=v.oeil.xyz-f.p;
        float face=saturate(dot(normalize(f.n),normalize(delta)));
        float relief=smoothstep(.001f,.011f,-f.repos.x-1.523f);
        float coeur=relief*relief*face;
        float3 emission=f.teinte.rgb*f.teinte.w*(.34f+.66f*relief)
                       +float3(1.f,.084f,.018f)*coeur;
        return half4(half3(voile(film(emission),length(delta),v)),1.h);
    }
    if(f.teinte.w<0.f){
        float3 image;
        if(v.ambiance.w<.5f){
            float3 r=reflect(normalize(f.p-v.oeil.xyz),normalize(f.n));
            float haut=smoothstep(-.05f,.24f,r.y);
            float3 ciel=mix(float3(.79,.598,.444),float3(.326,.457,.65),haut);
            image=mix(float3(.20,.15,.11),ciel,smoothstep(-.09f,.055f,r.y))*mix(.18f,1.f,v.climat.x);
        }else image=f.teinte.w> -2.f?gauche.sample(bord,f.uv).rgb:droite.sample(bord,f.uv).rgb;
        float2 q=abs(2.f*f.uv-1.f);
        float vignette=1.f-.26f*smoothstep(.76f,1.f,max(q.x,q.y));
        return half4(half3((image*float3(.966,.935,.901)+.014f)*vignette),1);
    }
    float3 n=normalize(f.n);
    float3 delta=v.oeil.xyz-f.p;float d=length(delta);
    float3 vue=delta/max(d,.01f);
    // Restaurer les identifiants discrets après interpolation perspective.
    bool tenue=f.uv.x<0.f;
    float k=round(abs(f.uv.x)*16.f)*.0625f,w=v.temps.w;
    float3 base=f.teinte.rgb;
    bool vernis=k>=15.8f&&k<17.3f,chrome=(k>=1.f&&k<2.f)||k==17.375f;
    bool gomme=k==7.25f||k==7.f,cuir=k>=28.f,bulle=f.teinte.w<.5f&&k==0.f;
    float3 dp=f.p-o.p.xyz;
    float3 local=float3(dot(dp,o.a.xyz),dot(dp,o.h.xyz),dot(dp,o.d.xyz));
    float2 uv=float2(local.z+local.x*.827f,local.y+local.x*.44f);
    if(cuir||chrome||vernis||bulle){
        float3 t=f.repos;
        uv=float2(t.z+.47f*t.x,t.y+.86f*t.x);
    }
    bool roue=gomme&&abs(local.z)>.595f;
    // Le tore du pneu est 7,25. Le matériau 7 est celui du lettrage.
    bool bande=roue&&k==7.25f;
    float retrait=0.f;
    bool planche=k==7.375f&&local.x>.38f;
    bool interne=abs(local.z)<.235f&&local.x<.66f&&local.x>-.76f&&local.y<.69f;
    bool laque=vernis&&k>16.9f&&k<17.3f;
    if(roue){
        // Les coordonnées de la bande restent locales à la gomme. Le groupe
        // animé conserve la rotation et le braquage dans le vertex shader.
        bool avant=local.x>0.f;
        float3 axe=f.repos-float3(avant?1.35f:-1.02f,avant?.345f:.369f,sign(f.repos.z)*(avant?.85f:.883f));
        float angle=atan2(axe.y,axe.x);
        float rayon=length(axe.xy);
        retrait=(avant?.345f:.369f)-rayon;
        bande=bande&&rayon>(avant?.316f:.338f);
        // Le flanc retombe vers la jante. Y poursuivre le développé de la
        // gomme sans écraser chaque goutte sur une ligne à z constant.
        uv=float2(axe.z,angle*(avant?.345f:.369f));
        if(!bande)uv=axe.xy;
    }
    float proche=1.f-smoothstep(1.7f,5.f,d);
    uint couche=finitionFerro(k);
    if(!couche)couche=roue?15u:cuir?(k>=29.f?21u:k==28.25f?37u:19u):
                      chrome?(k==17.375f?23u:k==1.375f||k==1.4375f?31u:22u):vernis?33u:16u;
    float4 grain=motif(fibres,filtre,uv*.86f,couche,d,f.pos.xy,v);
    // La gomme travaille dans les deux directions. Un domaine oblique évite
    // de confondre les lignes du bruit avec des rayures parallèles au moyeu.
    float2 uvRelief=roue?float2(uv.x+.48f*uv.y,uv.y-.48f*uv.x):uv;
    float4 relief=bruit.sample(lin,uvRelief*.119f);
    float3 tangent=normalize(cross(n,abs(n.y)<.8f?float3(0,1,0):float3(0,0,1)));
    float3 bitangent=cross(n,tangent);
    float2 bosselage=(grain.xy-.5f)+(relief.xy-.5f)*.24f;
    if(bande&&o.p.w<.5f)bosselage+=(relief.yz-.5f)*.41f;
    if(tenue){
        // Les plis sont déjà modelés et ombrés à l'export. Le grain garde
        // le cuir mat dans les pores et laisse briller les zones polies.
        base*=.721f+.32f*grain.w+.15f*relief.w;
        bosselage*=k==28.25f?1.12f:.73f;
    }else if(cuir){
        float pli=sin(uv.y*213.f+sin(uv.x*90.f)*2.1f+1.12f*relief.b);
        float creux=puissance5(saturate(pli))*proche;
        bosselage.y+=.57f*creux;
        base*=.648f+.26f*grain.w+.34f*relief.w-.32f*creux;
    }else if(gomme){
        // La gomme neuve reste sombre, même face au soleil. Distinguer le
        // film liquide (spéculaire) de la gomme mouillée (diffuse).
        base*=float3(.84f,.82f,.81f)*(.77f+.26f*grain.z+.20f*relief.y);
        if(roue&&k==7.25f)base*=.84f-.29f*w;
    }
    float micro=cuir?.155f:gomme?(.084f-.043f*w):chrome?.013f:vernis?.012f:.005f;
    n=normalize(n+(bosselage.x*tangent+bosselage.y*bitangent)*micro);
    float e=eclat(f.p,v,ombres,.00035f);
    float incidence=saturate(dot(n,v.soleil.xyz));
    float face=saturate(dot(n,vue)),fresnel=puissance5(1.f-face);
    float3 r=reflect(-vue,n);
    // La voûte, la lisière et le sol se partagent la direction réfléchie.
    // Deux échelles du même bruit font varier la hauteur du couvert en
    // coordonnées monde. Les éclaircies suivent donc la courbure du capot.
    float2 milieu=r.xz*(.048f/(abs(r.y)+.38f))+f.p.xz*.00083f;
    float4 canopee=bruit.sample(lin,milieu);
    float4 detail=bruit.sample(lin,milieu*3.1f);
    float l=saturate(dot(r,v.soleil.xyz));
    float haut=saturate(n.y*.5f+.5f),tranche=carre(1.f-face);
    float midi=smoothstep(.26f,.89f,v.climat.w);
    float3 jour=mix(float3(1,.795,.61),float3(.846,.922,1),midi);
    float cime=.16f+.48f*canopee.r+.18f*(detail.z-.5f);
    float trou=smoothstep(-.075f,.098f,r.y-cime);
    float ouverture=smoothstep(.49f,.815f,.66f*canopee.g+.34f*detail.b);
    float cielVisible=saturate(trou+.77f*ouverture*smoothstep(-.02f,.36f,r.y));
    float3 ciel=mix(float3(.025,.017,.013),float3(.094,.066,.047),smoothstep(-.27f,.10f,r.y));
    ciel+=jour*cielVisible*(.71f+.33f*detail.r);
    // Les reflets du soleil et de l’horizon sont plus étalés sur le métal
    // brossé que sur l’inox poli.
    bool poli=k==1.25f||k==17.375f;
    float rugosite=vernis?.192f-.035f*w:chrome?(poli?.152f:.255f):roue?.388f-.134f*w:cuir?.451f:.39f;
    float a2=puissance4(rugosite);
    float sommet=a2/max(a2+(1.f-l)*.42f,1.e-5f);
    float soleil=puissance8(l);
    float3 pointChaud=source(v)*(.128f*carre(soleil)+carre(sommet)*(vernis?13.6f:chrome?6.7f:roue?2.45f:1.55f));
    float brillant=gomme?.028f:cuir?.012f:.009f;
    float rasant=cuir?.08f:gomme?.20f:.67f;
    if(chrome){
        float brosse=motif(fibres,filtre,float2(uv.x*.041f,uv.y*1.48f),couche,d,f.pos.xy,v).x;
        // Sur le tube poli, élargir le reflet d'autant que la normale
        // varie dans un pixel, en conservant l'énergie du trait (Ferroview).
        float trace=r.y-(poli?.71f:.125f);
        float largeur=poli?.056f:.124f;
        float flou=largeur+min(.36f,.32f*fwidth(trace));
        float rai=largeur*flou/(carre(flou)+carre(trace));
        float3 brossage=jour*(.058f+.49f*smoothstep(-.12f,.46f,r.y));
        ciel=mix(brossage,ciel,poli?.71f:.32f)+jour*rai*((poli?.82f:.36f)+1.08f*ouverture);
        ciel*=.79f+.42f*brosse;
        brillant=interne?.215f:poli?.43f:.31f;
    }else if(k==16.0625f){
        // Écran fumé. Le front de la visière renvoie la piste, sa courbure
        // découvre la lisière et le ciel. La lèvre haute abrite le verre.
        float horizon=r.y-.022f-.073f*(detail.x-.5f);
        float cielClair=smoothstep(.018f,.28f,horizon);
        float refletPiste=1.f/(1.f+carre(21.f*horizon));
        float3 metal=mix(float3(.79,.57,.39),float3(.42,.64,.85),cielClair);
        ciel=(.34f*ciel+metal*(.065f+.24f*refletPiste+.56f*cielVisible))*(
             1.f-.74f*smoothstep(.797f,.816f,f.repos.y));
        brillant=.115f;
        rasant=.85f;
    }else if(vernis){
        // Épaulements de Ferroview. La tôle roulée accroche la lisière
        // latérale, même quand le centre du reflet passe sous l'horizon.
        float pente=abs(dot(n,o.d.xyz));
        float arc=1.f/(1.f+carre((pente-.735f)*8.f));
        float trouee=smoothstep(.52f,.78f,.52f*detail.g+.31f*canopee.g+.17f*detail.b);
        float bord=r.y-(.23f+.14f*dot(r.xz,v.soleil.xz)+.18f*(canopee.g-.5f));
        float eclaircie=1.f/(1.f+carre(bord*(19.f+11.f*w)));
        float verriere=(.28f+2.9f*ouverture)*eclaircie+
                       (.13f+2.12f*ouverture)*puissance4(l)*smoothstep(-.07f,.37f,r.y);
        float retour=arc*(.26f+.74f*tranche)*saturate(n.y*1.7f);
        float flanc=retour*(.35f+1.4f*ouverture+4.8f*trouee);
        ciel+=jour*(verriere+proche*(.83f+1.21f*w)*(flanc+cielVisible*trouee));
        brillant=.041f+.007f*w;
        rasant=.81f;
    }else if(roue){
        float epaule=1.f/(1.f+carre((r.y-.29f)*(6.f+6.f*w)));
        ciel=mix(ciel,jour*(.032f+.18f*haut),.68f-.36f*w);
        ciel+=jour*epaule*haut*(.32f+.68f*ouverture)*(.43f+.76f*w);
        brillant=.024f+.012f*w;
        rasant=.19f+.27f*w;
    }
    ciel*=mix(float3(.13,.21,.38),float3(1),v.climat.x);
    float spec=saturate(brillant+rasant*fresnel);
    // Les trouées éclairent encore le vernis et le métal quand un arbre
    // masque le disque solaire. Garder l'ombre directe sur le point chaud.
    float indirect=(vernis||chrome)?.76f:.54f;
    float3 reflet=spec*(ciel*mix(indirect,1.f,e)+pointChaud*(.042f+.958f*e));
    float ombre=smoothstep(-.041f,.32f,f.uv.y);
    // Le ciel éclaire les dessus, la chaussée renvoie une lumière plus
    // faible sous les pontons. Les chants de métal restent lisibles à l'ombre.
    float3 rebond=float3(.078,.056,.042)*(.31f+.69f*face);
    rebond+=float3(.093,.088,.083)*haut*haut*(1.f-.68f*e);
    float3 c=base*(diffus(v)*(.53f+.41f*n.y)*float3(1.15,.85,.66f)+rebond+source(v)*incidence*e);
    if(vernis){
        float lateral=smoothstep(.31f,.52f,abs(local.z))*(1.f-smoothstep(.34f,.59f,local.y));
        float puits=smoothstep(.11f,.88f,abs(local.x-.165f));
        float abri=1.f-lateral*(.136f+.32f*puits);
        // Le pigment sous la laque ne reçoit que la part transmise. La
        // réflexion spéculaire sera additionnée après cette atténuation.
        // Lumière indirecte sous la mentonnière et le long de la nuque.
        if(k==16.1875f)abri*=.53f+.47f*smoothstep(.636f,.763f,f.repos.y);
        c*=(1.f-spec)*abri*(laque?.91f-.106f*w*proche:.97f);
        reflet*=.52f+.48f*abri;
    }
    c+=reflet;
    if(roue||vernis||chrome){
        float contreJour=puissance4(saturate(dot(v.soleil.xyz,-vue)));
        float bord=contreJour*tranche*(.14f+.86f*haut);
        float eclaircie=puissance5(saturate(.51f+.49f*l))*ouverture*smoothstep(-.13f,.58f,r.y);
        c+=jour*(bord*(roue?.19f:vernis?.084f:.40f)+eclaircie*(.28f+.72f*e)*(roue?.071f:vernis?.092f:.24f))*v.climat.x;
        if(bande&&o.p.w<.5f)c*=.85f+.23f*relief.w+.07f*grain.b;
        if(roue&&k==7.25f&&w>0.f){
            // Le congé entre bande et flanc descend de 74 mm sur les deux essieux.
            // Le reflet suit le ciel et traverse la jonction des deux cartes UV.
            float conge=smoothstep(.002f,.017f,retrait)*(1.f-smoothstep(.039f,.074f,retrait));
            float trouee=1.f/(1.f+carre((r.y-.45f-.09f*(canopee.g-.5f))*5.2f));
            float crete=puissance4(saturate(n.y))*(.022f+.033f*trouee);
            float flanc=conge*smoothstep(.018f,.35f,n.y)*(.055f+.32f*trouee);
            // Le grain reste solidaire de la roue. À grande vitesse le film
            // d’eau laisse voir le reflet large et lisse les détails du grain.
            float patine=1.f+proche*(.41f*(grain.w-.5f)+.51f*(relief.y-.5f))/(1.f+carre(v.axe.w*.064f));
            float3 lumiere=jour*mix(float3(1.f,.72f,.55f),float3(1.f),midi);
            c+=lumiere*(w*v.climat.x*patine*(crete+flanc)*(.59f+.41f*e)*(.61f+.49f*ouverture+.23f*detail.x));
            // Sillon de moulage peu profond au bord de la bande polie.
            c*=1.f-.45f*proche*w/(1.f+carre((retrait-.009f)*600.f));
        }
    }
    if(interne&&cuir){
        // Tissu cousu des manchettes et cuir de la jante. Une lumière
        // rasante accroche les crêtes des plis, le dessous reste à l’ombre.
        float3 t=f.repos;
        float contact=smoothstep(.002f,.031f,abs(length(t.yz-float2(.513f,0))-.122f)+abs(t.x-.308f)*.29f);
        float bord=carre(1.f-face);
        float lin=smoothstep(.038f,.47f,base.r);
        // Seule la toile des manches reçoit la trame tissée. Le grain
        // irrégulier du cuir reste attaché à la main lorsque le pilote tourne.
        float fil=grain.y*.49f+grain.z*.32f+.19f*relief.b;
        if(k>=29.f){
            float2 trame=float2(uv.x+.31f*uv.y,uv.y-.31f*uv.x)*658.f;
            float2 gain=1.f-smoothstep(.26f,.50f,fwidth(trame));
            if(tenue)trame+=.32f*(relief.xy-.5f);
            fil+=.087f*dot(gain,cos(trame*6.2831853f));
        }
        float eclairage=.39f+.76f*saturate(dot(n,o.h.xyz)*.74f+.46f);
        c*=float3(.98f,1.05f,1.09f)*(.66f+.34f*face)*eclairage*(.80f+.40f*fil);
        c*=.54f+.46f*contact;
        float velours=bord*(.09f+.91f*haut)*(.19f+.81f*lin);
        c+=jour*velours*.104f*v.climat.x;
        if(k==28.25f){
            // Le lobe est large sur le cuir clair du gant, réduit sur le
            // bandage sombre du volant et dans la pince entre les doigts.
            float crete=puissance4(saturate(.31f+.69f*r.y));
            float lustre=(tenue?.075f+.925f*lin:.235f+.48f*lin)*(.17f+.83f*haut)*(.21f+.79f*fil);
            float satin=.129f*crete+.35f*puissance4(l)*(.24f+.76f*e)+.085f*bord;
            satin+=cielVisible*(.056f+.114f*bord)*(.47f+.53f*ouverture);
            if(tenue){
                // Éclat chaud sur le sommet des phalanges, atténué dans
                // les creux du cuir et sous la jante.
                satin+=.25f*puissance4(crete)+.36f*puissance8(l)*e;
            }
            // Le contact assombrit les doigts refermés sur la jante.
            // Le cuir de la jante elle-même reste libre de réfléchir le ciel.
            c+=jour*satin*lustre*(tenue?contact:.72f+.28f*contact)*v.climat.x;
        }
        if(k>=29.f&&!tenue){
            float revers=1.f-smoothstep(.138f,.167f,t.x);
            c*=1.f-.61f*exp2(-abs(t.x-.161f)*138.f)*revers;
        }
    }
    if(interne&&chrome&&k!=17.375f&&f.repos.x>.25f&&f.repos.x<.39f){
        // Aluminium tourné du moyeu et branches satinées. Le brossage
        // circulaire est solidaire de la pièce quand le volant pivote.
        // Les stries restent en pose de repos. Calculer le reflet dans
        // le plan incliné du volant déjà braqué, face à la lumière du jour.
        float2 pente=float2(.2783f,.9605f);
        float2 pivot=float2(.308f,.513f);
        float rayon=length(float2(f.repos.z,dot(f.repos.xy-pivot,pente)));
        float2 disque=float2(local.z,dot(local.xy-pivot,pente));
        float2 unit=clamp(disque/max(.001f,rayon),-1.f,1.f);
        float2 soleilLocal=float2(dot(v.soleil.xyz,o.d.xyz),dot(v.soleil.xyz,o.h.xyz));
        float2 direction=normalize(float2(.37f,.66f)+.57f*soleilLocal);
        float lobe=saturate(abs(dot(unit,direction)));
        float stries=motif(fibres,filtre,float2(rayon*1.51f,.5f),31u,d,f.pos.xy,v).r;
        float centre=1.f-smoothstep(.028f,.033f,rayon);
        float contraste=mix(.77f+.24f*unit.y,.52f+.96f*lobe*lobe,centre);
        float reflets=puissance8(lobe)*(.25f+.75f*centre)*(.16f+.84f*haut);
        c=(c*contraste+jour*.175f*reflets*v.climat.x)*(.87f+.26f*stries);
    }
    // Occlusion de la cuve sous le tableau de bord. Le plancher et les
    // flancs ne reçoivent pas la réflexion du ciel à travers la carrosserie.
    if(gomme&&abs(f.repos.z)<.238f&&f.repos.x<1.285f&&f.repos.y<.51f)
        c*=.085f+.66f*smoothstep(.285f,.52f,f.repos.y);
    if(!cuir&&!chrome&&!vernis&&abs(local.z)<.316f&&local.x>-.62f&&local.x<.88f){
        float paroi=smoothstep(.167f,.249f,abs(local.z));
        c*=mix(1.f,.24f+.76f*smoothstep(.421f,.641f,local.y),paroi);
    }
    if(k==18.0625f||planche){
        float teinte=planche?.031f:.038f;
        c=base*teinte*(.58f+.44f*face+.27f*grain.z)+.004f*reflet;
    }else if(k==18.f||k==18.25f){
        // Fonds et chiffres émaillés derrière la lunette.
        c=base*mix(float3(.109,.096,.092),float3(1.31,1.10f,.86f),smoothstep(.085f,.24f,base.r));
        c+=reflet*.11f;
    }
    float perlage=proche;
    if(bande&&o.p.w>.5f){
        // Sculpture de gomme sur le même tore que le pneu. La rainure
        // suit la rotation de la roue et reste filtrée à distance.
        float z=abs(uv.x);
        // Un nombre entier de chevrons évite une discontinuité de phase
        // au raccord des deux extrémités de l'angle polaire.
        float s=uv.y*(local.x>0.f?18.f/(6.2831853f*.345f):20.f/(6.2831853f*.369f))-z*(1.9f+10.f*z);
        float profil=abs(fract(s)-.5f);
        float filtre=min(.32f,.5f*fwidth(s));
        float creux=(1.f-smoothstep(.018f,.049f+filtre,profil))*smoothstep(.006f,.020f,z);
        float dz=min(.03f,fwidth(z)*.5f);
        float gorge=min(z,abs(z-.072f));
        float rigole=1.f-smoothstep(.0022f,.0047f+dz,gorge);
        float rainure=max(rigole,creux);
        if(o.p.w<1.5f)rainure=max(rigole*.87f,creux*smoothstep(.058f,.093f,z));
        if(o.p.w>2.5f){
            float pavage=min(abs(fract(uv.y*13.f+z*2)-.5f),abs(fract(z*24.f)-.5f));
            rainure=max(rigole,1.f-smoothstep(.027f,.084f+filtre,pavage));
        }
        float bord=exp2(-abs(profil-.065f)*70.f)+exp2(-abs(gorge-.006f)*900.f);
        float visible=(1.f-smoothstep(.13f,.29f,filtre))*(1.f-smoothstep(.127f,.151f,z));
        // Seule la lèvre du pavé accroche le ciel. Dans les creux l'eau
        // s'écoule sans perles ponctuelles par-dessus le fond sombre.
        float3 levre=float3(.019f,.014f,.011f)+w*proche*(.17f*c+.009f*jour*haut);
        c=c*(1.f-.88f*rainure*visible)+levre*bord*visible;
        perlage*=1.f-rainure*visible;
    }
    // Le saute-vent transmet davantage de lumière de face. Garder la
    // teinte du bord à incidence rasante et le relief des gouttes.
    float opacite=f.teinte.w;
    if(bulle){
        float bord=1.f-saturate(abs(dot(n,vue)));
        opacite*=.38f+.62f*puissance5(bord);
    }
    if(w>0.f&&proche>0.f&&(vernis||roue||bulle)){
        // Eau fixée à la pièce. La taille apparente régit le poids de la
        // lentille pour ne pas transformer une goutte lointaine en point blanc.
        float2 maille=uv*(roue?62.f:53.f);
        if(vernis){
            // Développer les deux retombées du capot de part et d'autre
            // de l'axe. Une projection oblique unique étire les perles sur
            // l'une des deux joues. Le raccord reste continu au milieu.
            float3 t=f.repos;
            float rive=clamp(4.f*t.z,-1.f,1.f);
            maille=float2(t.x-.27f*t.y,.84f*t.z+.75f*rive*(.64f-t.y))*61.f;
        }
        float2 cellule=floor(maille);
        float4 eau=bruit.sample(lin,(cellule+.5f)/512.f,level(0));
        float rayon=vernis?.087f+.181f*carre(eau.w):.063f+.21f*carre(eau.w);
        float2 q=(fract(maille)-.5f-(eau.xy-.5f)*.439f)/rayon;
        q.x*=1.f+.25f*(1.f-haut);
        float m=dot(q,q);
        float2 pixel=fwidth(maille);
        float resolue=saturate(rayon/max(.001f,max(pixel.x,pixel.y)));
        float intensite=perlage*w*(roue?.74f:.96f)*smoothstep(.42f,.77f,eau.z)*
                        (1.f-smoothstep(.63f,1.08f,m))*resolue;
        if(bulle)opacite=mix(opacite,f.teinte.w,intensite);
        float2 lumiereLocale=float2(dot(v.soleil.xyz,tangent),dot(v.soleil.xyz,bitangent));
        float2 refletEau=q-(float2(.22f,.33f)+.22f*lumiereLocale);
        float2 caustique=q+(float2(.20f,.422f)+.14f*lumiereLocale);
        if(vernis){
            // En sous-bois la perle renvoie la voûte, au soleil sa source
            // directe. Projeter le demi-vecteur dans les axes de la tôle.
            float3 h=vue+mix(o.h.xyz,v.soleil.xyz,e);
            h-=n*dot(n,h);
            float2 decalage=float2(dot(h,o.a.xyz),dot(h,o.d.xyz))*.30f;
            refletEau=q-decalage;
            caustique=q+decalage*1.26f;
        }
        float lentille=puissance8(saturate(1.f-dot(refletEau,refletEau)));
        float bord=puissance5(saturate(1.f-dot(caustique,caustique)));
        float lisere=smoothstep(.57f,.88f,m);
        float3 lumiere=mix(float3(.16f,.21f,.31f),float3(1.35f,1.f,.72f),v.climat.x);
        float eclair=lentille*(.46f+.93f*e);
        if(vernis){
            // Un point vif côté ciel, un ménisque sombre et une caustique
            // qui conserve la teinte de la peinture sous la lentille.
            eclair=carre(lentille)*(.48f+.72f*cielVisible+1.44f*e)+.21f*lentille;
            c=mix(c,c*(.67f-.54f*lisere+.58f*bord)+lumiere*(eclair+.11f*bord),intensite);
        }else c=mix(c,c*(.72f-.49f*lisere)+lumiere*(eclair+bord*.23f+.028f*(1.f-m)),intensite);
    }
    c*=.53f+.47f*ombre;
    c*=mix(float3(.34,.48,.65),float3(1),v.climat.x);
    return half4(half3(voile(film(c),d,v)),half(opacite));
}
vertex Trace contact(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],constant Objet& o [[buffer(2)]]){
    float2 uv=coin[id]*2.f-1.f;
    float3 p=o.p.xyz+o.h.xyz*.016f+o.a.xyz*(uv.x*2.85f+.14f)+o.d.xyz*uv.y*1.61f;
    return {projet(p,v),p,0,uv,float4(exp2(-o.p.w*3.f),0,0,0)};
}
fragment half4 tache(Trace f [[stage_in]]){
    // Occlusion sous la coque et quatre empreintes serrées autour des contacts.
    float2 p=f.uv*float2(2.85f,1.61f)+float2(.14f,0);
    float2 coque=p*float2(.39f,1.16f);
    float fond=1.f-smoothstep(.10f,1.f,dot(coque,coque));
    float2 pneu=(abs(p-float2(.165f,0))-float2(1.185f,.867f))*float2(2.64f,2.77f);
    float roue=1.f-smoothstep(.12f,1.f,dot(pneu,pneu));
    float essieu=exp2(-carre((abs(p.x-.165f)-1.185f)*1.8f))*(1.f-smoothstep(.57f,1.32f,abs(p.y)));
    float a=saturate(.76f*fond+.35f*essieu+.66f*roue);
    return half4(.013h,.009h,.007h,half(.92f*a*f.teinte.x));
}
// Une sortie de banc par instance. Les dimensions, l'intensité et l'âge
// viennent de la simulation, y compris au ralenti et pendant le dernier tour.
struct SortieGaz {float4 base,axe,haut,effet;};
struct Panache {
    float4 pos [[position]];
    float2 metres;
    float4 jet [[flat]],nuage [[flat]],effet [[flat]];
};
vertex Panache echappement(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                           constant SortieGaz* sorties [[buffer(1)]]){
    constant SortieGaz& s=sorties[inst];
    float3 rayon=s.base.xyz-v.oeil.xyz;
    float3 vue=rayon*rsqrt(max(1.e-9f,dot(rayon,rayon)));
    float profondeur=dot(s.axe.xyz,vue);
    float3 direction=s.axe.xyz-profondeur*vue;
    float oblique=length(direction);
    // Dans l'axe du pot, la section du jet reste un disque. En vue de
    // trois quarts, conserver le raccourci de sa longueur et sa profondeur.
    float3 u=oblique>.0001f?direction/oblique:normalize(s.haut.xyz-vue*dot(s.haut.xyz,vue));
    float3 t=cross(u,vue);
    float2 haut=float2(dot(s.haut.xyz,u),dot(s.haut.xyz,t));
    float longueur=s.axe.w*oblique,diametre=max(.001f,s.haut.w);
    float age=clamp(s.effet.z,0.f,.16f),vie=1.f-age/.16f;
    float vapeur=s.effet.y*(.14f+.5f*vie*vie)*vie*vie*saturate(age/.01f);
    float taille=vapeur>0.f?(.2f+1.3f*age)*(.7f+.6f*s.effet.y):0.f;
    float recul=taille>0.f?.06f+6.f*age+.32f*smoothstep(.01f,.075f,age):0.f;
    float2 centre=float2(recul*oblique,0)+haut*(.5f*age);
    float marge=diametre*.96f;
    float2 debut=min(float2(-marge),centre-taille);
    float2 fin=max(float2(longueur+marge,marge),centre+taille);
    float2 xy=mix(debut,fin,coin[id]);
    float z=profondeur*max(s.axe.w,recul)*coin[id].x;
    float3 p=s.base.xyz+u*xy.x+t*xy.y+vue*z;
    return {projet(p,v),xy,float4(longueur,diametre,s.base.w,abs(profondeur)),
            float4(centre,taille,vapeur),s.effet};
}
fragment half4 combustion(Panache f [[stage_in]],texture2d<float> bruit [[texture(0)]]){
    float2 q=f.metres/f.jet.y;
    float longueur=f.jet.x/f.jet.y,face=f.jet.w;
    float age=f.effet.z,graine=f.effet.w;
    // Deux échelles de turbulence entraînées par les gaz. Le pied reste
    // attaché au tube tandis que la pointe s'effiloche et se dédouble.
    float2 flux=q*float2(2.4f,5.6f)-age*float2(43.f,3.f);
    float2 origine=graine*float2(.73f,.37f);
    float4 plis=bruit.sample(lin,origine+flux/512.f)-.5f;
    float4 fil=bruit.sample(lin,origine.yx+(flux*2.7f+plis.xy*1.6f)/512.f)-.5f;
    float x=(q.x+.44f*face)/(longueur+.88f*face+.001f);
    float avance=saturate(x);
    float y=q.y-(.26f*plis.z+.11f*fil.x)*avance;
    float r=abs(y)/(.66f+.34f*smoothstep(0.f,.24f,x));
    float pointe=x+(.32f*plis.r+.17f*fil.y)*avance*avance;
    float entree=smoothstep(-.055f,.074f,x);
    float bord=r*(1.f+.29f*plis.g+.16f*fil.a)+.49f*carre(max(0.f,(pointe-.28f)/.72f));
    float langue=entree*(1.f-smoothstep(.22f,.54f,bord));
    float coeur=entree*(1.f-smoothstep(.07f,.27f,r+.30f*carre((pointe-.25f)/.34f)));
    float voileChaud=exp2(-6.f*q.y*q.y-8.f*carre(x-.39f));
    float puissance=sqrt(saturate(f.jet.z));
    float orange=smoothstep(.18f,.82f,f.effet.x);
    float3 bleu=float3(.16f,.48f,1.f);
    float3 ambre=float3(1.f,.31f+.32f*langue+.14f*plis.x,.046f);
    float3 couleur=mix(bleu,ambre,orange*smoothstep(.015f,.22f,x));
    couleur=mix(couleur,mix(float3(.65f,.91f,1.f),float3(1.f,.97f,.74f),orange),coeur);
    float alpha=puissance*saturate(.76f*langue+.29f*coeur+.23f*voileChaud);
    // La bouffée s'éloigne et refroidit indépendamment de la langue.
    float2 bulle=(f.metres-f.nuage.xy)/max(.001f,f.nuage.z);
    bulle.x*=.77f;
    float distanceBulle=length(bulle)+.16f*plis.w+.09f*fil.z;
    float fumee=f.nuage.w*(1.f-smoothstep(.08f,.57f,distanceBulle));
    float3 braise=mix(float3(1.f,.49f,.12f),float3(.35f,.25f,.19f),smoothstep(.016f,.123f,age));
    // Le mélange matériel attend une couleur non prémultipliée.
    float reste=fumee*(1.f-alpha);
    float opacite=alpha+reste;
    return half4(half3((couleur*alpha+braise*reste)/max(.00001f,opacite)),half(opacite));
}
// Deux faisceaux de gouttelettes et de brume, ancrés aux contacts des pneus arrière.
vertex Trace gerbe(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                   constant Objet* voitures [[buffer(2)]]){
    constant Objet& o=voitures[inst];
    uint n=id/6u,k=n/2u;
    bool brume=k<22u;
    float cote=(n&1u)?1.f:-1.f;
    float2 uv=coin[id%6u]*2.f-1.f;
    uint j=n*7u+uint(o.pilote.y)*1601u;
    float a=alea(j+1),b=alea(j+2),c=alea(j+3),d=alea(j+4);
    float vitesse=o.pilote.x;
    float pression=smoothstep(3.f,34.f,vitesse)*v.temps.w*v.gazon.w;
    float vie=brume?.181f:.075f+.085f*d;
    // Décaler les naissances pour éviter les bouffées simultanées aux deux pneus.
    float phase=brume?(float(k)+alea(j+5))/22.f+alea(uint(o.pilote.y)*2u+(n&1u)):alea(j+5);
    float age=fract(v.temps.z/vie+phase),t=age*vie;
    float recul=t*vitesse*(.46f+.32f*c);
    float ecart=cote*(.883f+.085f*recul)+(a-.5f)*(.32f+recul*.34f);
    float hauteur=.057f+t*(.85f+vitesse*.073f*b)-4.905f*t*t;
    float3 p=o.p.xyz-o.a.xyz*(1.20f+recul)+o.d.xyz*ecart+o.h.xyz*hauteur;
    float dist=distance(p,v.oeil.xyz);
    float alpha=pression*smoothstep(.0f,.10f,age)*(1.f-smoothstep(.46f,1.f,age))*
                smoothstep(1.7f,3.8f,dist)*(1.f-smoothstep(45.f,90.f,dist));
    if(brume){
        float rayon=(.105f+recul*.18f)*(.73f+.44f*d);
        p+=rayon*(v.droit.xyz*uv.x+v.haut.xyz*(uv.y*.73f));
        alpha*=.086f-.041f*age;
    }else{
        float3 jet=-o.a.xyz*(vitesse*.48f)+o.h.xyz*(2.f+b*3.f-9.81f*t)+o.d.xyz*(a-.5f)*4.f;
        float3 trace=jet*.0019f+v.haut.xyz*.0035f;
        float3 transverse=cross(v.axe.xyz,trace);
        float3 coteJet=transverse*rsqrt(max(1.e-9f,dot(transverse,transverse)));
        p+=trace*uv.y+coteJet*uv.x*(.002f+.0017f*b+.00045f*min(12.f,dist));
        alpha*=.58f*(1.f-smoothstep(12.f,36.f,dist));
    }
    float contre=puissance4(saturate(dot(v.soleil.xyz,v.axe.xyz)));
    float brillant=.54f+.26f*b+.27f*contre;
    float3 teinte=mix(float3(.264f,.318f,.476f),float3(1.f,.95f,.867f),v.climat.x);
    return {projet(p,v),p,0,uv,float4(teinte*brillant,alpha)};
}
fragment half4 embruns(Trace f [[stage_in]]){
    float densite=saturate(1.f-dot(f.uv,f.uv));
    return half4(half3(f.teinte.rgb),half(f.teinte.w*densite*densite));
}
vertex Trace averse(uint id [[vertex_id]],constant Vue& v [[buffer(0)]]){
    uint i=id/6;
    float2 uv=coin[id%6];
    float3 p=(float3(alea(i*3),alea(i*3+1),alea(i*3+2))-.5f)*28.f;
    bool neige=(v.cimes.w==2.f||v.climat.z==3.f)&&v.cimes.w!=1.f&&v.cimes.w!=3.f;
    float3 vitesse=float3(2*v.climat.y,neige?-3.2f:-24.f,-.8*v.climat.y);
    p=fract((p-v.oeil.xyz+vitesse*v.temps.z)/28.f+.5f)*28.f-14.f;
    if(neige)p.xz+=.15f*sin(float2(2.1,2.7)*v.temps.z+float(i));
    float distance=length(p);
    float calibre=alea(i+176023u);
    float largeur=(neige?.023f:.002f+.00048f*distance)*(.78f+.52f*calibre);
    float3 q=v.oeil.xyz+p+v.droit.xyz*((uv.x-.5f)*largeur);
    float3 trace=(vitesse-v.axe.xyz*v.axe.w)*(neige?.0014f:.0046f);
    if(neige)trace+=v.haut.xyz*.023f;
    q+=(uv.y-.5f)*trace;
    float4 clip=projet(q,v);
    float incidence=saturate(dot(p,v.soleil.xyz)/max(.001f,distance));
    return {clip,q,0,uv,float4(smoothstep(.57f,3.f,distance)*(1.f-smoothstep(8.f,14.f,distance)),neige?1.f:0.f,calibre,puissance8(incidence))};
}
fragment half4 goutte(Trace f [[stage_in]],constant Vue& v [[buffer(0)]]){
    float2 q=2.f*f.uv-1.f;
    float alpha=f.teinte.y>.5f?1.f-smoothstep(.13f,1.f,dot(q,q)):.65f*(1.f-abs(q.x))*(1.f-abs(q.y));
    float3 couleur=mix(float3(.296,.339,.497),float3(.858,.842,.812),v.climat.x);
    couleur+=float3(.346f,.217f,.083f)*f.teinte.w*v.climat.x;
    alpha*=.63f+.551f*f.teinte.z+.24f*f.teinte.w;
    return half4(half3(couleur),half(alpha*f.teinte.x*v.temps.w*v.gazon.w));
}
// Perles sur la visière. Un petit quadrilatère par goutte, avant les
// instruments, sans recopie de la scène Retina ni texture plein écran.
struct Perle {float4 pos [[position]];float2 uv;float lumiere;float force;};
vertex Perle visiere(uint id [[vertex_id]], constant Vue& v [[buffer(0)]]){
    uint i=id/6*41u+37u;
    float age=v.temps.z*(.33f+.52f*alea(i)) + alea(i+1);
    uint graine=i+uint(floor(age))*7349u;
    float vie=fract(age);
    float2 depart=float2(alea(graine+2),alea(graine+3))*2.f-1.f;
    float taille=alea(graine+4);
    float vent=smoothstep(5.f,71.f,abs(v.axe.w));
    float2 trajet=.13f*vent*depart+float2(.008f*v.climat.y,.078f*vent-.041f);
    float2 p=depart+trajet*vie*vie;
    float2 uv=2.f*coin[id%6]-1.f;
    float rayon=(.0011f+.0069f*taille*taille)*smoothstep(0.f,.06f,vie);
    float2 r=float2(v.temps.y/v.temps.x,1.f+.46f*vent*vie)*rayon;
    float opacite=smoothstep(.0f,.10f,vie)*(1.f-smoothstep(.54f,1.f,vie));
    // Les gouttes au centre sont plus discrètes pour préserver le point de fuite.
    opacite*=.23f+.71f*smoothstep(.2f,.86f,length(p));
    float3 rayonVue=normalize(v.axe.xyz+p.x*v.droit.xyz/v.droit.w+p.y*v.haut.xyz/v.haut.w);
    float lumiere=.29f+.71f*pow(saturate(dot(rayonVue,v.soleil.xyz)),8.f);
    return {float4(p+uv*r,0,1),uv,lumiere*v.climat.x,opacite*v.temps.w*v.gazon.w*v.pluieOptions.x};
}
fragment half4 menisque(Perle f [[stage_in]]){
    float2 p=f.uv;
    float d=dot(p,p);
    float bord=smoothstep(.37f,.89f,d);
    float2 q=p-float2(.20f,.46f);
    float spec=pow(saturate(1.f-dot(q,q)),10.f);
    float reflet=.72f*spec+.21f*(1.f-smoothstep(.0f,.30f,abs(p.y+.55f)));
    float a=(.135f+.41f*bord+.7f*spec)*(1.f-smoothstep(.73f,1.f,d))*f.force;
    float3 c=mix(float3(.053f,.055f,.06f),float3(1.f,.92f,.77f),saturate(reflet*(.66f+1.24f*f.lumiere)));
    return half4(half3(c),half(saturate(a)));
}
struct Glyph {float4 pos [[position]];float2 uv;};
vertex Glyph tableau(uint id [[vertex_id]],constant float4& cadre [[buffer(0)]]){
    float2 uv=coin[id%6];
    return {float4((cadre.xy+uv*cadre.zw)*float2(2,-2)+float2(-1,1),0,1),uv};
}
fragment half4 pixel(Glyph f [[stage_in]],texture2d<half> image [[texture(0)]]){
    return image.sample(bord,f.uv);
}

// Nappes indexées de decor.js et mobilier instancié du registre FERRO.
struct TerrainSommet {packed_float3 p;uint normale,teinte;};
struct PieceSite {float4 p,a,b,c,teinte;};
inline uint coucheSite(float mat,float3 base,float pente){
    float m=round(mat*8.f)*.125f;
    if((m>=25.f&&m<=25.25f)||m==8.f){
        // Poids de terrain de FERRO (renderer.js, groundLibrary). Garder la
        // couche dominante pour une seule lecture de microrelief par pixel.
        float sombre=min(base.r,min(base.g,base.b));
        float chroma=max(base.r,max(base.g,base.b))-sombre;
        float neige=smoothstep(.58f,.84f,sombre)*(1.f-smoothstep(.045f,.18f,chroma));
        float prairie=saturate((base.g-max(.90f*base.r,1.10f*base.b))/max(base.g,.04f)*2.7f)*(1.f-neige);
        float sable=smoothstep(.30f,.46f,dot(base,float3(.299,.587,.114)))*
                    smoothstep(.06f,.18f,base.r-base.b)*(1.f-prairie)*(1.f-neige);
        float terre=max(0.f,1.f-neige-prairie-sable);
        if(pente<.70f-.18f*neige)return 2u;
        if((1.f-neige)*(1.f-smoothstep(.82f,.95f,pente))*.9f>.5f)return 4u;
        if(neige>max(terre,max(sable,prairie)))return 5u;
        if(prairie>max(terre,sable))return 3u;
        return sable>terre?0u:1u;
    }
    uint couche=finitionFerro(m);
    if(couche)return couche;
    if(m>=21.f&&m<28.f){
        constexpr uint familles[7]={43,24,2,33,3,6,8};
        return familles[uint(m)-21u];
    }
    if(m>=18.f&&m<19.f)return 35u;
    if(m>=10.f&&m<11.f)return 29u;
    if(m>=7.f&&m<8.f)return 16u;
    if(m>=16.f&&m<18.f)return 33u;
    return m==9.f?2u:m==11.f?8u:m==3.f?5u:m>=14.f?4u:24u;
}
vertex Trace environnement(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                           device const TerrainSommet* sommets [[buffer(1)]],device const PieceSite* poses [[buffer(2)]],
                           constant uint& programme [[buffer(3)]],device const uint* palette [[buffer(4)]]){
    TerrainSommet t=sommets[id];
    uint type=programme&255u;
    uint u=t.normale,x=(programme&256u)?palette[id]:t.teinte;
    float3 n=float3(int3(u<<22u,u<<12u,u<<2u)>>22)/511.f;
    float3 col=float3(uint3(x,x>>8u,x>>16u)&255u)/255.f;
    float4 teinte=float4(col*col,float(x>>24u)*.125f);
    float3 p=t.p;
    float flags=0;
    if(type>=4u){
        // Le prototype de fougère et sa couronne sont marqués par decor.cjs.
        if(type==4u&&x==1u&&(v.climat.z==3.f||v.ambiance.x<1.5f))
            return {float4(0,0,-1,1),p,n,float2(0),teinte};
        PieceSite o=poses[inst];
        teinte=o.teinte;
        if(type>=5u&&type<=7u){
            uint t=x&255u,os=x>>8u;
            float k=fract(dot(o.p.xz,float2(.1073f,.1457f)));
            if(t==0u)teinte.xyz=mix(float3(.138,.067,.039),float3(.71,.406,.244),k);
            else if(t==2u)teinte.xyz=mix(float3(.024,.033,.051),float3(.132,.118,.089),k);
            else if(t==3u)teinte.xyz=float3(.034,.031,.029);
            else if(t!=1u)teinte.xyz=mix(float3(.024,.018,.012),float3(.135,.071,.028),k);
            // Un angle par spectateur et par bras. Le geste est identique
            // sur ses deux maillages, sa silhouette d'ombre et son reflet.
            float humeur=fract(dot(o.p.xz,float2(.6137f,.3912f)));
            if(os==1u){
                float phase=sin(6.283f*humeur+(1.24f+.66f*k)*v.temps.z);
                p.x+=.018f*phase;
                p.y+=.009f*phase;
            }else if(os==2u||os==3u||os==18u||os==19u){
                float elan=fract(humeur+float(os&1u)*.43f);
                if(elan>.74f){
                    bool assis=teinte.w>18.06f;
                    float epaule=assis?.497f:1.46f;
                    float appel=sin(elan*28.f+(1.3f+2.f*humeur)*v.temps.z);
                    float lever=smoothstep(.72f,.96f,elan)*(.66f+.34f*appel)*(assis?1.38f:2.61f);
                    lever*=1.f-smoothstep(epaule-.056f,epaule+.025f,p.y);
                    float s=sin(lever),c=cos(lever);
                    float2x2 pivot=float2x2(float2(c,-s),float2(s,c));
                    float2 origine=float2(epaule,0);
                    p.yz=origine+pivot*(p.yz-origine);
                    n.yz=pivot*n.yz;
                }
            }
            // Les tissus s'assombrissent et la lumière du ciel atteint
            // davantage les épaules que les pieds à l'ombre des sièges.
            float taille=teinte.w>18.06f?p.y+.963f:p.y;
            if(t==1u||t==2u)teinte.xyz*=1.f-.21f*v.temps.w;
            teinte.xyz*=.51f+.49f*smoothstep(.51f,1.66f,taille);
            // TEINTE de public.js. L'indice de pose assise a servi au pivot.
            teinte.w=t==1u?35.f:t==2u?34.f:t==3u?37.f:0.f;
        }
        p=o.p.xyz+o.a.xyz*p.x+o.b.xyz*p.y+o.c.xyz*p.z;
        n=o.a.xyz*(o.a.w*n.x)+o.b.xyz*(o.b.w*n.y)+o.c.xyz*(o.c.w*n.z);
        flags=o.p.w;
    }
    return {projet(p,v),p,n,float2(float(type),flags),teinte};
}
inline half4 vivant(Trace f,constant Vue& v,float3 base,float3 soleil,float3 vue,float3 n,
                    float d,texture2d<float> fibres,sampler filtre){
    uint couche=f.uv.x==8.f?36u:uint(round(f.teinte.w));
    if(couche){
        float grain=motif(fibres,filtre,f.p.xy*.51f+f.p.z*.31f,couche,d,f.pos.xy,v).y;
        base*=.876f+.248f*grain;
    }
    float3 c=base*(diffus(v)*(.67f+.25f*n.y)+soleil*.69f*saturate(.07f+.93f*dot(n,v.soleil.xyz)));
    float bord=1.f-saturate(dot(n,vue));
    c+=soleil*(.012f+.024f*v.temps.w)*(bord*bord*bord)*saturate(dot(n,v.soleil.xyz));
    return half4(half3(voile(film(c),d,v)),1);
}
inline void phares(thread float3& base,thread float3& soleil,float d,float3 vue,constant Vue& v){
    if(v.climat.x<1.f&&v.oeil.w==0.f){
        float portee=1.f-smoothstep(8.f,112.f,d);
        float halo=smoothstep(.72f,.98f,-dot(vue,v.axe.xyz))*portee;
        soleil+=float3(1.48f,1.24f,.89f)*halo*(1.f-v.climat.x);
        base+=float3(.091f,.081f,.067f)*halo*(1.f-v.climat.x);
    }
}
// Le fondu tramé ne concerne que les animaux. La passe de terrain opaque
// conserve le rejet anticipé des fragments occultés, même sous la pluie.
fragment half4 animal(Trace f [[stage_in]],constant Vue& v [[buffer(0)]],depth2d<float> ombres [[texture(1)]],
                      texture2d<float> fibres [[texture(6)]],sampler filtre [[sampler(1)]]){
    float seuil=fract(52.982f*fract(dot(floor(f.pos.xy),float2(.06711056f,.00583715f))));
    if(f.uv.y<=seuil)discard_fragment();
    float3 delta=v.oeil.xyz-f.p;
    float d=length(delta);
    float3 vue=delta/max(d,.01f),n=normalize(f.n);
    float3 base=f.teinte.rgb;
    if(abs(f.teinte.w-7.f)<.01f){
        float nuit=1.f-v.climat.x*smoothstep(.1f,.45f,v.climat.w);
        float3 lueur=float3(.783f,1.f,.154f)*(.18f+1.68f*nuit);
        return half4(half3(voile(film(base*.09f+lueur),d,v)),1);
    }
    float3 soleil=source(v)*eclat(f.p,v,ombres,.00076f);
    phares(base,soleil,d,vue,v);
    return vivant(f,v,base,soleil,vue,n,d,fibres,filtre);
}
fragment half4 paysage(Trace f [[stage_in]],constant Vue& v [[buffer(0)]],texture2d<float> bruit [[texture(0)]],
                       depth2d<float> ombres [[texture(1)]],texture2d<float> reflet [[texture(2)]],
                       texture2d<float> fibres [[texture(6)]],sampler filtre [[sampler(1)]]){
    float3 delta=v.oeil.xyz-f.p;
    float d=length(delta);
    // Les nappes de terrain ordinaires sortent par lots à partir de
    // 622 m (Decor::afficher). Au bord de ces lots la couleur doit déjà
    // être celle du rayon correspondant du panorama. Ne jamais modifier
    // la géométrie, la chaussée, les objets, les rives ou les plans d’eau.
    bool terrain=f.uv.x==0.f;
    if(terrain&&d>=612.f)return panorama(f.pos.xy,v,bruit);
    float3 vue=delta/max(d,.01f),n=normalize(f.n);
    float3 base=f.teinte.rgb;
    float e=eclat(f.p,v,ombres,.00076f);
    float3 soleil=source(v)*e;
    phares(base,soleil,d,vue,v);
    if(f.uv.x>=5.f)return vivant(f,v,base,soleil,vue,n,d,fibres,filtre);
    if(f.uv.x==2.f){
        // Eau libre et banquise du Baïkal. À vent nul, une pluie même
        // légère entretient les rides courtes, jamais la houle entière.
        bool gele=v.cimes.w==2.f&&v.climat.z==3.f;
        float vent=gele?0.f:min(2.6f,v.climat.y);
        float2 houle=bruit.sample(lin,f.p.xz*float2(.004,.012)+v.temps.z*vent*float2(.001,.0012)).rg;
        float2 onde=bruit.sample(lin,f.p.xz*float2(.022,.038)-v.temps.z*(vent+.6f*v.temps.w)*float2(.001,.0005)).ba;
        float2 pente=(houle-.5f)*(.025f+.123f*vent)+(onde-.5f)*(.017f+.04f*vent+.068f*v.temps.w);
        if(gele){base=mix(float3(.092,.20,.235),float3(.74,.867,.91),smoothstep(.31f,.68f,houle.x));pente*=.14f;}
        n=normalize(float3(pente.x,1,pente.y));
        float angle=saturate(dot(n,vue)),fresnel=.055f+.89f*pow(1.f-angle,5.f);
        float3 r=reflect(-vue,n);
        float3 ciel=mix(float3(.8,.675,.53),float3(.174,.3,.44),saturate(r.y*2));
        ciel=mix(ciel,float3(.285,.318,.377),.67f*v.temps.w);
        float reflet=pow(saturate(dot(r,v.soleil.xyz)),340.f);
        float3 c=mix(base*(diffus(v)+soleil*.13f),ciel*mix(.039f,1.f,v.climat.x),fresnel)+reflet*soleil;
        return half4(half3(voile(film(c),d,v)),1);
    }
    float2 uv=f.p.xz+f.p.y*float2(.84f,.53f);
    bool route=f.uv.x==1.f&&(abs(f.teinte.w-21.125f)<.12f||abs(f.teinte.w-14.25f)<.12f);
    if(route){
        // Les nuances de gomme et les reprises du revêtement viennent
        // du ruban de FERRO, sur la chaussée et sur la voie des stands.
        float4 grain=motif(fibres,filtre,f.p.xz*.26f,43u,d,f.pos.xy,v);
        float4 zones=bruit.sample(lin,f.p.xz*.0026f);
        float4 granulats=motif(fibres,filtre,f.p.xz*.032f,4u,d,f.pos.xy,v);
        float dehors=v.gazon.w;
        float3 galerie=float3(.43,.334,.227)*(.79f+.21f*cos((f.p.x+f.p.z)*.36f));
        base*=.27f+.88f*grain.r+.54f*granulats.b;
        float3 naturel=base*(diffus(v)+soleil*saturate(dot(n,v.soleil.xyz)));
        if(v.temps.w<1.f)naturel=enrobeSec(naturel,n,vue,e,grain,granulats,v);
        float3 c=film(mix(base*galerie,naturel,dehors));
        if(v.temps.w>0.f&&dehors>0.f)c=filmEau(c,f.pos.xy,n,vue,e,v.temps.w*dehors,grain,zones,granulats,reflet,v);
        return half4(half3(voile(c,d,v)),alphaEau(v.temps.w>0.f&&dehors>0.f,v));
    }
    uint couche=coucheSite(f.teinte.w,f.teinte.rgb,n.y);
    float4 grain=motif(fibres,filtre,uv*.142f,couche,d,f.pos.xy,v);
    float4 nappe=bruit.sample(lin,uv*.0021f);
    float k=f.uv.x==4.f?.18f:.52f;
    base*=1.f+k*(grain.g+.84f*nappe.x-.92f);
    bool roche=couche==2u||couche==14u;
    bool terre=f.uv.x<2.f&&(couche<=5u||couche>=44u);
    if(roche||terre){
        float relie=roche?.32f:.177f;
        float3 pente=float3(grain.x+nappe.y-1.f,grain.z-.5f,grain.y+nappe.x-1.f);
        n=normalize(n+relie*pente);
        float humide=v.temps.w*v.gazon.w*(.58f+.42f*nappe.y);
        float blancheur=smoothstep(.48f,.78f,base.b);
        base*=1.f-.35f*humide*(1.f-blancheur);
        if(roche){
            float ligne=f.p.y*.71f+.085f*f.p.x+.26f*nappe.g;
            float veine=abs(fract(ligne)-.5f);
            base*=1.f-.32f*(1.f-smoothstep(.003f,.075f+fwidth(ligne),veine));
        }
    }
    float3 lumiere=diffus(v)*(.68f+.32f*saturate(n.y))+soleil*saturate(dot(n,v.soleil.xyz));
    if(f.uv.y>2.5f)lumiere=float3(.34f,.286f,.207f)*(.9f+.25f*n.y);
    float3 c=base*lumiere;
    if(f.uv.x==4.f&&(couche==17u||couche==22u||couche==23u||couche==31u)){
        float metal=pow(saturate(dot(reflect(-vue,n),v.soleil.xyz)),45.f);
        float face=saturate(dot(n,vue));
        float fresnel=(1.f-face)*(1.f-face);
        float patine=.82f+.36f*grain.r;
        c+=soleil*metal*(.38f+.21f*v.temps.w)*patine+diffus(v)*(.33f*smoothstep(.69f,.95f,n.y)+.16f*fresnel);
    }
    if(f.uv.y==2.f||f.uv.y==4.f)c+=2.9f*base;
    bool mouille=f.uv.x==1.f&&n.y>.72f&&v.temps.w*v.gazon.w>0.f&&
                 (couche==43u||couche==24u||couche==25u||couche==26u);
    float3 resultat=film(c);
    if(mouille)resultat=filmEau(resultat,f.pos.xy,n,vue,e,v.temps.w*v.gazon.w*.55f,grain,nappe,grain,reflet,v);
    if(terrain&&d>294.f){
        float3 lointain=float3(panorama(f.pos.xy,v,bruit).rgb);
        float fondu=smoothstep(294.f,612.f,d);
        return half4(half3(mix(voile(resultat,d,v),lointain,fondu)),1);
    }
    return half4(half3(voile(resultat,d,v)),alphaEau(mouille,v));
}

struct Empreinte {float4 a,b,d0,d1;};
vertex Trace empreinte(uint id [[vertex_id]],uint inst [[instance_id]],
                      constant Vue& v [[buffer(0)]],constant Empreinte* traces [[buffer(1)]]){
    Empreinte m=traces[inst];float2 uv=coin[id%6];
    float3 axe=mix(m.d0.xyz,m.d1.xyz,uv.y);
    float3 p=mix(m.a.xyz,m.b.xyz,uv.y)+axe*((id>=6?.883f:-.883f)+(uv.x-.5f)*.295f);
    float trace=m.b.w*(1.f-smoothstep(8.f,24.f,v.temps.z-m.a.w));
    return {projet(p,v),p,0,uv,float4(trace,0,0,0)};
}
fragment half4 caoutchouc(Trace f [[stage_in]],texture2d<float> bruit [[texture(0)]]){
    float k=1.f-smoothstep(.33f,.5f,abs(f.uv.x-.5f));
    float grain=bruit.sample(lin,f.p.xz*.19f).y;
    return half4(.037h,.029h,.018h,half(saturate(f.teinte.x)*k*(.21f+.36f*grain)));
}
