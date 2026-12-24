// Banc des deux hôtes du moteur de simulation p65 : processus Node relié
// par tubes, et page du WebView2 de Windows reliée par mémoire partagée.
// Même course (douze monoplaces sous la pluie, pilote automatique), mêmes
// commandes, à la cadence d'un jeu à 60 Hz. Mesure l'aller-retour vu du
// jeu et compare les trames finales. Écrit Moteur.txt dans le dossier courant.
//   test-moteur.exe [dossier Ressources] [numéro de circuit] [images] [cadence 0|1]
#include "Simulation.hpp"
#include <mmsystem.h>
#include <algorithm>
#include <cstdarg>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

using namespace bitume;
namespace {
FILE* journal=nullptr;
void note(const char* f,...){
    char ligne[1024];
    va_list a;va_start(a,f);std::vsnprintf(ligne,sizeof(ligne),f,a);va_end(a);
    std::puts(ligne);
    if(journal){std::fputs(ligne,journal);std::fputc('\n',journal);std::fflush(journal);}
}
double maintenant(){
    static const double pas=[]{LARGE_INTEGER f;QueryPerformanceFrequency(&f);return 1./double(f.QuadPart);}();
    LARGE_INTEGER t;QueryPerformanceCounter(&t);return double(t.QuadPart)*pas;
}
struct Mesure {
    std::vector<double> ms;
    p65::Trame trame{};
    double demarrage=0,depart=0;
    std::string erreur;
};
Mesure essayer(p65::Hote hote,const fs::path& dossier,const Circuit& c,int images,bool cadence){
    Mesure m;
    p65::hoteDemande=hote;
    try{
        double t0=maintenant();
        p65::Pont pont(dossier);
        m.demarrage=1000*(maintenant()-t0);
        t0=maintenant();
        pont.demander({1,c.longueur,12,3,1,1,1,1,42,0,2,0,-1,-1,-1,-1});
        pont.segment(c.id);
        pont.lireTrame(m.trame);
        m.depart=1000*(maintenant()-t0);
        verifier(m.trame[14]==12&&m.trame[13]>0,"Corps ou maillage PhysX absents");
        m.ms.reserve(size_t(images));
        double prochain=maintenant();
        for(int i=0;i<600+images;i++){
            // L'attente de chauffe ne se rattrape pas en rafale.
            if(i==600)prochain=maintenant();
            if(cadence&&i>=600){
                // Le jeu passe le reste de l'image dans Present : le moteur
                // retrouve chaque fois un processeur qui a eu le temps de dormir.
                prochain+=1./60;
                while(maintenant()<prochain-.002)Sleep(1);
                while(maintenant()<prochain)YieldProcessor();
            }
            const double a=maintenant();
            pont.demander({2,2,1,1,1,0,-1});
            pont.lireTrame(m.trame);
            // Après l'arrivée, le moteur ne rend plus qu'une trame par demande.
            if(!m.trame[4])pont.lireTrame(m.trame);
            if(i>=600)m.ms.push_back(1000*(maintenant()-a));
            if(m.trame[4]){note("course finie apres %d images, mesure arretee",i+1);break;}
        }
    }catch(const std::exception& e){m.erreur=e.what();}
    return m;
}
void resumer(const char* nom,Mesure& m){
    if(!m.erreur.empty()){note("%-9s ECHEC : %s",nom,m.erreur.c_str());return;}
    if(m.ms.empty()){note("%-9s ECHEC : aucune image mesuree",nom);m.erreur="aucune image mesuree";return;}
    auto v=m.ms;std::sort(v.begin(),v.end());
    const size_t n=v.size();double somme=0;for(double x:v)somme+=x;
    note("%-9s demarrage %.0f ms, depart %.0f ms ; aller-retour par image (2 pas) : moyenne %.3f, mediane %.3f, "
         "P95 %.3f, P99 %.3f, max %.3f ms sur %zu images",nom,m.demarrage,m.depart,somme/n,v[n/2],
         v[size_t(n*.95)],v[size_t(n*.99)],v[n-1],n);
    int longues=0;for(double x:v)longues+=x>4;
    note("%-9s images de plus de 4 ms : %d ; pas %.0f, temps %.6f s, voiture 0 a %.9f m et %.9f m/s",nom,longues,
         m.trame[5],m.trame[0],m.trame[48],m.trame[49]);
}
}
int main(int argc,char** argv){
    journal=std::fopen("Moteur.txt","w");
    timeBeginPeriod(1);
    int code=0;
    try{
        const fs::path dossier=fs::absolute(argc>1?argv[1]:"Ressources");
        const int numero=argc>2?std::atoi(argv[2]):0,images=argc>3?std::max(60,std::atoi(argv[3])):3600;
        const bool cadence=argc<=4||std::atoi(argv[4])!=0;
        const auto liste=catalogue(dossier);
        const auto& c=liste.at(size_t(numero));
        note("Banc du moteur p65, circuit %s, %d images apres 600 de chauffe, %s",c.id.c_str(),images,
             cadence?"cadence 60 Hz":"sans pause");
#ifdef BITUME_MOTEUR_WEB
        p65::web::Service::instance().dossier(fs::current_path()/"WebView2");
#endif
        Mesure node=essayer(p65::Hote::Node,dossier,c,images,cadence);
        resumer("Node",node);
#ifdef BITUME_MOTEUR_WEB
        Mesure web=essayer(p65::Hote::Web,dossier,c,images,cadence);
        resumer("WebView2",web);
        if(node.erreur.empty()&&web.erreur.empty()){
            int differents=0;double pire=0;int champ=-1;
            for(size_t i=0;i<node.trame.size();i++)if(node.trame[i]!=web.trame[i]){
                ++differents;
                const double e=std::abs(node.trame[i]-web.trame[i])/std::max(1e-300,std::abs(node.trame[i]));
                if(e>pire){pire=e;champ=int(i);}
            }
            note("Trames finales : %d champs differents sur %zu, ecart relatif maximal %.3g (champ %d)",differents,
                 node.trame.size(),pire,champ);
            // Mêmes positions à mieux que le micromètre : même course.
            for(int k=48;k<48+12*40;k+=40)verifier(std::abs(node.trame[k]-web.trame[k])<1e-6,"Les deux hotes ne font pas la meme course");
            note("Meme course sur les deux hotes");
        }else code=2;
#else
        note("Programme construit sans l'hote WebView2");
        if(!node.erreur.empty())code=2;
#endif
    }catch(const std::exception& e){note("Erreur %s",e.what());code=1;}
    timeEndPeriod(1);
    if(journal)std::fclose(journal);
    return code;
}
