#include "route/Essence.hpp"
#include <cassert>
#include <cstdio>

int main(){
    using R=bitume::ReserveRoute;
    R r;
    r.actualiser(0,72,1700,1800,4100);
    assert(r.etat==R::Normal);
    r.actualiser(500,54,1200,1300,3600);
    assert(r.etat==R::Prochaine&&r.taux<=.05);
    r.actualiser(510,15,1190,1290,3590);
    assert(r.etat==R::Insuffisant);
    r.actualiser(515,0,1185,1285,3585);
    assert(r.etat==R::Vide);
    r.actualiser(1800,72,-100,0,2300);
    assert(r.etat==R::Prochaine);
    r.actualiser(2450,60,1550,1650,3750);
    assert(r.etat==R::Prochaine);
    r.actualiser(2447,60,1553,1653,3753);
    assert(r.dernier==2447&&r.litres==60);
    R marge;
    marge.actualiser(0,41,1600,1700,2800);
    assert(marge.etat==R::Prochaine);
    marge.actualiser(1100,41,500,600,1700);
    // Le conseil est conservé jusqu'au prochain plein ou à la station suivante.
    assert(marge.etat==R::Prochaine);
    marge.actualiser(1700,71,-100,0,1100);
    assert(marge.etat==R::Normal);
    std::puts("Réserve, ordre des alertes, recul, changement de station et plein contrôlés");
}
