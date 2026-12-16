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
};
fragment Motif mire(float4 p [[position]]) {
    uint2 xy = uint2(p.xy);
    uint k = (xy.x + 3u * xy.y) & 31u;
    uint masque = k < 14u ? 0u : k == 14u ? 8u : k == 15u ? 5u :
                  k == 16u ? 7u : k == 17u ? 14u : 15u;
    uint h = xy.x * 1664525u + xy.y * 1013904223u;
    float4 c = float4(1u + (h & 255u), 1u + ((h >> 8u) & 255u),
                      1u + ((h >> 16u) & 255u), 32u) / 32.f;
    return Motif{half4(c), masque};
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

struct Pixel { half4 c [[color(0)]]; };
kernel void surTuile(imageblock<Pixel, imageblock_layout_implicit> bloc,
                     ushort2 xy [[thread_position_in_threadgroup]]) {
    float4 somme = float4(0.f);
    float norme = 0.f;
    for (ushort i = 0; i < 4; ++i)
        ajouter(bloc.read(xy, i, imageblock_data_rate::sample).c, somme, norme);
    // Couleur déjà résolue sur les quatre emplacements avant la sortie matérielle.
    // Le minimum de profondeur est résolu indépendamment par le descripteur Metal.
    bloc.write(Pixel{half4(somme / norme)}, xy, ushort(15));
}
