#pragma once
#include "Accueil.hpp"
#include "Atelier.hpp"
#include "Plan.hpp"

namespace bitume::ui {
struct Diorama {
    static void monoplace(Peintre& p){
        p.disque(-4,6,26,0x1b110d,.77f,6);
        for(int sx:{-1,1})for(int sy:{-1,1})p.cadre(sx*14-5,sy*8-5,10,9,3,0x1b1611);
        for(float sx:{-14.f,14.f}){
            p.cadre(sx-4,-13,8,2,1,0x765844);p.cadre(sx-4,9,8,2,1,0x774938);
        }
        p.cadre(-21,-7,31,12,4,0xad2813);p.cadre(-21,-7,30,3,1,0xf66330);
        p.cadre(6,-3,19,6,2,0xfde5c6);p.cadre(20,-10,5,20,1,creme);
        p.cadre(-24,-11,5,21,1,0xca3019);p.cadre(-4,-6,9,9,4,0x231914);
        p.cadre(-3,-8,7,5,2,0xe6b984);p.cadre(1,-7,3,4,1,0x481e0a);
    }
    static void ile(Peintre& p,Atelier& atelier,const Circuit& c,const Plan& plan,float x,float y,float taille){
        if(plan.ruban.empty())return;
        auto initial=p.matrice;p.local(x,y,0,taille);auto m=p.matrice;
        auto base=p.forme(plan.bord),piste=p.forme(plan.ruban,!c.ouvert);
        auto visible=[&](float px){return x+px*taille>-400&&x+px*taille<1912;};
        for(int k:{26,23,5,2}){
            p.local(0,float(k));
            if(k==26){
                p.ombre(base,-8,15);p.aplat(base,0x130e0b);p.filet(base,1.4f,0x77583e);
            }else{
                p.fondu(base,{-380,110},{420,-80},{ton(0,k==23?0x201610:k==5?0x493326:0x765741),
                        ton(1,k==23?0x553928:k==5?0x845d43:0xe9ac68)});
            }
            p.repere(m);
        }
        bool neige=c.biome=="baikal"||c.biome=="hiver",sec=c.biome=="sierra";
        p.fondu(base,{-110,175},{40,-240},{ton(0,neige?0x998e82:sec?0x66371c:0x392d17),
                ton(1,neige?0xf9dfc2:sec?0xe5a869:0xa18648)});
        ComPtr<ID2D1BitmapBrush> texture;
        verifierDessin(p.cible->CreateBitmapBrush(atelier.sol.Get(),&texture));
        texture->SetTransform(Matrice::Translation(-512,-256));
        p.cible->FillGeometry(base.Get(),texture.Get());
        p.filet(piste,41,0x201c15,.51f);p.filet(piste,36,0x9b815b);
        p.filet(piste,31,0xcac1ab);p.filet(piste,29,0x50443d);
        // Vibreurs sur l’intérieur des courbes et fin trait de rive.
        const auto& r=plan.ruban;
        std::vector<uint8_t> asphalte(340*170);
        auto cellule=[](float x,float y){return std::clamp(int(85+y/3),0,169)*340+std::clamp(int(170+x/3),0,339);};
        float cumul=0;
        for(int i=0;i<int(r.size());i++){
            auto a=r[i];int n=int(r.size());
            for(int j=-7;j<=7;j++)for(int k=-7;k<=7;k++)if(j*j+k*k<=49)asphalte[cellule(a.x+j*3,a.y+k*3)]=1;
            if(i==0||i==n-1)continue;
            auto b=r[i-1],d=r[i+1];float dx=d.x-b.x,dy=d.y-b.y,l=std::max(.01f,hypotf(dx,dy));
            cumul+=hypotf(a.x-b.x,a.y-b.y);
            int k=std::clamp(n/170,2,32);
            if(c.ouvert&&(i<k||i+k>=n))continue;
            auto u=r[(i+n-k)%n],v=r[(i+k)%n];
            float courbe=(a.x-u.x)*(v.y-a.y)-(a.y-u.y)*(v.x-a.x);
            if(fabsf(courbe)>2){
                float cote=std::copysign(15.4f,courbe)/l;
                p.trait(b.x-dy*cote,b.y+dx*cote,a.x-dy*cote,a.y+dx*cote,3.8f,int(cumul/7)%2?0xf3cf99:0xb4321a);
            }
        }
        p.filet(piste,26,0x7d6a57);p.filet(piste,23,0x65594f);
        auto g=p.lineaire({-330,200},{234,-150},{ton(0,0x514549),ton(1,0xaf9078)});
        p.cible->DrawGeometry(piste.Get(),g.Get(),21);
        texture->SetOpacity(.18f);p.cible->DrawGeometry(piste.Get(),texture.Get(),21);
        p.filet(piste,.67f,0xeed6aa,.29f);
        constexpr size_t nuances=Atelier::nuances;
        int i=int(std::max_element(r.begin(),r.end(),[](auto a,auto b){return a.y<b.y;})-r.begin());
        // La grille contient la hauteur libre au-dessus de chaque pied.
        // On vérifie toute la largeur du houppier pour dégager aussi les vibreurs.
        for(int j=0;j<int(asphalte.size());j++)
            asphalte[j]=asphalte[j]?0:1+(j>=340?asphalte[j-340]:0);
        auto libre=[&](float px,float py,float l,float h){
            int fin=cellule(px+l*.5f,py);
            for(int j=cellule(px-l*.5f,py);j<=fin;j++)if(3*asphalte[j]<h+3)return false;
            return true;
        };
        bool alpin=neige||c.biome=="montagne"||c.biome=="fjord";
        struct Arbre {float x,y,l,h;size_t genre;};
        std::vector<Arbre> bois;
        const bool clairseme=c.biome=="cote"||c.biome=="ovale";
        const int essais=sec||c.id=="marseille"?0:neige?170:clairseme?560:1750;
        bois.reserve(essais/3);
        // Une graine par emplacement. Le cadrage partiel des îlots latéraux
        // n’influe pas sur les essences ni sur leur place à l’ouverture.
        const uint32_t graine=uint32_t(c.points.size())*371+237;
        for(int essai=0;essai<essais;essai++){
            Generateur rand{graine+0x9e3779b9u*uint32_t(essai)};
            float px=rand()*990-495,py=rand()*428-214;
            if(!visible(px)||!asphalte[cellule(px,py)]||!plan.bord.contient(px,py))continue;
            if(fabsf(px-r[i].x)<45&&py>r[i].y-10)continue;
            float densite=.56f+.23f*sinf(px*.038f+py*.026f)+.22f*cosf(py*.052f-px*.013f);
            if(rand()>densite+.21f)continue;
            size_t espece=(alpin||rand()<.13f)?2:rand()<.50f?0:1;
            size_t nuance=(c.biome=="asie"&&espece!=2)?2+size_t(rand()*2):size_t(rand()*nuances);
            float h=(23+rand()*36)*(.68f+.48f*densite)*(1+py*.00085f);
            float l=h*(espece==2?.62f:espece==0?1.f:.665f)*(.91f+.18f*rand());
            // Le pied du hêtre se trouve à 35 % de la silhouette. Recadrer aussi
            // le test de dégagement pour garder le tracé entier en miroir.
            float miroir=(nuance&1)?-1.f:1.f;
            float centre=px+(espece==1?.147f:espece==2?-.033f:0.f)*miroir*l;
            if(rand()<.18f||!libre(centre,py,l,h)){
                // La lisière au premier plan descend jusqu’aux noisetiers.
                espece=3;
                h=7+rand()*12;l=h*(1.80f+.40f*rand());
                centre=px+.06f*miroir*l;
                if(!libre(centre,py,l,h))continue;
            }
            bois.push_back({centre,py,l,h,espece*nuances+nuance});
            p.disque(px,py,l*.20f,0x19100b,.27f,l*.067f);
        }
        p.repere(Matrice(1,0,-1.7f,1,0,0)*m);
        for(auto a:bois){
            float g=a.x+1.7f*a.y-a.l*.5f;
            p.cible->DrawBitmap(atelier.arbres[a.genre].Get(),D2D1::RectF(g,a.y,g+a.l,a.y+.62f*a.h),.21f);
        }
        p.repere(m);p.filet(base,1.25f,0xf6c991,.45f);
        std::sort(bois.begin(),bois.end(),[](auto a,auto b){return a.y<b.y;});
        for(auto a:bois)p.cible->DrawBitmap(atelier.arbres[a.genre].Get(),D2D1::RectF(a.x-a.l*.5f,a.y-a.h,a.x+a.l*.5f,a.y));
        auto a=r[std::max(0,i-1)],b=r[std::min(int(r.size())-1,i+1)];
        p.local(r[i].x,r[i].y,atan2f(b.y-a.y,b.x-a.x)*57.2958f);
        p.repere(Matrice::Scale(.92f,.72f)*p.matrice);monoplace(p);p.repere(initial);
    }
    static void navigation(Peintre& p,const Plan& plan,const Circuit& c){
        for(float x:{235.f,1320.f}){
            int d=x<600?-1:1;
            auto t=p.forme(fleche(x));p.volume(t,x,456,84,0,false);
            p.reflet(t,x+d*22,536,58,27,.97f,3);p.chevron(x,498,d);
        }
        auto t=p.forme(Trace(-360,1020).courbe(-93,953,-91,796,147,796)
            .courbe(623,796,1095,841,1536,699).courbe(1675,654,1784,606,1910,540).vers(1910,704)
            .courbe(1684,809,1495,863,1232,887).courbe(853,925,484,888,178,915)
            .courbe(-45,935,-150,1065,-360,1150));
        p.ombre(t,0,13,.96f);p.fondu(t,{665,795},{668,912},{ton(0,0x684d3b),ton(.08f,0x44342c),
                    ton(.33f,0x30231e),ton(.84f,0x201714),ton(1,0x4a362b)});
        p.reflet(t,1404,748,402,149,.29f);p.reflet(t,90,798,244,98,.24f);p.filet(t,2.2f,0xe6b183,.56f);
        p.reflet(t,85,799,224,34,.97f,3.8f);p.reflet(t,1405,738,447,76,.94f,3.8f);p.reflet(t,1124,895,268,21,.85f,3.8f);
        auto r=p.forme(Trace(-95,982).courbe(4,829,74,813,187,823)
            .courbe(271,831,273,894,391,900).courbe(137,905,46,915,-95,1012));
        p.volume(r,138,818,99,-.09f,false);retour(p,881);
        const char* criteres[]={"Vitesse","Technique","Relief"};
        float notes[]={plan.vitesse/78,plan.virages*240/std::max(1.f,c.longueur),plan.altitude/58};
        auto m=p.matrice;
        for(int i=0;i<3;i++){
            int score=std::clamp(int(std::lround(5*notes[i])),1,5);
            p.local(378+i*254,845-i*i*1.6f,-.745f*i*i);
            if(i)p.trait(-42,-14,-57,29,1.8f,0xffc284,.34f);
            p.label(criteres[i],0,0,23);
            p.repere(Matrice(1,0,-.32f,1,2,15)*p.matrice);
            for(int j=0;j<5;j++){
                float x=j*36;
                p.cadre(x-1,-1,33,15,4,0x170e09);
                p.cadre(x,0,31,11,3,j<score?ocre:0x5a4539);
                p.cadre(x+1,0,29,2.5f,1,0xffdda1,j<score?.9f:.23f);
            }
            p.repere(m);
        }
        p.local(1320,816,-6.9f);suivant(p,-151,-48,324,95,"Conditions");p.repere(m);
    }
    static void dessiner(Peintre& p,Atelier& atelier,const Navigation& nav,const std::vector<Circuit>& liste){
        int choix=nav.circuit,n=int(liste.size());
        const auto& c=liste[choix];const auto& g=liste[(choix+n-1)%n];const auto& d=liste[(choix+1)%n];
        Plan plan(c);atelier.preparer(p.cible);
        p.voile(0,440,.81f,.46f);p.voile(440,950,.46f,.83f);
        ile(p,atelier,g,Plan(g),-78,493,.55f);ile(p,atelier,d,Plan(d),1590,493,.55f);
        ile(p,atelier,c,plan,756,523,.96f);
        marque(p,"C H O I S I R    L E    C I R C U I T");
        p.label(c.nom,291,251,49,creme,true,894);
        p.trait(274,218,252,297,3,ocre);
        auto legende=fmt("%s     ·     %.2f km",c.ouvert?"Point à point":"Circuit fermé",c.longueur*.001);
        std::replace(legende.begin(),legende.end(),'.',',');
        p.label(legende,292,288,23,0xffd9a8);
        auto autre=[&](const std::string& nom,float x){
            size_t sep=nom.size()>17?nom.rfind(' ',nom.size()/2):std::string::npos;
            if(sep==std::string::npos)p.label(nom,x,347,21,creme,true,210);
            else{p.label(nom.substr(0,sep),x,325,21,creme,true,210);p.label(nom.substr(sep+1),x,349,21,creme,true,210);}
        };
        autre(g.nom,40);autre(d.nom,1272);navigation(p,plan,c);etapes(p,nav,0);
    }
};
}
