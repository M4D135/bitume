#pragma once
#include "Panneaux.hpp"
#include "Ecarts.hpp"
#include "Feux.hpp"

namespace bitume::ui {
inline std::string horloge(double t){
    int cs=int(std::max(0.,t)*100+.5);
    return fmt("%d:%02d,%02d",cs/6000,cs/100%60,cs%100);
}
inline std::string decimal(std::string s){
    std::replace(s.begin(),s.end(),'.',',');return s;
}
inline std::string nomPilote(const Navigation& n,int i){
    constexpr const char* noms[]={"VOUS","CAS","VAR","MOR","BRA","DEL","OKA","VAN","FER","LIN","DUV","KOW"};
    if(n.demonstration)return i?noms[i]:"AUB";
    return i<n.joueurs?(n.joueurs==1?"VOUS":fmt("J%d",i+1)):noms[i];
}
inline std::array<int,12> ordre(const Navigation& n,int participants){
    std::array<int,12> liste{};
    for(int i=0;i<12;i++)liste[i]=i;
    std::sort(liste.begin(),liste.begin()+participants,[&](int a,int b){return n.infos[a].rang<n.infos[b].rang;});
    return liste;
}
inline void compteTours(Peintre& p,const Navigation& n,const Circuit& c,const Course& course,int j,float w){
    const auto& pilote=course.pilotes[j];const auto& t=n.infos[j];
    bool solo=course.participants==1;
    auto m=p.matrice;p.local(24,22);
    p.cadre(0,0,392,102,14,fond,.81f);
    p.cadre(12,6,365,2,1,0xdb4d32);
    p.label(solo?"CHRONO":"POSITION",18,32,12,creme,false);p.label("TOUR",135,32,12,creme,false);
    p.label("RAPPORT",233,32,12,creme,false);p.label("KM/H",324,32,12,creme,false);
    p.label(solo?"Solo":fmt("%d/%d",t.rang?t.rang:course.position,course.participants),14,73,34);
    p.label(fmt("%d/%d",std::min(pilote.tour,course.tours),course.tours),130,73,34);
    // Même affichage que le jeu Web : R en marche arrière, N au point mort.
    p.label(pilote.rapport<0?"R":pilote.rapport?fmt("%d",pilote.rapport):"N",242,73,34,ocre);
    p.label(fmt("%03d",int(std::abs(pilote.vitesse)*3.6f+.5f)),302,73,34);
    // Voyant de passage du Web : la barre clignote au régime de changement,
    // 12 100 tr/min en boîte manuelle, 12 600 en automatique (conduite.js).
    const bool manuelle=!n.boiteAuto&&!n.piloteAuto;
    const bool passer=pilote.rapport>0&&pilote.rapport<6&&pilote.regime>(manuelle?12100.f:12600.f);
    const float eclat=passer&&std::fmod(n.horlogeTemoin,.12)>=.06?.35f:1.f;
    for(int i=0;i<26;i++){
        const bool allume=i<pilote.regime/500;
        p.cadre(15+i*14,87,11,5,2,allume?(i<20?ocre:0xf9492c):0x55565b,allume?eclat:1.f);
    }
    p.local(0,108);p.cadre(0,0,392,62,12,fond,.81f);
    if(t.stand){
        p.label(t.stand==2?decimal(fmt("SERVICE    %.1f s",t.reste)):t.stand==1?"VOIE DES STANDS":"SORTIE DES STANDS",14,24,17,ocre);
        p.label(fmt("Box   %+.0f m    /    Limite   %.0f km/h",std::remainder(n.sBox-pilote.s,std::max(1.f,c.longueur)),n.vitesseStand*3.6),14,49,18);
    }else{
        p.label(fmt("J%d    %s",j+1,pneus[std::clamp(t.gomme,0,3)]),15,26,19,ocre,true,174);
        p.label(fmt("Santé   %.0f %%",t.sante*100),197,25,16,creme,false);
        p.label(fmt("Usure max.   %.0f %%",t.usure*100),16,49,15,creme,false);
        p.label(t.essence>=0?fmt("Essence   %.0f L",t.essence):t.tourValide?"Tour valide":"Tour annulé",197,49,15,creme,false);
        for(int i=0;i<4;i++){
            float h=36*std::clamp(1-t.usures[i],0.f,1.f);
            p.cadre(350+i*8,13,5,36,2,0x454954);
            p.cadre(350+i*8,49-h,5,h,2,t.usures[i]>.7?0xf04736:ocre);
        }
    }
    p.repere(m);
    float l=solo?266:233;p.local(w-24-l,22);
    p.cadre(0,0,l,solo&&n.record.actif?120:90,14,fond,.73f);
    p.label(j?"COURSE":"TOUR",18,34,13,creme,false);
    p.label(horloge(j?course.temps:course.tempsTour),solo?112:82,36,26);
    p.label(solo?"SESSION":"RECORD",18,68,13,creme,false);
    double meilleur=j?t.meilleur:course.meilleur;
    p.label(meilleur>0?horloge(meilleur):"—",solo?112:83,70,21,ocre);
    if(solo&&n.record.actif){
        if(n.record.meteoChangee)p.label("Météo modifiée",18,100,14,ocre,false,230);
        else{
            p.label(n.record.pluie?"REC. PLUIE":"REC. SEC",18,100,13,ocre,false);
            p.label(n.record.temps>0?horloge(n.record.temps):"—",112,102,21,ocre);
        }
    }
    p.repere(m);
}
inline void classement(Peintre& p,const Navigation& n,const Course& course,const Ecarts& ecarts,int j){
    auto m=p.matrice;p.local(24,210);
    p.cadre(0,0,178,26,3,0x151b29,.95f);
    p.aplat(p.forme(Trace(7,18).vers(11,6).vers(21,6).vers(17,18)),0xf3311c);
    int tete=ecarts.ordre[0],tour=course.pilotes[tete].tour;
    std::string titre=ecarts.ouvert?"CLASSEMENT":ecarts.pilotes[tete].arrivee>=0?"ARRIVÉE":
        course.temps<=0?"DÉPART":course.tours>1&&tour>=course.tours?"DERNIER TOUR":fmt("TOUR %d/%d",tour,course.tours);
    p.label(titre,29,18,14,0xfffcf5,true,142);
    p.cadre(0,24,178,2,0,0xef341f);
    int ligne=0,precedent=-1;
    for(int k=0;k<ecarts.nb;k++){
        if(k>2&&std::abs(k+1-ecarts.pilotes[j].rang)>1)continue;
        int i=ecarts.ordre[k];const auto& t=n.infos[i];
        if(k>precedent+1)p.local(0,7);
        float y=26+ligne*22.f;auto couleur=i==j?0x101521:0xfcf7ed;
        p.cadre(0,y,178,21.5f,0,i==j?0xfaf8f1:0x0b101b,i==j?.985f:.9f);
        if(k==0)p.cadre(0,y,23,21.5f,0,0xee311d);
        p.cadre(26,y+3,4,16,.6f,couleurPilote(n.livree,i));
        p.label(fmt("%d",k+1),11,y+16,14,k?couleur:0xffffff,false,20,true);
        p.label(nomPilote(n,i),34,y+16,14,couleur,false,40);
        auto& v=ecarts.pilotes[i];
        if(v.sens&&course.temps-v.changement<3){
            float d=float(v.sens);
            p.aplat(p.forme(Trace(81,y+11-4*d).vers(77,y+11+3*d).vers(85,y+11+3*d)),d>0?0x25bd72:0xf4442c);
        }
        p.label(ecarts.intervalle(k),91,y+15,12,i==j?0x292f38:0xe9e5e0,false,56);
        constexpr Couleur couleurs[]={0xffd21c,0x24cd75,0x3897ff,0xd5f8ff};
        int g=std::clamp(t.gomme,0,3);p.disque(163,y+11,9,couleurs[g]);
        p.disque(163,y+11,7,0x161b23);p.label(std::string(1,pneus[g][0]),163,y+15,10,creme,false,11,true);
        ++ligne;precedent=k;
    }
    p.repere(m);
}
struct Carte {
    const Point* source=nullptr;
    Peintre::Forme trace;
    float x=0,z=0,e=1;
    Coord projeter(const Point& q)const{return {106+(q.x-x)*e,(q.z-z)*e};}
    void dessiner(Peintre& p,const Navigation& n,const Circuit& c,const Course& course,int j,float h){
        const auto& pts=c.points;if(pts.size()<2)return;
        if(!trace||source!=pts.data()){
            source=pts.data();float a=1e9f,b=-a,d=a,f=b;
            for(auto& q:pts){a=std::min(a,q.x);b=std::max(b,q.x);d=std::min(d,q.z);f=std::max(f,q.z);}
            x=(a+b)*.5f;z=(d+f)*.5f;e=std::min(198/std::max(b-a,1.f),176/std::max(f-d,1.f));
            Trace t;
            for(auto& q:pts){
                auto v=projeter(q);
                if(t.empty()||std::hypot(v.x-t.back().x,v.y-t.back().y)>1.5f)t.push_back(v);
            }
            t.push_back(projeter(pts.back()));trace=p.forme(t,!c.ouvert);
        }
        auto m=p.matrice;p.local(24,h-133);
        p.filet(trace,5,0x0c0705,.9f);p.filet(trace,2.4f,creme);
        for(int k=course.participants-1;k>=-1;k--){
            if(k==j)continue;
            int i=k<0?j:k;
            float s=course.pilotes[i].s;
            if(!c.ouvert&&c.longueur>0)s-=c.longueur*std::floor(s/c.longueur);
            auto it=std::lower_bound(pts.begin(),pts.end(),s,[](const Point& q,float v){return q.distance<v;});
            auto b=it==pts.end()?pts.back():*it,a=it==pts.begin()?b:*(it-1);
            float t=std::clamp((s-a.distance)/std::max(.01f,b.distance-a.distance),0.f,1.f);
            auto u=projeter(a),v=projeter(b);
            float x=u.x+(v.x-u.x)*t,y=u.y+(v.y-u.y)*t,r=i==j?6.5f:3.5f;
            p.disque(x,y,r+1.6f,i==j?creme:0x171312);p.disque(x,y,r,couleurPilote(n.livree,i));
        }
        p.repere(m);
    }
};
inline void route(Peintre& p,const Navigation& n,const Course& course,bool fin){
    auto m=p.matrice;
    p.local(fin?451.f:24.f,fin?342.f:22.f);
    p.cadre(0,0,609,fin?264:186,18,fond,.87f);
    p.label(fin?"FIN DU PARCOURS":"ROUTE SANS FIN",22,35,22,ocre);
    p.label(decimal(fmt("%.2f km",n.distanceRoute*.001)),20,88,42,creme,true,234);
    p.label(decimal(fmt("%.1f s",n.restant)),275,83,32,n.restant<10?0xff7347:creme,true,145);
    p.label(fmt("%d km/h",int(course.pilotes[0].vitesse*3.6)),454,83,26,creme,true,133);
    p.label(fmt("Contrôles   %d     /     Prochain   %.0f m",n.checkpoints,std::max(0.f,n.prochain-n.distanceRoute)),257,34,17,creme,false,330);
    if(!fin){
        const auto& t=n.infos[0];float litres=std::clamp(t.essence,0.f,72.f);
        Couleur accent=litres<10?0xff7748:creme;
        p.cadre(22,103,565,1,0,0x615044,.72f);
        p.label(decimal(fmt("Essence   %.1f L",litres)),22,131,18,accent);
        p.cadre(22,149,152,7,3,0x454954);p.cadre(22,149,152*litres/72,7,3,accent);
        std::string action,conseil;
        bool proche=n.avantStation<240&&n.distanceBox>=-2.35;
        if(t.stand==2){action=fmt("Service    %.1f s",std::max(0.f,t.reste));conseil="Attendez le feu vert";}
        else if(t.stand==3||(t.stand==1&&n.distanceBox< -2.35)){
            action=t.stand==3?"Sortie de station":"Box dépassé";conseil="Rejoignez la route sous le limiteur";
        }else if(t.stand==1||(proche&&n.avantStation<=0)){
            action=n.distanceBox>2.35?fmt("Box dans %.0f m",n.distanceBox):"Immobilisez la voiture";
            conseil=std::abs(n.ecartBox)>1.15?fmt("%.1f m à %s",std::abs(n.ecartBox),n.ecartBox>0?"droite":"gauche"):"Restez dans l’axe";
            conseil+="    ·    40 km/h max.";
        }else{
            const char* cote=n.coteStation<0?"gauche":"droite";
            if(!n.coteStation)action="Station au-delà de 5 km";
            else if(n.distanceBox< -2.35)action="Station dépassée";
            else if(n.avantStation>=1000)action=fmt("Station à %s    %.1f km",cote,n.avantStation*.001);
            else action=fmt("Station à %s    %.0f m",cote,std::max(0.f,n.avantStation));
            const char* stations[]={"Éteinte","Nuit","Crête","Port"};
            conseil=litres==0?"Réservoir vide":proche?"Ralentissez avant l’entrée":fmt("F8    Radio     %s",stations[n.station]);
        }
        p.label(decimal(action),211,131,20,proche||t.stand?ocre:accent,true,375);
        p.label(decimal(conseil),211,163,17,accent,false,375);
    }else{
        p.label(n.cause=="panne"?"Panne sèche":n.cause=="temps"?"Temps écoulé":n.cause=="feu"?"Incendie":"",25,158,24,ocre);
        p.label("Entrée   Rejouer             Échap   Retour",26,224,21);
    }
    p.repere(m);
}
inline void resultats(Peintre& p,const Navigation& n,const Circuit& c,const Course& course){
    p.voile(0,950,.62f,.78f);
    if(n.mode==3)route(p,n,course,true);
    else{
        signature(p,"ARRIVÉE");
        p.label(n.mode==1?fmt("%s    ·    Manche %d / %d",saisons[n.coupe],n.manche+1,n.nombreManches()):c.nom,472,131,38,creme,true,912);
        float x=173;
        if(n.mode==2&&n.record.actif){
            p.label(n.record.meteoChangee?"Météo modifiée":n.record.nouveau?"Nouveau record":n.record.pluie?"Record sous la pluie":"Record sur piste sèche",173,407,31,ocre);
            if(n.record.temps>0)p.label(horloge(n.record.temps),612,407,31);
        }
        auto liste=ordre(n,course.participants);
        if(n.mode==1&&n.finChampionnat){
            std::stable_sort(liste.begin(),liste.begin()+course.participants,[&](int a,int b){return n.scores[a]>n.scores[b];});
        }
        p.cadre(135,193,1244,65,12,fond,.9f);
        p.label("RANG",x,235,19,sable,false);p.label("PILOTE",x+170,235,19,sable,false);
        p.label("TEMPS",x+439,235,19,sable,false);p.label("MEILLEUR TOUR",x+740,235,19,sable,false);
        if(n.mode==1)p.label("POINTS",x+1014,235,19,sable,false);
        for(int i=0;i<course.participants;i++){
            int k=liste[i];auto& t=n.infos[k];float y=265+43*i;auto couleur=k<n.joueurs?ocre:creme;
            p.cadre(135,y,1244,40,6,fond,.78f);p.cadre(135,y,9,40,3,couleurPilote(n.livree,k));
            p.label(fmt("%02d",i+1),x,y+29,24,couleur);
            p.label(nomPilote(n,k),x+170,y+29,24,couleur);
            p.label(t.abandon?"Abandon":t.temps>0?horloge(t.temps):k?"—":horloge(course.temps),x+439,y+29,24,couleur);
            p.label(t.meilleur>0?horloge(t.meilleur):"—",x+740,y+29,24,couleur);
            if(n.mode==1)p.label(fmt("%d",n.scores[k]),x+1014,y+29,24,couleur);
        }
    }
    retour(p,897,"Accueil");
    suivant(p,898,826,442,97,n.salon.course?"Accueil":n.mode==1?(n.finChampionnat?"Accueil":"Manche suivante"):"Rejouer");
}
inline void lectureReprise(Peintre& p,const Navigation& n){
    p.cadre(194,801,1124,125,17,fond,.87f);
    p.label("REPRISE",223,847,28,ocre);
    p.label(decimal(fmt("%.1f / %.1f s",n.curseurReprise,n.dureeReprise)),416,847,25,creme,true,200);
    p.label(n.lecture?"Espace    Pause":"Espace    Lire",671,846,19,creme,false);
    p.label("←  →    ± 1 s       V    Caméra       Échap    Retour",871,846,19,creme,false,411);
    p.cadre(226,877,1056,9,4,0x6a625b);
    float t=float(std::clamp(n.curseurReprise/std::max(.001,n.dureeReprise),0.,1.));
    p.cadre(226,877,t*1056,9,4,ocre);p.disque(226+t*1056,881,10,creme);
}
// Moteur trop chaud, voiture abîmée, feu, explosion : ce qui se passe et ce
// qu'il reste à faire, en haut de la vue du pilote concerné.
inline bool annonceFeu(Peintre& p,const Navigation& n,const Course& course,int j,float w){
    const auto& t=n.infos[size_t(j)];
    const auto a=alerteFeu(course.pilotes[size_t(j)],t.sante,t.stand==2,n.mode==3,n.stands,
                           !n.salon.course&&explosionFinale(course,n.joueurs));
    if(!a.etat)return false;
    // Sur la Route sans fin, le tableau de gauche s'étend jusqu'à 633.
    auto m=p.matrice;p.local(std::max(w*.5f-300,n.mode==3?657.f:0.f),92);
    p.cadre(0,0,600,96,14,a.grave?0x2a0805:0x100c09,.88f);
    p.cadre(0,14,6,68,3,a.grave?0xff4326:ocre);
    p.label(a.titre,28,43,30,a.grave?0xff6a45:ocre,true,550);
    p.label(a.consigne,28,76,20,creme,false,550);
    p.repere(m);
    return true;
}
// Drapeaux de course, sous l'annonce de feu s'il y en a une.
inline void annonceDrapeau(Peintre& p,const Navigation& n,const Course& course,int j,float w,bool dessous){
    const auto a=alerteDrapeau(course,course.pilotes[size_t(j)],j);
    if(!a.etat)return;
    const std::string qui=a.etat==4?nomPilote(n,course.bleus[size_t(j)]-1):"";
    auto m=p.matrice;p.local(w*.5f-300,dessous?196.f:92.f);
    p.cadre(0,0,600,84,14,0x100c09,.88f);
    p.cadre(20,20,64,44,5,a.couleur);
    if(a.etat==2)p.label("SC",34,51,25,0x100c09,true);
    p.label(a.titre,106,38,27,a.couleur,true,470);
    p.label(qui+a.consigne,106,68,19,creme,false,470);
    p.repere(m);
}
inline void feuxDepart(Peintre& p,const Navigation& n,int w,int h){
    if(n.feux<0)return;
    p.cadreMenu(Cadre(w,h));
    p.cadre(567,72,378,84,20,0x08090c,.92f);
    for(int i=0;i<5;i++){
        float x=616+70*i;
        p.disque(x,114,31,0x261d1e);p.disque(x,114,27,n.feux>i?0xff3220:0x42161a);
        if(n.feux>i){p.disque(x,114,37,0xff3f15,.21f);p.disque(x,107,21,0xffac79,.24f,17);}
    }
}
inline void instruments(Peintre& p,Carte& carte,Ecarts& ecarts,const Navigation& n,const Circuit& c,const Course& course,int w,int h){
    int colonnes=(n.joueurs>2||(n.joueurs==2&&n.vertical))?2:1;
    int lignes=(n.joueurs>2||(n.joueurs==2&&!n.vertical))?2:1;
    int largeur=w/colonnes,hauteur=h/lignes;
    if(largeur<1||hauteur<1)return;
    float e=std::min(largeur/1512.f,hauteur/950.f);
    float l=largeur/e,b=hauteur/e;
    if(n.mode!=3&&course.participants>1)ecarts.suivre(course,c,n.infos);
    for(int j=0;j<n.joueurs;j++){
        p.repere(Matrice::Scale(e,e)*Matrice::Translation(float((j%colonnes)*largeur),float((j/colonnes)*hauteur)));
        annonceDrapeau(p,n,course,j,l,annonceFeu(p,n,course,j,l));
        if(!n.instruments)continue;
        if(n.mode==3)route(p,n,course,false);
        else{
            compteTours(p,n,c,course,j,l);
            if(n.classement&&course.participants>1)classement(p,n,course,ecarts,j);
            if(n.carte)carte.dessiner(p,n,c,course,j,b);
        }
        if(n.piloteAuto)p.centre("PILOTE AUTOMATIQUE",l/2,b-50,18,333,ocre);
    }
    if(n.salon.course){
        p.cadreMenu(Cadre(w,h));
        p.cadre(545,11,422,44,13,fond,.74f);
        p.centre(n.salon.reconnexion?fmt("Reconnexion %d / 3",n.salon.reconnexion):
                 fmt("En ligne   ·   %d ms    ·    Échap   Quitter",n.salon.rtt),756,40,19,397,sable);
    }
    feuxDepart(p,n,w,h);
}
}
