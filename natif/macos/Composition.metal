
// Composition en pleine définition. Seule la couleur de la piste humide
// porte le masque de réflexion. Les transparences renforcent son alpha
// et occultent progressivement le reflet derrière le verre ou les embruns.
struct EcranMetal {float4 position [[position]];float2 uv;};
vertex EcranMetal ecranMetal(uint i [[vertex_id]]){
    float2 uv=float2((i<<1)&2u,i&2u);
    return {float4(uv*float2(2,-2)+float2(-1,1),0,1),uv};
}
struct PerspectiveMetal {float4 oeil,axe,droit,haut,projection;};
struct RaccordMetal {PerspectiveMetal vue,avant;float4 effets;};
inline float profondeurVue(float z,constant PerspectiveMetal& vue){
    return .045f/max(.00001f,vue.projection.z+z);
}
inline float3 positionVue(float2 uv,float z,constant PerspectiveMetal& vue){
    float2 q=uv*float2(2,-2)+float2(-1,1)-vue.projection.xy;
    return z*(vue.axe.xyz+q.x*vue.droit.xyz/vue.droit.w+q.y*vue.haut.xyz/vue.haut.w);
}
inline float2 positionEcran(float3 q,constant PerspectiveMetal& vue,float z){
    float2 clip=float2(dot(q,vue.droit.xyz)*vue.droit.w,dot(q,vue.haut.xyz)*vue.haut.w);
    return .5f+(clip/max(.001f,z)+vue.projection.xy)*float2(.5f,-.5f);
}
constexpr sampler compositionLineaire(coord::normalized,address::clamp_to_edge,filter::linear);
constexpr sampler compositionProche(coord::normalized,address::clamp_to_edge,filter::nearest);

// Rayon spéculaire dans la profondeur courante. L'image planaire reste
// visible aux bords, sur les objets hors champ et en cas de discontinuité.
inline half3 refletEcran(float2 uv,float3 q,float z,float3 normale,half3 base,
                         texture2d<half> scene,depth2d<float> fond,constant RaccordMetal& c){
    constant PerspectiveMetal& v=c.vue;
    if(z<1.6f||z>94.f||abs(normale.y)<.65f)return base;
    // Sur le plan de la chaussée, l'image planaire est déjà exacte. Le rayon
    // ne sert que sur les pentes et les dévers, où elle se décale.
    float utile=max(smoothstep(.12f,.65f,abs(v.oeil.y+q.y-c.effets.z)),
                    smoothstep(.004f,.014f,1.f-abs(normale.y)));
    if(utile<=0.f)return base;
    float3 rayon=normalize(q);
    float3 dir=reflect(rayon,normale);
    float avant=dot(dir,v.axe.xyz);
    if(avant<.12f)return base;
    float pas=.28f+.026f*z;
    float t=pas;
    float2 point=uv;
    float confiance=0;
    for(int i=0;i<9;++i){
        float profondeur=z+avant*t;
        point=positionEcran(q+dir*t,v,profondeur);
        if(any(point<=0.f)||any(point>=1.f))break;
        float mur=profondeurVue(fond.sample(compositionProche,point),v);
        float ecart=profondeur-mur;
        if(ecart>0.f){
            // Resserrer le point touché entre les deux derniers pas. Sans cela,
            // les neuf pas dessinent des marches dans le reflet.
            float debut=t-pas,fin=t;
            for(int k=0;k<4;++k){
                float milieu=.5f*(debut+fin),p=z+avant*milieu;
                float2 r=positionEcran(q+dir*milieu,v,p);
                float m=profondeurVue(fond.sample(compositionProche,r),v);
                if(p>m){fin=milieu;point=r;mur=m;ecart=p-m;}else debut=milieu;
            }
            // Rejeter le nez de la voiture et les premiers plans disjoints.
            confiance=(1.f-smoothstep(.15f,.4f+pas,ecart))*smoothstep(.15f,1.3f,mur-z);
            break;
        }
        pas*=1.53f;t+=pas;
    }
    if(confiance<=0.f)return base;
    float2 bordure=min(point,1.f-point);
    confiance*=smoothstep(0.f,.08f,min(bordure.x,bordure.y))*(1.f-smoothstep(42.f,94.f,z));
    half4 incident=scene.sample(compositionLineaire,point);
    float fresnel=1.f-saturate(abs(dot(rayon,normale)));
    return mix(base,incident.rgb,half(confiance*utile*c.effets.x*fresnel*.23f)*smoothstep(.24h,.9h,incident.a));
}
inline half4 composerPixel(EcranMetal f,constant RaccordMetal& c,
    texture2d<half> scene,depth2d<float> fond,texture2d<half> passe){
    float2 uv=f.uv;
    half4 pixel=scene.sample(compositionLineaire,uv);
    // Les dérivées doivent rester disponibles sur le groupe complet.
    if(c.effets.y==0.f&&simd_all(pixel.a>=.2h))return half4(pixel.rgb,1.h);
    float z=profondeurVue(fond.sample(compositionProche,uv),c.vue);
    float3 q=positionVue(uv,z,c.vue);
    float3 n=cross(dfdx(q),dfdy(q));
    if(c.effets.x>0.f&&pixel.a<.2h&&dot(n,n)>1e-16f)
        pixel.rgb=refletEcran(uv,q,z,normalize(n),pixel.rgb,scene,fond,c);
    if(c.effets.y>0.f){
        float3 relatif=q+(c.vue.oeil.xyz-c.avant.oeil.xyz);
        float ancienZ=dot(relatif,c.avant.axe.xyz);
        // Les éléments solidaires du pilote (instruments, gants) suivent
        // l'écran. Le décor et les autres voitures suivent la caméra.
        float2 ancien=z<1.4f?uv:positionEcran(relatif,c.avant,ancienZ);
        if(ancienZ>.04f&&all(ancien>0.f)&&all(ancien<1.f)){
            half3 histoire=passe.sample(compositionLineaire,ancien).rgb;
            half3 a=scene.sample(compositionLineaire,uv,int2(-1,0)).rgb;
            half3 b=scene.sample(compositionLineaire,uv,int2(1,0)).rgb;
            half3 d=scene.sample(compositionLineaire,uv,int2(0,-1)).rgb;
            half3 e=scene.sample(compositionLineaire,uv,int2(0,1)).rgb;
            half3 bas=min(pixel.rgb,min(min(a,b),min(d,e)));
            half3 haut=max(pixel.rgb,max(max(a,b),max(d,e)));
            histoire=clamp(histoire,bas,haut);
            float poids=.79f-.34f*smoothstep(.001f,.06f,length(ancien-uv));
            pixel.rgb=mix(pixel.rgb,histoire,half(poids));
        }
    }
    return half4(pixel.rgb,1.h);
}
fragment half4 compositionMetal(EcranMetal f [[stage_in]],constant RaccordMetal& c [[buffer(0)]],
    texture2d<half> scene [[texture(0)]],depth2d<float> fond [[texture(1)]],texture2d<half> passe [[texture(2)]]){
    return composerPixel(f,c,scene,fond,passe);
}

// Accueil uniquement. L'air éclairé entre l'œil et la première surface
// suit la carte d'ombre du décor, y compris les ajours du feuillage.
// Intégrer dans ce repère orthographique évite de reprojeter chaque pas.
fragment half4 vitrineMetal(EcranMetal f [[stage_in]],constant RaccordMetal& c [[buffer(0)]],
    constant Vue& v [[buffer(1)]],texture2d<half> scene [[texture(0)]],depth2d<float> fond [[texture(1)]],
    texture2d<half> passe [[texture(2)]],depth2d<float> ombres [[texture(3)]]){
    half4 pixel=composerPixel(f,c,scene,fond,passe);
    float z=profondeurVue(fond.sample(compositionProche,f.uv),c.vue);
    float3 q=positionVue(f.uv,z,c.vue);
    float3 rayon=normalize(q);
    float portee=min(length(q),42.f);
    float3 origine=repereOmbre(v.oeil.xyz,v);
    constexpr int n=24;
    float3 pas=(repereOmbre(v.oeil.xyz+portee*rayon,v)-origine)/float(n);
    float grain=fract(52.982f*fract(dot(floor(f.position.xy),float2(.06711056,.00583715))));
    float3 p=origine+pas*grain;
    float lumiere=0;
    for(int i=0;i<n;++i,p+=pas)
        lumiere+=ombres.sample_compare(comparaison,p.xy*float2(.5f,-.5f)+.5f,p.z-.0004f);
    float versSoleil=saturate(dot(rayon,v.soleil.xyz));
    float phase=.030f+.40f*puissance8(versSoleil)+1.26f*pow(versSoleil,85.f);
    float energie=lumiere/float(n)*phase*v.climat.x*(1.f-.82f*v.temps.w);
    // En deçà de la voiture, très peu d'air diffuse la lumière.
    float brume=(1.f-exp(-.015f*portee))*smoothstep(1.f,22.f,portee);
    float3 couleur=float3(pixel.rgb);
    // Le film de la scène est déjà encodé en racine carrée.
    float3 diffusion=brume*energie*float3(1,.49,.21);
    couleur=sqrt(mix(couleur*couleur,float3(1),saturate(diffusion)));
    // Préserver le détail des hautes lumières et le noir du caoutchouc.
    float3 contraste=couleur*(1.f-couleur)*(couleur-.4f);
    couleur+=contraste*float3(.88f,.72f,.67f)*v.climat.x;
    return half4(half3(couleur),1.h);
}
