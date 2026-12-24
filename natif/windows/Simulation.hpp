#pragma once
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include "SalonWin.hpp"
#include "../macos/Monde.hpp"
#include "../macos/Scene.hpp"
#include "../macos/Pilotage.hpp"
#include "../macos/Son.hpp"
#include "../macos/ManetteCommune.hpp"
#include "../macos/route/Portiques.hpp"
#include <atomic>
#include <chrono>
#include <future>
#include <functional>
#include <memory>
#include <numbers>
#include <system_error>
#include <type_traits>

namespace bitume {
namespace p65 {
// Un seul moteur V8 par partie, réutilisé à chaque départ. Le générateur
// de la Route a son propre moteur et ne bloque pas la boucle de conduite.
using Requete=std::array<double,24>;
using Trame=std::array<double,1103>;

// Flux d'octets vers le moteur JavaScript et retour. Deux hôtes parlent le
// même protocole (protocole.js) : un processus Node relié par deux tubes, ou
// une page du WebView2 du système reliée par une mémoire partagée.
struct Transport {
    virtual ~Transport()=default;
    virtual void envoyer(const void* ptr,size_t n)=0;
    virtual void recevoir(void* ptr,size_t n)=0;
};
enum class Hote {Automatique,Node,Web};
// Automatique : Node s'il accompagne le jeu (Ressources/node.exe), sinon le
// WebView2 de Windows. Les essais imposent l'un ou l'autre pour les comparer.
inline Hote hoteDemande=Hote::Automatique;
inline const char* hoteActif="aucun";
// Fermeture demandée, ou rendu impossible : ne plus attendre un moteur qui
// tarde à démarrer.
inline std::atomic<bool> abandon{false};

class Canal final : public Transport {
    struct Poignee {
        HANDLE h=nullptr;
        Poignee()=default;
        Poignee(const Poignee&)=delete;
        Poignee& operator=(const Poignee&)=delete;
        void fermer(){if(h&&h!=INVALID_HANDLE_VALUE)CloseHandle(h);h=nullptr;}
        ~Poignee(){fermer();}
    };
    Poignee entree,sortie,enfant;
    static void exiger(BOOL ok,const char* nom){
        if(!ok)throw std::system_error(int(GetLastError()),std::system_category(),nom);
    }
public:
    Canal(const fs::path& dossier,bool route){
        const auto dir=fs::absolute(dossier);
        const auto exe=dir/L"node.exe";
        verifier(fs::is_regular_file(exe)&&fs::is_regular_file(dir/L"physique.cjs")&&fs::is_regular_file(dir/L"protocole.js"),
                 "Moteur de simulation absent du dossier Ressources");
        std::wstring commande=L"\""+exe.wstring()+L"\" physique.cjs";
        if(route)commande+=L" --route";
        SECURITY_ATTRIBUTES sa{sizeof(sa),nullptr,TRUE};
        Poignee lire,ecrire,erreur;
        exiger(CreatePipe(&lire.h,&entree.h,&sa,65536),"Entrée de simulation");
        exiger(CreatePipe(&sortie.h,&ecrire.h,&sa,65536),"Sortie de simulation");
        exiger(SetHandleInformation(entree.h,HANDLE_FLAG_INHERIT,0),"Droits du tube de commande");
        exiger(SetHandleInformation(sortie.h,HANDLE_FLAG_INHERIT,0),"Droits du tube de réponse");
        erreur.h=CreateFileW(L"NUL",GENERIC_WRITE,FILE_SHARE_READ|FILE_SHARE_WRITE,&sa,
                            OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,nullptr);
        exiger(erreur.h!=INVALID_HANDLE_VALUE,"Sortie de diagnostic");
        // Ne pas transmettre au processus les fichiers ou les autres tubes
        // ouverts par le jeu, en particulier lors de la génération en parallèle.
        STARTUPINFOEXW si{};
        si.StartupInfo.cb=sizeof(si);si.StartupInfo.dwFlags=STARTF_USESTDHANDLES;
        si.StartupInfo.hStdInput=lire.h;si.StartupInfo.hStdOutput=ecrire.h;si.StartupInfo.hStdError=erreur.h;
        HANDLE liste[]={lire.h,ecrire.h,erreur.h};
        SIZE_T taille=0;
        InitializeProcThreadAttributeList(nullptr,1,0,&taille);
        std::vector<unsigned char> bloc(taille);
        si.lpAttributeList=reinterpret_cast<LPPROC_THREAD_ATTRIBUTE_LIST>(bloc.data());
        exiger(InitializeProcThreadAttributeList(si.lpAttributeList,1,0,&taille),"Attributs du moteur");
        auto libere=std::unique_ptr<std::remove_pointer_t<LPPROC_THREAD_ATTRIBUTE_LIST>,decltype(&DeleteProcThreadAttributeList)>(
            si.lpAttributeList,DeleteProcThreadAttributeList);
        exiger(UpdateProcThreadAttribute(si.lpAttributeList,0,PROC_THREAD_ATTRIBUTE_HANDLE_LIST,
                                         liste,sizeof(liste),nullptr,nullptr),"Héritage des tubes");
        PROCESS_INFORMATION pi{};
        // Le moteur de conduite calcule chaque image. Sans fenêtre et en
        // priorité normale, Windows le range sur les cœurs économes : mesuré
        // sur un Core Ultra 5 325, 2,09 ms par image contre 1,04 ms et des
        // pointes trois fois plus longues. Le générateur de la Route, lui,
        // travaille en tâche de fond et garde la priorité normale.
        const DWORD priorite=route?0:ABOVE_NORMAL_PRIORITY_CLASS;
        exiger(CreateProcessW(exe.c_str(),commande.data(),nullptr,nullptr,TRUE,
            CREATE_NO_WINDOW|EXTENDED_STARTUPINFO_PRESENT|priorite,nullptr,dir.c_str(),&si.StartupInfo,&pi),
            "Lancement du moteur p65");
        enfant.h=pi.hProcess;
        CloseHandle(pi.hThread);
        if(!route){
            // Refuser aussi le mode économe (EcoQoS) pour ce processus.
            PROCESS_POWER_THROTTLING_STATE regime{PROCESS_POWER_THROTTLING_CURRENT_VERSION,
                PROCESS_POWER_THROTTLING_EXECUTION_SPEED,0};
            SetProcessInformation(enfant.h,ProcessPowerThrottling,&regime,sizeof(regime));
        }
    }
    ~Canal(){
        entree.fermer();
        sortie.fermer();
        // La fin du tube fait libérer le monde PhysX et sortir V8.
        if(WaitForSingleObject(enfant.h,3000)==WAIT_TIMEOUT)TerminateProcess(enfant.h,1);
    }
    void envoyer(const void* ptr,size_t n) override{
        auto p=static_cast<const unsigned char*>(ptr);
        while(n){
            DWORD nb=0;
            exiger(WriteFile(entree.h,p,DWORD(n),&nb,nullptr),"Écriture p65");
            verifier(nb!=0,"Moteur p65 fermé");p+=nb;n-=nb;
        }
    }
    void recevoir(void* ptr,size_t n) override{
        auto p=static_cast<unsigned char*>(ptr);
        while(n){
            DWORD nb=0;
            exiger(ReadFile(sortie.h,p,DWORD(n),&nb,nullptr),"Lecture p65");
            verifier(nb!=0,"Flux p65 interrompu");p+=nb;n-=nb;
        }
    }
};
} // namespace p65
} // namespace bitume
// L'en-tête du SDK WebView2 vient avec les outils de compilation. Sans lui,
// seul l'hôte Node est construit.
#if __has_include("WebView2.h")
#include "MoteurWeb.hpp"
#define BITUME_MOTEUR_WEB 1
#endif
namespace bitume {
namespace p65 {
inline std::unique_ptr<Transport> ouvrirMoteur(const fs::path& dossier,bool route){
    const bool node=fs::is_regular_file(fs::absolute(dossier)/L"node.exe");
#ifdef BITUME_MOTEUR_WEB
    if(hoteDemande==Hote::Web||(hoteDemande==Hote::Automatique&&!node)){
        auto canal=std::make_unique<CanalWeb>(dossier,route);
        hoteActif="WebView2";return canal;
    }
#else
    verifier(hoteDemande!=Hote::Web,"Ce programme a été construit sans l’hôte WebView2");
#endif
    auto canal=std::make_unique<Canal>(dossier,route);
    hoteActif="Node";return canal;
}

struct Pont {
    std::unique_ptr<Transport> tube;
    std::string version;
    std::vector<float> sceneCompacte,sceneComplete;
    std::vector<uint8_t> sceneIgnoree;
    explicit Pont(const fs::path& dossier,bool route=false):tube(ouvrirMoteur(dossier,route)),version(texte()){
        verifier(route?version=="route":version=="5.12.0","Moteur p65 incompatible");
    }
    void demander(const Requete& q){tube->envoyer(q.data(),sizeof(q));}
    template<class T> void segment(const T& v){
        const auto n=v.size()*sizeof(typename T::value_type);
        verifier(n<=64*1024*1024,"Segment p65 trop volumineux");
        uint32_t taille=uint32_t(n);
        tube->envoyer(&taille,sizeof(taille));tube->envoyer(v.data(),taille);
    }
    struct Entete {uint32_t accepte,taille;};
    Entete entete(){
        Entete e{};tube->recevoir(&e,sizeof(e));
        if(e.accepte==2&&e.taille<=16384){
            std::string message(e.taille,0);
            tube->recevoir(message.data(),e.taille);
            throw std::runtime_error("PhysX p65 : "+message);
        }
        verifier(e.accepte<=1&&e.taille<=64*1024*1024,"Trame p65 invalide");
        return e;
    }
    std::string texte(){
        const auto e=entete();
        verifier(e.accepte&&e.taille<=1024*1024,"Texte de route invalide");
        std::string s(e.taille,0);tube->recevoir(s.data(),e.taille);return s;
    }
    template<class T> bool lire(T& t){
        const auto e=entete();
        verifier(e.taille==sizeof(t),"Taille de trame PhysX incorrecte");
        tube->recevoir(&t,e.taille);
        return e.accepte!=0;
    }
    // Reconstruit la table complète attendue par SceneAnimee::lire sans modifier Scene.hpp.
    static bool lireSceneCompacte(SceneAnimee& scene,const float* src,size_t n,std::vector<float>& complete){
        if(!src||n<SceneAnimee::debutLots)return false;
        uint32_t F=0,nPieces=0,nGrains=0;
        if(!SceneAnimee::entierBorne(src[3],uint32_t(SceneAnimee::maxFormes),F)||F==0)return false;
        if(!SceneAnimee::entierBorne(src[1],uint32_t(SceneAnimee::maxPieces),nPieces))return false;
        if(!SceneAnimee::entierBorne(src[2],uint32_t(SceneAnimee::maxGrains),nGrains))return false;
        const size_t enteteLen=SceneAnimee::debutLots+2*size_t(F);
        const size_t taillePieces=size_t(nPieces)*SceneAnimee::largeurPiece;
        const size_t tailleGrains=size_t(nGrains)*SceneAnimee::largeurGrain;
        if(n!=enteteLen+taillePieces+tailleGrains)return false;
        const size_t totale=SceneAnimee::tailleAttendue(F);
        if(complete.size()<totale)complete.resize(totale,0.f);
        std::memcpy(complete.data(),src,enteteLen*sizeof(float));
        if(taillePieces)std::memcpy(complete.data()+enteteLen,src+enteteLen,taillePieces*sizeof(float));
        const size_t debutGrains=enteteLen+SceneAnimee::maxPieces*SceneAnimee::largeurPiece;
        if(tailleGrains)std::memcpy(complete.data()+debutGrains,src+enteteLen+taillePieces,tailleGrains*sizeof(float));
        return scene.lire(complete.data(),totale);
    }
    // La scène compacte éventuelle suit la trame Float64Array inchangée :
    // [en-tête 64+2*F flottants][nbPieces*20][nbGrains*8].
    bool lireTrame(Trame& t,SceneAnimee* scene=nullptr){
        const auto e=entete();
        verifier(e.taille>=sizeof(t),"Taille de trame PhysX incorrecte");
        const size_t surplus=e.taille-sizeof(t);
        if(!surplus){
            tube->recevoir(&t,sizeof(t));
            return e.accepte!=0;
        }
        verifier(surplus%sizeof(float)==0&&
                 surplus<=SceneAnimee::tailleAttendue(SceneAnimee::maxFormes)*sizeof(float),
                 "Taille de scène PhysX invalide");
        tube->recevoir(&t,sizeof(t));
        if(!scene){
            sceneIgnoree.resize(surplus);
            tube->recevoir(sceneIgnoree.data(),surplus);
            return e.accepte!=0;
        }
        const size_t nbFlottants=surplus/sizeof(float);
        sceneCompacte.resize(nbFlottants);
        tube->recevoir(sceneCompacte.data(),surplus);
        lireSceneCompacte(*scene,sceneCompacte.data(),nbFlottants,sceneComplete);
        return e.accepte!=0;
    }
    template<class T> std::vector<T> tableau(size_t maximum){
        const auto e=entete();
        verifier(e.accepte&&e.taille%sizeof(T)==0&&e.taille<=maximum*sizeof(T),"Données de route invalides");
        std::vector<T> v(e.taille/sizeof(T));tube->recevoir(v.data(),e.taille);return v;
    }
};

struct Fenetre {
    using Faces=std::array<std::vector<float>,5>;
    Circuit piste;
    std::unique_ptr<Monde> monde;
    std::string description;
    std::vector<double> colonnes;
    Faces faces;
    std::vector<std::string> noms;
    double origine=0,bascule=0;

    static Fenetre construire(Pont& gen,bool premiere=false,uint32_t graine=1){
        gen.demander({7,double(premiere),double(graine)});
        std::array<double,6> entete{};
        gen.lire(entete);
        const auto [n,longueur,origine,bascule,troncons,stations]=entete;
        verifier(n>=2&&n<=25000&&longueur>bascule&&bascule>0&&origine>=0&&
                 troncons>=1&&troncons<256&&stations>=0&&stations<256,"Fenêtre sans fin invalide");
        Fenetre f;f.origine=origine;f.bascule=bascule;
        auto& c=f.piste;
        c.id=c.biome="sans-fin";c.nom="Route sans fin";c.ouvert=true;c.longueur=float(longueur);
        const auto points=gen.tableau<std::array<float,10>>(size_t(n));
        verifier(points.size()==size_t(n),"Profil incomplet");
        c.points.reserve(points.size());c.consignes.reserve(points.size());
        for(const auto& p:points){
            verifier(p[3]>=2.5f&&p[9]>0,"Profil de route incorrect");
            c.points.push_back({p[0],p[1],p[2],p[3],p[4],p[5],p[6],float(origine+p[7])});
            c.consignes.push_back({p[8],p[9]});
        }
        for(int i=0;i<troncons;i++){
            double fin=0;gen.lire(fin);
            c.paysages.emplace_back(float(origine+fin),gen.texte());
            f.noms.push_back(gen.texte());
        }
        static_assert(sizeof(StationRoute)==14*sizeof(float));
        c.stations.resize(size_t(stations));
        for(auto& station:c.stations)gen.lire(station);
        f.description=gen.texte();
        f.colonnes=gen.tableau<double>(32*points.size());
        verifier(!f.colonnes.empty()&&f.colonnes.size()%points.size()==0,"Colonnes de route manquantes");
        f.monde=std::make_unique<Monde>(c);
        portiquesRoute(*f.monde,c);
        // Reproduire route/Profil.hpp. Les sommets de peinture ne doivent
        // pas produire de collisions. La normale doit pointer vers la piste.
        for(const auto& lot:f.monde->lots){
            const auto compte=std::min(lot.solides,lot.nb);
            verifier(compte%3==0&&lot.debut+compte<=f.monde->sol.size(),"Lot de route invalide");
            for(size_t i=lot.debut;i<lot.debut+compte;i+=3){
                const auto* t=&f.monde->sol[i];
                const int mat=int(t->c.x);
                auto& xyz=f.faces.at(mat==5&&lot.brins?3:mat>=4?mat-1:mat);
                V a=t[0].p.xyz,b=t[1].p.xyz,d=t[2].p.xyz;
                const V normale=simd_cross(b-a,d-a);
                if(simd_length_squared(normale)<1.e-12f)continue;
                if(simd_dot(normale,t->n.xyz)<0)std::swap(b,d);
                xyz.insert(xyz.end(),{a.x,a.y,a.z,b.x,b.y,b.z,d.x,d.y,d.z});
            }
        }
        return f;
    }
    void transmettre(Pont& p){
        p.segment(description);p.segment(colonnes);
        for(auto& v:faces)p.segment(v);
        std::string{}.swap(description);std::vector<double>{}.swap(colonnes);faces=Faces{};
    }
};
} // namespace p65

struct Telemetrie {
    int pneus=0,prochains=0,stand=0,position=0,appuis=0;
    float usure=0,sante=1,essence=-1,reste=0;
    float vitesse=0,regime=0;int rapport=0; // enveloppe de vibration par pilote
    std::array<float,4> usures{},suspensions{}; // AVG, AVD, ARG, ARD
    bool abandon=false,tourValide=true;
    double progression=0,tempsFinal=-1,meilleur=0;
};
struct VoieStands {
    float debut=0,fin=0,garage0=0,garage1=0,sBox=0,dBox=0,d=0,demi=0;
    float dFond=0,dMur=0,mur0=0,mur1=0,vitesse=0,cote=0;
};

struct EtatRoute {
    double distance=0,restant=60,prochain=1500,lancement=220;
    double station=5000,distanceBox=5000,ecartBox=0,boxSuivant=5000;
    int coteStation=0,checkpoints=0,chocsRail=0,chocsCivil=0;
    std::string cause,biome;
    bool prete=false;
};

// Le circuit fourni par l'appelant doit rester vivant pendant la course.
// Comme sur Mac, les appuis, contacts, axes du corps et échappements sont
// issus de la même trame, dans l'ordre des joueurs à l'écran.
class Simulation {
    fs::path ressources;
    p65::Pont moteur;
    p65::Trame trame{};
    const Circuit* piste=nullptr;
    int retardSalon=0;
    bool commandeSalon(const p65::Requete& q,const std::string* nom=nullptr,const std::string* code=nullptr){
        moteur.demander(q);
        if(nom){moteur.segment(*nom);moteur.segment(*code);}
        std::array<double,22> e{};
        const bool changement=moteur.lire(e);
        for(double v:e)verifier(std::isfinite(v)&&std::abs(v)<1e9,"État du salon invalide");
        retardSalon=std::clamp(int(e[21]),-24,24);  // négatif : en avance sur l'horloge commune
        if(!changement)return false;
        salon.ouvert=e[0];salon.hote=e[1];salon.connecte=e[2];salon.confirmation=e[3];salon.pret=e[4];
        salon.depart=e[5];salon.course=e[6];salon.synchronise=e[7];salon.rtt=int(e[8]);salon.reconnexion=int(e[9]);
        salon.pilotes=int(e[10]);salon.machines=int(e[11]);salon.prets=int(e[12]);salon.joueurs=int(e[13]);
        salon.circuit=int(e[14]);salon.tours=int(e[15]);salon.difficulte=int(e[16]);salon.saison=int(e[17]);
        salon.vent=int(e[18]);salon.moment=int(e[19]);salon.pluie=float(e[20]);
        salon.code=moteur.texte();salon.message=moteur.texte();
        return true;
    }
    p65::Fenetre active,suivante;
    std::unique_ptr<p65::Pont> generateur;
    std::future<p65::Fenetre> attente;
    static constexpr int debut=48,taille=40,son=debut+12*taille;
    static constexpr int pots=son+10,taillePots=5+4*8;
    static constexpr int feuxStop=pots+12*taillePots;
    static constexpr int vib=feuxStop+1,tailleVib=18,feux0=vib+4*tailleVib,tailleFeu=4;
    static_assert(std::tuple_size_v<p65::Trame> ==feux0+12*tailleFeu);
    static V vecteur(const double *v) {return {float(v[0]),float(v[1]),float(v[2])};}
    static void pose(const Circuit& c,Pilote& p,const double *u) {
        // Décomposer les axes du corps dans le même repère que orientation()
        // de Rendu.hpp. Les virages inclinés et les sauts gardent leurs angles.
        const auto cadre=repere(positionPiste(c,p.s),
            axe(positionPiste(c,p.s+.65f))-axe(positionPiste(c,p.s-.65f)));
        const V delta=vecteur(u)-cadre.p,f=vecteur(u+3),d=vecteur(u+6);
        p.d=(delta.x*cadre.d.x+delta.z*cadre.d.z)/(cadre.d.x*cadre.d.x+cadre.d.z*cadre.d.z);
        p.hauteur=delta.y-p.d*cadre.d.y;
        p.lacet=std::atan2(simd_dot(f,cadre.d),simd_dot(f,cadre.a));
        p.tangage=std::asin(std::clamp(simd_dot(f,cadre.h),-1.f,1.f));
        const V droit=cadre.d*std::cos(p.lacet)-cadre.a*std::sin(p.lacet);
        p.roulis=std::atan2(-simd_dot(d,simd_cross(droit,f)),simd_dot(d,droit));
    }
    void lire(Course& course,bool tourner) {
        const double* t=trame.data();
        for (int i=0;i<debut+taille*corps;i++)
            if (!std::isfinite(t[i])) throw std::runtime_error("Trame p65 non finie, champ "+std::to_string(i));
        const double *a=t+son;
        for(int i=0;i<9;i++)if(!std::isfinite(a[i]))throw std::runtime_error("Télémétrie audio invalide");
        const double masque=t[feuxStop];
        if(!Course::motValide(masque,corps))
            throw std::runtime_error("Trame des feux stop invalide");
        course.lireDrapeaux(int(masque));
        sonPiste={float(a[0]),float(a[1]),float(a[2]),float(a[3]),float(a[4]),
                  float(a[5]),float(a[6]),float(a[7]),uint64_t(a[8])};
        for(int i=0;i<4;i++){
            const double* v=t+vib+i*tailleVib;
            for(int k=0;k<tailleVib;k++)if(!std::isfinite(v[k]))
                throw std::runtime_error("Trame de vibration invalide");
            vibPiste[i]=manette::TelemetrieVibration::lire(v);
        }
        course.temps=t[0];course.tempsTour=t[1];course.meilleur=t[2];
        course.position=int(t[3]);course.fini=bool(t[4]);pasEffectues=uint64_t(t[5]);
        if(!course.temps)attenteDepart=double(pasEffectues)/120.;
        feuxAllumes=int(t[6]);chronoParti=bool(t[7]);ventX=t[12];ventZ=t[15];pluiePiste=t[47];
        for (int i=0;i<corps;i++) {
            const double *u=t+debut+i*taille;
            Pilote& p=course.pilotes[i];Telemetrie& e=etats[i];
            p.s=u[0];p.vitesse=u[1];p.volant=u[2];p.regime=u[3];p.braquage=u[4];
            // À l'arrivée la simulation s'arrête : la main reprend le volant.
            suivreBoite(p,int(u[5]),tourner);if(course.fini)p.passage=1;
            p.coupure=std::max(0.,u[6]);p.tour=int(u[7]);
            p.arrive=bool(u[8]);p.vertical=u[9];
            e.vitesse=p.vitesse;e.regime=p.regime;e.rapport=p.rapport;
            p.feuStop=(int(masque)&(1<<i))!=0;
            pose(*piste,p,u+10);
            // 123 tours avant correspondent à 115 tours arrière de ROUES_VUES.
            if (tourner) p.rotation=std::fmod(p.rotation+p.vitesse/(120.f*.345f),123.f*6.283185307f);
            p.gomme=e.pneus=int(u[19]);e.prochains=int(u[20]);e.stand=int(u[21]);
            e.position=int(u[22]);e.appuis=int(u[23]);
            e.sante=u[24];e.essence=u[25];e.reste=u[26];
            std::copy_n(u+27,4,e.usures.begin());
            std::copy_n(u+31,4,e.suspensions.begin());
            // ph.offsets de PhysX est déjà relatif au centre de chaque
            // roue au repos. Conserver ce pas dans la pose et la reprise.
            p.debattement=e.suspensions;
            const double* z=t+pots+i*taillePots;
            for(int k=0;k<taillePots;k++)if(!std::isfinite(z[k]))
                throw std::runtime_error("Trame d’échappement invalide");
            auto& ech=p.echappement;
            ech.numero=uint64_t(z[0]);ech.genre=int(z[1]);ech.force=float(z[2]);
            ech.variante=int(z[3]);ech.hauteur=float(z[4]);
            z+=5;
            for(auto& f:ech.sorties){
                f={float(z[0]),float(z[1]),float(z[2]),float(z[3]),
                   float(z[4]),float(z[5]),float(z[6]),float(z[7])};
                z+=8;
            }
            e.usure=*std::max_element(e.usures.begin(),e.usures.end());
            e.abandon=bool(u[35]);e.tourValide=bool(u[36]);e.progression=u[37];
            e.tempsFinal=u[38];e.meilleur=u[39];
            brasier(p,t+feux0+i*tailleFeu);
            const auto& vs=scene.voitures[size_t(i)];
            p.cric=vs.cric;p.rouesDeposees=vs.rouesDeposees;p.piloteDehors=vs.piloteDehors;
        }
    }
    static void brasier(Pilote& p,const double* f){
        for(int k=0;k<tailleFeu;k++)if(!(f[k]>=0&&f[k]<1e6))throw std::runtime_error("Trame du feu invalide");
        p.feu=std::min(1.f,float(f[0]));p.fumee=std::min(1.f,float(f[1]));
        p.explosions=int(f[2]);p.epave=std::min(2,int(f[3]));
    }
public:
    int niveau=1,aide=-1,difficulte=1,joueurs=1,saison=2,vent=0;
    float ventX=0,ventZ=0,pluiePiste=0;
    bool manuelle=false,stands=false,feux=false,chronoParti=false;
    int feuxAllumes=-1;
    uint32_t graine=42;
    uint64_t pasEffectues=0;
    // Le chrono attend le feu vert. La pluie, le vent et la faune, non : ces
    // secondes s'ajoutent au temps de course pour dater l'image.
    double attenteDepart=0;
    int trianglesSol=0,corps=0;
    std::string version;
    VoieStands voie;
    acoustique::Contact sonPiste;
    std::array<manette::TelemetrieVibration,4> vibPiste{};
    std::array<Telemetrie,12> etats{};
    std::array<bool,4> haut{},bas{},derive{},analogique{};
    SceneAnimee scene;

    std::array<int,4> pneusDepart{-1,-1,-1,-1};
    float pluie=0;
    EtatSalon salon;
    EtatRoute route;
    uint64_t revisionRoute=0;
    // Le chrono et la reprise observent les pas réels à 120 Hz, y compris
    // quand un seul aller-retour vers p65 regroupe plusieurs pas de conduite.
    std::function<void(const Course&)> apresPas;
    explicit Simulation(const fs::path& dossier):ressources(dossier),moteur(dossier),version(moteur.version){}

private:
    bool surRoute()const{return piste==&active.piste;}
    void mettreEnScene(Course& c,const p65::Requete& q){
        if(!piste)throw std::logic_error("Aucune course p65 active");
        moteur.demander(q);
        moteur.lireTrame(trame,&scene);
        lire(c,false);
        if(surRoute())trafic(c);
    }
    void lancer(Course& c,const Circuit& circuit,int n,int tours,float eau,int locaux,
                p65::Fenetre* fenetre,uint32_t seed){
        if(n<1||n>12||locaux<1||locaux>4||locaux>n||tours<1||
           niveau<0||niveau>2||difficulte<0||difficulte>2||saison<0||saison>3||vent<0||vent>4||
           !(eau>=0&&eau<=1)||circuit.points.size()<2||!(circuit.longueur>0)||
           circuit.id.empty()||circuit.id.size()>128||((circuit.id=="sans-fin")!=(fenetre!=nullptr)))
            throw std::invalid_argument("Paramètres de course p65 invalides");
        piste=nullptr;
        p65::Requete q{1,circuit.longueur,double(n),double(tours),eau,double(locaux),
            double(niveau),double(difficulte),double(seed),double(feux),double(saison),double(vent)};
        std::copy(pneusDepart.begin(),pneusDepart.end(),q.begin()+12);
        moteur.demander(q);moteur.segment(circuit.id);
        if(fenetre)fenetre->transmettre(moteur);
        // Effacer avant la lecture : un moteur ancien sans scène laisse une table vide.
        scene.effacer();
        moteur.lireTrame(trame,&scene);
        verifier(trame[14]==n&&trame[13]>0,"Corps ou maillage PhysX absents");
        piste=&circuit;
        c={};etats={};haut={};bas={};derive={};analogique={};
        pluie=eau;joueurs=locaux;
        if(salon.depart){salon.depart=false;salon.course=true;retardSalon=0;}
        c.participants=corps=n;c.tours=circuit.ouvert?1:tours;
        lire(c,false);
        const auto* t=trame.data();
        trianglesSol=int(t[13]);
        stands=!fenetre&&bool(t[32]);
        voie=VoieStands{};
        if(stands)voie={float(t[33]),float(t[34]),float(t[35]),float(t[36]),float(t[37]),float(t[38]),
            float(t[39]),float(t[40]),float(t[41]),float(t[42]),float(t[43]),float(t[44]),float(t[45]),float(t[46])};
    }
    void anticiper(){
        attente=std::async(std::launch::async,[g=generateur.get()]{return p65::Fenetre::construire(*g);});
    }
    void preparerRoute(){
        suivante=attente.get();
        moteur.demander({6});suivante.transmettre(moteur);moteur.lire(trame);
    }
    void libererRoute(){
        if(attente.valid()){attente.wait();attente={};}
        if(surRoute())piste=nullptr;
        generateur.reset();active={};suivante={};route={};
    }
    void basculer(Course& c){
        if(!suivante.monde)preparerRoute();
        const auto s=active.origine+c.pilotes[0].s;
        verifier(s>=suivante.origine&&s<suivante.origine+suivante.bascule,"Raccord de route invalide");
        moteur.demander({8,suivante.piste.longueur,suivante.origine});
        moteur.lire(trame);
        active=std::move(suivante);
        lire(c,false);
        trianglesSol=int(trame[13]);
        ++revisionRoute;
        anticiper();
    }
    void trafic(Course& c){
        auto t=trame.data();
        route.distance=t[33];route.restant=t[34];route.lancement=t[35];route.checkpoints=int(t[36]);
        route.prochain=t[37];route.chocsRail=int(t[38]);route.chocsCivil=int(t[39]);route.prete=bool(t[40]);
        route.station=t[41];route.distanceBox=t[42];route.ecartBox=t[43];route.coteStation=int(t[44]);
        route.boxSuivant=t[45];route.cause=t[46]==1?"panne":t[46]==2?"feu":t[46]==3?"temps":"";
        for(size_t i=0;i<active.piste.paysages.size();++i)
            if(route.distance<active.piste.paysages[i].first){route.biome=active.noms[i];break;}
        c.participants=1;
        for(int i=1;i<=10;i++){
            const double* u=t+debut+i*taille;
            auto& p=c.pilotes[i];p={};p.arrive=!u[0];
            if(p.arrive)continue;
            verifier(std::isfinite(u[1]+u[2]+u[3]),"Pose civile incorrecte");
            p.civil=int(u[0]);p.s=float(u[1]);p.d=float(u[2]);p.vitesse=float(std::abs(u[3]));
            p.lacet=u[3]<0?std::numbers::pi_v<float>:0;
            c.participants=i+1;
        }
    }

public:
    // Seule l'action explicite Créer/Rejoindre déclenche le transport.
    // Les parties locales n'envoient aucune commande de salon au moteur.
    void ouvrirSalon(std::string nom,std::string code="",int locaux=1){
        fermerSalon();
        for(char& c:code)if(c>='a'&&c<='z')c=char(c-32);
        if(!code.empty()&&(code.size()!=4||code.find_first_not_of("ABCDEFGHJKLMNPQRSTUVWXYZ")!=std::string::npos)){
            salon.message="Code de quatre lettres attendu";return;
        }
        if(locaux<1||locaux>2){salon.message="Un ou deux pilotes locaux";return;}
        if(nom.size()>128)nom="Pilote";
        commandeSalon({10,double(locaux),double(pneusDepart[0]),double(pneusDepart[1])},&nom,&code);
    }
    void fermerSalon(){
        if(salon.ouvert)commandeSalon({14});
        salon={};retardSalon=0;
    }
    void annoncer(int circuit,int tours,int difficulte,float eau,int saison,int vent,int moment){
        if(!salon.ouvert||!salon.hote||salon.course)return;
        commandeSalon({11,double(circuit),double(tours),double(difficulte),eau,double(saison),double(vent),double(moment)});
    }
    void pretSalon(){
        if(salon.ouvert&&salon.connecte&&!salon.course)
            commandeSalon({12,double(pneusDepart[0]),double(pneusDepart[1])});
    }
    bool actualiserSalon(double t=std::chrono::duration<double,std::milli>(
        std::chrono::steady_clock::now().time_since_epoch()).count()){
        return salon.ouvert&&commandeSalon({13,t});
    }
    int pasSalon()const{return salon.course?retardSalon:0;}
    void depart(Course& c,const Circuit& circuit,int participants,int tours,float eau,int locaux=1){
        if(&circuit==&active.piste)throw std::invalid_argument("Employer demarrerRoute pour la route sans fin");
        libererRoute();
        lancer(c,circuit,participants,tours,eau,locaux,nullptr,graine);
    }
    const Circuit& demarrerRoute(Course& c,uint32_t seed=1,float eau=0){
        libererRoute();
        generateur=std::make_unique<p65::Pont>(ressources,true);
        active=p65::Fenetre::construire(*generateur,true,seed);
        lancer(c,active.piste,1,1,eau,1,&active,seed);
        trafic(c);++revisionRoute;anticiper();
        return active.piste;
    }
    const Circuit& pisteRoute()const{return active.piste;}
    double origineRoute()const{return active.origine;}
    const Monde& mondeRoute()const{
        if(!active.monde)throw std::logic_error("Aucune route active");
        return *active.monde;
    }
    // automatique : 1 confie les voitures des joueurs à l'ordinateur, 2 ajoute
    // qu'aucune n'arrête la course (démonstration de l'accueil).
    void pas(Course& c,const std::array<Commandes,4>& controles,int nombre,int automatique=0){
        if(c.fini||!nombre)return;
        if(!piste||(!surRoute()&&c.participants!=corps))throw std::logic_error("Aucune séance p65 active");
        if(nombre<0||!(pluie>=0&&pluie<=1)||niveau<0||niveau>2)
            throw std::invalid_argument("Commandes p65 invalides");
        while(nombre>0&&!c.fini){
            // Au raccord, ne jamais faire avancer la voiture d'un second pas
            // sur l'ancienne fenêtre. Les circuits groupent les pas par image.
            const int n=surRoute()?1:std::min(nombre,120);
            if(attente.valid()&&attente.wait_for(std::chrono::seconds(0))==std::future_status::ready)
                preparerRoute();
            p65::Requete q{2,double(n),pluie,double(niveau),double(automatique),double(manuelle),double(aide)};
            for(int i=0;i<4;i++){
                const auto& cmd=controles[i];
                auto* u=q.data()+8+4*i;
                u[0]=cmd.gaz;u[1]=cmd.frein;u[2]=cmd.direction;
                u[3]=haut[i]+2*bas[i]+4*derive[i]+8*analogique[i];
            }
            moteur.demander(q);
            haut={};bas={};
            for(int i=0;i<n&&!c.fini;++i){
                moteur.lireTrame(trame,&scene);
                lire(c,true);
                if(apresPas&&!surRoute())apresPas(c);
            }
            if(surRoute()){
                if(c.pilotes[0].s>=active.bascule)basculer(c);
                trafic(c);
            }
            nombre-=n;
        }
    }
    bool finirClassement(Course& c,int limitePas=0){
        if(!piste||!c.fini||corps==1||c.participants!=corps)return true;
        moteur.demander({5,double(std::max(0,limitePas))});
        bool termine=moteur.lire(trame);
        Course classement=c;
        lire(classement,false);c.position=classement.position;
        return termine;
    }
    // Mises en scène des captures, jouées par les vraies règles comme sur macOS.
    void standCapture(Course& c,float secondes,bool enFeu){mettreEnScene(c,{15,double(secondes),double(enFeu)});}
    void ejecteCapture(Course& c,float secondes){mettreEnScene(c,{16,double(secondes)});}
    bool demanderPneus(int gomme,int joueur=0){
        if(!piste||joueur<0||joueur>=joueurs||gomme<0||gomme>=4)return false;
        moteur.demander({3,double(gomme),double(joueur)});
        const bool ok=moteur.lire(trame);
        if(ok)etats[joueur].prochains=gomme;
        return ok;
    }
    bool replacer(Course& c,int joueur=0){
        if(!piste||joueur<0||joueur>=joueurs||c.fini)return false;
        moteur.demander({4,double(joueur)});
        const bool ok=moteur.lire(trame);
        if(ok){
            lire(c,false);
            if(surRoute())trafic(c);
        }
        return ok;
    }
};
} // namespace bitume
