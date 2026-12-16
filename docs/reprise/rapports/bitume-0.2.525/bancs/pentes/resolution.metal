#include <metal_stdlib>
using namespace metal;

vertex float4 ecran(uint i [[vertex_id]]) {
    float2 p = float2((i << 1u) & 2u, i & 2u);
    return float4(p * 2.f - 1.f, .25f, 1.f);
}

// Deux pentes par case, qui se recouvrent, avec variations de W.
// Le rasteriseur produit la profondeur D32Float et la couverture MSAA.
struct Triangle {
    float4 p [[position]];
    float z [[sample_no_perspective]];
    uint numero [[flat]];
};
vertex Triangle pente(uint n [[vertex_id]], uint i [[instance_id]]) {
    uint caseId=i>>1;
    float2 origine=float2(caseId%26u,caseId/26u);
    float2 v=n==0 ? float2(.031,.043) : n==1 ? float2(.974,.263) : float2(.311,.975);
    if(i&1u)v=1.f-v;
    float2 ndc=(origine+v)*float2(2.f/26.f,2.f/17.f)-1.f;
    float w=n==0 ? .75f : n==1 ? 1.25f : 1.75f;
    float z=n==0 ? .215f : n==1 ? .883f : .999f;
    if((caseId%3u)==0u) z=.991f+.0089f*z;
    float4 p=float4(ndc*w,z*w,w);
    return Triangle{p,p.z/p.w,i};
}
inline half4 pigment(uint i) {
    return i&1u ? half4(4.h, .5h, .25h, 1.h) : half4(.25h, 1.5h, 3.h, 1.h);
}
struct MotifLocal {
    half4 c [[color(0)]];
    float miroir [[color(1)]];
};
fragment half4 mire(Triangle p [[stage_in]]) { return pigment(p.numero); }
fragment half4 mireDetail(Triangle p [[stage_in]]) {
    uint2 xy=uint2(p.p.xy);
    uint h=xy.x*1664525u+xy.y*1013904223u+p.numero*2654435761u;
    float4 couleur=float4(1u+(h&255u),1u+((h>>8u)&255u),1u+((h>>16u)&255u),32u)/32.f;
    return half4(couleur);
}
fragment MotifLocal centre(Triangle p [[stage_in]]) { return MotifLocal{pigment(p.numero),p.p.z}; }
fragment MotifLocal positionEchantillon(Triangle p [[stage_in]], uint j [[sample_id]]) {
    return MotifLocal{pigment(p.numero),j<4 ? p.p.z : 0.f};
}
fragment MotifLocal interpolant(Triangle p [[stage_in]]) { return MotifLocal{pigment(p.numero),p.z}; }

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
    float n=.04f,f=230.f;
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
struct Pixel {
    half4 c [[color(0)]];
    float miroir [[color(1)]];
};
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
kernel void lectureDirecte(imageblock<Pixel, imageblock_layout_implicit> bloc,
                         texture2d<half, access::write> sortie [[texture(0)]],
                         texture2d<float, access::write> carte [[texture(1)]],
                         device float4* mesures [[buffer(0)]],
                         constant uint& audit [[buffer(1)]],
                         constant uint2& taille [[buffer(2)]],
                         uint2 tuile [[threadgroup_position_in_grid]],
                         ushort2 xy [[thread_position_in_threadgroup]]) {
    uint2 origine=16u*tuile,p=origine+uint2(xy);
    if(any(p>=taille))return;
    float4 somme=float4(0.f);
    float norme=0.f;
    float4 bruts;
    for(ushort i=0;i<4;++i){
        Pixel v=bloc.read(xy,i,imageblock_data_rate::sample);
        bruts[i]=v.miroir;
        ajouter(v.c,somme,norme);
    }
    if(audit)mesures[taille.x*p.y+p.x]=bruts;
    sortie.write(half4(somme/norme),p);
    if(all((p&3u)==uint2(0))){
        float4 d;
        for(ushort j=0;j<4;++j){
            ushort2 lecture=ushort2(min(p+pas[j],taille-1u)-origine);
            d[j]=bloc.read(lecture,j,imageblock_data_rate::sample).miroir;
        }
        uint2 g=p/4u;

        carte.write(float4(distanceVue(d),0.f,0.f,0.f),g);
    }
}
