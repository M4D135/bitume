#pragma once
#include <cstdint>

// Signature de David sur l’accueil : son pseudo et son avatar GitHub, retracé
// en formes (le jeu n’importe aucune image). Repère : disque de rayon 1 centré
// en 0, y vers le bas.
namespace bitume::signature {
constexpr char pseudo[]="M 4 D 1 3 5";
constexpr std::uint32_t disque=0xb94828,amandes=0xf6ed92;
// Moitié droite du masque en courbes de Bézier, du creux entre les cornes à
// l’encoche du bas. La gauche en est le reflet.
constexpr float depart[2]={0.f,-.407f};
constexpr float demi[38][6]={
    {.054f,-.407f,.118f,-.384f,.162f,-.379f},{.207f,-.375f,.244f,-.377f,.267f,-.379f},{.289f,-.381f,.287f,-.385f,.299f,-.39f},
    {.312f,-.396f,.329f,-.402f,.344f,-.412f},{.358f,-.422f,.372f,-.431f,.387f,-.451f},{.403f,-.47f,.427f,-.506f,.437f,-.527f},
    {.447f,-.549f,.449f,-.56f,.448f,-.582f},{.447f,-.605f,.431f,-.665f,.431f,-.665f},{.431f,-.665f,.452f,-.664f,.464f,-.659f},
    {.476f,-.655f,.49f,-.647f,.503f,-.637f},{.516f,-.627f,.529f,-.615f,.541f,-.599f},{.553f,-.582f,.565f,-.561f,.574f,-.538f},
    {.583f,-.516f,.592f,-.492f,.596f,-.462f},{.601f,-.431f,.604f,-.392f,.602f,-.357f},{.599f,-.322f,.589f,-.279f,.58f,-.253f},
    {.571f,-.226f,.563f,-.219f,.547f,-.198f},{.53f,-.177f,.492f,-.144f,.481f,-.126f},{.47f,-.109f,.476f,-.104f,.481f,-.093f},
    {.485f,-.082f,.491f,-.072f,.508f,-.06f},{.526f,-.049f,.56f,-.038f,.585f,-.022f},{.611f,-.006f,.642f,.018f,.662f,.038f},
    {.682f,.059f,.695f,.079f,.706f,.099f},{.717f,.119f,.724f,.135f,.728f,.159f},{.732f,.184f,.734f,.219f,.728f,.247f},
    {.723f,.276f,.709f,.305f,.695f,.33f},{.681f,.354f,.673f,.366f,.646f,.396f},{.618f,.425f,.56f,.468f,.53f,.505f},
    {.501f,.543f,.488f,.596f,.47f,.621f},{.452f,.646f,.442f,.649f,.42f,.654f},{.398f,.658f,.338f,.648f,.338f,.648f},
    {.338f,.648f,.332f,.639f,.338f,.626f},{.344f,.614f,.37f,.591f,.377f,.571f},{.383f,.552f,.38f,.526f,.377f,.511f},
    {.373f,.496f,.38f,.494f,.354f,.483f},{.329f,.473f,.257f,.458f,.223f,.445f},{.188f,.432f,.173f,.424f,.146f,.407f},
    {.118f,.389f,.082f,.348f,.058f,.341f},{.034f,.333f,0.f,.363f,0.f,.363f},
};
// Trois amandes : l’œil droit (le gauche en reflet) et celle du centre.
// L’angle est en degrés, dans le sens des aiguilles d’une montre.
struct Ellipse {float x,y,a,b,angle;};
constexpr Ellipse oeil={.261f,-.142f,.24f,.126f,-24.1f},centre={0.f,.172f,.162f,.081f,90.f};
// Le masque entier : la moitié droite, puis son reflet parcouru à rebours.
template<class Debut,class Courbe> void masque(Debut debut,Courbe courbe){
    debut(depart[0],depart[1]);
    for(const auto& c:demi)courbe(c[0],c[1],c[2],c[3],c[4],c[5]);
    for(int i=37;i>=0;--i){
        const float* a=i?demi[i-1]+4:depart;
        courbe(-demi[i][2],demi[i][3],-demi[i][0],demi[i][1],-a[0],a[1]);
    }
}
// Les amandes, rendues par poser(x, y, a, b, angle).
template<class Poser> void yeux(Poser poser){
    poser(oeil.x,oeil.y,oeil.a,oeil.b,oeil.angle);
    poser(-oeil.x,oeil.y,oeil.a,oeil.b,-oeil.angle);
    poser(centre.x,centre.y,centre.a,centre.b,centre.angle);
}
}
