// Qualification CPU de l’export réel et du pilotage. Aucune fenêtre, carte
// graphique ou sortie son n’est ouverte. Le mélangeur travaille en mémoire.
#include "Monde.hpp"
#include "Pilotage.hpp"
#include "Son.hpp"
#include <iostream>
#include <iomanip>
#include <numbers>
using namespace bitume;
namespace {
constexpr float pas=1.f/120;
void maillage(const fs::path& dossier,const std::string& nom,size_t attendu) {
    auto v=flux<Sommet>(dossier/(nom+".bin"));
    verifier(v.size()==3*attendu,"compte des triangles de "+nom);
    size_t groupes[19]{}, vitres=0, gantDroit=0, doigts=0, index=0;
    size_t fixes[4]{}, mobiles[4]{}, liaisons[4]{}, souples[4]{};
    for (size_t i=0;i<v.size();i++) {
        const auto& p=v[i];
        verifier(std::isfinite(p.x+p.y+p.z+p.r+p.g+p.b+p.matiere),"sommet invalide");
        verifier(std::abs(p.nx*p.nx+p.ny*p.ny+p.nz*p.nz-1)<1e-5,"normale non unitaire");
        // Au-dessus de 1, part de ciel cachée à une pièce opaque (Abri.cjs).
        verifier(p.a>0 && p.a<=2 && p.groupe>=0 && p.groupe<std::size(groupes),"attribut invalide");
        const int id=int(p.groupe);
        verifier(id==int(v[i-i%3].groupe),"triangle de plusieurs groupes");
        const float poids=2*(p.groupe-id);
        if (id==5) {
            // Passage de rapport : 5,5 pour la main droite, 5,625 pour les
            // doigts qui se desserrent, 5,6875 pour l'index. Le volant et la
            // main gauche restent à 5.
            verifier(poids==0 || ((poids==1 || poids==1.25f || poids==1.375f) && nom=="cockpit" && p.z>.05f),"gant droit mal marqué");
            verifier(p.groupe==v[i-i%3].groupe,"triangle du gant à cheval sur deux zones");
            gantDroit+=poids!=0;doigts+=poids>1;index+=poids==1.375f;
        } else if (id<15) verifier(poids==0,"fraction hors suspension");
        else {
            const int roue=id-15;
            verifier(poids<=1 && (roue<2?p.x>0:p.x<0) && (roue%2?p.z>0:p.z<0),"mauvaise roue de suspension");
            if (poids==0) ++fixes[roue];
            else if (poids==1) ++mobiles[roue];
            else ++souples[roue];
            if (roue<2) verifier(poids==(std::abs(p.z)<.31f?0.f:1.f),"ancrage avant inversé");
            if (std::abs(p.groupe-v[i-i%3].groupe)==.5f) ++liaisons[roue];
        }
        if (p.a<1) ++vitres;
        ++groupes[id];
        if (id==11 || id==12) {
            verifier((id==11?p.z<0:p.z>0),"sens de la glace");
            if (i%3==0) verifier(std::abs(p.x-.295f)<1e-6f && std::abs(p.y-(id==11?.5605f:.557f))<1e-6f
                && std::abs(p.z-(id==11?-.335f:.3377f))<1e-6f,"pivot de la glace");
        }
    }
    verifier(groupes[1] && groupes[2] && groupes[8] && groupes[9],"roues avant ou livrée absentes");
    for (int j=0;j<4;j++) {
        const size_t triangles=j<2?(nom=="cockpit"?5568:5812):(nom=="cockpit"?0:4344);
        verifier(groupes[15+j]==3*triangles,"train incomplet");
        if (!triangles) continue;
        verifier(fixes[j] && mobiles[j] && liaisons[j],"bras sans liaison caisse/roue");
        if (j>=2) verifier(souples[j],"cardans ou ressorts rigides");
    }
    if (nom=="cockpit") {
        verifier(!groupes[7],"feu arrière dans le poste de conduite");
        verifier(!groupes[13] && !groupes[14],"casque dans la caméra du pilote");
        verifier(groupes[5] && groupes[6] && groupes[10],"poste incomplet");
        verifier(groupes[11]==96 && groupes[12]==96 && vitres>=960*3,"vitrage incomplet");
        verifier(gantDroit==3*12838 && doigts==3*4112 && index==3*1028,"gant droit ou doigts incomplets");
    } else {
        verifier(!gantDroit,"gant marqué hors du poste de conduite");
        verifier(groupes[7]==15*24*3,"quinze lentilles du feu stop attendues");
        verifier(groupes[3] && groupes[4],"essieu arrière absent");
        verifier(groupes[13]==48*3 && groupes[14]==996*3,"visière ou coque du casque incomplète");
    }
    std::cout<<nom<<"  "<<attendu<<" triangles\n";
}
void audio() {
    acoustique::Synthese synthese;
    std::array<float,2*acoustique::frequence> stereo{};
    for (int i=0;i<4;i++) {
        const float gain=i==0 || i==3 ? 0.f:.15f;
        const bool charge=i>=2;
        synthese.rendre(stereo.data(),acoustique::frequence,
            {charge?12750.f:4200.f,charge?1.f:.25f,charge?1.f:.1f,charge?.9f:0.f,charge?1.f:0.f,gain});
        float pic=0;
        for (size_t j=0;j<stereo.size();j++) {
            const float valeur=std::abs(stereo[j]);
            verifier(valeur<=.15f,"sortie sonore hors limite");
            if (j>=stereo.size()/2) pic=std::max(pic,valeur);
        }
        verifier(gain>0 ? pic>.01f : pic==0,"silence ou crête du mélangeur");
        std::cout<<"Audio "<<i<<"  crête "<<pic<<"\n";
    }
}
void commandes() {
    // Ligne de contrôle plane avec 1 km de dégagement, sans concurrent.
    Circuit c;
    c.ouvert=true; c.longueur=1200;
    for (int i=0;i<=600;i++) c.points.push_back({2.f*i,0,0,6,0,0,1,2.f*i});
    Pilote p;
    p.regime=4000;
    for (int i=0;i<600;i++) pilotage::integrer(p,c,{1,0,0},pas,0);
    verifier(p.vitesse>30 && p.rapport>=2 && p.regime>4000 && p.d==0,"départ et passage des rapports");
    auto arret=[&](float pluie,float d) {
        auto frein=p; frein.d=d;
        for (int i=0;i<1200 && frein.vitesse>0;i++) pilotage::integrer(frein,c,{0,1,0},pas,pluie);
        verifier(frein.vitesse==0,"impossible de s’arrêter");
        return frein.s-p.s;
    };
    const float sec=arret(0,0), humide=arret(1,0), herbe=arret(0,7.5f);
    verifier(sec>0 && sec<humide && sec<herbe,"freinage identique quelle que soit la surface");
    std::cout<<"Freinage à "<<p.vitesse*3.6f<<" km/h, sec "<<sec<<" m, pluie "<<humide<<" m, herbe "<<herbe<<" m\n";
    for (float cote:{-1.f,1.f}) {
        auto virage=p;
        for (int i=0;i<50;i++) pilotage::integrer(virage,c,{.5f,0,cote},pas,0);
        verifier(cote*virage.d>0 && cote*virage.braquage>0,"sens de braquage");
        virage.d=10*cote;
        pilotage::rail(virage,c);
        verifier(virage.d*cote>6 && virage.d*cote<9.21f && virage.lacet*cote<0,"position ou rebond du rail");
    }
    // Une phase commune doit boucler sans saut sur les deux rayons de pneu.
    p.rotation=2*std::numbers::pi_v<float>*123-.03f;
    const auto avant=p;
    pilotage::integrer(p,c,{1,0,0},pas,0);
    const float ds=p.s-avant.s;
    for (float rayon:{.345f,.369f}) {
        float erreur=std::remainder((p.rotation-avant.rotation)*.345f/rayon-ds/rayon,2*std::numbers::pi_v<float>);
        verifier(std::abs(erreur)<.0002f,"raccord angulaire d’essieu");
    }
}
void isolement(const Circuit& c) {
    Course co;
    depart(co,c,1,1);
    auto& joueur=co.pilotes.front();
    verifier(joueur.d==0 && co.tours==1 && co.position==1,"grille chrono");
    // Placer les onze emplacements inactifs exactement sur le joueur.
    // Ses commandes doivent donner la même trajectoire qu’en intégration isolée.
    Pilote seul=joueur;
    for (size_t i=1;i<co.pilotes.size();i++) co.pilotes[i]=joueur;
    for (int k=0;k<240;k++) {
        const Commandes cmd{.8f,0,k<60?.06f:0.f};
        pilotage::integrer(seul,c,cmd,pas,0);
        pilotage::rail(seul,c);
        avancer(co,c,cmd,pas,0);
        verifier(co.position==1 && joueur.s==seul.s && joueur.d==seul.d && joueur.vitesse==seul.vitesse
                 && joueur.lacet==seul.lacet && joueur.volant==seul.volant,"interaction parasite en chrono");
        for (size_t i=1;i<co.pilotes.size();i++) {
            const auto& p=co.pilotes[i];
            verifier(p.s==0 && p.d==0 && p.vitesse==0 && p.regime==4000 && p.volant==0 && !p.arrive,
                     "activation d’un rival absent");
        }
    }
    depart(co,c);
    verifier(co.participants==12 && co.position==12 && co.tours==(c.ouvert?1:3)
             && co.temps==0 && co.pilotes[11].s==49.5f,"retour du chrono vers la course");
}
void course(const Circuit& c,float pluie,int participants,int tours) {
    Course co; depart(co,c,participants,tours);
    const int nbTours=c.ouvert?1:tours;
    verifier(co.participants==participants && co.position==participants && co.tours==nbTours,"format de course");
    for (int k=0;k<120;k++) avancer(co,c,{},pas,pluie);
    verifier(co.pilotes[0].s==0,"départ sans gaz");
    depart(co,c,participants,tours);
    int pasJoues=0,dernier=0,meilleur=0,passages=0;
    float hauteur=0,pointe=0;
    while (!co.fini && pasJoues<300*nbTours*120) {
        // Le banc fournit les entrées du joueur, y compris pendant le chrono.
        const int tourAvant=co.pilotes[0].tour;
        avancer(co,c,automatique(co,c,pluie),pas,pluie);
        ++pasJoues;
        verifier(co.position>=1 && co.position<=participants,"position impossible");
        const auto& joueur=co.pilotes[0];
        if (joueur.tour!=tourAvant || co.fini) {
            ++passages;
            const int duree=pasJoues-dernier;
            meilleur=meilleur?std::min(meilleur,duree):duree;
            dernier=pasJoues;
            verifier(co.tempsTour==0 && std::abs(co.meilleur-meilleur/120.)<.001,"meilleur tour incorrect");
        }
        hauteur=std::max(hauteur,joueur.hauteur);
        pointe=std::max(pointe,joueur.vitesse);
        for (size_t i=0;i<size_t(participants);i++) {
            const auto& p=co.pilotes[i];
            verifier(std::isfinite(p.s+p.d+p.lacet+p.vitesse+p.volant+p.regime+p.rotation
                     +p.hauteur+p.tangage+p.roulis+p.vertical),"état non fini");
            verifier(p.rapport>=1 && p.rapport<=6 && p.vitesse>=0 && p.vitesse<120,"transmission");
            verifier(p.hauteur>=0 && p.hauteur<5,"vol incontrôlé");
            if (p.arrive) continue;
            const auto route=positionPiste(c,p.s);
            verifier(std::abs(p.d)+pilotage::emprise(p)<=route.demiLargeur+3.211f,"franchissement de glissière");
            for (size_t j=0;j<i;j++) {
                const auto& q=co.pilotes[j];
                if (q.arrive || std::abs(q.hauteur-p.hauteur)>1.09f) continue;
                // Un recouvrement supérieur à 10 cm sur les deux axes est anormal.
                verifier(std::abs(pilotage::ecart(c,p.s-q.s))>=4.32f || std::abs(p.d-q.d)>=2.11f,"interpénétration");
            }
        }
    }
    const auto& joueur=co.pilotes[0];
    verifier(co.fini && joueur.arrive && joueur.tour==nbTours && passages==nbTours && co.meilleur>0,"arrivée absente sur "+c.id);
    verifier(std::abs(co.temps-pasJoues/120.)<.001,"dérive de l’horloge");
    verifier(joueur.s>=c.longueur-(c.ouvert?240:0),"arrivée anticipée");
    const bool tremplin=c.id=="forets-du-pacifique" || c.id=="sierra" || c.id=="nord-atlantique"
        || c.id=="route-des-cimes" || c.id=="baikal" || c.id=="grand-huit";
    verifier(tremplin ? hauteur>.1f : hauteur<.02f,"décollage inattendu ou manqué sur "+c.id);
    const double temps=co.temps;
    avancer(co,c,{1,0,1},pas,pluie);
    verifier(co.temps==temps,"chronomètre encore actif après arrivée");
    std::cout<<c.id<<(pluie?" pluie  ":" sec  ")<<nbTours<<" tour(s)  "<<co.temps
             <<" s  meilleur "<<co.meilleur<<" s  classement "<<co.position
             <<"/"<<participants<<"  pointe "<<pointe*3.6f<<" km/h  saut "<<hauteur<<" m\n";
}
}
int main(int argc,char** argv) try {
    verifier(argc==2,"course-native DOSSIER_RESSOURCES");
    const fs::path dossier=argv[1];
    // 140 547 triangles, plus 1 208 pour les platines et les jambes de l'arceau (0.2.18).
    maillage(dossier,"voiture",141755);
    maillage(dossier,"cockpit",141794);
    audio();
    commandes();
    for (const Circuit& c:catalogue(dossier)) {
        isolement(c);
        for (float pluie:{0.f,1.f}) course(c,pluie,12,3);
        for (int tours:{1,3,5}) course(c,tours==3?1.f:0.f,1,tours);
        course(c,0,12,1);
        course(c,0,12,5);
    }
    std::cout<<"36 courses en peloton, 27 chronos et contrôles natifs réussis.\n";
    return 0;
} catch(const std::exception& e) {
    std::cerr<<"Échec du contrôle natif, "<<e.what()<<"\n";
    return 1;
}
