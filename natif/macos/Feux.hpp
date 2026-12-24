#pragma once
#include "Gerbes.hpp"

namespace bitume {
// Instance GPU partagée par Metal et Direct3D 11 (64 octets).
// p.w : demi-largeur, axe.w : demi-longueur ; axe : direction ou normale du sol.
// forme : genre, âge normalisé, graine, roulis.
// teinte : opacité, chaleur, clarté de la fumée, hauteur au-dessus du sol.
struct GrainFeu {
    V4 p,axe,forme,teinte;
};
static_assert(sizeof(GrainFeu)==64);

// En qualité sobre, une bouffée de fumée sur deux.
inline constexpr int niveauFeux(const ProfilImage& p){return p.qualite<=0?0:1;}

// Annonce du tableau de bord, la même sur Mac et sous Windows.
struct AlerteFeu {
    int etat=0;          // 0 rien, 1 à surveiller, 2 en feu, 3 a sauté
    bool grave=false;
    const char* titre="";
    const char* consigne="";
};
inline AlerteFeu alerteFeu(const Pilote& p,float sante,bool service,bool route,bool stands,bool finale){
    if(p.epave==1)return {3,true,route?"EXPLOSION":"EXPLOSION   ·   ABANDON",
        finale?"Entrée   Voir les résultats":"Votre course s’arrête ici"};
    if(p.epave==2)return {3,true,"EXPLOSION","Retour en piste avec une voiture neuve"};
    if(p.feu>0)return {2,true,"EN FEU",service?"Les mécaniciens éteignent le feu":
        route?"Arrêtez-vous à la station avant l’explosion":
        stands?"Rejoignez le stand avant l’explosion":"La voiture va exploser"};
    if(service||p.arrive)return {};
    if(p.fumee>0)return {1,false,"MOTEUR TROP CHAUD","Levez le pied avant qu’il prenne feu"};
    if(sante<.35f&&sante>=0)return {1,false,"VOITURE TRÈS ABÎMÉE",
        route?"Arrêtez-vous à la prochaine station":
        stands?"Passez au stand : au prochain gros choc, elle brûle":"Au prochain gros choc, elle brûle"};
    return {};
}

// Drapeau de course : la simulation bride la voiture, le pilote doit savoir pourquoi.
struct AlerteDrapeau {
    int etat=0;          // 0 rien, 1 jaune, 2 voiture de sécurité, 3 piste libre, 4 bleu
    uint32_t couleur=0;
    const char* titre="";
    const char* consigne="";
};
inline AlerteDrapeau alerteDrapeau(const Course& c,const Pilote& p,int joueur){
    if(p.arrive||p.epave)return {};
    if(c.drapeau==1)return {1,0xffd21f,"DRAPEAU JAUNE","Danger : 110 km/h maximum, ne doublez pas"};
    if(c.drapeau==2)return {2,0xffd21f,"VOITURE DE SÉCURITÉ","Danger : 90 km/h maximum, ne doublez pas"};
    if(c.bleus[size_t(joueur)])return {4,0x3a9be8,"DRAPEAU BLEU"," vous prend un tour, laissez passer"};
    if(c.drapeau==3)return {3,0x4cc26a,"DRAPEAU VERT","Piste libre, la course reprend"};
    return {};
}

// Plus aucun pilote local en course, dont un au moins dans une épave.
inline bool explosionFinale(const Course& c,int joueurs){
    bool epave=false;
    for(int j=0;j<joueurs;j++){
        if(!c.pilotes[size_t(j)].arrive)return false;
        epave|=c.pilotes[size_t(j)].epave==1;
    }
    return epave;
}
// Du poste de pilotage, du nez ou de l'arceau, on ne verrait rien de sa propre
// explosion, ni de l'incendie qui fait sortir le pilote au stand : l'image passe
// à la poursuite haute.
inline int cameraEpave(int plan,const Pilote& p){
    return (p.epave||p.piloteDehors)&&(plan==0||plan==3||plan==4||plan==6)?5:plan;
}

// Voitures en feu et explosions, communes à macOS et Windows. Les flammes sont
// une fonction du seul temps, comme dans src/feu-moteur.js : mêmes foyers, une
// langue de plus à chaque palier du feu, couchées par le vent de la course. La
// fumée, les braises, la boule de feu et les éclats suivent un calcul
// déterministe à 30 Hz, indépendant de la présentation, comme Gerbes.hpp.
struct Feux {
    enum Genre {Fumee,Langue,Braise,Boule,Lueur,Onde,Eclair,Eclat};
    static constexpr int maxFumees=208,maxBoules=72,maxBraises=168,maxEclats=40,maxExplosions=4;
    static constexpr int langues=6,languesEpave=5,maxTotal=640;
    static constexpr float pas=1.f/30.f;
    struct Particule {
        V p{},v{},n{0,1,0};     // n et sol : plan de la chaussée sous la voiture
        float sol=0,age=0,vie=1,taille0=0,taille1=0;
        float opacite=0,chaleur=0,clarte=0,roulis=0,tour=0,graine=0;
        bool actif=false;
        float hauteur()const{return simd_dot(p,n)-sol;}
    };
    struct Explosion {
        V p{},v{},n{0,1,0};
        float sol=0,age=0,graine=0;
        bool actif=false;
    };
    template<size_t N> struct Reserve {
        std::array<Particule,N> grains{};
        size_t suivant=0;
        // Une place libre, sinon celle de la particule la plus avancée.
        Particule& prendre(){
            size_t choix=suivant;
            float avance=-1;
            for(size_t k=0;k<N;++k){
                const size_t i=(suivant+k)%N;
                if(!grains[i].actif){choix=i;break;}
                const float a=grains[i].age/std::max(.05f,grains[i].vie);
                if(a>avance){avance=a;choix=i;}
            }
            suivant=(choix+1)%N;
            grains[choix]=Particule{};
            grains[choix].actif=true;
            return grains[choix];
        }
        int actives()const{int n=0;for(const auto& g:grains)n+=g.actif;return n;}
        void vider(){for(auto& g:grains)g.actif=false;suivant=0;}
    };
    Reserve<maxFumees> fumees;
    Reserve<maxBoules> boules;
    Reserve<maxBraises> braises;
    Reserve<maxEclats> eclats;
    std::array<Explosion,maxExplosions> explosions{};
    // Explosions déjà vues de chaque voiture ; -1 : à relever sans rien montrer.
    std::array<int,12> vues=inconnues();
    uint32_t flashVu=0;
    std::array<float,12> dette{},detteBraises{};
    float dernier=-1.f;
    Hasard alea{0x51f0a3c7u};

    static constexpr std::array<int,12> inconnues(){
        std::array<int,12> v{};
        for(auto& x:v)x=-1;
        return v;
    }
    void effacer(){
        fumees.vider();boules.vider();braises.vider();eclats.vider();
        for(auto& e:explosions)e.actif=false;
        vues=inconnues();flashVu=0;dette={};detteBraises={};
        dernier=-1.f;alea={0x51f0a3c7u};
    }
    float temps()const{return dernier;}
    int actives()const{return fumees.actives()+boules.actives()+braises.actives()+eclats.actives();}
    static float doux(float a,float b,float x){
        const float t=std::clamp((x-a)/(b-a),0.f,1.f);
        return t*t*(3.f-2.f*t);
    }
    // Chaussée sous la voiture, sans son attitude ni son rebond.
    static Cadre chaussee(const Circuit& c,const Pilote& p){
        auto r=repere(positionPiste(c,p.s),axe(positionPiste(c,p.s+.65f))-axe(positionPiste(c,p.s-.65f)));
        r.p+=p.d*r.d;
        return r;
    }
    void poser(Particule& g,const Cadre& route){g.n=route.h;g.sol=simd_dot(route.p,route.h);}

    template<class R> static void vivre(R& r,float h){
        for(auto& g:r.grains)if(g.actif&&(g.age+=h)>=g.vie)g.actif=false;
    }
    static void rebondir(Particule& g,float garde,float rebond,float glisse){
        const float bas=g.hauteur()-garde;
        if(bas>=0)return;
        g.p-=bas*g.n;
        const float chute=simd_dot(g.v,g.n);
        if(chute<0){g.v-=(1.f+rebond)*chute*g.n;g.v*=glisse;g.tour*=.45f;}
    }
    void vieillir(float h){
        vivre(fumees,h);vivre(boules,h);vivre(braises,h);vivre(eclats,h);
        // La fumée perd l'élan de la voiture, puis monte et dérive.
        const float air=std::exp(-1.5f*h),ascension=1.f-std::exp(-1.1f*h);
        for(auto& g:fumees.grains){
            if(!g.actif)continue;
            g.p+=g.v*h;g.roulis+=g.tour*h;
            g.v.x=.7f+(g.v.x-.7f)*air;g.v.z=.35f+(g.v.z-.35f)*air;
            g.v.y+=((2.5f-1.2f*g.age/g.vie)-g.v.y)*ascension;
            rebondir(g,.12f,0.f,1.f);
        }
        const float souffle=std::exp(-3.2f*h);
        for(auto& g:boules.grains){
            if(!g.actif)continue;
            g.p+=g.v*h;g.roulis+=g.tour*h;
            g.v*=souffle;g.v.y+=5.2f*h;
            rebondir(g,.25f,0.f,1.f);
        }
        const float freinB=std::exp(-.9f*h);
        for(auto& g:braises.grains){
            if(!g.actif)continue;
            g.p+=g.v*h;g.v*=freinB;
            // Une braise légère flotte, une étincelle retombe.
            g.v.y-=(g.clarte>.5f?9.81f:1.6f)*h;
            rebondir(g,.02f,.38f,.62f);
        }
        const float freinE=std::exp(-.22f*h);
        for(auto& g:eclats.grains){
            if(!g.actif)continue;
            g.p+=g.v*h;g.roulis+=g.tour*h;
            g.v*=freinE;g.v.y-=9.81f*h;
            rebondir(g,.03f,.30f,.58f);
        }
        for(auto& e:explosions){
            if(!e.actif)continue;
            if((e.age+=h)>=2.4f){e.actif=false;continue;}
            e.p+=e.v*h;e.v*=souffle;
        }
    }
    // Point de la caisse dans le monde : x vers l'avant, y en haut, z à droite.
    static V caisse(const Cadre& f,float x,float y,float z){return f.p+f.a*x+f.h*y+f.d*z;}

    void entretenir(const Circuit& c,const Pilote& p,int i,float h){
        if(vues[size_t(i)]!=p.explosions){
            const bool saute=vues[size_t(i)]>=0&&p.explosions>vues[size_t(i)];
            vues[size_t(i)]=p.explosions;
            if(saute)eclater(c,p,i);
        }
        if(p.absente()||p.civil||p.fumee<=0.f){dette[size_t(i)]=detteBraises[size_t(i)]=0;return;}
        const Cadre f=Gerbes::pose(c,p),route=chaussee(c,p);
        const V vel=f.a*p.vitesse;
        const bool brule=p.feu>0,epave=p.epave!=0;
        // Lancée, la voiture sème une traînée plus serrée.
        const float allure=std::min(1.f,std::abs(p.vitesse)/45.f);
        const float cadence=(brule?10.f+9.f*p.feu+(epave?4.f:0.f):4.f+9.f*p.fumee)+9.f*allure;
        dette[size_t(i)]+=cadence*h;
        for(;dette[size_t(i)]>=1.f;dette[size_t(i)]-=1.f){
            const float a=alea(),b=alea(),r=alea(),e=alea(),q=alea();
            auto& g=fumees.prendre();
            poser(g,route);
            g.p=caisse(f,-.72f-.62f*a,.80f+.22f*b,(r-.5f)*.55f)-vel*(h*q);
            // Aspirée d'abord dans le sillage, la fumée ne lâche la voiture
            // lancée qu'après quelques dixièmes.
            const float porte=.34f+.16f*e+.42f*allure;
            g.v=vel*porte+f.d*((alea()-.5f)*1.1f)+V{0,1.5f+1.5f*alea(),0};
            g.graine=alea();g.roulis=6.2831853f*alea();g.tour=(alea()-.5f)*1.3f;
            if(brule){
                g.vie=1.9f+1.7f*b;
                g.taille0=.24f+.20f*r;g.taille1=(1.35f+1.15f*a)*(.62f+.38f*p.feu)*(epave?1.25f:1.f);
                g.opacite=.50f+.30f*p.feu;g.chaleur=.85f*p.feu;g.clarte=.014f+.018f*e;
            }else{
                // Moteur trop chaud : un filet clair qui s'épaissit.
                g.vie=.9f+.9f*b;
                g.taille0=.10f+.10f*r;g.taille1=(.45f+.55f*a)*(.5f+.5f*p.fumee);
                g.opacite=.26f+.40f*p.fumee;g.chaleur=0.f;g.clarte=.30f+.12f*e;
            }
        }
        if(p.feu<=1.f/3)return;
        detteBraises[size_t(i)]+=(6.f+13.f*(p.feu-1.f/3))*h;
        for(;detteBraises[size_t(i)]>=1.f;detteBraises[size_t(i)]-=1.f){
            const float a=alea(),b=alea(),r=alea();
            auto& g=braises.prendre();
            poser(g,route);
            g.p=caisse(f,-.65f-.65f*a,.75f+.3f*b,(r-.5f)*.5f);
            g.v=vel*.42f+f.d*((alea()-.5f)*2.4f)+V{0,2.2f+2.4f*alea(),0};
            g.vie=.55f+.75f*alea();g.taille0=.010f+.008f*alea();
            g.opacite=.95f;g.chaleur=1.f;g.graine=alea();
        }
    }
    V eventail(const Cadre& r,float bas){
        const float angle=6.2831853f*alea(),haut=bas+(1.f-bas)*alea(),large=std::sqrt(std::max(0.f,1.f-haut*haut));
        return r.a*(large*std::cos(angle))+r.d*(large*std::sin(angle))+r.h*haut;
    }
    void eclaterSphere(const V& centre,const V& vel,const Cadre& r,float echelle,float graine){
        Explosion* e=&explosions[0];
        for(auto& x:explosions){
            if(!x.actif){e=&x;break;}
            if(x.age>e->age)e=&x;
        }
        *e=Explosion{centre,vel*.55f,r.h,simd_dot(r.p,r.h),0.f,graine,true};
        for(int k=0;k<34;++k){
            auto& g=boules.prendre();
            poser(g,r);
            const float a=alea(),b=alea(),q=alea();
            const bool colonne=k%4==0;
            const V dir=eventail(r,colonne?.55f:-.05f);
            g.p=centre+dir*(echelle*(.25f+.35f*a));
            g.v=vel*(.40f+.25f*b)+dir*(echelle*(colonne?6.f+6.f*a:3.5f+8.5f*a));
            g.vie=.80f+.85f*q;g.taille0=echelle*(.42f+.42f*b);g.taille1=echelle*(1.25f+1.35f*a);
            g.opacite=.96f;g.chaleur=1.f;g.clarte=.014f+.012f*q;
            g.graine=alea();g.roulis=6.2831853f*alea();g.tour=(alea()-.5f)*2.2f;
        }
        for(int k=0;k<14;++k){
            auto& g=fumees.prendre();
            poser(g,r);
            const float a=alea(),b=alea();
            const V dir=eventail(r,.10f);
            g.p=centre+dir*(echelle*(.5f+1.1f*a));
            g.v=vel*.35f+dir*(echelle*(2.f+4.5f*b))+V{0,1.4f,0};
            g.vie=2.6f+2.1f*a;g.taille0=echelle*(.75f+.55f*b);g.taille1=echelle*(2.1f+1.5f*a);
            g.opacite=.78f;g.chaleur=.55f;g.clarte=.013f+.016f*b;
            g.graine=alea();g.roulis=6.2831853f*alea();g.tour=(alea()-.5f)*.9f;
        }
        for(int k=0;k<76;++k){
            auto& g=braises.prendre();
            poser(g,r);
            const V dir=eventail(r,.04f);
            const float a=alea();
            g.p=centre+dir*(echelle*.3f);
            g.v=vel*.50f+dir*(echelle*(6.f+19.f*a*a+2.f*alea()));
            g.vie=.45f+1.35f*alea();g.taille0=.012f+.014f*alea();
            g.opacite=1.f;g.chaleur=1.f;g.clarte=1.f;g.graine=alea();
        }
        for(int k=0;k<20;++k){
            auto& g=eclats.prendre();
            poser(g,r);
            const V dir=eventail(r,.18f);
            const float a=alea();
            g.p=centre+dir*(echelle*(.3f+.5f*a));
            g.v=vel*.55f+dir*(echelle*(4.f+9.f*a))+r.h*(echelle*(1.5f+2.5f*alea()));
            g.vie=3.6f+2.8f*alea();g.taille0=.05f+.13f*alea()*alea();g.taille1=g.taille0*(.45f+.5f*alea());
            g.opacite=1.f;g.chaleur=1.f;g.clarte=.012f+.05f*alea();
            g.graine=alea();g.roulis=6.2831853f*alea();g.tour=(alea()-.5f)*26.f;
        }
    }
    // La voiture saute : boule de feu, onde de choc, étincelles, éclats de
    // carrosserie, puis la colonne de fumée du brasier.
    void eclater(const Circuit& c,const Pilote& p,int i){
        const Cadre f=Gerbes::pose(c,p),r=chaussee(c,p);
        eclaterSphere(f.p+f.h*.55f,f.a*p.vitesse,r,1.f,float(i)*.083f+.5f*alea());
    }
    // Retour de flamme aux stands (scene.js) : déclenché une fois par numéro.
    bool eclaterPoint(const V& centre,float rayon,uint32_t numero){
        if(!numero||numero==flashVu)return false;
        flashVu=numero;
        if(!std::isfinite(centre.x)||!std::isfinite(centre.y)||!std::isfinite(centre.z)||!(rayon>0.f))return false;
        const Cadre r{centre-V{0,.55f,0},V{1,0,0},V{0,1,0},V{0,0,1}};
        eclaterSphere(centre,V{},r,std::clamp(rayon/2.2f,.25f,3.f),float(numero%997u)*.001f);
        return true;
    }
    // Avance jusqu'à course.temps, au pas de 1/30 s. Après un saut dans le temps
    // (relecture, reprise), les foyers en cours retrouvent leur panache.
    void noter(const Circuit& c,const Course& course){
        const float t=float(course.temps);
        const int n=std::clamp(course.participants,0,12);
        if(dernier<0.f||t<dernier-.001f||t-dernier>1.5f){
            effacer();dernier=t;
            bool foyer=false;
            for(int i=0;i<n;++i){
                const auto& p=course.pilotes[size_t(i)];
                vues[size_t(i)]=p.explosions;
                foyer|=p.fumee>0.f&&!p.absente();
            }
            constexpr int amorce=66;
            if(foyer)for(int k=amorce;k>0;--k){
                vieillir(pas);
                for(int i=0;i<n;++i){
                    Pilote passe=course.pilotes[size_t(i)];
                    const float recul=passe.vitesse*std::cos(passe.lacet)*float(k-1)*pas;
                    passe.s=c.ouvert?std::max(0.f,passe.s-recul):pilotage::ramener(c,passe.s-recul);
                    entretenir(c,passe,i,pas);
                }
            }
            return;
        }
        if(t-dernier<pas*.995f)return;
        const int etapes=std::min(4,int((t-dernier)/pas+.005f));
        for(int k=0;k<etapes;++k){
            dernier+=pas;
            vieillir(pas);
            for(int i=0;i<n;++i)entretenir(c,course.pilotes[size_t(i)],i,pas);
        }
        if(t-dernier>pas)dernier=t;
    }
    // Rien à montrer : ni foyer, ni reste d'explosion.
    bool vide(const Course& course,int nombre)const{
        for(int i=0;i<std::min(nombre,12);++i)if(course.pilotes[size_t(i)].feu>0&&!course.pilotes[size_t(i)].absente())return false;
        for(const auto& e:explosions)if(e.actif)return false;
        return actives()==0;
    }

    // Foyers de src/feu-moteur.js, derrière le pilote, puis ceux d'une épave.
    static constexpr float foyers[langues+languesEpave][3]={
        {-.95f,.64f,-.05f},{-1.12f,.62f,.17f},{-.74f,.69f,-.15f},{-1.30f,.59f,-.19f},{-.58f,.73f,.11f},{-1.22f,.63f,.02f},
        {-.05f,.60f,.05f},{-.42f,.42f,.52f},{-.36f,.42f,-.54f},{.45f,.46f,-.06f},{-1.55f,.52f,.08f}
    };
    struct Tri {std::array<GrainFeu,maxTotal> grains;std::array<std::pair<float,uint16_t>,maxTotal> rangs;size_t n=0;};
    // Instances visibles, du plus loin au plus près, sans dépasser le plafond.
    // cadre(i) : place de la voiture i à l'image ; propre : voiture dont la
    // caméra est au poste de pilotage, -1 sinon ; nuit de 0 à 1.
    template<class Cadres,class Visible>
    size_t extraire(std::array<GrainFeu,maxTotal>& sortie,const Course& course,int nombre,const V& oeil,const V& regard,
                    Cadres cadre,int propre,float nuit,int niveau,float portee,Visible visible)const{
        static thread_local Tri tri;
        tri.n=0;
        const float t=float(course.temps);
        const float h=dernier>=0.f?std::clamp(t-dernier,0.f,pas*1.5f):0.f;
        auto ajouter=[&](const GrainFeu& g,float rang){
            if(tri.n>=size_t(maxTotal)||g.teinte.x<=.004f)return;
            tri.rangs[tri.n]={rang,uint16_t(tri.n)};
            tri.grains[tri.n++]=g;
        };
        auto profondeur=[&](const V& p){return simd_dot(p-oeil,regard);};
        constexpr float dessous=1e9f;  // lueurs et ondes au sol, avant tout le reste
        // 1. Flammes et leur lumière.
        for(int i=0;i<std::min(nombre,12);++i){
            const auto& p=course.pilotes[size_t(i)];
            if(!(p.feu>0.f)||p.absente()||p.civil)continue;
            const Cadre f=cadre(i);
            const float dist=simd_distance(f.p,oeil);
            if(dist>portee||!visible(f.p,5.f,portee))continue;
            const float feu=std::min(1.f,p.feu),vit=std::abs(p.vitesse);
            const float vacille=.84f+.10f*std::sin(t*17+i*1.9f)+.06f*std::sin(t*31+i);
            const float voile=1.f-doux(portee*.6f,portee,dist);
            const V normale=f.h.y>.2f?f.h:V{0,1,0};
            // Au sol, puis autour des flammes : la même lampe que sur le Web.
            const float lampe=(.25f+.75f*feu)*vacille*voile;
            ajouter({vec(f.p-f.a*.9f+normale*.07f,3.2f+3.6f*feu),vec(normale,3.2f+3.6f*feu),
                     V4{float(Lueur),0.f,.37f*i,0.f},V4{lampe*(.10f+.42f*nuit),1.f,0.f,0.f}},dessous);
            if(i==propre)continue;
            const float couche=std::atan2(vit,6.f),allonge=1.f+std::min(.2f,vit/160),vent=std::min(1.f,vit/30);
            const V coeur=caisse(f,-.95f-std::sin(couche)*.7f*feu,.85f+std::cos(couche)*.55f*feu,0.f);
            ajouter({vec(coeur,1.1f+1.7f*feu),vec(regard,1.f),V4{float(Eclair),0.f,0.f,0.f},
                     V4{lampe*(.10f+.24f*nuit),.55f,0.f,1.2f}},profondeur(coeur)+.6f);
            const int total=p.epave?langues+languesEpave:langues;
            const float paliers=feu*langues;
            for(int k=0;k<total;++k){
                const float g=k<langues?std::clamp(paliers-k+(k?0.f:1.f),0.f,1.f):feu;
                if(g<=0.f)continue;
                const float ph=k*1.7f+i*.61f;
                const float sc=1.f+.18f*std::sin(t*(11+3*(k%langues))+ph)+.12f*std::sin(t*(23+5*(k%langues))+2.4f*ph);
                const float L=(.42f+1.25f*feu)*(.7f+.17f*(k%3))*sc*allonge*(.35f+.65f*g);
                const float D=(.17f+.27f*feu)*(1.12f-.12f*sc)*(.5f+.5f*g);
                const float a=couche-(.1f+.11f*(k%3))*vent+.18f*std::sin(t*9.1f+2*ph);
                const float cote=(.24f+.12f*vent)*std::sin(t*7.3f+ph)+.1f*std::sin(t*13+ph);
                // Vers le haut du monde à l'arrêt, vers l'arrière lancée. La
                // flamme d'une voiture renversée monte quand même.
                const V dir=simd_normalize(V{0,std::cos(a),0}-f.a*std::sin(a)+f.d*cote);
                const float* b=foyers[k];
                const V pied=caisse(f,b[0],b[1],b[2]);
                const V milieu=pied+dir*(L*.5f);
                ajouter({vec(pied,D),vec(dir,L),V4{float(Langue),g,std::fmod(ph*.2718f+.13f*k,1.f),0.f},
                         V4{voile*(.55f+.45f*g),feu,0.f,1.f}},profondeur(milieu));
            }
        }
        // 2. Explosions : éclair, lumière au sol, onde de choc.
        for(const auto& e:explosions){
            if(!e.actif)continue;
            const float age=e.age+h;
            const float dist=simd_distance(e.p,oeil);
            if(dist>portee||!visible(e.p,16.f,portee))continue;
            const float haut=simd_dot(e.p,e.n)-e.sol;
            const V pied=e.p-e.n*(haut-.06f);
            const float eclair=std::exp(-age*7.5f),chaud=std::exp(-age*2.3f);
            ajouter({vec(e.p,7.5f),vec(regard,1.f),V4{float(Eclair),0.f,0.f,0.f},V4{eclair,1.f,0.f,haut}},profondeur(e.p)-2.f);
            ajouter({vec(pied,13.f),vec(e.n,13.f),V4{float(Lueur),0.f,e.graine,0.f},
                     V4{chaud*(.42f+.40f*nuit)+eclair*.5f,1.f,0.f,0.f}},dessous);
            const float duree=.95f,u=age/duree;
            if(u<1.f){
                const float R=4.2f*(.25f+3.f*(1.f-std::exp(-age*3.4f)));
                ajouter({vec(pied,R),vec(e.n,R),V4{float(Onde),u,e.graine,0.f},
                         V4{.62f*std::min(1.f,age/.05f)*std::pow(1.f-u,1.4f),0.f,.6f,0.f}},dessous-1.f);
            }
        }
        // 3. Particules. Trop près de l'œil, une bouffée s'efface au lieu de
        // couvrir l'image ; en qualité basse, une sur deux, plus dense.
        auto suivre=[&](const auto& reserve,int genre,float etendue,float presMin,float presMax,bool moitie){
            for(size_t k=0;k<reserve.grains.size();++k){
                const auto& g=reserve.grains[k];
                if(!g.actif||(moitie&&(k&1)))continue;
                const float age=g.age+h;
                if(age>=g.vie)continue;
                const float u=age/g.vie;
                V p=g.p+g.v*h;
                float demi=g.taille0+(g.taille1-g.taille0)*(1.f-(1.f-u)*(1.f-u)),longueur=demi;
                float opacite=g.opacite,chaleur=g.chaleur;
                V dir=g.n;
                const float dist=simd_distance(p,oeil);
                if(dist>etendue||!visible(p,demi,etendue))continue;
                float haut=std::max(0.f,simd_dot(p,g.n)-g.sol)/std::max(.25f,g.n.y);
                if(genre==Fumee){
                    opacite*=doux(0.f,.14f,age)*std::pow(1.f-u,1.25f)*(moitie?1.25f:1.f);
                    chaleur*=std::exp(-age*4.2f);
                }else if(genre==Boule){
                    opacite*=doux(0.f,.035f,age)*(1.f-doux(.55f,1.f,u));
                    chaleur=1.f-doux(.08f,.78f,u);
                }else if(genre==Braise){
                    const float vitesse=simd_length(g.v);
                    if(vitesse>.05f)dir=g.v/vitesse;
                    demi=g.taille0;longueur=std::clamp(vitesse*.007f,.035f,.17f);
                    opacite*=1.f-u*u;chaleur=1.f-.75f*u;
                }else{
                    demi=g.taille0;longueur=g.taille1;
                    opacite*=1.f-doux(.86f,1.f,u);chaleur=std::exp(-age*1.5f);
                }
                opacite*=doux(presMin,presMax,dist)*(1.f-doux(etendue*.6f,etendue,dist));
                ajouter({vec(p,demi),vec(dir,longueur),V4{float(genre),u,g.graine,g.roulis},
                         V4{std::min(1.f,opacite),chaleur,g.clarte,haut}},profondeur(p));
            }
        };
        const bool sobre=niveau<=0;
        suivre(boules,Boule,std::min(portee,900.f),.7f,2.4f,false);
        suivre(fumees,Fumee,std::min(portee,sobre?320.f:900.f),1.5f,7.f,sobre);
        suivre(eclats,Eclat,std::min(portee,170.f),.2f,.5f,false);
        suivre(braises,Braise,std::min(portee,220.f),1.f,3.f,sobre);
        std::sort(tri.rangs.begin(),tri.rangs.begin()+std::ptrdiff_t(tri.n),
                  [](const auto& a,const auto& b){return a.first!=b.first?a.first>b.first:a.second<b.second;});
        for(size_t k=0;k<tri.n;++k)sortie[k]=tri.grains[tri.rangs[k].second];
        return tri.n;
    }
};

// Captures : état imposé à une voiture, puis secondes écoulées depuis. 1 moteur
// qui fume, 2 incendie, 3 épave qui vient d'exploser, 4 explosion en arcade.
inline void embraser(Feux& feux,const Circuit& c,Course& course,int i,int etat,float depuis){
    if(etat<=0)return;
    auto& p=course.pilotes[size_t(i)];
    const float v=p.vitesse,s=p.s;
    const int n=int(std::max(0.f,depuis)*30+.5f);
    auto placer=[&](int reste){
        const float x=s-v*float(reste)/30;
        p.s=c.ouvert?std::clamp(x,0.f,c.longueur-1):pilotage::ramener(c,x);
    };
    placer(n);
    feux.noter(c,course);
    p.fumee=etat==1?.75f:1.f;p.feu=etat==1?0.f:1.f;
    if(etat>2){++p.explosions;p.epave=etat==3?1:2;p.arrive=etat==3;}
    for(int k=n-1;k>=0;--k){
        placer(k);
        course.temps+=1./30;
        feux.noter(c,course);
    }
}
}
