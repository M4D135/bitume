#pragma once
#include "Monde.hpp"
#include "Pilotage.hpp"
#include "Definition.hpp"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <vector>

namespace bitume {
// Instance GPU partagée par Metal et Direct3D 11 (64 octets).
// p.w : demi-largeur, axe.w : demi-longueur.
// forme : genre (0 brume, 1 filet, 2 éclaboussure), âge normalisé, graine, roulis.
// teinte : opacité, nuance de clarté, eau, neige.
struct GrainEau {
    V4 p,axe,forme,teinte;
};
static_assert(sizeof(GrainEau)==64);

struct BudgetGerbes {
    int maxTotal,maxBrume,maxGouttes;
    float portee,debit;
};
inline constexpr int niveauGerbes(const ProfilImage& p){
    if(p.pluie<=0)return 0;
    if(p.pluie==1)return 1;
    return (p.qualite>=4||p.detail>=3)?3:2;
}
inline constexpr BudgetGerbes budgetGerbes(int niveau){
    constexpr BudgetGerbes paliers[4]={
        {96,32,64,65.f,.30f},    // Léger
        {192,64,128,95.f,.55f},  // Moyen
        {352,128,224,130.f,.80f},// Fin
        {512,176,336,160.f,1.f}, // Max
    };
    return paliers[std::clamp(niveau,0,3)];
}

// Calcul déterministe à 30 Hz des gerbes d’eau, commun à macOS et Windows.
// Trois familles : brume fine étirée derrière les roues et le diffuseur,
// filets de gouttes orientés selon la vitesse relative, éclaboussures autour
// des quatre pneus. Rien sur le sec, rien sous un tunnel ni sous un abri.
struct Gerbes {
    static constexpr int maxBrume=176,maxGouttes=336,maxTotal=maxBrume+maxGouttes;
    static constexpr float pas=1.f/30.f,seuilEau=.08f,seuilVitesse=4.f,seuilBrume=9.f;
    struct Particule {
        V p{},v{},vc{},axe{};
        float sol=0,age=0,vie=1,taille0=0,taille1=0,etire=0,a0=0;
        float roulis=0,graine=0,eau=0,clarte=0;
        uint8_t genre=0,voiture=0,avant=0,neige=0;
        bool actif=false;
    };
    std::array<Particule,maxBrume> brumes{};
    std::array<Particule,maxGouttes> gouttes{};
    int prochaineBrume=0,prochaineGoutte=0;
    float dernier=-1.f;
    Hasard alea{0x6b2a91d5u};

    void effacer(){
        for(auto& b:brumes)b.actif=false;
        for(auto& g:gouttes)g.actif=false;
        prochaineBrume=prochaineGoutte=0;
        dernier=-1.f;
        alea={0x6b2a91d5u};
    }
    int activesBrume()const{
        int n=0;
        for(const auto& b:brumes)n+=b.actif;
        return n;
    }
    int activesGouttes()const{
        int n=0;
        for(const auto& g:gouttes)n+=g.actif;
        return n;
    }
    int actives()const{return activesBrume()+activesGouttes();}
    bool vide()const{return actives()==0;}
    float temps()const{return dernier;}

    static Cadre pose(const Circuit& c,const Pilote& p){
        auto r=repere(positionPiste(c,p.s),axe(positionPiste(c,p.s+.65f))-axe(positionPiste(c,p.s-.65f)));
        r.p+=p.d*r.d;
        r.a=r.a*std::cos(p.lacet)+r.d*std::sin(p.lacet);
        r.d=simd_cross(r.a,r.h);
        r.p.y+=p.hauteur;
        r.a=r.a*std::cos(p.tangage)+r.h*std::sin(p.tangage);
        r.h=simd_cross(r.d,r.a);
        r.d=r.d*std::cos(p.roulis)-r.h*std::sin(p.roulis);
        r.h=simd_cross(r.d,r.a);
        return r;
    }
    static float eauLocale(const Circuit& c,const Abords& abords,float s,float eau){
        if(eau<=seuilEau)return 0.f;
        const float x=pilotage::ramener(c,s);
        if(abords.couvert(x))return 0.f;
        const float w=eau*abords.dehors(x);
        return w>seuilEau?w:0.f;
    }
    void borner(const BudgetGerbes& b){
        for(int i=b.maxBrume;i<maxBrume;++i)brumes[size_t(i)].actif=false;
        for(int i=b.maxGouttes;i<maxGouttes;++i)gouttes[size_t(i)].actif=false;
        if(prochaineBrume>=b.maxBrume)prochaineBrume=0;
        if(prochaineGoutte>=b.maxGouttes)prochaineGoutte=0;
    }
    void vieillir(float h){
        const float amortiB=std::exp(-2.1f*h),monteeB=std::exp(-1.9f*h);
        for(auto& f:brumes){
            if(!f.actif)continue;
            if((f.age+=h)>=f.vie){f.actif=false;continue;}
            f.p+=f.v*h;
            f.v.x*=amortiB;f.v.z*=amortiB;f.v.y=f.v.y*monteeB-.32f*h;
            if(f.p.y<f.sol+.14f){f.p.y=f.sol+.14f;f.v.y=std::max(0.f,f.v.y);}
        }
        const float amortiG=std::exp(-.95f*h),amortiE=std::exp(-2.4f*h);
        for(auto& g:gouttes){
            if(!g.actif)continue;
            if((g.age+=h)>=g.vie){g.actif=false;continue;}
            g.p+=g.v*h;
            const float a=g.genre==2?amortiE:amortiG;
            g.v.x*=a;g.v.z*=a;g.v.y-=9.81f*h;
            if(g.p.y<g.sol)g.actif=false;
        }
    }
    Particule& allouerBrume(int cap){
        for(int k=0;k<cap;++k){
            int i=(prochaineBrume+k)%cap;
            if(!brumes[size_t(i)].actif){prochaineBrume=(i+1)%cap;return brumes[size_t(i)];}
        }
        int pire=0;float score=-1.f;
        for(int i=0;i<cap;++i){
            const auto& f=brumes[size_t(i)];
            const float s=f.age/std::max(.05f,f.vie)+(f.voiture?0.35f:0.f);
            if(s>score){score=s;pire=i;}
        }
        prochaineBrume=(pire+1)%cap;
        return brumes[size_t(pire)];
    }
    Particule& allouerGoutte(int cap){
        for(int k=0;k<cap;++k){
            int i=(prochaineGoutte+k)%cap;
            if(!gouttes[size_t(i)].actif){prochaineGoutte=(i+1)%cap;return gouttes[size_t(i)];}
        }
        int pire=0;float score=-1.f;
        for(int i=0;i<cap;++i){
            const auto& g=gouttes[size_t(i)];
            const float s=g.age/std::max(.05f,g.vie)+(g.voiture?0.35f:0.f);
            if(s>score){score=s;pire=i;}
        }
        prochaineGoutte=(pire+1)%cap;
        return gouttes[size_t(pire)];
    }
    void emettreVoiture(const Circuit& c,const Abords& abords,const Pilote& p,int id,
                        float eau,const BudgetGerbes& b,float part,bool neige){
        if(p.arrive||p.hauteur>.04f||p.vitesse<=seuilVitesse)return;
        const float w=eauLocale(c,abords,p.s,eau);
        if(w<=0.f)return;
        const Cadre f=pose(c,p);
        const V vel=f.a*p.vitesse;
        const float vit=std::clamp((p.vitesse-seuilVitesse)/56.f,0.f,1.f);
        const float vitB=std::clamp((p.vitesse-seuilBrume)/55.f,0.f,1.f);
        const bool civil=p.civil!=0;
        const float xAv=1.35f,xAr=civil?-1.35f:-1.02f;
        const float zAv=civil?.78f:.85f,zAr=civil?.78f:.883f;
        const float rAv=civil?.32f:.345f,rAr=civil?.32f:.369f;
        const float lAv=civil?.11f:.17f,lAr=civil?.11f:.22f;
        // 1. Brume fine étirée derrière les roues arrière, la crête du diffuseur et les roues avant.
        if(vitB>0.f&&b.maxBrume>0){
            const int nb=std::min(5,int((.45f+2.75f*w*vitB)*part*b.debit+alea()));
            for(int k=0;k<nb;++k){
                const float r0=alea(),r1=alea(),r2=alea(),r3=alea(),r4=alea(),r5=alea(),r6=alea(),r7=alea();
                const bool avant=!civil&&r0<.16f;
                const bool crete=!avant&&r0<.48f;
                const float cote=((k+int(r0*10.f))&1)?1.f:-1.f;
                V loc;
                if(avant)loc={xAv-.26f-.34f*r1,.18f+.26f*r2,cote*(zAv-.04f+.18f*r3)};
                else if(crete)loc={xAr-.42f-.38f*r1,.34f+.28f*r2,(r3-.5f)*.78f};
                else loc={xAr-.34f-.40f*r1,.20f+.28f*r2,cote*(zAr-.20f+.36f*r3)};
                auto& m=allouerBrume(b.maxBrume);
                m.actif=true;m.genre=0;m.voiture=uint8_t(id);m.avant=avant?1:0;m.neige=neige?1:0;
                m.age=0.f;
                m.vie=avant?(.14f+.11f*r4):(part>.7f?(.65f+.55f*r4):(.50f+.42f*r4));
                m.p=f.p+f.a*loc.x+f.h*loc.y+f.d*loc.z;
                m.sol=f.p.y;
                // Le sillage derrière l’aileron et les pneus entraîne la brume avant que l’air ne la freine.
                const float emporte=avant?(.64f+.18f*r5):(.56f+.22f*r5);
                const float ecart=crete?(r6-.5f)*1.35f:avant?cote*(.45f+.85f*r6):cote*(.25f+1.65f*r6);
                const float vy=avant?(.38f+.62f*r7):crete?(2.2f+2.8f*r7):(1.25f+2.30f*r7);
                m.v=vel*emporte+f.d*ecart+f.h*(vy*(.32f+.68f*vitB));
                m.vc=vel;m.axe=simd_normalize(f.a+f.d*((r6-.5f)*.14f)+f.h*(.06f+.10f*r7));
                m.taille0=avant?(.16f+.10f*r2):(.40f+.24f*r2);
                m.taille1=(avant?.48f:crete?2.55f:2.00f)*(.78f+.42f*r1)*(.40f+.60f*vitB)*(.76f+.24f*w);
                m.etire=p.vitesse*(avant?.010f:.026f+.018f*r3);
                m.a0=(avant?(.13f+.15f*w):(.24f+.34f*w))*(.22f+.78f*vitB);
                m.roulis=(alea()-.5f)*6.283185f;
                m.graine=alea();m.eau=w;m.clarte=alea();
            }
        }
        // 2. Filets de gouttes derrière les roues arrière, orientés selon leur vitesse relative.
        if(p.vitesse>6.f&&b.maxGouttes>0){
            const int nf=std::min(9,int((.30f+5.8f*w*vit)*part*b.debit+alea()));
            for(int k=0;k<nf;++k){
                const float r1=alea(),r2=alea(),r3=alea(),r4=alea(),r5=alea(),r6=alea();
                const float cote=(k&1)?1.f:-1.f;
                const V loc={xAr-.30f-.28f*r1,.06f+.56f*r2,cote*(zAr-.20f+.42f*r3)};
                auto& g=allouerGoutte(b.maxGouttes);
                g.actif=true;g.genre=1;g.voiture=uint8_t(id);g.avant=0;g.neige=neige?1:0;
                g.age=0.f;g.vie=.22f+.24f*r4;
                g.p=f.p+f.a*loc.x+f.h*loc.y+f.d*loc.z;
                g.sol=f.p.y;
                const float garde=.22f+.32f*r5;
                const float ecart=cote*(.30f+2.3f*r6);
                g.v=vel*garde+f.d*ecart+f.h*((2.6f+5.4f*alea())*(.30f+.70f*vit));
                g.vc=vel;g.axe=f.a;
                g.taille0=.009f+.008f*r2;g.taille1=0.f;g.etire=0.f;
                g.a0=(.30f+.40f*w)*(.28f+.72f*vit);
                g.roulis=0.f;g.graine=alea();g.eau=w;g.clarte=alea();
            }
        }
        // 3. Éclaboussures et eau arrachée autour des quatre pneus (avant et arrière).
        if(b.maxGouttes>0){
            const float cadence=(.60f+6.8f*w*vit)*part*b.debit;
            const int ne=std::min(10,int(cadence+alea()));
            for(int k=0;k<ne;++k){
                const float r0=alea(),r1=alea(),r2=alea(),r3=alea(),r4=alea(),r5=alea();
                // Alterner gauche et droite pour équilibrer les deux pneus visibles du cockpit.
                const bool estAvant=part>.7f&&!civil?(k<4?(k<2):r0<.55f):(r0<.45f);
                const int roue=(estAvant?0:2)+(k&1);
                const float cote=(roue&1)?1.f:-1.f;
                const float wx=estAvant?xAv:xAr,wz=estAvant?zAv:zAr;
                const float wr=estAvant?rAv:rAr,wl=estAvant?lAv:lAr;
                const float deb=civil?0.f:p.debattement[size_t(roue)];
                const bool bande=r1<(estAvant?.72f:.54f); // bande de roulement vs gerbe latérale au contact
                V loc,vLoc;
                if(bande){
                    // Eau arrachée au sommet et à l’arrière du pneu en rotation.
                    const float ang=estAvant?(.40f+1.70f*r2):(.20f+1.55f*r2);
                    const float rayon=wr+.020f;
                    const float ca=std::cos(ang),sa=std::sin(ang);
                    float dx=-ca*rayon,dz=cote*(r3-.5f)*wl*1.55f;
                    if(estAvant&&p.braquage!=0.f){
                        const float cb=std::cos(-p.braquage),sb=std::sin(-p.braquage);
                        const float nx=dx*cb-dz*sb,nz=dx*sb+dz*cb;
                        dx=nx;dz=nz;
                    }
                    loc={wx+dx,std::max(.04f,wr+deb+sa*rayon),cote*wz+dz};
                    // L’eau arrachée au sommet du pneu garde une vitesse proche de la roue avant de filer derrière.
                    const float garde=estAvant?(.72f+.18f*r4):(.36f+.32f*r4);
                    const float chasse=(1.3f+2.5f*r5)*(.32f+.68f*vit);
                    const float dehors=cote*(estAvant?(.35f+1.05f*r3):(.45f+1.55f*r3))*(.35f+.65f*vit);
                    vLoc=vel*garde+f.d*dehors+f.h*(chasse*(.38f+.60f*ca)+.55f*sa);
                }else{
                    // Gerbe au contact sol-pneu, chassée sur le côté et vers l’arrière.
                    loc={wx-.05f-.28f*r2,.04f+.16f*r3,cote*(wz+wl*(.55f+.55f*r4))};
                    const float garde=estAvant?(.55f+.24f*r4):(.34f+.26f*r4);
                    const float dehors=cote*(1.4f+2.7f*r5)*(.32f+.68f*vit);
                    const float montee=(1.1f+2.2f*r3)*(.32f+.68f*vit);
                    vLoc=vel*garde+f.d*dehors+f.h*montee;
                }
                const bool aiguille=r5>.52f;
                auto& g=allouerGoutte(b.maxGouttes);
                g.actif=true;g.genre=aiguille?1:2;g.voiture=uint8_t(id);g.avant=estAvant?1:0;g.neige=neige?1:0;
                g.age=0.f;g.vie=aiguille?(.13f+.13f*r4):(.11f+.11f*r4);
                g.p=f.p+f.a*loc.x+f.h*loc.y+f.d*loc.z;
                g.sol=f.p.y;
                g.v=vLoc;g.vc=vel;g.axe=f.a;
                if(aiguille){
                    g.taille0=.007f+.007f*r2;g.taille1=0.f;
                    g.a0=(.32f+.38f*w)*(.30f+.70f*vit);
                }else{
                    g.taille0=estAvant?(.042f+.045f*r2):(.060f+.060f*r2);
                    g.taille1=estAvant?(.11f+.13f*r3):(.15f+.16f*r3);
                    g.a0=(.28f+.30f*w)*(.30f+.70f*vit);
                }
                g.etire=0.f;g.roulis=(alea()-.5f)*2.4f;g.graine=alea();g.eau=w;g.clarte=alea();
            }
        }
    }
    // Avance la simulation des gerbes jusqu’à course.temps (au pas de 1/30 s).
    void noter(const Circuit& c,const Abords& abords,const Course& course,float eau,int niveau,
               int suivie=0,bool neige=false){
        const BudgetGerbes b=budgetGerbes(niveau);
        borner(b);
        const float t=float(course.temps);
        if(dernier<0.f){
            if(t>0.f&&t<=pas*1.5f)dernier=0.f;
            else{dernier=t;return;}
        }else if(t<dernier-.001f||t-dernier>1.5f){
            effacer();dernier=t;return;
        }
        const float dt=t-dernier;
        if(dt<pas*.995f)return;
        // Limiter à 4 sous-pas pour absorber un éventuel saut de cadence sans dérive.
        const int steps=std::min(4,int(dt/pas+.005f));
        const int n=std::clamp(course.participants,0,12);
        const int ref=std::clamp(suivie,0,std::max(0,n-1));
        const float sRef=n?course.pilotes[size_t(ref)].s:0.f;
        for(int s=0;s<steps;++s){
            dernier+=pas;
            vieillir(pas);
            if(eau<=seuilEau)continue;
            for(int i=0;i<n;++i){
                const auto& p=course.pilotes[size_t(i)];
                const float ds=std::abs(pilotage::ecart(c,p.s-sRef));
                if(i!=ref&&ds>b.portee)continue;
                const float part=i==ref?1.f:ds<55.f?.46f:.22f;
                emettreVoiture(c,abords,p,i,eau,b,part,neige);
            }
        }
        if(t-dernier>pas)dernier=t;
    }
    // Préchauffe en régime établi les gerbes d’une voiture (captures --vitesse / reprise).
    void amorcerVoiture(const Circuit& c,const Abords& abords,const Course& course,int id,
                        float eau,int niveau,bool neige=false){
        if(id<0||id>=course.participants)return;
        const BudgetGerbes b=budgetGerbes(niveau);
        borner(b);
        for(auto& m:brumes)if(m.actif&&m.voiture==uint8_t(id))m.actif=false;
        for(auto& g:gouttes)if(g.actif&&g.voiture==uint8_t(id))g.actif=false;
        dernier=float(course.temps);
        const Pilote& cible=course.pilotes[size_t(id)];
        if(eauLocale(c,abords,cible.s,eau)<=0.f||cible.vitesse<=seuilVitesse||cible.hauteur>.04f||cible.arrive)return;
        constexpr int pasChauffe=42; // 1,4 s de régime établi
        for(int k=pasChauffe;k>=1;--k){
            // Vieillir uniquement les particules de cette voiture pour préserver les rivaux.
            const float amortiB=std::exp(-2.1f*pas),monteeB=std::exp(-1.9f*pas);
            for(auto& f:brumes){
                if(!f.actif||f.voiture!=uint8_t(id))continue;
                if((f.age+=pas)>=f.vie){f.actif=false;continue;}
                f.p+=f.v*pas;f.v.x*=amortiB;f.v.z*=amortiB;f.v.y=f.v.y*monteeB-.32f*pas;
                if(f.p.y<f.sol+.14f){f.p.y=f.sol+.14f;f.v.y=std::max(0.f,f.v.y);}
            }
            const float amortiG=std::exp(-.95f*pas),amortiE=std::exp(-2.4f*pas);
            for(auto& g:gouttes){
                if(!g.actif||g.voiture!=uint8_t(id))continue;
                if((g.age+=pas)>=g.vie){g.actif=false;continue;}
                g.p+=g.v*pas;
                const float a=g.genre==2?amortiE:amortiG;
                g.v.x*=a;g.v.z*=a;g.v.y-=9.81f*pas;
                if(g.p.y<g.sol)g.actif=false;
            }
            Pilote passe=cible;
            const float recul=cible.vitesse*std::cos(cible.lacet)*(float(k-1)*pas);
            passe.s=pilotage::ramener(c,cible.s-recul);
            emettreVoiture(c,abords,passe,id,eau,b,1.f,neige);
        }
    }
    // Extrait en lecture seule les instances visibles dans le champ, sans dépasser le plafond.
    template<class Visible>
    size_t extraire(std::array<GrainEau,maxTotal>& sortie,float tempsCourse,const V& oeil,
                    const Cadre& voitureVue,int plan,int voitureSuivie,int niveau,Visible visible)const{
        const BudgetGerbes b=budgetGerbes(niveau);
        const float h=dernier>=0.f?std::clamp(tempsCourse-dernier,0.f,pas*1.5f):0.f;
        const bool cockpit=plan==0;
        size_t n=0,nB=0,nG=0;
        auto smooth=[](float e0,float e1,float x){
            float t=std::clamp((x-e0)/(e1-e0),0.f,1.f);
            return t*t*(3.f-2.f*t);
        };
        auto dansHabitacle=[&](const V& p){
            const V q=p-voitureVue.p;
            const float x=simd_dot(q,voitureVue.a),z=std::abs(simd_dot(q,voitureVue.d));
            return x>-1.2f&&x<1.15f&&z<.56f;
        };
        // Brume d’abord, puis filets et éclaboussures par-dessus.
        for(int i=0;i<b.maxBrume&&int(nB)<b.maxBrume&&int(n)<b.maxTotal;++i){
            const auto& f=brumes[size_t(i)];
            if(!f.actif)continue;
            const float age=f.age+h;
            if(age<=0.f||age>=f.vie)continue;
            const float t=age/f.vie;
            const float demi=f.taille0+(f.taille1-f.taille0)*(1.f-(1.f-t)*(1.f-t));
            const float demiH=demi*.5f;
            const float demiL=demiH+f.etire*(1.f-.35f*t)*.5f;
            V p=f.p+f.v*h;
            p.y=std::max(p.y,f.sol+demiH*.50f+.04f);
            if(cockpit&&int(f.voiture)==voitureSuivie&&(!f.avant||dansHabitacle(p)))continue;
            const float dist=simd_distance(p,oeil);
            if(dist>b.portee+demiL||!visible(p,demiL,b.portee))continue;
            const float pres=cockpit&&int(f.voiture)==voitureSuivie?smooth(.85f,1.5f,dist):smooth(.85f,2.6f,dist);
            const float loin=1.f-smooth(b.portee*.65f,b.portee,dist);
            const float vieA=smooth(0.f,.025f,age)*std::pow(1.f-t,1.35f);
            const float alpha=f.a0*vieA*pres*loin;
            if(alpha<=.004f)continue;
            sortie[n++]={vec(p,demiH),vec(f.axe,demiL),V4{0.f,t,f.graine,f.roulis},
                         V4{alpha,f.clarte,f.eau,float(f.neige)}};
            ++nB;
        }
        for(int i=0;i<b.maxGouttes&&int(nG)<b.maxGouttes&&int(n)<b.maxTotal;++i){
            const auto& g=gouttes[size_t(i)];
            if(!g.actif)continue;
            const float age=g.age+h;
            if(age<=0.f||age>=g.vie)continue;
            const float t=age/g.vie;
            V p=g.p+g.v*h;
            p.y-=4.905f*h*h;
            if(p.y<g.sol)continue;
            if(cockpit&&int(g.voiture)==voitureSuivie&&(!g.avant||dansHabitacle(p)))continue;
            const float porteeG=std::min(b.portee,g.genre==2?55.f:75.f);
            const float dist=simd_distance(p,oeil);
            if(dist>porteeG+1.f||!visible(p,.5f,porteeG))continue;
            const V rel={g.v.x-g.vc.x,g.v.y-9.81f*h-g.vc.y,g.v.z-g.vc.z};
            const float vRel=simd_length(rel);
            const V dir=vRel>.2f?rel/vRel:g.axe;
            float demiW,demiL;
            if(g.genre==1){
                demiW=g.taille0;
                demiL=std::clamp(vRel*.009f,.055f,.36f);
            }else{
                demiW=g.taille0*(.75f+.70f*t);
                demiL=std::max(demiW*1.35f,g.taille1*(.70f+.55f*t)+std::min(.18f,vRel*.0038f));
            }
            const float pres=cockpit&&int(g.voiture)==voitureSuivie?smooth(.75f,1.25f,dist):smooth(.85f,2.1f,dist);
            const float loin=1.f-smooth(porteeG*.55f,porteeG,dist);
            const float vieA=smooth(0.f,.018f,age)*(1.f-t);
            const float alpha=g.a0*vieA*pres*loin;
            if(alpha<=.004f)continue;
            sortie[n++]={vec(p,demiW),vec(dir,demiL),V4{float(g.genre),t,g.graine,g.roulis},
                         V4{alpha,g.clarte,g.eau,float(g.neige)}};
            ++nG;
        }
        return n;
    }
};
}
