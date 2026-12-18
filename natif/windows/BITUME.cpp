#include "Rendu.hpp"
#include "Capture.hpp"
#include "Entrees.hpp"
#include "SonWin.hpp"
#include "Interface.hpp"
#include <windowsx.h>
#include <shellapi.h>
#include <shlobj.h>
#include <dwmapi.h>
#include <fstream>
#include <numeric>
#include "Preferences.hpp"
#include "Chrono.hpp"
namespace bitume {
using Horloge=std::chrono::steady_clock;
using ui::Page;
static constexpr auto version="BITUME Windows x64 0.2.13 (7)";
static double maintenant(){return std::chrono::duration<double>(Horloge::now().time_since_epoch()).count();}
static fs::path application(){
    std::wstring nom(32768,0);nom.resize(GetModuleFileNameW(nullptr,nom.data(),DWORD(nom.size())));
    return fs::path(nom).parent_path();
}
static fs::path utilisateur(){
    PWSTR s=nullptr;
    verifierHR(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&s),"LocalAppData");
    fs::path d=fs::path(s)/"BITUME";CoTaskMemFree(s);fs::create_directories(d);return d;
}
struct Options {
    bool logiciel=false,muet=false,fenetre=false,validation=false,parcours=false;
    int mesure=0,piste=0,joueurs=1,plan=0,mode=0;
    bool test()const{return mesure||validation||parcours;}
    Options(){
        int argc=0;LPWSTR* argv=CommandLineToArgvW(GetCommandLineW(),&argc);
        for(int i=1;i<argc;i++){
            std::wstring_view arg=argv[i];
            auto nombre=[&](int a,int b){return i+1<argc?std::clamp(_wtoi(argv[++i]),a,b):a;};
            if(arg==L"--logiciel")logiciel=true;
            if(arg==L"--muet")muet=true;
            if(arg==L"--fenetre")fenetre=true;
            if(arg==L"--parcours")parcours=true;
            if(arg==L"--validation")validation=true;
            if(arg==L"--mesure")mesure=nombre(1,3600);
            if(arg==L"--circuit")piste=nombre(0,8);
            if(arg==L"--joueurs")joueurs=nombre(1,4);
            if(arg==L"--mode")mode=nombre(0,3);
            if(arg==L"--vue")plan=nombre(0,7);
        }
        LocalFree(argv);
    }
};
struct Jeu {
    Interface ui;
    Entrees entrees;
    Chrono chrono;
    Lecture lecture;
    Son son;
    Course course{};
    bool quitter=false,replacer=false,plein=false,essai=false;
    HWND fenetre=nullptr;
    static LRESULT CALLBACK messages(HWND f,UINT msg,WPARAM wp,LPARAM lp){
        auto jeu=reinterpret_cast<Jeu*>(GetWindowLongPtrW(f,GWLP_USERDATA));
        if(!jeu)return DefWindowProcW(f,msg,wp,lp);
        auto& menu=jeu->ui;
        switch(msg){
            case WM_CLOSE:jeu->quitter=true;return 0;
            case WM_ERASEBKGND:return 1;
            case WM_KILLFOCUS:
                if(!jeu->essai&&!menu.salon.course)menu.suspendre();
                jeu->entrees.arreter();return 0;
            case WM_KEYDOWN:
                if((lp&(1u<<30))&&(wp<VK_LEFT||wp>VK_DOWN))return 0;
                if(!menu.salon.course&&jeu->lecture.touche(menu,int(wp)))return 0;
                if(wp=='B'&&!menu.salon.course&&menu.page==Page::Piste)jeu->replacer=true;
                else if((wp=='H'||(wp=='G'&&menu.joueurs==1))&&menu.page==Page::Piste)jeu->son.klaxon(1,menu.volume);
                else if(wp>='1'&&wp<='3'&&menu.page==Page::Piste)jeu->son.klaxon(int(wp-'0'),menu.volume);
                else menu.touche(int(wp));
                return 0;
            case WM_LBUTTONUP:ReleaseCapture();return 0;
            case WM_MOUSEMOVE:case WM_LBUTTONDOWN:{
                if(menu.reprise){if(msg==WM_LBUTTONDOWN)jeu->lecture.touche(menu,VK_ESCAPE);return 0;}
                RECT r{};GetClientRect(f,&r);
                if(msg==WM_LBUTTONDOWN){SetCapture(f);menu.clic(GET_X_LPARAM(lp),GET_Y_LPARAM(lp),r.right,r.bottom);}
                else menu.survol(GET_X_LPARAM(lp),GET_Y_LPARAM(lp),r.right,r.bottom,wp&MK_LBUTTON);
                return 0;
            }
            case WM_SETCURSOR:
                if(menu.page==Page::Piste&&LOWORD(lp)==HTCLIENT){SetCursor(nullptr);return TRUE;}
                break;
            case WM_MOUSEWHEEL:
                if(!menu.reprise&&menu.page!=Page::Piste)menu.touche(GET_WHEEL_DELTA_WPARAM(wp)>0?VK_UP:VK_DOWN);
                return 0;
        }
        return DefWindowProcW(f,msg,wp,lp);
    }
    void dimensionner(){
        MONITORINFO m{sizeof(m)};GetMonitorInfoW(MonitorFromWindow(fenetre,MONITOR_DEFAULTTOPRIMARY),&m);
        plein=ui.pleinEcran;
        auto r=plein?m.rcMonitor:m.rcWork;
        int w=r.right-r.left,h=r.bottom-r.top;
        int x=plein?0:w/12,y=plein?0:h/12;
        SetWindowLongPtrW(fenetre,GWL_STYLE,(plein?WS_POPUP:WS_OVERLAPPEDWINDOW)|WS_VISIBLE);
        SetWindowPos(fenetre,HWND_TOP,r.left+x,r.top+y,w-2*x,h-2*y,SWP_FRAMECHANGED|SWP_SHOWWINDOW);
    }
    void ouvrir(){
        WNDCLASSW classe{};
        classe.hInstance=GetModuleHandleW(nullptr);classe.lpszClassName=L"BITUME-DX11";
        classe.hCursor=LoadCursorW(nullptr,IDC_ARROW);classe.lpfnWndProc=messages;
        verifier(RegisterClassW(&classe)!=0,"Enregistrement de la fenêtre");
        fenetre=CreateWindowExW(0,classe.lpszClassName,L"BITUME  •  Course procédurale",WS_POPUP,0,0,
            960,600,nullptr,nullptr,classe.hInstance,nullptr);
        verifier(fenetre!=nullptr,"Création de la fenêtre");
        SetWindowLongPtrW(fenetre,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(this));
        dimensionner();SetForegroundWindow(fenetre);
    }
    void pomper(){
        MSG msg;
        while(PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)){
            if(msg.message==WM_QUIT)quitter=true;
            TranslateMessage(&msg);DispatchMessageW(&msg);
        }
    }
    ~Jeu(){if(fenetre)DestroyWindow(fenetre);}
    void points(const Simulation& sim){
        constexpr int bareme[]={25,18,15,12,10,8,6,4,2,1,0,0};
        double meilleur=1.e9;int rapide=-1;
        for(int i=0;i<course.participants;++i){
            auto& e=sim.etats[i];if(e.abandon||e.position<1||e.position>12)continue;
            ui.scores[i]+=bareme[e.position-1];
            if(e.meilleur>0&&e.meilleur<meilleur){rapide=i;meilleur=e.meilleur;}
        }
        if(rapide>=0&&sim.etats[rapide].position<=10)++ui.scores[rapide];
        ui.finChampionnat=ui.manche+1>=ui.nombreManches();
    }
    void reseau(Simulation& sim){
        using A=ui::CommandeSalon;
        const auto demande=std::exchange(ui.commandeSalon,A::Aucune);
        if(demande==A::Fermer||(sim.salon.course&&(ui.accueil()||ui.depart))){
            sim.fermerSalon();
        }else if(demande==A::Creer||demande==A::Rejoindre){
            sim.pneusDepart=ui.gommes;
            sim.ouvrirSalon("Pilote PC",demande==A::Creer?"":ui.codeSalon,ui.locauxSalon);
            if(demande==A::Creer)sim.annoncer(ui.circuit,ui.tours,ui.difficulte,ui.pluie,ui.saison,ui.vent,ui.moment);
        }else if(demande==A::Pret)sim.pretSalon();
        if(sim.salon.ouvert)sim.actualiserSalon();
        ui.salon=sim.salon;
        const auto& s=ui.salon;
        if(s.depart&&ui.page==Page::Salon){
            ui.mode=0;ui.joueurs=s.joueurs;ui.circuit=s.circuit;ui.tours=s.tours;
            ui.difficulte=s.difficulte;ui.pluie=s.pluie;ui.saison=s.saison;
            ui.vent=s.vent;ui.moment=s.moment;ui.piloteAuto=false;ui.lancer();
        }
    }
    void jouer(const Options& o,const fs::path& data,std::ostream& log){
        essai=o.test();
        if(!essai)preferences(ui,data/"Preferences.ini",false);
        if(o.fenetre)ui.pleinEcran=false;
        if(!o.validation)ouvrir();
        auto moteur=std::make_unique<Rendu>(application(),o.logiciel);
        auto& r=*moteur;
        if(o.mesure)r.mesures.preparer(r);
        auto pistes=catalogue(r.dossier);
        Simulation sim(r.dossier);
        if(!o.muet)son.ouvrir();
        log<<"GPU "<<fs::path(r.materiel.Description).string()<<"  PhysX "<<sim.version<<std::endl;
        // Conserver le décor seul. Le texte, les contrôles et les miniatures
        // restent interactifs sans relancer les cinq vues du monde par clic.
        Surface fond;
        std::vector<unsigned char> cleFond;
        int decor=-1;
        uint64_t revision=0;
        bool route=false;
        float fps=0;
        double dernier=maintenant(),reste=0,demarrage=0,compteur=dernier;
        int trames=0,etape=0;
        std::vector<double> intervalles;
        DXGI_FRAME_STATISTICS initial{},finale{};
        bool statistiques=false;
        auto essaiCourse=[&]{
            ui.circuit=o.piste;ui.plan=o.plan;ui.mode=o.mode;ui.joueurs=o.joueurs;
            ui.pluie=1;ui.lancer();ui.piloteAuto=true;
        };
        if(o.mesure)essaiCourse();
        double action=0;
        while(!quitter&&!ui.quitter){
            pomper();
            if(quitter||ui.quitter)break;
            if(fenetre&&ui.pleinEcran!=plein)dimensionner();
            if(!essai)entrees.lire(fenetre,ui,sim,&lecture);
            bool reduite=false;
            int w=1920,h=1200;
            if(fenetre){
                RECT rect{};GetClientRect(fenetre,&rect);w=rect.right;h=rect.bottom;
                reduite=!w||!h||IsIconic(fenetre);
                if(reduite&&!ui.salon.ouvert){Sleep(40);dernier=maintenant();continue;}
                if(!reduite&&(w!=r.affichage.w||h!=r.affichage.h)){ui.liberer();r.redimensionner(fenetre,w,h);}
            }else if(!r.affichage.w){r.affichage=r.cible(w,h);r.creerInterface();}
            const char* nom=nullptr;
            if(o.validation){
                switch(etape++){
                    case 0:nom="Accueil";break;
                    case 1:nom="Circuit";ui.choixCircuit();break;
                    case 2:nom="Conditions";ui.pluie=1;ui.ouvrir(Page::Conditions);break;
                    case 3:nom="Reglages";ui.reglages(1);break;
                    case 4:nom="Pluie";essaiCourse();break;
                    case 5:nom="Pause";ui.suspendre();break;
                    case 6:nom="Exterieur";ui.commencer();ui.plans[0]=1;break;
                    case 7:nom="Duo";ui.joueurs=2;ui.mode=0;ui.lancer();break;
                    case 8:nom="Quadruple";ui.joueurs=4;ui.lancer();break;
                    case 9:nom="Route";ui.mode=3;ui.lancer();break;
                    case 10:nom="Salon";ui.retourAccueil();ui.mode=0;ui.ouvrir(Page::Salon);break;
                    default:
                        if(etape>11+int(pistes.size()))return;
                        ui.retourAccueil();ui.circuit=etape-12;ui.ouvrir(Page::Garage);
                        nom=pistes[ui.circuit].id.c_str();ui.pluie=0;
                        break;
                }
            }
            if(!essai)reseau(sim);
            if(ui.depart){
                if(ui.suite){++ui.manche;ui.circuit=ui.pisteManche(ui.manche);ui.suite=false;}
                ui.depart=false;route=ui.mode==3;sim.niveau=ui.realisme;sim.difficulte=ui.difficulte;
                sim.pneusDepart=ui.gommes;sim.feux=ui.mode<2;
                sim.vent=ui.vent;sim.saison=ui.saison;sim.manuelle=!ui.boiteAuto;sim.aide=ui.aide;
                if(route)sim.demarrerRoute(course,42,ui.pluie);
                else sim.depart(course,pistes.at(ui.circuit),ui.participants,ui.tours,ui.pluie,ui.joueurs);
                chrono.depart(course,route?sim.pisteRoute():pistes[ui.circuit],sim,ui.mode==2,data);
                sim.apresPas={};
                lecture.effacer(ui);
                if(!route)sim.apresPas=[&](const Course& c){
                    if(ui.mode==2)chrono.noter(c,sim,ui.piloteAuto);
                    lecture.noter(c,sim.pluie);
                    float glisse=std::max({sim.sonPiste.derive,sim.sonPiste.patinage,sim.sonPiste.blocage});
                    r.traces.noter(pistes[ui.circuit],c,glisse,ui.pluie);
                };
                r.traces={};reste=0;
                if(o.validation||o.mesure)sim.pas(course,{},1200,true);
                dernier=maintenant();
                log<<"Départ "<<ui.mode<<" circuit "<<ui.circuit<<" joueurs "<<ui.joueurs
                   <<" pluie "<<ui.pluie<<" s "<<course.pilotes[0].s<<std::endl;
            }
            const bool accueil=ui.accueil(),actif=ui.page==Page::Piste;
            double instant=maintenant(),dt=std::clamp(instant-dernier,0.,.25);dernier=instant;
            lecture.avancer(ui,dt);
            if(ui.pneusDemandes>=0){sim.demanderPneus(ui.pneusDemandes,ui.piloteStand);ui.pneusDemandes=-2;}
            if(replacer){if(actif)sim.replacer(course);replacer=false;}
            if(actif){
                sim.pluie=ui.pluie;sim.aide=ui.aide;sim.niveau=ui.realisme;sim.manuelle=!ui.boiteAuto;
                reste+=dt*120;int n=int(reste);reste-=n;
                if(sim.salon.course){n=sim.pasSalon();ui.piloteAuto=false;}
                if(n&&!course.fini){
                    sim.pas(course,entrees.commandes,n,ui.piloteAuto);
                    if(sim.salon.course)ui.pluie=sim.pluiePiste;
                    if(course.fini)ui.attenteClassement=true;
                }
                if(ui.attenteClassement&&sim.finirClassement(course,20)){
                    if(ui.mode==1){
                        points(sim);ui.enregistrerManche();
                        if(!essai)preferences(ui,data/"Preferences.ini",true);
                    }
                    ui.terminer();
                }
                ui.telemetrie(sim);entrees.vibrer(ui,sim);
            }
            if(reduite){Sleep(8);continue;}
            int selection=accueil?(ui.page==Page::Accueil||ui.page==Page::Parcours||ui.page==Page::Coupe?0:ui.circuit):
                route?-1:ui.circuit;
            const auto& piste=selection<0?sim.pisteRoute():pistes.at(selection);
            if(selection!=decor||(selection<0&&revision!=sim.revisionRoute)){
                r.circuit(piste,selection<0?&sim.mondeRoute():nullptr);decor=selection;revision=sim.revisionRoute;
                dernier=maintenant();
            }
            son.moteurs=ui.volumeMoteurs;son.effets=ui.volumeEffets;son.dedans=ui.plans[0]==0;
            son.musique(ui.page==Page::Accueil,actif&&route?ui.station:0);
            son.emettre(course,ui.pluie,actif,ui.volume,route||piste.ouvert?0:piste.longueur,&sim.sonPiste);
            if(actif&&route)r.traces.noter(piste,course,sim.sonPiste.derive,ui.pluie);
            ui.record=chrono.record;
            r.avecFantome=actif&&ui.mode==2&&ui.fantome&&chrono.chercher(course,r.fantome);
            configurer(ui,r);
            const int joueurs=accueil?1:sim.joueurs;
            const int nx=joueurs>2||(joueurs==2&&ui.vertical)?2:1,ny=(joueurs+nx-1)/nx;
            const int hauteurs[]={0,720,1080,1440,h};
            float echelle=std::min(1.f,float(hauteurs[ui.definition])/h);
            r.dimensions(std::max(1,int(w*echelle/nx)),std::max(1,int(h*echelle/ny)));
            std::vector<unsigned char> cle;
            if(accueil){
                auto ajouter=[&](const auto& x){
                    auto debut=reinterpret_cast<const unsigned char*>(&x);
                    cle.insert(cle.end(),debut,debut+sizeof(x));
                };
                ajouter(w);ajouter(h);ajouter(selection);ajouter(ui.page==Page::Parcours);
                ajouter(ui.pluie);ajouter(ui.gomme);ajouter(ui.livree);ajouter(ui.saison);ajouter(ui.moment);
                ajouter(ui.vent);ajouter(ui.materiaux);ajouter(ui.anisotropie);ajouter(r.profil);
                ajouter(static_cast<const TexturesImage&>(r.image));
            }
            const bool reutiliser=accueil&&cle==cleFond&&fond.texture;
            if(reutiliser)r.ctx->CopyResource(r.affichage.texture.Get(),fond.texture.Get());
            if(!accueil&&fond.texture){fond={};cleFond.clear();}
            if(joueurs==3){float noir[4]={};r.ctx->ClearRenderTargetView(r.affichage.couleur.Get(),noir);}
            if(!reutiliser)for(int j=0;j<joueurs;j++){
                Course etat=lecture.course(course);
                if(accueil){
                    etat={};auto& p=etat.pilotes[0];bool foret=piste.id=="forets-du-pacifique";
                    p.s=foret?1642.f:std::min(piste.longueur*.39f,650.f);p.d=foret?3.4f:0.f;p.gomme=ui.gomme;
                }else if(j)std::swap(etat.pilotes[0],etat.pilotes[j]);
                float l=float(w)/nx,hv=float(h)/ny;
                r.dessiner(piste,etat,accueil?2:ui.plans[j],float(etat.temps),lecture.pluie(ui.pluie),j,
                    {(j%nx)*l,(j/nx)*hv,l,hv,0,1},ui.page==Page::Parcours);
            }
            if(accueil&&!reutiliser){
                if(fond.w!=w||fond.h!=h)fond=r.cible(w,h);
                r.ctx->CopyResource(fond.texture.Get(),r.affichage.texture.Get());
                cleFond=std::move(cle);
            }
            if(o.validation){
                if(etape==1)r.capturer("Monoplace.png");
                if(etape==3)r.capturer("Crepuscule.png");
                if(etape==5)r.capturer("Cockpit.png");
                if(etape==7)r.capturer("Peloton.png");
            }
            auto cible=r.interface2D.Get();
            cible->BeginDraw();ui.dessiner(cible,w,h,pistes,lecture.course(course),fps);
            HRESULT hr=cible->EndDraw();
            if(hr==D2DERR_RECREATE_TARGET){ui.liberer();r.creerInterface();continue;}
            verifierHR(hr,"Interface");
            if(nom){r.capturer(fs::path(nom)+=L".png");log<<nom<<" OK"<<std::endl;continue;}
            if(o.parcours&&maintenant()>=action){
                // Faire passer les actions du parcours de contrôle par la vraie
                // fenêtre et le même traitement clavier que pendant le jeu.
                auto touche=[&](int code){PostMessageW(fenetre,WM_KEYDOWN,code,0);};
                action=maintenant()+.45;
                switch(etape++){
                    case 0:
                        verifier(ui.page==Page::Accueil,"Accueil");touche(VK_RETURN);break;
                    case 1:
                        verifier(ui.page==Page::Parcours,"Choix du circuit");
                        touche(VK_RIGHT);break;
                    case 2:
                        verifier(ui.circuit==1,"Flèche de sélection");touche(VK_LEFT);touche('M');touche('D');touche(VK_F9);
                        action+=10;break;
                    case 3:
                        verifier(actif&&ui.pluie==1&&ui.circuit==0&&course.pilotes[0].vitesse>3,"Conduite sous la pluie");
                        r.capturer("Conduite.png");touche('V');break;
                    case 4:
                        verifier(ui.plans[0]==1,"Caméra");touche('P');break;
                    case 5:
                        verifier(ui.pause(),"Pause");touche('L');break;
                    case 6:
                        verifier(ui.reprise,"Reprise");touche(VK_ESCAPE);touche('P');break;
                    default:
                        verifier(actif&&!ui.reprise,"Retour en course");
                        log<<"Accueil, circuit aller et retour, cockpit, rétros "<<r.glaces[0].gauche.w
                           <<" px, caméra, pause, reprise et retour en piste OK, "<<course.pilotes[0].vitesse*3.6<<" km/h"<<std::endl;
                        quitter=true;
                }
                log<<"Étape "<<etape<<" page "<<int(ui.page)<<" t "<<course.temps<<std::endl;
            }
            r.presenter(ui.cadence==30?2:ui.cadence==60?1:0);
            double t=maintenant();trames++;
            if(t-compteur>=.5){fps=float(trames/(t-compteur));trames=0;compteur=t;}
            if(o.mesure){
                if(!demarrage){
                    demarrage=t;
                    log<<w<<" x "<<h<<" rendu "<<r.largeur<<" x "<<r.hauteur<<" MSAA "<<r.echantillons
                       <<" profil "<<r.profil.qualite<<" ombres "<<r.ombre.w<<" glaces "<<r.profil.glaces<<std::endl;
                }
                if(t-demarrage<3)continue;
                if(intervalles.empty()){
                    r.chaine->GetFrameStatistics(&initial);
                    statistiques=SUCCEEDED(r.chaine->GetFrameStatistics(&initial));
                }
                intervalles.push_back(t);
                if(t-intervalles.front()>=o.mesure){
                    bool ok=SUCCEEDED(r.chaine->GetFrameStatistics(&finale))&&statistiques;
                    double duree=t-intervalles.front();
                    for(size_t i=intervalles.size()-1;i>0;--i)intervalles[i]=1000*(intervalles[i]-intervalles[i-1]);
                    intervalles.erase(intervalles.begin());std::sort(intervalles.begin(),intervalles.end());
                    log<<intervalles.size()<<" images / "<<duree<<" s = "<<intervalles.size()/duree
                       <<" i/s, médiane "<<intervalles[intervalles.size()/2]<<" ms, P95 "
                       <<intervalles[size_t(.95*intervalles.size())]<<" ms, max "<<intervalles.back()<<" ms"<<std::endl;
                    log<<"Images de plus de 25 ms "<<std::count_if(intervalles.begin(),intervalles.end(),[](double ms){return ms>25;})<<std::endl;
                    if(ok)log<<"DXGI "<<finale.PresentCount-initial.PresentCount<<" présentations pour "
                       <<finale.PresentRefreshCount-initial.PresentRefreshCount<<" rafraîchissements"<<std::endl;
                    log<<"Temps de course "<<course.temps<<" s, vitesse "<<course.pilotes[0].vitesse*3.6
                       <<" km/h, abscisse "<<course.pilotes[0].s<<" m"<<std::endl;
                    r.mesures.rapport(log);
                    quitter=true;
                }
            }else if(accueil||ui.pause())Sleep(12);
        }
        if(!essai)preferences(ui,data/"Preferences.ini",true);
        ui.liberer();
    }
};
}
int WINAPI wWinMain(HINSTANCE,HINSTANCE,LPWSTR,int){
    using namespace bitume;
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    CoInitializeEx(nullptr,COINIT_MULTITHREADED);
    Options options;int resultat=0;
    std::ofstream log;
    try{
        fs::path data=options.test()?fs::current_path():utilisateur();
        log.open(data/(options.mesure?"Mesure.txt":options.validation?"Validation.txt":options.parcours?"Parcours.txt":"Session.txt"));
        log<<version<<std::endl;
        auto jeu=std::make_unique<Jeu>();jeu->jouer(options,data,log);
        log<<"Fin normale"<<std::endl;
    }catch(const std::exception& e){
        log<<"Erreur "<<e.what()<<std::endl;resultat=1;
        if(!options.test()){
            wchar_t texte[1024]={};MultiByteToWideChar(CP_UTF8,0,e.what(),-1,texte,1024);
            MessageBoxW(nullptr,texte,L"BITUME",MB_ICONERROR);
        }
    }
    CoUninitialize();return resultat;
}
