#pragma once
#include "Tableau.hpp"
#include "Pilotage.hpp"
#include "RetourPilote.hpp"

namespace bitume {
// Les seuils de src/virages.js s'appliquent à l'axe du tracé exporté.
// La courbure est reconstruite par la rotation des vecteurs droits.
struct ViragePilote {
    float debut=0,sommet=0,vitesse=0;
    int sens=0,difficulte=0;
    std::string libelle()const{
        if(difficulte==3)return sens>0?"Épingle à droite":"Épingle à gauche";
        return std::string(sens>0?"Droite":"Gauche")+(difficulte==2?" serrée":" marquée");
    }
    static std::vector<ViragePilote> planifier(const Circuit& c){
        const int n=int(c.points.size())-int(c.ouvert);
        if(n<3||c.longueur<=0)return {};
        float ds=c.longueur/n;
        struct Segment {int a,b,sens;};
        std::vector<Segment> groupes;
        std::vector<float> courbes(n);
        for(int i=0;i<n;++i){
            float k=pilotage::courbure(c.points[i],c.points[(i+1)%c.points.size()],ds);
            courbes[i]=k;
            if(std::abs(k)<1.f/350)continue;
            int sens=k>0?1:-1;
            if(!groupes.empty()&&groupes.back().sens==sens&&groupes.back().b==i)
                groupes.back().b=i+1;
            else groupes.push_back({i,i+1,sens});
        }
        auto integrale=[&](int debut,int fin,int sens){
            double angle=0;
            for(int i=debut;i<fin;++i){
                float k=courbes[i%n];
                angle+=(sens?std::max(0.f,k*sens):std::abs(k))*ds;
            }
            return angle;
        };
        auto fusionner=[&](){
            for(int i=0;groupes.size()>1&&i<int(groupes.size())-int(c.ouvert);){
                int j=(i+1)%int(groupes.size());
                auto& a=groupes[i];auto& b=groupes[j];
                int decalage=j?0:n;
                if(a.sens==b.sens&&(b.a+decalage-a.b)*ds<=36&&integrale(a.b,b.a+decalage,0)<=.08){
                    a.b=b.b+decalage;groupes.erase(groupes.begin()+j);if(!j)i=0;
                }else ++i;
            }
        };
        fusionner();
        std::erase_if(groupes,[&](Segment v){return integrale(v.a,v.b,v.sens)<.08;});
        fusionner();
        std::vector<ViragePilote> plan;
        for(auto g:groupes){
            double angle=integrale(g.a,g.b,g.sens);
            if((g.b-g.a)*ds<14||angle<.30)continue;
            float maximum=0;
            for(int i=g.a;i<g.b;i++)maximum=std::max(maximum,courbes[i%n]*g.sens);
            if(maximum<1.f/180)continue;
            int debut=g.a,plusLong=0;
            float sommet=0;
            for(int i=g.a;i<=g.b;i++){
                if(i!=g.b&&courbes[i%n]*g.sens>=.98f*maximum)continue;
                if(i-debut>plusLong){plusLong=i-debut;sommet=.5f*(debut+i)-g.a;}
                debut=i+1;
            }
            int difficulte=maximum>=1.f/45&&angle>=2?3:maximum>=1.f/85?2:1;
            float vitesse=std::min(86.f,std::sqrt(1.55f*9.81f/(maximum-.00155f*1.55f)));
            plan.push_back({g.a*ds,sommet*ds,vitesse,g.sens,difficulte});
        }
        return plan;
    }
};
struct GuideVirages {
    int index=-1,distance=-1;
    double entree=0,maximum=-1e9;
    std::vector<double> annonces;
    Carte carte{};
    std::array<int,4> cle{};
    bool lire(const Circuit& c,const std::vector<ViragePilote>& plan,const Pilote& p,double progression,
              float pluie,bool actif){
        bool recul=progression<maximum-.75;
        maximum=std::max(maximum,progression);
        if(!actif||p.arrive||p.vitesse<1.5||p.rapport<0||recul){index=-1;return false;}
        if(index>=0&&(progression>entree+plan[index].sommet||progression<entree-440))index=-1;
        if(index<0){
            float d=1e9;
            int choix=-1;
            for(int i=0;i<int(plan.size());i++){
                float delta=plan[i].debut-p.s;
                if(!c.ouvert)delta=pilotage::ramener(c,delta);
                if(delta>=0&&delta<d){d=delta;choix=i;}
            }
            if(choix<0)return false;
            const float adh=std::clamp(1-.34f*pluie,.2f,1.f),v=std::min(120.f,p.vitesse);
            float cible=plan[choix].vitesse*std::sqrt(adh);
            float portee=std::clamp(30+1.8f*v+std::max(0.f,v*v-cible*cible)/(28*adh),70.f,420.f);
            if(d>portee)return false;
            index=choix;entree=progression+d;
        }
        distance=std::max(0,int(std::round((entree-progression)/10))*10);
        if(annonces.size()!=plan.size())annonces.assign(plan.size(),-1e9);
        if(entree<annonces[index]+.5*c.longueur)return false;
        annonces[index]=entree;
        return true;
    }
    Carte dessiner(id<MTLDevice> gpu,float W,float H,float e,const ViragePilote& virage){
        std::array<int,4> k={int(W),int(H),index,distance};
        if(carte.image&&cle==k)return carte;
        Peintre p(gpu,e,352,62);
        p.cadre(CGRectMake(0,0,352,62),12,0x0c1219,.85f);
        unsigned couleur=virage.difficulte==3?0xff6146:virage.difficulte==2?ocre:creme;
        p.cadre(CGRectMake(14,54,324,2),1,couleur);
        p.label(virage.sens>0?"→":"←",14,40,29,couleur,true);
        p.label(virage.libelle(),59,40,23,creme,true,false,184);
        p.label(texte("%d m",distance),257,40,23,couleur,true,false,83);
        cle=k;carte=p.sortie((W-p.w)*.5f,22*e,W,H);
        return carte;
    }
};
// Tableau::peindre fournit, dans cet ordre, compteurs, temps et plan.
// Les rectangles sont normalisés et copiés pour préserver le cache original.
inline void placerInstruments(std::vector<Carte>& cartes,const Preferences& prefs,int camera,float W,float H,float e){
    if(cartes.size()<3)return;
    const bool planche=camera==0&&!prefs.instruments;
    if(planche&&cartes.size()>3)cartes[3].rect.y=22*e/H;
    auto& carte=cartes[2].rect;
    float taille=prefs.tailleCarte==0?.75f:prefs.tailleCarte==2?1.32f:1.f;
    carte.z*=taille;carte.w*=taille;
    bool droite=prefs.coin%2,haut=prefs.coin>=2;
    carte.x=droite?1-15*e/W-carte.z:15*e/W;
    carte.y=haut?(droite?153.f:planche?94.f:204.f)*e/H:1-21*e/H-carte.w;
    // Le classement vertical des douze monoplaces occupe déjà le côté gauche.
    if(!droite&&haut&&cartes.size()>4)carte.x=cartes[4].rect.x+cartes[4].rect.z+6*e/W;
    if(!prefs.carte)cartes.erase(cartes.begin()+2);
    if(planche)cartes.erase(cartes.begin());
}
}
