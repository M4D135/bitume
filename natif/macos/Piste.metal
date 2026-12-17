#include <metal_stdlib>
using namespace metal;

struct Vue {
    float4 oeil,axe,droit,haut,soleil,gazon,cimes,temps;
    float4 centre,ombreX,ombreY;
};
struct Objet {float4 p,a,d,h,pilote,livree;};
struct Sol {float4 p,n,c;};
struct Plante {float4 p,d;};
struct Sommet {packed_float3 p,n;packed_float4 rgba;float mat,g;};
struct Trace {float4 pos [[position]];float3 p;float3 n;float2 uv;float4 teinte;};
constant float2 coin[6]={{0,0},{1,0},{1,1},{0,0},{1,1},{0,1}};
constexpr sampler lin(address::repeat,filter::linear,mip_filter::linear);
constexpr sampler bord(address::clamp_to_edge,filter::linear,mip_filter::linear);
constexpr sampler comparaison(address::clamp_to_edge,filter::linear,compare_func::less_equal);

inline float3 repereOmbre(float3 p,constant Vue& v){
    float3 q=p-v.centre.xyz;
    return float3(dot(v.ombreX.xyz,q),dot(v.ombreY.xyz,q),.5f-dot(v.soleil.xyz,q)/240.f);
}
inline float4 projet(float3 p,constant Vue& v){
    if(v.oeil.w==1.f)return float4(repereOmbre(p,v),1);
    float3 q=p-v.oeil.xyz;
    float z=dot(v.axe.xyz,q);
    return float4(dot(v.droit.xyz,q)*v.droit.w,dot(v.haut.xyz,q)*v.haut.w,z*1.000072f-.045f,z);
}
inline float eclat(float3 p,constant Vue& v,depth2d<float> ombres,float biais=.0004f){
    float3 q=repereOmbre(p,v);
    float part=1.f-smoothstep(.78f,1.f,max(abs(q.x),abs(q.y)));
    float2 uv=q.xy*float2(.5f,-.5f)+.5f;
    float z=q.z-biais;
    // Quatre comparaisons bilinéaires décalées en quinconce réduisent
    // les marches en bord d'ombre. Le noyau est fixe dans l'espace lumière.
    float pas=.40f/float(ombres.get_width());
    float a=.25f*(ombres.sample_compare(comparaison,uv+float2(-2,1)*pas,z)
                 +ombres.sample_compare(comparaison,uv+float2(1,2)*pas,z)
                 +ombres.sample_compare(comparaison,uv+float2(2,-1)*pas,z)
                 +ombres.sample_compare(comparaison,uv+float2(-1,-2)*pas,z));
    return mix(.58f,a,part);
}
inline float3 film(float3 c){
    c=max(c,0.f);
    return sqrt(saturate(c*(2.25f*c+.09f)/(c*(2.12f*c+.70f)+.16f)));
}
inline float3 voile(float3 c,float d,constant Vue& v){
    float humidite=v.temps.w;
    float3 fond=mix(float3(.82,.705,.57),float3(.633,.63,.621),humidite);
    return mix(c,fond,saturate(1.f-exp2(-d*(.0031f+.0037f*humidite))+smoothstep(335.f,520.f,d)));
}
inline float3 source(constant Vue& v){
    return mix(float3(2.84,1.79,.81),float3(3.57,2.13,.91),v.temps.w);
}
inline float3 diffus(constant Vue& v){
    return mix(float3(.29,.335,.415),float3(.232,.259,.29),v.temps.w);
}
vertex float4 fond(uint id [[vertex_id]]){
    return float4(float2((id<<1u)&2u,id&2u)*2.f-1.f,1,1);
}
fragment half4 ciel(float4 pos [[position]],constant Vue& v [[buffer(0)]],texture2d<float> bruit [[texture(0)]]){
    float2 ndc=pos.xy/v.temps.xy*float2(2,-2)+float2(-1,1);
    float3 r=normalize(v.axe.xyz+v.droit.xyz*(ndc.x/v.droit.w)+v.haut.xyz*(ndc.y/v.haut.w));
    float l=saturate(dot(r,v.soleil.xyz)),w=v.temps.w;
    float3 couleur=mix(float3(1.04,.72,.44),float3(.124,.27,.54),smoothstep(-.02f,.53f,r.y));
    float2 p=r.xz/(.045f+max(.0f,r.y))*.0023f+v.temps.z*float2(.000027f,0);
    float nuage=bruit.sample(lin,p).r*.52f+bruit.sample(lin,p*2.7f).g*.27f+
                 bruit.sample(lin,p*7.9f).b*.14f+bruit.sample(lin,p*18.6f).a*.07f;
    float densite=smoothstep(.47f-.26f*w,.64f,nuage);
    couleur=mix(couleur,mix(float3(1.34,1.11,.86),float3(.12,.143,.188),saturate((nuage-.28f)*1.48f+w*.26f)),densite);
    couleur+=float3(1,.56,.235)*(pow(l,26.f)*.63f+pow(l,500.f)*2.7f+pow(l,44000.f)*32.f);
    // Relief continu sur le pourtour du ciel. Les coordonnées suivent une
    // direction sur un cercle, donc aucune couture à la jonction d'azimut.
    float2 a=normalize(r.xz+1e-6f)*.017f;
    float4 fond=bruit.sample(lin,a),chaine=bruit.sample(lin,a*4.25f),detail=bruit.sample(lin,a*15.f);
    float4 col=fond*.56f+chaine*.31f+detail*.10f+bruit.sample(lin,a*71.f)*.03f;
    bool alpes=v.cimes.w>=4.f,aride=v.cimes.w==1.f,neige=v.cimes.w==2.f;
    float hauteur=alpes?.30f:aride?.17f:neige?.19f:.095f;
    float lointain=hauteur*(.47f+.58f*col.x);
    float crete=hauteur*(.21f+.82f*col.y);
    float proche=hauteur*(.05f+.62f*col.z);
    if(aride)crete=hauteur*(.24f+.39f*smoothstep(.286f,.458f,.72f*fond.y+.28f*chaine.y)+.23f*col.x+.06f*detail.w);
    float2 uvRoche=a*float2(17,21)+r.y*float2(.083f,.137f)+.005f*detail.xz;
    float4 roche=bruit.sample(lin,uvRoche),veines=bruit.sample(lin,uvRoche*3.74f);
    float lumiere=.12f+.51f*roche.g+.21f*veines.r+.16f*detail.z;
    float3 horizon=mix(float3(.65,.535,.44),float3(.39,.385,.407),w);
    horizon+=float3(.51,.28,.101)*pow(l,17.f);
    float3 massif=aride?float3(.342,.129,.054):float3(.134,.146,.173);
    massif*=.62f+lumiere;
    float pente=1.f-smoothstep(.0f,hauteur*.42f,crete-r.y);
    float givrage=smoothstep(.41f,.59f,.69f*roche.g+.20f*veines.g+pente-.78f);
    if(alpes||neige)massif=mix(massif,float3(.82,.80,.755),givrage*.96f);
    float3 relief=mix(horizon*.75f,couleur,smoothstep(lointain-.001f,lointain+.0015f,r.y));
    relief=mix(mix(massif,horizon,.42f),relief,smoothstep(crete-.001f,crete+.001f,r.y));
    relief=mix(mix(massif*.66f,horizon,.25f),relief,smoothstep(proche-.001f,proche+.001f,r.y));
    relief=mix(relief,horizon,.49f*(1.f-smoothstep(-.02f,.075f,r.y)));
    couleur=mix(float3(.102,.093,.081),relief,smoothstep(-.115f,-.006f,r.y));
    return half4(half3(film(couleur)),1);
}

vertex Trace piste(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],device const Sol* donnees [[buffer(1)]]){
    Sol s=donnees[id];
    return {projet(s.p.xyz,v),s.p.xyz,s.n.xyz,float2(s.p.w,s.n.w),s.c};
}
fragment half4 sol(Trace f [[stage_in]],constant Vue& v [[buffer(0)]],
                   texture2d<float> bruit [[texture(0)]],depth2d<float> ombres [[texture(1)]],texture2d<float> reflet [[texture(2)]]){
    float3 delta=v.oeil.xyz-f.p;float d=length(delta);
    float3 vue=delta/max(d,.01f),n=normalize(f.n);
    float w=v.temps.w;
    float2 uv=f.uv;
    float k=f.teinte.x;
    float2 q=k==0.f?uv*float2(f.teinte.y,1):f.p.xz;
    float4 grain=bruit.sample(lin,q*.26f);
    float4 zones=bruit.sample(lin,q*.0026f);
    float3 base;
    float rugosite=0;
    float e=eclat(f.p,v,ombres,.00075f);
    float3 soleil=source(v)*saturate(dot(n,v.soleil.xyz))*e;
    if(k==0.f){
        float bordure=(1.f-abs(uv.x))*f.teinte.y;
        float gomme=1.f-.26f*exp2(-pow(abs(abs(q.x)-1.12f)*1.6f,2.f));
        float4 granulats=bruit.sample(lin,q*.041f);
        float4 filets=bruit.sample(lin,q*float2(.082f,.00092f));
        float a=(.050f+.033f*zones.y+.012f*granulats.g+.014f*filets.r)*gomme;
        base=a*float3(1,.977,.965)*(.37f+.81f*grain.x+.42f*granulats.x);
        float ligne=1.f-smoothstep(.059f,.062f+fwidth(bordure),abs(bordure-.135f));
        float grille=step(uv.y,1.45f)*step(.5f,fract((floor(uv.y*2.75f)+floor(q.x*2.75f))*.5f));
        base=mix(base,float3(.87,.86,.805),max(ligne,grille));
        rugosite=w*(.4f+smoothstep(.25f,.76f,zones.r)*.6f);
    }else if(k==1.f){
        base=mix(float3(.52,.018,.008),float3(.83,.796,.73),step(.5f,fract(uv.y*.42f)));
        base*=.69f+.48f*grain.x;
        rugosite=w*.3f;
    }else if(k==2.f){
        base=v.gazon.xyz*(.45f+.7f*zones.y+.44f*grain.r);
        base*=mix(float3(.56,.42,.26),float3(1),smoothstep(0.f,.85f,uv.x+zones.z*.21f));
        base*=1.f-.57f*exp2(-abs(uv.x-3.3f)*2);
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
    float3 c=film(base*(diffus(v)+soleil));
    if(rugosite>0.f){
        float2 dv=((grain.xy-.5f)*.006f+(zones.xy-.5f)*.011f)*float2(.86f,1.35f);
        float2 ecran=f.pos.xy/v.temps.xy;
        float3 miroir=v.oeil.w>=3.f?float3(.51f,.54f,.56f)*(.52f+.48f*e):reflet.sample(bord,ecran+dv).rgb;
        float fresnel=.14f+.63f*pow(saturate(1.f-dot(n,vue)),4.f);
        // Les aspérités du bitume brisent le miroir entre les flaques.
        float3 diffuse=c*(.74f+.46f*grain.y);
        float flaque=smoothstep(.22f,.77f,.65f*zones.y+.35f*grain.z);
        c=mix(diffuse,miroir,rugosite*fresnel*(.50f+.48f*flaque));
        c+=float3(1,.65,.36)*pow(saturate(dot(reflect(-vue,n),v.soleil.xyz)),57.f)*rugosite*e*(.34f+grain.z);
    }
    return half4(half3(voile(c,d,v)),1);
}
vertex Trace arbre(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],device const Plante* donnees [[buffer(1)]]){
    Plante t=donnees[inst];
    float2 uv=coin[id%6];
    // Deux couronnes décalées en profondeur, centrées sur le même pied.
    // On recule le point de vue du feuillage pour réduire les croisements
    // entre arbres voisins. Chaque pied reste fixe. La direction solaire
    // ancre le masque des ombres dans le monde, indépendamment de la caméra.
    float2 vue=v.oeil.w==1.f?v.soleil.xz:v.oeil.xz-t.p.xz-28.f*v.axe.xz;
    float2 face=normalize(dot(vue,vue)<1.e-6f?float2(0,1):vue),droite=float2(face.y,-face.x);
    float couche=float(id/6);
    float epaisseur=t.p.w*t.d.y,phase=sin(t.d.x);
    // Les buissons les plus proches du rail sont les plus bas. Empêcher
    // leurs branches inclinées de couper la glissière au ras du sol.
    if(t.d.w==2.f)epaisseur=min(epaisseur,t.p.w<2.4f?1.86f:t.p.w<6.71f?5.25f:16.f);
    float largeur=mix(.88f+.09f*phase,.94f-.13f*phase,couche);
    float decalage=(uv.x-.5f)*largeur+uv.y*(phase*.083f+(couche-.5f)*.146f);
    float3 p=t.p.xyz;
    p.xz+=droite*decalage*epaisseur+face*epaisseur*uv.y*(couche-.5f)*.23f;
    p.y+=t.p.w*uv.y*(1.f-couche*(.113f+.205f*t.d.z));
    if(couche>0.f)uv.x=1.f-uv.x;
    // Le sous-bois pousse au ras du sol. Couvrir son pied avec la partie
    // feuillue de la ramure, sans répéter le tronc des grands sujets.
    if(t.d.w==2.f)uv.y=.39f+.61f*uv.y;
    return {projet(p,v),p,float3(droite,couche),uv,t.d};
}
fragment void masque(Trace f [[stage_in]],texture2d<float> foret [[texture(3)]]){
    float4 a=foret.sample(bord,f.uv);
    if(a.a<.39f||(f.n.z>.5f&&a.g<.19f))discard_fragment();
}
fragment half4 feuilles(Trace f [[stage_in]],constant Vue& v [[buffer(0)]],
                       depth2d<float> ombres [[texture(1)]],texture2d<float> foret [[texture(3)]],
                       texture2d<float> bruit [[texture(0)]]){
    float4 a=foret.sample(bord,f.uv);
    if(a.a<.15f||(f.n.z>.5f&&a.g<.19f))discard_fragment();
    float d=distance(v.oeil.xyz,f.p),k=f.teinte.z;
    float3 feuilles=mix(v.cimes.xyz,float3(.414,.171,.025),pow(k,2.f)*(f.teinte.w==1.f?.06f:1.f));
    if(f.teinte.w==2.f)feuilles=mix(v.gazon.xyz*.56f,float3(.165,.145,.028),k);
    float3 dir=normalize(f.p-v.oeil.xyz);
    float soleil=saturate(dot(dir,v.soleil.xyz));
    float3 base=mix(float3(.105,.063,.029),feuilles,a.g);
    float ombre=eclat(f.p,v,ombres,.002f);
    float3 lumiere=diffus(v)*(.52f+.42f*f.uv.y)+source(v)*(.098f+.87f*ombre);
    float2 q=(f.uv-float2(.5,.60))*float2(2.4,2.1);
    float bordure=saturate(dot(q,q));
    float4 grain=bruit.sample(lin,f.uv*.35f+k);
    float lat=dot(f.n.xy,v.soleil.xz)*(f.n.z>.5f?-q.x:q.x);
    float degrade=smoothstep(.0f,.68f,f.uv.y);
    float lumiereLocale=.63f+.72f*grain.g+.25f*lat+.16f*bordure;
    float3 c=film(base*lumiere*(.21f+a.r*1.29f)*(.52f+.48f*degrade)*lumiereLocale);
    c+=pow(soleil,25.f)*float3(.31,.172,.051)*(.56f*ombre+.36f)+pow(soleil,450.f)*float3(.76,.44,.144);
    return half4(half3(voile(c,d,v)),half(saturate(a.a*1.6f)));
}
inline uint entier(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
inline float alea(uint x){return float(entier(x)>>8u)/16777216.f;}
struct Semis {float4 p,d,a,db;};
// [[instance_id]] contient baseInstance, adresse absolue du semis dans le circuit.
// La base se referme à 145 m. La pointe et la racine restent fixes.
vertex Trace herbe(uint id [[vertex_id]],uint inst [[instance_id]],constant Vue& v [[buffer(0)]],device const Semis* donnees [[buffer(1)]]){
    Semis t=donnees[inst];
    uint j=id/3u+inst*269u;float z=alea(j*3),u=alea(j*3+1),r=alea(j*3+2);
    float3 d=t.d.xyz+u*t.db.xyz;
    float3 p=t.p.xyz+d*(t.p.w+z*4.3f)+u*t.a.xyz;
    float facteur=1.f-smoothstep(42.f,145.f,distance(v.oeil.xyz,p));
    // Seule la largeur suit le fondu. Sinon l'aire varie comme son carré et
    // le brin paraît pousser devant la voiture en deux ou trois images.
    float h=.058f+.197f*r;
    float3 b=float3(.5f-u,0,.5f-z);
    bool sommet=id%3==2;
    p+=sommet?(float3(0,h,0)+b*.42f*h):b*(id%3==0?.034f:-.034f)*facteur;
    p.y-=.019f;
    return {projet(p,v),p,d,float2(sommet?1.f:0.f,r),0};
}
fragment half4 brin(Trace f [[stage_in]],constant Vue& v [[buffer(0)]],depth2d<float> ombres [[texture(1)]]){
    float d=distance(f.p,v.oeil.xyz),e=eclat(f.p,v,ombres,.0008f);
    float3 c=v.gazon.xyz*(.23f+f.uv.x+.46f*f.uv.y)*(diffus(v)+source(v)*(.41f*e));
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
vertex Trace voiture(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],
                     device const Sommet* donnees [[buffer(1)]],constant Objet& o [[buffer(2)]]){
    Sommet s=donnees[id];
    float3 p=s.p,n=s.n;
    int g=int(s.g);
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
        if(g==10&&angle!=0.f){
            // Pivots anatomiques de poste/gants.js, différents sur chaque main.
            float cote=sign(p.z);
            float3 repos=cote<0?float3(.16909001f,.46249518f,-.14489043f)
                                :float3(.16904799f,.46436655f,.13606098f);
            float3 poignet=centre+tourner(repos-centre,axe,angle);
            float3x3 m=avantBras(poignet,cote)*transpose(avantBras(repos,cote));
            p=poignet+m*(p-repos);n=m*n;
        }else{
            p=tourner(p-centre,axe,angle);n=tourner(n,axe,angle);
            if(g<=2){
                p=tourner(p,float3(0,1,0),-o.pilote.y);n=tourner(n,float3(0,1,0),-o.pilote.y);
            }
            p+=centre;
        }
    }
    float3 pos=o.p.xyz+monde(p,o);
    float4 couleur=s.rgba;
    if(g==8&&o.livree.w>0.f)couleur.rgb=o.livree.rgb;
    if(g==11||g==12){
        float k=g==11?-1.f:1.f;
        float3 c=float3(.295f,g==11?.5605f:.557f,g==11?-.335f:.3377f);
        float3 h=float3(-k*sin(.179f),0,cos(.179f));
        float3 haut=float3(cos(.179f)*sin(.12f),cos(.12f),k*sin(.179f)*sin(.12f));
        float2 uv=.5f+float2(dot(p-c,h)/.093f,-dot(p-c,haut)/.056f);
        return {projet(pos,v),pos,monde(n,o),uv,float4(0,0,0,-k-2.f)};
    }
    return {projet(pos,v),pos,monde(n,o),float2(s.mat,p.y),couleur};
}
fragment half4 matiere(Trace f [[stage_in]],constant Vue& v [[buffer(0)]],constant Objet& o [[buffer(2)]],
                       texture2d<float> bruit [[texture(0)]],depth2d<float> ombres [[texture(1)]],
                       texture2d<float> gauche [[texture(4)]],texture2d<float> droite [[texture(5)]]){
    if(f.teinte.w<0.f){
        float3 image=f.teinte.w> -2.f?gauche.sample(bord,f.uv).rgb:droite.sample(bord,f.uv).rgb;
        float2 q=abs(2.f*f.uv-1.f);
        float vignette=1.f-.21f*smoothstep(.72f,1.f,max(q.x,q.y));
        return half4(half3((image*float3(.92,.916,.895)+.026f)*vignette),1);
    }
    float3 n=normalize(f.n);
    float3 delta=v.oeil.xyz-f.p;float d=length(delta);
    float3 vue=delta/max(d,.01f);
    // Restaurer les identifiants discrets après interpolation perspective.
    float k=round(f.uv.x*16.f)*.0625f,w=v.temps.w;
    float3 base=f.teinte.rgb;
    bool vernis=k>=15.8f&&k<17.3f,chrome=(k>=1.f&&k<2.f)||k==17.375f;
    bool gomme=k==7.25f||k==7.f,cuir=k>=28.f,bulle=f.teinte.w<.5f&&k==0.f;
    float3 dp=f.p-o.p.xyz;
    float3 local=float3(dot(dp,o.a.xyz),dot(dp,o.h.xyz),dot(dp,o.d.xyz));
    float2 uv=float2(local.z+local.x*.827f,local.y+local.x*.44f);
    bool roue=gomme&&abs(local.z)>.595f;
    // Le tore du pneu est 7,25. Le matériau 7 est celui du lettrage.
    bool bande=roue&&k==7.25f;
    bool planche=k==7.375f&&local.x>.38f;
    bool interne=abs(local.z)<.235f&&local.x<.66f&&local.x>-.76f&&local.y<.69f;
    bool laque=vernis&&k>16.9f&&k<17.3f;
    if(roue){
        bool avant=local.x>0.f;
        float3 axe=local-float3(avant?1.35f:-1.02f,avant?.345f:.369f,sign(local.z)*(avant?.85f:.883f));
        if(avant)axe=tourner(axe,float3(0,1,0),o.pilote.y);
        float angle=atan2(axe.y,axe.x)+o.pilote.x*(avant?1.f:.345f/.369f);
        uv=float2(axe.z,angle*(avant?.345f:.369f));
        bande=bande&&length(axe.xy)>(avant?.316f:.338f);
    }
    float proche=1.f-smoothstep(1.7f,5.f,d);
    float4 grain=bruit.sample(lin,uv*.86f);
    float4 relief=bruit.sample(lin,uv*.119f);
    float3 tangent=normalize(cross(n,abs(n.y)<.8f?float3(0,1,0):float3(0,0,1)));
    float3 bitangent=cross(n,tangent);
    float2 bosselage=(grain.xy-.5f)+(relief.xy-.5f)*.24f;
    n=normalize(n+(bosselage.x*tangent+bosselage.y*bitangent)*(cuir?.16f:gomme?.065f:chrome?.016f:.004f));
    if(cuir){
        // Cuir grainé, plis irréguliers qui restent fixés à la manche.
        float pli=sin(uv.y*213.f+sin(uv.x*90.f)*2.1f+2.6f*relief.b);
        base*=.68f+.44f*grain.w+.19f*relief.w-.15f*pow(saturate(pli),5.f)*proche;
    }else if(gomme){
        base*=float3(.88f,.82f,.79f)*(.70f+.36f*grain.z+.25f*relief.y);
    }
    float e=eclat(f.p,v,ombres,.00035f);
    float incidence=saturate(dot(n,v.soleil.xyz));
    float face=saturate(dot(n,vue)),fresnel=pow(1.f-face,4.f);
    float3 r=reflect(-vue,n);
    // Lobe du ciel entre les couronnes. Les reflets défilent dans la
    // direction réfléchie, attachés au monde et à la normale du panneau.
    float2 milieu=r.xz/(abs(r.y)+.24f)*.047f+f.p.xz*.00071f;
    float4 canopee=bruit.sample(lin,milieu);
    float4 detail=bruit.sample(lin,milieu*3.1f);
    float trou=smoothstep(.43f,.75f,canopee.r*.58f+detail.z*.24f+saturate(r.y)*.37f);
    float3 ciel=mix(float3(.058,.034,.021),float3(1.12,.875,.63),trou);
    ciel=mix(float3(.025,.013,.008),ciel,smoothstep(-.32f,.22f,r.y));
    float l=saturate(dot(r,v.soleil.xyz));
    float3 pointChaud=source(v)*(pow(l,26.f)*.55f+pow(l,vernis?217.f:chrome?152.f:64.f)*3.9f);
    if(chrome){
        // Brossage de l'aluminium, reflet large et continu sur les branches.
        float brosse=bruit.sample(lin,float2(uv.x*.046f,uv.y*3.1f)).x;
        ciel=mix(float3(.14,.08,.05),float3(.65,.48,.34),smoothstep(-.26f,.54f,r.y))*(.91f+.19f*brosse);
    }else if(roue){
        ciel=mix(ciel,float3(.3f,.21f,.14f)*saturate(r.y+.29f),.66f);
        pointChaud+=float3(.65,.46,.32)*pow(saturate(n.y),16.f);
    }
    float brillant=chrome?(interne?.19f:.42f):vernis?.079f:gomme?.039f:cuir?.012f:.009f;
    float3 reflet=(brillant+(cuir?.08f:gomme?.24f:.67f)*fresnel)*(ciel*(.66f+.34f*e)+pointChaud*(.14f+.86f*e));
    float ombre=smoothstep(-.041f,.32f,f.uv.y);
    // Éclairage indirect des flancs par le ciel et la chaussée humide.
    float3 rebond=float3(.092,.066,.048)*(.45f+.55f*face);
    float haut=saturate(n.y*.5f+.5f);
    rebond+=float3(.118,.112,.105)*haut*haut*(1.f-.68f*e);
    float3 c=base*(diffus(v)*(.53f+.41f*n.y)*float3(1.15,.85,.66f)+rebond+source(v)*incidence*e)+reflet;
    if(laque){
        // Séparer le pigment du lobe spéculaire. Au contre-jour, seul
        // le reflet direct du soleil peut désaturer entièrement la teinte.
        float3 pigment=base/max(max(base.x,base.y),max(base.z,.001f));
        float masque=(1.f-smoothstep(.989f,.9997f,l))*(1.f-smoothstep(.48f,1.f,fresnel));
        c*=mix(float3(1),float3(.125f)+.875f*pigment,.83f*masque);
    }
    if(roue||vernis||chrome){
        float tranche=pow(1.f-face,2.4f);
        float soleil=saturate(dot(v.soleil.xyz,-vue));
        float3 lisere=float3(1,.65,.38)*pow(soleil,4.f)*tranche*(.14f+.86f*haut);
        c+=lisere*(roue?.26f:vernis?.22f:.66f);
    }
    if(interne&&cuir)c*=float3(.96,1.12,1.25)*(.64f+.42f*face);
    if(k==18.0625f||planche){
        float teinte=planche?.031f:.038f;
        c=base*teinte*(.58f+.44f*face+.27f*grain.z)+.004f*reflet;
    }else if(k==18.f||k==18.25f){
        // Fonds et chiffres émaillés derrière la lunette.
        c=base*mix(float3(.109,.096,.092),float3(1.31,1.10f,.86f),smoothstep(.085f,.24f,base.r));
        c+=reflet*.11f;
    }
    if(bande&&w>.01f){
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
        float bord=exp2(-abs(profil-.065f)*70.f)+exp2(-abs(gorge-.006f)*900.f);
        float visible=w*(1.f-smoothstep(.13f,.29f,filtre))*(1.f-smoothstep(.127f,.151f,z));
        c=c*(1.f-.88f*rainure*visible)+float3(.019f,.014f,.011f)*bord*visible;
    }
    if(w>0.f&&proche>0.f&&(laque||roue||bulle)){
        // Gouttes de tailles et de centres variables, en mètres sur la
        // carrosserie et sur la gomme. Reflet supérieur et caustique basse.
        float2 maille=uv*(roue?60.f:63.f);
        float2 cellule=floor(maille);
        float4 eau=bruit.sample(lin,(cellule+.5f)/512.f,level(0));
        float2 q=(fract(maille)-.5f-(eau.xy-.5f)*.57f)/(.068f+.154f*eau.w);
        float m=dot(q,q);
        float intensite=(1.f-smoothstep(2.f,5.f,d))*w*(roue?.49f:.82f)*smoothstep(.49f,.79f,eau.z)*(1.f-smoothstep(.68f,1.13f,m));
        float lentille=pow(saturate(1.f-dot(q-float2(.24f,.39f),q-float2(.24f,.39f))),10.f);
        float bord=pow(saturate(1.f-dot(q+float2(.21f,.54f),q+float2(.21f,.54f))),5.f);
        c=mix(c,c*.48f+float3(1.25f,1.f,.72f)*(lentille*.91f+bord*.21f),intensite);
    }
    c*=.53f+.47f*ombre;
    return half4(half3(voile(film(c),d,v)),half(f.teinte.w));
}
vertex Trace contact(uint id [[vertex_id]],constant Vue& v [[buffer(0)]],constant Objet& o [[buffer(2)]]){
    float2 uv=coin[id]*2.f-1.f;
    float3 p=o.p.xyz+o.h.xyz*.016f+o.a.xyz*(uv.x*2.85f+.14f)+o.d.xyz*uv.y*1.61f;
    return {projet(p,v),p,0,uv,float4(exp2(-o.p.w*3.f),0,0,0)};
}
fragment half4 tache(Trace f [[stage_in]]){
    float2 q=abs(f.uv);
    float a=(1.f-smoothstep(.39f,1.f,max(q.x,q.y)));
    return half4(.017h,.013h,.011h,half(.81f*a*f.teinte.x));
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
    float pression=smoothstep(3.f,34.f,vitesse)*v.temps.w;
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
    float eclat=.58f+.23f*b+.10f*saturate(dot(v.soleil.xyz,v.axe.xyz));
    return {projet(p,v),p,0,uv,float4(float3(1.f,.94f,.82f)*eclat,alpha)};
}
fragment half4 embruns(Trace f [[stage_in]]){
    float densite=saturate(1.f-dot(f.uv,f.uv));
    return half4(half3(f.teinte.rgb),half(f.teinte.w*densite*densite));
}
vertex Trace averse(uint id [[vertex_id]],constant Vue& v [[buffer(0)]]){
    uint i=id/6;
    float2 uv=coin[id%6];
    float3 p=(float3(alea(i*3),alea(i*3+1),alea(i*3+2))-.5f)*28.f;
    float3 vitesse=float3(2,-24,-.8);
    p=fract((p-v.oeil.xyz+vitesse*v.temps.z)/28.f+.5f)*28.f-14.f;
    float distance=length(p);
    float3 q=v.oeil.xyz+p+v.droit.xyz*((uv.x-.5f)*(.002f+.00048f*distance));
    q+=(uv.y-.5f)*(vitesse-v.axe.xyz*v.axe.w)*.0046f;
    float4 clip=projet(q,v);
    return {clip,q,0,uv,float4(smoothstep(.57f,3.f,distance)*(1.f-smoothstep(8.f,14.f,distance)),0,0,0)};
}
fragment half4 goutte(Trace f [[stage_in]],constant Vue& v [[buffer(0)]]){
    float2 s=1.f-abs(2.f*f.uv-1.f);
    return half4(.897h,.886h,.814h,half(.65f*s.x*s.y*f.teinte.x*v.temps.w));
}
struct Glyph {float4 pos [[position]];float2 uv;};
vertex Glyph tableau(uint id [[vertex_id]],constant float4& cadre [[buffer(0)]]){
    float2 uv=coin[id%6];
    return {float4((cadre.xy+uv*cadre.zw)*float2(2,-2)+float2(-1,1),0,1),uv};
}
fragment half4 pixel(Glyph f [[stage_in]],texture2d<half> image [[texture(0)]]){
    return image.sample(bord,f.uv);
}
