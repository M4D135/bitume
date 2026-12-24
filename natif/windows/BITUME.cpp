#include "Rendu.hpp"
#include "Capture.hpp"
#include "Cadencement.hpp"
#include "Cadence.hpp"
#include "../macos/Presence.hpp"
#include "Entrees.hpp"
#include "SonWin.hpp"
#include "Interface.hpp"
#include <windowsx.h>
#include <shellapi.h>
#include <shlobj.h>
#include <fstream>
#include <iterator>
#include <numeric>
#include "Preferences.hpp"
#include "Chrono.hpp"
#include "Demo.hpp"
#include "MiseAJourWin.hpp"
namespace bitume {
using Horloge=std::chrono::steady_clock;
using ui::Page;
static constexpr auto version="BITUME Windows x64 0.2.20 (17)";
static maj::Version versionInstallee(){
    const std::string_view s=version;
    const auto par=s.rfind('('),ferm=s.rfind(')');
    const auto deb=par!=s.npos&&par>=2?s.rfind(' ',par-2):s.npos;
    if(deb!=s.npos&&ferm!=s.npos&&par>deb+2&&ferm>par+1)
        if(auto v=maj::lireVersion(s.substr(deb+1,par-deb-2),s.substr(par+1,ferm-par-1)))return *v;
    return {};
}
static HANDLE lirePoignee(std::wstring_view s){
    if(s.empty())return nullptr;
    uintptr_t v=0;
    for(wchar_t c:s){
        if(c<L'0'||c>L'9')return nullptr;
        const auto d=uintptr_t(c-L'0');
        if(v>(~uintptr_t(0)-d)/10)return nullptr;
        v=v*10+d;
    }
    return reinterpret_cast<HANDLE>(v);
}
static double maintenant(){return std::chrono::duration<double>(Horloge::now().time_since_epoch()).count();}
// Secondes écoulées depuis la création du processus, chargement compris.
static double lancement(){
    FILETIME debut{},fin{},noyau{},utilisateur{},t{};
    GetProcessTimes(GetCurrentProcess(),&debut,&fin,&noyau,&utilisateur);
    GetSystemTimePreciseAsFileTime(&t);
    auto cent=[](const FILETIME& f){return uint64_t(f.dwHighDateTime)<<32|f.dwLowDateTime;};
    return double(cent(t)-cent(debut))*1e-7;
}
static fs::path application(){
    std::wstring nom(32768,0);nom.resize(GetModuleFileNameW(nullptr,nom.data(),DWORD(nom.size())));
    return fs::path(nom).parent_path();
}
static fs::path utilisateur(){
    PWSTR s=nullptr;
    verifierHR(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&s),"LocalAppData");
    fs::path d=fs::path(s)/"BITUME";CoTaskMemFree(s);fs::create_directories(d);return d;
}
// Lecture seule des préférences du joueur, sans créer leur dossier.
static std::string preferencesJoueur(){
    PWSTR s=nullptr;std::string texte;
    if(SUCCEEDED(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&s))){
        std::ifstream f(fs::path(s)/"BITUME"/"Preferences.ini",std::ios::binary);
        texte.assign(std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>());
    }
    CoTaskMemFree(s);return texte;
}
// Frappes réelles de l'essai --boite. SendInput alimente GetAsyncKeyState et
// WM_KEYDOWN comme le clavier. Aucun appui n'est émis hors du premier plan,
// et tout est relâché à la sortie, exception comprise.
struct Clavier {
    HWND fenetre=nullptr;
    std::array<bool,256> tenues{};
    static bool emettre(int code,bool appui){
        INPUT e{};e.type=INPUT_KEYBOARD;e.ki.wVk=WORD(code);
        e.ki.wScan=WORD(MapVirtualKeyW(UINT(code),MAPVK_VK_TO_VSC));
        e.ki.dwFlags=(appui?0:KEYEVENTF_KEYUP)|(code>=VK_PRIOR&&code<=VK_DOWN?KEYEVENTF_EXTENDEDKEY:0);
        return SendInput(1,&e,sizeof(e))==1;
    }
    bool envoyer(int code,bool appui){
        if(appui&&(!fenetre||GetForegroundWindow()!=fenetre))return false;
        if(!emettre(code,appui))return false;
        tenues[code&255]=appui;return true;
    }
    // Un processus lancé par une tâche n'obtient pas toujours le premier
    // plan. Windows l'accorde à celui qui vient de recevoir une frappe.
    void avancer(){
        emettre(VK_MENU,true);emettre(VK_MENU,false);
        SetForegroundWindow(fenetre);
    }
    void relacher(){for(int code=0;code<256;++code)if(tenues[code])envoyer(code,false);}
    ~Clavier(){relacher();}
};
struct Options {
    bool chronologie=false,logiciel=false,muet=false,fenetre=false,validation=false,parcours=false;
    // --boite : essai de la boîte, des commandes et du rapport affiché dans le jeu.
    // --donnees : préférences, records et journal dans le dossier courant,
    // pour essayer un autre build sans toucher à l'installation du joueur.
    bool boite=false,donnees=false;
    // --complet : monoplaces au maillage complet dans toutes les passes, pour
    // comparer l'image et la cadence avec les paliers allégés.
    bool complet=false;
    // --moteur node|web : hôte du moteur de simulation, pour les comparer.
    p65::Hote moteur=p65::Hote::Automatique;
    // --son brut|winmm : sortie audio imposée, pour les comparer à l'écoute.
    Son::Sortie sortieSon=Son::Sortie::Automatique;
    // --capture fichier.png : image hors écran d'une course, cadrée comme sur
    // macOS. --temps (s de pilote automatique), --abscisse et --decalage (m),
    // --lacet (cap relatif à la piste, degrés, positif à droite), --vitesse
    // (km/h), --serie (images successives à 1/60 s), --sec ou --pluie,
    // --moment, --saison, --circuit, --vue, --feu (1 à 4, voir embraser) et
    // --depuis (secondes écoulées depuis le début du feu ou l'explosion).
    // --stand (secondes de service au box, en feu avec --feu 1) et --ejecte
    // (secondes depuis l'explosion) font jouer la scène par la simulation.
    fs::path capture;
    float abscisse=-1,decalage=0,lacet=0,vitesse=0,temps=0,eau=1;
    float depuis=0,stand=-1,ejecte=-1;
    int serie=0,moment=-1,saison=-1,feu=0;
    int mesure=0,piste=0,joueurs=1,plan=0,mode=0;
    bool modeInstaller=false;
    HANDLE installer=nullptr,majPrete=nullptr;
    bool test()const{return mesure||validation||parcours||boite||!capture.empty();}
    Options(){
        int argc=0;LPWSTR* argv=CommandLineToArgvW(GetCommandLineW(),&argc);
        for(int i=1;i<argc;i++){
            std::wstring_view arg=argv[i];
            auto nombre=[&](int a,int b){return i+1<argc?std::clamp(_wtoi(argv[++i]),a,b):a;};
            auto reel=[&](float a,float b){return i+1<argc?std::clamp(float(_wtof(argv[++i])),a,b):a;};
            if(arg==L"--capture"&&i+1<argc)capture=argv[++i];
            if(arg==L"--abscisse")abscisse=reel(0,100000);
            if(arg==L"--decalage")decalage=reel(-400,400);
            if(arg==L"--lacet")lacet=reel(-180,180);
            if(arg==L"--vitesse")vitesse=reel(0,400);
            if(arg==L"--temps")temps=reel(0,2400);
            if(arg==L"--serie")serie=nombre(0,240);
            if(arg==L"--feu")feu=nombre(0,4);
            if(arg==L"--depuis")depuis=reel(0,60);
            if(arg==L"--stand")stand=reel(0,60);
            if(arg==L"--ejecte")ejecte=reel(0,60);
            if(arg==L"--sec")eau=0;
            if(arg==L"--pluie")eau=reel(0,1);
            if(arg==L"--moment")moment=nombre(0,4);
            if(arg==L"--saison")saison=nombre(0,3);
            if(arg==L"--logiciel")logiciel=true;
            if(arg==L"--muet")muet=true;
            if(arg==L"--fenetre")fenetre=true;
            if(arg==L"--parcours")parcours=true;
            if(arg==L"--validation")validation=true;
            if(arg==L"--chronologie")chronologie=true;
            if(arg==L"--boite")boite=true;
            if(arg==L"--donnees")donnees=true;
            if(arg==L"--complet")complet=true;
            if(arg==L"--moteur"&&i+1<argc){
                std::wstring_view hote=argv[++i];
                moteur=hote==L"node"?p65::Hote::Node:hote==L"web"?p65::Hote::Web:p65::Hote::Automatique;
            }
            if(arg==L"--son"&&i+1<argc){
                std::wstring_view sortie=argv[++i];
                sortieSon=sortie==L"brut"?Son::Sortie::Brut:sortie==L"winmm"?Son::Sortie::WinMM:Son::Sortie::Automatique;
            }
            if(arg==L"--mesure")mesure=nombre(1,3600);
            if(arg==L"--circuit")piste=nombre(0,8);
            if(arg==L"--joueurs")joueurs=nombre(1,4);
            if(arg==L"--mode")mode=nombre(0,3);
            if(arg==L"--vue")plan=nombre(0,7);
            if(arg==L"--installer"){modeInstaller=true;if(i+1<argc)installer=lirePoignee(argv[++i]);}
            if(arg==L"--maj-prete"&&i+1<argc)majPrete=lirePoignee(argv[++i]);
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
    Demo demo;
    bool quitter=false,replacer=false,plein=false,essai=false;
    bool montre=false;          // Direct3D a présenté sa première image
    HWND fenetre=nullptr;
    Presence presence;          // une fenêtre passée un instant devant ne suspend rien
    LPARAM souris=-1;           // dernière place du pointeur
    int avalee=0;               // touche qui a quitté la démonstration
    // Majuscule, verrouillages, touches Windows, volume et navigation ne
    // commandent rien ici : la démonstration continue. F11 (plein écran) et
    // F12 (cadence, David : « même en démo je veux voir ») agissent sans la quitter.
    static bool neutre(WPARAM k){
        return k==VK_SHIFT||k==VK_CONTROL||k==VK_MENU||k==VK_CAPITAL||k==VK_NUMLOCK||k==VK_SCROLL||
               k==VK_LWIN||k==VK_RWIN||(k>=VK_BROWSER_BACK&&k<=VK_LAUNCH_APP2)||k==VK_F11||k==VK_F12;
    }
    static LRESULT CALLBACK messages(HWND f,UINT msg,WPARAM wp,LPARAM lp){
        auto jeu=reinterpret_cast<Jeu*>(GetWindowLongPtrW(f,GWLP_USERDATA));
        if(!jeu)return DefWindowProcW(f,msg,wp,lp);
        auto& menu=jeu->ui;
        switch(msg){
            case WM_CLOSE:jeu->entrees.arreter();jeu->quitter=true;return 0;
            // Alt ou F10 seuls ouvriraient le menu de la fenêtre, qui figerait le
            // jeu jusqu'à la touche suivante. Alt+F4 passe par SC_CLOSE.
            case WM_SYSCOMMAND:if((wp&0xFFF0)==SC_KEYMENU)return 0;break;
            // Autre écran ou autre définition : reprendre ses dimensions.
            case WM_DISPLAYCHANGE:if(menu.pleinEcran)jeu->plein=false;break;
            case WM_ERASEBKGND:return 1;
            case WM_PAINT:if(!jeu->montre){jeu->annoncer();return 0;}break;
            case WM_SETFOCUS:jeu->presence.revenir();return 0;
            case WM_KILLFOCUS:
                jeu->presence.partir(maintenant());
                jeu->demo.geste(maintenant());
                jeu->entrees.arreter();return 0;
            case WM_KEYDOWN:
                if((lp&(1u<<30))&&(wp<VK_LEFT||wp>VK_DOWN))return 0;
                // La touche qui quitte la démonstration ne commande rien, même tenue.
                if(!(lp&(1u<<30)))jeu->avalee=0;
                else if(int(wp)==jeu->avalee)return 0;
                if(!neutre(wp)&&jeu->demo.geste(maintenant())){jeu->avalee=int(wp);return 0;}
                // Rapports : l'impulsion vient de l'événement, pas du relevé par image.
                if(!(lp&(1u<<30)))jeu->entrees.frappe(int(wp));
                if(!menu.salon.course&&jeu->lecture.touche(menu,int(wp)))return 0;
                if(wp=='B'&&!menu.salon.course&&menu.page==Page::Piste)jeu->replacer=true;
                else if((wp=='H'||(wp=='G'&&menu.joueurs==1))&&menu.page==Page::Piste)jeu->son.klaxon(1,menu.volume);
                else if(wp>='1'&&wp<='3'&&menu.page==Page::Piste)jeu->son.klaxon(int(wp-'0'),menu.volume);
                else menu.touche(int(wp));
                return 0;
            case WM_LBUTTONUP:ReleaseCapture();return 0;
            case WM_RBUTTONDOWN:case WM_MBUTTONDOWN:case WM_XBUTTONDOWN:
                jeu->demo.geste(maintenant());break;
            case WM_MOUSEMOVE:
                // Windows en émet aussi sans mouvement. Un vrai déplacement montre
                // une présence sur l'accueil, sans interrompre la démonstration.
                if(std::exchange(jeu->souris,lp)!=lp&&!jeu->demo.occupee())jeu->demo.geste(maintenant());
                if(jeu->demo.occupee())return 0;
                [[fallthrough]];
            case WM_LBUTTONDOWN:{
                if(msg==WM_LBUTTONDOWN&&jeu->demo.geste(maintenant()))return 0;
                if(menu.reprise){if(msg==WM_LBUTTONDOWN)jeu->lecture.touche(menu,VK_ESCAPE);return 0;}
                RECT r{};GetClientRect(f,&r);
                if(msg==WM_LBUTTONDOWN){SetCapture(f);menu.clic(GET_X_LPARAM(lp),GET_Y_LPARAM(lp),r.right,r.bottom);}
                else menu.survol(GET_X_LPARAM(lp),GET_Y_LPARAM(lp),r.right,r.bottom,wp&MK_LBUTTON);
                return 0;
            }
            case WM_SETCURSOR:
                if((menu.page==Page::Piste||jeu->demo.active)&&LOWORD(lp)==HTCLIENT){SetCursor(nullptr);return TRUE;}
                break;
            case WM_MOUSEWHEEL:
                if(jeu->demo.geste(maintenant()))return 0;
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
    // Les matières, les modèles et le moteur de simulation demandent quelques
    // secondes, davantage au tout premier lancement : montrer le titre du jeu
    // plutôt qu'un écran vide. GDI suffit, la carte graphique n'est pas prête.
    void annoncer()noexcept{
        PAINTSTRUCT zone;HDC dc=BeginPaint(fenetre,&zone);
        RECT r{};GetClientRect(fenetre,&r);
        bool fait=false;
        try{
            ui::ComPtr<ID2D1Factory> usine;ui::ComPtr<ID2D1DCRenderTarget> cible;
            const auto d=D2D1::RenderTargetProperties(D2D1_RENDER_TARGET_TYPE_SOFTWARE,
                D2D1::PixelFormat(DXGI_FORMAT_B8G8R8A8_UNORM,D2D1_ALPHA_MODE_IGNORE),96,96);
            verifierHR(D2D1CreateFactory(D2D1_FACTORY_TYPE_SINGLE_THREADED,usine.GetAddressOf()),"Titre");
            verifierHR(usine->CreateDCRenderTarget(&d,&cible),"Titre");
            verifierHR(cible->BindDC(dc,&r),"Titre");
            ui::Typographie typo;
            cible->BeginDraw();cible->Clear(ui::couleur(0x160e0a));
            {
                ui::Peintre p(cible.Get(),typo);
                p.cadreMenu(ui::Cadre(r.right,r.bottom));ui::titre(p);
                ui::attenteDemo(p,"Chargement du jeu",r.right,r.bottom);
            }
            fait=SUCCEEDED(cible->EndDraw());
        }catch(...){}
        if(!fait)FillRect(dc,&r,HBRUSH(GetStockObject(BLACK_BRUSH)));
        EndPaint(fenetre,&zone);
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
        // Peindre le titre avant de charger. Rendue visible par son style, la
        // fenêtre se croit déjà peinte sur ses dimensions d'origine.
        InvalidateRect(fenetre,nullptr,FALSE);UpdateWindow(fenetre);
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
    std::shared_ptr<maj::SystemeWindows> jouer(const Options& o,const fs::path& data,std::ostream& log,const std::string& erreurMaj){
        essai=o.test();
        if(!essai)preferences(ui,data/"Preferences.ini",false);
        const auto versionCourante=versionInstallee();
        ui.installee=versionCourante.texte()+" ("+std::to_string(versionCourante.build)+")";
        std::shared_ptr<maj::SystemeWindows> systemeMaj;
        std::unique_ptr<maj::Miseur> miseur;
        if(!essai){
            systemeMaj=std::make_shared<maj::SystemeWindows>(application());
            miseur=std::make_unique<maj::Miseur>(systemeMaj->plateforme(),versionCourante,systemeMaj);
            if(!erreurMaj.empty())miseur->echouer(erreurMaj);
        }
        if(o.fenetre)ui.pleinEcran=false;
        const bool cadre=!o.capture.empty();
        // Ouvert depuis l'archive, le programme arrive seul dans un dossier temporaire.
        for(auto dossier:{L"CSO",L"Ressources"})
            verifier(fs::is_directory(application()/dossier),"Le dossier du jeu est incomplet. Décompressez toute l’archive, "
                     "puis ouvrez BITUME.exe dans le dossier BITUME.");
        if(!o.validation&&!cadre)ouvrir();
        const double fenetreOuverte=lancement();
        // Le moteur de simulation compile seize mégaoctets de JavaScript : le
        // lancer pendant que les matières et les modèles se préparent.
        auto pret=std::async(std::launch::async,[]{
            auto s=std::make_unique<Simulation>(application()/"Ressources");
            return std::pair(std::move(s),lancement());
        });
        // Détruit avant « pret », qui attend la fin de son fil : un rendu
        // impossible s'affiche sans attendre le moteur.
        struct Abandon{~Abandon(){p65::abandon=true;}} const abandon;
        auto moteur=std::make_unique<Rendu>(application(),o.logiciel);
        auto& r=*moteur;
        const double renduPret=lancement();
        if(!r.cockpit.geste)log<<"cockpit.modele sans gant droit marqué (5,5) : geste de passage neutralisé"<<std::endl;
        r.allegement=!o.complet;
        // Triangles soumis par passe (vue, ombres, reflet, rétros), cumulés
        // sur les vues mesurées : monoplaces, puis bâti.
        std::array<std::array<uint64_t,5>,2> cumul{};
        uint64_t vuesMesurees=0;
        if(o.mesure)r.mesures.preparer(r,o.mesure,o.chronologie);
        const bool tracer=o.mesure&&o.chronologie;
        struct Trame {
            unsigned vue;
            double fin,simulation,dessin,tableau,presentation;
            int pas;
            UINT soumission;
            DXGI_FRAME_STATISTICS compte;
            bool valide;
        };
        std::vector<Trame> suivi;
        if(tracer)suivi.reserve(size_t(o.mesure+4)*120);
        auto pistes=catalogue(r.dossier);
        // La fenêtre répond pendant que le moteur finit de démarrer, et se
        // ferme si on le lui demande.
        while(pret.wait_for(std::chrono::milliseconds(10))!=std::future_status::ready){
            pomper();
            if(quitter)p65::abandon=true;
        }
        if(quitter)return nullptr;
        auto [simulation,simulationPrete]=pret.get();
        Simulation& sim=*simulation;
        if(!o.muet&&!cadre)son.ouvrir(o.sortieSon);
        // Sortie réellement ouverte et manques constatés, pour juger le son
        // d'un PC sans s'en remettre à la seule écoute.
        auto journalSon=[&]{
            if(o.muet||cadre)return;
            const auto e=son.etat();
            log<<"Son "<<e.mode<<(e.portable?", haut-parleurs de portable":"")<<", fil "<<e.priorite<<", mixeur "<<e.hzMixeur<<" Hz, débit "<<e.debit
               <<" Hz, trames "<<e.trames<<", avance "<<e.avance<<" / "<<e.tampon<<", tampons vides "<<e.famines
               <<", flux perdus "<<e.pertes<<", ouvertures "<<e.ouvertures<<std::endl;
        };
        log<<"GPU "<<fs::path(r.materiel.Description).string()<<"  PhysX "<<sim.version
           <<"  moteur "<<p65::hoteActif<<std::endl;
        log<<"Lancement : fenêtre "<<fenetreOuverte<<" s, rendu "<<renduPret<<" s, simulation "<<simulationPrete<<" s"<<std::endl;
        bool premiereImage=false,rechercheLancement=false,lancerMaj=false;
        double heurePremiere=0;
        HANDLE signalMaj=o.majPrete;
        // Conserver le décor seul. Le texte, les contrôles et les miniatures
        // restent interactifs sans relancer les cinq vues du monde par clic.
        Surface fond;
        std::vector<unsigned char> cleFond;
        int decor=-1;
        uint64_t revision=0;
        const Demo::Scene scene{sim,r,son,ui,pistes,decor,revision};
        bool retourDemo=false;      // première image de l'accueil retrouvé
        bool route=false;
        float fps=0;
        double dernier=maintenant(),reste=0,demarrage=0,compteur=dernier;
        Cadencement cadencement;
        // Windows ne compte pas la manette comme une activité : sans cette
        // demande, l'écran s'éteindrait en pleine course. En la rendant,
        // remettre à zéro le délai d'extinction, déjà écoulé peut-être.
        bool eveille=false;
        auto veiller=[&](bool conduite){
            if(!fenetre||conduite==eveille)return;
            eveille=conduite;
            if(!conduite)SetThreadExecutionState(ES_DISPLAY_REQUIRED|ES_SYSTEM_REQUIRED);
            SetThreadExecutionState(ES_CONTINUOUS|(conduite?ES_DISPLAY_REQUIRED|ES_SYSTEM_REQUIRED:0));
        };
        int pasImage=0;
        std::array<uint32_t,9> comptePas{};     // images mesurées selon leur nombre de pas
        int trames=0,etape=0;
        std::vector<double> intervalles;
        if(o.mesure)intervalles.reserve(size_t(o.mesure)*120+1);
        DXGI_FRAME_STATISTICS initial{},finale{};
        bool statistiques=false;
        auto essaiCourse=[&]{
            ui.circuit=o.piste;ui.plan=o.plan;ui.mode=o.mode;ui.joueurs=o.joueurs;
            ui.pluie=1;ui.lancer();ui.piloteAuto=true;
        };
        if(o.mesure)essaiCourse();
        if(o.parcours)demo.tournee.reste={3};
        int image=0;
        if(cadre){
            ui.circuit=o.piste;ui.plans[0]=ui.plan=o.plan;ui.mode=o.mode;ui.joueurs=1;ui.pluie=o.eau;
            if(o.moment>=0)ui.moment=o.moment;
            if(o.saison>=0)ui.saison=o.saison;
            ui.lancer();ui.piloteAuto=true;
        }
        // Cadrage imposé, comme BITUME.mm : seule la voiture du joueur est
        // déplacée, sans pas de physique. Les rivaux et l'horloge restent
        // ceux de --temps.
        auto cadrer=[&](const Circuit& piste,int k){
            auto& p=course.pilotes[0];
            const float v=o.vitesse/3.6f;
            auto borner=[&]{
                p.s=piste.ouvert?std::clamp(p.s,0.f,piste.longueur-1):std::fmod(p.s+piste.longueur,piste.longueur);
            };
            if(!k){
                if(o.abscisse>=0){p.s=o.abscisse;p.d=0;p.lacet=0;p.hauteur=0;p.tangage=0;p.roulis=0;p.debattement={};}
                if(o.lacet)p.lacet=o.lacet*.017453293f;
                p.d+=o.decalage;p.vitesse=v;borner();
                return;
            }
            p.s+=v/60;p.rotation+=v/60/.33f;course.temps+=1./60;
            borner();
        };
        double action=0,limite=0;
        struct {
            int phase=0,rapport=1,passages=0,images=0;
            double debut=0,frappe=0,limite=0;
            float avant=0,sommet=0,creux=0;
            bool vu=false;
            std::string prefs;
        } banc;
        Clavier clavier{fenetre};
        while(!quitter&&!ui.quitter){
            pomper();
            if(quitter||ui.quitter)break;
            if(presence.echue(maintenant())&&!essai&&!ui.salon.course)ui.suspendre();
            if(miseur){
                if(premiereImage&&!rechercheLancement&&maintenant()-heurePremiere>=1.){
                    rechercheLancement=true;
                    if(ui.chercherAuLancement&&!o.majPrete&&erreurMaj.empty())miseur->chercher(true);
                }
                if(std::exchange(ui.demandeMaj,false)&&miseur->agir(ui.enPause)){
                    lancerMaj=true;quitter=true;break;
                }
                if(ui.revisionMaj!=miseur->revision()){
                    ui.revisionMaj=miseur->revision();
                    ui.maj=miseur->suivi();
                }
            }
            if(fenetre&&ui.pleinEcran!=plein&&!IsIconic(fenetre))dimensionner();
            if(!essai||o.boite)entrees.lire(fenetre,ui,sim,&lecture,!demo.occupee());
            // L'accueil laissé seul lance la démonstration. Un geste, un autre
            // programme ou une fenêtre réduite y met fin.
            if(!essai||o.parcours){
                const bool seul=ui.demo&&ui.page==Page::Accueil&&!ui.salon.ouvert&&
                                !IsIconic(fenetre)&&GetForegroundWindow()==fenetre;
                if(!seul||entrees.activite)demo.geste(maintenant());
                if(demo.sortie){
                    demo.quitter(scene);retourDemo=true;
                    SetCursor(LoadCursorW(nullptr,IDC_ARROW));dernier=maintenant();
                }else if(demo.chargement){
                    const double debut=maintenant();
                    SetCursor(nullptr);demo.lancer(scene);cadencement.reprendre();dernier=maintenant();
                    log<<"Démo "<<demo.piste(scene).id<<" prête en "<<int(1000*(dernier-debut)+.5)<<" ms"<<std::endl;
                }else if(seul)demo.patienter(maintenant());
            }
            bool reduite=false;
            int w=1920,h=1200;
            if(fenetre){
                RECT rect{};GetClientRect(fenetre,&rect);w=rect.right;h=rect.bottom;
                reduite=!w||!h||IsIconic(fenetre);
                if(reduite&&!ui.salon.ouvert){veiller(false);son.taire();Sleep(40);dernier=maintenant();continue;}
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
                    case 11:nom="Attente";ui.retourAccueil();demo.compte=3;break;
                    case 12:
                        nom="Annonce";demo.compte=0;
                        ui.maj.etape=maj::Etape::Disponible;ui.maj.version={{0,9,0},99};ui.maj.octets=36214784;
                        for(auto note:{"Première nouveauté de la version, sur une ligne","Deuxième nouveauté",
                                       "Une nouveauté de quatre-vingt-dix caractères, la plus longue que la liste puisse contenir"})
                            ui.maj.notes.push_back(note);
                        ++ui.revisionMaj;break;
                    case 13:nom="MiseAJour";ui.ouvrirMaj();break;
                    // Démonstration : vingt secondes d'un circuit, quinze de la Route,
                    // dont le chrono ne part qu'après neuf secondes de départ lancé.
                    case 14:case 15:{
                        const bool sansFin=etape==16;
                        ui.maj={};ui.retourAccueil();
                        nom=sansFin?"DemoRoute":"Demo";ui.pluie=0;
                        demo.tournee.reste={sansFin?regie::routeSansFin:5};demo.lancer(scene,7);
                        for(int i=0;i<(sansFin?900:1200);++i)demo.derouler(scene,1/60.);
                        verifier(demo.active&&!demo.chargement&&demo.course.temps>3&&demo.realisateur.coupes>2&&
                                 ui.page==Page::Accueil&&(sansFin||demo.course.participants==12),"Démonstration");
                        log<<"Démo "<<demo.piste(scene).id<<", "<<demo.realisateur.coupes<<" changements de plan, "
                           <<demo.realisateur.legende()<<", "<<demo.course.temps<<" s de course"<<std::endl;
                        break;
                    }
                    default:
                        if(demo.active){demo.quitter(scene);verifier(!demo.occupee()&&sim.graine==42,"Sortie de la démonstration");}
                        if(etape>16+int(pistes.size()))return nullptr;
                        ui.retourAccueil();ui.circuit=etape-17;ui.ouvrir(Page::Garage);
                        nom=pistes[ui.circuit].id.c_str();ui.pluie=0;
                        break;
                }
            }
            if(!essai)reseau(sim);
            if(ui.depart){
                const double debutDepart=maintenant();
                if(ui.suite){++ui.manche;ui.circuit=ui.pisteManche(ui.manche);ui.suite=false;}
                ui.depart=false;route=ui.mode==3;sim.niveau=ui.realisme;sim.difficulte=ui.difficulte;
                // Une capture part feux éteints, comme --temps sur macOS.
                sim.pneusDepart=ui.gommes;sim.feux=ui.mode<2&&!cadre;
                sim.vent=ui.vent;sim.saison=ui.saison;sim.manuelle=!ui.boiteAuto;sim.aide=ui.aide;
                if(route)sim.demarrerRoute(course,42,ui.pluie);
                else sim.depart(course,pistes.at(ui.circuit),ui.participants,ui.tours,ui.pluie,ui.joueurs);
                const double departPret=maintenant();
                chrono.depart(course,route?sim.pisteRoute():pistes[ui.circuit],sim,ui.mode==2,data);
                sim.apresPas={};
                lecture.effacer(ui);
                if(!route)sim.apresPas=[&](const Course& c){
                    if(ui.mode==2)chrono.noter(c,sim,ui.piloteAuto);
                    lecture.noter(c,sim.pluie);
                    float glisse=std::max({sim.sonPiste.derive,sim.sonPiste.patinage,sim.sonPiste.blocage});
                    r.traces.noter(pistes[ui.circuit],c,glisse,ui.pluie);
                    r.gerbes.noter(pistes[ui.circuit],r.decor.abords,c,ui.pluie,niveauGerbes(ui.profilImage()),0,
                                   tombeNeige(int(r.teinteArbre.w),ui.saison));
                    r.feux.noter(pistes[ui.circuit],c);
                    r.feux.eclaterPoint(sim.scene.flashPos,sim.scene.flashRayon,sim.scene.flashNum);
                };
                // Charger le circuit d'une capture avant ses pas de simulation :
                // circuit() efface les traces de gomme notées pendant --temps.
                if(cadre&&!route&&decor!=ui.circuit){r.circuit(pistes[ui.circuit]);decor=ui.circuit;}
                r.traces={};r.gerbes.effacer();r.feux.effacer();r.effacerScene();reste=0;cadencement.reprendre();
                if(o.validation||o.mesure)sim.pas(course,{},1200,true);
                if(cadre&&o.temps>0)sim.pas(course,{},int(o.temps*120+.5f),true);
                // Le tableau d'une capture est celui du joueur, pas de la démonstration.
                if(cadre)ui.piloteAuto=false;
                dernier=maintenant();
                log<<"Départ "<<ui.mode<<" circuit "<<ui.circuit<<" joueurs "<<ui.joueurs
                   <<" pluie "<<ui.pluie<<" s "<<course.pilotes[0].s
                   <<" boîte "<<(ui.boiteAuto?"automatique":"manuelle")<<(ui.piloteAuto?", pilote automatique":"")
                   <<", simulation prête en "<<int(1000*(departPret-debutDepart)+.5)<<" ms"<<std::endl;
            }
            const bool accueil=ui.accueil(),actif=ui.page==Page::Piste;
            veiller(actif&&!reduite);
            double instant=maintenant(),dt=std::clamp(instant-dernier,0.,.25);dernier=instant;
            if(ui.pneusDemandes>=0){sim.demanderPneus(ui.pneusDemandes,ui.piloteStand);ui.pneusDemandes=-2;}
            if(replacer){if(actif)sim.replacer(course);replacer=false;}
            for(int j=0;j<4;j++)if(entrees.demandeReplacer[j]&&actif)sim.replacer(course,j);
            if(entrees.demandeKlaxon&&actif)son.klaxon(1,ui.volume);
            if(actif&&cadre)ui.telemetrie(sim);
            const double balayage=fenetre?r.balayage():0;
            const int attente=balayages(ui.cadence,balayage>0?1/balayage:60);
            // La relecture défile elle aussi par durées entières d'affichage.
            const bool defile=actif||ui.lecture||demo.active;
            if(!defile)cadencement.reprendre();
            const double duree=defile?cadencement.avancer(dt,attente*balayage):dt;
            lecture.avancer(ui,duree);
            if(demo.active&&!o.validation)demo.derouler(scene,duree);
            if(std::exchange(ui.passerExplosion,false)&&actif&&!sim.salon.course&&explosionFinale(course,ui.joueurs))
                course.fini=ui.attenteClassement=true;
            if(actif&&!cadre){
                sim.pluie=ui.pluie;sim.aide=ui.aide;sim.niveau=ui.realisme;sim.manuelle=!ui.boiteAuto;
                reste+=duree*120;
                int n=int(reste+1e-6);reste-=n;
                if(sim.salon.course){n=pasCommuns(n,sim.pasSalon(),sim.pasEffectues>0);ui.piloteAuto=false;}
                pasImage=n;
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
            double apresSim=tracer?maintenant():0.;
            if(reduite){son.taire();Sleep(8);continue;}
            int selection=accueil?(ui.page==Page::Accueil||ui.page==Page::Parcours||ui.page==Page::Coupe?0:ui.circuit):
                route?-1:ui.circuit;
            const auto& piste=selection<0?sim.pisteRoute():pistes.at(selection);
            if(cadre&&actif&&(o.stand>=0||o.ejecte>=0)){
                if(image)course.temps+=1./60;
                else if(o.stand>=0)sim.standCapture(course,o.stand,o.feu>0);
                else sim.ejecteCapture(course,o.ejecte);
                r.feux.noter(piste,course);
                // Un retour de flamme de l'avance rapide est déjà passé.
                r.feux.flashVu=sim.scene.flashNum;
                ui.telemetrie(sim);
            }else if(cadre&&actif&&(image||o.abscisse>=0||o.decalage||o.lacet||o.vitesse||o.feu)){
                cadrer(piste,image);
                const bool neige=tombeNeige(int(r.teinteArbre.w),ui.saison);
                if(!image)r.gerbes.amorcerVoiture(piste,r.decor.abords,course,0,ui.pluie,niveauGerbes(ui.profilImage()),neige);
                else r.gerbes.noter(piste,r.decor.abords,course,ui.pluie,niveauGerbes(ui.profilImage()),0,neige);
                if(image)r.feux.noter(piste,course);
                else embraser(r.feux,piste,course,0,o.feu,o.depuis);
            }
            configurer(ui,r);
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
            const bool reutiliser=accueil&&!demo.active&&cle==cleFond&&fond.texture;
            // Au retour de la démonstration, l'image gardée de l'accueil paraît
            // d'abord, son décor se recharge derrière elle.
            const bool differer=std::exchange(retourDemo,false)&&reutiliser;
            if(!demo.active&&!differer&&(selection!=decor||(selection<0&&revision!=sim.revisionRoute))){
                const double debutDecor=maintenant();
                r.circuit(piste,selection<0?&sim.mondeRoute():nullptr);decor=selection;revision=sim.revisionRoute;
                dernier=maintenant();
                if(selection>=0)log<<"Décor "<<piste.id<<" chargé en "<<int(1000*(dernier-debutDecor)+.5)<<" ms"<<std::endl;
            }
            son.moteurs=ui.volumeMoteurs;son.effets=ui.volumeEffets;son.aigus=ui.aigus;son.dedans=ui.plans[0]==0;
            son.musique(ui.page==Page::Accueil&&!demo.active,actif&&route?ui.station:0);
            if(demo.active)demo.emettre(scene);
            else{
                const auto flash=flashAudio(piste,course.pilotes[0],sim.scene);
                son.emettre(course,ui.pluie,actif,ui.volume,route||piste.ouvert?0:piste.longueur,&sim.sonPiste,&flash);
            }
            if(actif&&route){
                r.traces.noter(piste,course,sim.sonPiste.derive,ui.pluie);
                r.gerbes.noter(piste,r.decor.abords,course,ui.pluie,niveauGerbes(ui.profilImage()),0,
                               tombeNeige(int(r.teinteArbre.w),ui.saison));
                r.feux.noter(piste,course);
                r.feux.eclaterPoint(sim.scene.flashPos,sim.scene.flashRayon,sim.scene.flashNum);
            }
            ui.record=chrono.record;
            // Fraction de pas que l'image doit encore à l'écran. Nulle à 60 et 120 Hz.
            const double du=actif&&!cadre&&reste>1e-4?reste/120:0;
            Course affichee=course;prolonger(affichee,piste.longueur,piste.ouvert,du);
            r.avecFantome=actif&&ui.mode==2&&ui.fantome&&chrono.chercher(affichee,r.fantome);
            const int joueurs=accueil?1:sim.joueurs;
            const int nx=joueurs>2||(joueurs==2&&ui.vertical)?2:1,ny=(joueurs+nx-1)/nx;
            const int hauteurs[]={0,720,1080,1440,h};
            float echelle=std::min(1.f,float(hauteurs[ui.definition])/h);
            r.dimensions(std::max(1,int(w*echelle/nx)),std::max(1,int(h*echelle/ny)));
            if(reutiliser)r.ctx->CopyResource(r.affichage.texture.Get(),fond.texture.Get());
            if(!accueil&&fond.texture){fond={};cleFond.clear();}
            if(joueurs==3){float noir[4]={};r.ctx->ClearRenderTargetView(r.affichage.couleur.Get(),noir);}
            // La pluie, le vent et la faune vivent aussi sous les feux de départ.
            const double horloge=accueil?0:sim.attenteDepart;
            if(demo.active)demo.dessiner(scene,w,h);
            else if(!reutiliser){
                if(ui.reprise){
                    Course etat=lecture.course(affichee);
                    const float eauR=lecture.pluie(ui.pluie);
                    const bool neige=tombeNeige(int(r.teinteArbre.w),ui.saison);
                    const float dt=float(etat.temps)-r.gerbes.temps();
                    if(std::abs(dt)>.15f){
                        r.gerbes.effacer();
                        for(int i=0;i<etat.participants;++i)
                            r.gerbes.amorcerVoiture(piste,r.decor.abords,etat,i,eauR,niveauGerbes(r.profil),neige);
                    }else if(dt>=Gerbes::pas*.995f){
                        r.gerbes.noter(piste,r.decor.abords,etat,eauR,niveauGerbes(r.profil),0,neige);
                    }
                    r.feux.noter(piste,etat);
                }
                for(int j=0;j<joueurs;j++){
                Course etat=lecture.course(affichee);
                if(accueil){
                    etat={};auto& p=etat.pilotes[0];bool foret=piste.id=="forets-du-pacifique";
                    p.s=foret?1642.f:std::min(piste.longueur*.39f,650.f);p.d=foret?3.4f:0.f;p.gomme=ui.gomme;
                }else if(j)std::swap(etat.pilotes[0],etat.pilotes[j]);
                float l=float(w)/nx,hv=float(h)/ny;
                const int plan=accueil?2:cameraEpave(ui.plans[size_t(j)],etat.pilotes[0]);
                // Seule la relecture (historique sans table de scène) la coupe.
                r.sceneAnimee=!accueil&&!ui.reprise?&sim.scene:nullptr;
                r.dessiner(piste,etat,plan,float(etat.temps+horloge),lecture.pluie(ui.pluie),j,
                    {(j%nx)*l,(j/nx)*hv,l,hv,0,1},ui.page==Page::Parcours);
                if(!intervalles.empty()){
                    ++vuesMesurees;
                    for(int k=0;k<5;++k){cumul[0][k]+=r.chargeAutos[k];cumul[1][k]+=r.chargeBati.triangles[k];}
                }
            }
            }
            if(accueil&&!reutiliser&&!demo.active){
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
            double apresDessin=tracer?maintenant():0.;
            auto cible=r.interface2D.Get();
            cible->BeginDraw();
            if(demo.active)ui.filmer(cible,w,h,demo.piste(scene),demo.course,demo.habillage(scene),fps);
            else{
                ui.annonceDemo=demo.annonce();
                ui.dessiner(cible,w,h,pistes,lecture.course(course),fps);
            }
            HRESULT hr=cible->EndDraw();
            if(hr==D2DERR_RECREATE_TARGET){ui.liberer();r.creerInterface();continue;}
            verifierHR(hr,"Interface");
            if(nom){r.capturer(fs::path(nom)+=L".png");log<<nom<<" OK"<<std::endl;continue;}
            if(cadre){
                verifier(actif,"Course terminée pendant --temps : capture impossible");
                auto fichier=o.capture;
                if(o.serie){
                    char numero[16];std::snprintf(numero,sizeof(numero),"-%02d.png",image);
                    fichier.replace_extension();fichier+=numero;
                }
                r.capturer(fichier);
                log<<fichier.filename().string()<<" circuit "<<ui.circuit<<" s "<<course.pilotes[0].s<<" d "<<course.pilotes[0].d
                   <<" temps "<<course.temps<<" pluie "<<ui.pluie<<std::endl;
                if(++image>=std::max(1,o.serie))quitter=true;
                continue;
            }
            if(o.parcours&&maintenant()>=action){
                // Faire passer les actions du parcours de contrôle par la vraie
                // fenêtre et le même traitement clavier que pendant le jeu.
                auto touche=[&](int code){PostMessageW(fenetre,WM_KEYDOWN,code,0);};
                action=maintenant()+.45;
                switch(etape++){
                    // L'accueil laissé seul, puis la touche qui en sort : le menu ne
                    // doit pas la recevoir.
                    case 0:
                        verifier(ui.page==Page::Accueil,"Accueil");
                        limite=action+60;clavier.avancer();break;
                    case 1:
                        if(!demo.active||demo.realisateur.temps()<2){
                            const bool devant=GetForegroundWindow()==fenetre;
                            verifier(maintenant()<limite||!devant,"Démonstration absente de l'accueil");
                            if(maintenant()<limite){if(!devant)clavier.avancer();--etape;}
                            else log<<"Démonstration non vérifiée : fenêtre absente du premier plan"<<std::endl;
                            break;
                        }
                        verifier(demo.course.participants==12&&ui.page==Page::Accueil,"Démonstration de l'accueil");
                        r.capturer("Demonstration.png");touche(VK_RETURN);break;
                    case 2:
                        verifier(!demo.occupee()&&ui.page==Page::Accueil,"Retour de la démonstration");
                        touche(VK_RETURN);break;
                    case 3:
                        verifier(ui.page==Page::Parcours,"Choix du circuit");
                        touche(VK_RIGHT);break;
                    case 4:
                        verifier(ui.circuit==1,"Flèche de sélection");touche(VK_LEFT);touche('M');touche('D');touche(VK_F9);
                        action+=10;limite=action+110;break;
                    case 5:
                        // Le rendu logiciel dessine peu d'images : laisser la voiture partir.
                        if(actif&&course.pilotes[0].vitesse<=3&&maintenant()<limite){--etape;break;}
                        verifier(actif&&ui.pluie==1&&ui.circuit==0&&course.pilotes[0].vitesse>3,"Conduite sous la pluie");
                        r.capturer("Conduite.png");touche('V');break;
                    case 6:
                        verifier(ui.plans[0]==1,"Caméra");touche('P');break;
                    case 7:
                        verifier(ui.pause(),"Pause");touche('L');break;
                    case 8:
                        verifier(ui.reprise,"Reprise");touche(VK_ESCAPE);touche('P');break;
                    default:
                        verifier(actif&&!ui.reprise,"Retour en course");
                        log<<"Accueil, démonstration, circuit aller et retour, cockpit, rétros "<<r.glaces[0].gauche.w
                           <<" px, caméra, pause, reprise et retour en piste OK, "<<course.pilotes[0].vitesse*3.6<<" km/h"<<std::endl;
                        quitter=true;
                }
                log<<"Étape "<<etape<<" page "<<int(ui.page)<<" t "<<course.temps<<std::endl;
            }
            if(o.boite){
                // Boîte, commandes et rapport affiché vérifiés dans le jeu, par de
                // vraies frappes. Le HUD de cette image vient d'être peint avec
                // la même Course, et les captures le contiennent.
                const auto& p=course.pilotes[0];
                const double t=maintenant();
                const float kmh=std::abs(p.vitesse)*3.6f;
                auto boiteJoueur=[](const std::string& s){
                    auto i=s.find("boiteAuto=");
                    return s.empty()?std::string("fichier absent"):i==std::string::npos?std::string("clé absente"):
                           s.substr(i,s.find_first_of("\r\n",i)-i);
                };
                auto partir=[&](bool automatique){
                    ui.mode=2;ui.circuit=o.piste;ui.joueurs=1;ui.pluie=0;ui.plans[0]=ui.plan=o.plan;
                    ui.boiteAuto=automatique;ui.piloteAuto=false;ui.lancer();
                    banc.rapport=1;banc.passages=0;banc.debut=banc.frappe=0;banc.avant=banc.sommet=banc.creux=0;
                };
                if(banc.debut&&actif&&p.rapport!=banc.rapport){
                    log<<(ui.boiteAuto?"auto":"manuelle")<<" t "<<t-banc.debut<<" s  rapport "<<banc.rapport<<" > "<<p.rapport
                       <<" à "<<kmh<<" km/h, régime "<<banc.avant<<" tr/min, coupure "<<p.coupure<<" s, geste "
                       <<p.passage<<std::endl;
                    if(p.rapport>banc.rapport){banc.sommet=banc.avant;banc.creux=p.regime;}
                    banc.rapport=p.rapport;++banc.passages;
                }
                if(banc.sommet)banc.creux=std::min(banc.creux,p.regime);
                banc.avant=p.regime;
                // Main droite à mi-geste, rapport affiché compris.
                if(banc.debut&&actif&&p.rapport==3&&p.passage>.42f&&p.passage<.58f&&!banc.vu){
                    r.capturer(ui.boiteAuto?"Boite-auto-3.png":"Boite-manuelle-3.png");banc.vu=true;
                }
                switch(banc.phase){
                    case 0:
                        if(!banc.limite){
                            verifier(r.cockpit.geste,"cockpit.modele sans gant droit marqué (5,5)");
                            verifier(o.piste!=1&&o.piste!=8,"--boite demande un départ en ligne droite : circuits 0 et 2 à 7");
                            banc.limite=t+10;banc.prefs=preferencesJoueur();
                            log<<"Préférences du joueur : "<<boiteJoueur(banc.prefs)<<std::endl;
                        }
                        if(GetForegroundWindow()!=fenetre){
                            verifier(t<banc.limite,"Fenêtre absente du premier plan, aucune touche envoyée");
                            clavier.avancer();break;
                        }
                        verifier(ui.page==Page::Accueil,"Accueil");
                        log<<"Boîte automatique, chrono, circuit "<<o.piste<<", gaz par la touche Haut"<<std::endl;
                        partir(true);banc.phase=1;break;
                    case 1:case 2:
                        if(!actif||ui.depart)break;
                        if(!banc.debut){
                            verifier(clavier.envoyer(VK_UP,true),"Touche Haut refusée");
                            banc.debut=t;banc.vu=false;break;
                        }
                        if(t-banc.debut>.5&&t-banc.debut<.6)
                            verifier(entrees.commandes[0].gaz==1&&sim.sonPiste.gaz>.9f,"Gaz absent de la simulation");
                        if(banc.phase==1){
                            if(p.rapport>=3&&!banc.frappe)banc.frappe=t;
                            if(banc.frappe&&t-banc.frappe>.6){
                                verifier(banc.passages>=2&&banc.sommet-banc.creux>1000,"Régime sans chute après la montée automatique");
                                verifier(banc.vu,"Geste de passage jamais vu à mi-course en boîte automatique");
                                log<<"Boîte automatique OK : rapport "<<p.rapport<<" à "<<kmh<<" km/h, régime "
                                   <<banc.sommet<<" > "<<banc.creux<<" tr/min"<<std::endl;
                                clavier.envoyer(VK_UP,false);
                                log<<"Boîte manuelle, aucun rapport demandé pendant 4 s"<<std::endl;
                                partir(false);banc.phase=2;break;
                            }
                            verifier(t-banc.debut<12,"Boîte automatique : troisième rapport non atteint en 12 s");
                        }else if(t-banc.debut>=4){
                            verifier(p.rapport==1&&!banc.passages&&kmh>80&&kmh<104&&p.regime>12500,
                                     "Boîte manuelle : la première devait rester au rupteur");
                            log<<"Sans appui : rapport 1 à "<<kmh<<" km/h, "<<p.regime<<" tr/min"<<std::endl;
                            r.capturer("Boite-manuelle-1.png");
                            banc.phase=3;banc.frappe=0;
                        }
                        break;
                    case 3:case 4:case 5:case 6:{
                        // E, E puis A tenus 50 ms, puis un E plus bref qu'une image.
                        constexpr int touches[]={'E','E','A','E'},attendus[]={2,3,2,3};
                        const int k=banc.phase-3;
                        if(!banc.frappe){
                            verifier(clavier.envoyer(touches[k],true),"Touche de rapport refusée");
                            if(k==3)clavier.envoyer(touches[k],false);
                            banc.frappe=t;banc.images=0;banc.passages=0;break;
                        }
                        ++banc.images;
                        if(clavier.tenues[touches[k]]&&t-banc.frappe>=.05)clavier.envoyer(touches[k],false);
                        if(p.rapport==attendus[k]&&banc.passages==1){
                            banc.passages=2;
                            log<<"Touche "<<char(touches[k])<<(k==3?" brève":"")<<" : rapport "<<p.rapport<<" après "<<banc.images
                               <<" images, "<<1000*(t-banc.frappe)<<" ms"<<std::endl;
                        }
                        if(t-banc.frappe<.6)break;   // la coupure de 0,08 s et le geste de 0,36 s sont finis
                        verifier(banc.passages==2&&p.rapport==attendus[k],
                                 k==3?"Frappe brève perdue":"Touche de rapport sans effet");
                        banc.phase++;banc.frappe=0;break;
                    }
                    default:
                        clavier.relacher();
                        verifier(preferencesJoueur()==banc.prefs,"Préférences du joueur modifiées par l'essai");
                        log<<"Boîte automatique, boîte manuelle au clavier (E, A), frappe brève, geste et rapport affiché OK ;"
                             " préférences du joueur inchangées"<<std::endl;
                        quitter=true;
                }
            }
            double avantPresent=tracer?maintenant():0.;
            r.presenter(attente);montre=true;
            double t=maintenant();trames++;
            if(!premiereImage){
                premiereImage=true;heurePremiere=t;
                log<<"Première image "<<lancement()<<" s"<<std::endl;
                if(signalMaj){
                    SetEvent(signalMaj);CloseHandle(signalMaj);signalMaj=nullptr;
                    if(miseur)miseur->annoncerInstallation();
                }
            }
            if(t-compteur>=.5){fps=float(trames/(t-compteur));trames=0;compteur=t;}
            if(o.mesure){
                if(tracer){
                    Trame trame{r.mesures.numero,t,apresSim-instant,apresDessin-apresSim,
                                avantPresent-apresDessin,t-avantPresent,pasImage,0,{},false};
                    trame.valide=SUCCEEDED(r.chaine->GetLastPresentCount(&trame.soumission))&&
                                 SUCCEEDED(r.chaine->GetFrameStatistics(&trame.compte));
                    suivi.push_back(trame);
                }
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
                ++comptePas[size_t(std::clamp(pasImage,0,8))];
                if(t-intervalles.front()>=o.mesure){
                    bool ok=SUCCEEDED(r.chaine->GetFrameStatistics(&finale))&&statistiques;
                    double duree=t-intervalles.front();
                    for(size_t i=intervalles.size()-1;i>0;--i)intervalles[i]=1000*(intervalles[i]-intervalles[i-1]);
                    intervalles.erase(intervalles.begin());std::sort(intervalles.begin(),intervalles.end());
                    log<<intervalles.size()<<" images / "<<duree<<" s = "<<intervalles.size()/duree
                       <<" i/s, médiane "<<intervalles[intervalles.size()/2]<<" ms, P95 "
                       <<intervalles[size_t(.95*intervalles.size())]<<" ms, max "<<intervalles.back()<<" ms"<<std::endl;
                    log<<"Images de plus de 25 ms "<<std::count_if(intervalles.begin(),intervalles.end(),[](double ms){return ms>25;})<<std::endl;
                    log<<"Pas de simulation par image :";
                    for(size_t k=0;k<comptePas.size();++k)if(comptePas[k])log<<" "<<k<<(k==8?"+":"")<<" pas "<<comptePas[k];
                    log<<" ; balayage "<<1000*r.balayage()<<" ms, "<<attente<<" par image"<<std::endl;
                    if(ok)log<<"DXGI "<<finale.PresentCount-initial.PresentCount<<" présentations pour "
                       <<finale.PresentRefreshCount-initial.PresentRefreshCount<<" rafraîchissements"<<std::endl;
                    log<<"Temps de course "<<course.temps<<" s, vitesse "<<course.pilotes[0].vitesse*3.6
                       <<" km/h, abscisse "<<course.pilotes[0].s<<" m"<<std::endl;
                    if(tracer){
                        // Différer les écritures jusqu’à la fin du parcours.
                        // Présentations du compositeur et retours CPU de Present
                        // sont deux séries distinctes, même en mode synchrone.
                        std::ofstream f(data/"Images.csv"),g(data/"GPU.csv");
                        f<<"vue,depuis_debut_ms,intervalle_ms,simulation_ms,scene_ms,interface_ms,present_ms,soumis,affiche,rafraichissement,valide,pas\n";
                        f.precision(11);
                        double avant=demarrage;
                        for(auto& a:suivi){
                            f<<a.vue<<","<<1000*(a.fin-demarrage)<<","<<1000*(a.fin-avant)<<","
                             <<a.simulation*1000<<","<<a.dessin*1000<<","<<a.tableau*1000<<","
                             <<a.presentation*1000<<","<<a.soumission<<","<<a.compte.PresentCount<<","
                             <<a.compte.PresentRefreshCount<<","<<a.valide<<","<<a.pas<<"\n";
                            avant=a.fin;
                        }
                        r.mesures.chronologieGPU(g);
                        f.flush();g.flush();
                        verifier(f.good()&&g.good(),"Écriture de la chronologie");
                    }
                    r.mesures.rapport(log);
                    for(int g=0;g<2&&vuesMesurees;++g){
                        auto moyenne=[&](int k){return cumul[g][k]/vuesMesurees;};
                        log<<(g?"Triangles du bâti par image":"Triangles des monoplaces par image")<<" : vue "<<moyenne(0)
                           <<", ombres "<<moyenne(1)<<", reflet "<<moyenne(2)<<", rétroviseurs "<<moyenne(3)+moyenne(4)<<std::endl;
                    }
                    if(o.complet)log<<"Monoplaces sans allègement (--complet)"<<std::endl;
                    journalSon();
                    quitter=true;
                }
            }else if((accueil||ui.pause())&&!ui.lecture&&!demo.active)Sleep(12);
        }
        if(!essai){journalSon();preferences(ui,data/"Preferences.ini",true);}
        ui.liberer();
        return lancerMaj?systemeMaj:nullptr;
    }
};
}
int WINAPI wWinMain(HINSTANCE,HINSTANCE,LPWSTR,int){
    using namespace bitume;
    Options options;
    if(options.modeInstaller)return maj::installer(options.installer);
    std::string erreurMaj;
    if(!options.test()&&!options.majPrete&&!maj::reprendre(erreurMaj))return 0;
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    CoInitializeEx(nullptr,COINIT_MULTITHREADED);
    int resultat=0;
    std::ofstream log;
    std::shared_ptr<maj::SystemeWindows> installerMaj;
    try{
        fs::path data=options.test()||options.donnees?fs::current_path():utilisateur();
        log.open(data/(options.mesure?"Mesure.txt":options.validation?"Validation.txt":options.parcours?"Parcours.txt":
                       options.boite?"BoiteJeu.txt":!options.capture.empty()?"Capture.txt":"Session.txt"));
        log<<version<<std::endl;
        p65::hoteDemande=options.moteur;
#ifdef BITUME_MOTEUR_WEB
        // Profil du moteur Web à côté des préférences, ou dans le dossier d'essai.
        p65::web::Service::instance().dossier(data/"WebView2");
#endif
        {
            auto jeu=std::make_unique<Jeu>();
            installerMaj=jeu->jouer(options,data,log,erreurMaj);
        }
        log<<"Fin normale"<<std::endl;
    }catch(const std::exception& e){
        log<<"Erreur "<<e.what()<<std::endl;resultat=1;
        if(!options.test()){
            // La pile d'une erreur JavaScript peut dépasser ce texte. Un octet
            // donne au plus une case : la dernière garde son zéro.
            wchar_t texte[1024]={};const std::string_view message=e.what();
            MultiByteToWideChar(CP_UTF8,0,message.data(),int(std::min<size_t>(message.size(),1023)),texte,1023);
            MessageBoxW(nullptr,texte,L"BITUME",MB_ICONERROR);
        }
    }
    log.close();
    if(installerMaj&&!installerMaj->installer()){
        MessageBoxW(nullptr,L"Impossible de lancer l’installation de la mise à jour.\n"
                    L"Téléchargez la nouvelle version sur bitume.estrasse.fr.",L"BITUME",MB_ICONERROR);
    }
    CoUninitialize();return resultat;
}
