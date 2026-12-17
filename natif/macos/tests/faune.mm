// xcrun clang++ -std=c++20 -O2 -Wall -Wextra -Werror -fobjc-arc -I. tests/faune.mm -framework Foundation -o "$build/faune"
// "$build/faune" "$build/BITUME.app/Contents/Resources"
#include "Decor.hpp"
#include <chrono>
#include <iostream>
using namespace bitume;

int main(int argc,char** argv){
    if(argc!=2)return 2;
    @autoreleasepool {
        const fs::path r(argv[1]);
        Decor formes;
        formes.charger(nil,r/"formes.btd");
        unsigned circuits=0,poses=0,vols=0,gradins=0,fuites=0,essaims=0;
        std::vector<double> temps;
        const auto tous=[](V,float,float){return true;};
        const auto aucun=[](V,float,float){return false;};
        for(const auto& entree:fs::directory_iterator(r)){
            if(entree.path().extension()!=".faune")continue;
            Decor d;
            d.charger(nil,fs::path(entree.path()).replace_extension(".btd"),formes.nombreIndices);
            for(const auto& t:d.tribunes){
                verifier(t.niveaux==3,"Un gradin ne dispose pas des trois maillages");
                ++gradins;
            }
            // L'encodeur nul ne lance pas Metal et exerce les mêmes listes
            // de dessin que la course, y compris les rangs aux limites de LOD.
            ProfilImage profil;
            profil.faune=0;
            d.afficher(nil,formes,tous,false,false,2,profil);
            verifier(d.proches.size()==d.tribunes.size(),"Public incomplet");
            d.afficher(nil,formes,aucun,false,false,2,profil);
            verifier(d.proches.empty(),"Gradin hors champ présent");
            profil.public3d=0;
            d.afficher(nil,formes,tous,false,false,2,profil);
            verifier(d.proches.empty(),"Public présent après désactivation");
            auto& f=d.faune;
            verifier(!f.animaux.empty(),"Tracé sans faune");
            auto axe=[](int){return V{1,0,0};};
            auto voiture=[](int){return V4{0,0,0,70};};
            if(!f.habitats.empty()){
                V oeil=f.habitats.front().xyz;
                f.peloton(0,voiture,axe);
                verifier(!f.insectes(nil,tous,1,4,0,oeil,950,0,0),"Insectes dans le menu");
                f.peloton(1,voiture,axe);
                verifier(!f.insectes(nil,aucun,1,4,0,oeil,950,0,0),"Insectes hors champ");
                verifier(!f.insectes(nil,tous,3,4,0,oeil,950,0,0),"Insectes en hiver");
                verifier(!f.insectes(nil,tous,1,4,0,oeil,1,0,0),"Insectes sous le seuil optique");
                auto n=f.insectes(nil,tous,1,4,0,oeil,950,0,0);
                verifier(n&&n<=80&&f.insectes(nil,tous,1,4,1,oeil,950,1,1)>0,"Essaims de jour ou de nuit absents");
                essaims+=n;
            }
            for(int s=0;s<4;s++){
                verifier(f.saisons[s+1]>f.saisons[s],"Saison non exportée");
                for(uint32_t i=f.saisons[s];i<f.saisons[s+1];i++){
                    const auto& a=f.animaux[i];
                    verifier(a.saison==unsigned(s),"Mauvaise saison");
                    Faune::Position p,q;
                    if(a.genre>=1&&a.genre<=4){
                        const float t=a.periode-a.depart+.05f*a.duree;
                        verifier(f.position(a,t,p)&&f.position(a,t+.2f,q),"Trajectoire absente");
                        verifier(hypotf(p.x-q.x,p.z-q.z)>.02f,"Vol ou nage immobile");
                        if(a.genre<=2){
                            const auto* courbe=f.positions.data()+a.position;
                            auto centre=[&](uint32_t j){
                                const auto& c=courbe[j];return V{c.x,c.y,c.z};
                            };
                            V raccord=centre(0)-centre(a.n-1);
                            V attendu=(centre(1)-centre(0)+centre(a.n-1)-centre(a.n-2))*.5f;
                            verifier(simd_length(raccord-attendu)<.04f,"Saut de vitesse de l'oiseau");
                        }
                        ++vols;
                    }else verifier(f.position(a,0,p),"Appui terrestre absent");
                    f.articuler(a,p,.02f,1,2);
                    f.articuler(a,p,.64f,1,2);
                    bool bouge=false;
                    for(auto n:f.actifs){
                        const auto& lot=f.lots[n];
                        verifier(lot.size()==2,"Articulation manquante");
                        const auto& m=lot[0];
                        verifier(simd_length(m.p.xyz-V{p.x,p.y,p.z})<=a.rayon&&
                                 fabsf(simd_length_squared(m.a.xyz)*m.a.w-1)<1e-4f&&
                                 fabsf(simd_dot(simd_normalize(m.b.xyz),simd_normalize(m.c.xyz)))<1e-4f,
                                 "Articulation ou normale invalide");
                        bouge|=simd_length(m.p-lot[1].p)+simd_length(m.a-lot[1].a)+simd_length(m.b-lot[1].b)>1e-6f;
                        f.lots[n].clear();
                    }
                    f.actifs.clear();
                    verifier(bouge,"Pose figée");
                    ++poses;
                }
                const auto& a=f.animaux[f.saisons[s]];
                const auto& p=f.positions[a.position];
                V oeil={p.x,p.y,p.z};
                f.selectionner(tous,s,0,0,oeil,950,0,0,false);
                verifier(f.actifs.empty(),"Faune présente au niveau zéro");
                f.selectionner(aucun,s,4,0,oeil,950,0,0,false);
                verifier(f.actifs.empty(),"Faune préparée derrière la caméra");
                // Une première voiture stationne à proximité. La douzième
                // en mouvement déclenche seule l'alerte puis la fuite.
                if(a.genre==0){
                    auto peloton=[&](int i){return vec(oeil-V{12,0,19},i==11?61.f:0.f);};
                    f.peloton(1,peloton,axe);f.reagir(d.abords,0,s);f.reagir(d.abords,.1f,s);
                    verifier(!f.reactions.front().alerte,"Fuite devant un véhicule arrêté");
                    f.peloton(12,peloton,axe);
                    for(int j=2;j<=20;++j){
                        f.reagir(d.abords,.1f*j,s);
                        auto etat=f.reactions.front();
                        f.reagir(d.abords,.1f*j,s);
                        verifier(etat.foulee==f.reactions.front().foulee,"Une glace accélère la fuite");
                        f.selectionner(tous,s,4,j*.1f,oeil,950,0,0,false);
                        for(auto n:f.actifs)for(const auto& m:f.lots[n])
                            verifier(std::isfinite(simd_length(m.p))&&fabsf(simd_length_squared(m.a.xyz)*m.a.w-1)<1e-4f,
                                     "Exécution des foulées invalide");
                    }
                    verifier(f.reactions.front().alerte==1,"Absence de réaction au bruit");
                    for(const auto& r:f.reactions)if(r.progression>0){
                        verifier(fabsf(r.refuge.x)<1e-5f&&fabsf(r.refuge.z)<=3.001f&&r.foulee>0,
                                 "Refuge hors de la bande de sécurité");
                        ++fuites;
                    }
                    f.peloton(1,peloton,axe);
                    for(int j=21;j<420;j++)f.reagir(d.abords,.1f*j,s);
                    for(const auto& r:f.reactions)
                        verifier(!r.alerte&&!r.progression&&!r.retour,"Retour au pâturage incomplet");
                    f.peloton(0,peloton,axe);f.reagir(d.abords,42,s);
                    verifier(f.reactions.empty(),"Menu suivant la voiture");
                }
                f.selectionner(tous,s,4,a.periode-a.depart,oeil,950,0,0,false);
                verifier(!f.actifs.empty(),"Faune proche absente");
                f.selectionner(tous,s,4,0,oeil,950,1,1,false);
                for(const auto& c:f.candidats){
                    const auto genre=f.animaux[c.i].genre;
                    verifier(genre==0||genre>=4,"Oiseau diurne dans la tempête de nuit");
                }
                f.selectionner(aucun,s,4,0,oeil,950,0,0,false);
                // Balayage à partir des appuis réels vers les deux côtés du
                // circuit. Uniquement le tri et les poses CPU, aucune image.
                for(int j=0;j<90;j++){
                    const auto& b=f.animaux[f.saisons[s]+j*(f.saisons[s+1]-f.saisons[s])/90];
                    const auto& r=f.positions[b.position];
                    V origine={r.x-20,r.y+1,r.z};
                    auto champ=[&](V x,float rayon,float portee){
                        V v=x-origine;
                        return simd_length_squared(v)<(portee+rayon)*(portee+rayon)&&
                               v.x>=-rayon&&fabsf(v.z)<=v.x+1.5f*rayon&&fabsf(v.y)<=.55f*v.x+1.2f*rayon;
                    };
                    const auto debut=std::chrono::steady_clock::now();
                    f.peloton(12,[&](int i){return vec(origine-V{float(i)*7,0,16},61.f);},axe);
                    f.reagir(d.abords,j*.5f,s);
                    f.selectionner(champ,s,4,j*.5f,origine,1650,0,0,false);
                    f.insectes(nil,champ,s,4,j*.5f,origine,1650,0,0);
                    temps.push_back(std::chrono::duration<double,std::micro>(std::chrono::steady_clock::now()-debut).count());
                }
                f.selectionner(aucun,s,4,0,oeil,950,0,0,false);
            }
            ++circuits;
        }
        verifier(circuits==9&&gradins>0&&vols>0&&fuites>0&&essaims>0,"Export incomplet");
        std::cout<<fuites<<" fuites avec retour et "<<essaims<<" essaims observés.\n";
        std::sort(temps.begin(),temps.end());
        std::cout<<"Sélection et poses de la faune, "<<temps.size()<<" vues CPU, médiane "<<temps[temps.size()/2]
                 <<" µs, P95 "<<temps[temps.size()*95/100]<<" µs.\n";
        std::cout<<circuits<<" circuits, "<<gradins<<" gradins, "<<poses<<" poses dont "<<vols<<" trajectoires.\n";
    }
}
