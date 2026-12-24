#pragma once
#include "Tableau.hpp"
#include "Championnat.hpp"
#include "Physique.hpp"
#include <cctype>

namespace bitume {
// Les écarts se mesurent au même endroit sur la piste, par rapport à
// la voiture immédiatement précédente, comme dans src/chronometrage.js.
struct TourTV {
    int livree=0;
    // Voiture surlignée : celle du joueur, ou la voiture filmée de la
    // démonstration, où la première n'est pas « VOUS ».
    int suivie=0;
    bool demo=false;
    void suivre(int voiture,bool demonstration=false){suivie=voiture;demo=demonstration;}
    static const std::string& code(int voiture){return codes()[size_t(voiture)];}
    struct Passage { int boucle=-1; double heure=0; };
    struct Concurrent {
        double progression=0,heureArrivee=-1,changement=-4;
        int rang=0,sens=0,pneu=0;
        bool stand=false,abandon=false;
        Passage dernier;
    };
    struct Ligne {
        int rang=0,id=0,gomme=0,fleche=0;
        std::string intervalle;
        bool operator==(const Ligne&)const=default;
    };
    struct Affiche {
        std::string titre;
        std::array<Ligne,6> lignes{};
        int n=0,couleur=0,suivie=0;
        bool operator==(const Affiche&)const=default;
    };
    void reset(){
        temps=-1;nb=0;longueur=0;
        passages.clear();voitures={};ordre={};
        image={};affiche={};periode=-1;
    }
    void suivre(const Course& c,const Circuit& piste,const std::array<Telemetrie,12>& etats){
        if(c.temps<temps||c.participants!=nb||piste.longueur!=longueur){
            reset();
            nb=std::clamp(c.participants,1,12);
            longueur=piste.longueur;
            ouvert=piste.ouvert;
            parTour=std::max(12,int(std::round(longueur/100.)));
            pas=longueur/parTour;
            passages.resize(2*parTour*nb);
        }
        // La trame p65 donne le rang officiel et la progression déroulée,
        // négative avant la ligne de départ. Le classement peut changer
        // plusieurs fois entre deux rafraîchissements du cartouche.
        for(int i=0;i<nb;++i){
            auto& v=voitures[i];
            const auto& t=etats[i];
            const double a=v.progression,b=t.progression;
            if(temps>=0&&c.temps>temps&&b>a&&b-a<.25*longueur&&!t.abandon&&v.heureArrivee<0){
                int premiere=std::max(0,int(std::floor(a/pas))+1);
                int fin=int(std::floor(b/pas));
                for(int k=premiere;k<=fin;k++){
                    double h=temps+(c.temps-temps)*((k*pas-a)/(b-a));
                    v.dernier={k,h};
                    passages[index(i,k)]=v.dernier;
                }
            }
            int rang=std::clamp(t.position,1,nb);
            if(v.rang&&rang!=v.rang&&c.temps>0){
                v.sens=rang<v.rang?1:-1;v.changement=c.temps;
            }
            v.rang=rang;ordre[rang-1]=i;
            v.progression=b;v.pneu=t.pneus;v.abandon=t.abandon;
            v.heureArrivee=t.tempsFinal;v.stand=t.stand&&!c.pilotes[i].arrive;
        }
        temps=c.temps;tours=c.tours;tour=c.pilotes[ordre[0]].tour;
    }
    Affiche classement()const{
        Affiche a;
        a.couleur=std::clamp(livree,0,11);a.suivie=suivie;
        a.titre=ouvert?"CLASSEMENT":voitures[ordre[0]].heureArrivee>=0?"ARRIVÉE":
            temps<=0?"DÉPART":tours>1&&tour>=tours?"DERNIER TOUR":texte("TOUR %d/%d",tour,tours);
        for(int r=0;r<nb;++r){
            if(r>2&&std::abs(r+1-voitures[suivie].rang)>1)continue;
            int id=ordre[r];
            const auto& v=voitures[id];
            a.lignes[a.n++]={r+1,id,v.pneu,temps-v.changement<3?v.sens:0,ecart(r)};
        }
        return a;
    }
    Carte dessiner(id<MTLDevice> gpu,float W,float H){
        int tic=int(std::floor(temps*6.+1e-7));
        bool reprise=image.image&&W==largeur&&H==hauteur;
        if(reprise&&periode==tic&&livree==affiche.couleur&&suivie==affiche.suivie)return image;
        periode=tic;
        auto a=classement();
        if(reprise&&affiche==a)return image;
        largeur=W;hauteur=H;affiche=std::move(a);
        float e=std::min(W/1512.f,H/950.f);
        // Une seule rupture possible entre le podium et le groupe du joueur.
        int saut=affiche.n>3&&affiche.lignes[3].rang>4?7:0;
        constexpr int l=178,h=22;
        Peintre p(gpu,e,l,28+affiche.n*h+saut);
        p.cadre(CGRectMake(0,0,l,26),3,0x151b29,.95f);
        p.couleur(0xf3311c);
        CGContextMoveToPoint(p.ctx,7,18);CGContextAddLineToPoint(p.ctx,11,6);
        CGContextAddLineToPoint(p.ctx,21,6);CGContextAddLineToPoint(p.ctx,17,18);CGContextFillPath(p.ctx);
        p.label(affiche.titre,29,18,14,0xfffcf5,true,false,142);
        p.cadre(CGRectMake(0,24,l,2),0,0xef341f);
        for(int i=0;i<affiche.n;i++){
            const auto& ligne=affiche.lignes[i];
            float y=26+i*h+(i>=3?saut:0);
            bool vous=ligne.id==affiche.suivie;
            uint32_t encre=vous?0x101521:0xfcf7ed;
            uint32_t appui=vous?0x292f38:0xe9e5e0;
            p.cadre(CGRectMake(0,y,l,h-.5f),0,vous?0xfaf8f1:0x0b101b,vous?.985f:.9f);
            if(i==0)p.cadre(CGRectMake(0,y,23,h-.5f),0,0xee311d);
            p.label(texte("%d",ligne.rang),ligne.rang<10?7:3,y+16,14,i?encre:0xffffff);
            int k=!ligne.id?affiche.couleur:ligne.id==affiche.couleur?0:ligne.id;
            p.cadre(CGRectMake(26,y+3,4,16),.6f,couleurs[k]);
            p.label(demo&&!ligne.id?"AUB":codes()[ligne.id],34,y+16,14,encre,false,false,40);
            if(ligne.fleche){
                float signe=ligne.fleche;
                p.couleur(signe>0?0x25bd72:0xf4442c);
                CGContextMoveToPoint(p.ctx,81,y+11-4*signe);
                CGContextAddLineToPoint(p.ctx,77,y+11+3*signe);
                CGContextAddLineToPoint(p.ctx,85,y+11+3*signe);CGContextFillPath(p.ctx);
            }
            p.label(ligne.intervalle,91,y+15,12,appui,false,false,56);
            int g=std::clamp(ligne.gomme,0,3);
            p.couleur(0x161b23);CGContextFillEllipseInRect(p.ctx,CGRectMake(154,y+2,18,18));
            p.couleur(cercles[g]);CGContextSetLineWidth(p.ctx,1.9f);
            CGContextStrokeEllipseInRect(p.ctx,CGRectMake(155,y+3,16,16));
            p.label(lettres[g],g==1?161.3f:159.5f,y+14.5f,10,0xffffff);
        }
        image=p.sortie(24*e,210*e,W,H);
        return image;
    }
private:
    int nb=0,tour=0,tours=0,parTour=0,periode=-1;
    bool ouvert=false;
    double temps=-1,longueur=0,pas=1;
    std::array<Concurrent,12> voitures{};
    std::array<int,12> ordre{};
    std::vector<Passage> passages;
    Carte image{};
    Affiche affiche{};
    float largeur=0,hauteur=0;
    static constexpr uint32_t couleurs[]={0xe92c20,0x3573d8,0x49a67a,0xffb51b,0x613a89,0xe1e7eb,
                                          0xfe721e,0x5b687c,0xaf1837,0x76a6d8,0xd1df49,0x48a58e};
    static constexpr uint32_t cercles[]={0xffd21c,0x24cd75,0x3897ff,0xd5f8ff};
    static constexpr const char* lettres[]={"S","I","P","N"};
    static const std::array<std::string,12>& codes(){
        static const auto noms=[](){
            std::array<std::string,12> resultat;
            resultat[0]="VOUS";
            for(int i=1;i<12;i++){
                std::string nom=Championnat::pilote(i);
                resultat[i]=nom.substr(nom.rfind(' ')+1,3);
                for(auto& c:resultat[i])c=char(std::toupper(static_cast<unsigned char>(c)));
            }
            return resultat;
        }();
        return noms;
    }
    int index(int i,int k)const{return i*2*parTour+k%(2*parTour);}
    static std::string secondes(double t){
        if(t<0)return "—";
        auto ms=std::llround(t*1000);
        return texte("+%lld,%03lld",ms/1000,ms%1000);
    }
    std::string ecart(int r)const{
        const auto& v=voitures[ordre[r]];
        if(v.abandon)return "Abandon";
        if(v.stand)return "Stand";
        if(temps<=0)return "";
        if(!r)return "TÊTE";
        int id=ordre[r-1];
        const auto& devant=voitures[id];
        if(v.heureArrivee>0&&devant.heureArrivee>0)return secondes(v.heureArrivee-devant.heureArrivee);
        const int k=v.dernier.boucle;
        if(k<0||devant.dernier.boucle<k)return "—";
        int retard=ouvert?0:(devant.dernier.boucle-k)/parTour;
        if(retard>0)return texte(retard==1?"+%d tour":"+%d tours",retard);
        const auto& passage=passages[index(id,k)];
        // Pas de valeur de remplacement tant qu'il n'y a pas de mesure
        // commune, notamment après un dépassement ou un replacement.
        return passage.boucle==k?secondes(v.dernier.heure-passage.heure):"—";
    }
};
}
