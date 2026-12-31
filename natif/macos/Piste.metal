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
// Le même, sous son nom HLSL, pour les fonctions qui reçoivent leur filtre :
// generer.cjs ne traduit « lin » que dans un appel .sample.
constexpr sampler sRepet(address::repeat,filter::linear,mip_filter::linear);
constexpr sampler bord(address::clamp_to_edge,filter::linear,mip_filter::linear);
constexpr sampler comparaison(address::clamp_to_edge,filter::linear,compare_func::less_equal);
constexpr sampler profondeurBrute(address::clamp_to_edge,filter::nearest);

// Indices utilisateur de src/textures.js, avant la permutation interne des couches WebGPU.
// La taille du motif modifie sa période en mètres. Les deux biais et le plafond du
// niveau de détail laissent le matériel choisir l'ellipse du filtrage anisotrope.
inline float finesse(float4 reglage,float d,float2 pixel,constant Vue& v){
    float lod=mix(reglage.y,reglage.z,smoothstep(v.distances.x,v.distances.y,d));
    if(v.pluieOptions.w>.5f&&v.oeil.w==0.f){
        float2 excentricite=2.f*pixel/v.temps.xy-1.f;
        lod+=.67f*smoothstep(.22f,1.31f,dot(excentricite,excentricite));
    }
    return lod;
}
inline float4 motif(texture2d<float> fibres,sampler filtre,float2 uv,uint couche,float d,float2 pixel,constant Vue& v){
    if(v.effets.w<.5f)return float4(.5f);
    float4 reglage=v.matieres[couche];
    return fibres.sample(filtre,uv/max(.25f,reglage.x),bias(finesse(reglage,d,pixel,v)),min_lod_clamp(reglage.w));
}
// Pendant la pose, la route file sous la voiture. Allonger l'ellipse du filtre
// anisotrope dans le sens du déplacement donne le filé du bitume, sans passe
// supplémentaire, et le grain ne change plus au hasard d'une image à l'autre.
// « lectures » borne cet allongement : le carré du filtre s'élargit au-delà.
// L'appelant de motifPente fournit les dérivées de « uv », prises hors de toute
// branche : il peut alors choisir sa projection selon la pente.
inline float4 motifPente(texture2d<float> fibres,sampler filtre,float2 uv,float2 uvX,float2 uvY,float2 pose,float lectures,uint couche,float d,float2 pixel,constant Vue& v){
    if(v.effets.w<.5f)return float4(.5f);
    float4 reglage=v.matieres[couche];
    float echelle=1.f/max(.25f,reglage.x);
    float ouverture=echelle*exp2(finesse(reglage,d,pixel,v));
    float2 dx=uvX*ouverture,dy=uvY*ouverture;
    pose*=echelle;
    float ax=dot(dx,pose),ay=dot(dy,pose);
    if(abs(ax)>abs(ay))dx+=ax<0.f?-pose:pose;
    else dy+=ay<0.f?-pose:pose;
    float fin=max(exp2(reglage.w)/v.distances.w,length(pose)/lectures);
    dx*=max(1.f,fin/max(1e-6f,length(dx)));dy*=max(1.f,fin/max(1e-6f,length(dy)));
    return fibres.sample(filtre,uv*echelle,gradient2d(dx,dy));
}
// À l'arrêt, dans les glaces et dans le reflet, la pose ne dépasse pas le pixel :
// les dérivées du matériel suffisent et coûtent moins.
inline float4 motifFile(texture2d<float> fibres,sampler filtre,float2 uv,float2 pose,float lectures,uint couche,float d,float2 pixel,constant Vue& v){
    // Une seule sortie, définie dès l'entrée : FXC signale X4000 sinon.
    float4 lu=float4(.5f);
    if(abs(v.axe.w)<1.f||v.oeil.w!=0.f)lu=motif(fibres,filtre,uv,couche,d,pixel,v);
    else lu=motifPente(fibres,filtre,uv,dfdx(uv),dfdy(uv),pose,lectures,couche,d,pixel,v);
    return lu;
}
// Lectures utiles au grain fin. Ses traînées se voient jusqu'à 60 km/h ; plus
// vite, la pose en fait la moyenne et quatre lectures donnent la même image.
inline float lecturesGrain(constant Vue& v){return clamp(133.f/max(1.f,abs(v.axe.w)),4.f,8.f);}
// Un code porté par les trois sommets peut revenir de l'interpolation à un
// arrondi près : Direct3D ne promet pas 1 pour 1, 1 et 1. Le comparer par « == »
// semait des points sombres sur la chaussée dans le rendu logiciel de Windows.
inline bool est(float code,float valeur){return abs(code-valeur)<.01f;}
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
// Les quatre texels autour de uv et leurs poids bilinéaires. La lecture est
// calée au centre du groupe : son arrondi ne dépend plus du pixel.
inline float4 quatreTexels(float2 uv,float pixel,depth2d<float> ombres,thread float4& poids){
    float2 q=uv/pixel-.5f,t=fract(q);
    poids=float4((1.f-t.x)*t.y,t.x*t.y,t.x*(1.f-t.y),(1.f-t.x)*(1.f-t.y));
    return ombres.gather(profondeurBrute,(floor(q)+1.f)*pixel);
}
// tole : pièce de voiture, dont les faces planes passent tout près du soleil.
inline float eclat(float3 p,constant Vue& v,depth2d<float> ombres,float biais=.0004f,
                   float2 diffusion=float2(0),float3 normale=float3(0),bool tole=false,float lointain=-1.f){
    if(v.effets.x<.5f)return 1.f;
    // Une face que le soleil rase change de profondeur plus vite, d'un texel
    // à l'autre, que le biais constant : elle s'ombrait elle-même, en dents de
    // scie sur les murs et en raies sur les pontons. Les quatre lectures du
    // filtre portent à 2,9 texels. Décaler le récepteur le long de sa normale
    // de ce que le biais ne couvre pas, sans dépasser 10 cm.
    float pixel=1.f/float(ombres.get_width());
    float incidence=dot(normale,v.soleil.xyz);
    p+=normale*clamp(5.8f*pixel/length(v.ombreX.xyz)*sqrt(saturate(1.f-incidence*incidence))-
                    240.f*biais*incidence,0.f,.10f);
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
    // Une cime reçoit hors de la carte la part estimée par feuilles(). Avec le
    // seul fond, sombre au loin, elle s'éclairait en approchant et la bande de
    // transition avançait avec la voiture.
    if(lointain>=0.f)fond=mix(lointain,diffusion.x,diffusion.y);
    if(part==0.f)return fond;
    float2 uv=q.xy*float2(.5f,-.5f)+.5f;
    float z=q.z-biais;
    if(v.effets.x<1.5f)return mix(fond,mix(ombres.sample_compare(comparaison,uv,z),
                                              diffusion.x,diffusion.y),part);
    // PCSS directionnel. La profondeur est orthographique sur 240 m. Le rayon
    // apparent du soleil vaut 0,00465 rad. Le repère inclut l'éventuel partage
    // de la carte. Les quatre profondeurs du voisinage ne coûtent qu'un gather.
    float pas=.40f*pixel;
    if(v.effets.x>2.5f){
        // Pondérer les quatre texels comme un filtrage bilinéaire : la largeur
        // de la pénombre varie sans saut d'un texel à l'autre. Sans obstacle
        // dans ce carré, garder une pénombre moyenne. Une trouée du feuillage
        // ne dessine plus de rectangle net au milieu d'une ombre douce.
        float4 poids=0.f;
        float4 espace=max(z-quatreTexels(uv,pixel,ombres,poids),0.f);
        float4 obstacles=smoothstep(.00017f,.0015f,espace)*poids;
        float couverture=dot(obstacles,float4(1.f));
        float distanceMetres=240.f*dot(espace,obstacles)/max(.001f,couverture);
        float rayon=distanceMetres*.00465f*.5f*length(v.ombreX.xyz);
        pas+=mix(.55f*pixel,min(1.05f*pixel,.45f*rayon),couverture);
    }
    if(tole&&incidence>0.f&&incidence<.34f){
        // Sur une tôle que le soleil frôle, un texel couvre jusqu'à trois
        // décimètres : des comparaisons franches y découpent des dents. Les
        // fondre sur la profondeur que le texel recouvre, en partant de rien
        // à 20 degrés.
        float metres=2.f*pixel/length(v.ombreX.xyz);
        float fondu=min(.30f,metres*(sqrt(1.f-incidence*incidence)/incidence-2.766f));
        float raideur=240.f/max(.002f,fondu);
        float4 p0=0.f,p1=0.f,p2=0.f,p3=0.f;
        float4 d0=quatreTexels(uv+float2(-2,1)*pas,pixel,ombres,p0);
        float4 d1=quatreTexels(uv+float2(1,2)*pas,pixel,ombres,p1);
        float4 d2=quatreTexels(uv+float2(2,-1)*pas,pixel,ombres,p2);
        float4 d3=quatreTexels(uv+float2(-1,-2)*pas,pixel,ombres,p3);
        float s=.25f*(dot(p0,saturate((d0-z)*raideur+1.f))+dot(p1,saturate((d1-z)*raideur+1.f))
                     +dot(p2,saturate((d2-z)*raideur+1.f))+dot(p3,saturate((d3-z)*raideur+1.f)));
        return mix(fond,mix(s,diffusion.x,diffusion.y),part);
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
// Air brûlant de l'été au ras du bitume : au loin, la chaussée tremble et
// renvoie le ciel, flaque qui recule devant la voiture. Rend la brume à
// ajouter, en mètres.
inline float mirage(float2 pixel,float rasant,float d,constant Vue& v){
    if(v.climat.z!=1.f||v.temps.w>=.1f)return 0.f;
    float2 e=pixel*(720.f/v.temps.y);
    float frisson=sin(.83f*e.y-7.3f*v.temps.z+2.f*sin(.047f*e.x+1.9f*v.temps.z))*sin(.083f*e.x+3.1f*v.temps.z+.19f*e.y);
    float force=v.climat.x*(1.f-10.f*v.temps.w)*(.55f+.45f*smoothstep(.25f,.8f,v.climat.w))*smoothstep(22.f,70.f,d);
    return 900.f*force*(1.f-smoothstep(.012f,.040f,rasant+.009f*frisson));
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
// Aurore boréale du circuit islandais (cimes.w vaut 5), comme src/aurores.js :
// la nuit seulement, presque effacée sous la pluie, la neige ou les nuages.
inline float forceAurore(constant Vue& v){
    if(v.cimes.w!=5.f||v.gazon.w<=0.f)return 0.f;
    float nuit=smoothstep(.48f,.93f,saturate(1.f-v.climat.x)),w=saturate(v.temps.w);
    float f=v.gazon.w*nuit*(1.f-.88f*w)*(1.f-smoothstep(.18f,.94f,w));
    return f<.012f?0.f:f;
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
        float fa=forceAurore(v);
        if(fa>0.f){
            float2 a=r.xz*rsqrt(max(1e-6f,dot(r.xz,r.xz)));
            float lod=max(0.f,log2(max(.01f,pas*512.f))),t=v.temps.z;
            float3 aurore=float3(0);
            for(int i=0;i<3;++i){
                float ph=float(i)*2.17f+.5f,sway=sin(t*.023f+ph);
                float ang=float(i)*2.0943951f+.35f+.022f*sway;
                float2 dir=float2(cos(ang),sin(ang));
                float c=dot(a,dir);
                if(c<=.18f)continue;
                float s=dot(a,float2(-dir.y,dir.x));
                float4 n1=bruit.sample(lin,float2(s*.16f+.17f*float(i)+t*.0008f,.25f*float(i)),level(max(0.f,lod-2.6f)));
                float4 n2=bruit.sample(lin,float2(s*.95f+.31f*float(i)-t*.0014f,.63f*float(i)+.025f*r.y),level(lod));
                float y0=.172f+.024f*float(i)+.008f*sin(t*.029f+ph)+.026f*sin(s*3.6f+ph+t*.019f)+.036f*(n1.x-.5f);
                float h=(r.y-y0)/((.14f+.025f*n1.y)*(1.f+.045f*sin(t*.037f+ph)));
                if(h<=0.f||h>=1.f)continue;
                float bord=smoothstep(0.f,max(.024f,9.f*pas),h);
                float haut=exp(-2.1f*h)*(1.f-smoothstep(.48f,1.f,h));
                float ray=mix(1.f,.28f+.72f*smoothstep(.12f,.88f,.62f*n2.r+.38f*n1.z),.42f+.50f*smoothstep(.02f,.40f,h));
                float bout=smoothstep(.18f,.62f,c)*(.42f+.58f*smoothstep(.12f,.88f,n1.w));
                float pulse=(.88f+.12f*sin(t*.081f+ph))*(1.f-float(i)*.1f);
                float3 col=mix(float3(.04,.96,.24),float3(.04,.62,.76),smoothstep(.10f,.46f,h));
                col=mix(col,float3(.46,.14,.74),smoothstep(.46f,.86f,h));
                aurore+=col*(bord*haut*ray*bout*pulse*.18f);
            }
            couleur+=aurore*(fa*(1.f-.92f*densite))/nuit;
        }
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
    // Au loin, la perspective tasse les nappes en lignes. Elles s'y fondent.
    float proche=smoothstep(.015f,.15f,vue.y);
    zones=mix(float4(.5f),zones,proche);
    float flaque=smoothstep(.41f,.66f,.74f*zones.y+.17f*granulats.z+.09f*grain.z);
    float2 pente=(grain.xy-.5f)*(.011f-.007f*flaque)+(zones.xy-.5f)*.010f+
                 (granulats.zw-.5f)*(.013f-.007f*flaque);
    float3 micro=normalize(n+float3(pente.x,0,pente.y)*5.f);
    float incidence=saturate(dot(micro,vue));
    float fresnel=.073f+.81f*puissance5(1.f-incidence);
    float rugosite=mouille*(.39f+.61f*smoothstep(.21f,.76f,zones.r));
    float3 miroir=mix(float3(.49f,.389f,.345f),float3(.56f,.59f,.635f),smoothstep(.26f,.88f,v.climat.w));
    miroir*=(.45f+.55f*e)*mix(.15f,1.f,v.climat.x);
    if(v.effets.y>=.5f&&v.oeil.w==0.f){
        // Les granulats, trop fins pour être vus un à un, étalent l'image vers
        // l'observateur, jamais au-delà de l'horizon. Dans une flaque, l'eau
        // les couvre et le reflet redevient net.
        float2 lieu=pixel/v.temps.xy+((zones.xy-.5f)*.011f+(granulats.zw-.5f)*.006f)*float2(.80f,1.25f);
        float bas=mix(.056f,.005f,flaque),haut=min(bas,.5f*v.haut.w*max(0.f,vue.y)+.003f);
        float pas=(haut+bas)/8.f,niveau=log2(max(1.f,.80f*pas*v.temps.y));
        float y=.5f*pas-haut,somme=0;
        miroir=float3(0);
        for(int i=0;i<8;++i,y+=pas){
            float p=1.f-.74f*carre(y/bas);
            float3 x=reflet.sample(bord,lieu+float2(0,y),level(niveau)).rgb;
            miroir+=p*x*x;somme+=p;
        }
        miroir=sqrt(miroir/somme);
    }
    // Le liant mouillé s'assombrit. La pellicule reflète la lumière incidente,
    // pas la valeur gamma de l'image réfléchie directement sur la chaussée.
    c*=1.f+mouille*(.48f*grain.y-.301f-.071f*flaque);
    c=sqrt(mix(c*c,miroir*miroir,saturate(rugosite*fresnel*(.46f+.62f*flaque)*(.72f+.56f*mix(grain.z,.5f,flaque)))));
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
    float k=round(f.teinte.x);
    float2 q=k==0.f?uv*float2(f.teinte.y,1):f.p.xz;
    if(k==5.f)q+=f.p.y*float2(.84f,.53f);
    uint couche=k==0.f?43u:k==1.f?24u:k==2.f?(v.climat.z==3.f?5u:3u):k==3.f?17u:33u;
    // Une pose de 1/120 s. L'abscisse du tracé suit la route.
    float2 pose=(k==0.f?float2(0,1):v.axe.xz)*(v.axe.w*.0083f);
    float4 grain=motifFile(fibres,filtre,q*.26f,pose*.26f,lecturesGrain(v),couche,d,f.pos.xy,v);
    float4 zones=bruit.sample(lin,q*.0026f);
    float4 granulats=zones;
    float3 base;
    float rugosite=0;
    float e=eclat(f.p,v,ombres,.00075f);
    float3 soleil=source(v)*saturate(dot(n,v.soleil.xyz))*e;
    if(k==0.f){
        float bordure=(1.f-abs(uv.x))*f.teinte.y;
        float gomme=1.f-.26f*exp2(-carre((abs(q.x)-1.12f)*1.6f));
        granulats=motifFile(fibres,filtre,q*.032f,pose*.032f,16.f,4u,d,f.pos.xy,v);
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
    if(rugosite>0.f){
        // L'eau s'étire dans le sens de la route, entre les traces des roues.
        float4 nappes=k==0.f?bruit.sample(lin,q*float2(.0043f,.00072f)):zones;
        c=filmEau(c,f.pos.xy,n,vue,e,rugosite,grain,nappes,granulats,reflet,v);
    }
    return half4(half3(voile(c,k==0.f?d+mirage(f.pos.xy,dot(n,vue),d,v)*(1.f-f.teinte.z):d,v)),alphaEau(rugosite>0.f,v));
}
// Le lointain utilise les silhouettes des quatre espèces. Dans les premiers
// mètres, les mêmes pigments recouvrent des branches et des couronnes en volume.
inline uint entier(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
inline float alea(uint x){return float(entier(x)>>8u)/16777216.f;}
struct Houppier {
    float4 pos [[position]];
    float3 p;
    float2 droite [[flat]];
    float2 uv;
    uint espece [[flat]];
    float2 graine [[flat]];
    float2 marque;
    float volume [[flat]];
};
vertex Houppier arbre(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                      device const Plante* donnees [[buffer(1)]]){
    Plante t=donnees[inst];
    bool balise=t.d.w>=3.f;
    float genre=balise?t.d.w-3.f:t.d.w;
    bool noel=genre==1.25f;
    // Le sous-bois a les mêmes seize départs, sans les faces du bois.
    // Ne pas empiler soixante bouquets sur chaque petit noisetier.
    if((noel&&v.climat.z!=3.f)||(genre==2.f&&id>=10u+16u*3u*6u))
        return {float4(0,0,-1,1),float3(0),float2(0),float2(0),0u,float2(0),float2(0),0.f};
    if(noel)genre=1.f;
    float nuance=balise?fract(t.d.x*.75487766f):t.d.z;
    // Même plage au pied pour tous les sommets et les passes (Monde.hpp).
    float taille=min(72.f,t.p.w*6.f);
    float plein=34.f+16.f*saturate(t.d.z)+taille;
    float distancePied=distance(t.p.xyz,v.oeil.xyz);
    float volume=1.f-smoothstep(0.f,32.f+.5f*taille,distancePied-plein);
    bool bas=genre==2.f,sapin=genre==1.f,hetre=genre==0.f&&t.d.x>3.141593f;
    float largeur=t.p.w*t.d.y;
    if(bas)largeur=min(largeur,t.p.w<2.4f?1.86f:t.p.w<6.71f?5.25f:16.f);
    else if(hetre&&!balise)largeur*=.81f;
    float vent=min(v.climat.y,4.f);
    float flexion=.004f*vent*sin(v.temps.z*(.81f+.26f*vent)+t.d.x+.068f*t.p.x);
    float2 inclinaison=float2(cos(t.d.x),sin(t.d.x))*(hetre?.105f:sapin?.013f:.041f);
    if(id>=10u){
        // Six assises du fût puis seize départs en spirale. Dans le repère
        // du pied, les fourches et les touffes ne tournent jamais avec l'œil.
        uint i=id-10u,quad=i/6u,s=i%6u;
        float x=(s==1u||s==2u||s==4u)?1.f:0.f,y=(s==2u||s==4u||s==5u)?1.f:0.f;
        bool fut=quad<36u&&!bas;
        uint b=bas?quad/3u:(max(quad,36u)-36u)/9u;
        uint face=bas?quad%3u:(max(quad,36u)-36u)%9u;
        uint cle=uint(nuance*65535.f)*503u+b*89u;
        float etage=(float(b)+.6f*alea(cle))/16.f;
        float a=t.d.x+float(b)*2.399963f+.38f*alea(cle+1u);
        float2 axe=float2(cos(a),sin(a)),travers=float2(-axe.y,axe.x);
        float tronc=balise?.5f*largeur*t.d.z:clamp(largeur*(hetre?.021f:sapin?.026f:.031f),.045f,.51f);
        float3 p=t.p.xyz;
        float2 centre=float2(0);
        float h=0.f;
        float3 n=float3(0,1,0);
        float2 uv=float2(x,y);
        bool bois=fut||(!bas&&!sapin&&face<6u);
        if(fut){
            // Le collet s'évase, mais une balise conserve le rayon de collision.
            float r=float(quad/6u)+y;
            h=r<1.f?-.025f:.055f+(r-1.f)*(sapin?.183f:.134f);
            float angle=float((quad%6u+uint(x))%6u)*1.04719755f+t.d.x;
            n=float3(cos(angle),0,sin(angle));
            float rayon=r<1.f&&!balise?1.38f:1.f-.174f*max(r-1.f,0.f);
            centre=inclinaison*saturate((h-.055f)*2.4f);
            p.xz+=n.xz*tronc*rayon;
            uv=float2((float(quad%6u)+x)*1.04719755f,h*t.p.w);
        }else if(sapin&&b==15u){
            // La flèche est commune aux trois derniers rameaux. Chaque pan
            // est incurvé en trois morceaux autour du sommet du tronc.
            float az=a+1.04719755f*float(face/3u);
            axe=float2(cos(az),sin(az));travers=float2(-axe.y,axe.x);
            float u=(float(face%3u)+x)/3.f-.5f;
            centre=inclinaison+axe*(.27f*u)+travers*(.11f*u*u);
            h=.802f+.204f*y;
            n=float3(travers.x,.68f,travers.y)*.827f;
            uv=float2(.484f+.27f*u,h);
        }else if(sapin){
            // Trois rameaux par étage, aiguille et sous-face croisées.
            // La flèche reprend la verticale, les basses branches retombent.
            float az=a+2.0943951f*float(face/3u);
            axe=float2(cos(az),sin(az));travers=float2(-axe.y,axe.x);
            float l=(.468f-.435f*etage)*(.84f+.18f*alea(cle+face/3u+3u));
            float attache=.217f+.737f*etage;
            float portee=x*l;
            float retombee=portee*(.124f+.09f*alea(cle+6u)-.12f*etage);
            float epaisseur=.078f+l*.157f;
            h=attache-retombee;
            centre=inclinaison*saturate((attache-.055f)*2.4f)+axe*portee;
            if(face%3u==2u){
                centre+=travers*((y-.5f)*epaisseur*1.72f);
                h+=.016f;
            }else{
                float sens=face%3u==0u?-1.f:1.f;
                centre+=travers*(sens*epaisseur*(y-.26f)*(.87f-.59f*x));
                h+=epaisseur*(y-.28f)+.049f*etage*etage*y*(1.f-x);
                n=normalize(float3(sens*travers.x,.61f,sens*travers.y));
            }
        }else{
            // Chêne à fourches basses, hêtre plus élancé et dissymétrique.
            // Deux segments de bois rejoignent le cœur de chaque groupe de feuilles.
            float depart=(hetre?.327f:.208f)+.36f*etage;
            float fin=(hetre?.49f:.354f)+(hetre?.355f:.49f)*etage+.090f*(alea(cle+2u)-.5f);
            float l=(.207f+.079f*alea(cle+3u))*sqrt(1.f-etage*etage*etage)*(.84f+.32f*etage);
            float2 pied=inclinaison*saturate((depart-.055f)*2.4f);
            float2 bout=inclinaison+axe*l;
            float2 coude=mix(pied,bout,.48f)+travers*(.074f*(alea(cle+4u)-.5f));
            float noeud=mix(depart,fin,.58f);
            if(bois){
                bool haut=face>=3u;
                centre=mix(haut?coude:pied,haut?bout:coude,y);
                h=mix(haut?noeud:depart,haut?fin:noeud,y);
                float angle=(float(face%3u)+x)*2.0943951f;
                float2 cote=travers*cos(angle)+axe*(sin(angle)*.65f);
                n=float3(cote.x,-sin(angle)*.77f,cote.y);
                float rayon=tronc*(.49f-.19f*etage)*(1.f-.44f*(float(haut)+y));
                p+=n*rayon;
                uv=float2(angle,h*t.p.w);
            }else{
                // Trois éventails ajourés autour du même nœud, inclinés et
                // décalés l'un par rapport à l'autre. Aucun noyau plein.
                uint rang=face%3u;
                float phase=a+1.04719755f*float(rang);
                float2 cote=float2(cos(phase),sin(phase)),avant=float2(-cote.y,cote.x);
                float rayon=.145f+.069f*alea(cle+5u);
                if(bas){
                    fin=.24f+.48f*alea(cle+6u);
                    bout=axe*(.308f*sqrt(alea(cle+7u)));
                    rayon=.15f+.092f*alea(cle+5u);
                }
                float pente=(float(rang)-1.f)*.33f+.17f*(alea(cle+8u)-.5f);
                float tour=(alea(cle+rang+14u)-.5f)*1.76f;
                float2 feuille=float2((x-.5f)*cos(tour)-(y-.5f)*sin(tour),
                                      (x-.5f)*sin(tour)+(y-.5f)*cos(tour));
                // En vue rasante, les deux autres éventails reprennent
                // la couverture avant que celui-ci se réduise à un trait.
                float3 normale=normalize(float3(avant.x,-pente*largeur/t.p.w,avant.y));
                float3 oeil=v.oeil.w==1.f?v.soleil.xyz:v.oeil.xyz-t.p.xyz-float3(bout.x*largeur,fin*t.p.w,bout.y*largeur);
                float vue=abs(dot(oeil,normale))/max(.001f,length(oeil));
                // Rétrécir autour du nœud évite de faire tomber tout le
                // rameau d'un coup au seuil de découpe des pixels opaques.
                rayon*=smoothstep(.07f,.54f,vue);
                centre=bout+rayon*2.f*(cote*feuille.x+avant*(feuille.y*pente));
                h=fin+feuille.y*rayon*(bas?2.45f:1.65f);
                // Éclairage à l'échelle de la branche et non du plan des feuilles.
                float2 direction=axe+cote*feuille.x;
                n=normalize(float3(direction.x,.32f+feuille.y,direction.y));
                uv.x=alea(cle+rang+9u)<.5f?x:1.f-x;
            }
        }
        p.xz+=largeur*centre;
        p.y+=t.p.w*h;
        p.x+=largeur*max(h,0.f)*flexion;
        uint espece=bois?7u:bas?4u:noel?8u:sapin?6u:5u;
        float bande=balise&&fut?t.p.w:sapin&&b==15u?-1.f:0.f;
        return {projet(p,v),p,axe,uv,espece,float2(genre>0.f&&!bas?1.f:0.f,nuance),float2(bande,dot(n,v.soleil.xyz)),volume};
    }
    uint espece=genre==2.f?3u:genre==1.f?2u:uint(t.d.x>3.141593f);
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
    // Recaler la cime peinte sur le même axe que les grosses branches
    // en projetant leur inclinaison dans le plan de la vue.
    if(!bas)x+=uv.y*(dot(inclinaison,droite)+(hetre?(inverse?.147f:-.147f):0.f));
    // Les extrémités de la couronne reculent au lieu de dupliquer le tronc.
    float3 p=t.p.xyz;
    p.xz+=largeur*(droite*x-face*(x*x*.48f));
    p.x+=largeur*uv.y*flexion;
    p.y+=t.p.w*uv.y;
    if(inverse)uv.x=1.f-uv.x;
    // Conifère (1) ou pin (.5, Marseille) : vert en toute saison.
    float persistant=genre>0.f&&genre<1.5f?1.f:0.f;
    return {projet(p,v),p,inverse?-droite:droite,uv,espece,float2(persistant,nuance),
            noel?float2(-1.f,0.f):balise?float2(t.p.w,t.d.z):float2(0),volume};
}
// Trame fixe, indépendante du temps. À chaque pixel, le volume (espèces
// 4 à 8) prend exactement la place laissée par la silhouette (0 à 3).
inline bool garderRamure(Houppier f){
    bool relief=f.espece>=4u;
    // Décaler les motifs entre arbres, jamais entre les deux dessins d’un arbre.
    float seuil=fract(52.982f*fract(dot(floor(f.pos.xy),float2(.06711056f,.00583715f)))+f.graine.y);
    return relief==(seuil<f.volume);
}
inline float2 uvBois(float2 uv){return float2(uv.x,1.f-uv.y);}
// La base des obstacles de l’allée reprend la largeur du tronc de collision.
// La même couverture s’applique aux ombres et aux images réfléchies.
inline half4 ramage(Houppier f,texture2d_array<half> foret,sampler filtre){
    if(f.espece==7u)return half4(.32h,.238h,.165h,1.h);
    if(f.espece>=4u){
        // Aiguilles et bouquets proviennent des mêmes dessins que les
        // arbres lointains. Couper juste au-dessus du tronc du chêne.
        bool aiguilles=f.espece==6u||f.espece==8u;
        bool buisson=f.espece==4u;
        bool fleche=aiguilles&&f.marque.x<0.f;
        float2 q=fleche?f.uv:aiguilles?float2(.533f+.46f*f.uv.x,.118f+.26f*f.uv.y):
                 buisson?f.uv:float2(f.uv.x,.19f+.81f*f.uv.y);
        half4 a=foret.sample(filtre,uvBois(q),aiguilles?2u:buisson?3u:0u);
        if(fleche)a*=half(smoothstep(.802f,.845f,f.uv.y));
        else if(aiguilles)a*=half(1.f-smoothstep(.32f,.5f,abs(f.uv.y-.5f)));
        else if(!buisson)a*=half(smoothstep(.01f,.16f,f.uv.y));
        return a;
    }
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
    if(feuille.a<.48h||limbe*ajour>.34h||!garderRamure(f))discard_fragment();
}
fragment half4 feuilles(Houppier f [[stage_in]],constant Vue& v [[buffer(0)]],
                       depth2d<float> ombres [[texture(1)]],texture2d_array<half> foret [[texture(3)]],
                       sampler feuillage [[sampler(0)]],texture2d<float> fibres [[texture(6)]],sampler filtre [[sampler(1)]]){
    half4 a=ramage(f,foret,feuillage);
    bool msaa=v.oeil.w==0.f&&v.soleil.w!=1.f;
    if(a.a<(msaa?.12h:.38h)||!garderRamure(f))discard_fragment();
    // Le filtrage en alpha prémultiplié conserve les couleurs dans les trous.
    float3 dessin=float3(a.rgb/max(a.a,.1h));
    float feuille=smoothstep(.018f,.117f,dessin.g-.52f*dessin.r-.48f*dessin.b);
    float3 rayon=f.p-v.oeil.xyz;
    float d=length(rayon),k=f.graine.y;
    bool bois=f.espece==7u,sapin=f.espece==2u||f.espece==6u||f.espece==8u;
    bool buisson=f.espece==3u||f.espece==4u,persistant=f.graine.x>.5f;
    uint strate=feuille<.28f?(sapin?7u:6u):(sapin?9u:8u);
    float2 fibresBois=bois?float2(1.43f,.27f):float2(.214f);
    float4 grain=motif(fibres,filtre,f.uv*fibresBois+k,strate,d,f.pos.xy,v);
    // La luminance de la ramure porte le relief des branches. Seule
    // la feuille change de couleur avec les saisons, jamais le bois.
    float lumi=dot(dessin,float3(.27f,.64f,.09f));
    float3 teinte=buisson?v.gazon.xyz*.80f:v.cimes.xyz;
    if(!persistant&&v.climat.z==2.f){
        float roux=saturate(.035f+.87f*k*k+.35f*(dessin.r-dessin.g));
        teinte=mix(teinte,float3(.322,.091,.012),roux*(buisson?.42f:1.f));
    }
    if(!persistant&&v.climat.z==0.f&&(buisson||v.cimes.w!=3.f)){
        // Printemps : un feuillu sur trois et un buisson sur deux en fleur,
        // chacun d'une seule couleur, avec des feuilles entre les bouquets.
        float seuil=buisson?.50f:.66f,ton=(k-seuil)/(1.f-seuil);
        float3 fleur=ton<.36f?float3(.93,.88,.82):ton<.70f?float3(.91,.45,.57):buisson?float3(.95,.68,.05):float3(.83,.27,.48);
        teinte=mix(teinte,fleur,step(seuil,k)*smoothstep(.34f,.60f,grain.r+.16f*f.uv.y));
    }
    if(v.climat.z==3.f&&v.cimes.w!=3.f)
        teinte=mix(float3(.060,.078,.073),float3(.78,.84,.91),smoothstep(.33f,.71f,.65f*lumi+.17f*grain.g+.20f*f.uv.y));
    float3 base=mix(dessin*dessin*.60f,teinte*lumi*(.66f+4.4f*lumi),feuille);
    if(bois)base=float3(.056f,.032f,.018f)*(.45f+1.6f*grain.g);
    if((bois||f.espece<4u)&&f.marque.x>0.f){
        float bande=1.f-smoothstep(.202f,.248f,abs((bois?f.uv.y:f.uv.y*f.marque.x)-1.10f));
        base=mix(base,float3(.84f,.78f,.62f),bande);
    }
    float2 q=(f.uv-float2(.5f,buisson?.45f:.61f))*float2(2.f,1.92f);
    float relief=saturate(1.f-dot(q,q))*lumi;
    float2 diffusion=diffusionRamure(f.droite,lumi,f.uv.y,v);
    // Part de soleil estimée hors de la carte d'ombre. La couronne cache sa
    // moitié opposée quand le soleil vient de côté. La forêt arrête un soleil
    // bas, sauf s'il traverse la trouée de la piste.
    float2 sxz=normalize(v.soleil.xz+float2(.0001f,0.f)),axe=normalize(v.droit.xz);
    float2 piste=-axe*clamp(dot(f.p.xz-v.oeil.xz,axe)*.125f,-1.f,1.f);
    float face=dot(normalize(v.oeil.xz-f.p.xz),sxz);
    float propre=1.f-.75f*smoothstep(0.f,.35f,.48f*q.x*q.x*face*(1.f-face)-dot(f.droite,sxz)*q.x);
    bool ouvert=v.cimes.w==1.f||v.cimes.w==2.f;
    float voisins=mix(mix(ouvert?.45f:.15f,.85f,smoothstep(-.15f,.45f,dot(sxz,piste))),.42f,
                      smoothstep(.2f,.65f,v.soleil.y));
    float lointain=saturate(propre*voisins*mix(.75f,1.25f,f.uv.y))*(buisson?.8f:1.f);
    float ombre=eclat(f.p+float3(0,relief*.46f,0),v,ombres,.0012f,diffusion,float3(0),false,lointain);
    float lat=dot(f.droite,v.soleil.xz)*q.x;
    float incidence=f.espece>=4u?saturate(.28f+.72f*f.marque.y):saturate(.43f+.59f*lat+.50f*q.y+.25f*(grain.y-.5f));
    float soleil=saturate(dot(rayon,v.soleil.xyz)/max(d,.0001f));
    float haut=bois?.67f:.40f+.60f*f.uv.y;
    float3 ciel=diffus(v)*haut;
    float direct=mix(ombre,incidence*.46f,.28f*feuille)*(.28f+.72f*incidence);
    float transmission=puissance4(puissance4(soleil))*feuille*(.18f+.53f*ombre);
    float3 lumiere=ciel+source(v)*(direct+.55f*transmission);
    // Les ampoules d'un sapin de Noël éclairent ses branches dès la pénombre.
    if(f.espece==8u||(f.espece<4u&&f.marque.x<0.f)){
        float rang=5.2f*(1.f-sqrt(saturate(1.f-(f.uv.y-.17f)/.77f)))+.5f*f.uv.x;
        float proche=smoothstep(.05f,.45f,abs(fract(rang)-.5f));
        lumiere+=float3(1.5f,.80f,.34f)*(proche*smoothstep(.08f,.20f,f.uv.y)*(1.f-v.climat.x*smoothstep(.02f,.35f,v.climat.w)));
    }
    float3 c=film(base*(.79f+.42f*grain.r)*lumiere);
    if(v.effets.z>.5f){
        float lobe=1.f/(1.f+127.f*(1.f-soleil));
        c+=v.climat.x*float3(1,.659,.32)*lobe*(.13f+.45f*lobe)*(.16f+ombre+.34f*transmission);
    }
    return half4(half3(voile(c,d,v)),msaa?min(1.h,a.a*1.22h):1.h);
}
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
    // Printemps : par nappes d'une dizaine de mètres, cinq brins voisins
    // deviennent les cinq pétales d'une même fleur. Automne : deux brins
    // deviennent les deux moitiés d'une feuille morte couchée dans l'herbe.
    uint lame=id/3u,petale=0u,espece=0u;
    float eclosion=0.f;
    if(v.climat.z==2.f&&v.oeil.w!=2.f&&v.cimes.w!=1.f&&v.cimes.w!=2.f){
        uint feuille=lame/2u,cle=(feuille+inst*121u)*3u+577u;
        float2 q=t.a.w>0.f?t.p.xz:float2(float(inst&16383u)*.83f,7.f);
        float nappe=sin(.071f*q.x+1.7f*sin(.043f*q.y))*sin(.067f*q.y+1.9f*sin(.037f*q.x));
        float part=(.22f+.46f*smoothstep(-.4f,.6f,nappe))*(v.cimes.w>2.f?.35f:1.f);
        if(alea(cle)<part){
            espece=min(3u,uint(4.f*alea(cle+1u)));
            petale=lame&1u;lame-=petale;eclosion=2.f;
        }
    }
    if(v.climat.z==0.f&&v.oeil.w!=2.f&&lame<230u){
        uint touffe=lame/5u,cle=(touffe+inst*47u)*5u+911u;
        float2 q=t.a.w>0.f?t.p.xz:float2(float(inst&16383u)*.83f,7.f);
        float nappe=sin(.093f*q.x+1.7f*sin(.057f*q.y))*sin(.081f*q.y+1.9f*sin(.049f*q.x));
        if(alea(cle)<.07f+.42f*smoothstep(-.15f,.75f,nappe)){
            // Une couleur domine chaque nappe, un quart des fleurs s'en écarte.
            float ton=.5f+.5f*sin(.031f*q.x+2.1f*sin(.023f*q.y)+1.f);
            espece=min(4u,uint(5.f*(alea(cle+1u)<.26f?alea(cle+2u):ton)));
            petale=lame-5u*touffe;lame=5u*touffe;eclosion=1.f;
        }
    }
    uint j=lame+inst*269u;float z=alea(j*3),u=alea(j*3+1),r=alea(j*3+2);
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
    float2 uv=float2(sommet?1.f:0.f,r);
    if(eclosion>1.f){
        constexpr float3 mortes[4]={float3(.52,.13,.022),float3(.70,.31,.040),float3(.36,.085,.026),float3(.60,.40,.070)};
        float angle=6.283f*r;
        float3 axe=float3(cos(angle),.5f*(u-.5f),sin(angle)),cote=float3(-axe.z,1.5f*(z-.5f),axe.x);
        float taille=(.050f+.034f*fract(7.f*r))*(1.f+.022f*min(90.f,distance(v.oeil.xyz,p)))*facteur;
        uint pointe=id%3u;
        p.y+=.030f+.040f*fract(13.f*r);
        p+=pointe==1u?((petale==0u?.50f:-.50f)*taille)*cote-(.22f*taille)*axe:((pointe==0u?1.f:-1.f)*taille)*axe;
        pigment=mortes[espece]*((petale==0u?1.f:.80f)*(1.f-.35f*v.temps.w));
        uv=float2(1.f,-1.f);
    }else if(eclosion>0.f){
        // Corolle penchée vers l'œil, un peu plus large au loin pour rester
        // une touche de couleur au lieu de clignoter sous le pixel.
        constexpr float3 petales[5]={float3(.86,.035,.018),float3(.90,.88,.80),float3(.93,.66,.022),
                                     float3(.27,.13,.74),float3(.90,.23,.45)};
        float3 vue=normalize(v.oeil.xyz-p);
        float3 axe=normalize(float3(vue.x*.62f+b.x*.5f,.78f,vue.z*.62f+b.z*.5f));
        float3 cote=normalize(cross(axe,float3(.31f,.12f,.94f))),haut=cross(cote,axe);
        float angle=1.2566f*float(petale)+6.283f*r+(id%3==0?-.50f:.50f);
        float rayon=(.034f+.024f*z)*(1.f+.030f*min(90.f,distance(v.oeil.xyz,p)))*facteur;
        p.y+=.075f+.55f*h;
        if(!sommet)p+=rayon*(cos(angle)*cote+sin(angle)*haut);
        pigment=petales[espece]*(sommet?.62f:1.f);
        uv=float2(1.f,-1.f); // teinte franche, sans le blond des brins
    }else{
        p+=sommet?(float3(0,h,0)+b*.42f*h):b*(id%3==0?.034f:-.034f)*facteur;
        p.y-=.019f;
    }
    return {projet(p,v),p,uv,half3(pigment)};
}
inline void phares(thread float3& base,thread float3& soleil,float d,float3 vue,constant Vue& v){
    if(v.climat.x<1.f&&v.oeil.w==0.f){
        float portee=1.f-smoothstep(8.f,112.f,d);
        float halo=smoothstep(.72f,.98f,-dot(vue,v.axe.xyz))*portee;
        soleil+=float3(1.48f,1.24f,.89f)*halo*(1.f-v.climat.x);
        base+=float3(.091f,.081f,.067f)*halo*(1.f-v.climat.x);
    }
}
// Grêle de la scène (Scene.hpp, grele) : force de la chute, sol couvert, eau de fonte.
inline float3 partsGrele(constant Vue& v){
    float chute=floor(v.decalage.w*.00390625f),reste=v.decalage.w-256.f*chute;
    return float3(chute/15.f,floor(reste)/255.f,fract(reste));
}
fragment half4 brin(Lame f [[stage_in]],constant Vue& v [[buffer(0)]],depth2d<float> ombres [[texture(1)]]){
    float d=distance(f.p,v.oeil.xyz),e=eclat(f.p,v,ombres,.00076f);
    // Le tiers inférieur pèse davantage dans le triangle. Après enfouissement
    // de 19 mm, cette rampe conserve en moyenne la radiance du sol sous les brins.
    float fibre=.30f+saturate(f.uv.x)+.46f*f.uv.y;
    // La nuit, l'herbe reçoit les phares comme le sol qui la porte.
    float3 pigment=float3(f.pigment),soleil=source(v)*(saturate(v.soleil.y)*e);
    // Sous la grêle, le brin blanchit comme le sol qui le porte (grelonsAuSol, en moyenne).
    if(v.decalage.w>0.f)pigment=mix(pigment,float3(.70f,.76f,.83f),.21f*v.gazon.w*partsGrele(v).y);
    phares(pigment,soleil,d,(v.oeil.xyz-f.p)/max(d,.01f),v);
    float3 c=pigment*fibre*(diffus(v)+soleil);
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
struct Carrosserie {float4 pos [[position]];float3 p;float3 n;float2 uv;float4 teinte;float3 repos;float abri;};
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
        // Passage de rapport. La main droite (groupes 5,5 à 5,6875) et sa
        // manche lâchent la jante vers le levier, sous le cadre, puis la
        // reprennent. o.d.w porte l'avancement, nul hors geste : l'image
        // reste alors inchangée.
        bool droite=o.d.w>0.f&&((g==5&&groupe>5.25f)||(g==10&&p.z>0.f));
        float lacher=droite?smoothstep(.04f,.36f,o.d.w)*(1.f-smoothstep(.62f,.97f,o.d.w)):0.f;
        float tenu=1.f-lacher;
        // Le décalage est exprimé dans le repère de la main, avant une
        // rotation du volant qui se résorbe en route. Vu de la jante, le
        // trajet est donc le même à tout braquage. La main glisse d'abord
        // vers le dehors, dans le sens des doigts, qui n'ont pas à se
        // déplier ; elle recule ensuite et descend entre la jante et le
        // flanc de la cuve, sans toucher ni l'une ni l'autre.
        float tour=angle*tenu;
        float3 passage=lacher*(float3(-.035f,-.125f,.022f+.10f*tenu*tenu)+axe*(.15f*lacher*tenu));
        // Le poignet suit l'avant-bras qui plonge vers le levier.
        float flexion=-.30f*lacher*lacher;
        if(g==10){
            // Pivots anatomiques de poste/gants.js, différents sur chaque main.
            float cote=sign(p.z);
            float3 repos=cote<0?float3(.16909001f,.46249518f,-.14489043f)
                                :float3(.16904799f,.46436655f,.13606098f);
            float3 poignet=repos;
            if(tour!=0.f||droite){
                poignet=centre+tourner(repos-centre+passage,axe,tour);
                float3x3 m=avantBras(poignet,cote)*transpose(avantBras(repos,cote));
                p=poignet+m*(p-repos);n=m*n;
            }
            // Le plan de la doublure tourne avec le gant, tandis que le coude
            // entraîne la manche. Fondu sur les deux derniers cm de toile.
            float3 sortie=float3(-.812f,-.583f,.033f*cote);
            if(droite)sortie=tourner(sortie,float3(0,0,1),flexion);
            sortie=tourner(sortie,axe,tour);
            float3 q=p-poignet;
            // À fond de braquage, le plan frôle l'avant-bras. Limiter la
            // pénombre au voisinage du poignet, entre 4 et 7 cm du pivot.
            float dehors=smoothstep(.0016f,.0049f,dot(q,q));
            return mix(.36f+.64f*smoothstep(.001f,.021f,dot(q,sortie)),1.f,dehors);
        }else if(droite){
            // La prise se desserre avant le départ et se resserre à la
            // reprise. La courbure de l'enroulement des doigts autour du
            // boudin diminue, longueur et épaisseur conservées. Angle mesuré
            // depuis le côté du pilote, base des doigts à 0,43 rad comme dans
            // Prise.cjs, ligne moyenne à 24 mm de l'axe du boudin. Le cuir du
            // dos suit près des jointures. L'index (5,6875) garde sa forme :
            // posé de biais sur la jante, il se lirait comme un bâton déplié.
            float ouvert=smoothstep(0.f,.20f,o.d.w)*(1.f-smoothstep(.80f,1.f,o.d.w));
            float3 poignet=float3(.16904799f,.46436655f,.13606098f);
            float3 q=p-centre;
            float a=dot(q,axe);
            float3 e=q-a*axe;
            float l=length(e);
            e/=l;
            float b=l-.126f,rho=length(float2(a,b));
            float marque=fract(groupe);
            bool doigt=marque>.5625f;
            float theta=atan2(b,a);
            if(doigt&&theta<0.f)theta+=6.2831853f;
            float arc=theta-.43f;
            float k=marque>.65625f?0.f:.30f*ouvert*(doigt?1.f:1.f-smoothstep(.045f,.075f,rho));
            if(arc>0.f&&k>0.f){
                float rayon=.024f/(1.f-k),u=.43f+arc*(1.f-k);
                float2 c=(.024f-rayon)*float2(cos(.43f),sin(.43f))+(rayon+rho-.024f)*float2(cos(u),sin(u));
                p=centre+axe*c.x+e*(.126f+c.y);
                n=tourner(n,cross(axe,e),-k*arc);
            }
            if(!doigt){
                // Le pouce se lève de la jante, autour de sa base.
                q=p-centre;a=dot(q,axe);e=q-a*axe;l=length(e);e/=l;b=l-.126f;
                float leve=.30f*ouvert*smoothstep(0.f,.030f,-b)*(1.f-smoothstep(.055f,.075f,a))
                    *smoothstep(-.012f,.008f,dot(q,cross(axe,float3(0,0,1))));
                if(leve>0.f){
                    float c=cos(leve),s=sin(leve),x=a-.030f,y=b-.006f;
                    p=centre+axe*(.030f+x*c-y*s)+e*(.132f+x*s+y*c);
                    n=tourner(n,cross(axe,e),leve);
                }
            }
            p=poignet+tourner(p-poignet,float3(0,0,1),flexion);n=tourner(n,float3(0,0,1),flexion);
            p=centre+tourner(p-centre+passage,axe,tour);n=tourner(n,axe,tour);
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
// Part du reflet que cache la voiture du joueur (MasqueReflet.hpp). Seule la
// profondeur s'écrit, au plan proche.
vertex float4 masqueReflet(uint id [[vertex_id]],device const float4* points [[buffer(1)]]){
    return points[id];
}
inline bool piecePilote(Sommet s,int g){
    if(g==10||g==13||g==14)return true;
    if(g==5){
        if(s.g>5.25f||s.mat==29.125f)return true;
        // Gant gauche dans le groupe 5 : préserver les trois teintes de la jante.
        bool jante=s.rgba.r>.120f&&s.rgba.r<.148f&&
                   abs(s.rgba.g-.783f*s.rgba.r)<.004f&&abs(s.rgba.b-.631f*s.rgba.r)<.004f;
        return s.mat==28.25f&&s.p.z<-.05f&&!jante;
    }
    if(g!=0)return false;
    if(s.mat==29.125f||s.mat==28.125f)return true;
    bool tete=s.p.x>.36f&&s.p.x<.675f&&s.p.y>.62f&&s.p.y<.91f&&abs(s.p.z)<.14f;
    if(!tete)return false;
    if(s.mat==16.f&&s.p.y>.64f)return true;
    if(s.mat==0.f&&abs(s.rgba.r-.46f)<.01f&&abs(s.rgba.g-.43f)<.01f&&abs(s.rgba.b-.39f)<.01f)return true;
    if(s.mat==7.f){
        bool joint=abs(s.rgba.r-.018f)<.005f&&abs(s.rgba.g-.016f)<.005f&&abs(s.rgba.b-.015f)<.005f;
        bool visage=abs(s.rgba.r-.74f)<.01f&&abs(s.rgba.g-.54f)<.01f&&abs(s.rgba.b-.41f)<.01f;
        return joint||visage;
    }
    return false;
}
// Roues déposées au stand (bits 0 à 3) et pilote sorti de sa voiture (bit 4),
// d'après le seul groupe du sommet : la silhouette n'a ni couleur ni matière.
inline bool piecesOtees(int g,float groupe,int drapeaux){
    if(g>=1&&g<=4)return ((drapeaux>>(g-1))&1)!=0;
    return (drapeaux&16)!=0&&(g==10||g==13||g==14||(g==5&&groupe>5.25f));
}
vertex float4 silhouette(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],
                         device const float4* points [[buffer(1)]],constant Objet& o [[buffer(2)]]){
    float4 q=points[id];
    if(piecesOtees(int(q.w),q.w,int(o.h.w+.5f)))return float4(0,0,-1,1);
    float3 p=q.xyz,n=0;
    articuler(p,n,q.w,o);
    return projet(o.p.xyz+monde(p,o),v);
}
vertex Carrosserie voiture(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],
                     device const Sommet* donnees [[buffer(1)]],constant Objet& o [[buffer(2)]]){
    Sommet s=donnees[id];
    float3 p=s.p,n=s.n;
    int g=int(s.g),drapeaux=int(o.h.w+.5f);
    if((g>=1&&g<=4&&((drapeaux>>(g-1))&1))||((drapeaux&16)&&piecePilote(s,g)))
        return {float4(0,0,-1,1),p,n,float2(0),float4(0),s.p,1.f};
    float contact=articuler(p,n,s.g,o);
    float3 pos=o.p.xyz+monde(p,o);
    float4 couleur=s.rgba;
    // Au-dessus de 1, l'opacité porte la part de ciel cachée par les pièces
    // voisines, calculée à l'export par Abri.cjs.
    float abri=2.f-clamp(couleur.w,1.f,2.f);
    couleur.w=min(couleur.w,1.f);
    // Le canal w distingue les lentilles allumées des surfaces opaques
    // et des deux glaces. Teinte et émission de STOP_ALLUME dans voiture.js.
    if(g==7&&o.a.w>.5f)couleur=float4(1,.014,.006,2.4);
    bool amortisseur=(g==17||g==18)&&s.mat==17.f&&couleur.r>.25f&&couleur.g<.1f&&couleur.b<.1f;
    if((g==8||amortisseur)&&o.livree.w>0.f)couleur.rgb=o.livree.rgb;
    // Épave : tout a brûlé, la suie couvre chaque pièce.
    if(o.livree.w<0.f)couleur.rgb=.06f*couleur.rgb+o.livree.rgb;
    if(g==11||g==12){
        float k=g==11?-1.f:1.f;
        float3 c=float3(.295f,g==11?.5605f:.557f,g==11?-.335f:.3377f);
        float3 h=float3(-k*sin(.179f),0,cos(.179f));
        float3 haut=float3(cos(.179f)*sin(.12f),cos(.12f),k*sin(.179f)*sin(.12f));
        float2 uv=.5f+float2(dot(p-c,h)/.093f,-dot(p-c,haut)/.056f);
        return {projet(pos,v),pos,monde(n,o),uv,float4(0,0,0,-k-2.f),s.p,1.f};
    }
    // Le volant et les mains partagent le groupe 5 et la matière 28,25.
    // Les trois patines de la jante restent sous 0,15 de rouge linéaire.
    bool doublure=g==5&&s.mat==29.125f;
    bool gant=g==5&&s.mat==28.25f&&couleur.r>.19f;
    // Les trois aiguilles orange sont à l'abri sous les verres. Leurs
    // pivots restent dans la planche, y compris les deux groupes fixes.
    if(s.mat==16.f&&abs(s.p.x-.596f)<.016f&&abs(s.p.y-.515f)<.052f)s.mat=18.1875f;
    if(g==10)couleur.rgb*=contact;
    if(doublure)couleur.rgb*=float3(2.15f,2.50f,3.04f);
    // Le signe distingue la tenue sans ajouter d'interpolant par pixel.
    // Deux variantes locales de la laque 16, à mi-chemin entre les
    // recettes FERRO au huitième. La bande conserve la livrée du pilote.
    float mat=g==13?16.0625f:g==14?16.1875f:(gant||doublure||g==10)?-s.mat:s.mat;
    return {projet(pos,v),pos,monde(n,o),float2(mat,p.y),couleur,s.p,abri};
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
inline float2 adoucir(float2 p,float cote){
    float2 t=fract(p*cote-.5f);
    return p+t*(1.f-t)*(2.f*t-1.f)/cote;
}
// Eau posée sur la voiture. Une goutte est une lentille : elle montre la matière
// qu'elle couvre, sombre du côté de la lumière et ravivée à l'opposé, où elle
// la concentre. Elle ne renvoie du ciel que la part de Fresnel, deux centièmes
// de face et presque tout au bord. Sur la gomme et le métal noirs, il ne reste
// donc qu'un liseré et un point de soleil, jamais une tache claire.
//   q       position dans la goutte, 1 au bord, sur les axes u et t du monde
//   pixel   carré du pixel, en rayons : le point de soleil s'étale dessus et le
//           liseré s'éteint quand la goutte n'a plus que deux ou trois pixels
inline float3 goutteLentille(float3 pigment,float2 q,float pixel,float3 u,float3 t,float3 n,float3 vue,
                             float3 nuee,float3 sol,float e,constant Vue& v){
    float m=min(dot(q,q),1.f);
    float3 g=normalize(n*sqrt(1.f-.88f*m)+.94f*(q.x*u+q.y*t));
    float fresnel=.02f+.98f*puissance5(1.f-saturate(dot(g,vue)))*saturate(.62f*rsqrt(max(1.e-4f,pixel))-.55f);
    float3 miroir=mix(sol,nuee,smoothstep(-.10f,.28f,reflect(-vue,g).y));
    // Le soleil quand il passe, sinon la clarté du zénith.
    float3 jet=mix(float3(0,1,0),v.soleil.xyz,.25f+.75f*e);
    float2 pente=float2(dot(jet,u),dot(jet,t));
    float2 foyer=q+.58f*pente;
    float transmise=.54f+.92f*exp2(-3.6f*dot(foyer,foyer))-.26f*smoothstep(-.1f,.9f,dot(q,pente));
    transmise*=1.f-.58f*smoothstep(.55f,1.f,m);
    // Image du soleil dans la calotte. Son énergie ne dépend pas de la
    // distance : plus fine que le pixel, elle pâlit au lieu de clignoter.
    float3 h=vue+v.soleil.xyz;
    h*=rsqrt(max(1.e-6f,dot(h,h))); // nul quand le soleil est juste en face
    float2 ecart=q-float2(dot(h,u),dot(h,t))*1.064f;
    float etendue=.006f+.30f*pixel;
    float etincelle=dot(h,n)>0.f?exp2(-1.44f*dot(ecart,ecart)/etendue)*.006f/etendue:0.f;
    return pigment*(transmise*(1.f-fresnel))+miroir*fresnel+source(v)*(etincelle*(.10f+.62f*e));
}
// Une couche de gouttes : une au plus par maille, tirée du bruit. Chacune tombe,
// tient quelques secondes, s'allonge au vent de la course et file avant qu'une
// autre ne la remplace ailleurs dans la maille. Les cotes sont en mètres sur la
// surface : une goutte reste ronde quelle que soit la projection de sa pièce.
//   p       position en mailles ; metres : passage d'une maille aux mètres,
//           sur l'axe du vent (x vers l'avant) et sa perpendiculaire
//   rend la position dans la goutte, son rayon en mètres et sa présence
inline float4 perler(texture2d<float> bruit,float2 p,float4 metres,float2 bave,float rare,float2 rayons,
                     float instant,float vent,float eau){
    float2 cellule=floor(p);
    float4 tirage=bruit.sample(lin,(cellule+.5f)/512.f,level(0));
    float age=instant*(.14f+.20f*tirage.y)+9.f*tirage.x;
    float tour=floor(age),vie=age-tour;
    tirage=fract(tirage+tour*float4(.618f,.755f,.570f,.414f));
    float rayon=mix(rayons.x,rayons.y,carre(tirage.w)*(.55f+.45f*tirage.z));
    float traine=vent*(.2f+1.4f*tirage.y);
    // Encombrement dans la maille, pour qu'aucun bord de maille ne la coupe.
    float aire=max(1.e-9f,abs(metres.x*metres.w-metres.y*metres.z));
    float2 place=rayon*float2(length(metres.yw),length(metres.xz))/aire;
    float serre=min(1.f,.46f/max(.01f,max(place.x,place.y)));
    rayon*=serre;place*=serre;
    float2 centre=float2(mix(min(.92f-place.x,place.x*(1.f+traine+1.2f*vent)),.98f-place.x,tirage.x),
                         mix(place.y,1.f-place.y,tirage.y));
    float2 q=p-cellule-centre;
    q=float2(dot(q,metres.xy),dot(q,metres.zw));
    // En fin de vie, elle glisse et s'amincit.
    float depart=smoothstep(.62f,1.f,vie);
    q.x+=rayon*vent*1.2f*carre(depart);
    float taille=rayon*smoothstep(0.f,.03f,vie)*(1.f-.35f*depart);
    q=q/max(1.e-5f,taille)+bave;
    q*=float2(1.f-.12f*tirage.z,1.f+.12f*tirage.z);
    if(q.x<0.f)q.x/=1.f+traine;
    // Les premières gouttes viennent une à une quand la pluie commence.
    float presence=smoothstep(rare,rare+.08f,tirage.z*saturate(6.f*eau)*(.55f+.45f*eau))*(1.f-smoothstep(.84f,1.f,vie));
    return float4(q,taille,presence);
}
fragment half4 matiere(Carrosserie f [[stage_in]],constant Vue& v [[buffer(0)]],constant Objet& o [[buffer(2)]],
                       texture2d<float> bruit [[texture(0)]],depth2d<float> ombres [[texture(1)]],
                       texture2d<float> gauche [[texture(4)]],texture2d<float> droite [[texture(5)]],
                       texture2d<float> fibres [[texture(6)]],sampler filtre [[sampler(1)]]){
    if(o.livree.w>1.f){
        float bord=1.f-abs(dot(normalize(f.n),normalize(v.oeil.xyz-f.p)));
        return half4(half3(mix(float3(.21,.56,.73),float3(.77,.94,1),bord)),half((.10f+bord*.21f)*(o.livree.w-1.f)));
    }
    if(f.teinte.w>1.5f){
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
    float3 n=normalize(f.n),lisse=n;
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
    float micro=cuir?.155f:gomme?(.084f-.043f*w):chrome?.013f:vernis?.0035f:.005f;
    n=normalize(n+(bosselage.x*tangent+bosselage.y*bitangent)*micro);
    // Une tôle dos au soleil n'en reçoit rien, pas même un éclat : aucune
    // lecture d'ombre. Fondu de part et d'autre de la tangente.
    float versSoleil=dot(lisse,v.soleil.xyz),e=0.f;
    if(versSoleil>-.12f)e=smoothstep(-.12f,.03f,versSoleil)*eclat(f.p,v,ombres,.00035f,float2(0),lisse,true);
    float incidence=saturate(dot(n,v.soleil.xyz));
    float face=saturate(dot(n,vue)),fresnel=puissance5(1.f-face);
    float3 r=reflect(-vue,n);
    // La voûte, la lisière et le sol se partagent la direction réfléchie.
    // Deux échelles du même bruit font varier la hauteur du couvert en
    // coordonnées monde. Les éclaircies suivent donc la courbure du capot.
    float2 milieu=r.xz*(.048f/(abs(r.y)+.38f))+f.p.xz*.00083f;
    float4 canopee,detail;
    if(vernis){
        // Un embout ou un tube de quelques pixels renvoie tout le paysage : y
        // prendre des taches plus larges, sinon la lisière devient un grain blanc.
        float niveau=3.f+clamp(log2(max(1.e-4f,16.f*length(fwidth(r)))),0.f,2.f);
        float contraste=5.6f*(1.f-.20f*(niveau-3.f));
        canopee=.5f+(bruit.sample(lin,adoucir(milieu,64.f),level(niveau))-.5f)*contraste;
        detail=.5f+(bruit.sample(lin,adoucir(milieu*3.1f,64.f),level(niveau))-.5f)*contraste;
    }else{
        canopee=bruit.sample(lin,milieu);
        detail=bruit.sample(lin,milieu*3.1f);
    }
    float l=saturate(dot(r,v.soleil.xyz));
    float haut=saturate(n.y*.5f+.5f),tranche=carre(1.f-face);
    float midi=smoothstep(.26f,.89f,v.climat.w);
    float3 jour=mix(float3(1,.795,.61),float3(.846,.922,1),midi);
    float cime=.16f+.48f*canopee.r+.18f*(detail.z-.5f);
    float trou=vernis?smoothstep(-.045f,.050f,r.y-cime):smoothstep(-.075f,.098f,r.y-cime);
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
        float trouee=smoothstep(.52f,.70f,.52f*detail.g+.31f*canopee.g+.17f*detail.b);
        float bord=r.y-(.23f+.14f*dot(r.xz,v.soleil.xz)+.18f*(canopee.g-.5f));
        // Sur un tube fin, élargir ce trait d'autant que le reflet tourne dans
        // un pixel, à énergie égale : sinon il se lit en pointillé.
        float finesse=1.f/(19.f+11.f*w);
        float etale=finesse+min(.30f,.32f*fwidth(bord));
        float eclaircie=finesse*etale/(carre(etale)+carre(bord));
        float verriere=(.28f+2.9f*ouverture)*eclaircie+
                       (.13f+2.12f*ouverture)*puissance4(l)*smoothstep(-.07f,.37f,r.y);
        float retour=arc*(.26f+.74f*tranche)*saturate(n.y*1.7f);
        float flanc=retour*(.35f+1.4f*ouverture+4.8f*trouee);
        // Le ciel couvert de nuages, la lisière aux couleurs du circuit et la
        // chaussée : trois tons francs, séparés par un bord net mais lisse.
        float3 clarte=mix(jour,float3(.69f,.73f,.79f),.55f*w);
        float3 bas=mix(mix(float3(.046f,.039f,.034f),.16f*clarte,.5f*w),(v.cimes.xyz*.8f+.008f)*jour*(.30f+.70f*canopee.b),
                       smoothstep(-.06f,.03f,r.y));
        ciel=mix(bas,clarte*(.24f+.50f*canopee.w)*(1.f-.36f*w),cielVisible);
        ciel+=jour*(.62f*verriere+proche*(.83f+1.21f*w)*(flanc+.66f*cielVisible*trouee));
        brillant=.041f+.007f*w;
        rasant=.81f;
    }else if(k==7.125f){
        // Carbone tissé des ailerons, du fond plat et du diffuseur. Son vernis
        // mince renvoie le ciel au-dessus, la chaussée éclairée au-dessous ; la
        // trame, plus fine que le pixel dès le premier mètre, étale ce reflet.
        float3 chaussee=jour*(.15f+.11f*v.climat.w)*(1.f-.45f*w);
        ciel=mix(chaussee,jour*(.42f+.34f*detail.r),smoothstep(-.30f,.42f,r.y+.22f*(canopee.g-.5f)));
        brillant=.050f+.012f*w;
        rasant=.72f;
    }else if(roue){
        float epaule=1.f/(1.f+carre((r.y-.29f)*(6.f+6.f*w)));
        ciel=mix(ciel,jour*(.032f+.18f*haut),.68f-.36f*w);
        ciel+=jour*epaule*haut*(.32f+.68f*ouverture)*(.43f+.76f*w);
        brillant=.024f+.012f*w;
        rasant=.19f+.27f*w;
    }
    ciel*=mix(float3(.13,.21,.38),float3(1),v.climat.x);
    // Une pièce abritée renvoie ses voisines, plus sombres que le ciel.
    ciel*=.22f+.78f*f.abri;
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
    float3 c=base*((diffus(v)*(.53f+.41f*n.y)*float3(1.15,.85,.66f)+rebond)*f.abri+source(v)*incidence*e);
    if(vernis){
        float lateral=smoothstep(.31f,.52f,abs(local.z))*(1.f-smoothstep(.34f,.59f,local.y));
        float puits=smoothstep(.11f,.88f,abs(local.x-.165f));
        float abri=1.f-lateral*(.136f+.32f*puits);
        // Le pigment sous la laque ne reçoit que la part transmise. La
        // réflexion spéculaire sera additionnée après cette atténuation.
        // Lumière indirecte sous la mentonnière et le long de la nuque.
        if(k==16.1875f)abri*=.53f+.47f*smoothstep(.636f,.763f,f.repos.y);
        c*=(1.f-spec)*abri*(laque?.91f-.17f*w*proche:.97f);
        reflet*=.52f+.48f*abri;
    }
    // Rivets et vis de la coque, autour du pilote. Le métal ne diffuse presque
    // rien : sans cela, leurs têtes claires passent pour des gouttes.
    if(k==1.375f&&f.repos.x>-.1f&&abs(abs(f.repos.z)-.24f)<.04f)c*=.30f;
    float3 pigment=c;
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
            }else{
                // Le sommet de la jante en cuir usé prend un filet de
                // lumière rasante. Le même ciel se reflète dans la laque.
                satin+=.55f*carre(bord)*(.48f+.52f*ouverture);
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
        // Les stries radiales restent fines sur le métal satiné, plus
        // chaud et moins réfléchissant que les chanfreins polis.
        c=(c*float3(.81f,.72f,.66f)*contraste+jour*.142f*reflets*v.climat.x)*(.94f+.12f*stries);
    }
    // Occlusion de la cuve sous le tableau de bord. Le plancher et les
    // flancs ne reçoivent pas la réflexion du ciel à travers la carrosserie.
    if(gomme&&abs(f.repos.z)<.238f&&f.repos.x<1.285f&&f.repos.y<.51f)
        c*=.085f+.66f*smoothstep(.285f,.52f,f.repos.y);
    if(!cuir&&!chrome&&!vernis&&abs(local.z)<.316f&&local.x>-.62f&&local.x<.88f){
        float paroi=smoothstep(.167f,.249f,abs(local.z));
        c*=mix(1.f,.24f+.76f*smoothstep(.421f,.641f,local.y),paroi);
    }
    if(planche){
        c=base*.031f*(.58f+.44f*face+.27f*grain.z)+.004f*reflet;
    }else if(k==18.0625f){
        // Centres et rayons de poste/cadrans.js, fond en retrait de 3,2 mm.
        // La glace bombée reflète le ciel au-dessus de l'émail. La lunette
        // masque le bord du fond, surtout sur le haut de chaque cadran.
        float3 cadran=f.repos.z<-.052f?float3(-.080165f,.513542f,44.393f):
                      f.repos.z>.058f?float3(.083143f,.515003f,47.050f):
                                       float3(.003649f,.515309f,19.704f);
        float2 q=(f.repos.zy-cadran.xy)*float2(1.f,1.023f)*cadran.z;
        float r2=dot(q,q);
        float abri=1.f-smoothstep(.56f,1.f,r2)*(.44f+.19f*q.y);
        float vitre=r.y+.26f*q.y+.045f*q.x-.064f*r2;
        float lueur=carre(saturate(1.f-carre((vitre-.37f)*7.2f)));
        c=base*((.066f-.02f*q.y)*(.80f+.24f*grain.z)*abri)+.004f*reflet;
        c+=jour*v.climat.x*lueur*(.009f+.012f*cielVisible)*(.90f-.42f*r2);
    }else if(k==18.1875f){
        // L'aiguille peinte reste lisible dans l'ombre du volant.
        c=base*float3(.31f,.42f,.50f)*(.68f+.32f*face)+.004f*reflet;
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
    // Un pneu lancé jette son eau : il garde son film, jamais de perles figées
    // dans la sculpture. Elles ne tiennent que sur la roue presque arrêtée.
    if(roue)perlage*=1.f-smoothstep(1.2f,5.f,abs(v.axe.w));
    if(w>0.f&&perlage>0.f&&(vernis||roue||bulle)){
        float2 maille=uv*(roue?62.f:53.f);
        if(vernis){
            // Développer les deux retombées du capot de part et d'autre
            // de l'axe. Une projection oblique unique étire les perles sur
            // l'une des deux joues. Le raccord reste continu au milieu.
            float3 t=f.repos;
            float rive=clamp(4.f*t.z,-1.f,1.f);
            // Les faces tournées vers le pilote descendent de l'autre côté.
            // Le grain ne décide pas du côté : sur le dessus plat des pontons,
            // il le changerait d'un pixel à l'autre.
            if(dot(lisse,o.d.xyz)*sign(t.z)<-.05f)rive=-rive;
            // Autour des tubes, la hauteur prend le relais de la longueur.
            float cap=dot(lisse,o.a.xyz);
            float derive=abs(cap)<.62f?-.27f:-.9f*sign(cap);
            maille=float2(t.x+derive*t.y,.84f*t.z+.75f*rive*(.64f-t.y))*61.f;
        }
        // L'eau fuit la marche et descend. Axes de cette fuite sur la pièce.
        float vent=roue?0.f:smoothstep(8.f,62.f,abs(v.axe.w));
        float3 fuite=o.a.xyz*(.2f+vent)+o.h.xyz*(.6f-.45f*vent);
        // Une tôle d'équerre avec la fuite n'a pas de pente : l'eau y garde l'axe de la caisse.
        float3 u=fuite-lisse*dot(fuite,lisse);
        float marche=dot(u,u);
        u=marche<1.e-6f?cross(lisse,o.d.xyz):u*rsqrt(marche);
        float3 t=cross(lisse,u);
        // Pas d'un pixel sur la pièce, en mètres puis en mailles. Son inverse
        // rend aux gouttes leur vraie forme, sur la tôle comme sur les tubes.
        // Il se mesure sur la pièce au repos : à un kilomètre de l'origine, la
        // position du monde n'a plus la finesse d'un dixième de millimètre.
        float3 dx=dfdx(f.repos),dy=dfdy(f.repos);
        float2 mx=dfdx(maille),my=dfdy(maille);
        float4 pas=float4(mx,my)/62.f,metres=float4(1,0,0,1)/62.f;
        if(!roue){
            // La gomme est déjà développée en mètres ; le reste suit la caisse.
            float3 ur=float3(dot(u,o.a.xyz),dot(u,o.h.xyz),dot(u,o.d.xyz));
            float3 tr=float3(dot(t,o.a.xyz),dot(t,o.h.xyz),dot(t,o.d.xyz));
            pas=float4(dot(dx,ur),dot(dx,tr),dot(dy,ur),dot(dy,tr));
            float aire=mx.x*my.y-mx.y*my.x;
            aire=aire<0.f?min(aire,-1.e-7f):max(aire,1.e-7f);
            metres=float4(my.y*pas.x-mx.y*pas.z,mx.x*pas.z-my.x*pas.x,
                          my.y*pas.y-mx.y*pas.w,mx.x*pas.w-my.x*pas.y)/aire;
        }
        // Empreinte du pixel sur la pièce, en mètres carrés. Une goutte plus fine
        // que lui, par la distance ou par le biais, s'efface : elle ne sèmerait
        // que des points isolés et changeants.
        float empreinte=max(dot(pas.xy,pas.xy),dot(pas.zw,pas.zw));
        // Le contour suit un bruit large : aucune goutte n'est un disque.
        float2 bave=(relief.xy-.5f)*.34f;
        float4 goutte=float4(0);
        if(empreinte<4.6e-5f)
            goutte=perler(bruit,maille*float2(.8f,1.25f),metres*float4(1.25f,.8f,1.25f,.8f),bave,
                          .24f,float2(.0012f,.0047f),v.temps.z,vent,w);
        if(empreinte<6.e-6f&&(goutte.w<.02f||dot(goutte.xy,goutte.xy)>1.5f))
            goutte=perler(bruit,maille*float2(2.5f,3.2f)+37.f,metres*float4(.4f,.3125f,.4f,.3125f),bave,
                          .24f,float2(.0006f,.0017f),v.temps.z*1.7f,vent,w);
        float contour=length(goutte.xy);
        float2 sens=goutte.xy/max(.001f,contour);
        float marge=(abs(dot(sens,pas.xy))+abs(dot(sens,pas.zw)))/max(1.e-5f,goutte.z);
        float pixel=empreinte/max(1.e-9f,carre(goutte.z));
        float intensite=goutte.w*perlage*(1.f-smoothstep(1.f-min(.6f,.6f*marge),1.f+.6f*marge,contour))*
                        saturate(1.15f*rsqrt(max(1.e-4f,pixel))-.8f);
        if(intensite>.002f){
            float3 nuee=mix(jour,float3(.69f,.73f,.79f),.55f*w)*(.46f+.50f*canopee.w);
            float3 sol=float3(.075f,.068f,.062f);
            float3 lumiere=mix(float3(.13f,.21f,.38f),float3(1),v.climat.x)*(.22f+.78f*f.abri);
            nuee*=lumiere;sol*=lumiere;
            if(bulle){
                // Sur le verre, la goutte renverse le paysage : route en haut, ciel en bas.
                float3 devie=-vue-.75f*(goutte.x*u+goutte.y*t);
                pigment=mix(sol,nuee,smoothstep(-.16f,.20f,devie.y*rsqrt(max(1.e-6f,dot(devie,devie)))));
                opacite=mix(opacite,max(opacite,.72f),intensite);
            }
            c=mix(c,goutteLentille(pigment,goutte.xy,pixel,u,t,lisse,vue,nuee,sol,e,v),intensite);
        }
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
// Gerbes d’eau instanciées (Gerbes.hpp) : brume étirée, filets de gouttes et éclaboussures.
struct GrainEau {float4 p,axe,forme,teinte;};
struct Embrun {
    float4 pos [[position]];
    float2 uv;
    float4 param [[flat]];
    float4 couleur [[flat]];
};
vertex Embrun gerbe(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                    constant GrainEau* grains [[buffer(1)]]){
    constant GrainEau& g=grains[inst];
    float2 uv=coin[id%6u]*2.f-1.f;
    float3 rayon=g.p.xyz-v.oeil.xyz;
    float dist=length(rayon);
    float3 vue=rayon/max(dist,1.e-4f);
    float3 u=g.axe.xyz;
    float prof=dot(u,vue);
    float3 dir=u-prof*vue;
    float oblique=length(dir);
    float genre=g.forme.x;
    float alpha=g.teinte.x;
    float3 eU,eV;
    float demiL,demiH,etire=1.f;
    if(genre<.5f){
        // Brume étirée le long du sillage : bascule douce en vue axiale pour éviter l’aplatissement.
        float3 cCam=cross(v.haut.xyz,vue);
        float lc=dot(cCam,cCam);
        float3 dCam=lc>1.e-6f?cCam*rsqrt(lc):v.droit.xyz;
        float3 hCam=cross(vue,dCam);
        float cr=cos(g.forme.w),sr=sin(g.forme.w);
        float3 uCam=dCam*cr+hCam*sr;
        float3 uDir=oblique>.02f?dir/oblique:uCam;
        if(dot(uCam,uDir)<0.f)uCam=-uCam;
        float poids=smoothstep(.05f,.35f,oblique);
        float3 mU=mix(uCam,uDir,poids);
        eU=mU*rsqrt(max(1.e-8f,dot(mU,mU)));
        float3 cV=cross(vue,eU);
        eV=cV*rsqrt(max(1.e-8f,dot(cV,cV)));
        demiH=g.p.w*mix(.88f,.74f,poids);
        demiL=mix(g.p.w*1.12f,max(g.p.w,g.axe.w*oblique+g.p.w*(1.f-oblique)),poids);
        etire=clamp(demiL/max(.08f,demiH),1.f,4.f);
    }else{
        eU=oblique>.01f?dir/oblique:v.haut.xyz;
        float3 cV=cross(vue,eU);
        eV=cV*rsqrt(max(1.e-8f,dot(cV,cV)));
        // Couverture minimale d’un pixel pour éviter le scintillement des filets fins.
        float pixel=dist/max(1.f,v.temps.y*.5f*v.haut.w);
        float minH=pixel*(genre>1.5f?1.15f:.90f);
        demiH=max(g.p.w,minH);
        alpha*=min(1.f,g.p.w/max(1.e-5f,demiH));
        demiL=max(demiH*1.5f,g.axe.w*max(.28f,oblique));
        etire=clamp(demiL/max(.01f,demiH),1.f,6.f);
    }
    float3 p=g.p.xyz+eU*(uv.x*demiL)+eV*(uv.y*demiH);
    // Eau diffusant le ciel et le contre-jour solaire : plus claire que l’enrobé mouillé,
    // jamais grise ni blanche opaque.
    float midi=smoothstep(.25f,.85f,v.climat.w);
    float3 ciel=mix(float3(.54f,.49f,.46f),float3(.52f,.56f,.62f),midi);
    ciel*=mix(float3(.14f,.19f,.31f),float3(1.f),v.climat.x);
    float versSoleil=saturate(dot(vue,v.soleil.xyz));
    float mie=.14f+.36f*puissance4(versSoleil)+.22f*versSoleil*sqrt(versSoleil);
    float3 eclatSol=source(v)*mie*(.50f+.50f*(1.f-.40f*v.temps.w));
    float partBrume=genre<.5f?1.f:0.f;
    float3 lum=ciel*(mix(.92f,.72f,partBrume)+mix(.20f,.14f,partBrume)*g.teinte.y)+
               eclatSol*mix(.72f,.40f,partBrume);
    if(v.climat.x<.5f){
        float cone=smoothstep(.65f,.96f,dot(vue,v.axe.xyz))*(1.f-smoothstep(10.f,42.f,dist));
        lum+=float3(.55f,.52f,.44f)*cone*(1.f-v.climat.x);
    }
    if(g.teinte.w>.5f)lum*=float3(.96f,.99f,1.05f);
    float3 teinte=voile(film(lum),dist,v);
    return {projet(p,v),uv,float4(genre,g.forme.y,g.forme.z,alpha),float4(teinte,etire)};
}
fragment half4 embruns(Embrun f [[stage_in]],texture2d<float> bruit [[texture(0)]]){
    float2 q=f.uv;
    float r2=dot(q,q);
    float alpha=0.f;
    float3 teinte=f.couleur.rgb;
    if(f.param.x<.5f){
        // Brume déchirée par deux octaves pivotées : aucun disque rond ni grille.
        float env=saturate(1.f-r2);
        float bord=env*sqrt(env);
        float2 orig=float2(f.param.z*.73f,fract(f.param.z*7.19f));
        float2 qr=float2(.8f*q.x-.6f*q.y,.6f*q.x+.8f*q.y);
        float2 uv1=orig+(q*float2(1.5f+.40f*f.couleur.w,1.8f)+float2(-f.param.y*1.4f,f.param.y*.4f))/512.f;
        float2 uv2=orig.yx+(qr*float2(3.8f+.95f*f.couleur.w,4.2f)+float2(-f.param.y*2.4f,-f.param.y*.8f))/512.f;
        float n1=pli(bruit,uv1).r;
        float n2=pli(bruit,uv2).g;
        float filoche=smoothstep(.14f,.72f,.64f*n1+.36f*n2+.22f*env);
        teinte*=.95f+.10f*n1;
        alpha=f.param.w*bord*filoche;
    }else if(f.param.x<1.5f){
        // Filet de goutte effilé aux deux bouts.
        float leLong=1.f-smoothstep(.10f,1.f,abs(q.x));
        float travers=1.f-smoothstep(0.f,1.f,abs(q.y));
        teinte*=.95f+.14f*travers;
        alpha=f.param.w*leLong*travers*travers;
    }else{
        // Éclaboussure autour du pneu : éventail d’eau déchiré et fines perles.
        float env=saturate(1.f-r2);
        float2 orig=float2(f.param.z*.61f,fract(f.param.z*11.37f));
        float2 qr=float2(.8f*q.x-.6f*q.y,.6f*q.x+.8f*q.y);
        float2 uv1=orig+(q*float2(2.2f,2.6f)-float2(f.param.y*2.0f,0.f))/512.f;
        float2 uv2=orig.yx+(qr*float2(7.5f,8.5f)-float2(f.param.y*3.8f,0.f))/512.f;
        float3 n1=pli(bruit,uv1);
        float4 n2=bruit.sample(lin,uv2,level(0.f));
        float voileEau=smoothstep(.18f,.74f,.64f*n1.r+.36f*n2.b+.18f*env);
        float perles=smoothstep(.60f,.84f,n2.a)*env;
        teinte*=.94f+.14f*max(n1.r,perles);
        alpha=f.param.w*(env*env*voileEau*.74f+perles*.64f);
    }
    return half4(half3(teinte),half(saturate(alpha)));
}
// Feuilles mortes (Feuilles.hpp) : un limbe denté par instance, qui tourne sur
// sa nervure en vol et reste à plat au sol.
struct Limbe {
    float4 pos [[position]];
    float3 p;
    float3 n;
    float2 uv;
    float4 param [[flat]];
};
vertex Limbe feuilleMorte(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                          constant GrainEau* grains [[buffer(1)]]){
    constant GrainEau& g=grains[inst];
    float2 uv=coin[id%6u]*2.f-1.f;
    float3 a=g.axe.xyz,cote=normalize(cross(a,float3(.0137f,1.f,.0091f))),haut=cross(cote,a);
    float c=cos(g.forme.w),s=sin(g.forme.w);
    float3 b=cote*c+haut*s,n=haut*c-cote*s;
    // Au loin, garder un demi-pixel de large et baisser l'opacité d'autant.
    float pixel=distance(g.p.xyz,v.oeil.xyz)/max(1.f,v.temps.y*.5f*v.haut.w);
    float large=max(g.p.w,.6f*pixel);
    float3 p=g.p.xyz+a*(uv.x*max(g.axe.w,large))+b*(uv.y*large);
    return {projet(p,v),p,n,uv,float4(g.teinte.x*g.p.w/large,g.teinte.y,g.teinte.z,g.forme.z)};
}
fragment half4 limbe(Limbe f [[stage_in]],constant Vue& v [[buffer(0)]],depth2d<float> ombres [[texture(1)]]){
    float2 q=f.uv;
    float dents=abs(fract(5.f*q.x+f.param.w)-.5f);
    float demi=(1.f-q.x*q.x)*(.92f-.26f*q.x)*(.82f+.36f*dents);
    float bord=demi-abs(q.y),flou=max(.02f,fwidth(bord));
    // Pétiole à l'arrière du limbe.
    float tige=q.x<-.70f?.09f-abs(q.y):-1.f;
    float alpha=saturate(max(bord,tige)/flou+.5f)*f.param.x;
    if(alpha<.02f)discard_fragment();
    float3 delta=v.oeil.xyz-f.p;
    float d=length(delta);
    float3 vue=delta/max(d,.01f),n=normalize(f.n);
    if(dot(n,vue)<0.f)n=-n;
    float ton=4.f*f.param.y,grade=fract(ton);
    float3 base=ton<1.f?float3(.50,.12,.020):ton<2.f?float3(.70,.30,.038):ton<3.f?float3(.34,.080,.024):float3(.62,.41,.070);
    base*=.72f+.50f*grade;
    base*=1.f-.30f*(1.f-smoothstep(.02f,.10f,abs(q.y)))-.34f*f.param.z;
    float3 soleil=source(v)*eclat(f.p,v,ombres,.00076f);
    phares(base,soleil,d,vue,v);
    // Une feuille sèche laisse passer une part du soleil par l'autre face.
    float face=dot(n,v.soleil.xyz);
    float3 c=base*(diffus(v)*(.72f+.28f*n.y)+soleil*(saturate(face)+.42f*saturate(-face)));
    return half4(half3(voile(film(c),d,v)),half(alpha));
}
// Feu, fumée et explosions (Feux.hpp). Couleur prémultipliée : la flamme
// ajoute sa lumière, la fumée couvre ce qu'elle a derrière elle.
struct GrainFeu {float4 p,axe,forme,teinte;};
struct Foyer {
    float4 pos [[position]];
    float3 uv; // place dans la bouffée, hauteur au-dessus du sol
    float4 forme [[flat]];
    float4 teinte [[flat]];
    float4 soleil [[flat]]; // direction du soleil dans la bouffée, distance
    float4 ciel [[flat]];   // lumière d'ambiance, pixel rapporté à la taille
    float4 direct [[flat]]; // lumière du soleil, allongement
};
vertex Foyer brasier(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],
                     constant GrainFeu* foyers [[buffer(1)]]){
    constant GrainFeu& g=foyers[inst];
    float2 uv=coin[id%6u]*2.f-1.f;
    float3 rayon=g.p.xyz-v.oeil.xyz;
    float dist=max(length(rayon),1.e-4f);
    float3 vue=rayon/dist;
    float genre=g.forme.x,demi=g.p.w,longueur=g.axe.w,opacite=g.teinte.x;
    float pixel=dist/max(1.f,v.temps.y*.5f*v.haut.w);
    float3 centre=g.p.xyz,eU,eV;
    if(genre>.5f&&genre<2.5f){
        // Langue de flamme et braise : bande tournée vers l'œil, autour de son axe.
        float3 u=g.axe.xyz,dir=u-dot(u,vue)*vue;
        float oblique=length(dir);
        // Couchée par la vitesse et vue de derrière, elle se dresse à l'image :
        // sinon sa direction n'est plus que hasard.
        if(genre<1.5f)dir+=v.haut.xyz*(.9f-.9f*smoothstep(.12f,.72f,oblique));
        eV=length(dir)>.02f?normalize(dir):v.haut.xyz;
        float3 t=cross(eV,vue);
        eU=t*rsqrt(max(1.e-8f,dot(t,t)));
        if(genre<1.5f){
            // Vue dans son axe, la flamme garde l'épaisseur de son foyer.
            longueur=max(longueur*max(oblique,.62f),1.5f*demi);
            uv.y=.60f*uv.y+.45f;
            demi*=1.7f;
        }else{
            float large=max(demi,.85f*pixel);
            opacite*=demi/large;
            demi=large;longueur=max(1.2f*large,longueur*max(.3f,oblique));
        }
    }else if(genre>3.5f&&genre<5.5f){
        // Lueur et onde couchées sur la chaussée. Les rapprocher un peu de
        // l'œil : la route n'est plane que de près.
        float3 n=g.axe.xyz,t=cross(n,abs(n.x)<.9f?float3(1,0,0):float3(0,0,1));
        eU=t*rsqrt(max(1.e-8f,dot(t,t)));
        eV=cross(n,eU);
        centre-=vue*min(.45f,.014f*dist);
        longueur=demi;
    }else{
        float cr=cos(g.forme.w),sr=sin(g.forme.w);
        eU=v.droit.xyz*cr+v.haut.xyz*sr;
        eV=v.haut.xyz*cr-v.droit.xyz*sr;
        if(genre<6.5f)longueur=demi;
        // Un éclat tourne sur lui-même : sa face visible se rétrécit.
        else longueur*=.28f+.72f*abs(cos(1.7f*g.forme.w));
    }
    float3 p=centre+eU*(uv.x*demi)+eV*(uv.y*longueur);
    float hauteur=g.teinte.w+p.y-g.p.y;
    // Un éclair traverse la chaussée : l'éteindre avant qu'elle ne le coupe net.
    if(genre>5.5f&&genre<6.5f)hauteur/=.42f*demi;
    float3 local=float3(dot(eU,v.soleil.xyz),dot(eV,v.soleil.xyz),-dot(vue,v.soleil.xyz));
    float4 teinte=float4(opacite,g.teinte.yzw);
    return {projet(p,v),float3(uv,hauteur),g.forme,teinte,float4(local,dist),
            float4(diffus(v)*1.75f,pixel/max(.001f,g.p.w)),float4(source(v)*(1.f-.62f*v.temps.w),longueur/max(.001f,demi))};
}
// Couleur d'une flamme selon sa chaleur : rouge sombre, orange, ambre, puis
// jaune pâle. Le vert reste loin du rouge : à égalité, la flamme vire au citron.
inline float3 rougeoiement(float h){
    float r=smoothstep(.02f,.46f,h);
    return float3(r,r*(.12f+.71f*smoothstep(.24f,1.22f,h)),.50f*smoothstep(.72f,1.34f,h));
}
fragment half4 incendie(Foyer f [[stage_in]],constant Vue& v [[buffer(0)]],texture2d<float> bruit [[texture(0)]]){
    float genre=f.forme.x,age=f.forme.y,graine=f.forme.z;
    float opacite=f.teinte.x,chaleur=f.teinte.y,dist=f.soleil.w;
    float2 q=f.uv.xy;
    float r2=dot(q,q),bord=saturate(1.f-r2);
    float2 origine=float2(graine*.61f,fract(graine*11.37f));
    float3 lueur=float3(0,0,0),matiere=float3(0,0,0);
    float alpha=0.f;
    if(genre<.5f||est(genre,3.f)){
        // Volutes : deux échelles, la plus fine entraînée par la première.
        float fin=log2(max(1.f,6.f*f.ciel.w));
        float2 monte=float2(.35f,-1.7f)*age;
        float3 n1=pli(bruit,origine+(q*2.2f+monte)/512.f);
        float4 n2=bruit.sample(lin,origine.yx+(q*5.9f+1.8f*monte+1.5f*n1.xy)/512.f,level(fin));
        float masse=.58f*n1.g+.42f*n2.r;
        // Le dernier facteur efface la volute avant le bord de son carré.
        float densite=smoothstep(.15f,.74f,.95f*bord+1.1f*(masse-.5f)-.16f*age)*smoothstep(0.f,.20f,bord);
        float3 n=normalize(float3(q+.75f*float2(n1.r-.5f,n1.b-.5f)+.5f*float2(n2.g-.5f,n2.b-.5f),sqrt(bord)+.18f));
        float face=saturate(.40f+.60f*dot(n,f.soleil.xyz));
        float3 c=f.teinte.z*(f.ciel.rgb*(.55f+.45f*masse)+f.direct.rgb*face*(.45f+.55f*masse));
        alpha=opacite*densite*smoothstep(-.03f,.40f,f.uv.z);
        matiere=voile(film(c),dist,v);
        if(genre<.5f){
            // Le brasier éclaire la fumée par-dessous, tant qu'elle en est proche.
            matiere+=float3(.92f,.38f,.12f)*(carre(chaleur)*(.12f+.50f*masse));
        }else{
            float chaud=saturate(chaleur*(.42f+.92f*bord)+(masse-.5f)*(1.15f-.35f*chaleur)-.13f);
            matiere=mix(matiere,rougeoiement(1.24f*chaud),smoothstep(.09f,.40f,chaud));
        }
    }else if(genre<1.5f){
        // Langue : le bruit monte plus vite qu'elle, la pince et la déchire.
        float x=1.7f*q.x,y=q.y,t=v.temps.z;
        float2 flux=float2(1.55f*x,1.25f*f.direct.w*y-5.2f*t);
        float3 n=pli(bruit,origine+flux/512.f);
        float4 m=bruit.sample(lin,origine.yx+(flux*float2(2.4f,2.1f)+float2(1.4f*n.r,-3.4f*t))/512.f,level(0.f));
        float ondule=(1.30f*(n.r-.5f)+.60f*(m.g-.5f))*smoothstep(.02f,.80f,y);
        float profil=sqrt(saturate(4.2f*(y+.15f)))*(1.f-.86f*smoothstep(.10f,1.04f,y));
        float d=abs(x+ondule)/max(.06f,profil);
        float corps=1.f-smoothstep(.40f,1.04f,d+.85f*(m.b-.5f)*saturate(y+.25f));
        corps*=smoothstep(-.15f,.03f,y)*(1.f-smoothstep(.60f,1.03f,y+.60f*(n.b-.5f)));
        float coeur=saturate(1.f-1.25f*d)*(1.f-smoothstep(.08f,.80f,y));
        lueur=rougeoiement(corps*(.45f+.40f*saturate(1.f-y))+.60f*coeur)*corps*opacite;
        alpha=corps*opacite*(.70f+.26f*coeur);
    }else if(genre<2.5f){
        // Braise ou étincelle : la tête claire devant, la traîne derrière.
        float filet=carre(saturate(1.f-q.x*q.x))*smoothstep(-1.f,.62f,q.y)*(1.f-smoothstep(.72f,1.f,q.y));
        lueur=mix(float3(1.f,.24f,.03f),float3(1.f,.84f,.52f),chaleur*(.35f+.65f*smoothstep(-.2f,.7f,q.y)))*filet*opacite*1.25f;
        alpha=.4f*filet*opacite;
    }else if(genre<4.5f){
        lueur=float3(1.f,.43f,.115f)*(bord*bord*opacite);
    }else if(genre<5.5f){
        // Onde de choc : un anneau de poussière net, que le bruit effrange.
        float r=sqrt(r2);
        float3 n=pli(bruit,origine+q*7.f/512.f);
        float bande=smoothstep(.72f+.13f*age,.92f,r+.07f*(n.r-.5f))*(1.f-smoothstep(.94f,1.f,r));
        matiere=voile(film(float3(.40f,.35f,.28f)*(f.ciel.rgb+.5f*f.direct.rgb)),dist,v);
        alpha=bande*opacite*(.62f+.38f*n.g);
        lueur=float3(1.f,.52f,.2f)*(bande*opacite*carre(1.f-age)*.45f);
    }else if(genre<6.5f){
        float halo=exp2(-5.f*r2)*bord*opacite*smoothstep(0.f,1.f,f.uv.z);
        lueur=mix(float3(1.f,.40f,.10f),float3(1.f,.93f,.74f),chaleur)*halo;
        alpha=.22f*halo*chaleur;
    }else{
        // Éclat de carrosserie : bord irrégulier, encore rouge au départ.
        float3 n=pli(bruit,origine+q*1.4f/512.f);
        float contour=max(abs(q.x)*(.82f+.55f*n.r),abs(q.y)*(.78f+.60f*n.g));
        alpha=opacite*(1.f-smoothstep(.70f,.84f,contour));
        matiere=voile(film(f.teinte.z*(f.ciel.rgb+f.direct.rgb*(.25f+.5f*n.b))),dist,v)+
                rougeoiement(chaleur*(.30f+.75f*n.b))*chaleur;
    }
    lueur*=1.f-saturate(dist*(1.f/1400.f));
    return half4(half3(lueur+matiere*alpha),half(saturate(alpha)));
}
// Précipitations en flocons : glace, ou hiver ailleurs qu'au désert et sur le littoral.
inline bool flocons(constant Vue& v){return (v.cimes.w==2.f||v.climat.z==3.f)&&v.cimes.w!=1.f&&v.cimes.w!=3.f;}
vertex Trace averse(uint id [[vertex_id]],constant Vue& v [[buffer(0)]]){
    uint i=id/6;
    float2 uv=coin[id%6];
    float3 p=(float3(alea(i*3),alea(i*3+1),alea(i*3+2))-.5f)*28.f;
    bool neige=flocons(v);
    // L'été, une part des gouttes sont des grêlons : plus lents, ronds, presque sans traîne.
    bool grelon=!neige&&v.decalage.w>=256.f&&alea(i+88003u)<.24f*partsGrele(v).x;
    float3 vitesse=float3(2*v.climat.y,neige?-3.2f:grelon?-15.f:-24.f,-.8*v.climat.y);
    p=fract((p-v.oeil.xyz+vitesse*v.temps.z)/28.f+.5f)*28.f-14.f;
    if(neige)p.xz+=.15f*sin(float2(2.1,2.7)*v.temps.z+float(i));
    float distance=length(p);
    float calibre=alea(i+176023u);
    float largeur=grelon?max(.020f+.030f*calibre*calibre,.0027f*distance):
                  (neige?.029f:.002f+.00048f*distance)*(.78f+.52f*calibre);
    float3 q=v.oeil.xyz+p+v.droit.xyz*((uv.x-.5f)*largeur);
    // À grande vitesse les flocons viennent au pilote en longs traits.
    float3 trace=(vitesse-v.axe.xyz*v.axe.w)*(neige?.0042f:grelon?.0008f:.0046f);
    if(neige)trace+=v.haut.xyz*.029f;
    if(grelon)trace+=v.haut.xyz*largeur;
    q+=(uv.y-.5f)*trace;
    float4 clip=projet(q,v);
    float incidence=saturate(dot(p,v.soleil.xyz)/max(.001f,distance));
    float proche=neige?smoothstep(.45f,1.7f,distance):smoothstep(.57f,3.f,distance);
    return {clip,q,0,uv,float4(proche*(1.f-smoothstep(8.f,14.f,distance)),neige?1.f:grelon?2.f:0.f,calibre,puissance8(incidence))};
}
fragment half4 goutte(Trace f [[stage_in]],constant Vue& v [[buffer(0)]]){
    float2 q=2.f*f.uv-1.f;
    if(f.teinte.y>1.5f){
        // Une bille de glace : pâle dessus, grise dessous, fondue sur son bord.
        float r=dot(q,q),haut=.5f+.5f*q.y*(1.f-.4f*r);
        float3 glace=mix(float3(.24f,.27f,.33f),mix(float3(.47f,.51f,.56f),float3(.80f,.84f,.88f),haut),v.climat.x);
        return half4(half3(glace),half(.88f*(1.f-smoothstep(.45f,1.f,r))*f.teinte.x*saturate(1.8f*v.temps.w)*v.gazon.w));
    }
    float alpha=f.teinte.y>.5f?1.f-smoothstep(.13f,1.f,dot(q,q)):.65f*(1.f-abs(q.x))*(1.f-abs(q.y));
    float3 couleur=mix(float3(.296,.339,.497),float3(.858,.842,.812),v.climat.x);
    couleur+=float3(.346f,.217f,.083f)*f.teinte.w*v.climat.x*(1.f-.65f*f.teinte.y);
    alpha*=.63f+.551f*f.teinte.z+.24f*f.teinte.w;
    return half4(half3(couleur),half(alpha*f.teinte.x*v.temps.w*v.gazon.w));
}
// Perles sur la visière. Un petit quadrilatère par goutte, avant les
// instruments, sans recopie de la scène Retina ni texture plein écran.
struct Perle {float4 pos [[position]];float2 uv;float lumiere;float force;float genre;float graine;};
// Part du soleil que reçoit le casque, moyenne du dernier tiers de seconde de
// trajet : une rangée d'arbres ne doit pas faire clignoter l'image. Les points
// lus sont fixés à la route, un tous les 50 cm (decalage.z : mètres depuis le
// départ) ; d'une image à l'autre, seul leur poids change. Lire 1,2 m vers le
// soleil, au-delà du casque qui s'ombre lui-même.
inline float soleilAuCasque(constant Vue& v,depth2d<float> ombres){
    float part=1.f;
    if(v.effets.x>=.5f){
        float3 centre=v.oeil.xyz+1.2f*v.soleil.xyz,ex=normalize(v.ombreX.xyz),ey=normalize(v.ombreY.xyz);
        float trajet=clamp(.33f*abs(v.axe.w),4.f,31.f),borne=floor(2.f*v.decalage.z);
        float total=.0001f;
        part=0.f;
        for(uint i=0u;i<64u;i++){
            float recul=v.decalage.z-.5f*borne+.5f*float(i),x=recul/trajet;
            float poids=max(0.f,x-x*x);
            uint n=2u*(uint(borne)+4096u-i);
            float3 p=centre-recul*v.axe.xyz+(3.f*alea(n)-1.5f)*ex+alea(n+1u)*ey;
            float3 q=repereOmbre(p,v);
            part+=poids*ombres.sample_compare(comparaison,q.xy*float2(.5f,-.5f)+.5f,q.z-.0008f);
            total+=poids;
        }
        part/=total;
    }
    return part;
}
// Voile du soleil, vu du casque : un rectangle centré sur l'astre, mesuré en
// demi-hauteurs d'image. Même calcul que Visiere.hpp, qui évite la passe sinon.
inline Perle voileSoleil(float2 uv,constant Vue& v,depth2d<float> ombres){
    float3 s=v.soleil.xyz;
    float z=dot(v.axe.xyz,s);
    float2 centre=float2(dot(v.droit.xyz,s)*v.droit.w,dot(v.haut.xyz,s)*v.haut.w)/max(.05f,z);
    float force=v.climat.x*v.gazon.w*v.pluieOptions.x*(1.f-.85f*v.temps.w)*
                (1.f-(v.climat.z==1.f?.15f:.72f)*saturate((v.climat.w-.214f)/.706f))*smoothstep(.25f,.55f,z);
    if(force>0.f)force*=soleilAuCasque(v,ombres);
    // Plus haut ou plus à côté que l'image, il éclaire le bord de la visière.
    float bord=1.45f/max(1.45f,length(float2(centre.x*v.temps.x/v.temps.y,centre.y)));
    centre*=bord;
    force*=bord;
    float2 q=uv*(force>.004f?2.2f:0.f);
    // En montagne, la crête du panorama cache le soleil bas : lueur sans disque.
    float cache=v.cimes.w>=4.f?1.f-smoothstep(.22f,.30f,s.y):0.f;
    Perle p={float4(centre+q*float2(v.temps.y/v.temps.x,1.f),0,1),q,smoothstep(.25f,.82f,v.climat.w),force,1.f,cache};
    return p;
}
vertex Perle visiere(uint id [[vertex_id]], constant Vue& v [[buffer(0)]],depth2d<float> ombres [[texture(1)]]){
    if(id/6u==608u)return voileSoleil(2.f*coin[id%6u]-1.f,v,ombres);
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
    float rayon=(.0013f+.0085f*taille*taille)*smoothstep(0.f,.06f,vie);
    // La vitesse étire les gouttes : elles gênent, puis s'évacuent.
    float2 r=float2(v.temps.y/v.temps.x,1.f+.85f*vent*vie)*rayon;
    float opacite=smoothstep(.0f,.10f,vie)*(1.f-smoothstep(.54f,1.f,vie));
    // Plus présent au centre qu'avant (David : « pas assez gênant »), sans
    // masquer totalement le point de fuite.
    opacite*=.38f+.62f*smoothstep(.08f,.72f,length(p));
    // Quelques gouttes deviennent une traînée / voile d'eau.
    bool traine=(graine%5u)==0u;
    if(traine){r.y*=2.8f+2.2f*vent;opacite*=.55f;}
    float3 rayonVue=normalize(v.axe.xyz+p.x*v.droit.xyz/v.droit.w+p.y*v.haut.xyz/v.haut.w);
    float faceSoleil=pow(saturate(dot(rayonVue,v.soleil.xyz)),10.f);
    float lumiere=.22f+.78f*faceSoleil;
    float genre=0.f;
    if(flocons(v)){
        // Le flocon s'écrase sur la visière, s'y colle, glisse un peu et fond.
        // Lancée, la voiture en ramasse trois fois plus.
        genre=2.f;
        rayon=(.0075f+.031f*taille*taille+.023f*carre(carre(taille*taille)))*smoothstep(0.f,.035f,vie)*(1.f-.38f*vie);
        r=float2(v.temps.y/v.temps.x,1.f+.45f*vent*vie)*rayon;
        opacite=smoothstep(0.f,.035f,vie)*(1.f-smoothstep(.42f,1.f,vie))*
                (.34f+.66f*smoothstep(.10f,.80f,length(p)))*(alea(graine+5)<.33f+.67f*vent?1.f:0.f);
        lumiere=.80f+.20f*faceSoleil;
    }
    return {float4(p+uv*r,0,1),uv,lumiere*v.climat.x,opacite*v.temps.w*v.gazon.w*v.pluieOptions.x,genre,6.2831853f*taille};
}
// Soleil bas de face : il mange le contraste autour de lui, avec quelques rayons
// inégaux, comme sur un écran usé. graine : 1 quand une crête cache l'astre.
inline half4 lueurSoleil(Perle f){
    float2 p=f.uv;
    float d=dot(p,p),r=sqrt(d),t=atan2(p.y,p.x),nu=1.f-f.graine;
    float voile=.44f*nu*exp2(-26.f*d)+.66f/(1.f+3.1f*(d+.3f*f.graine));
    float rayons=.55f*pow(abs(cos(3.f*t+.7f)),14.f)+.40f*pow(abs(cos(2.f*t-.4f)),22.f);
    voile+=.17f*nu*rayons*smoothstep(.02f,.12f,r)/(1.f+5.f*d);
    voile*=1.f-smoothstep(1.2f,2.18f,r);
    float3 teinte=mix(mix(float3(1.f,.70f,.40f),float3(1.f,.93f,.80f),f.lumiere),float3(1.f,.96f,.86f),nu*exp2(-9.f*d));
    return half4(half3(teinte),half(min(.93f,voile*f.force)));
}
// Flocon écrasé tout près de l'œil : tache floue, de travers, un peu bosselée.
inline half4 floconColle(Perle f){
    float2 p=f.uv;
    float t=atan2(p.y,p.x)+3.7f*f.graine;
    float bosses=1.05f+.10f*sin(2.f*t)+.07f*sin(3.f*t+2.1f*f.graine)+.04f*sin(5.f*t-1.3f*f.graine);
    float corps=1.f-smoothstep(.02f,.98f,dot(p,p)*bosses*bosses);
    return half4(half3(mix(float3(.21f,.23f,.28f),float3(.93f,.94f,.96f),f.lumiere)),half(min(.80f,.74f*corps*f.force)));
}
fragment half4 menisque(Perle f [[stage_in]]){
    // Goutte contre l'œil : elle renverse le paysage (route en haut, ciel en
    // bas), assombrit un ciel clair et éclaircit un pneu noir. Pas de tache
    // blanche opaque (refusée), mais assez dense pour gêner un peu.
    if(est(f.genre,1.f))return lueurSoleil(f);
    if(est(f.genre,2.f))return floconColle(f);
    float2 p=f.uv;
    float d=dot(p,p);
    float contour=smoothstep(.18f,.92f,d);
    float bas=smoothstep(-.30f,.75f,.22f*p.x-p.y);
    float3 ciel=float3(.10f,.12f,.15f)+float3(.52f,.50f,.46f)*saturate(1.5f*f.lumiere);
    float3 c=mix(float3(.045f,.048f,.052f),ciel,bas);
    // Reflet du soleil dans la goutte (léger, seulement face au soleil).
    c+=float3(.18f,.15f,.10f)*saturate((f.lumiere-.55f)*1.8f);
    float a=(.14f+.42f*contour+.10f*bas)*(1.f-smoothstep(.62f,1.f,d))*f.force;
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
    if((m>=25.f&&m<=25.375f)||m==8.f){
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
    // Palette de la saison, quand l'hôte l'a liée : terrain et accotements. À
    // Marseille tout le sol a la portée du panorama (type 3) ; sa matière
    // (25,25 ou 25,375, solVille de decor.cjs) le distingue des nappes lointaines.
    bool saisonnier=(programme&256u)!=0u&&(type!=3u||(t.teinte>>25u)==101u);
    uint u=t.normale,x=saisonnier?palette[id]:t.teinte;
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
            // L'été, manches courtes et shorts : le bras et la jambe prennent la
            // peau du visage. L'hiver, un bonnet cache les cheveux. Les membres
            // n'ont qu'un os par sommet : la hauteur donne le coude et le genou.
            float tenue=fract(dot(o.p.xz,float2(.3719f,.7351f)));
            bool ete=v.climat.z==1.f,assise=o.teinte.w>18.06f;
            if(ete){
                bool bras=os==2u||os==3u||os==18u||os==19u,jambe=os==4u||os==5u||os==16u||os==17u;
                bool genou=assise?(p.y<-.09f||p.z>.33f):p.y<.56f;
                if(t==1u&&bras&&(assise?p.y+.963f:p.y)<1.31f&&tenue<.82f)t=0u;
                if(t==2u&&jambe&&genou&&fract(7.f*tenue)<.60f)t=0u;
            }
            bool bonnet=v.climat.z==3.f&&t>3u&&tenue<.66f;
            float yeux=(assise?p.y+.963f:p.y)-1.692f;
            bool lunettes=ete&&t==0u&&os==1u&&p.z>.045f&&abs(yeux)<.0205f&&v.climat.x>.5f&&fract(11.f*tenue)<.55f;
            if(t==0u)teinte.xyz=mix(float3(.138,.067,.039),float3(.71,.406,.244),k);
            else if(t==2u)teinte.xyz=mix(float3(.024,.033,.051),float3(.132,.118,.089),k);
            else if(t==3u)teinte.xyz=float3(.034,.031,.029);
            else if(t!=1u)teinte.xyz=mix(float3(.024,.018,.012),float3(.135,.071,.028),k);
            if(bonnet)teinte.xyz=.05f+.55f*saturate(float3(sin(41.f*tenue),sin(41.f*tenue+2.1f),sin(41.f*tenue+4.2f)));
            else if(lunettes)teinte.xyz=float3(.010f,.010f,.013f);
            else if(ete&&t==1u)teinte.xyz=min(1.45f*teinte.xyz+.05f,.85f);
            else if(ete&&t==2u)teinte.xyz=mix(teinte.xyz,float3(.34,.29,.20),.65f*fract(5.f*tenue));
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
        flags=o.p.w;
        if(est(flags,5.f)){
            // Ampoule de Noël : éclat lent, décalé d'une ampoule à l'autre. Loin,
            // elle garde un pixel au lieu de scintiller par intermittence.
            float phase=fract(dot(o.p.xyz,float3(.731f,.517f,.377f)));
            teinte.xyz*=(.34f+.66f*smoothstep(-.45f,.35f,sin(6.283f*phase+(.8f+.7f*phase)*v.temps.z)))*mix(.36f,1.f,v.climat.x);
            p*=clamp(distance(v.oeil.xyz,o.p.xyz)*.0135f,1.f,4.f);
            flags=2.f;
        }
        p=o.p.xyz+o.a.xyz*p.x+o.b.xyz*p.y+o.c.xyz*p.z;
        n=o.a.xyz*(o.a.w*n.x)+o.b.xyz*(o.b.w*n.y)+o.c.xyz*(o.c.w*n.z);
    }
    return {projet(p,v),p,n,float2(float(type),flags),teinte};
}
inline half4 vivant(Trace f,constant Vue& v,float3 base,float3 soleil,float3 vue,float3 n,
                    float d,texture2d<float> fibres,sampler filtre){
    uint couche=est(f.uv.x,8.f)?36u:uint(round(f.teinte.w));
    if(couche){
        float grain=motif(fibres,filtre,f.p.xy*.51f+f.p.z*.31f,couche,d,f.pos.xy,v).y;
        base*=.876f+.248f*grain;
    }
    float3 c=base*(diffus(v)*(.67f+.25f*n.y)+soleil*.69f*saturate(.07f+.93f*dot(n,v.soleil.xyz)));
    float bord=1.f-saturate(dot(n,vue));
    c+=soleil*(.012f+.024f*v.temps.w)*(bord*bord*bord)*saturate(dot(n,v.soleil.xyz));
    return half4(half3(voile(film(c),d,v)),1);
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
// Garrigue de Marseille (decor.cjs, solVille) : densité des touffes au point et
// trente centimètres vers le soleil, d'où leur côté éclairé et leur ombre portée,
// puis deux tirages de teinte. Dérivées de l'appelant, prises hors des branches.
inline float4 semis(texture2d<float> bruit,float2 uv,float2 dx,float2 dy,float2 versSoleil){
    float4 a=bruit.sample(sRepet,uv*.0017f,gradient2d(dx*.0017f,dy*.0017f));
    float4 b=bruit.sample(sRepet,uv.yx*.0071f,gradient2d(dx.yx*.0071f,dy.yx*.0071f));
    float4 c=bruit.sample(sRepet,(uv+versSoleil)*.0017f,gradient2d(dx*.0017f,dy*.0017f));
    return float4(.62f*float2(a.r,c.r)+.38f*b.g,a.b,b.b);
}
// Grêlons tombés (scene.js) : des perles de glace de 1 à 3 cm, une par maille au
// plus. Quand la maille passe sous le pixel, ou que la vitesse l'étire, il ne reste
// que leur part moyenne de blanc : ni scintillement ni damier.
inline float perles(float2 p,float maille,float part,float empreinte,uint graine){
    float m=empreinte/maille;
    if(m>1.3f)return .125f*part;
    float2 q=p/maille,c=floor(q),u=q-c-.5f;
    uint g=entier(uint(int(c.x))*73856093u^uint(int(c.y))*19349663u^graine);
    float r=.12f+.0006f*float(g&255u),flou=.5f*m+.03f;
    float2 o=(float2(float((g>>16u)&255u),float(g>>24u))*.0039216f-.5f)*(1.f-2.f*r);
    float la=float((g>>8u)&255u)<255.f*part?1.f:0.f;
    return mix(la*(1.f-smoothstep(r-flou,r+flou,length(u-o))),.125f*part,smoothstep(.35f,1.3f,m));
}
inline float3 grelonsAuSol(float3 base,float2 p,float part,float empreinte,constant Vue& v){
    float2 parts=part*partsGrele(v).yz;
    float glace=parts.x,eau=parts.y*(1.f-v.temps.w);
    float a=perles(p,.092f,glace,empreinte,7u);
    float b=perles(float2(.8f*p.x-.6f*p.y,.6f*p.x+.8f*p.y),.063f,glace,empreinte,61u);
    return mix(base*(1.f-.38f*eau),float3(.70f,.76f,.83f),.9f*(a+b-a*b));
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
    bool terrain=est(f.uv.x,0.f),chaussee=est(f.uv.x,1.f),ouvrage=est(f.uv.x,4.f);
    if(terrain&&d>=612.f)return panorama(f.pos.xy,v,bruit);
    float3 vue=delta/max(d,.01f),n=normalize(f.n);
    float3 base=f.teinte.rgb;
    // Façades, tribunes et ouvrages du décor : récepteur décalé selon la
    // normale. Terrain, eau et faune gardent le biais seul.
    float e=eclat(f.p,v,ombres,.00076f,float2(0),ouvrage?n:float3(0));
    float3 astre=source(v)*e,soleil=astre;
    phares(base,soleil,d,vue,v);
    if(est(f.uv.y,4.f))base=f.teinte.rgb; // une lampe a sa couleur : les phares la délavaient
    if(f.uv.x>4.5f)return vivant(f,v,base,soleil,vue,n,d,fibres,filtre);
    if(est(f.uv.x,2.f)){
        // Eau libre et banquise du Baïkal. À vent nul, une pluie même
        // légère entretient les rides courtes, jamais la houle entière.
        bool gele=v.cimes.w==2.f&&v.climat.z==3.f;
        float vent=gele?0.f:min(2.6f,v.climat.y);
        float2 houle=bruit.sample(lin,f.p.xz*float2(.004,.012)+v.temps.z*vent*float2(.001,.0012)).rg;
        float2 onde=bruit.sample(lin,f.p.xz*float2(.022,.038)-v.temps.z*(vent+.6f*v.temps.w)*float2(.001,.0005)).ba;
        float2 pente=(houle-.5f)*(.025f+.123f*vent)+(onde-.5f)*(.017f+.04f*vent+.068f*v.temps.w);
        if(gele){base=mix(float3(.092,.20,.235),float3(.74,.867,.91),smoothstep(.31f,.68f,houle.x));pente*=.14f;}
        n=normalize(float3(pente.x,1,pente.y));
        // Même azur et même brume que le panorama, à toute heure. Sur une eau
        // ridée, un regard rasant rencontre surtout le flanc des vagues : il
        // renvoie le ciel une dizaine de degrés au-dessus de l'horizon, et le
        // miroir n'y est jamais entier. La glace garde le sien.
        float angle=saturate(dot(n,vue)),fresnel=.055f+(gele?.89f:.61f)*pow(1.f-angle,5.f);
        float3 r=reflect(-vue,n);
        float midi=smoothstep(.25f,.82f,v.climat.w);
        float3 azur=mix(float3(.105,.235,.48),float3(.049,.188,.456),midi);
        float3 brume=mix(float3(.95,.62,.381),float3(.574,.735,.909),midi);
        float3 ciel=mix(brume,azur,smoothstep(-.084f,.51f,r.y+(gele?0.f:.17f)));
        ciel=mix(ciel,float3(.285,.318,.377),.67f*v.temps.w);
        float reflet=pow(saturate(dot(r,v.soleil.xyz)),340.f);
        float3 c=mix(base*(diffus(v)+soleil*.13f),ciel*mix(.039f,1.f,v.climat.x),fresnel)+reflet*soleil;
        return half4(half3(voile(film(c),d,v)),1);
    }
    bool route=chaussee&&(abs(f.teinte.w-21.125f)<.12f||abs(f.teinte.w-14.25f)<.12f);
    float2 pose=v.axe.xz*(v.axe.w*.0083f);
    float grele=v.decalage.w>0.f&&n.y>.6f&&(terrain||chaussee)?v.gazon.w:0.f;
    float trame=max(length(dfdx(f.p.xz)),length(dfdy(f.p.xz)))+.5f*length(pose);
    if(route){
        // Les nuances de gomme et les reprises du revêtement viennent
        // du ruban de FERRO, sur la chaussée et sur la voie des stands.
        float4 grain=motifFile(fibres,filtre,f.p.xz*.26f,pose*.26f,lecturesGrain(v),43u,d,f.pos.xy,v);
        // Des nappes de plusieurs mètres : à 250 km/h, elles glissent au lieu
        // de changer à chaque image.
        float4 zones=bruit.sample(lin,f.p.xz*.0007f);
        float4 granulats=motifFile(fibres,filtre,f.p.xz*.032f,pose*.032f,16.f,4u,d,f.pos.xy,v);
        float dehors=v.gazon.w;
        float3 galerie=float3(.43,.334,.227)*(.79f+.21f*cos((f.p.x+f.p.z)*.36f));
        base*=.27f+.88f*grain.r+.54f*granulats.b;
        // Les roues et le passage balaient la chaussée : elle en garde moins.
        if(grele>0.f)base=grelonsAuSol(base,f.p.xz,.26f*grele,trame,v);
        float3 naturel=base*(diffus(v)+soleil*saturate(dot(n,v.soleil.xyz)));
        if(v.temps.w<1.f)naturel=enrobeSec(naturel,n,vue,e,grain,granulats,v);
        float3 c=film(mix(base*galerie,naturel,dehors));
        if(v.temps.w>0.f&&dehors>0.f)c=filmEau(c,f.pos.xy,n,vue,e,v.temps.w*dehors,grain,zones,granulats,reflet,v);
        return half4(half3(voile(c,d+dehors*mirage(f.pos.xy,dot(n,vue),d,v),v)),alphaEau(v.temps.w>0.f&&dehors>0.f,v));
    }
    uint couche=coucheSite(f.teinte.w,f.teinte.rgb,n.y);
    bool roche=couche==2u||couche==14u;
    // Le sol de Marseille (25,25 à 25,375) a la portée du panorama : decor.cjs.
    bool cite=abs(f.teinte.w-25.3125f)<.12f;
    float maquis=cite?saturate((f.teinte.w-25.25f)*8.f):0.f;
    // Le motif se lit à plat, glissé vers « cap » à mesure que le sol descend. Un
    // versant qui regarde ailleurs l'étirait en longues traînées : chaque pente
    // prend donc celui des quatre caps qui lui fait face, et l'étirement reste
    // sous 1,4. Deux caps se fondent près de leur limite ; le sol peu incliné et
    // les objets gardent le premier.
    float2 cap=float2(-.84f,-.53f),travers=float2(-.53f,.84f);
    float face=dot(n.xz,cap),cote=dot(n.xz,travers);
    float raide=ouvrage?0.f:smoothstep(.22f,.36f,length(n.xz));
    float partage=raide*smoothstep(-.06f,.06f,abs(cote)-abs(face));
    float3 poids=float3(1.f-raide,raide-partage,partage);
    if(face>0.f)poids=float3(poids.x+poids.y,0,poids.z);
    float3 px=dfdx(f.p),py=dfdy(f.p),pas=.3f*(v.soleil.xyz-n*dot(n,v.soleil.xyz));
    float empreinte=max(length(px),length(py));
    // Le premier cap couvre presque tout le sol : il garde les dérivées du
    // matériel. Les deux autres se lisent dans les seules pentes qui les montrent.
    float lectures=lecturesGrain(v);
    float2 aplat=f.p.xz-f.p.y*cap;
    float4 grain=poids.x*motifFile(fibres,filtre,aplat*.142f,pose*.142f,lectures,couche,d,f.pos.xy,v);
    float4 nappe=poids.x*bruit.sample(lin,aplat*.0021f),touffes=float4(0);
    for(int i=0;i<3;++i){
        float part=i==0?poids.x:i==1?poids.y:poids.z;
        if(part<=0.f)continue;
        float2 vers=i==0?cap:i==1?-cap:cote<0.f?-travers:travers;
        float2 uv=f.p.xz-f.p.y*vers,dx=px.xz-px.y*vers,dy=py.xz-py.y*vers;
        if(i>0){
            grain+=part*motifPente(fibres,filtre,uv*.142f,dx*.142f,dy*.142f,pose*.142f,lectures,couche,d,f.pos.xy,v);
            nappe+=part*bruit.sample(lin,uv*.0021f,gradient2d(dx*.0021f,dy*.0021f));
        }
        if(maquis>0.f)touffes+=part*semis(bruit,uv,dx,dy,pas.xz-pas.y*vers);
    }
    float k=ouvrage?.18f:.52f;
    base*=1.f+k*(grain.g+.84f*nappe.x-.92f);
    // Strates. Leur empreinte se mesure hors de la branche : au bord d'une
    // plaque de roche la dérivée y est indéfinie, et le raccord se pointillait.
    // Les lits ondulent et s'interrompent : réguliers, ils rayaient les pentes.
    float ligne=f.p.y*.71f+.085f*f.p.x+1.5f*nappe.g,flouLigne=fwidth(ligne);
    bool terre=(f.uv.x<1.5f||cite)&&(couche<=5u||couche>=44u);
    if(roche||terre){
        float relie=roche?.32f:.177f;
        float3 pente=float3(grain.x+nappe.y-1.f,grain.z-.5f,grain.y+nappe.x-1.f);
        n=normalize(n+relie*pente);
        float humide=v.temps.w*v.gazon.w*(.58f+.42f*nappe.y);
        float blancheur=smoothstep(.48f,.78f,base.b);
        base*=1.f-.35f*humide*(1.f-blancheur);
        if(roche){
            float veine=abs(fract(ligne)-.5f);
            base*=1.f-.16f*smoothstep(.30f,.62f,nappe.b)*(1.f-smoothstep(.003f,.075f+flouLigne,veine));
        }
    }
    // Touffes rondes de kermès et de lentisque, herbe sèche autour. Le seuil
    // s'élargit avec l'empreinte du pixel : au loin, où le bruit se fond en sa
    // moyenne, la pente garde la même part de vert sans scintiller.
    if(maquis>0.f){
        float ecart=.34f*(grain.g-.5f),seuil=mix(.80f,.53f,maquis);
        float flou=mix(.022f,.28f,saturate(.6f*empreinte));
        float touffe=smoothstep(seuil-flou,seuil+flou,touffes.x+ecart);
        float portee=smoothstep(seuil-flou,seuil+flou,touffes.y+ecart)*(1.f-touffe);
        float eclaire=saturate(.5f+5.f*(touffes.x-touffes.y));
        base=mix(base,float3(.230,.200,.122),.45f*maquis*smoothstep(.46f,.66f,touffes.z));
        base*=1.f-.46f*portee;
        float3 feuille=mix(float3(.058,.072,.032),float3(.098,.098,.060),touffes.w);
        base=mix(base,feuille*(.35f+1.15f*eclaire)*(.50f+1.0f*grain.g),touffe);
        n=normalize(n+.8f*touffe*float3(grain.x-.5f,.10f,touffes.w-.5f));
    }
    if(grele>0.f)base=grelonsAuSol(base,f.p.xz,grele,trame,v);
    float3 lumiere=diffus(v)*(.68f+.32f*saturate(n.y))+soleil*saturate(dot(n,v.soleil.xyz));
    // Les phares éclairent la face d'un objet tournée vers la voiture.
    if(ouvrage&&v.climat.x<1.f)
        lumiere+=(soleil-astre)*max(0.f,.72f*saturate(dot(n,vue))-saturate(dot(n,v.soleil.xyz)));
    if(f.uv.y>2.5f)lumiere=float3(.34f,.286f,.207f)*(.9f+.25f*n.y);
    float3 c=base*lumiere;
    if(ouvrage&&(couche==17u||couche==22u||couche==23u||couche==31u)){
        float metal=pow(saturate(dot(reflect(-vue,n),v.soleil.xyz)),45.f);
        float face=saturate(dot(n,vue));
        float fresnel=(1.f-face)*(1.f-face);
        float patine=.82f+.36f*grain.r;
        c+=soleil*metal*(.38f+.21f*v.temps.w)*patine+diffus(v)*(.33f*smoothstep(.69f,.95f,n.y)+.16f*fresnel);
    }
    if(est(f.uv.y,2.f)||est(f.uv.y,4.f))c+=2.9f*base;
    bool mouille=chaussee&&n.y>.72f&&v.temps.w*v.gazon.w>0.f&&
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

// Bâti de Marseille (bati.cjs, Bati.hpp) : triangles en coordonnées monde,
// une fiche par immeuble. « programme » porte la portée de l'anneau en mètres.
struct BatiSommet {packed_float3 p;uint normale,facade,mot;};
struct Immeuble {uint mur,toit,menuiserie,accent;float sol,egout,rdc,etage,travee,recul;uint style,graine;};
struct Mur {
    float4 pos [[position]];
    float3 p;
    float3 n;
    // Abscisse le long du mur et hauteur de façade (m) ; hauteur au-dessus du
    // pied de l'immeuble ou, sur un mur, distance du garde-corps qui le
    // précède ; fondu de portée (1 de près, 0 à la coupe).
    float4 uv;
    float4 teinte [[flat]];
    // Longueur du mur ou du rampant au 1/8 m (10 bits) ; drapeaux du mur
    // (rue, aveugle, égout, puis trois bits de vis-à-vis) ou genre de saillie
    // (6 bits) ; partie (2 bits) : 0 mur, 1 tuiles, 2 toit plat, 3 saillie ;
    // couche de matière (6 bits), la même pour toute la face.
    uint mot [[flat]];
    uint immeuble [[flat]];
    // Fiche de l'immeuble : rez-de-chaussée, étage, travée et égout (m) ;
    // style, graine, pigments des volets et des stores.
    float4 gabarit [[flat]];
    uint4 fiche [[flat]];
};
inline float4 pigmentBati(uint x){
    float3 c=float3(uint3(x,x>>8u,x>>16u)&255u)/255.f;
    return float4(c*c,float(x>>24u)*.125f);
}
// Motifs de façade intégrés sur l'empreinte du pixel (« flou », en mètres de
// façade) : nets de près, ramenés à leur moyenne exacte au loin. Rien ne
// scintille, et une fenêtre lointaine reste un rectangle de la bonne valeur.
inline float bande(float t,float a,float b,float flou){
    return saturate((min(t+.5f*flou,b)-max(t-.5f*flou,a))/flou);
}
inline float cumulBaies(float t,float pas,float large,float utile){
    t=clamp(t,0.f,utile);
    float k=floor(t/pas);
    return k*large+clamp(t-k*pas-.5f*(pas-large),0.f,large);
}
// Créneaux de largeur « large » centrés dans chaque travée de [0, utile].
inline float baies(float t,float pas,float large,float utile,float flou){
    return saturate((cumulBaies(t+.5f*flou,pas,large,utile)-cumulBaies(t-.5f*flou,pas,large,utile))/flou);
}
// Traits de demi-largeur « demi » répétés tous les « pas ».
inline float raies(float t,float pas,float demi,float flou){
    float ecart=t-pas*floor(t/pas+.5f);
    return mix(bande(ecart,-demi,demi,min(flou,pas)),2.f*demi/pas,smoothstep(.5f,1.f,flou/pas));
}
// Lames de persienne : le dessus de chaque lame prend le jour, le vide qui
// la sépare de la suivante reste dans l'ombre. Moyenne .88.
inline float lamelles(float t,float pas,float flou){
    float s=fract(t/pas);
    float profil=(.50f+.62f*smoothstep(0.f,.55f,s))*(1.f-.45f*smoothstep(.80f,.97f,s));
    return mix(profil,.88f,smoothstep(.2f,.5f,flou/pas));
}
// Génoise : rangs de tuiles canal en encorbellement sous l'égout. Rend la
// part d'ombre des canaux vus par leur bout, « h » mètres au-dessus du mur.
inline float genoise(float u,float h,float2 flou){
    float rangee=floor(h/.115f);
    float2 c=float2(fract(u/.19f+.5f*rangee)-.5f,fract(h/.115f));
    float vide=1.f-smoothstep(.70f,1.f,length(float2(c.x*2.3f,c.y*1.12f)));
    return mix(vide,.44f,smoothstep(.25f,.6f,max(flou.x/.19f,flou.y/.115f)));
}
// Coulures sous une source (égout, bandeau), « chute » mètres plus bas.
// Force et longueur viennent du bruit ; les filets arrivent par paquets et
// l'enduit reste propre entre deux paquets.
inline float coulure(float chute,float longueur,float4 coule,float4 nappe){
    float l=longueur*(.15f+1.2f*coule.g);
    return smoothstep(.62f,.95f,coule.r)*smoothstep(.36f,.72f,nappe.b)*step(0.f,chute)*(1.f-smoothstep(.1f*l,l,chute));
}
// Enseignes peintes. Capitales de 5 × 6 cases, une case par bit, de gauche à
// droite et de haut en bas. Mots communs du commerce, aucune marque : cinq
// bits par lettre, six lettres par entier, la longueur dans les bits 30-31.
// TABAC BAR PRESSE PHARMACIE BOULANGERIE COIFFEUR PIZZA GLACES HOTEL CAFE
// EPICERIE POISSONS GARAGE RESTAURANT BRASSERIE LIBRAIRIE FLEURS OPTIQUE
// PRIMEURS SNACK BOUCHERIE LAVERIE CREPERIE BAZAR TRAITEUR CHAUSSURES
// JOUETS VINS CORDONNERIE SERRURERIE ACCASTILLAGE MODE.
inline float caseLettre(uint dessin,float2 c){
    return c.x<0.f||c.x>4.f||c.y<0.f||c.y>5.f?0.f:float((dessin>>uint(5.f*clamp(c.y,0.f,5.f)+clamp(c.x,0.f,4.f)))&1u);
}
// Encre d'une rangée de cases intégrée sur un pixel large de « w » cases.
inline float rangeeLettre(uint dessin,float y,float x,float w){
    uint ligne=y<0.f||y>5.f?0u:(dessin>>uint(5.f*clamp(y,0.f,5.f)))&31u;
    float4 i=float4(0,1,2,3),bits=float4(uint4(ligne,ligne>>1u,ligne>>2u,ligne>>3u)&1u);
    float4 parts=saturate(min(x+.5f*w,i+1.f)-max(x-.5f*w,i));
    return (dot(bits,parts)+float((ligne>>4u)&1u)*saturate(min(x+.5f*w,5.f)-max(x-.5f*w,4.f)))/w;
}
inline float enseigne(float2 p,uint tirage,float place,float2 flou){
    constexpr uint police[27]={0x0u,0x231fc62eu,0x1f18be2fu,0x3c10843eu,0x1f18c62fu,0x3e10bc3fu,0x210bc3fu,0x3d18e43eu,0x2318fe31u,
        0x1c42108eu,0xc94211cu,0x23149d31u,0x3e108421u,0x231ad771u,0x231cd671u,0x1d18c62eu,0x217c62fu,0x2c9ac62eu,0x2297c62fu,
        0x1f08383eu,0x842109fu,0x1d18c631u,0x8a8c631u,0x23bad631u,0x22a21151u,0x8422a31u,0x3e11111fu};
    constexpr uint mots[64]={0x40308834u,0x40000000u,0xc0004822u,0x0u,0x8b399650u,0x40000000u,0x42d90510u,0x80001523u,0xdc1655e2u,
        0x8054c8a7u,0xa6325e3u,0x80000255u,0x401d6930u,0x40000000u,0xa6518587u,0x40000000u,0x40c2d1e8u,0x40000000u,0x29823u,
        0x40000000u,0x2451a605u,0x800000a9u,0x1f39a5f0u,0x8000026eu,0x8a70c827u,0x40000000u,0xaa1a4cb2u,0x800a3832u,0x4b398642u,
        0x80001532u,0x5219092cu,0x80001532u,0xa72a9586u,0x40000000u,0xeb14d20fu,0x40000005u,0x2a56a650u,0x80000272u,0x40b185d3u,
        0x40000000u,0x4a81d5e2u,0x80001532u,0xd322d82cu,0x40000005u,0x24581643u,0x800000a9u,0x4120e822u,0x40000000u,0xb448654u,
        0x80000255u,0xa73a8503u,0x80099655u,0xa742d5eau,0x40000000u,0x9b936u,0x40000000u,0xdcf249e3u,0x8054c8aeu,0xa55948b3u,
        0x8002a645u,0x29308c61u,0xca70b189u,0x291edu,0x40000000u};
    uint mot=tirage&31u,debut=mots[2u*mot],reste=mots[2u*mot+1u];
    float nombre=float((debut>>30u)|((reste>>30u)<<2u)),cases=6.f*nombre-1.f;
    float pas=min(.056f,place/cases);
    float2 q=float2(p.x/pas+.5f*cases,3.f-p.y/(1.12f*pas));
    float rang=clamp(floor(q.x/6.f),0.f,nombre-1.f);
    uint k=uint(rang);
    uint dessin=police[min(((k<6u?debut:reste)>>(5u*(k<6u?k:k-6u)))&31u,26u)];
    // Lecture entre quatre cases : les angles et les diagonales s'arrondissent.
    q=float2(q.x-6.f*rang,q.y)-.5f;
    float2 c=floor(q),f=q-c;
    float encre=mix(mix(caseLettre(dessin,c),caseLettre(dessin,c+float2(1,0)),f.x),
                    mix(caseLettre(dessin,c+float2(0,1)),caseLettre(dessin,c+float2(1,1)),f.x),f.y);
    float2 grain=flou/pas;
    float net=saturate((encre-.43f)/max(.9f*max(grain.x,grain.y),.16f)+.5f);
    // Rue prise en enfilade : le pixel couvre bien plus de largeur que de
    // hauteur. Intégrer chaque rangée dans ce sens garde le mot lisible.
    float w=max(grain.x,.25f);
    float etroit=mix(rangeeLettre(dessin,c.y,q.x+.5f,w),rangeeLettre(dessin,c.y+1.f,q.x+.5f,w),f.y);
    net=mix(net,etroit,smoothstep(.30f,.60f,grain.x));
    // Au loin, l'encre moyenne de la police, estompée aux bouts du mot : un
    // rectangle net se lisait comme une case vide.
    float etendue=cases*pas;
    float moyen=.40f*saturate((.5f*etendue-abs(p.x))/max(.35f*etendue,flou.x)+.5f)*bande(p.y,-3.36f*pas,3.36f*pas,flou.y);
    return mix(net,moyen,max(smoothstep(1.4f,2.8f,grain.x),smoothstep(.55f,1.3f,grain.y)));
}
// Fond de vitrine. « q » est la position sur la glace, « b » sur le fond,
// 60 cm plus loin : étagères garnies, rideau à mi-hauteur sous une salle
// éclairée, ou affiches collées devant une boutique sombre.
inline float3 etalage(float2 q,float2 b,float appui,float linteau,uint cle,float3 accent,float tirage,float net,float2 flou){
    float flouMax=max(flou.x,flou.y);
    float3 fond;
    if(tirage<.50f){
        float2 g=float2(b.x/.21f,(b.y-appui)/.44f),i=floor(g);
        float h=alea(cle^(uint(i.x+64.f)*0x9e3779b1u)^(uint(i.y+16.f)*0x85ebca6bu));
        g-=i;
        float article=step(g.y,.28f+.55f*h)*step(abs(g.x-.5f),.43f);
        // Cartons, bocaux et tissus : du crème au brun, rarement une couleur vive.
        float3 marchandise=mix(float3(.42,.36,.26),float3(.14,.085,.05),fract(7.f*h));
        marchandise=mix(marchandise,fract(13.f*h)<.5f?float3(.40,.09,.06):float3(.10,.20,.19),step(.66f,fract(5.f*h)));
        fond=mix(float3(.20,.165,.12),accent,.18f);
        if(tirage<.10f){
            // Fleuriste : bouquets ronds sur un feuillage, seaux dessous.
            float2 rond=(g-float2(.5f,.52f))*float2(1.f,1.25f);
            article=max(1.f-smoothstep(.30f,.44f,length(rond)),step(g.y,.22f)*step(abs(g.x-.5f),.22f));
            float3 fleur=fract(3.f*h)<.34f?float3(.62,.10,.16):fract(3.f*h)<.60f?float3(.66,.48,.10):fract(3.f*h)<.82f?float3(.66,.60,.56):float3(.40,.16,.42);
            marchandise=g.y<.24f?float3(.16,.17,.17):mix(float3(.07,.16,.05),fleur,.35f+.65f*step(.45f,fract(9.f*g.x+7.f*g.y+5.f*h)));
            fond=float3(.06,.085,.05);
        }
        fond=mix(fond,marchandise,mix(.50f,article,1.f-smoothstep(.3f,.8f,flouMax/.21f)));
        fond*=1.f-.55f*raies(b.y-appui,.44f,.016f,flou.y);
    }else if(tirage<.78f){
        float2 l=float2(b.x-1.15f*floor(b.x/1.15f+.5f),b.y-linteau+.50f);
        float lustre=1.f-smoothstep(.04f,.13f+flouMax,length(l));
        fond=float3(.105,.085,.06)+float3(.55,.40,.20)*lustre;
        float3 toile=mix(float3(.56,.53,.45),accent,tirage<.64f?.7f:0.f)*(.84f+.16f*cos(44.f*q.x)*net);
        fond=mix(fond,toile,bande(q.y,appui,appui+.52f*(linteau-appui),flou.y));
    }else{
        float i=floor(q.x/.84f+.5f),h=alea(cle^(uint(i+32.f)*0x27d4eb2fu));
        float2 a=float2(q.x-.84f*i,q.y-appui-.82f-.10f*h);
        float affiche=bande(a.x,-.25f,.25f,flou.x)*bande(a.y,-.35f,.35f,flou.y)*(h>.35f?1.f:0.f);
        float titre=bande(a.y,.10f,.24f,flou.y)*bande(a.x,-.19f,.19f,flou.x);
        float3 papier=h<.58f?float3(.52,.46,.32):h<.78f?float3(.48,.13,.08):float3(.13,.24,.34);
        // Salle : comptoir de bois, mur du fond plus clair sous les lampes.
        fond=mix(float3(.055,.048,.04),float3(.20,.165,.115),smoothstep(appui+.5f,linteau-.2f,b.y));
        fond=mix(fond,float3(.16,.09,.045),bande(b.y,appui-1.f,appui+.62f,flou.y));
        fond*=1.f-.4f*raies(b.x,1.6f,.04f,flou.x);
        fond=mix(fond,mix(papier,float3(.62,.60,.54),titre),affiche);
    }
    return fond;
}
// Gros œuvre des monuments du Vieux-Port. « y » monte du sol, « taille » donne
// la longueur du mur et sa hauteur. Cinq appareils (APPAREIL de bati.cjs) :
// fort (0) avec cordon et embrasures, clocher (1) aux baies cintrées, assises
// de deux tons de la Major (2), résille du musée (3), béton lisse (4).
inline float3 appareil(float3 base,float2 p,float2 taille,float2 flou,uint sorte,uint graine,float4 nappe,float4 coule){
    float haut=taille.y-p.y;
    if(sorte==3u){
        // Résille de béton sombre : des mailles d'un à trois mètres, le verre
        // derrière. Au loin, sa moyenne.
        float maille=smoothstep(.40f,.56f,nappe.g+.35f*(coule.b-.5f));
        maille=mix(maille,.5f,smoothstep(.8f,2.4f,max(flou.x,flou.y)));
        return mix(base,float3(.030,.036,.044),.82f*maille*bande(p.y,.6f,taille.y-.8f,flou.y));
    }
    if(sorte==4u){
        base*=1.f-.22f*max(raies(p.y,3.2f,.012f,flou.y),raies(p.x,4.8f,.012f,flou.x));
        return base*(1.f-.10f*coulure(haut,2.6f,coule,nappe));
    }
    // Pierres d'une assise sur l'autre décalées d'un demi-module, le ton de
    // chacune tiré au sort ; de grandes reprises plus claires ou plus grises.
    float2 module=sorte==0u?float2(.78f,.39f):float2(.94f,.36f);
    float assise=floor(p.y/module.y),x=p.x+(fract(.5f*assise)<.25f?0.f:.5f*module.x);
    uint cle=graine^(uint(assise+400.f)*73856093u)^(uint(floor(x/module.x)+64.f)*19349663u);
    float net=1.f-smoothstep(.25f,.6f,flou.x/module.x);
    base*=1.f+.17f*(alea(cle)-.5f)*net;
    base=mix(base,base*float3(.80,.82,.84),.5f*smoothstep(.45f,.70f,nappe.b));
    if(sorte==2u)base=mix(base,float3(.155,.185,.155),.80f*raies(p.y,2.16f,.36f,flou.y));
    base*=1.f-.24f*max(raies(p.y,module.y,.009f,flou.y),raies(x,module.x,.009f,flou.x));
    // Coulures sombres sous la crête, pied verdi par l'humidité.
    base*=1.f-.30f*coulure(haut,.55f*taille.y,coule,nappe);
    base*=1.f-.16f*(1.f-smoothstep(0.f,2.6f,p.y))*(.5f+nappe.a);
    if(sorte==0u){
        // Cordon arrondi au pied du parapet, puis une embrasure tous les
        // 13 m : ébrasement dans l'ombre, jour étroit au fond.
        base=mix(base,base*1.22f+.015f,bande(haut,1.70f,1.98f,flou.y));
        float rang=floor(p.x/13.f),decale=p.x-13.f*(rang+.5f),bas=.60f*taille.y;
        bool percee=taille.y>6.f&&rang>=0.f&&13.f*(rang+1.f)<=taille.x+3.f&&(entier(graine^uint(rang)*0x9e3779b1u)&3u)!=0u;
        if(percee){
            base*=1.f-.48f*bande(decale,-.58f,.58f,flou.x)*bande(p.y,bas-.12f,bas+1.02f,flou.y);
            base=mix(base,float3(.020,.018,.017),bande(decale,-.19f,.19f,flou.x)*bande(p.y,bas+.12f,bas+.86f,flou.y));
        }
    }else if(sorte==1u){
        // Beffroi : une baie cintrée par face, deux sur les faces larges.
        base=mix(base,base*1.16f,bande(haut,.30f,.62f,flou.y));
        float n=taille.x>6.f?2.f:1.f,pas=taille.x/n,dx=p.x-pas*(clamp(floor(p.x/pas),0.f,n-1.f)+.5f);
        float demi=min(.82f,.26f*pas),naissance=haut-2.3f;
        float baie=max(bande(dx,-demi,demi,flou.x)*bande(naissance,0.f,3.4f,flou.y),
                       saturate((demi-length(float2(dx,naissance)))/max(max(flou.x,flou.y),.03f)+.5f)*step(naissance,0.f));
        base=mix(base,float3(.030,.027,.024),taille.x>2.2f?baie:0.f);
    }
    return base;
}
// Monuments éclairés la nuit : projecteurs chauds au pied, plus faibles en haut.
inline float3 embrase(float y,float egout,constant Vue& v){
    return float3(1.f,.66,.34)*((1.f-v.climat.x)*(.16f+.62f*exp(-max(y,0.f)/(3.f+.35f*egout))));
}
// Ciel renvoyé par une vitre ou un mur mouillé, dans les tons de voile().
inline float3 cielVitre(float3 r,constant Vue& v){
    float midi=smoothstep(.29f,.92f,v.climat.w);
    float3 horizon=mix(float3(.84,.701,.54),float3(.74,.795,.846),midi);
    float3 zenith=mix(float3(.36,.42,.57),float3(.19,.33,.60),midi);
    float3 ciel=mix(horizon,zenith,saturate(1.7f*r.y));
    ciel=mix(ciel,float3(.608,.632,.663),.75f*v.temps.w);
    // Vers le bas, la vitre renvoie la chaussée et le pied des immeubles.
    ciel*=.30f+.70f*smoothstep(-.22f,.04f,r.y);
    return ciel*mix(float3(.092,.135,.223),float3(1),v.climat.x);
}
vertex Mur batiment(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],device const BatiSommet* sommets [[buffer(1)]],
                    device const Immeuble* immeubles [[buffer(2)]],constant uint& programme [[buffer(3)]]){
    BatiSommet t=sommets[id];
    uint u=t.normale,partie=u>>30u,genre=t.mot>>26u,numero=t.mot&65535u;
    float3 n=float3(int3(u<<22u,u<<12u,u<<2u)>>22)/511.f;
    float2 facade=float2(int2(int(t.facade<<16u),int(t.facade))>>16)/64.f;
    Immeuble m=immeubles[numero];
    uint mot=(t.mot>>16u)|(partie<<16u);
    // Teinte de la partie : enduit, couverture (génoise comprise), toile des
    // stores et devantures. Un garde-corps garde la teinte du mur, que le
    // fragment peint entre les barreaux dès qu'ils sont trop fins.
    uint x=m.mur;
    if(partie==1u||partie==2u||(partie==3u&&genre==0u))x=m.toit;
    if(partie==3u&&(genre==6u||genre==7u))x=m.accent;
    float4 teinte=pigmentBati(x);
    float3 p=t.p;
    // Fondu de portée. Les saillies, fines, ne restent en trame que sur les
    // derniers mètres ; un volume entier a besoin de plus de chemin.
    float portee=float(programme&65535u);
    if((programme&65536u)!=0u){
        float2 face=normalize(v.oeil.xz-p.xz);
        float2 axe=float2(-face.y,face.x);
        float2 taille=float2(float(t.facade&65535u),float(t.facade>>16u))/64.f;
        float largeur=length(axe*taille);
        p.xz+=axe*((float(u)-.5f)*largeur);
        n=float3(face.x,0.f,face.y);
        facade=float2(float(u)*largeur,p.y-m.sol);
        mot=uint(clamp(largeur*8.f,1.f,1023.f))|0x80000000u;
    }
    float fondu=1.f-smoothstep((partie==3u?.965f:.86f)*portee,portee,distance(p,v.oeil.xyz));
    float4 ecran=projet(p,v);
    // Murs, toits et solides fermés vus de dos : repoussés derrière le plan
    // lointain, donc ni tramés ni ombrés. La distance signée de l'œil au plan
    // est la même pour tous les sommets d'une face ; 30 cm couvrent le pas de
    // la normale. Stores, balcons et corniches ouvertes gardent deux faces.
    bool ferme=partie!=3u||genre>=9u&&genre<=13u||genre==15u;
    if(ferme&&v.oeil.w!=1.f&&dot(n,v.oeil.xyz-p)<-.3f)ecran.z=-1.f;
    float4 uv=float4(facade,partie==0u?0.f:p.y-m.sol,fondu);
    if(partie==3u&&genre>=40u){
        // Garde-corps : le mur de l'immeuble, vu d'un peu plus près.
        mot=(mot&1023u)|(((genre>=48u?3u:1u)|((genre&7u)<<3u))<<10u);
        uv=float4(facade.x,p.y-m.sol,facade.y,fondu);
    }
    mot|=coucheSite(teinte.w,teinte.rgb,n.y)<<18u;
    return {ecran,p,n,uv,teinte,mot,numero,float4(m.rdc,m.etage,m.travee,m.egout),uint4(m.style,m.graine,m.menuiserie,m.accent)};
}
// Clé d'une baie, puis quatre tirages de huit bits dans un seul mélange :
// fermeture, état, lampe, accessoire. Les mêmes dans toutes les vues.
inline uint cleBaie(uint graine,float k,float rang,uint mur){
    return graine^(uint(k)*0x9e3779b1u)^(uint(rang+2.f)*0x85ebca6bu)^(mur*0xc2b2ae35u);
}
inline float4 tirerBaie(uint cle){
    return float4(uint4(entier(cle))>>uint4(0u,8u,16u,24u)&255u)/256.f;
}
// Façades, toits et saillies du bâti. Tout le détail vient des coordonnées
// de façade et de la fiche : travées, étages, embrasures, persiennes, vitres,
// commerces, modénature, tuiles. Les matières reprennent le caractère des
// recettes FERRO du Web (enduit à la chaux, pierre de taille, tuiles canal et
// de Marseille, bois peint, zinc, béton) en motifs calculés et filtrés.
fragment half4 facade(Mur f [[stage_in]],constant Vue& v [[buffer(0)]],texture2d<float> bruit [[texture(0)]],
                      depth2d<float> ombres [[texture(1)]],texture2d<float> fibres [[texture(6)]]){
    // Fondu tramé à la limite de portée : aucun immeuble n'apparaît d'un bloc.
    float seuil=fract(52.982f*fract(dot(floor(f.pos.xy),float2(.06711056f,.00583715f))));
    uint partie=(f.mot>>16u)&3u,genre=(f.mot>>10u)&63u;
    float3 delta=v.oeil.xyz-f.p;
    float d=length(delta);
    float3 vue=delta/max(d,.01f),n=normalize(f.n);
    // Glissement du regard le long du mur et vers le haut, par mètre
    // d'enfoncement. Un garde-corps en ferronnerie est une surface opaque qui
    // porte, entre ses barreaux, le mur trouvé derrière elle : la trouer au
    // pixel près donnait une trame qui grouillait en roulant.
    float2 fuite=float2(n.x*vue.z-n.z*vue.x,vue.y)/max(dot(vue,n),.16f);
    float devant=partie==0u?f.uv.z:0.f;
    float2 xy=f.uv.xy-devant*fuite;
    // Toutes les dérivées d'écran sont prises ici, avant le rejet et avant
    // toute branche : empreinte du pixel en mètres de façade, sens de u.
    float2 finesse=max(fwidth(xy),float2(.002f));
    float trame=max(fwidth(f.uv.x+f.uv.z),.002f);
    float3 selonU=dfdx(f.p)*dfdy(f.uv.y)-dfdy(f.p)*dfdx(f.uv.y);
    selonU*=dfdx(f.uv.x)*dfdy(f.uv.y)-dfdy(f.uv.x)*dfdx(f.uv.y);
    if(f.uv.w<=seuil)discard_fragment();
    uint style=f.fiche.x,graine=f.fiche.y,sorte=style&15u;
    // Deux triangles au loin. Le rythme des fenêtres et la ligne de toit
    // suffisent, sans calculer balcons, reflets ni relief des huisseries.
    if((f.mot&0x80000000u)!=0u){
        float2 pas=max(f.gabarit.zy,float2(2.f));
        float2 baie=abs(fract(xy/pas)-.5f);
        float vitre=1.f-smoothstep(.15f,.28f,max(baie.x,baie.y*.72f));
        vitre=mix(vitre,.25f,smoothstep(.4f,1.8f,max(finesse.x,finesse.y)));
        float3 mur=f.teinte.rgb*(1.f-.60f*vitre);
        float3 lumiere=diffus(v)+source(v)*saturate(dot(n,v.soleil.xyz));
        return half4(half3(voile(film(mur*lumiere),d,v)),1.h);
    }
    // Stores et dessous de dalles se voient des deux côtés.
    if(partie==3u&&dot(n,vue)<0.f)n=-n;
    bool repere=sorte==15u,fin=v.oeil.w==0.f;
    float3 S=v.soleil.xyz;
    float fx=finesse.x,fy=finesse.y;
    // Les trois lectures de texture, hors de toute branche. Les coordonnées
    // de façade sont en mètres vrais : le grain ne s'étire plus sur les murs.
    // Il ne pèse que ±6 % : trilinéaire, car l'anisotrope coûtait jusqu'à
    // seize lectures par pixel dans une rue vue en enfilade.
    float2 plan=repere?f.p.xz+f.p.y*float2(.84f,.53f):xy+.71f*float2(float(graine&255u),float((graine>>8u)&255u));
    float4 grain=motif(fibres,sRepet,plan*.142f,f.mot>>18u,d,f.pos.xy,v);
    // Reprises et marbrures (48 cm le texel), coulures (12 cm sur 2,4 m).
    float4 nappe=bruit.sample(lin,plan*.0041f);
    float4 coule=bruit.sample(lin,plan*float2(.0163f,.00081f));
    float3 base=f.teinte.rgb;
    // Parts du soleil et du ciel reçues, abri des saillies, rue étroite.
    float directe=saturate(dot(n,S)),ambiante=.68f+.32f*saturate(n.y),abri=1.f;
    float cielVu=1.f,miroir=0.f,mouillable=1.f;
    // Immeuble d'en face : distance et hauteur rapportée à l'égout. Les deux
    // à zéro : rien devant le mur. Table VISAVIS de bati.cjs.
    float2 vis=float2(0,0);
    float3 lueur=float3(0),nVitre=n;
    float3 teinteVolet=pigmentBati(f.fiche.z).rgb,teinteAccent=pigmentBati(f.fiche.w).rgb;
    float hauteur=partie==0u?f.uv.y:f.uv.z,egout=f.gabarit.w;
    // Les pièces s'allument dès que le soleil baisse.
    float nuit=1.f-v.climat.x*smoothstep(.1f,.3f,S.y);
    if(partie==0u){
        // Vis-à-vis relevé par bati.cjs, et part de ciel qu'il laisse.
        constexpr float2 enFaces[8]={float2(0,0),float2(5,.6),float2(5,1.1),float2(11,.6),float2(11,1.1),float2(22,.7),float2(22,1.3),float2(5,1.8)};
        vis=enFaces[(genre>>3u)&7u];
        cielVu=vis.x==0.f?.95f:mix(.45f,.92f,saturate(xy.y/max(egout*vis.y,3.f)));
    }
    if(partie==0u&&!fin){
        // Rétroviseurs et reflet de la chaussée mouillée : un mur s'y réduit
        // à ses baies, closes, sombres ou éclairées comme dans la vue directe.
        float L=float(f.mot&1023u)*.125f,marge=min(.9f,.22f*L),utile=L-2.f*marge,xt=xy.x-marge;
        float rdc=f.gabarit.x,etage=f.gabarit.y,niveaux=float((style>>4u)&15u),yr=xy.y-rdc;
        bool moderne=(style&32768u)!=0u,aveugle=(genre&3u)==2u,bas=yr<0.f||niveaux==0.f;
        bool boutique=bas&&niveaux>0.f&&rdc>=2.9f&&(style&2048u)!=0u&&(genre&1u)!=0u;
        float nombre=max(1.f,floor(utile/f.gabarit.z));
        if(boutique)nombre=max(1.f,floor(.5f*nombre+.5f));
        float pas=utile/nombre,k=clamp(floor(xt/pas),0.f,nombre-1.f),proche=1.f-smoothstep(.3f,.7f,fx/pas);
        float rang=bas?-1.f:min(floor(yr/etage),niveaux-1.f),ye=bas?xy.y:yr-rang*etage,H=bas?rdc:etage;
        float4 tirages=tirerBaie(cleBaie(graine,k,rang,f.mot&1023u));
        float h1=tirages.x-(bas?.22f:0.f);
        float large=boutique?pas-.56f:clamp(moderne?min(pas-.9f,2.f):1.06f,.4f,max(.4f,pas-.3f));
        float appui=boutique?.42f:bas?1.05f:.9f,linteau=boutique?min(H-.55f,3.1f):bas?min(H-.6f,2.45f):H-.68f;
        float MX=baies(xt,pas,large,utile,fx),MY=utile>=1.1f&&!aveugle?bande(ye,appui,linteau,fy):0.f;
        // Volets tirés, à moitié ou rabattus ; au loin, leur part moyenne.
        float clos=boutique?0.f:moderne?mix(.22f,step(.84f,h1),proche):mix(.40f,h1<.38f?1.f:h1<.56f?.5f:0.f,proche);
        float battant=sorte<5u&&!boutique?min(.5f*large,.5f*(pas-large)-.06f):0.f;
        float rabat=battant>.12f?(baies(xt,pas,large+2.f*battant,utile,fx)-MX)*MY*(1.f-clos):0.f;
        base*=1.f+.12f*(nappe.r-.5f)+.06f*(nappe.g-.5f)+.12f*(grain.g-.5f);
        if(aveugle&&sorte!=9u)base=mix(base,float3(.46,.44,.41)*(.88f+.24f*nappe.b),.40f);
        if(sorte==9u){
            float3 nu=base;
            base=appareil(nu,xy,float2(L,f.gabarit.w),finesse,(style>>8u)&7u,graine,nappe,coule);
            lueur=base*embrase(xy.y,f.gabarit.w,v);
        }
        base=mix(base,.88f*teinteVolet,rabat);
        base=mix(base,moderne?float3(.56,.56,.54):.83f*teinteVolet,MX*MY*clos);
        float vitre=MX*MY*(1.f-clos);
        base=mix(base,boutique?mix(float3(.15,.13,.10),teinteAccent,.2f):float3(.17,.17,.165),vitre);
        directe*=1.f-.5f*vitre;ambiante=mix(ambiante,.63f,vitre);
        miroir=vitre*(.54f+.26f*tirages.w);
        float allume=(tirages.z<(boutique?.5f:.30f)*nuit?1.f:0.f)*proche+(boutique?.25f:.17f)*nuit*(1.f-proche);
        float3 lampe=(tirages.w<.12f?float3(.42,.56,1.f):float3(1.f,.66,.32))*((.45f+.75f*tirages.y)*(.6f+.4f*nuit));
        lueur+=(boutique?float3(.5,.38,.24):lampe)*(.8f*allume*vitre);
        if(devant>0.f)base=mix(base,float3(.022,.024,.026),.2f);
    }else if(partie==0u){
        float L=float(f.mot&1023u)*.125f;
        bool surRue=(genre&1u)!=0u,aveugle=(genre&3u)==2u,sousEgout=(genre&4u)!=0u;
        float rdc=f.gabarit.x,etage=f.gabarit.y;
        uint niveaux=(style>>4u)&15u,tirage=(style>>8u)&7u,toiture=(style>>20u)&3u;
        bool commerce=(style&2048u)!=0u,balcons=(style&4096u)!=0u,premier=(style&16384u)!=0u,moderne=(style&32768u)!=0u;
        float x=xy.x,y=xy.y;
        float3 T=float3(-n.z,0,n.x);
        // Descente d'une ombre portée, par mètre de saillie.
        float sN=dot(S,n),chute=S.y/max(sN,.06f);
        // Travées et niveaux : la disposition des balcons de bati.cjs.
        float marge=min(.9f,.22f*L),utile=L-2.f*marge,xt=x-marge;
        float travees=max(1.f,floor(utile/f.gabarit.z)),pasEtage=utile/travees;
        bool perce=utile>=1.1f&&!aveugle;
        bool bas=y<rdc||niveaux==0u;
        float yr=y-rdc;
        float rang=bas?-1.f:min(floor(yr/etage),float(niveaux)-1.f);
        float H=bas?rdc:etage,ye=bas?y:yr-rang*etage;
        bool boutique=bas&&commerce&&surRue&&niveaux>0u&&rdc>=2.9f;
        float nombre=boutique?max(1.f,floor(.5f*travees+.5f)):travees,pas=utile/nombre;
        float k=clamp(floor(xt/pas),0.f,nombre-1.f),dx=xt-(k+.5f)*pas;
        // Baie du niveau : largeur, appui, linteau, profondeur du tableau et
        // fermeture (0 persiennes à lames rabattues sur le mur, 1 volets
        // pleins, 2 volet roulant, 3 persiennes repliées en tableau, 4 aucune).
        float large=1.12f,appui=.82f,linteau=H-.72f,creux=.20f;
        uint fermeture=0u;
        if(sorte==1u){large=1.04f;appui=.86f;linteau=H-.68f;}
        else if(sorte==2u){large=tirage==3u?1.5f:1.18f;appui=.9f;linteau=H-.74f;}
        else if(sorte==3u){large=.84f;appui=1.f;linteau=min(H-.5f,2.15f);creux=.16f;fermeture=1u;}
        else if(sorte==4u){large=.94f;appui=.95f;linteau=H-.64f;fermeture=tirage>5u?1u:0u;}
        else if(sorte==5u){large=min(pas-.7f,2.3f);appui=.92f;linteau=H-.52f;creux=.14f;fermeture=2u;}
        else if(sorte==6u){large=min(pas-.9f,1.8f);appui=.95f;linteau=H-.55f;creux=.14f;fermeture=2u;}
        else if(sorte==7u){large=1.22f;appui=.76f;linteau=H-.8f;creux=.30f;fermeture=3u;}
        else if(sorte==8u){large=min(pas-1.2f,3.2f);linteau=H-.5f;appui=min(2.3f,linteau-.7f);creux=.10f;fermeture=4u;}
        // Porte-fenêtre là où bati.cjs pose un balcon : étage noble, parfois
        // le deuxième, tous les étages des immeubles modernes.
        bool noble=balcons&&!bas&&(moderne||rang==0.f||(rang==1.f&&niveaux>=4u&&(graine&8u)!=0u));
        if(noble&&!moderne&&sorte!=0u&&nombre>2.f&&k!=floor(.5f*nombre))noble=false;
        if(noble)appui=.03f;
        // Ce mur porte-t-il ses saillies en géométrie (premier rang, sur rue) ?
        bool saillant=premier&&surRue&&L>=3.f&&sorte!=8u;
        uint cle=cleBaie(graine,k,rang,f.mot&1023u);
        float4 tirages=tirerBaie(cle);
        float h1=tirages.x,h2=tirages.y,h3=tirages.z,h4=tirages.w;
        bool porte=false,garage=false;
        if(bas){
            // Rez-de-chaussée : une porte d'immeuble par façade sur rue,
            // parfois un garage, des fenêtres plus souvent closes. bati.cjs a
            // choisi la travée d'entrée (bits 22 à 24) et retiré les ouvertures
            // qui n'ont pas leur sol devant elles (nature 3, bits 25 et 26).
            uint tirageMur=entier(graine^((f.mot&1023u)*0x27d4eb2fu));
            float kPorte=fmod(floor(float(tirageMur&255u)*nombre/256.f)+float((style>>22u)&7u),nombre);
            bool entree=surRue?(genre&3u)==1u:(style&33554432u)!=0u&&(tirageMur&768u)==0u;
            porte=!boutique&&entree&&k==kPorte;
            garage=!boutique&&!porte&&entree&&surRue&&(style&67108864u)!=0u&&(sorte==2u||sorte==4u||sorte==6u||sorte==8u)&&
                   nombre>=2.f&&k==fmod(kPorte+1.f,nombre)&&(tirageMur&1024u)!=0u;
            if(sorte!=8u||porte||garage){
                appui=porte||garage?0.f:1.05f;
                linteau=porte?min(H-.3f,2.7f):garage?min(H-.4f,2.25f):min(H-.6f,2.45f);
                large=porte?min(1.3f,pas-.5f):garage?min(2.5f,pas-.4f):.92f*large;
            }
            if(boutique){large=pas-.56f;appui=.42f;linteau=min(H-.55f,3.1f);creux=.12f;fermeture=4u;}
            h1-=.22f;
        }
        large=clamp(large,.4f,max(.4f,pas-.3f));
        float demi=.5f*large,haute=linteau-appui;
        float MX=baies(xt,pas,large,utile,fx),MY=bande(ye,appui,linteau,fy);
        // Persiennes ouvertes : deux battants rabattus sur le mur.
        float battant=fermeture<=1u&&!porte&&!garage?min(demi,.5f*(pas-large)-.06f):0.f;
        float MV=battant>.12f?baies(xt,pas,large+2.f*battant,utile,fx):MX;
        float ouverture=perce?MX*MY:0.f,rabat=perce?(MV-MX)*MY:0.f;
        // Au loin, l'état moyen des baies et non un tirage par pixel.
        float proche=1.f-smoothstep(.3f,.7f,fx/pas);
        float ouvert=h1<.38f?0.f:h1<.56f?(dx<0.f?step(.5f,h2):1.f-step(.5f,h2)):1.f;
        rabat*=mix(.62f,ouvert,proche);
        // Enduit à la chaux : grandes reprises de ton, marbrures, grain de sable.
        base*=1.f+.12f*(nappe.r-.5f)+.06f*(nappe.g-.5f)+.12f*(grain.g-.5f);
        // Pignon mitoyen découvert : enduit ciment gris, jamais repeint.
        bool rempart=sorte==9u;
        if(aveugle&&!rempart)base=mix(base,float3(.46,.44,.41)*(.88f+.24f*nappe.b),.40f);
        // La modénature ne se lit plus quand un pixel couvre un demi-étage.
        bool decor=fy<.6f&&!rempart;
        float sousToit=egout-y;
        // Ombre du débord de tuiles (40 cm) ou de la couvertine (16 cm).
        if(decor&&sousEgout&&sN>.02f)abri*=1.f-bande(sousToit,-1.f,(toiture!=0u?.40f:.16f)*chute,fy);
        float3 enduit=base;
        // Encadrements et bandeaux en pierre ou au badigeon, socles en calcaire.
        float3 clair=mix(enduit,float3(.60,.57,.50),.55f)*1.06f;
        float3 pierre=float3(.47,.44,.385)*(.84f+.32f*nappe.a);
        bool cadre=!moderne&&sorte!=3u&&sorte!=8u&&!boutique&&!garage;
        // Rien de ce relief ne reste sous une baie ou un volet rabattu.
        if(decor&&max(ouverture,rabat)<.996f){
            // Soubassement, prolongé jusqu'au terrain là où la rue descend :
            // pierre froide à joints vifs, ciment en panneaux des immeubles
            // modernes. Le même appareil couvre tout le mur en pierre de taille.
            float socle=bande(y,-64.f,sorte==3u||sorte==8u?0.f:moderne?.45f:.95f,fy);
            bool taille=sorte==7u&&!aveugle;
            if(taille||socle>.004f){
                base=mix(base,moderne?float3(.40,.39,.37)*(.88f+.24f*nappe.a):pierre*1.12f,.88f*socle);
                float2 module=taille?float2(.94f,.36f):moderne?float2(2.4f,.80f):float2(.68f,.32f);
                float assise=floor(y/module.y),xb=x+(fract(.5f*assise)<.25f?0.f:.5f*module.x);
                float joints=max(raies(y,module.y,.007f,fy),raies(xb,module.x,.007f,fx));
                float bloc=alea(graine^(uint(assise+400.f)*73856093u)^(uint(floor(xb/module.x)+8.f)*19349663u));
                float appareil=(1.f+.16f*(bloc-.5f)*(1.f-smoothstep(.25f,.6f,fx/module.x)))*(1.f-.32f*joints);
                base*=taille?appareil:mix(1.f,appareil,socle);
            }
            // Rejaillissement de la pluie au pied du mur.
            base*=1.f-.13f*(1.f-smoothstep(0.f,.45f,y));
            ambiante*=.78f+.22f*smoothstep(0.f,1.1f,y);
            // Bandeaux d'étage moulurés et leur ombre.
            bool moulure=!moderne&&niveaux>0u&&(sorte==0u||sorte==1u||sorte==7u||((sorte==2u||sorte==4u)&&(tirage&1u)!=0u));
            float ligne=yr-etage*clamp(floor(yr/etage+.5f),0.f,float(niveaux));
            // Coulures depuis la source la plus proche : l'égout, ou le bandeau
            // de l'étage au-dessus.
            float chuteEau=sousToit,longueur=min(3.4f,.30f*egout);
            if(moulure){
                base=mix(base,clair,.85f*bande(ligne,-.09f,.09f,fy));
                float sousBandeau=bande(ligne,-.17f,-.09f,fy);
                abri*=1.f-.6f*sousBandeau;ambiante*=1.f-.3f*sousBandeau;
                if(ligne<-.17f&&sousToit>.5f*etage+.5f){chuteEau=-.17f-ligne;longueur=.9f;}
            }
            base*=1.f-.11f*coulure(chuteEau,longueur,coule,nappe);
            if(sousEgout){
                float couronne=bande(sousToit,0.f,.34f,fy);
                if(toiture!=0u){
                    // Génoise peinte là où la géométrie du premier rang manque.
                    float vide=genoise(x,.34f-sousToit,finesse);
                    base=mix(base,mix(float3(.50,.28,.185),clair,.35f)*(1.f-.62f*vide),couronne);
                }else{
                    base=mix(base,clair,.8f*couronne);
                    abri*=1.f-.5f*bande(sousToit,.30f,.37f,fy);
                }
                ambiante*=.70f+.30f*smoothstep(0.f,.7f,sousToit);
            }
            if(moderne&&!bas&&!aveugle){
                // Nez de dalle à chaque plancher, allèges teintées sous les baies.
                base=mix(base,float3(.57,.56,.53),.75f*raies(yr,etage,.10f,fy));
                if((tirage&1u)!=0u&&perce&&!noble){
                    float allege=baies(xt,pas,min(pas-.2f,large+.6f),utile,fx)*bande(ye,.12f,appui-.03f,fy);
                    base=mix(base,mix(teinteAccent,float3(.46,.46,.44),.62f),.85f*allege);
                }
            }
            if((sorte==7u||(sorte==0u&&(tirage&2u)!=0u))&&!aveugle&&L>5.f){
                // Chaînes d'angle harpées.
                float angle=min(x,L-x),assise=floor(y/.34f);
                float harpe=bande(angle,-1.f,fract(.5f*assise)<.25f?.48f:.30f,fx)*(1.f-raies(y,.34f,.008f,fy));
                base=mix(base,clair*1.04f,.8f*harpe*step(.95f,y));
            }
            if(perce&&cadre)base=mix(base,clair,.8f*baies(xt,pas,large+.26f,utile,fx)*bande(ye,appui,linteau+.14f,fy));
            if(perce&&!noble&&!porte&&!garage&&!boutique&&sorte!=8u){
                // Appui saillant en pierre, son ombre, et les coulures à ses bouts.
                float tablette=baies(xt,pas,large+.18f,utile,fx);
                base=mix(base,pierre*1.15f,tablette*bande(ye,appui-.07f,appui,fy));
                float sousAppui=tablette*bande(ye,appui-.13f,appui-.07f,fy);
                abri*=1.f-.7f*sousAppui;ambiante*=1.f-.35f*sousAppui;
                float larme=bande(abs(abs(dx)-demi),-.05f,.05f,fx)*bande(ye,appui-1.4f,appui-.07f,fy)*
                            saturate(1.f-(appui-ye)/(.35f+h2))*(.2f+.9f*coule.b);
                base*=1.f-.14f*larme*proche;
                if(h4>.84f&&!bas){
                    // Climatiseur sous une fenêtre sur six : caisson clair, grille ronde.
                    float2 cl=float2(dx-.3f*(h2-.5f),ye-(appui-.52f));
                    float caisson=bande(cl.x,-.40f,.40f,fx)*bande(cl.y,-.27f,.27f,fy)*proche;
                    float helice=1.f-smoothstep(.17f,.17f+fx+fy,length(cl-float2(-.12f,0)));
                    base=mix(base,float3(.60,.60,.585)*(1.f-.55f*helice),caisson);
                    abri*=1.f-.5f*bande(cl.x,-.40f,.40f,fx)*bande(cl.y,-.38f,-.27f,fy)*proche;
                }
            }
            if(boutique&&perce){
                // Devanture en applique : pilastres, allège et bandeau peints,
                // moulurés, et le nom du commerce en capitales.
                float3 bois=teinteAccent*(.50f+.30f*h2);
                float coffre=baies(xt,pas,large+.30f,utile,fx);
                base=mix(base,bois,.94f*coffre*bande(y,-.40f,linteau+.52f,fy));
                base*=1.f-.35f*coffre*max(bande(y,linteau+.49f,linteau+.56f,fy),bande(y,appui-.05f,appui-.02f,fy));
                float panneau=baies(xt,pas,large+.14f,utile,fx)*bande(y,linteau+.05f,linteau+.46f,fy);
                if(panneau>.004f){
                    // Lettres claires sur un bois foncé, foncées sur un fond
                    // crème quand le bois est clair. La nuit, la rampe éclaire
                    // le fond crème ou les lettres claires, jamais les deux.
                    float clarte=dot(bois,float3(.30f,.59f,.11f));
                    bool pale=h4>.60f||clarte>.22f;
                    float nom=enseigne(float2(-dx,y-linteau-.255f),entier(cle+41u),large-.35f,finesse);
                    float3 encre=pale?bois*(.55f*min(1.f,.22f/max(clarte,.01f))):float3(.64,.60,.49);
                    base=mix(base,mix(pale?float3(.60,.565,.47):.74f*bois,encre,.94f*nom),panneau);
                    if(h3<.5f)lueur=(pale?float3(.60,.565,.47)*(.6f*(1.f-nom)):encre*(.9f*nom))*(panneau*nuit);
                }
            }
        }
        if(rempart){
            // Forts, clochers, cathédrale et musée : le gros œuvre et sa
            // lumière de nuit. La corniche garde son ombre sous la crête.
            base=appareil(base,xy,float2(L,egout),finesse,tirage,graine,nappe,coule);
            if(tirage<2u){
                float sousCordon=bande(sousToit,tirage==0u?1.98f:.62f,tirage==0u?2.22f:.82f,fy);
                abri*=1.f-.55f*sousCordon;ambiante*=1.f-.30f*sousCordon;
            }
            ambiante*=.80f+.20f*smoothstep(0.f,1.6f,y);
            lueur=base*embrase(y,egout,v);
        }
        // Ombre portée et pénombre de contact du balcon de l'étage au-dessus.
        float rs=rang+1.f,kh=boutique?clamp(floor(xt/pasEtage),0.f,travees-1.f):k;
        bool filant=moderne||(sorte==0u&&(graine&3u)==0u&&rs==0.f);
        bool dessus=balcons&&saillant&&perce&&rs<float(niveaux)&&(moderne||rs==0.f||(rs==1.f&&niveaux>=4u&&(graine&8u)!=0u));
        if(dessus&&!moderne&&sorte!=0u&&travees>2.f&&kh!=floor(.5f*travees))dessus=false;
        if(dessus){
            float demiB=.5f*min(pasEtage-.5f,1.7f);
            // L'ombre file dans le sens du soleil en descendant le long du mur.
            float sousDalle=H-.14f-ye,derive=sN>.02f?max(sousDalle,0.f)*dot(S,T)/max(S.y,.05f):0.f;
            float sousX=filant?bande(x+derive,.5f,L-.5f,fx):bande(xt-(kh+.5f)*pasEtage+derive,-demiB,demiB,fx);
            if(sN>.02f)abri*=1.f-sousX*bande(sousDalle,-.2f,(moderne?1.15f:filant?.64f:.52f)*chute,fy);
            ambiante*=1.f-.42f*sousX*(1.f-smoothstep(0.f,.6f,sousDalle));
        }
        // Store banne en relief (bati.cjs, storePose) : il garde la vitrine à
        // l'ombre et lui cache une part du ciel.
        if(boutique&&saillant&&pas>=1.7f&&(entier(cle+17u)&255u)<154u){
            float pose=min(rdc-.55f,3.1f),derive=sN>.02f?max(pose-.48f-ye,0.f)*dot(S,T)/max(S.y,.05f):0.f;
            float sousX=bande(dx+derive,.25f-.5f*pas,.5f*pas-.25f,fx);
            if(sN>.02f)abri*=1.f-sousX*bande(ye,pose-.72f-1.35f*chute,pose,fy);
            ambiante*=1.f-.30f*sousX*bande(ye,pose-1.9f,pose,fy);
        }
        // Lames ou planches des volets, rabattus sur le mur ou tirés.
        float3 volet=.88f*teinteVolet;
        if(rabat+ouverture>.004f)volet=teinteVolet*(fermeture==1u?1.f-.3f*raies(dx,.11f,.007f,fx):lamelles(ye,.045f,fy));
        base=mix(base,volet,rabat);
        if(ouverture>.004f){
            // Part close de la baie : persiennes tirées, volet roulant baissé.
            float aGauche=saturate(.5f-dx/fx),clos=0.f;
            if(fermeture<=1u||fermeture==3u){
                float cg=h1<.38f?1.f:h1<.56f?1.f-step(.5f,h2):0.f,cd=h1<.38f?1.f:h1<.56f?step(.5f,h2):0.f;
                clos=mix(.40f,mix(cd,cg,aGauche),proche);
            }
            float descente=fermeture==2u?mix(.22f,h1<.50f?0.f:h1<.84f?.15f+.55f*h2:1.f,proche):0.f;
            if(porte||garage||boutique){clos=0.f;descente=boutique&&h1<-.04f?1.f:0.f;}
            float3 cb=base,lOuv=float3(0);
            float dOuv=0.f,aOuv=.63f,mOuv=0.f;
            float allume=(h3<(boutique?.5f:.30f)*nuit?1.f:0.f)*proche+(boutique?.25f:.17f)*nuit*(1.f-proche);
            float3 lampe=(h4<.12f?float3(.42,.56,1.f):float3(1.f,.66,.32))*((.45f+.75f*h2)*(.6f+.4f*nuit));
            if(clos<.998f){
            // Derrière des persiennes tirées, rien de l'embrasure ne se voit.
            // Embrasure : le regard entre dans le mur et rencontre un tableau,
            // le linteau, l'appui ou le plan du vitrage, « creux » plus loin.
            // Vu à travers l'ouverture, ce plan a glissé de « pousse » : la part
            // qui en reste est intégrée sur le pixel, si bien qu'une fenêtre
            // garde sa profondeur et sa valeur à toute distance.
            float net=1.f-smoothstep(.3f,.9f,max(fx,fy)/creux);
            float prof=creux*(1.f-.8f*clos),sT=dot(S,T);
            float2 pousse=prof*fuite,q=float2(dx,ye)-pousse;
            float fondX=saturate(baies(xt-.5f*pousse.x,pas,max(large-abs(pousse.x),0.f),utile,fx)/max(MX,.002f));
            float fondY=saturate(bande(ye,appui+max(pousse.y,0.f),linteau+min(pousse.y,0.f),fy)/max(MY,.002f));
            float paroi=1.f-fondX*fondY;
            float parX=(abs(q.x)-demi)/max(abs(fuite.x),.001f),parY=max(q.y-linteau,appui-q.y)/max(abs(fuite.y),.001f);
            // Le côté et le dessous visibles ne dépendent que du regard.
            bool sousLinteau=fuite.y<0.f;
            float cote=mix((1.f-fondX)/max(2.f-fondX-fondY,.001f),parX>parY?1.f:0.f,proche);
            // 0 au fond de l'embrasure, 1 au nu du mur.
            float sorti=mix(.5f,saturate(max(parX,parY)/max(prof,.001f)),proche);
            float3 cParoi=mix(sousLinteau?(cadre?clair:enduit):pierre*1.1f,cadre?clair:enduit,cote);
            // Un mur tourné à l'opposé du soleil garde ses embrasures à l'ombre.
            float dParoi=mix(saturate(sousLinteau?-S.y:S.y),saturate(fuite.x<0.f?-sT:sT),cote)*saturate(16.f*sN);
            float aParoi=(.50f+.50f*sorti)*(sousLinteau?.68f:1.f-.32f*cote);
            // Plan du vitrage : dormant, meneau, traverse d'imposte, petits bois.
            // Une baie plus petite que le pixel garde la part moyenne du bois.
            float loin=smoothstep(.25f,.8f,max(fx/large,fy/haute));
            float chassis=1.f-mix(bande(q.x,.055f-demi,demi-.055f,fx)*bande(q.y,appui+.055f,linteau-.055f,fy),
                                  (1.f-.11f/large)*(1.f-.11f/haute),loin);
            if(boutique){
                chassis=max(chassis,raies(q.x+demi,large/max(1.f,floor(large/1.35f+.5f)),.03f,fx));
                chassis=max(chassis,bande(q.y,linteau-.52f,linteau-.46f,fy));
            }else if(sorte==8u){
                chassis=max(chassis,max(raies(q.x,.62f,.018f,fx),raies(q.y-appui,.62f,.018f,fy)));
            }else{
                if(large>.8f)chassis=max(chassis,bande(q.x,-.03f,.03f,fx));
                if(haute>1.75f)chassis=max(chassis,bande(q.y,linteau-.50f,linteau-.45f,fy));
                if(!moderne)chassis=max(chassis,raies(q.y-appui,.60f,.011f,fy));
            }
            float3 cChassis=boutique?.45f*teinteAccent:moderne?float3(.06,.06,.065):(tirage&4u)!=0u?.9f*teinteVolet:float3(.62,.61,.57);
            // Derrière la vitre : pénombre, voilage une fois sur deux, lampe le soir.
            float voilage=(h2>.5f?.75f:0.f)*proche+.3f*(1.f-proche);
            float3 dedans=mix(float3(.028,.03,.034),float3(.33,.32,.30)*(.86f+.14f*cos(42.f*q.x)*net),voilage);
            if(boutique){
                // Le mot de l'enseigne décide du fond : rayonnages, salle à
                // rideau, étal de fleuriste, sinon comptoir et affiches.
                uint mot=1u<<(entier(cle+41u)&31u);
                float genreVitrine=(mot&0xff86840du)!=0u?.25f:(mot&0x004863c2u)!=0u?(h2<.5f?.60f:.70f):(mot&0x00010000u)!=0u?.05f:.90f;
                dedans=etalage(q,q-.6f*fuite,appui,linteau,cle,teinteAccent,genreVitrine,net,finesse);
                lampe=float3(1.f,.80,.55)*(.10f+1.5f*dedans);
            }
            float3 cPlan=mix(dedans,cChassis,chassis),lPlan=lampe*allume*(1.f-chassis);
            float mPlan=1.f-chassis;
            if(porte){
                // Porte d'immeuble à deux vantaux, bois sombre ou peint.
                float moulures=max(bande(q.x,-.012f,.012f,fx),max(raies(q.y,.9f,.014f,fy),raies(q.x,.5f*large,.014f,fx)));
                cPlan=(h2>.5f?.5f*teinteVolet:float3(.13,.075,.04))*(1.f-.45f*moulures);mPlan=0.f;lPlan=float3(0);
            }
            if(garage){
                cPlan=float3(.46,.46,.44)*(1.f-.28f*raies(q.y,.125f,.012f,fy));mPlan=0.f;lPlan=float3(0);
            }
            float baisse=descente>0.f?bande(q.y,linteau-descente*haute,linteau+1.f,fy):0.f;
            // Volet roulant crème, brun ou sable selon l'immeuble.
            float3 tablier=(graine&512u)!=0u?float3(.74,.70,.60):(graine&1024u)!=0u?float3(.42,.29,.18):float3(.66,.63,.55);
            cPlan=mix(cPlan,tablier*(1.f-.2f*raies(q.y,.055f,.006f,fy)),baisse);
            mPlan*=1.f-baisse;lPlan*=1.f-baisse;
            // Ombre du linteau et des tableaux sur le plan du vitrage.
            float2 decale=prof*float2(sT,S.y)/max(sN,.06f),qs=q+decale;
            float soleilPlan=sN>.02f?mix(saturate((demi-abs(qs.x))/max(.03f,fx)+.5f)*saturate((linteau-qs.y)/max(.03f,fy)+.5f),
                                         saturate(1.f-abs(decale.x)/large)*saturate(1.f-decale.y/haute),loin):0.f;
            cb=mix(cPlan,cParoi,paroi);
            dOuv=mix(saturate(sN)*soleilPlan,dParoi,paroi);
            aOuv=mix(.42f,aParoi,paroi);
            mOuv=mPlan*(1.f-paroi);
            lOuv=lPlan*(1.f-paroi);
            // Les vieilles vitres ne sont jamais tout à fait d'aplomb.
            nVitre=normalize(n+T*(.05f*(h2-.5f))+float3(0,.05f*(h3-.5f),0));
            }
            // Persiennes closes, au nu du mur, fendues au milieu.
            cb=mix(cb,volet*(.94f-.47f*bande(dx,-.008f,.008f,fx)),clos);dOuv=mix(dOuv,saturate(sN),clos);aOuv=mix(aOuv,.63f,clos);
            mOuv*=1.f-clos;lOuv*=1.f-clos;
            if(noble&&!saillant){
                // Sans balcon en relief : garde-corps à la française dans le
                // tableau, ou allège pleine des immeubles modernes.
                float devant=bande(ye,appui,appui+1.02f,fy);
                float grille=moderne?devant:devant*max(raies(dx,.12f,.011f,fx),max(bande(ye,appui+.97f,appui+1.02f,fy),bande(ye,appui+.06f,appui+.10f,fy)));
                // Allège peinte dans l'enduit, lisse sombre en haut.
                float3 plein=mix(enduit*.80f,teinteAccent,.22f)*(1.f-.75f*bande(ye,appui+.95f,appui+1.02f,fy));
                cb=mix(cb,moderne?plein:float3(.03,.032,.035),grille);
                dOuv=mix(dOuv,saturate(sN),grille);mOuv*=1.f-grille;lOuv*=1.f-grille;
            }
            base=mix(base,cb,ouverture);
            directe=mix(directe,dOuv,ouverture);ambiante=mix(ambiante,aOuv,ouverture);
            miroir=mOuv*ouverture*(.68f+.32f*h4);lueur=lOuv*ouverture;
        }
        if(moderne&&noble&&perce&&h4>.6f){
            // Store de balcon à demi déroulé, de la couleur des toiles de l'immeuble.
            float lisiere=linteau-.25f-.5f*h3,toile=baies(xt,pas,large+.12f,utile,fx)*bande(ye,lisiere,linteau+.06f,fy)*proche;
            float3 ct=mix(teinteAccent,float3(.66,.62,.52),(graine&16u)!=0u?.85f*raies(dx,.24f,.06f,fx):0.f);
            // Toile tendue vers l'avant : elle perd le jour en descendant, ourlet sombre.
            ct*=(.74f+.26f*saturate((ye-lisiere)/(linteau+.06f-lisiere)))*(1.f-.35f*bande(ye,lisiere,lisiere+.06f,fy));
            base=mix(base,ct,toile);directe=mix(directe,saturate(sN),toile);
            miroir*=1.f-toile;lueur*=1.f-toile;
        }
        if(devant>0.f){
            // Garde-corps devant ce mur : barreaux de 2 cm tous les 12 cm
            // entre une lisse basse et une main courante.
            float h=f.uv.y-rdc-etage*floor((f.uv.y-rdc+.05f)/etage);
            float fer=max(raies(f.uv.x+f.uv.z,.12f,.0105f,trame),max(bande(h,-.2f,.05f,fy),bande(h,.95f,1.2f,fy)));
            base=mix(base,float3(.022,.024,.026),fer);
            directe=mix(directe,saturate(sN),fer);ambiante=mix(ambiante,.68f,fer);abri=mix(abri,1.f,fer);
            miroir*=1.f-fer;lueur*=1.f-fer;
        }
    }else if(partie==1u){
        // Tuiles canal (20 cm, pureau de 33 cm) ou tuiles de Marseille
        // (22 cm, rangs décalés). u suit l'égout, v monte vers le faîte.
        bool mecanique=abs(f.teinte.w-23.75f)<.06f;
        float pasU=mecanique?.22f:.20f,pasV=mecanique?.36f:.333f;
        float u=f.uv.x/pasU;
        if(mecanique)u+=fract(.5f*floor(f.uv.y/pasV))<.25f?0.f:.5f;
        float colonne=floor(u);
        float w=f.uv.y/pasV+(mecanique?0.f:.16f*alea(graine^uint(colonne+4096.f)));
        float rangee=floor(w);
        float netU=fin?1.f-smoothstep(.22f,.5f,fx/pasU):0.f,netV=fin?1.f-smoothstep(.22f,.5f,fy/pasV):0.f;
        // D'une tuile à l'autre : orangé, saumon, brun des tuiles surcuites.
        float cuisson=alea(graine^(uint(colonne+4096.f)*0x9e3779b1u)^(uint(rangee+4096.f)*0x85ebca6bu));
        float3 tuile=base*mix(float3(.74,.70,.68),float3(1.28,1.24,1.18),cuisson);
        tuile=mix(tuile,base*float3(.62,.52,.48),smoothstep(.86f,1.f,cuisson));
        base=mix(base,tuile,netU*netV);
        base*=1.f+.24f*(nappe.r-.5f)+.10f*(nappe.g-.5f)+.07f*(grain.g-.5f);
        // Lichens gris-blanc par plaques, salissures entraînées vers l'égout.
        base=mix(base,float3(.50,.50,.45),.42f*smoothstep(.62f,.80f,nappe.b)*smoothstep(.35f,.75f,coule.g));
        base*=1.f-.22f*smoothstep(.5f,.9f,coule.r);
        // Relief : couvert bombé, courant en creux, nez de tuile dans l'ombre.
        float3 horizontale=float3(n.z,0,-n.x);
        float lh=length(horizontale);
        float3 Tu=lh>.02f?horizontale/max(lh,.001f):float3(1,0,0);
        if(dot(Tu,selonU)<0.f)Tu=-Tu;
        // Au loin, la moyenne du relief : un toit ne s'éclaircit pas en s'éloignant.
        float bombe=mecanique?.35f:1.f;
        directe=saturate(dot(normalize(n+Tu*(.55f*bombe*netU*sin(6.2832f*u))),S))*(1.f-.08f*bombe*(1.f-netU));
        ambiante*=1.f-.30f*bombe*(.5f-.5f*netU*cos(6.2832f*u));
        base*=1.f-.30f*netV*(1.f-smoothstep(0.f,.16f,fract(w)))*(mecanique?1.f:.7f+.3f*cos(6.2832f*u));
        // Faîtières scellées au mortier en haut du rampant, égout doublé.
        float rampant=float(f.mot&1023u)*.125f;
        if(rampant>0.f){
            float faite=bande(f.uv.y,rampant-.20f,rampant+1.f,fy);
            base=mix(base,base*1.10f+float3(.035,.03,.025),.8f*faite);
            base*=1.f-.35f*faite*raies(f.uv.x,.42f,.012f,fx);
        }
        mouillable=.7f;
    }else if(partie==2u){
        // Terrasse : gravillons sur étanchéité, auréoles d'eau stagnante ;
        // carreaux de terre cuite sur les toits anciens des quais.
        base*=1.f+.30f*(nappe.r-.5f)+.16f*(grain.g-.5f);
        base*=1.f-.25f*smoothstep(.55f,.8f,nappe.b);
        if(abs(f.teinte.w-23.75f)<.06f)base*=1.f-.3f*max(raies(f.uv.x,.2f,.008f,fx),raies(f.uv.y,.2f,.008f,fy));
        ambiante*=.92f;
        mouillable=.8f;
    }else if(repere){
        // Repères lointains : la teinte et le grain du décor d'origine.
        base*=1.f+.18f*(grain.g+.84f*nappe.x-.92f);
    }else{
        float sy=f.uv.y;
        float3 clair=mix(base,float3(.60,.57,.50),.55f)*1.06f;
        float3 pierre=float3(.47,.44,.385)*(.84f+.32f*nappe.a);
        base*=1.f+.14f*(nappe.r-.5f)+.08f*(grain.g-.5f);
        if(genre==0u){
            // Génoise : tuiles scellées au mortier de chaux.
            base=mix(base*1.05f,float3(.60,.57,.50),.30f)*(1.f-.66f*genoise(f.uv.x,sy-(egout-.34f),finesse));
            ambiante*=.82f;
        }else if(genre==1u||genre==2u)base=clair;
        else if(genre==4u)base=pierre*1.08f;
        else if(genre==6u){
            // Store banne : toile unie ou rayée, lambrequin plus sombre.
            if((graine&16u)!=0u)base=mix(base,float3(.66,.62,.52),.85f*raies(f.uv.x,.24f,.06f,fx));
            base*=1.f-.18f*bande(sy,1.38f,2.f,fy);
            directe=.15f+.75f*abs(dot(f.n,S));
            mouillable=.4f;
        }else if(genre==8u){
            // Souche de cheminée : enduit noirci vers le haut.
            base*=1.f-.30f*smoothstep(.8f,1.7f,sy);
        }else if(genre==9u){
            // Acrotère : couvertine en zinc sur le dessus.
            if(n.y>.9f)base=float3(.45,.47,.49)*(.85f+.3f*nappe.g);
            else base*=1.f-.18f*smoothstep(.5f,.9f,coule.r);
        }else if(genre==10u)base=mix(base,float3(.55,.54,.51),.5f);
        else if(genre==14u){
            // Allège pleine d'un balcon moderne : même teinte que celles que
            // le fragment peint dans les baies, lisse sombre.
            base=mix(base*.80f,teinteAccent,.22f)*(1.f-.10f*raies(sy,.33f,.008f,fy));
            base*=1.f-.55f*bande(sy,.95f,1.1f,fy);
        }else if(genre==15u){
            // Coupole, flèche ou couronnement d'un rempart : assises de pierre.
            base*=1.f-.22f*raies(sy,.42f,.010f,fy)-.12f*smoothstep(.45f,.9f,coule.r);
            lueur=base*embrase(sy,egout,v);
        }
        // Dessous de dalle, de corniche et de store : à l'abri du ciel.
        if(n.y<-.5f)ambiante*=.62f;
    }
    // Soleil : la carte d'ombres autour de la voiture, une estimation
    // au-delà. eclat() n'y laisse qu'un fond uniforme et les façades
    // lointaines devenaient des aplats ; ce fond est remplacé ici par l'ombre
    // du vis-à-vis que bati.cjs a trouvé devant ce mur, à la distance et à
    // la hauteur relevées. Un mur dégagé reste en plein soleil.
    // Une face dos au soleil ne lit pas la carte. Le test porte sur la face
    // entière : sur « directe » seul, le rebond du sol sautait au bord des
    // embrasures et la façade grouillait en roulant.
    float e=0.f;
    if(max(directe,dot(n,S))>0.f){
        e=eclat(f.p,v,ombres,.00076f,float2(0),n);
        float3 qo=repereOmbre(f.p,v);
        float2 carte=v.centre.w>1.f?qo.xy*v.centre.w+float2(v.ombreX.w,v.ombreY.w):qo.xy;
        float part=(1.f-smoothstep(.52f,.97f,max(abs(carte.x),abs(carte.y))))*(1.f-smoothstep(.38f,.84f,abs(2.f*qo.z-1.f)));
        float fondCarte=(v.cimes.w==1.f||v.cimes.w==2.f?.32f:.12f)+.19f*smoothstep(.15f,.65f,S.y);
        float enFace=egout*vis.y-vis.x*S.y/max(dot(S.xz,n.xz),.05f);
        float estime=vis.x>0.f?smoothstep(-.4f,.4f,hauteur-enFace):1.f;
        e=v.effets.x<.5f?estime:e+(estime-fondCarte)*(1.f-part);
    }
    float3 soleil=source(v)*e,lampes=soleil;
    // Phares de la voiture : leur lumière vient de l'œil, pas du soleil, et
    // s'éteint vers les étages.
    phares(base,lampes,d,vue,v);
    lampes=(lampes-soleil)*(.46f*saturate(dot(n,vue))*(1.f-.86f*smoothstep(1.f,10.f,hauteur)));
    // Façades mouillées : plus sombres, et le ciel s'y reflète un peu.
    float pluie=v.temps.w*v.gazon.w*mouillable;
    base*=1.f-.30f*pluie*(.8f+.2f*nappe.g);
    // Ciel hémisphérique masqué vers le pied des rues, rebond chaud du sol.
    float3 rebond=source(v)*float3(.20,.165,.12)*(saturate(1.3f*S.y)*(.5f-.5f*n.y)*(1.f-smoothstep(0.f,14.f,hauteur))*(.35f+.65f*e));
    float3 c=base*(diffus(v)*(ambiante*cielVu)+soleil*(directe*abri)+lampes+rebond*ambiante);
    // Vitres : reflet du ciel par Fresnel, éclat du soleil sur quelques carreaux.
    float brillant=pluie*(.7f+.3f*nappe.g);
    if(miroir+brillant>.002f){
        float3 r=reflect(-vue,nVitre);
        float rasant=puissance5(1.f-saturate(dot(vue,n)));
        float renvoi=miroir*(.07f+.48f*rasant)+(1.f-miroir)*brillant*.24f*rasant;
        if(renvoi>.004f)c=mix(c,cielVitre(r,v),renvoi);
        if(miroir*e>.002f)c+=soleil*(miroir*abri*22.f*pow(saturate(dot(r,S)),420.f));
    }
    c+=lueur;
    // Dorure de la Bonne Mère et lanternes des repères lointains.
    if(partie==3u&&genre==13u)c+=2.9f*base;
    return half4(half3(voile(film(c),d,v)),1);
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
