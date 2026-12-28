// Exécution sans Metal et sans serveur. Voir ../physique/README.md.
#include "../Physique.hpp"
#include <chrono>
#include <cstdio>

namespace {
using namespace bitume;
using Horloge=std::chrono::steady_clock;
double ms(Horloge::time_point debut){
    return std::chrono::duration<double,std::milli>(Horloge::now()-debut).count();
}
void verifierSuspensions(const Pilote& p,const Telemetrie& e){
    for(int k=0;k<4;k++){
        const float h=p.debattement[k];
        verifier(h==e.suspensions[k]&&h>=-.085f&&h<=.075f,"Débattement de roue différent de PhysX");
    }
}
void tester(const fs::path& circuits,const fs::path& ressources){
    auto liste=catalogue(circuits);
    auto debut=Horloge::now();
    Physique p(ressources);
    std::printf("PhysX %s prêt en %.1f ms\n",p.version.c_str(),ms(debut));
    verifier(!p.version.empty(),"Runtime absent");
    Course c;
    for(const auto& piste:liste){
        debut=Horloge::now();
        p.depart(c,piste,12,3,1);
        const double preparation=ms(debut);
        verifier(p.corps==12&&p.trianglesSol>1000&&c.participants==12,"Monde incomplet");
        verifier(c.tours==(piste.ouvert?1:3)&&p.pasEffectues==0,"Nouvelle séance incorrecte");
        std::array<double,12> initial{};
        for(int i=0;i<12;i++){
            initial[i]=p.etats[i].progression;
            verifier(c.pilotes[i].debattement==std::array<float,4>{},"Débattement conservé au départ");
        }
        debut=Horloge::now();
        for(int i=0;i<720;++i)p.pas(c,{},1,true);
        const double duree=ms(debut);
        verifier(std::abs(c.temps-6)<1e-8&&p.pasEffectues==720,"Pas 120 Hz");
        int appuis=0,rangs=0;
        for(int i=0;i<12;i++){
            const auto& v=c.pilotes[i];const auto& e=p.etats[i];
            verifierSuspensions(v,e);
            verifier(std::isfinite(v.hauteur+v.lacet+v.roulis+v.tangage)&&v.s>=0&&v.s<=piste.longueur,"Pose");
            verifier(e.progression>initial[i]+20&&e.appuis>=2,"Voiture immobilisée ou sans appui");
            verifier(e.pneus==2&&e.usure>0&&e.usure<=1&&e.sante>=0&&e.sante<=1,"Télémétrie pluie");
            verifier(e.position>=1&&e.position<=12,"Rang absent");
            rangs|=1<<(e.position-1);appuis+=e.appuis;
        }
        verifier(rangs==4095&&p.etats[0].position==c.position,"Classement incohérent");
        std::printf("%s : %d triangles, %d appuis, %.1f m, %.3f ms/pas, préparation %.1f ms\n",
            piste.id.c_str(),p.trianglesSol,appuis,p.etats[0].progression-initial[0],duree/720,preparation);
        std::fflush(stdout);
    }

    auto it=std::find_if(liste.begin(),liste.end(),[](const auto& k){return k.id=="ovale-des-forges";});
    verifier(it!=liste.end(),"Autodrome absent");
    uint64_t derniereSeance=0;
    // Sans neutralisation collective, le pilote de la première course
    // sous pluie finit en feu. Vérifier également une arrivée à douze.
    for(const auto& [n,graine]:{std::pair{12,42},std::pair{12,11},std::pair{1,42}}){
        p.graine=graine;
        p.depart(c,*it,n,1,1);
        verifier(c.participants==n&&p.corps==n,"Corps surnuméraires");
        std::array<uint64_t,12> numeros{};
        std::array<bool,12> flammes{};
        std::array<bool,12> freinage{},relache{};
        int detonations=0,crepitements=0;
        for(int k=0;k<n;k++){
            const auto& e=c.pilotes[k].echappement;
            verifier(!e.numero&&!e.genre&&!e.force&&e.hauteur==1,"Son du départ précédent");
            for(const auto& f:e.sorties)verifier(!f.intensite&&!f.bouffee,"Flamme du départ précédent");
        }
        for(int i=0;i<120*140&&!c.fini;++i){
            p.pas(c,{},1,true);
            for(int k=0;k<n;k++){
                if(c.pilotes[k].feuStop)freinage[k]=true;
                else if(freinage[k])relache[k]=true;
            }
            if(i>=720)continue;
            for(int k=0;k<n;k++){
                const auto& e=c.pilotes[k].echappement;
                if(e.numero!=numeros[k]){
                    verifier(e.numero>derniereSeance&&e.numero>numeros[k]&&e.genre>=1&&e.genre<=3&&
                             e.force>0&&e.force<=1&&e.hauteur>=.9f&&e.hauteur<=1.1f&&e.variante>=0&&e.variante<7,
                             "Impulsion d’échappement invalide ou rejouée");
                    numeros[k]=e.numero;
                    detonations+=e.genre==1;crepitements+=e.genre==2;
                }
                for(const auto& f:e.sorties){
                    verifier(f.intensite>=0&&f.intensite<=1&&f.bouffee>=0&&f.bouffee<=1&&
                             f.teinte>=0&&f.teinte<=1&&f.age>=0&&f.age<=.16f,"Enveloppe d’échappement");
                    if(f.intensite>0){
                        verifier(e.numero&&f.longueur>0&&f.largeur>0,"Flamme sans son ni volume");
                        flammes[k]=true;
                    }
                }
            }
        }
        verifier(detonations&&crepitements,"Passages de rapport silencieux");
        for(int k=0;k<n;k++){
            verifier(flammes[k],"Échappement absent pour un pilote");
            verifier(relache[k],"Feu stop absent ou resté allumé en pilotage automatique");
            derniereSeance=std::max(derniereSeance,numeros[k]);
        }
        if(n==12&&graine==42){
            verifier(c.fini&&p.etats[0].abandon&&c.pilotes[0].explosions>0,"Abandon par explosion absent");
            verifier(std::any_of(p.etats.begin()+1,p.etats.end(),[](const auto& e){return e.tempsFinal>0;}),
                     "Aucun rival arrivé pendant l'incendie");
            std::puts("Abandon sous la pluie, les autres pilotes finissent leur tour.");
            continue;
        }
        std::printf("Arrivée à %d en %.3f s, meilleur %.3f s, position %d, %.1f m\n",
            n,c.temps,c.meilleur,c.position,p.etats[0].progression);
        verifier(c.fini&&c.pilotes[0].arrive&&!p.etats[0].abandon&&p.etats[0].progression>=it->longueur,"Arrivée absente");
        if(n==1)verifier(p.chronoParti&&c.meilleur>0&&c.meilleur<c.temps,"Chrono ou passage initial incorrect");
        const auto pas=p.pasEffectues;
        p.pas(c,{},1,true);
        verifier(p.pasEffectues==pas,"Chronomètre non arrêté");
        if(n==12){
            const auto temps=c.temps;
            int tranches=0;
            while(!p.finirClassement(c,12))verifier(++tranches<2400,"Classement interminable");
            verifier(c.temps==temps,"Horloge du pilote prolongée");
            for(const auto& e:p.etats)verifier(e.tempsFinal>0||e.abandon,"Arrivée manquante sur l’ovale");
        }
    }

    // Braquage tardif sur le premier virage mouillé, puis sortie plein
    // gaz sur le sec. Vérifier la provenance physique des sons de J1.
    for(float eau:{1.f,0.f}){
        p.depart(c,*it,1,1,eau);
        const auto premier=p.sonPiste.numero;
        bool vibreur=false,impact=false,derive=false,patinage=false;
        float ecartGaucheDroite=0,ecartAvantArriere=0;
        for(int i=1;i<=1450;i++){
            p.pas(c,{1,0,i>(eau?930:550)?(eau?-1.f:1.f):0.f},eau);
            verifierSuspensions(c.pilotes[0],p.etats[0]);
            const auto h=c.pilotes[0].debattement;
            ecartGaucheDroite=std::max(ecartGaucheDroite,std::abs(h[0]-h[1]));
            ecartAvantArriere=std::max(ecartAvantArriere,std::abs(h[0]-h[2]));
            const auto& a=p.sonPiste;
            if(i==120)verifier(a.gaz>.9f&&std::abs(a.roulement-eau)<.01f,"Gaz ou mouillage incorrect");
            vibreur|=a.vibreurG!=a.vibreurD;
            patinage|=a.patinage>.2f;
            derive|=a.derive>.75f;
            impact|=a.numero>premier&&a.choc>0;
        }
        verifier(patinage&&derive,"Dérive ou patinage p65 absent");
        verifier(eau?vibreur:impact,"Appui de vibreur ou choc p65 absent");
        verifier(ecartGaucheDroite>.001f&&ecartAvantArriere>.001f,"Suspensions solidaires ou immobiles");
    }
    std::puts("Télémétrie audio de la chaussée, des pneus et des chocs validée.");

    // Au recul sans levier en H, la commande de frein propulse la voiture.
    // La commande d'accélérateur freine jusqu'à la reprise en première.
    p.depart(c,*it,1,1,0);
    const auto& joueur=c.pilotes[0];
    p.pas(c,{0,1,0},0);
    verifier(joueur.rapport==1&&joueur.feuStop,"Feu stop absent au freinage");
    for(int i=1;i<120;i++)p.pas(c,{0,1,0},0);
    verifier(joueur.rapport==-1&&joueur.vitesse<0&&!joueur.feuStop,"Feu stop allumé en recul");
    p.pas(c,{1,0,0},0);
    verifier(joueur.rapport==-1&&joueur.feuStop,"Feu stop absent au freinage du recul");
    for(int i=1;i<120;i++)p.pas(c,{1,0,0},0);
    verifier(joueur.rapport==1&&!joueur.feuStop,"Feu stop maintenu à la reprise");

    p.joueurs=4;p.niveau=2;p.difficulte=0;p.manuelle=true;p.pneusDepart={0,1,2,3};
    p.depart(c,liste.front(),12,3,0);
    verifier(p.stands&&p.voie.sBox>p.voie.debut&&p.voie.sBox<p.voie.fin&&p.voie.dBox!=0,"Voie de service absente");
    for(int i=0;i<4;i++){
        verifier(p.etats[i].pneus==i,"Monte de départ");
        verifier(p.demanderPneus(3-i,i)&&p.etats[i].prochains==3-i&&p.etats[i].pneus==i,"Demande de service");
    }
    verifier(!p.demanderPneus(-1)&&!p.demanderPneus(0,4),"Demande invalide acceptée");
    p.haut[2]=true;
    for(int i=0;i<85;i++)p.pas(c,{1,0,0},0,false,{0,0,0},{.5f,0,0},{.75f,0,0});
    verifier(c.pilotes[2].rapport==2&&c.pilotes[0].rapport==1&&!p.haut[2],"Impulsion de boîte manuelle");
    verifier(c.pilotes[0].vitesse>c.pilotes[3].vitesse&&c.pilotes[3].vitesse>c.pilotes[2].vitesse&&
             c.pilotes[2].vitesse>c.pilotes[1].vitesse,"Commandes partagées");
    verifier(p.etats[0].essence>0&&p.etats[0].essence<72,"Consommation absente");
    p.bas[2]=true;
    p.pas(c,{},1);
    verifier(c.pilotes[2].rapport==1&&p.etats[0].pneus==0,"Rétrogradage ou changement automatique de gomme");
    verifier(p.replacer(c,3)&&!p.etats[3].tourValide,"Replacement de J4");
    p.pas(c,{0,1,0},0,false,{},{},{0,1,0});
    verifier(c.pilotes[0].feuStop&&!c.pilotes[1].feuStop&&!c.pilotes[2].feuStop&&c.pilotes[3].feuStop,
             "Feux stop de J1 et J4 mal attribués");
    p.pas(c,{},0,false,{0,1,0},{0,1,0},{});
    verifier(!c.pilotes[0].feuStop&&c.pilotes[1].feuStop&&c.pilotes[2].feuStop&&!c.pilotes[3].feuStop,
             "Feux stop de J2 et J3 mal attribués");

    p.feux=true;p.joueurs=1;p.niveau=0;p.difficulte=2;p.manuelle=false;
    p.depart(c,*it,12,5,0);
    for(const auto& v:c.pilotes)verifier(!v.feuStop,"Feu stop conservé au départ");
    for(int i=0;i<120*4;i++)p.pas(c,{1,0,0},0);
    verifier(p.feuxAllumes>0&&c.temps==0&&std::abs(c.pilotes[0].vitesse)<.2f,"Retenue de grille");
    for(int i=0;i<120*4;i++)p.pas(c,{1,0,0},0);
    verifier(p.feuxAllumes<0&&c.temps>0&&c.pilotes[0].vitesse>1,"Départ au vert");
    std::puts("Quatre commandes, boîte manuelle, pneus, service demandé, essence, remise en piste et feux validés.");
}
}
int main(int argc,char **argv){
    @autoreleasepool {
        try {
            verifier(argc==2||argc==3,"physique DOSSIER_RESSOURCES [DOSSIER_PHYSIQUE]");
            tester(argv[1],argc==2?argv[1]:argv[2]);
            return 0;
        }catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
    }
}
