#pragma once
#include "Accueil.hpp"
#include "Atelier.hpp"

namespace bitume::ui {
inline constexpr Couleur peintures[]={0xe92c20,0x3573d8,0x49a67a,0xffb51b,0x613a89,0xe1e7eb,
                                      0xfe721e,0x5b687c,0xaf1837,0x76a6d8,0xd1df49,0x48a58e};
inline Couleur couleurPilote(int livree,int j){return peintures[j==0?livree:j==livree?0:j];}
inline void panneau(Peintre& p,float y,float l,float h,bool actif=false){
    auto m=p.matrice;p.local(0,y);
    auto t=p.forme(Trace(-70,h+26).courbe(-11,48,21,5,170,3)
         .courbe(419,-6,l-196,3,l-45,12).arc(l+12,14,l-2,52).vers(l-16,h-25)
         .arc(l-24,h+9,l-96,h+5).courbe(l-302,h+1,108,h-31,-70,h+54));
    p.ombre(t,0,9,.79f);
    p.fondu(t,{139,0},{143,h},{ton(0,0x795b47),ton(.07f,0x4e3a2f),ton(.22f,0x382823),
            ton(.79f,0x241c19),ton(.96f,0x372721),ton(1,0x564236)});
    p.fondu(t,{l-250,0},{l,0},{ton(0,0xfedcb4,0),ton(.91f,0xfedcb4,.12f),ton(1,0xfedcb4,.33f)});
    if(actif)p.lueur(t,.36f);
    p.filet(t,actif?2.55f:1.3f,actif?0xffbc63:0xebc19a,actif?.81f:.52f);p.repere(m);
}
inline void signature(Peintre& p,const std::string& titre){
    p.voile(0,312,.72f,0);p.voile(777,950,0,.68f);
    p.label("BITUME",54,60,49,creme,true,251,false,true,1.42f);
    auto t=p.forme(Trace(217,72).courbe(389,65,521,8,891,10),false);
    p.lueur(t,.32f);p.filet(t,1.3f,ocre);
    p.label(titre,54,151,57,creme,true,337);
}
// La forme des touches s’adapte aux commandes qui n’occupent que 40 unités.
inline void touche(Peintre& p,float x,float y,float l,float h,bool actif){
    auto m=p.matrice;
    p.repere(Matrice(1,0,-.28f,1,x+6,y)*m);
    p.cadre(0,4,l,h,8,0x140e0b,.74f);
    if(actif){
        p.cadre(-4,-3,l+8,h+7,11,0xfe8128,.14f);p.cadre(-2,-2,l+4,h+4,10,0xfa7f20,.45f);
    }
    auto g=p.lineaire({0,0},{0,h},{ton(0,actif?0xffb541:0xb3947a),ton(.08f,actif?0x9f4f1b:0x5c493e),
                ton(.7f,actif?0x663016:0x372a25),ton(1,actif?0xac5519:0x483631)});
    D2D1_ROUNDED_RECT z={{0,0,l,h},8,8};
    p.cible->FillRoundedRectangle(z,g.Get());
    p.cible->DrawRoundedRectangle(z,p.brosse(actif?0xffc15d:0xe9c69e,actif?.96f:.25f),actif?2.15f:1.f);
    p.repere(m);
}
inline void glissiere(Peintre& p,Zone z,const Ligne& ligne,bool actif){
    bool etroite=z.l<400;
    float l=z.l-(etroite?0:117),y=z.y+z.h*.5f,x=z.x,fin=x+l*ligne.index/ligne.maximum;
    p.cadre(x,y-7,l,16,8,0xc3a080,.27f);p.cadre(x,y-7,l,13,7,0x100c0b);
    p.cadre(x,y-4,fin-x,8,4,0xf98b12);p.cadre(x,y-4,fin-x,3,2,0xffcf73);
    touche(p,fin-30,y-15,58,30,actif);
    p.cadre(x+l+31,y-18,86,36,13,0x201916);
    p.centre(ligne.valeur,x+l+74,y+8,21,76,sable);
}
inline void choix(Peintre& p,Zone z,const Ligne& l,bool actif){
    if(l.curseur()){glissiere(p,z,l,actif);return;}
    if(l.liste.empty()){
        if(l.regler)suivant(p,z.x,z.y,z.l,z.h,l.valeur);
        else p.centre(l.valeur,z.x+z.l*.5f,z.y+z.h*.67f,22,z.l-18,sable);
        return;
    }
    if(l.defilant()){
        touche(p,z.x+2,z.y,z.l-4,z.h,actif);
        p.centre(l.valeur,z.x+z.l*.5f,z.y+z.h*.66f,22,z.l-108);
        p.chevron(z.x+32,z.y+z.h*.5f,-1,.67f);p.chevron(z.x+z.l-32,z.y+z.h*.5f,1,.67f);
        return;
    }
    float pas=z.l/l.liste.size();
    for(int k=0;k<int(l.liste.size());k++){
        float x=z.x+k*pas;
        if(l.nom=="Livrée"){
            p.disque(x+pas*.5f,z.y+27,18,k==l.index?ocre:0x19130e);
            p.disque(x+pas*.5f,z.y+27,14,peintures[k]);p.disque(x+pas*.5f-3,z.y+20,7,creme,.35f,3);
        }else{
            touche(p,x+2,z.y,pas-4,z.h,k==l.index);
            p.centre(l.liste[k],x+pas*.5f-2,z.y+z.h*.66f,21,pas-17,k==l.index?creme:sable);
        }
    }
}
inline void conditions(Peintre& p,Navigation& n){
    signature(p,"");
    p.label("C O N D I T I O N S   D E   C O U R S E",56,91,14,sable,true,295);
    panneau(p,144,993,97,n.ligne<=1);
    panneau(p,254,972,123,n.ligne==2);panneau(p,388,935,125,n.ligne==3);
    panneau(p,526,905,279,n.ligne>=4&&n.ligne<=6);
    auto m=p.matrice;
    for(int i=0;i<3;i++){
        p.local(115-11*i,321+134*i);
        if(i==0){
            for(int j=0;j<6;j++){
                p.trait(0,-23,0,0,2.4f,sable);p.trait(-6,-17,0,-10,2,sable);p.trait(6,-17,0,-10,2,sable);
                p.local(0,0,60);
            }
        }else if(i==1){
            p.filet(p.forme(Trace(-13,5).courbe(-13,-12,13,-12,13,5),false),3,sable);
            p.trait(-26,8,26,8,3,sable);p.trait(-19,15,19,15,2,sable);
            for(int j=-2;j<=2;j++){
                float a=j*.61f;p.trait(18*sinf(a),5-18*cosf(a),24*sinf(a),5-24*cosf(a),2,sable);
            }
        }else{
            p.filet(p.forme(Trace(-18,2).courbe(-37,0,-29,-19,-15,-15)
                .courbe(-6,-34,14,-28,16,-14).courbe(33,-16,34,2,18,2)),3,sable);
            for(int j=-1;j<=1;j++)p.trait(j*13,10,j*13-6,21,3,sable);
        }
        p.repere(m);p.trait(146-11*i,345+134*i,163-11*i,299+134*i,2,ocre,.72f);
    }
    auto v=n.lignes();
    constexpr float x[]={83,482,181,161,148,118,110},y[]={205,205,332,453,600,675,751},tailles[]={21,21,31,25,31,23,24};
    for(int i=0;i<7;i++){
        auto z=n.zone(n.page,i);auto c=n.ligne==i?ocre:creme;
        p.label(i==3?"Moment de":v[i].nom,x[i],y[i],tailles[i],c,true,z.x-x[i]-14);
        if(i==3)p.label("la course",157,482,25,c);
        choix(p,z,v[i],n.ligne==i);
    }
    bas(p);etapes(p,n,1);
    auto z=n.zone(n.page,7);suivant(p,z.x,z.y,z.l,z.h,v[7].valeur);
}
inline void reglages(Peintre& p,Navigation& n){
    signature(p,"RÉGLAGES");
    for(int i=3;i>=0;i--){
        float x=422+240*i;float y=64+7*std::abs(i-1);
        p.bouton(x,y,238,70,i==n.tab,15-i*10);
        p.centre(onglets[i],x+111,y+51-i*4,28,185);
    }
    auto v=n.lignes();
    panneau(p,168,1098,68*float(v.size())+66);
    for(int i=0;i<int(v.size());i++){
        auto z=n.zone(n.page,i);float y=z.y+z.h*.5f;
        if(i)p.trait(97-4*i,y-34,z.x+z.l,y-34,1,0xe8c5a5,.25f);
        p.trait(103-4*i,y+19,117-4*i,y-19,2,ocre,n.ligne==i?1:.4f);
        if(n.ligne==i)p.chevron(69-4*i,y,1,.69f);
        p.label(v[i].nom,131-4*i,y+9,24,n.ligne==i?ocre:creme,true,286);
        choix(p,z,v[i],i==n.ligne);
    }
    bas(p,"Tab   Onglet         ↑  ↓   Réglage         ←  →   Valeur");
}
inline void miseAJour(Peintre& p,Navigation& n){
    signature(p,"MISE À JOUR");
    auto v=n.lignes();
    panneau(p,168,1098,68*float(v.size())+66);
    for(int i=0;i<int(v.size());i++){
        auto z=n.zone(n.page,i);float y=z.y+z.h*.5f;
        if(i)p.trait(97-4*i,y-34,z.x+z.l,y-34,1,0xe8c5a5,.25f);
        p.trait(103-4*i,y+19,117-4*i,y-19,2,ocre,n.ligne==i?1:.4f);
        if(n.ligne==i)p.chevron(69-4*i,y,1,.69f);
        p.label(v[i].nom,131-4*i,y+9,24,n.ligne==i?ocre:creme,true,286);
        choix(p,z,v[i],i==n.ligne);
    }
    std::vector<std::string> notes;
    if(!n.maj.notes.empty()){
        notes.push_back("Nouveautés de la version "+n.maj.version.texte());
        for(size_t i=0;i<n.maj.notes.size()&&i<8;++i)notes.push_back("•   "+n.maj.notes[i]);
    }
    notes.push_back("Version installée    "+n.installee);
    const float yPanneau=448;
    panneau(p,yPanneau,1068,48+32*float(notes.size()));
    for(size_t i=0;i<notes.size();++i){
        const bool entete=!n.maj.notes.empty()&&i==0;
        p.label(notes[i],104-3*float(i),yPanneau+44+32*float(i),entete?24.f:20.f,entete?creme:sable,entete,900);
    }
    bas(p);
    p.label(n.maj.conseil(),331,925,18,sable,false,1120);
}
inline void preparation(Peintre& p,Navigation& n,const std::vector<Circuit>& pistes){
    bool garage=n.page==Page::Garage,partage=n.page==Page::Partage;
    if(garage){
        signature(p,"");p.label("G A R A G E   E T   P I L O T E S",56,91,14,sable,true,300);
    }else signature(p,partage?"MULTIJOUEUR":"CHAMPIONNAT");
    auto v=n.lignes();panneau(p,151,990,73*float(v.size())+60);
    for(int i=0;i<int(v.size());i++){
        auto z=n.zone(n.page,i);
        p.trait(107-i*4,z.y+46,121-i*4,z.y+9,2,ocre,n.ligne==i?1:.46f);
        if(i==n.ligne)p.chevron(74-i*4,z.y+26,1,.67f);
        p.label(v[i].nom,146-i*4,z.y+36,27,n.ligne==i?ocre:creme,true,263);
        choix(p,z,v[i],i==n.ligne);
    }
    if(garage)etapes(p,n,2);
    if(n.page==Page::Coupe){
        panneau(p,461,924,394);p.label(saisons[n.coupe],104,522,33);
        for(int i=0;i<n.nombreManches();i++){
            int k=n.pisteManche(i);
            if(k<int(pistes.size()))p.label(fmt("%02d    %s",i+1,pistes[k].nom.c_str()),101,562+i*30,22,i?creme:ocre,true,721);
        }
    }
    if(partage){
        panneau(p,679,963,150);
        p.label("Manettes   RT / LT    ·    LB / RB    ·    X caméra",100,739,22);
        p.label("J1  Flèches      J2  ZQSD      J3  IJKL      J4  Pavé numérique",100,786,22,sable);
    }
    bas(p);
}
inline void salon(Peintre& p,Navigation& n,const std::vector<Circuit>& pistes){
    signature(p,"SALON");
    auto& etat=n.salon;
    auto v=n.lignes();panneau(p,151,990,73*float(v.size())+62);
    int piste=etat.ouvert?etat.circuit:n.circuit;
    if(piste>=0&&piste<int(pistes.size())){
        if(etat.ouvert)v[3].valeur=pistes[piste].nom;
        else if(!n.ongletSalon)v[2].valeur=pistes[piste].nom;
    }
    for(int i=0;i<int(v.size());i++){
        auto z=n.zone(n.page,i);
        p.trait(107-i*4,z.y+46,121-i*4,z.y+9,2,ocre,n.ligne==i?1:.46f);
        if(i==n.ligne)p.chevron(74-i*4,z.y+26,1,.67f);
        p.label(v[i].nom,146-i*4,z.y+36,27,n.ligne==i?ocre:creme,true,263);
        if(i==2&&!etat.ouvert&&n.ongletSalon){
            for(int j=0;j<4;j++){
                float x=z.x+j*117.f;
                touche(p,x,z.y,111,z.h,n.ligne==i&&j==n.lettreSalon);
                p.centre(v[i].valeur.substr(j,1),x+54,z.y+40,33,83);
            }
        }else choix(p,z,v[i],n.ligne==i);
    }
    p.cadre(1012,175,444,220,22,0x1b1310,.88f);
    p.label(etat.ouvert?(etat.hote?"HÔTE":"INVITÉ"):"EN LIGNE",1051,231,28,ocre);
    if(etat.ouvert)p.label(etat.code,1051,301,52,creme,true,338);
    else{
        p.label(n.ongletSalon?"Rejoignez une partie avec":"Invitez vos amis avec le code",1051,277,22,creme,false,372);
        p.label(n.ongletSalon?"le code reçu de l’hôte.":"à quatre lettres du salon.",1051,312,22,creme,false,372);
    }
    std::string info=etat.reconnexion>0?fmt("Reconnexion %d / 3",etat.reconnexion):etat.message;
    std::replace(info.begin(),info.end(),'\n',' ');std::replace(info.begin(),info.end(),'\r',' ');
    if(info.empty()&&etat.ouvert)info=etat.connecte?"Connecté":"Connexion en cours…";
    p.label(info,1051,365,21,sable,false,368);
    if(!etat.ouvert&&n.ongletSalon){
        p.label("Code de quatre lettres de A à Z, sauf I et O.",113,575,23);
        p.label("Manette     A    Saisir       ↑  ↓    Lettre       ←  →    Position",113,619,21,sable);
        p.label("Validez ensuite le bouton Rejoindre le salon.",113,667,21,sable);
    }
    bas(p,etat.ouvert?"Échap   Quitter le salon":"Tab   Créer / Rejoindre");
}
inline void pause(Peintre& p,Navigation& n,Atelier& atelier){
    signature(p,"PAUSE");auto v=n.lignes();atelier.pneusStand(p.cible);
    p.bouton(463,418,978,77,false,13);p.bouton(455,334,1019,105,false,19);
    for(int k=0;k<4;k++){
        float cx=636+238*k,cy=362-8*sinf(k*.96f);
        bool actif=k==n.choixPneus;
        p.disque(cx,cy+4,93,actif?0xffaa29:0x100b09,.92f,17);
        p.disque(cx,cy+4,89,actif?0xa64a0c:0x100b09,.96f,13);
        float h=actif?221.f:199.f;
        p.cible->DrawBitmap(atelier.roues[k].Get(),D2D1::RectF(cx-h*.414f,cy+5-h,cx+h*.414f,cy+5));
        if(actif)touche(p,cx-98,cy+18,200,47,true);
        p.centre(pneus[k],cx,cy+49,25,187);
    }
    if(n.joueurs>1){
        for(int k=0;k<n.joueurs;k++){
            float x=550+106*k;
            touche(p,x,444,98,42,k==n.selectionStand);p.centre(fmt("J%d",k+1),x+46,472,22,82);
        }
        p.centre("Tab    Choisir le pilote",1188,476,21,318,sable);
    }else p.centre("Pneus au prochain arrêt",989,476,25,479,sable);
    for(int i=0;i<int(v.size());i++){
        auto z=n.zone(n.page,i);
        p.bouton(-47,z.y-9,z.l+59,z.h,i==n.ligne,24);
        auto m=p.matrice;p.local(85,z.y+61,-3.5f);
        if(i==1){p.local(-19,-1,0,.75f);damier(p,creme);}
        else if(i==2){p.local(-5,-5,0,.85f);roue(p,creme);}
        else p.chevron(-6,-7,i==4?-1:1,.84f);
        p.repere(m);p.local(124,z.y+69,-3.5f);p.label(v[i].nom,0,0,34,creme,true,344);p.repere(m);
    }
    p.label("P    Reprendre           Échap    Accueil",49,917,18,sable,false);
}
}
