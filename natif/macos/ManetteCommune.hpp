#pragma once
// Manette commune à macOS et Windows : synthèse des vibrations (exacte sur
// src/vibrations.js), liaisons réglables par joueur (src/commandes-manette.js),
// capture interactive et répétition de navigation dans les menus.
#include "Types.hpp"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <string>

namespace bitume::manette {

inline constexpr double tau=6.28318530717958647692;
inline constexpr float seuilVibration=.018f;
inline constexpr double intervalleVibration=.031;

// Indices canoniques des 17 boutons et 4 axes (standard Web / XInput / GCExtendedGamepad).
enum Bouton : int {
    BtnA=0, BtnB=1, BtnX=2, BtnY=3,
    BtnLB=4, BtnRB=5, BtnLT=6, BtnRT=7,
    BtnView=8, BtnMenu=9, BtnL3=10, BtnR3=11,
    BtnHaut=12, BtnBas=13, BtnGauche=14, BtnDroite=15,
    BtnHome=16, NbBoutons=17
};
enum Axe : int {
    AxeGX=0, AxeGY=1, AxeDX=2, AxeDY=3, NbAxes=4
};
enum class ActionConduite : int {
    Gaz=0, Frein=1, Gauche=2, Droite=3,
    Derive=4, RapportHaut=5, RapportBas=6,
    Vue=7, Replacer=8, Klaxon=9, Nombre=10
};
inline constexpr int nbActions=int(ActionConduite::Nombre);

inline const char* nomAction(ActionConduite a){
    switch(a){
        case ActionConduite::Gaz:return "Accélérer";
        case ActionConduite::Frein:return "Freiner";
        case ActionConduite::Gauche:return "Tourner à gauche";
        case ActionConduite::Droite:return "Tourner à droite";
        case ActionConduite::Derive:return "Dérive";
        case ActionConduite::RapportHaut:return "Rapport supérieur";
        case ActionConduite::RapportBas:return "Rapport inférieur";
        case ActionConduite::Vue:return "Changer de caméra";
        case ActionConduite::Replacer:return "Replacer en piste";
        case ActionConduite::Klaxon:return "Klaxon";
        default:return "Action";
    }
}

inline bool boutonReserve(int i){return i==BtnB||i==BtnMenu||i==BtnHome;}

struct EtatBrut {
    bool connectee=false;
    std::array<float,NbBoutons> boutons{}; // 0..1 (BtnLT et BtnRT analogiques)
    std::array<float,NbAxes> axes{};       // -1..+1 (AxeGX: +droite, AxeGY: +bas)
};

struct Liaison {
    enum class Type : uint8_t { Aucune=0, Bouton=1, Axe=2 };
    Type type=Type::Aucune;
    int index=0;
    int sens=1; // -1 ou +1 pour un axe
    bool operator==(const Liaison&)const=default;

    static Liaison bouton(int i){
        if(i<0||i>=NbBoutons||boutonReserve(i))return {};
        return {Type::Bouton,i,1};
    }
    static Liaison axe(int i,int s){
        if(i<0||i>=NbAxes||(s!=-1&&s!=1))return {};
        return {Type::Axe,i,s};
    }
    bool valide()const{
        if(type==Type::Bouton)return index>=0&&index<NbBoutons&&!boutonReserve(index);
        if(type==Type::Axe)return index>=0&&index<NbAxes&&(sens==-1||sens==1);
        return false;
    }
    int encoder()const{
        if(type==Type::Bouton&&valide())return 1+index;
        if(type==Type::Axe&&valide())return 100+index*2+(sens>0?1:0);
        return 0;
    }
    static Liaison decoder(int code){
        if(code>=1&&code<=NbBoutons)return bouton(code-1);
        if(code>=100&&code<100+NbAxes*2)return axe((code-100)/2,(code-100)%2?1:-1);
        return {};
    }
    std::string nom()const{
        if(type==Type::Bouton){
            static constexpr const char* noms[NbBoutons]={
                "A","B","X","Y","LB","RB","LT","RT","View","Menu","L3","R3",
                "Croix ↑","Croix ↓","Croix ←","Croix →","Système"
            };
            return index>=0&&index<NbBoutons?noms[index]:"—";
        }
        if(type==Type::Axe){
            static constexpr const char* noms[NbAxes][2]={
                {"Stick G ←","Stick G →"},{"Stick G ↑","Stick G ↓"},
                {"Stick D ←","Stick D →"},{"Stick D ↑","Stick D ↓"}
            };
            return index>=0&&index<NbAxes?noms[index][sens>0?1:0]:"—";
        }
        return "—";
    }
};

struct LectureConduite {
    Commandes commandes{};
    bool derive=false,rapportHaut=false,rapportBas=false,vue=false,replacer=false,klaxon=false;
    bool analogique=false;
};

struct Profil {
    std::array<Liaison,nbActions> liaisons{};

    static Profil defaut(){
        Profil p;
        p.liaisons[int(ActionConduite::Gaz)]=Liaison::bouton(BtnRT);
        p.liaisons[int(ActionConduite::Frein)]=Liaison::bouton(BtnLT);
        p.liaisons[int(ActionConduite::Gauche)]=Liaison::axe(AxeGX,-1);
        p.liaisons[int(ActionConduite::Droite)]=Liaison::axe(AxeGX,1);
        p.liaisons[int(ActionConduite::Derive)]=Liaison::bouton(BtnL3);
        p.liaisons[int(ActionConduite::RapportHaut)]=Liaison::bouton(BtnRB);
        p.liaisons[int(ActionConduite::RapportBas)]=Liaison::bouton(BtnLB);
        p.liaisons[int(ActionConduite::Vue)]=Liaison::bouton(BtnX);
        p.liaisons[int(ActionConduite::Replacer)]=Liaison::bouton(BtnView);
        p.liaisons[int(ActionConduite::Klaxon)]=Liaison::bouton(BtnA);
        return p;
    }
    void reinitialiser(){*this=defaut();}
    bool affecter(ActionConduite action,Liaison l){
        int idx=int(action);
        if(idx<0||idx>=nbActions||!l.valide())return false;
        for(auto& autre:liaisons)if(autre==l)autre={};
        liaisons[idx]=l;
        return true;
    }
    void effacer(ActionConduite action){
        int idx=int(action);
        if(idx>=0&&idx<nbActions)liaisons[idx]={};
    }
    static float valeurLiaison(const EtatBrut& brut,const Liaison& l,float zoneMorte,bool pedale){
        if(!brut.connectee||!l.valide())return 0.f;
        if(l.type==Liaison::Type::Bouton){
            float v=brut.boutons[l.index];
            if(!std::isfinite(v))return 0.f;
            if(pedale&&v<=.06f)return 0.f;
            return std::clamp(v,0.f,1.f);
        }
        float v=brut.axes[l.index];
        if(!std::isfinite(v))return 0.f;
        float u=std::clamp(v*float(l.sens),0.f,1.f);
        float z=pedale?.06f:std::clamp(zoneMorte,0.f,.4f);
        if(u<=z)return 0.f;
        return std::clamp((u-z)/(1.f-z),0.f,1.f);
    }
    LectureConduite lire(const EtatBrut& brut,const EtatBrut* precedent,float zoneMorte)const{
        LectureConduite out{};
        if(!brut.connectee)return out;
        auto lireVal=[&](ActionConduite a,bool pedale){
            return valeurLiaison(brut,liaisons[int(a)],zoneMorte,pedale);
        };
        auto front=[&](ActionConduite a){
            float cur=valeurLiaison(brut,liaisons[int(a)],.25f,false);
            if(cur<=.5f)return false;
            if(!precedent||!precedent->connectee)return false;
            return valeurLiaison(*precedent,liaisons[int(a)],.25f,false)<=.5f;
        };
        out.commandes.gaz=lireVal(ActionConduite::Gaz,true);
        out.commandes.frein=lireVal(ActionConduite::Frein,true);
        float g=lireVal(ActionConduite::Gauche,false);
        float d=lireVal(ActionConduite::Droite,false);
        float dir=d-g;
        // Progressivité douce au centre (identique à Manette.hpp / Entrees.hpp).
        float a=std::abs(dir);
        out.commandes.direction=a>0.f?std::copysign(a*(.75f+.25f*a*a),dir):0.f;
        out.analogique=liaisons[int(ActionConduite::Gauche)].type==Liaison::Type::Axe||
                       liaisons[int(ActionConduite::Droite)].type==Liaison::Type::Axe;
        out.derive=lireVal(ActionConduite::Derive,false)>.5f;
        out.rapportHaut=front(ActionConduite::RapportHaut);
        out.rapportBas=front(ActionConduite::RapportBas);
        out.vue=front(ActionConduite::Vue);
        out.replacer=front(ActionConduite::Replacer);
        out.klaxon=front(ActionConduite::Klaxon);
        return out;
    }
};

struct Capture {
    bool active=false,pret=false,annulee=false,terminee=false;
    int joueur=0;
    ActionConduite action=ActionConduite::Gaz;
    Liaison resultat{};
    int neutres=0;
    bool annulationTenue=false;

    static bool annulation(const EtatBrut& b){
        return b.connectee&&(b.boutons[BtnB]>.5f||b.boutons[BtnMenu]>.5f);
    }
    void demarrer(int j,ActionConduite a,const EtatBrut& brut){
        active=true;pret=false;annulee=false;terminee=false;
        joueur=j;action=a;resultat={};neutres=0;
        annulationTenue=annulation(brut);
    }
    void annuler(){active=false;annulee=true;terminee=false;}
    // Retourne vrai quand la capture vient de se terminer ou d'être annulée.
    bool avancer(const EtatBrut& brut){
        if(!active)return false;
        if(!brut.connectee){pret=false;neutres=0;return false;}
        bool ret=annulation(brut);
        if(ret&&!annulationTenue){active=false;annulee=true;return true;}
        annulationTenue=ret;
        if(!pret){
            bool neutre=true;
            for(int i=0;i<NbBoutons;i++)if(brut.boutons[i]>.25f)neutre=false;
            for(int i=0;i<NbAxes;i++)if(std::abs(brut.axes[i])>.25f)neutre=false;
            neutres=neutre?neutres+1:0;
            pret=neutres>=2;
            return false;
        }
        for(int i=0;i<NbBoutons;i++){
            if(!boutonReserve(i)&&brut.boutons[i]>.55f){
                resultat=Liaison::bouton(i);active=false;terminee=true;return true;
            }
        }
        for(int i=0;i<NbAxes;i++){
            if(std::abs(brut.axes[i])>=.6f){
                resultat=Liaison::axe(i,brut.axes[i]<0?-1:1);active=false;terminee=true;return true;
            }
        }
        return false;
    }
};

// Répétition directionnelle et hystérésis pour la navigation dans les menus
// (identique à src/navigation-menu.js : 360 ms de délai, 95 ms de répétition).
struct RepetitionMenu {
    static constexpr double delai=.36,cadence=.095;
    int direction=0; // 0=repos, 1=haut, 2=bas, 3=gauche, 4=droite
    double prochain=0,dernierTemps=-1;
    bool bloque=false;

    void reinitialiser(){direction=0;prochain=0;dernierTemps=-1;bloque=false;}
    int avancer(const EtatBrut& brut,const EtatBrut* prec,double t){
        if(!brut.connectee){reinitialiser();return 0;}
        auto tenu=[&](int i){return brut.boutons[i]>.5f;};
        auto front=[&](int i){return tenu(i)&&(!prec||!prec->connectee||prec->boutons[i]<=.5f);};
        int dFront=front(BtnHaut)?1:front(BtnBas)?2:front(BtnGauche)?3:front(BtnDroite)?4:0;
        int d=dFront;
        if(!d){
            int x=int(tenu(BtnDroite))-int(tenu(BtnGauche));
            int y=int(tenu(BtnBas))-int(tenu(BtnHaut));
            if(x||y||tenu(BtnHaut)||tenu(BtnBas)||tenu(BtnGauche)||tenu(BtnDroite)){
                d=y?(y<0?1:2):x?(x<0?3:4):0;
            }else{
                float ax=brut.axes[AxeGX],ay=brut.axes[AxeGY];
                if(std::max(std::abs(ax),std::abs(ay))>=.55f)
                    d=std::abs(ay)>=std::abs(ax)?(ay<0?1:2):(ax<0?3:4);
                else if((direction==1&&ay<-.35f)||(direction==2&&ay>.35f)||
                        (direction==3&&ax<-.35f)||(direction==4&&ax>.35f))
                    d=direction;
            }
        }
        if(dernierTemps<0||t<dernierTemps||t-dernierTemps>.8){
            direction=0;prochain=0;bloque=d&&!dFront;
        }
        dernierTemps=t;
        if(!d){direction=0;prochain=0;bloque=false;return 0;}
        if(bloque&&!dFront){direction=d;return 0;}
        if(dFront||d!=direction){
            direction=d;prochain=t+delai;bloque=false;return d;
        }
        if(t>=prochain){prochain=t+cadence;return d;}
        return 0;
    }
};

// Synthèse des vibrations, portage exact des formules et intensités de src/vibrations.js.
struct EntreeVibration {
    float vitesse=0,regime=0,ralenti=3000,maxUtile=12500,gaz=0;
    bool auSol=true,herbe=false,vibreur=false;
    float patinage=0,blocage=0,glisseAr=0,glisseAv=0;
    bool deriveActif=false;
    float deriveNiveau=0,deriveFenetre=0;
    float force=.5f;
    bool rapport=false,atterrissage=false,casse=false;
    float chocForce=0; // > 0 lorsqu'un événement choc/contact survient
};

struct SortieVibration {
    float faible=0,fort=0,gachetteG=0,gachetteD=0;
    bool active()const{return faible>0||fort>0||gachetteG>0||gachetteD>0;}
    std::pair<float,float> doubleMoteur()const{
        return {fort,std::max({faible,.36f*gachetteG,.36f*gachetteD})};
    }
};

struct SyntheseVibrations {
    static constexpr size_t maxImpacts=16;
    struct Impact { double niveau=0,constante=1; };
    double moteur=0,grain=0,grainFin=0,bord=0,aide=0,derive=0;
    int dernierNiveau=-1;
    std::array<Impact,maxImpacts> impacts{};
    size_t nbImpacts=0;
    double envFort=0,rapport=0,envDerive=0,envTic=0;

    static double unite(double x){return std::isfinite(x)?std::clamp(x,0.,1.):0.;}
    static double phase(double p,double hz,double dt){
        double v=std::fmod(p+hz*dt,1.);
        return v<0?v+1.:v;
    }
    static double onde(double p){return (1.+std::sin(p*tau))*.5;}
    static float intensite(double x,double gain){
        float v=float(unite(x*gain));
        return v>=seuilVibration?v:0.f;
    }
    void ajouterImpact(double niveau,double duree){
        if(niveau<=0||duree<=0)return;
        double constante=duree*.44;
        if(nbImpacts<maxImpacts){impacts[nbImpacts++]={niveau,constante};return;}
        size_t minIdx=0;
        for(size_t i=1;i<maxImpacts;i++)if(impacts[i].niveau<impacts[minIdx].niveau)minIdx=i;
        if(niveau>impacts[minIdx].niveau)impacts[minIdx]={niveau,constante};
    }
    void reinitialiser(){*this={};}

    SortieVibration calculer(const EntreeVibration& e,double dt){
        const double pas=std::isfinite(dt)?std::clamp(dt,0.,.25):0.;
        const double gain=unite(e.force);
        const double volume=gain<=.5?2.*gain:1.+(gain-.5)*1.15;
        const double vitesse=std::abs(std::isfinite(e.vitesse)?double(e.vitesse):0.);
        const double charge=unite(e.gaz);
        const double plage=double(e.maxUtile)-double(e.ralenti);
        const double r=plage>0.?unite((double(e.regime)-double(e.ralenti))/plage):0.;

        moteur=phase(moteur,3.+7.*r,pas);
        const double battement=onde(moteur);
        const double m=std::sqrt(r)*(.55+.45*charge);
        double fort=m*(.10+.053*battement);
        double faible=m*r*(.038+.065*battement);
        double gauche=0.,droite=0.;
        if(r>.97)droite=battement*.10*charge;

        const bool actifSol=e.auSol&&vitesse>.3;
        if(actifSol){
            grain=phase(grain,std::min(6.3,vitesse*.21),pas);
            grainFin=phase(grainFin,std::min(11.7,vitesse*.39),pas);
            const double texture=.22+.48*onde(grain)+.30*onde(grainFin);
            const double roulement=std::sqrt(unite(vitesse/56.));
            const double g=roulement*texture*(e.herbe?.15:.064);
            faible=std::max(faible,g);
            if(e.herbe)fort=std::max(fort,g*.72);
            if(e.vibreur){
                bord=phase(bord,std::min(12.,vitesse/3.6),pas);
                const double dent=.5+.5*std::tanh(2.2*std::sin(tau*bord));
                const double b=std::min(1.,vitesse/6.)*(.052+.235*dent);
                faible=std::max(faible*.55,b*.65);
                fort=std::max(fort*.55,b);
            }
        }

        aide=phase(aide,8.,pas);
        const double pulse=.38+.62*onde(aide);
        if(e.auSol){
            gauche=unite(e.blocage)*(.11+.12*pulse);
            droite=std::max(droite,unite(e.patinage)*(.11+.12*pulse));
            faible=std::max(faible,std::max(unite(e.glisseAr),unite(e.glisseAv))*pulse*.064);
        }
        if(e.deriveActif){
            const int n=int(std::lround(3.*unite(double(e.deriveNiveau)/3.)));
            const double precedent=derive;
            derive=phase(derive,2.+2.*n,pas);
            if(derive<precedent)envDerive=.075+.010*n;
            if(dernierNiveau>=0&&n>dernierNiveau)envTic=.12;
            dernierNiveau=n;
        }
        fort=std::max(fort,envTic);
        faible=std::max(faible,envDerive);
        if(e.deriveFenetre>0.f){
            faible=std::max(faible,.085*pulse);
            fort=std::max(fort,.053*pulse);
        }
        envDerive*=std::exp(-pas/.025);
        envTic*=std::exp(-pas/.033);

        size_t restants=0;
        double sommeImpacts=0.,maxImpact=0.;
        for(size_t i=0;i<nbImpacts;i++){
            auto& c=impacts[i];
            c.niveau*=std::exp(-pas/c.constante);
            if(c.niveau<=2.220446049250313e-16)continue;
            impacts[restants++]=c;
            sommeImpacts+=c.niveau;
            maxImpact=std::max(maxImpact,c.niveau);
        }
        nbImpacts=restants;

        if(e.rapport)rapport=.105;
        if(e.chocForce>0.f){
            const double niveau=std::sqrt(unite((double(e.chocForce)-2.)/28.));
            ajouterImpact(niveau*.61,.060+.095*niveau);
        }
        if(e.casse)ajouterImpact(.55,.13);
        if(e.atterrissage)ajouterImpact(.31,.088);

        size_t retenus=restants;
        for(size_t i=restants;i<nbImpacts;i++){
            auto& c=impacts[i];
            if(c.niveau<=2.220446049250313e-16)continue;
            impacts[retenus++]=c;
            sommeImpacts+=c.niveau;
            maxImpact=std::max(maxImpact,c.niveau);
        }
        nbImpacts=retenus;
        envFort=maxImpact;

        const double boite=std::min(1.,rapport/.065);
        const double apresChoc=1.-unite(sommeImpacts/.27);
        const double fond=(1.-boite*.76)*apresChoc;
        fort=nbImpacts?envFort:std::max(fort*(1.-boite*.76),.055*boite);
        faible=std::max(faible*fond,.32*boite*boite*apresChoc);
        gauche*=fond;
        droite=std::max(droite*fond,.19*boite*boite*apresChoc);
        rapport=std::max(0.,rapport-pas);

        return {intensite(faible,volume),intensite(fort,volume),
                intensite(gauche,volume),intensite(droite,volume)};
    }
};

// Télémétrie transmise par la trame PhysX (18 doubles par pilote local, jusqu'à 4).
struct TelemetrieVibration {
    float gaz=0,ralenti=3000,maxUtile=12500;
    bool auSol=true,herbe=false,vibreur=false;
    float patinage=0,blocage=0,glisseAr=0,glisseAv=0;
    bool deriveActif=false;
    float deriveNiveau=0,deriveFenetre=0,chocForce=0;
    uint64_t chocNum=0,atterrissageNum=0,casseNum=0,rapportNum=0;

    static TelemetrieVibration lire(const double* v){
        TelemetrieVibration t;
        t.gaz=float(v[0]);t.ralenti=float(v[1]);t.maxUtile=float(v[2]);
        t.auSol=v[3]>.5;t.herbe=v[4]>.5;t.vibreur=v[5]>.5;
        t.patinage=float(v[6]);t.blocage=float(v[7]);
        t.glisseAr=float(v[8]);t.glisseAv=float(v[9]);
        t.deriveActif=v[10]>.5;t.deriveNiveau=float(v[11]);t.deriveFenetre=float(v[12]);
        t.chocForce=float(v[13]);
        t.chocNum=uint64_t(v[14]);t.atterrissageNum=uint64_t(v[15]);
        t.casseNum=uint64_t(v[16]);t.rapportNum=uint64_t(v[17]);
        return t;
    }
};

// Suit les compteurs d'événements entre deux pas de synthèse pour n'émettre chaque choc qu'une fois.
struct SuiviVibration {
    bool initialise=false;
    uint64_t chocNum=0,atterrissageNum=0,casseNum=0,rapportNum=0;

    void reinitialiser(){initialise=false;chocNum=atterrissageNum=casseNum=rapportNum=0;}
    EntreeVibration preparer(float vitesse,float regime,const TelemetrieVibration& tv,float force){
        EntreeVibration e;
        e.vitesse=vitesse;e.regime=regime;
        e.ralenti=tv.ralenti>0?tv.ralenti:3000.f;
        e.maxUtile=tv.maxUtile>e.ralenti?tv.maxUtile:12500.f;
        e.gaz=tv.gaz;e.auSol=tv.auSol;e.herbe=tv.herbe;e.vibreur=tv.vibreur;
        e.patinage=tv.patinage;e.blocage=tv.blocage;
        e.glisseAr=tv.glisseAr;e.glisseAv=tv.glisseAv;
        e.deriveActif=tv.deriveActif;e.deriveNiveau=tv.deriveNiveau;e.deriveFenetre=tv.deriveFenetre;
        e.force=force;
        if(initialise){
            if(tv.chocNum!=chocNum)e.chocForce=tv.chocForce;
            e.atterrissage=tv.atterrissageNum!=atterrissageNum;
            e.casse=tv.casseNum!=casseNum;
            e.rapport=tv.rapportNum!=rapportNum;
        }
        initialise=true;
        chocNum=tv.chocNum;atterrissageNum=tv.atterrissageNum;
        casseNum=tv.casseNum;rapportNum=tv.rapportNum;
        return e;
    }
};

} // namespace bitume::manette
