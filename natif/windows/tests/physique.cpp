// Exercice du moteur de jeu installé, y compris les tubes Windows et les
// deux fils de la Route. Ne crée ni fenêtre ni fichier de préférences.
#include "Simulation.hpp"
#include <iostream>

using namespace bitume;
static void essai(const fs::path& ressources){
    auto liste=catalogue(ressources);
    const auto ovale=std::find_if(liste.begin(),liste.end(),[](auto& c){return c.id=="ovale-des-forges";});
    verifier(ovale!=liste.end(),"Ovale manquant");
    Simulation p(ressources);Course c;
    std::cout<<"PhysX "<<p.version<<std::endl;
    for(const auto& piste:liste){
        p.depart(c,piste,12,3,1);
        auto debut=std::chrono::steady_clock::now();
        for(int i=0;i<360;i++)p.pas(c,{},2,true);
        const auto ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-debut).count();
        verifier(std::abs(c.temps-6)<1.e-8&&p.pasEffectues==720&&p.trianglesSol>1000&&p.corps==12,
                 "Horloge ou départ incomplet");
        int rangs=0;
        for(int i=0;i<c.participants;i++){
            const auto& v=c.pilotes[i];const auto& e=p.etats[i];
            verifier(v.gomme==2&&v.debattement==e.suspensions&&e.usure>0&&e.appuis>=2,
                     "Suspensions ou pneus");
            verifier(std::isfinite(v.s+v.d+v.lacet+v.roulis+v.tangage)&&e.position>=1&&e.position<=12,"Pose");
            rangs|=1<<(e.position-1);
        }
        verifier(rangs==4095,"Classement");
        std::cout<<piste.id<<" 12 pilotes pluie, 720 pas, "<<ms/720<<" ms/pas"<<std::endl;
    }
    p.manuelle=true;p.pneusDepart={0,1,2,3};
    p.depart(c,liste.front(),12,3,0,4);
    for(int i=0;i<4;i++)verifier(p.etats[i].pneus==i&&p.demanderPneus(3-i,i),"Pneus en écran partagé");
    p.haut[2]=true;
    p.pas(c,{{{1,0,0},{},{.5f,0,0},{.75f,0,0}}},85);
    verifier(c.pilotes[2].rapport==2&&c.pilotes[0].rapport==1&&!p.haut[2],"Boîte manuelle");
    verifier(p.replacer(c,3)&&!p.etats[3].tourValide,"Replacement de J4");
    p.pas(c,{{{0,1,0},{},{},{0,1,0}}},1);
    verifier(c.pilotes[0].feuStop&&!c.pilotes[1].feuStop&&!c.pilotes[2].feuStop&&c.pilotes[3].feuStop,"Frein J1 et J4");
    p.pas(c,{{{},{0,1,0},{0,1,0},{}}},1);
    verifier(!c.pilotes[0].feuStop&&c.pilotes[1].feuStop&&c.pilotes[2].feuStop&&!c.pilotes[3].feuStop,"Frein J2 et J3");
    p.manuelle=false;p.pneusDepart.fill(-1);p.feux=true;
    p.depart(c,*ovale,12,1,1);
    p.pas(c,{},480,true);
    verifier(p.feuxAllumes>0&&c.temps==0,"Feux d'attente");
    int flammes=0,allumes=0,relaches=0;
    for(int k=0;k<120*140&&!c.fini;k+=2){
        p.pas(c,{},2,true);
        for(int i=0;i<c.participants;i++){
            const auto& v=c.pilotes[i];
            if(v.feuStop)allumes|=1<<i;
            else if(allumes&(1<<i))relaches|=1<<i;
            for(const auto& f:v.echappement.sorties)
                if(v.echappement.numero&&f.intensite>0&&f.longueur>0)flammes|=1<<i;
        }
    }
    verifier(c.fini&&p.feuxAllumes==-1&&flammes==4095&&relaches==4095,"Tour de course, flammes et freinage");
    int essais=0;
    while(!p.finirClassement(c,120))verifier(++essais<240,"Classement incomplet");
    std::cout<<"Quatre joueurs, rapports, stands, feux et échappements. Arrivée "<<c.temps<<" s."<<std::endl;
    p.feux=false;
    const auto& route=p.demarrerRoute(c,1,0);
    const auto revision=p.revisionRoute;
    bool trafic=false;
    for(int k=0;k<120*150&&!c.fini&&p.revisionRoute==revision;k+=2){
        p.pas(c,{},2,true);trafic|=c.participants>1;
    }
    verifier(&route==&p.pisteRoute()&&p.revisionRoute>revision&&route.points.front().distance>0&&
             p.route.distance>1500&&p.route.checkpoints>=1&&trafic&&!p.mondeRoute().sol.empty(),"Raccord de Route");
    std::cout<<"Route, "<<p.route.distance<<" m, "<<p.route.checkpoints<<" portes, trafic et raccord."<<std::endl;
    p.depart(c,*ovale,1,1,0);p.pas(c,{},240,true);
    verifier(p.pasEffectues==240&&c.participants==1,"Retour au chrono après la Route");
}

#ifdef _WIN32
int wmain(int argc,wchar_t**argv){
#else
int main(int argc,char**argv){
#endif
    try{
        verifier(argc==2,"test-physique DOSSIER_RESSOURCES");
        essai(argv[1]);
        std::cout<<"Physique Windows validée."<<std::endl;
        return 0;
    }catch(const std::exception& e){std::cerr<<e.what()<<std::endl;return 1;}
}
