#include <metal_stdlib>
using namespace metal;

vertex float4 ecran(uint i [[vertex_id]]) {
    float2 p = float2((i << 1u) & 2u, i & 2u);
    return float4(p * 2.f - 1.f, .25f, 1.f);
}

// Une occlusion procédurale. Les franges incluent des pixels pour lesquels
// l'échantillon 0 ne porte pas la profondeur la plus proche.
struct Motif {
    half4 c [[color(0)]];
    uint masque [[sample_mask]];
    float z [[depth(any)]];
};
struct MotifLocal {
    half4 c [[color(0)]];
    float miroir [[color(1)]];
    uint masque [[sample_mask]];
    float z [[depth(any)]];
};
inline Motif calculerMire(float4 p) {
    uint2 xy = uint2(p.xy);
    uint k = (xy.x + 3u * xy.y + ((xy.x + xy.y) >> 2u)) & 31u;
    uint masque = k < 14u ? 0u : k == 14u ? 8u : k == 15u ? 5u :
                  k == 16u ? 7u : k == 17u ? 14u : 15u;
    uint h = xy.x * 1664525u + xy.y * 1013904223u;
    float4 c = float4(1u + (h & 255u), 1u + ((h >> 8u) & 255u),
                      1u + ((h >> 16u) & 255u), 32u) / 32.f;
    float z = float(32u + ((h >> 22u) & 255u)) / 512.f;
    return Motif{half4(c), masque, z};
}
fragment Motif mire(float4 p [[position]]) {
    return calculerMire(p);
}
fragment MotifLocal mireLocale(float4 p [[position]]) {
    Motif m = calculerMire(p);
    return MotifLocal{m.c, m.z, m.masque, m.z};
}
// Contrôle supplémentaire. À couverture égale, les quatre échantillons
// d'un pixel reçoivent quatre profondeurs strictement distinctes.
fragment Motif mireParEchantillon(float4 p [[position]], uint j [[sample_id]]) {
    Motif m=calculerMire(p);
    m.z+=float(j)/512.f;
    return m;
}
fragment MotifLocal localeParEchantillon(float4 p [[position]], uint j [[sample_id]]) {
    Motif m=calculerMire(p);
    m.z+=float(j)/512.f;
    return MotifLocal{m.c,m.z,m.masque,m.z};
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
    if(audit) mesures[carte.get_width()*g.y+g.x]=d;
    carte.write(float4(distanceVue(d),0.f,0.f,0.f),g);
}
struct Pixel {
    half4 c [[color(0)]];
    float miroir [[color(1)]];
};
kernel void surTuile(imageblock<Pixel, imageblock_layout_implicit> bloc,
                     texture2d<float, access::write> carte [[texture(1)]],
                     device float4* mesures [[buffer(0)]],
                     constant uint& audit [[buffer(1)]],
                     constant uint2& taille [[buffer(2)]],
                     threadgroup float* partages [[threadgroup(0)]],
                     uint2 tuile [[threadgroup_position_in_grid]],
                     ushort2 xy [[thread_position_in_threadgroup]]) {
    // 16 blocs de 4×4 dans chaque tuile 16×16, 4 profondeurs par bloc.
    uint2 p=tuile*16u+uint2(xy),g=p/4u;
    uint depart=4u*((uint(xy.y)/4u)*4u+uint(xy.x)/4u);
    bool valide=all(p<taille);
    if(valide){
        float4 somme=float4(0.f);
        float norme=0.f;
        // Chaque fil lit et réécrit uniquement son pixel. Les voisins n'ont
        // donc jamais à relire le miroir après sa résolution.
        for(ushort i=0;i<4;++i){
            Pixel valeur=bloc.read(xy,i,imageblock_data_rate::sample);
            ajouter(valeur.c,somme,norme);
            if(all(p==min(g*4u+pas[i],taille-1u))) partages[depart+i]=valeur.miroir;
        }
        bloc.write(Pixel{half4(somme/norme),1.f},xy,ushort(15));
    }
    // Les fils hors image de la dernière tuile arrivent aussi à la barrière.
    threadgroup_barrier(mem_flags::mem_threadgroup);
    if(valide && all((p&3u)==uint2(0))){
        float4 d=float4(partages[depart],partages[depart+1],partages[depart+2],partages[depart+3]);
        if(audit) mesures[carte.get_width()*g.y+g.x]=d;
        carte.write(float4(distanceVue(d),0.f,0.f,0.f),g);
    }
}

// Variante sans barrière. Aucun fil ne réécrit le bloc. Un fil par carré
// lit directement ses quatre échantillons, les autres résolvent leur HDR.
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
    for(ushort i=0;i<4;++i)
        ajouter(bloc.read(xy,i,imageblock_data_rate::sample).c,somme,norme);
    sortie.write(half4(somme/norme),p);
    if(all((p&3u)==uint2(0))){
        float4 d;
        for(ushort j=0;j<4;++j){
            ushort2 lecture=ushort2(min(p+pas[j],taille-1u)-origine);
            d[j]=bloc.read(lecture,j,imageblock_data_rate::sample).miroir;
        }
        uint2 g=p/4u;
        if(audit)mesures[carte.get_width()*g.y+g.x]=d;
        carte.write(float4(distanceVue(d),0.f,0.f,0.f),g);
    }
}
