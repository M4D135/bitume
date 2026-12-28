#pragma once
#include "Monde.hpp"
#include "Pilotage.hpp"
#include <cstdint>
#include <numbers>
#include <numeric>
#include <string>
#include <unordered_map>

// Démonstration de l'accueil, commune à macOS et à Windows. Les plans suivent
// src/realisateur.js, les postes de bord de piste cameraTele et cameraSol de
// src/jeu.js, et leur cadrage telePeloton de src/cinema.js. Rien ici n'agit
// sur la course. Le réalisateur lit un relevé, puis rend une voiture filmée
// et une caméra. Même graine et même course, mêmes plans.
namespace bitume::regie {
inline constexpr double attente=5;        // secondes sans geste sur l'accueil
inline constexpr double apresDrapeau=9;   // le vainqueur reste à l'image
inline constexpr double dureeRoute=180;   // la Route sans fin n'a pas d'arrivée
inline constexpr int tours=3,difficulte=2,routeSansFin=9;
// Les rivaux de Championnat.hpp. La voiture 0 n'est celle de personne : elle
// porte le nom du pilote de démonstration du jeu Web.
inline constexpr const char* pilotes[12]={"N. Aubrac","R. Castagnet","E. Varenne","P. Morvan",
    "L. Brasquet","H. Delacour","T. Okafor","J. Vanmeer","S. Ferrandi","K. Lindgren","M. Duvernet","A. Kowalczyk"};

// mulberry32 du jeu Web.
struct Tirage {
    uint32_t etat=0;
    double operator()(){
        etat+=0x6D2B79F5u;
        uint32_t t=(etat^(etat>>15))*(1u|etat);
        t=(t+(t^(t>>7))*(61u|t))^t;
        return (t^(t>>14))/4294967296.;
    }
};

// Les neuf circuits et la Route sans fin, chacun une fois avant tout retour,
// et jamais deux fois le même de part et d'autre d'un nouveau mélange.
struct Tournee {
    Tirage alea;
    std::vector<int> reste{};
    int derniere=-1;
    int suivante(){
        if(reste.empty()){
            reste.resize(routeSansFin+1);
            std::iota(reste.begin(),reste.end(),0);
            for(size_t k=reste.size()-1;k>0;--k)std::swap(reste[k],reste[size_t(alea()*double(k+1))]);
            if(reste.back()==derniere)std::swap(reste.back(),reste.front());
        }
        derniere=reste.back();
        reste.pop_back();
        return derniere;
    }
};

// Attente sur l'accueil. Le premier passage ne fait qu'armer le délai.
struct Attente {
    double depuis=0;
    bool armee=false;
    void geste(double t){depuis=t;armee=true;}
    bool echue(double t)const{return armee&&t-depuis>=attente;}
    int secondes(double t)const{return std::clamp(int(std::ceil(attente-(t-depuis))),1,int(attente));}
};

struct Voiture {
    double progression=0,tempsFinal=-1;
    float s=0,d=0,vitesse=0,sante=1;
    int rang=1,tour=1;
    bool abandon=false,freine=false,stands=false;
    bool enPiste()const{return tempsFinal<0&&!abandon;}
};
struct Releve {
    std::array<Voiture,12> voitures{};
    std::array<int,12> classement{};
    int nombre=0,tours=1;
    float pluie=0;
    bool feux=false,route=false;
};
// Les télémétries des deux moteurs portent les mêmes noms. Sur la Route sans
// fin, seule la voiture 0 court, les autres rangs sont la circulation.
template<class Etats> Releve relever(const Course& c,const Etats& etats,int feuxAllumes,bool route,float pluie){
    Releve r;
    r.nombre=route?1:std::clamp(c.participants,1,12);
    r.tours=c.tours;r.pluie=pluie;r.feux=feuxAllumes>=0;r.route=route;
    for(int i=0;i<r.nombre;++i){
        const auto& p=c.pilotes[i];
        const auto& e=etats[i];
        r.voitures[i]={e.progression,e.tempsFinal,p.s,p.d,p.vitesse,e.sante,e.position,p.tour,
                       e.abandon,p.feuStop,e.stand!=0};
        r.classement[i]=i;
    }
    std::stable_sort(r.classement.begin(),r.classement.begin()+r.nombre,
                     [&](int a,int b){return r.voitures[a].rang<r.voitures[b].rang;});
    return r;
}

enum class Vue {Tele,Cockpit,Poursuite,Arceau,Arriere,Sol,Peloton};
enum class Motif {Grille,Depart,Duel,Tete,Depassement,Action,Abandon,Freinage,Pluie,Sprint,Arrivee,Honneur,Route};
inline constexpr int nombreVues=7;
inline constexpr bool embarquee(Vue v){return v==Vue::Cockpit||v==Vue::Poursuite||v==Vue::Arceau||v==Vue::Arriere;}
inline constexpr bool posee(Vue v){return v==Vue::Tele||v==Vue::Sol;}
struct Plan {
    Vue vue=Vue::Arceau;
    Motif motif=Motif::Grille;
    int sujet=0;
    double debut=0,fin=0;
    float cote=1,angle=0;
    const char* virage="";
    // Numéro de la caméra dans Rendu.hpp. Les deux postes prennent la vue libre.
    int camera()const{
        constexpr int numeros[nombreVues]={8,0,1,4,6,8,5};
        return numeros[int(vue)];
    }
};
struct Annonce {const char* titre="";int pilote=-1;};

// Une couronne d'arbre vue d'un poste, dans la géométrie du shader « arbre » de
// Piste.metal : une nappe tournée vers l'œil, dont les bords reculent.
struct Ramure {
    // Étendue de part et d'autre du pied, en soixante-quatrièmes de la largeur,
    // sur seize tranches de bas en haut. Relevée sur les détourages du jeu :
    // deux feuillus, un conifère et un buisson.
    static constexpr int8_t silhouettes[4][16][2]={
        {{-3,3},{-3,2},{-3,1},{-9,4},{-22,18},{-20,18},{-20,21},{-27,22},{-27,22},{-25,20},{-24,18},{-20,19},{-19,14},{-20,9},{-14,8},{-1,5}},
        {{-2,1},{-2,2},{0,3},{1,4},{2,5},{-8,18},{-11,28},{-17,29},{-15,31},{-14,32},{-14,33},{-13,33},{-6,30},{-4,28},{0,22},{0,0}},
        {{-2,2},{-2,2},{-13,20},{-21,19},{-23,17},{-20,17},{-20,16},{-17,12},{-17,13},{-14,10},{-10,9},{-12,8},{-10,5},{-8,4},{-6,2},{-5,0}},
        {{-4,18},{-19,18},{-25,31},{-25,32},{-23,30},{-24,34},{-25,32},{-23,32},{-23,32},{-16,27},{-19,27},{-20,27},{-11,18},{-13,19},{-9,15},{-1,15}}};
    float versX=0,versZ=0,distance=0,largeur=0,hauteur=0,base=0;
    int essence=0;
    bool inverse=false;
    Ramure(const Plante& t,V oeil){
        const bool balise=t.d.w>=3;
        const float genre=balise?t.d.w-3:t.d.w,graine=balise?t.d.x*.75487766f:t.d.z;
        essence=genre==2?3:genre==1||genre==sapinDeNoel?2:t.d.x>3.141593f;
        inverse=graine-std::floor(graine)<.5f;
        versX=t.p.x-oeil.x;versZ=t.p.z-oeil.z;
        distance=std::hypot(versX,versZ);
        versX/=std::max(distance,.001f);versZ/=std::max(distance,.001f);
        hauteur=t.p.w;base=t.p.y-oeil.y;
        largeur=hauteur*t.d.y;
        if(!balise&&essence==1)largeur*=.81f;
        if(essence==3)largeur=std::min(largeur,hauteur<2.4f?1.86f:hauteur<6.71f?5.25f:16.f);
    }
    // Le rayon part de l'œil. Rend sa part parcourue à la traversée des feuilles,
    // ou une valeur négative s'il les évite.
    float traversee(V rayon)const{
        const float avance=rayon.x*versX+rayon.z*versZ,travers=(rayon.z*versX-rayon.x*versZ)/largeur;
        if(avance<=1e-4f)return -1;
        float t=distance/avance;
        t=(distance+.48f*largeur*t*t*travers*travers)/avance;
        const float v=(rayon.y*t-base)/hauteur*16;
        if(v<0||v>=16)return -1;
        const float x=64*t*(inverse?-travers:travers);
        const auto& bord=silhouettes[essence][int(v)];
        return x>=bord[0]&&x<=bord[1]?t:-1;
    }
};

class Realisateur {
    static constexpr double jusquAuBout=1e9;
    static constexpr float durees[nombreVues]={7,6,5,6,5,4,5},poidsVues[nombreVues]={12,12,14,11,6,12,12};
    static constexpr double apresVert=2.5;   // le peloton s'élance avant la première coupe
    static constexpr float duel=30,allure=15,arret=6,finale=300,presTete=150;
    struct Virage {float sommet=0;const char* nom="";};
    struct Poste {bool pose=false;float s=0,sol=0;V oeil{};};
    struct Choc {int id=-1;float force=0;double t=0;bool abandon=false;};

    const Circuit* piste=nullptr;
    const Abords* abords=nullptr;
    Tirage alea;
    Releve vu;
    Plan plan;
    Poste poste;
    Choc choc;
    std::array<int,nombreVues> vues{};
    std::array<int,12> ordre{};
    std::vector<Virage> virages;
    std::vector<bool> croisements;
    int numero=0,vainqueur=-1;
    bool sprint=false,neige=false;
    double horloge=0,vert=-1,drapeau=-1,dernierTour=-1,freinage=-1e9,averse=-1e9,masque=-1;

    static float lisse(float x){x=std::clamp(x,0.f,1.f);return x*x*(3-2*x);}
    static V lieu(const Circuit& c,float s,float d,float hauteur=0){
        const auto p=positionPiste(c,s);
        V r=axe(p)+d*droite(p);
        r.y+=hauteur;
        return r;
    }
    static V cap(const Circuit& c,const Pilote& p){
        const V a=simd_normalize(axe(positionPiste(c,p.s+1))-axe(positionPiste(c,p.s-1)));
        return a*std::cos(p.lacet)+droite(positionPiste(c,p.s))*std::sin(p.lacet);
    }
    size_t rang(float s)const{return pilotage::intervalle(*piste,s).a;}

    // ------------------------------------------------ lecture de la piste
    // Mètres libres au-delà du bord, à gauche (0) ou à droite (1).
    float libre(size_t i,int cote)const{
        if(!piste->rails.empty())return piste->rails[i][size_t(cote)]*.1f;
        // Route sans fin : rail à 3,21 m, pieds des portes à 1,80 m. Une
        // station et ses bretelles prennent tout leur côté.
        const auto& p=piste->points[i];
        const float s=p.distance-piste->points.front().distance;
        for(const auto& st:piste->stations)
            if((st.cote>0)==(cote>0)&&s>st.debut-10&&s<st.fin+10)return 0;
        return std::abs(std::remainder(p.distance,1500.f))<6?1.2f:3.f;
    }
    // Deux tronçons voisins, un pont ou un lacet serré : la vue y passerait
    // dans les rails, les remblais ou le tablier de l'autre route.
    void relever(){
        const auto& P=piste->points;
        const size_t n=P.size();
        croisements.assign(n,false);
        virages.clear();
        if(piste->rails.empty())return;
        auto cle=[](float x,float z){return (uint64_t(uint32_t(int(std::floor(x/24))))<<32)|uint32_t(int(std::floor(z/24)));};
        std::unordered_multimap<uint64_t,size_t> cases;
        for(size_t i=0;i<n;++i)cases.emplace(cle(P[i].x,P[i].z),i);
        for(size_t i=0;i<n;++i)for(int a=-1;a<=1&&!croisements[i];++a)for(int b=-1;b<=1;++b){
            auto [debut,fin]=cases.equal_range(cle(P[i].x+24*a,P[i].z+24*b));
            for(;debut!=fin;++debut){
                const auto& q=P[debut->second];
                if(std::hypot(q.x-P[i].x,q.z-P[i].z)<P[i].demiLargeur+q.demiLargeur+8&&
                   std::abs(pilotage::ecart(*piste,q.distance-P[i].distance))>120)croisements[i]=true;
            }
        }
        // src/virages.js : même sens, rayon de 350 m au plus, deux lobes à moins
        // de 36 m réunis. Un virage garde 180 m de rayon, 17° et 14 m au moins.
        struct Lobe {size_t debut,fin;float sens,angle,pic;size_t sommet;};
        std::vector<Lobe> lobes;
        const float pas=piste->longueur/float(n-size_t(piste->ouvert));
        for(size_t i=0;i<n;++i){
            const size_t a=i?i-1:piste->ouvert?0:n-1,b=i+1<n?i+1:piste->ouvert?i:0;
            const float k=a==b?0:pilotage::courbure(P[a],P[b],pas*(a==i||b==i?1:2));
            if(std::abs(k)<1/350.f)continue;
            const float sens=k>0?1:-1;
            if(lobes.empty()||lobes.back().sens!=sens||float(i-lobes.back().fin)*pas>36)
                lobes.push_back({i,i,sens,0,0,i});
            auto& l=lobes.back();
            l.fin=i+1;l.angle+=std::abs(k)*pas;
            if(std::abs(k)>l.pic){l.pic=std::abs(k);l.sommet=i;}
        }
        for(const auto& l:lobes){
            if(l.pic<1/180.f||l.angle<.3f||float(l.fin-l.debut)*pas<14)continue;
            const float rayon=1/l.pic;
            const bool droite=l.sens>0;
            const char* nom=rayon<=45&&l.angle>=2?droite?"Épingle à droite":"Épingle à gauche":
                rayon<=85?droite?"Droite serrée":"Gauche serrée":droite?"Droite marquée":"Gauche marquée";
            virages.push_back({P[l.sommet].distance,nom});
        }
    }

    // --------------------------------------------- postes de bord de piste
    // La corde entre la caméra et la voiture reste dans le couloir libre, au-dessus
    // de la chaussée et du talus, hors des tunnels et des croisements.
    bool degage(V oeil,float depuis,V cible,float vers)const{
        const auto& P=piste->points;
        const int n=int(P.size());
        const float pas=piste->longueur/float(n-int(piste->ouvert)),ecart=pilotage::ecart(*piste,depuis-vers);
        const int origine=int(rang(vers)),a=int(std::floor((std::min(0.f,ecart)-8)/pas)),b=int(std::ceil((std::max(0.f,ecart)+8)/pas));
        const V corde=oeil-cible;
        const float portee=simd_length(corde);
        if(portee>240)return false;
        for(float t=2.5f;t<portee-.8f;t+=2){
            const V x=cible+corde*(t/portee);
            int proche=-1;
            float mini=1e12f;
            for(int k=a;k<=b;++k){
                int i=origine+k;
                if(piste->ouvert){if(i<0||i>=n)continue;}
                else i=(i%n+n)%n;
                const float dx=x.x-P[size_t(i)].x,dz=x.z-P[size_t(i)].z,carre=dx*dx+dz*dz;
                if(carre<mini){mini=carre;proche=i;}
            }
            if(proche<0)return false;
            const auto& p=P[size_t(proche)];
            if(croisements[size_t(proche)]||abords->couvert(p.distance,4))return false;
            const float plat=std::hypot(p.droitX,p.droitZ);
            const float d=((x.x-p.x)*p.droitX+(x.z-p.z)*p.droitZ)/plat,demi=p.demiLargeur*plat;
            if(std::abs(d)>demi+std::min(5.f,libre(size_t(proche),d>0)-.3f))return false;
            if(x.y<p.y+std::clamp(d,-demi,demi)*p.droitY/plat+.12f)return false;
            if(std::abs(d)>demi&&x.y<abords->altitude(x.x,x.z)+.15f)return false;
        }
        return true;
    }
    V voiture(int i)const{
        const auto& v=vu.voitures[size_t(i)];
        return lieu(*piste,v.s,v.d)+V{0,.65f,0};
    }
    // Part du cadre prise par les branches proches au fil du passage, ou 1 dès
    // qu'elles cachent la voiture.
    float feuillage(V oeil,float s,const Voiture& v,bool ras)const{
        std::vector<Ramure> toutes,proches;
        for(const auto& t:abords->arbres)if(std::abs(t.p.x-oeil.x)<45&&std::abs(t.p.z-oeil.z)<45){
            toutes.emplace_back(t,oeil);
            if(toutes.back().distance<16)proches.push_back(toutes.back());
        }
        const float course=pilotage::ecart(*piste,s-v.s);
        float pire=0;
        for(float part:{1.f,.72f,.48f,.28f,.13f,-.15f}){
            const V vers=lieu(*piste,pilotage::ramener(*piste,s-part*course),v.d)+V{0,.65f,0}-oeil;
            const float distance=simd_length(vers);
            if(distance<3.5f)continue;
            const V cote=simd_normalize(V{-vers.z,0,vers.x}),haut=simd_cross(cote,vers/distance);
            for(float u:{-.9f,0.f,.9f})for(const auto& r:toutes){
                const float t=r.traversee(vers+u*cote);
                if(t>0&&t<1)return 1;
            }
            // Le champ de cadrer(), pour une image en 16/9.
            const float champ=ras?1.78f*std::clamp(5/distance,.25f,.7f):std::clamp(5.1f/distance,.125f,.925f);
            int prises=0;
            for(int i=0;i<8;++i)for(int k=0;k<5;++k){
                const V rayon=vers/distance+cote*(champ*(i-3.5f)*.263f)+haut*(champ*(k-1.5f)*.25f);
                for(const auto& r:proches)if(r.traversee(rayon)>0){++prises;break;}
            }
            pire=std::max(pire,prises/40.f);
        }
        return pire;
    }
    bool poser(){
        const auto& v=vu.voitures[size_t(plan.sujet)];
        const V cible=voiture(plan.sujet);
        const bool ras=plan.vue==Vue::Sol;
        const float u=float(alea());
        const std::array<float,5> avances=ras?std::array<float,5>{55+4*plan.angle,38,26,68,46}:
            std::array<float,5>{74+23*u,32+12*u,68+16*u,22+8*u,50+10*u};
        // Le premier poste dégagé convient. Sous les arbres, le moins voilé.
        Poste mieux;
        float voile=.3f;
        for(float avance:avances){
            if(piste->ouvert&&v.s+avance>piste->longueur-8)continue;
            const float s=pilotage::ramener(*piste,v.s+avance);
            const size_t i=rang(s);
            if(croisements[i]||abords->couvert(s,25))continue;
            const Point e=positionPiste(*piste,s);
            const float courbe=pilotage::courbure(positionPiste(*piste,s-6),positionPiste(*piste,s+6),12);
            // Le grand plan se tient dehors du virage, la caméra basse dedans.
            float cote=courbe>1e-4f?-1.f:courbe<-1e-4f?1.f:u<.5f?-1.f:1.f;
            if(ras)cote=std::abs(courbe)>1e-4f?-cote:plan.cote;
            for(float c:{cote,-cote}){
                const size_t n=piste->points.size();
                float large=255;
                for(size_t k:{i,i?i-1:0,std::min(i+1,n-1)})large=std::min(large,libre(k,c>0));
                const float mini=ras?.35f:.6f;
                if(large<mini+.2f)continue;
                const float plein=std::min(ras?1.1f:3.2f,std::max(mini,large-.45f));
                const V cadre=droite(e),n0=simd_normalize(V{cadre.x,0,cadre.z});
                // Sous une branche, se rapprocher du bord et se baisser.
                for(float repli:{0.f,.6f,1.f}){
                    const float retrait=plein+(mini-plein)*repli;
                    V pied=axe(e)+c*e.demiLargeur*cadre+c*retrait*n0;
                    const float route=std::max(e.y,pied.y),sol=std::max(route,abords->altitude(pied.x,pied.z));
                    if(sol>route+1.25f)continue;
                    pied.y=sol+(ras?.62f:abords->stands(s)?1.35f+.9f*u:(2.2f+u)*(1-.35f*repli));
                    if(pied.y>route+3.2f||pied.y>cible.y+4.f)continue;
                    if(std::hypot(cible.x-pied.x,cible.z-pied.z)<(ras?3.5f:4.f)||!degage(pied,s,cible,v.s))continue;
                    const float part=feuillage(pied,s,v,ras);
                    if(part<voile){voile=part;mieux={true,s,route,pied};}
                    if(voile<.08f)break;
                }
                if(voile<.08f)break;
            }
            if(voile<.08f)break;
        }
        if(!mieux.pose)return false;
        poste=mieux;masque=-1;
        return true;
    }
    // Aucun poste ne voit la voiture : la poursuite prend la suite du plan.
    void replier(Vue avant){
        poste.pose=false;
        plan.vue=avant==Vue::Poursuite?Vue::Arceau:Vue::Poursuite;
        vues[size_t(plan.vue)]=numero;
    }
    void suivrePoste(){
        if(!posee(plan.vue))return;
        const auto& v=vu.voitures[size_t(plan.sujet)];
        const V cible=voiture(plan.sujet);
        const float passe=pilotage::ecart(*piste,v.s-poste.s);
        if(degage(poste.oeil,poste.s,cible,v.s))masque=-1;
        else if(masque<0)masque=horloge;
        const bool cache=masque>=0&&horloge-masque>.15;
        const bool loin=plan.vue==Vue::Tele?passe>25||passe<-200:passe>70;
        const bool pres=plan.vue==Vue::Tele&&std::hypot(cible.x-poste.oeil.x,cible.z-poste.oeil.z)<3.2f;
        if(!cache&&!loin&&!pres)return;
        // La caméra basse ne suit pas la voiture au loin : le plan s'achève,
        // sauf derrière le vainqueur, que l'on retrouve plus avant.
        if(plan.vue==Vue::Sol&&plan.motif!=Motif::Honneur){plan.fin=std::min(plan.fin,std::max(horloge,plan.debut+1.2));return;}
        ++coupes;
        if(!poser())replier(plan.vue);
    }

    // -------------------------------------------------- choix des plans
    void couper(Vue vue,int sujet,double duree,Motif motif,const char* virage=""){
        const Vue avant=numero?plan.vue:Vue::Peloton;
        ++numero;++coupes;
        poste.pose=false;masque=-1;
        const auto& v=vu.voitures[size_t(sujet)];
        plan=Plan{vue,motif,sujet,horloge,horloge+duree,v.d>0?-1.f:1.f,float(alea()*2*std::numbers::pi),virage};
        vues[size_t(vue)]=numero;
        if(posee(vue)&&!poser())replier(avant);
        // La vue haute ne passe pas sous une voûte.
        if(plan.vue==Vue::Peloton&&voute(v))replier(avant);
    }
    bool voute(const Voiture& v)const{
        for(float d=-15;d<v.vitesse*6+15;d+=15)if(abords->couvert(pilotage::ramener(*piste,v.s+d),8))return true;
        return false;
    }
    int tirer(const std::vector<std::pair<int,float>>& choix){
        float total=0;
        for(const auto& x:choix)total+=x.second;
        float u=float(alea())*total;
        for(const auto& x:choix)if((u-=x.second)<=0)return x.first;
        return choix.back().first;
    }
    // Une caméra oubliée depuis longtemps pèse plus lourd : toutes servent.
    float poids(Vue v)const{return poidsVues[int(v)]*(1+.45f*float(std::min(8,numero+1-vues[size_t(v)])));}
    Vue tirerVue(std::initializer_list<Vue> liste,int sujet,bool lente){
        std::vector<std::pair<int,float>> choix;
        for(Vue v:liste){
            if((numero&&v==plan.vue)||(lente&&embarquee(v))||(v==Vue::Arriere&&!chassee(sujet)))continue;
            if(v==Vue::Peloton&&voute(vu.voitures[size_t(sujet)]))continue;
            choix.emplace_back(int(v),poids(v));
        }
        return choix.empty()?Vue::Poursuite:Vue(tirer(choix));
    }
    double duree(Vue v){return durees[int(v)]-1+2*alea();}
    // Mètres au-delà du bord de la chaussée, négatifs dessus.
    float dehors(const Voiture& v)const{return std::abs(v.d)-positionPiste(*piste,v.s).demiLargeur;}
    // Une voiture arrêtée ou partie dans le décor ne porte pas un plan de course.
    bool enCourse(const Voiture& v)const{return v.vitesse>allure&&dehors(v)<1.5f;}
    bool chassee(int id)const{
        const double p=vu.voitures[size_t(id)].progression;
        for(int i=0;i<vu.nombre;++i){
            const auto& v=vu.voitures[size_t(i)];
            if(i!=id&&v.enPiste()&&p>v.progression&&p-v.progression<duel)return true;
        }
        return false;
    }
    // Une voiture freine à l'entrée d'un virage, filmée depuis celle qui la suit.
    bool filmerFreinage(const std::vector<int>& enPiste){
        if(horloge-freinage<18)return false;
        for(size_t i=1;i<enPiste.size();++i){
            const auto& devant=vu.voitures[size_t(enPiste[i-1])];
            const auto& suit=vu.voitures[size_t(enPiste[i])];
            const double ecart=devant.progression-suit.progression;
            if(!devant.freine||!enCourse(devant)||!enCourse(suit)||ecart<5||ecart>32||
               devant.stands||suit.stands)continue;
            for(const auto& virage:virages){
                float d=virage.sommet-devant.s;
                if(!piste->ouvert&&d<-8)d+=piste->longueur;
                if(d<-8||d>=std::min(125.f,devant.vitesse*2.5f))continue;
                freinage=horloge;
                couper(numero&&plan.vue==Vue::Cockpit?Vue::Poursuite:Vue::Cockpit,enPiste[i],4.5,Motif::Freinage,virage.nom);
                return true;
            }
        }
        return false;
    }
    void suivant(){
        const auto& V0=vu.voitures;
        std::vector<int> enPiste;
        for(int r=0;r<vu.nombre;++r)if(V0[size_t(vu.classement[size_t(r)])].enPiste())enPiste.push_back(vu.classement[size_t(r)]);
        if(enPiste.empty()){couper(Vue::Tele,vu.classement[0],durees[0],Motif::Tete);return;}
        if(filmerFreinage(enPiste))return;
        // La voiture qui chasse, pour garder celle de devant à l'image. La
        // tête de course et les écarts courts pèsent plus lourd.
        std::vector<std::pair<int,float>> duels,tetes;
        for(size_t r=1;r<enPiste.size();++r){
            const auto& v=V0[size_t(enPiste[r])];
            const float ecart=float(V0[size_t(enPiste[r-1])].progression-v.progression);
            if(ecart<duel&&enCourse(v))duels.emplace_back(enPiste[r],(1+(duel-ecart)/duel)/(1+float(r-1)*.35f));
        }
        for(int id:enPiste)if(tetes.size()<4&&enCourse(V0[size_t(id)]))tetes.emplace_back(id,4-float(tetes.size()));
        if(tetes.empty())tetes.emplace_back(enPiste[0],1);
        auto autre=[&](std::vector<std::pair<int,float>> liste){
            auto l=liste;
            std::erase_if(l,[&](const auto& x){return numero&&x.first==plan.sujet;});
            return l.empty()?liste:l;
        };
        const int tete=enPiste[0];
        int sujet;
        Motif motif=Motif::Tete;
        if(V0[size_t(tete)].tour>=vu.tours&&alea()<.6){
            // Dernier tour : on ne quitte guère la tête, ou qui la menace.
            const bool menace=enPiste.size()>1&&V0[size_t(tete)].progression-V0[size_t(enPiste[1])].progression<duel;
            sujet=menace&&alea()<.6?enPiste[1]:tete;
        }else if(!duels.empty()){sujet=tirer(autre(duels));motif=Motif::Duel;}
        else sujet=tirer(autre(tetes));
        const bool lente=!enCourse(V0[size_t(sujet)]);
        if(!lente&&vu.pluie>=.25f&&horloge-averse>=24){
            averse=horloge;
            const Vue vue=numero&&plan.vue==Vue::Cockpit?Vue::Poursuite:Vue::Cockpit;
            couper(vue,sujet,durees[int(vue)],Motif::Pluie);
            return;
        }
        const Vue vue=tirerVue({Vue::Tele,Vue::Cockpit,Vue::Poursuite,Vue::Arceau,Vue::Arriere,Vue::Sol,Vue::Peloton},sujet,lente);
        couper(vue,sujet,duree(vue),motif);
    }

    // Les chocs se lisent dans la santé : 0,0175 par mètre par seconde dans
    // src/degats.js. L'abandon près de la tête passe avant tout le reste.
    void signaler(const Releve& r){
        if(r.feux||r.route||drapeau>=0||sprint||r.nombre!=vu.nombre)return;
        const double tete=r.voitures[size_t(r.classement[0])].progression;
        float meilleur=0;
        for(int i=0;i<r.nombre;++i){
            const auto& a=vu.voitures[size_t(i)];
            const auto& b=r.voitures[size_t(i)];
            const bool perdue=b.abandon&&!a.abandon&&tete-b.progression<presTete;
            const float force=perdue?40:(a.sante-b.sante)/.0175f;
            if(force<3||(b.abandon&&!perdue)||(choc.id>=0&&force<=choc.force))continue;
            // À force égale, celle qui roule le plus vite des deux.
            if(force+.02f*b.vitesse<=meilleur)continue;
            meilleur=force+.02f*b.vitesse;
            choc={i,force,horloge,perdue};
        }
    }
    void filmerRoute(){
        const auto& v=vu.voitures[0];
        if(vu.feux){
            if(!numero)couper(Vue::Arceau,0,jusquAuBout,Motif::Grille);
            return;
        }
        if(vert<0)vert=horloge;
        if(numero&&plan.motif==Motif::Grille&&horloge-vert<apresVert)return;
        const bool lente=v.vitesse<=allure;
        if(numero&&plan.motif!=Motif::Grille&&horloge<plan.fin&&
           !(embarquee(plan.vue)&&lente&&horloge-plan.debut>1.5))return;
        const Vue vue=tirerVue({Vue::Tele,Vue::Sol,Vue::Poursuite,Vue::Arceau,Vue::Cockpit},0,lente);
        couper(vue,0,duree(vue),Motif::Route);
    }
    void filmerCourse(){
        const auto& v=vu.voitures;
        if(vu.feux){
            // Les feux et le départ, vus de la dernière ligne : toute la grille.
            if(!numero)couper(Vue::Arceau,vu.classement[size_t(vu.nombre-1)],jusquAuBout,Motif::Grille);
            return;
        }
        if(vert<0)vert=horloge;
        const int premier=vu.classement[0];
        const auto& tete=v[size_t(premier)];
        if(dernierTour<0&&vu.tours>1&&tete.tour>=vu.tours)dernierTour=horloge;
        if(drapeau<0)for(int i=0;i<vu.nombre;++i)if(v[size_t(i)].tempsFinal>=0){
            drapeau=horloge;
            if(vainqueur<0||v[size_t(i)].tempsFinal<v[size_t(vainqueur)].tempsFinal)vainqueur=i;
        }
        if(drapeau>=0){
            if(drapeau==horloge)couper(Vue::Tele,vainqueur,6,Motif::Arrivee);
            else if(horloge>=plan.fin)couper(Vue::Sol,vainqueur,jusquAuBout,Motif::Honneur);
            return;
        }
        if(!numero){ordre=vu.classement;suivant();return;}
        // Les 300 derniers mètres de la tête se vivent avec elle, sans coupe.
        const double ligne=piste->ouvert?piste->arrivee-piste->depart:double(vu.tours)*piste->longueur;
        if(!sprint&&ligne-tete.progression<finale){
            sprint=true;
            if(plan.sujet!=premier||(plan.vue!=Vue::Cockpit&&plan.vue!=Vue::Poursuite)){
                couper(plan.vue==Vue::Poursuite?Vue::Cockpit:Vue::Poursuite,premier,jusquAuBout,Motif::Sprint);
                return;
            }
            plan.fin=jusquAuBout;
        }
        const double age=horloge-plan.debut;
        if(plan.motif==Motif::Grille){
            if(horloge-vert>=apresVert)couper(Vue::Tele,premier,durees[0],Motif::Depart);
            return;
        }
        if(!sprint){
            const Choc c=choc;
            choc={};
            if(c.id>=0&&horloge-c.t<1.2&&plan.motif!=Motif::Action&&plan.motif!=Motif::Abandon&&age>.8&&
               v[size_t(c.id)].tempsFinal<0){
                if(c.abandon)couper(Vue::Tele,c.id,4,Motif::Abandon);
                else couper(plan.vue==Vue::Tele||(plan.vue!=Vue::Sol&&alea()<.5)?Vue::Sol:Vue::Tele,c.id,4.2,Motif::Action);
                return;
            }
            // Un dépassement parmi les huit premiers : on coupe sur qui vient de passer.
            if(plan.motif!=Motif::Action&&plan.motif!=Motif::Depassement&&age>2.5)
                for(int r=0;r<std::min(8,vu.nombre);++r){
                    const int id=vu.classement[size_t(r)];
                    const auto avant=std::find(ordre.begin(),ordre.begin()+vu.nombre,id)-ordre.begin();
                    if(avant<=r||!v[size_t(id)].enPiste()||!enCourse(v[size_t(id)])||alea()>=.7)continue;
                    ordre=vu.classement;
                    const Vue vue=tirerVue({Vue::Poursuite,Vue::Arriere,Vue::Tele,Vue::Arceau},id,false);
                    couper(vue,id,durees[int(vue)],Motif::Depassement);
                    return;
                }
            ordre=vu.classement;
        }
        const auto& s=v[size_t(plan.sujet)];
        // Un choc se filme de dehors. Sans poste libre, la poursuite le montre, puis s'en va.
        const bool perdue=embarquee(plan.vue)&&age>1.5&&(s.vitesse<arret||(!sprint&&!s.stands&&dehors(s)>2.5f));
        if(horloge>=plan.fin||perdue||(!s.enPiste()&&plan.motif!=Motif::Abandon))suivant();
    }

public:
    // Compte les coupes, changements de poste compris : l'image précédente et
    // les sons en attente n'ont plus rien à voir avec la suivante.
    unsigned coupes=0;
    void commencer(const Circuit& circuit,const Abords& decor,uint32_t graine,bool flocons=false){
        const unsigned avant=coupes;
        *this=Realisateur{};
        coupes=avant+1;
        piste=&circuit;abords=&decor;neige=flocons;
        alea.etat=graine+0x51ED270Bu;
        relever();
    }
    // Fenêtre suivante de la Route sans fin : mêmes lieux, autre origine.
    void glisser(float metres){
        poste.s-=metres;
        relever();
    }
    const Plan& tenir(const Releve& r,int pas){
        horloge+=pas/120.;
        signaler(r);
        vu=r;
        if(r.route)filmerRoute();else filmerCourse();
        suivrePoste();
        return plan;
    }
    const Plan& courant()const{return plan;}
    // Œil du poste fixe en cours (écoute du son depuis la caméra).
    V oeilPoste()const{return poste.oeil;}
    float sPoste()const{return poste.s;}
    double temps()const{return horloge;}
    // La voiture filmée occupe le premier rang de la course affichée.
    PosteCamera cadrer(const Course& c,float aspect)const{
        const auto& p=c.pilotes[0];
        const V sujet=lieu(*piste,p.s,p.d,p.hauteur),avant=cap(*piste,p);
        PosteCamera q;
        q.oeil=poste.oeil;q.s=poste.s;q.sol=poste.sol;
        const float degre=std::numbers::pi_v<float>/180;
        if(plan.vue==Vue::Sol){
            q.cible=sujet+V{0,.45f,0};
            q.angle=aspect*std::clamp(5/std::max(.1f,simd_distance(q.cible,q.oeil)),std::tan(14*degre),std::tan(35*degre));
            return q;
        }
        // Les voisins élargissent le cadre et le déplacent, sans en sortir le
        // sujet. Il garde de l'air du côté où il va.
        const float dx=sujet.x-q.oeil.x,dz=sujet.z-q.oeil.z,distance=std::max(1.f,std::hypot(dx,dz));
        const float ux=dx/distance,uz=dz/distance;
        V ecart{};
        float masse=2,largeur=0;
        for(int i=1;i<c.participants;++i){
            const auto& v=c.pilotes[size_t(i)];
            if(v.arrive)continue;
            const V delta=lieu(*piste,v.s,v.d,v.hauteur)-sujet;
            const float carre=delta.x*delta.x+delta.z*delta.z;
            if(carre>=36*36||std::abs(delta.y)>5)continue;
            const float profondeur=distance+delta.x*ux+delta.z*uz;
            const V sens=cap(*piste,v);
            const float part=(1-lisse((carre-100)/(36*36-100)))*lisse((profondeur-3)/12)*lisse(sens.x*avant.x+sens.z*avant.z);
            if(!(part>0))continue;
            ecart+=part*delta;masse+=part;
            largeur=std::max(largeur,part*std::abs(delta.x*uz-delta.z*ux)*distance/profondeur);
        }
        ecart/=masse;
        const float recul=std::hypot(ecart.x,ecart.z);
        if(recul>3.2f)ecart*=3.2f/recul;
        q.cible=sujet+avant*std::min(2.3f,.045f*std::max(0.f,p.vitesse))+ecart+V{0,.6f,0};
        const float demi=5.1f+std::min(7.5f,.77f*largeur);
        q.angle=aspect*std::clamp(demi/(distance*std::max(1.f,aspect)),std::tan(4*degre),std::tan(27.5f*degre));
        return q;
    }
    // Distances dans le monde, y compris dans les épingles et au croisement.
    // Le poste pivote avec le cadre, mais reste immobile pour le Doppler.
    MicroDemo micro(const Course& c)const{
        MicroDemo m;
        m.fixe=posee(plan.vue);
        const auto& p=c.pilotes[0];
        const V avant=cap(*piste,p);
        V oreille=lieu(*piste,p.s,p.d,p.hauteur),axeVue=avant,vitesse=avant*p.vitesse;
        if(m.fixe){
            const auto cadre=cadrer(c,1);
            oreille=cadre.oeil;axeVue=cadre.cible-oreille;vitesse=V{};
        }else{
            switch(plan.vue){
                case Vue::Poursuite:oreille+=V{0,2.36f,0}-6.75f*avant;break;
                case Vue::Peloton:oreille+=V{0,2.65f,0}-9.2f*avant;break;
                case Vue::Arriere:oreille+=V{0,1.18f,0}-2.05f*avant;axeVue=-avant;break;
                case Vue::Arceau:oreille+=V{0,1.36f,0}-1.42f*avant;break;
                default:break;
            }
        }
        const V droit=simd_normalize(V{-axeVue.z,0,axeVue.x});
        for(int i=0;i<c.participants;++i){
            const auto& r=c.pilotes[i];
            const V delta=lieu(*piste,r.s,r.d,r.hauteur)-oreille;
            const float distance=simd_length(delta);
            const V rayon=delta/std::max(.001f,distance);
            m.sources[i]={distance,std::clamp(simd_dot(rayon,droit),-.95f,.95f),
                          simd_dot(rayon,cap(*piste,r)*r.vitesse-vitesse)};
        }
        return m;
    }
    bool terminee(const Course& c)const{
        return c.fini||(drapeau>=0&&horloge-drapeau>=apresDrapeau)||(vu.route&&horloge>=dureeRoute)||horloge>=1800;
    }
    std::string legende()const{
        const std::string pilote=pilotes[size_t(plan.sujet)];
        if(plan.motif==Motif::Freinage)return std::string("Freinage · ")+plan.virage;
        if(plan.motif==Motif::Pluie)return (neige?"Sous la neige · ":"Sous la pluie · ")+pilote;
        constexpr const char* noms[nombreVues]={"Bord de piste","Caméra embarquée","Poursuite","Au-dessus de l’arceau",
            "Caméra arrière","Au ras de la piste","Dans le peloton"};
        return std::string(noms[int(plan.vue)])+" · "+pilote;
    }
    Annonce annonce()const{
        if(drapeau>=0)return {"Drapeau à damier",vainqueur};
        if(vert>=0&&horloge-vert<1.8)return {"Départ",-1};
        if(dernierTour>=0&&horloge-dernierTour<3)return {"Dernier tour",-1};
        return {};
    }
};
}
