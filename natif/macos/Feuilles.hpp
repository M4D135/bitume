#pragma once
#include "Gerbes.hpp"

namespace bitume {
// Feuilles mortes de l'automne (David, 28/11/2026), communes à macOS et à
// Windows : un tapis au bord de la chaussée, des feuilles qui tombent des
// arbres, et celles que chaque voiture soulève en passant.
//
// Le tapis se répète tous les cent mètres environ, un nombre entier de fois
// par tour. Chaque feuille garde sa place dans ce motif : quand la voiture la
// dépasse, elle repart une répétition plus loin, sans liste ni allocation. Son
// tirage ne dépend que de sa place : un tour plus tard, le tapis est le même.
struct Feuilles {
    static constexpr int maxTotal=1600,amas=20;
    static constexpr float pas=1.f/30.f,avant=78.f,arriere=22.f,garde=.015f;
    static constexpr int budget(int niveau){
        constexpr int paliers[4]={240,560,1000,maxTotal};
        return paliers[std::clamp(niveau,0,3)];
    }
    enum Etat:uint8_t {Absente,Posee,Volante};
    struct Feuille {
        V p{},v{};
        float s=0,d=0,sol=0,age=0,graine=0,taille=.09f,nuance=0;
        int32_t borne=INT32_MIN;
        uint8_t etat=Absente,suivi=0;
    };
    std::array<Feuille,maxTotal> feuilles{};
    float dernier=-1.f,eauVue=0;
    double origine=0; // abscisse absolue de la fenêtre, sur la Route sans fin
    V lieu{};
    int tapis=0,chutes=0;
    Hasard alea{0x51ab3e9du};

    void effacer(){
        for(auto& f:feuilles){f.etat=Absente;f.borne=INT32_MIN;}
        dernier=-1.f;tapis=chutes=0;alea={0x51ab3e9du};
    }
    bool vide()const{return dernier<0.f;}

    static uint32_t melange(uint32_t x){
        x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;
        return x^(x>>16);
    }
    static float transition(float a,float b,float x){
        x=std::clamp((x-a)/(b-a),0.f,1.f);
        return x*x*(3.f-2.f*x);
    }
    static Cadre cadre(const Circuit& c,float s){
        return repere(positionPiste(c,s),axe(positionPiste(c,s+.65f))-axe(positionPiste(c,s-.65f)));
    }
    static bool dansLeTrace(const Circuit& c,float s){
        return !c.ouvert||(s>2.f&&s<c.longueur-2.f);
    }
    // Hauteur du sol sous un point, ou faux si la feuille n'a pas où se poser.
    static bool hauteur(const Circuit& c,const Abords& abords,float s,float d,const Cadre& r,const V& p,float& sol){
        sol=r.p.y+d*r.d.y;
        const float hors=std::abs(d)-positionPiste(c,s).demiLargeur;
        if(hors<=0.f)return true;
        if(abords.nx<2){sol+=.11f*std::max(0.f,hors-5.f);return true;} // profil de Monde.hpp
        const float y=abords.altitude(p.x,p.z);
        if(y<-9e4f||std::abs(y-sol)>3.f)return false;
        sol=y;
        return true;
    }
    // Deux feuilles sur trois sont poussées en amas contre le bord, comme par
    // le vent. Les autres sont éparses, sur l'accotement et sur la chaussée.
    static bool enAmas(int i){return i%amas<13;}
    void semer(const Circuit& c,const Abords& abords,Feuille& f,int i,int32_t k,float s){
        f.etat=Absente;
        if(!dansLeTrace(c,s))return;
        s=pilotage::ramener(c,s);
        const uint32_t tirage=uint32_t(k)*40503u;
        Hasard r{melange(uint32_t(i)*2654435761u^tirage)|1u},commun{melange(uint32_t(i/amas)*83492791u^tirage)|1u};
        r();commun();
        if(abords.couvert(s,4.f)||(abords.stands(s)&&r()>.25f))return;
        const float w=positionPiste(c,s).demiLargeur;
        float d;
        if(enAmas(i)){
            const float cote=commun()<.5f?-1.f:1.f,lieu=commun(),x=2.f*r()-1.f;
            d=cote*(w+(lieu<.62f?1.1f*lieu:lieu<.85f?2.4f:-2.6f)+(.35f+.55f*commun())*x*std::abs(x));
        }else{
            const float cote=r()<.5f?-1.f:1.f,lieu=r(),u=r();
            d=lieu<.45f?cote*(w+.1f+3.6f*u):(2.f*u-1.f)*w;
        }
        const Cadre q=cadre(c,s);
        f.p=q.p+d*q.d;
        if(!hauteur(c,abords,s,d,q,f.p,f.sol))return;
        f.p.y=f.sol+garde;f.v={};f.s=s;f.d=d;f.age=0;
        f.graine=r();f.taille=.085f+.090f*r();f.nuance=r();f.etat=Posee;
    }
    // Nouvelle feuille détachée d'un arbre, entre la lisière et la chaussée.
    void lacher(const Circuit& c,const Abords& abords,Feuille& f,float sRef,bool debut){
        f.etat=Absente;
        float s=sRef+(debut?-14.f+88.f*alea():10.f+64.f*alea());
        if(!dansLeTrace(c,s))return;
        s=pilotage::ramener(c,s);
        if(abords.couvert(s,6.f)||abords.stands(s,30.f))return;
        const float w=positionPiste(c,s).demiLargeur,d=(alea()<.5f?-1.f:1.f)*(w-1.6f+8.f*alea());
        const Cadre q=cadre(c,s);
        f.p=q.p+d*q.d;
        if(!hauteur(c,abords,s,d,q,f.p,f.sol))return;
        // Au premier semis, les hauteurs sont déjà étagées jusqu'au sol.
        f.p.y=f.sol+(debut?.2f+8.8f*alea():3.5f+5.5f*alea());
        f.v={0,-.8f,0};f.s=s;f.d=d;f.suivi=0;
        f.age=debut?1.f+4.f*alea():0.f;
        f.graine=alea();f.taille=.085f+.090f*alea();f.nuance=alea();f.etat=Volante;
    }
    void souffler(const Circuit& c,const Course& course,float sRef,float eau){
        const bool mouille=eau>.25f;
        for(int i=0;i<std::clamp(course.participants,0,int(course.pilotes.size()));++i){
            const Pilote& p=course.pilotes[size_t(i)];
            const float v=std::abs(p.vitesse),loin=pilotage::ecart(c,p.s-sRef);
            if(p.absente()||v<7.f||p.hauteur>.5f||loin<-arriere-6.f||loin>avant+6.f)continue;
            const float demi=2.1f+.012f*v,traine=v*pas+3.f;
            const Cadre q=cadre(c,p.s);
            for(int k=0;k<tapis+chutes;++k){
                auto& f=feuilles[size_t(k)];
                if(f.etat!=Posee)continue;
                const float ecart=std::abs(f.d-p.d);
                if(ecart>demi)continue;
                const float ds=pilotage::ecart(c,f.s-p.s);
                if(ds>.5f||ds<-traine)continue;
                const float force=1.f-.85f*transition(.8f,demi,ecart);
                if(alea()>force*(mouille?.11f:.80f))continue;
                const float ampleur=(mouille?.5f:1.f)*(.35f+.65f*force);
                const float cote=f.d<p.d?-1.f:1.f;
                f.v=ampleur*(q.a*(v*(.18f+.24f*alea()))+q.d*(cote*(1.2f+.045f*v)*alea())+
                             q.h*(std::min(6.5f,1.1f+.055f*v)*(.35f+.65f*alea())));
                f.etat=Volante;f.age=0.f;f.suivi=0;
            }
        }
    }
    void voler(const Circuit& c,const Abords& abords,Feuille& f,float vent){
        const float amorti=1.f-std::exp(-1.9f*pas),chute=1.f-std::exp(-2.6f*pas);
        f.age+=pas;
        f.v.x+=(.83f*.35f*vent-f.v.x)*amorti;
        f.v.z+=(.55f*.35f*vent-f.v.z)*amorti;
        f.v.y+=(-(.75f+.5f*f.graine)-f.v.y)*chute;
        // Balancement de feuille morte, plus ample quand elle ne fait que tomber.
        const float phase=f.age*(3.1f+1.7f*f.graine)+6.283f*f.graine,balancier=.55f*std::sin(phase);
        f.p+=(f.v+V{balancier*std::cos(6.283f*f.nuance),.18f*std::cos(2.f*phase),balancier*std::sin(6.283f*f.nuance)})*pas;
        if(++f.suivi>=5||f.p.y<f.sol+.3f){
            f.suivi=0;
            Cadre q=cadre(c,f.s);
            const float s=f.s+simd_dot(f.p-q.p,q.a);
            if(!dansLeTrace(c,s)){f.etat=Absente;return;}
            f.s=pilotage::ramener(c,s);
            q=cadre(c,f.s);
            f.d=simd_dot(f.p-q.p,q.d);
            float sol;
            if(hauteur(c,abords,f.s,f.d,q,f.p,sol))f.sol=sol;
        }
        if(f.p.y<=f.sol+garde){f.p.y=f.sol+garde;f.v={};f.age=0;f.etat=Posee;}
    }
    // Une image. « temps » est l'horloge d'animation : au départ arrêté, les
    // feuilles tombent déjà. La voiture suivie est la première de la course.
    // densite : part du tapis selon le biome ; bois : feuillus au bord.
    void noter(const Circuit& c,const Abords& abords,const Course& course,float temps,float eau,float vent,
               int niveau,float densite,bool bois){
        if(densite<=0.f||course.participants<1||c.points.size()<2||c.longueur<200.f){
            if(!vide())effacer();
            return;
        }
        const int total=budget(niveau),t=int(.76f*float(total)*std::min(1.f,densite));
        const int n=bois?int(.24f*float(total)*std::min(1.f,.45f+.05f*vent)):0;
        const float sRef=pilotage::ramener(c,course.pilotes[0].s);
        const V place=axe(positionPiste(c,sRef));
        const bool debut=vide()||t!=tapis||temps<dernier-.001f||temps-dernier>.5f||simd_distance(place,lieu)>60.f;
        const double ici=c.ouvert?double(c.points.front().distance):0.;
        if(debut){effacer();tapis=t;dernier=temps;}
        else if(ici!=origine)for(auto& f:feuilles)f.s+=float(origine-ici);
        origine=ici;lieu=place;eauVue=eau;
        const int etapes=debut?1:std::min(15,int((temps-dernier)/pas+.005f));
        if(!etapes)return;
        const int tours=std::max(1,int(std::lround(c.longueur/(avant+arriere))));
        const double periode=c.ouvert?double(avant+arriere):double(c.longueur)/tours,recul=ici+sRef-arriere;
        for(int i=0;i<tapis;++i){
            auto& f=feuilles[size_t(i)];
            // Un amas entier partage sa place, à un mètre et demi près.
            const auto h=[](uint32_t x){return float(melange(x)>>8)/16777216.f;};
            const float u=2.f*h(uint32_t(i)*7919u)-1.f;
            const double rang=enAmas(i)?periode*(float(i-i%amas)+float(amas)*h(uint32_t(i/amas)*104729u))/tapis+1.6f*u*std::abs(u)
                                       :periode*(float(i)+.5f+.5f*u)/tapis;
            int32_t k=int32_t(std::ceil((recul-rang)/periode));
            if(!c.ouvert)k=((k%tours)+tours)%tours;
            if(f.borne==k)continue;
            f.borne=k;
            semer(c,abords,f,i,k,float(rang+k*periode-ici));
        }
        for(int j=n;j<chutes;++j)feuilles[size_t(tapis+j)].etat=Absente;
        chutes=n;
        for(int e=0;e<etapes;++e){
            if(!debut)dernier+=pas;
            for(int i=0;i<tapis+chutes;++i)if(feuilles[size_t(i)].etat==Volante)voler(c,abords,feuilles[size_t(i)],vent);
            for(int j=0;j<chutes;++j){
                auto& f=feuilles[size_t(tapis+j)];
                const float loin=f.etat?pilotage::ecart(c,f.s-sRef):0.f;
                if(f.etat==Posee)f.age+=pas;
                if(!f.etat||loin<-arriere||loin>avant+8.f||(f.etat==Posee&&f.age>5.f))lacher(c,abords,f,sRef,debut);
            }
            souffler(c,course,sRef,eau);
        }
    }
    // Instances visibles, dans le format des gerbes. p.w demi-largeur, axe.w
    // demi-longueur, forme (3, courbure, graine, roulis), teinte (opacité,
    // nuance, eau, 1 au sol).
    template<class Visible>
    size_t extraire(std::array<GrainEau,maxTotal>& sortie,float temps,const V& oeil,int niveau,Visible visible)const{
        constexpr float portees[4]={50.f,64.f,72.f,78.f};
        const float portee=portees[std::clamp(niveau,0,3)];
        const float h=vide()?0.f:std::clamp(temps-dernier,0.f,1.5f*pas);
        size_t n=0;
        for(int i=0;i<tapis+chutes;++i){
            const auto& f=feuilles[size_t(i)];
            if(!f.etat)continue;
            const bool vole=f.etat==Volante,arbre=i>=tapis;
            const V p=vole?f.p+f.v*h:f.p;
            const float distance=simd_distance(p,oeil);
            if(distance>portee||!visible(p,.2f,portee))continue;
            const float age=f.age+(vole?h:0.f);
            float alpha=1.f-transition(portee-14.f,portee,distance);
            if(arbre)alpha*=vole?transition(0.f,.4f,age):1.f-transition(4.4f,5.f,age);
            if(alpha<=.01f)continue;
            const float sens=f.nuance<.5f?-1.f:1.f,tour=vole?age:0.f;
            const float cap=6.283f*f.graine+sens*tour*(1.2f+2.f*f.nuance);
            const float plonge=vole?.55f*std::sin(tour*(3.1f+1.7f*f.graine)):0.f;
            const float roulis=vole?6.283f*f.nuance+sens*tour*(5.f+7.f*f.graine):.5f*f.graine-.25f;
            const V a=simd_normalize(V{std::cos(cap),plonge,std::sin(cap)});
            sortie[n++]={vec(p,.36f*f.taille),vec(a,.5f*f.taille),
                         V4{3.f,.2f+.8f*f.nuance,f.graine,roulis},V4{alpha,f.nuance,eauVue,vole?0.f:1.f}};
        }
        return n;
    }
};
}
