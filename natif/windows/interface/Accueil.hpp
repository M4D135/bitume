#pragma once
#include "Peintre.hpp"

namespace bitume::ui {
inline void filetOr(Peintre& p,bool accueil=false){
    auto bord=accueil?Trace(-19,268).courbe(62,131,288,186,627,102):
                      Trace(-15,253).courbe(116,59,429,203,695,41);
    if(accueil){
        auto lame=bord;
        auto t=p.forme(lame.courbe(246,202,45,138,21,322).vers(-19,331));
        p.fondu(t,{0,268},{560,122},{ton(0,0x422d26),ton(.24f,0x201818),ton(.68f,0x442d23),ton(1,0x926038)});
    }
    auto t=p.forme(bord,false);p.lueur(t,accueil?.55f:.28f);p.filet(t,1.3f,0xffcb71,.86f);
}
inline void marque(Peintre& p,const std::string& sousTitre){
    filetOr(p);
    p.label("BITUME",71,81,68,creme,true,351,false,true,1.44f);
    p.label(sousTitre,84,111,15,creme,false,266);
}
inline void suivant(Peintre& p,float x,float y,float l,float h,const std::string& texte,bool actif=true){
    p.bouton(x,y,l,h,actif);
    p.centre(texte,x+l*.42f,y+h*.63f,h*.38f,l*.70f);
    float a=x+l*.83f,b=y+h*.5f;
    p.trait(a-13,b,a+8,b,4,creme);p.chevron(a+5,b,1,.75f);
}
inline void retour(Peintre& p,float y=907,const std::string& titre="Retour"){
    p.trait(81,y-10,104,y-10,3.8f,creme);
    p.chevron(83,y-10,-1,.61f);p.label(titre,124,y,29,creme,true,173);
}
inline void bas(Peintre& p,const std::string& texte=""){
    auto socle=p.forme(Trace(-41,933).courbe(196,762,523,915,1044,922).vers(1549,1031).vers(-41,1031));
    p.fondu(socle,{234,847},{229,970},{ton(0,0xa27b61),ton(.16f,0x49332b),ton(.59f,0x2d201b),ton(1,0x140e0b)});
    p.filet(socle,2,0xecbd8e,.45f);retour(p,927);
    if(!texte.empty())p.label(texte,331,925,18,sable,false,638);
}
inline void etapes(Peintre& p,const Navigation& n,int actif){
    const char* noms[]={n.mode==1?"01   Saison":"01   Circuit","02   Conditions","03   Garage et pilotes","04   Départ"};
    auto m=p.matrice;
    for(int i=3;i>=0;i--){
        bool compact=n.page!=Page::Parcours;
        auto [x,y,l,dy,h]=Etape(i,compact);
        p.bouton(x,y,l,h,i==actif,dy);
        if(compact&&n.survole==i)p.filet(p.forme(etape(i,true)),2,ocre);
        p.local(x+l*.5f-9,y+h*.68f+dy*.41f,-dy/l*37);
        p.centre(noms[i],0,0,compact?22:25,l-43);p.repere(m);
    }
}
inline void damier(Peintre& p,Couleur c){
    p.trait(0,-34,-10,13,2.4f,c);
    for(int i=0;i<5;i++)for(int j=0;j<3;j++)
        if((i+j)%2==0)p.cadre(11.f*i-2*j+2,11.f*j-33,11.3f,11.3f,0,c);
}
inline void roue(Peintre& p,Couleur c){
    auto m=p.matrice;
    for(int i=0;i<8;i++){
        p.local(0,0,float(i*45));p.cadre(-4,-24,8,10,1,c);p.repere(m);
    }
    p.disque(0,0,17,c);p.disque(0,0,9,0x412f26);
}
inline void icone(Peintre& p,int i,Couleur c){
    if(!i){damier(p,c);p.trait(75,-43,64,13,2,ocre);}
    if(i==1){
        p.disque(24,-28,9,c,.66f);p.cadre(7,-17,34,19,9,c,.66f);
        p.disque(4,-22,9,c);p.cadre(-16,-11,36,19,9,c);
    }
    if(i==2){auto m=p.matrice;p.local(2,-13);roue(p,c);p.repere(m);}
}
// Seul à l'écran pendant le chargement du jeu, puis à la même place sur l'accueil.
inline void titre(Peintre& p){
    filetOr(p,true);
    p.label("BITUME",71,102,75,creme,true,402,false,true,1.44f);
    p.label("C O U R S E    P R O C É D U R A L E",94,135,15,0xc3a17e,true,254);
}
inline void accueil(Peintre& p,const Navigation& n){
    p.voile(0,318,.54f,0);p.voile(734,950,0,.47f);
    titre(p);
    auto archeBase=p.forme(Trace(344,268).courbe(416,178,673,156,873,152)
        .courbe(1085,149,1305,179,1390,220).arc(1410,230,1399,256).vers(1373,321)
        .courbe(1073,247,717,220,423,353));
    p.ombre(archeBase,1,7,.35f);
    p.fondu(archeBase,{705,150},{705,297},{ton(0,0x5e493e),ton(.34f,0x372a25),ton(1,0x211511)});
    p.filet(archeBase,1.2f,0xce9b70,.27f);
    auto m=p.matrice;
    for(int k=3;k>=0;k--){
        float x=595.f+226*k,y=arche(x);auto t=p.forme(onglet(k));
        p.volume(t,x,y,78,pente(x),n.mode==k);
        if(n.survole==k)p.filet(t,2,ocre,.86f);
        p.local(x,y+41,atanf(pente(x))*57.2958f);
        p.centre(modes[k],0,10,k%2?28:31,194,n.disponible(k)?(k==n.mode?creme:sable):0x978073);
        p.repere(m);
    }
    for(int i=2;i>=0;i--){
        auto t=p.forme(lame(i));float y=i==0?269:i==1?439:590;
        bool actif=i==n.selection;
        p.local(-7,i==0?-20:-13);p.ombre(t,0,15);
        p.fondu(t,{41,y},{436,y-138},{ton(0,0x372924),ton(.52f,0x513b30),ton(.87f,0x8c654a),ton(1,0xf5c38b)});
        p.filet(t,1,0xfedcb0,.5f);p.repere(m);
        p.volume(t,181,y,i?146:161,-.206f,actif,true);
        p.local(i==0?99:i==1?87:91,i==0?380:i==1?553:706,i==0?-11:-12.5f);
        auto c=actif?creme:i==1&&!n.multiActif?0x958477:sable;
        icone(p,i,c);
        if(i==0)p.label("Solo",105,7,62,c,true,221);
        if(i==1)p.label("Multijoueur",65,6,40,c,true,235);
        if(i==2)p.label("Réglages",58,1,44,c,true,219);
        p.repere(m);
    }
    auto pied=p.forme(Trace(-28,904).courbe(190,774,487,927,823,960).vers(-28,978));
    p.fondu(pied,{116,845},{106,948},{ton(0,0xa37e56),ton(.19f,0x3f2d23),ton(1,0x1d1614)});
    p.filet(pied,1.4f,0xffc583,.65f);
    p.label("Entrée   Choisir",39,922,18,sable,false,144);
    p.label("Tab   Mode",204,922,18,sable,false,108);
    p.label("D   Départ rapide",328,922,18,sable,false,194);
    // David, 19/12/2026 : « le FERRO sur l’écran titre ça veut rien dire
    // c’est m4d135 mon pseudo, avec pti logo qui est sur mon github ».
    const auto version=n.installee.substr(0,n.installee.find(' '));
    p.avatar(1288,917,11);
    p.label(std::string(bitume::signature::pseudo)+(version.empty()?"":"   ·   "+version),1306,923,17,sable,false,200);
    if(const auto annonce=n.maj.annonce();!annonce.empty()){
        const auto z=Navigation::annonceMaj();
        p.cadre(z.x,z.y,z.l,z.h,12,0x100c09,.82f);
        p.cadre(z.x,z.y+10,4,z.h-20,2,ocre);
        if(n.survole==7){
            D2D1_ROUNDED_RECT r={{z.x,z.y,z.x+z.l,z.y+z.h},12,12};
            p.cible->DrawRoundedRectangle(r,p.brosse(ocre,.9f),1.8f);
        }
        p.label(annonce,z.x+22,z.y+32,20,creme,true,262);
        p.cadre(z.x+305,z.y+11,32,28,6,ocre);
        p.centre("U",z.x+321,z.y+32,20,24,0x100c09);
    }
}
}
