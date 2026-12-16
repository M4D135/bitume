#include <metal_stdlib>
using namespace metal;

vertex float4 ecran(uint i [[vertex_id]]) {
    float2 p = float2((i << 1u) & 2u, i & 2u);
    return float4(p * 2.f - 1.f, .25f, 1.f);
}


// Flux de triangles généré depuis les pièces du jeu. Les positions ont
// déjà été projetées pour la convention Metal, sans division par W.
struct Sommet {
    float4 clip;
    float4 hdr;
};
struct Projete {
    float4 p [[position]];
    float4 hdr;
};
vertex Projete voiture(uint i [[vertex_id]],device const Sommet* donnees [[buffer(0)]]) {
    const Sommet v=donnees[i];
    return Projete{v.clip,v.hdr};
}
fragment half4 peinture(Projete v [[stage_in]]) {
    return half4(v.hdr);
}
// FERRO 0.3.102, RESOLVE_PHOTO. Même ordre des quatre échantillons,
// même précision float pour le poids et l'accumulation dans les deux voies.
inline void ajouter(half4 brut, thread float4 &somme, thread float &norme) {
    float4 c = max(float4(brut), float4(0.f));
    float w = 1.f / (1.f + 2.f * max(c.x, max(c.y, c.z)));
    somme += c * w;
    norme += w;
}

struct Sortie {
    half4 c [[color(0)]];
    float z [[depth(any)]];
};
fragment Sortie relire(float4 p [[position]],
                       texture2d_ms<half, access::read> image [[texture(0)]],
                       depth2d_ms<float, access::read> z [[texture(1)]]) {
    uint2 xy = uint2(p.xy);
    float4 somme = float4(0.f);
    float norme = 0.f;
    for (uint i = 0; i < 4; ++i) ajouter(image.read(xy, i), somme, norme);
    float proche = min(min(z.read(xy, 0), z.read(xy, 1)), min(z.read(xy, 2), z.read(xy, 3)));
    return Sortie{half4(somme / norme), proche};
}

// FERRO 0.3.102, REGARD en MSAA 4×. Un échantillon différent à chaque
// emplacement. Les coordonnées débordantes reprennent le dernier pixel valide.
constant uint2 pas[4]={uint2(0,1),uint2(2,0),uint2(1,3),uint2(3,2)};
inline float distanceVue(float4 d) {
    float m = max(max(d[0],d[1]),max(d[2],d[3]));
    float n=1.f,f=24.f;
    return m>=1.f ? f : (2.f*f*n)/(f+n-(2.f*m-1.f)*(f-n));
}
kernel void regardSepare(depth2d_ms<float, access::read> z [[texture(0)]],
                         texture2d<float, access::write> carte [[texture(1)]],
                         device float4* mesures [[buffer(0)]],
                         constant uint& audit [[buffer(1)]],
                         uint2 g [[thread_position_in_grid]]) {
    if(g.x>=carte.get_width() || g.y>=carte.get_height()) return;
    uint2 bord=uint2(z.get_width(),z.get_height())-1u;
    float4 d;
    for (uint j=0;j<4;++j) d[j]=z.read(min(g*4u+pas[j],bord),j);
    if(audit){
        uint w=z.get_width();
        for(uint y=0;y<4;y++)for(uint x=0;x<4;x++){
            uint2 p=g*4u+uint2(x,y);
            if(all(p<=bord)) mesures[p.y*w+p.x]=float4(z.read(p,0),z.read(p,1),z.read(p,2),z.read(p,3));
        }
    }
    carte.write(float4(distanceVue(d),0.f,0.f,0.f),g);
}
// Le rasteriseur conserve seul la responsabilité de la profondeur.
// La couleur multiéchantillonnée n'a pas à quitter cette tuile.
struct HDR { half4 c [[color(0)]]; };
kernel void couleurLocale(imageblock<HDR, imageblock_layout_implicit> bloc,
                         texture2d<half, access::write> sortie [[texture(0)]],
                         uint2 tuile [[threadgroup_position_in_grid]],
                         ushort2 xy [[thread_position_in_threadgroup]]) {
    uint2 p=tuile*16u+uint2(xy);
    if(p.x>=sortie.get_width() || p.y>=sortie.get_height()) return;
    float4 somme=float4(0.f);
    float norme=0.f;
    for(ushort i=0;i<4;++i)
        ajouter(bloc.read(xy,i,imageblock_data_rate::sample).c,somme,norme);
    sortie.write(half4(somme/norme),p);
}
kernel void couleurEnPlace(imageblock<HDR, imageblock_layout_implicit> bloc,
                         ushort2 xy [[thread_position_in_threadgroup]]) {
    float4 somme=float4(0.f);
    float norme=0.f;
    for(ushort i=0;i<4;++i)
        ajouter(bloc.read(xy,i,imageblock_data_rate::sample).c,somme,norme);
    bloc.write(HDR{half4(somme/norme)},xy,ushort(15));
}

// Transposition du tonemapAgx de FERRO src/ferro/wgsl/post.wgsl à exposition 1.
// AgX minimal de Benjamin Wrensch, d'après Troy Sobotka. Sortie déjà codée.
kernel void apercu(texture2d<half,access::read> image [[texture(0)]],
                   device uchar4* pixels [[buffer(0)]],
                   uint2 xy [[thread_position_in_grid]]) {
    if(xy.x>=image.get_width() || xy.y>=image.get_height()) return;
    const float3x3 entree(
        float3(.842479062253094,.0423282422610123,.0423756549057051),
        float3(.0784335999999992,.878468636469772,.0784336),
        float3(.0792237451477643,.0791661274605434,.879142973793104));
    const float3x3 sortie(
        float3(1.19687900512017,-.0528968517574562,-.0529716355144438),
        float3(-.0980208811401368,1.15190312990417,-.0980434501171241),
        float3(-.0990297440797205,-.0989611768448433,1.15107367264116));
    float3 v=entree*max(float3(image.read(xy).rgb),float3(0.f));
    v=(clamp(log2(max(v,float3(1e-10f))),-12.47393f,4.026069f)+12.47393f)/(4.026069f+12.47393f);
    float3 v2=v*v,v4=v2*v2;
    v=15.5f*v4*v2-40.14f*v4*v+31.96f*v4-6.868f*v2*v+.4298f*v2+.1191f*v-.00232f;
    pixels[xy.y*image.get_width()+xy.x]=uchar4(uchar3(round(255.f*clamp(sortie*v,0.f,1.f))),255);
}
