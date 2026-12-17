#pragma once
#include "Tableau.hpp"
#include "Championnat.hpp"

namespace bitume {
// Écran arrêté, rendu une fois à chaque changement de manche ou de format.
inline Carte tableauCoupe(id<MTLDevice> gpu,const Championnat& coupe,const std::vector<Circuit>& circuits,
                          float W,float H,bool arrivee=true){
    const float e=std::min(W/1512.f,H/950.f);
    Peintre p(gpu,e,1340,846);
    const auto& manches=coupe.manches();
    const auto* manche=coupe.derniere();
    const auto top=coupe.classement();
    auto piste=[&](const MancheCoupe& m){
        return m.circuitIndex>=0&&m.circuitIndex<int(circuits.size())?circuits[m.circuitIndex].nom:m.circuitId;
    };
    constexpr uint32_t doux=0xdec5ac;
    p.cadre(CGRectMake(0,0,1340,846),36,0x170f0b,.93f);
    p.label("BITUME",44,72,48,creme,true);
    p.label("CHAMPIONNAT",51,99,15,ocre);
    float x=313;
    for(const char* saison:{"europe","monde","integral"}){
        bool actif=coupe.saison()==saison;
        float largeur=std::string_view(saison)=="integral"?379:282;
        p.ruban(x,28,largeur,70,6,actif,false);
        p.label(Championnat::titre(saison),x+21,75,25,actif?creme:doux,true,false,largeur-49);
        x+=largeur+14;
    }
    const auto message=coupe.termine()?"Coupe terminée   ·   "+top[0].nom+"   ·   "+texte("%d pts",top[0].points):
        coupe.active()?texte("Manche %d / %d    ·    ",coupe.index()+1,coupe.nombre())+piste(manches[coupe.index()]):
        std::string("Choisissez une coupe");
    p.label(message,47,160,33,creme,true,false,1226);
    p.cadre(CGRectMake(48,180,1244,2),1,ocre,.72f);
    p.cadre(CGRectMake(645,202,1,527),0,doux,.24f);
    p.label("Classement général",48,226,28,ocre,true);
    p.label("PILOTE",96,261,14,doux);p.label("VICTOIRES",312,261,14,doux);
    p.label("PODIUMS",425,261,14,doux);p.label("PTS",554,261,14,doux);
    for(int i=0;i<12;i++){
        const auto& a=top[i];float y=298+i*38;
        const auto couleur=a.id?creme:ocre;
        if(!a.id)p.cadre(CGRectMake(37,y-26,583,35),7,0x9c4615,.42f);
        p.label(texte("%02d",i+1),49,y,18,doux,true);
        p.label(a.nom,96,y,22,couleur,!a.id,false,205);
        p.label(texte("%d",a.victoires),345,y,21,couleur);
        p.label(texte("%d",a.podiums),451,y,21,couleur);
        p.label(texte("%d",a.points),551,y,24,couleur,true);
    }
    if(manche){
        p.label(texte("%02d   ·   ",coupe.index())+piste(*manche),674,226,26,ocre,true,false,605);
        p.label("PILOTE",726,261,14,doux);p.label("TEMPS",931,261,14,doux);
        p.label("MEILLEUR TOUR",1065,261,14,doux);p.label("PTS",1243,261,14,doux);
        for(int i=0;i<12;i++){
            const auto& r=manche->resultats[i];float y=298+i*38;
            const auto couleur=r.id?creme:ocre;
            if(!r.id)p.cadre(CGRectMake(665,y-26,633,35),7,0x9c4615,.42f);
            p.label(texte("%02d",r.rang),677,y,18,doux,true);
            p.label(Championnat::pilote(r.id),726,y,21,couleur,!r.id,false,190);
            p.label(r.abandon?"Abandon":tempsPrecis(r.temps),931,y,19,couleur);
            p.label(tempsPrecis(r.meilleurTour),1065,y,19,r.bonus?ocre:couleur,r.bonus);
            if(r.bonus)p.label("+1",1173,y,15,ocre,true);
            p.label(texte("%d",r.points),1245,y,23,couleur,true);
        }
    }else{
        p.label("Calendrier",674,226,28,ocre,true);
        for(int i=0;i<coupe.nombre();i++){
            float y=290+i*49;
            p.label(texte("%02d",i+1),677,y,18,doux,true);
            p.label(piste(manches[i]),726,y,23,i?creme:ocre,!i,false,543);
        }
        p.label("Meilleur tour dans les dix premiers    +1 pt",674,719,19,ocre,true);
    }
    p.cadre(CGRectMake(48,748,1244,1),0,doux,.35f);
    p.label(coupe.termine()?"Entrée   Menu":arrivee?"Entrée   Manche suivante":"Entrée   Partir",47,802,24,ocre,true);
    if(!coupe.sauvegardeOK())p.label("Sauvegarde indisponible",478,801,21,0xff956b);
    p.label(arrivee?"Échap   Menu":"Échap   Retour",1080,801,22,creme);
    return p.sortie(.5f*(W-p.w),.5f*(H-p.h),W,H);
}
} // namespace bitume
