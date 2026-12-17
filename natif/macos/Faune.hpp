#pragma once
#include "Monde.hpp"
#import <Metal/Metal.h>
#include <cstring>

namespace bitume {
struct InstanceDecor { V4 p,a,b,c,teinte; };

// L'export est écrit par decor.cjs à partir des anatomies de src/animaux.js.
// Les boucles d'ailes et de pâture restent locales au squelette. Les orbites,
// traversées et appuis appartiennent à chaque individu et à sa saison.
struct Faune {
    static constexpr unsigned cles=16;
    struct Entete {uint32_t cle,n,pieces,positions,couleurs;};
    struct Animal {
        uint32_t debut[4],teinte,saison,genre,position,n;
        float rayon,hauteur,echelle,phase,depart,duree,periode,frequence;
    };
    struct Cle {float x,y,z,qx,qy,qz,qw;};
    struct Piece {uint32_t premier,nombre;float sx,sy,sz;Cle cycle[cles];};
    struct Position {float x,y,z,cap,pente,roulis;};
    static_assert(sizeof(Animal)==68&&sizeof(Cle)==28&&sizeof(Piece)==468&&sizeof(Position)==24);
    std::vector<Animal> animaux;
    std::vector<Piece> pieces;
    std::vector<Position> positions;
    std::vector<uint32_t> couleurs;
    uint32_t saisons[5]={};
    struct Candidat {uint32_t i;Position p;float px,opacite;};
    // L'encodeur Metal consomme la copie de setVertexBytes. La même réserve
    // est réutilisable dès la vue suivante, même si le GPU travaille encore.
    mutable std::vector<Candidat> candidats;
    mutable std::vector<std::vector<InstanceDecor>> lots;
    mutable std::vector<uint32_t> actifs;
    struct Voiture {V p,axe;float attenuation;};
    std::array<Voiture,12> voitures{};
    int engages=0;
    bool enCourse=false;
    struct Reaction {
        float alerte=0,cleAlerte=0,cap=0,progression=0,retour=0,foulee=0,allure=0,hauteur=0;
        V refuge={};
    };
    mutable std::vector<Reaction> reactions;
    mutable float instant=-1;
    mutable int saisonCourante=-1;

    // Les insectes utilisent le même programme que les animaux. Six faces
    // par insecte avec les deux côtés visibles, 9 individus par maillage,
    // 11 instances par essaim comme les 99 individus de faune-colonies.js.
    struct Sommet {float x,y,z;uint32_t normale,teinte;};
    using Essaim=std::array<Sommet,9*6*3>;
    static_assert(sizeof(Sommet)==20&&sizeof(Essaim)<4096);
    std::vector<V4> habitats;
    static float bruit(uint32_t x){
        x=(x^(x>>16))*0x7feb352du;x=(x^(x>>15))*0x846ca68bu;
        return float(x^(x>>16))*0x1p-32f;
    }
    void peupler(const Abords& sol){
        habitats.clear();
        if(animaux.empty())return;
        // Les quatre appuis d'une bande existent déjà pour le semis d'herbe.
        // Ne pas avancer son générateur aléatoire ni toucher à la prairie.
        for(uint32_t i=0;i<sol.bandes.size();++i){
            if(bruit(i+1991u)>.074f)continue;
            const auto& b=sol.bandes[i];
            const V milieu=(b.a+b.b+b.c+b.d)*.25f;
            if(simd_distance(b.a,b.b)<3.f||fabsf(b.a.y-b.b.y)>1.3f)continue;
            habitats.push_back(vec(milieu+V{0,1.08f,0},6.283185307f*bruit(i+491u)));
        }
    }
    static Essaim ailes(unsigned pose){
        Essaim sortie{};
        size_t n=0;
        auto triangle=[&](V a,V b,V c){
            V v=511.f*simd_normalize(simd_cross(b-a,c-a));
            auto coder=[](float x){return uint32_t(lrintf(x))&1023u;};
            uint32_t normale=coder(v.x)|(coder(v.y)<<10)|(coder(v.z)<<20);
            for(V p:{a,b,c})sortie[n++]={p.x,p.y,p.z,normale,0};
        };
        for(unsigned i=0;i<9;++i){
            const unsigned g=i*23+1;
            float angle=i*2.399963f+bruit(g)*.65f,r=.27f*sqrtf((i+.5f)/9);
            const V centre={r*cosf(angle),.47f*(bruit(g+1)-.5f),r*sinf(angle)};
            float cap=6.283185307f*bruit(g+3),taille=.022f*(.76f+.4f*bruit(g+2));
            auto point=[&](float x,float y,float z){
                return centre+V{cosf(cap)*x-sinf(cap)*z,y,sinf(cap)*x+cosf(cap)*z}*taille;
            };
            const V nez=point(.36f,.03f,0),queue=point(-.43f,0,0),dos=point(.01f,.08f,0);
            const float vol=sinf(1.570796327f*pose+6.283185307f*bruit(g+4));
            for(int signe:{-1,1}){
                V bout=point(-.27f,.35f*vol,signe*.65f),coude=point(.20f,.17f+.16f*vol,signe*.33f);
                V arriere=point(-.22f,0,signe*.20f);
                triangle(nez,coude,arriere);triangle(coude,bout,arriere);triangle(dos,arriere,queue);
            }
        }
        return sortie;
    }
    template<typename Visible> unsigned insectes(id<MTLRenderCommandEncoder> enc,Visible visible,int saison,int niveau,
                                          float temps,V oeil,float focale,float pluie,float nuit)const{
        if(!enCourse||habitats.empty()||niveau<1||niveau>4||saison==3||!std::isfinite(temps))return 0;
        constexpr unsigned maximum[]={0,2,6,60,80};
        static const std::array<Essaim,4> cycles={ailes(0),ailes(1),ailes(2),ailes(3)};
        const auto& maille=cycles[unsigned(fmodf(fabsf(temps)*16.f,4.f))];
        std::array<InstanceDecor,44> poses;
        unsigned n=0,total=0;
        auto dessiner=[&](){
            [enc setVertexBytes:poses.data() length:n*sizeof(InstanceDecor) atIndex:2];
            [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:maille.size() instanceCount:n];
            n=0;
        };
        for(V4 h:habitats){
            float d2=simd_length_squared(oeil-h.xyz);
            if(d2>=24.2f*24.2f||!visible(h.xyz,3.2f,21.f))continue;
            float d=sqrtf(d2),pixels=.032f*focale/std::max(1.f,d-3.2f);
            float k=std::min({1.f,(24.2f-d)/5.04f,(pixels-.55f)/.55f})*(1-.64f*pluie);
            if(k<.01f)continue;
            if(!total){
                const uint32_t programme=8;
                [enc setVertexBytes:&programme length:sizeof programme atIndex:3];
                [enc setVertexBytes:maille.data() length:sizeof maille atIndex:1];
            }
            const float angle=temps*1.34f+h.w;
            V centre=h.xyz+V{1.1f*cosf(angle),.38f*sinf(angle*.5f+h.w),1.1f*sinf(angle)};
            for(int i=0;i<11;++i){
                float phase=angle+2.399963f*i,cap=phase+i*.59f;
                V position=centre+V{.25f*cosf(phase),.15f*sinf(cap),.25f*sinf(phase)};
                V4 couleur=nuit>.55f?V4{.65f,.95f,.25f,7}:V4{.4f,.29f,.12f,18};
                float alpha=nuit>.55f?k*(.7f+.3f*sinf(temps*2+phase)):k;
                poses[n++]={vec(position,alpha),V4{cosf(cap),0,sinf(cap),1},V4{0,1,0,1},
                            V4{-sinf(cap),0,cosf(cap),1},couleur};
            }
            if(n==poses.size())dessiner();
            if(++total>=maximum[niveau])break;
        }
        if(n)dessiner();
        return total;
    }

    template<typename Auto,typename Axe> void peloton(int nombre,Auto voiture,Axe direction){
        enCourse=nombre>0;
        engages=0;
        for(int i=0;i<std::min(12,nombre);++i){
            const V4 p=voiture(i);
            float v=fabsf(p.w);
            if(v<3)continue;
            // Loi de bruit de src/animaux.js. Une voiture arrêtée aux
            // stands ne déclenche pas la fuite. À 230 km/h la portée ×1,6
            // plafonne, même pour les trajectoires très rapides.
            const float bruit=1+std::clamp((v-20.f)/70.f,0.f,.6f);
            V axe=direction(i);axe.y=0;
            if(simd_length_squared(axe)<.001f)continue;
            voitures[engages++]={p.xyz,simd_normalize(axe),1.f/(bruit*bruit)};
        }
    }

    // Trajet court depuis l'appui validé, perpendiculaire au ruban. Le
    // déplacement reste inférieur à la marge de 4 m du semis web. Refuser
    // un versant trop raide, le fond de l'eau et les maillages sans appui.
    static V abriter(const Abords& sol,V origine,const Voiture& autoProche,float graine){
        V cote={-autoProche.axe.z,0,autoProche.axe.x};
        const float lateral=simd_dot(origine-autoProche.p,cote);
        if(fabsf(lateral)<5)return V{};
        if(lateral<0)cote=-cote;
        float base=sol.altitude(origine.x,origine.z);
        if(fabsf(base-origine.y)>.48f)return V{};
        const float distance=2.15f+.85f*graine;
        V cible=cote*distance;
        cible.y=sol.altitude(origine.x+cible.x,origine.z+cible.z)-base;
        if(fabsf(cible.y)>distance*.25f)return V{};
        for(int j=1;j<6;++j){
            V p=origine+cible*(float(j)/6);
            if(fabsf(sol.altitude(p.x,p.z)-base-(p.y-origine.y))>.095f)return V{};
        }
        return cible;
    }
    void reagir(const Abords& sol,float t,int saison)const{
        if(saison<0||saison>3||!std::isfinite(t))return;
        if(!enCourse){
            if(instant>=0){reactions.clear();instant=-1;}
            return;
        }
        if(saisonCourante!=saison||t<instant||t-instant>1.f||instant<0){
            saisonCourante=saison;
            instant=t;
            uint32_t debut=saisons[saison],fin=debut;
            while(fin<saisons[saison+1]&&animaux[fin].genre==0)++fin;
            reactions.assign(fin-debut,{});
            for(uint32_t i=debut;i<fin;++i)reactions[i-debut].cap=positions[animaux[i].position].cap;
            return;
        }
        // Une seule avancée pour les ombres, les reflets, les glaces et
        // toutes les caméras partageant le même instant de la course.
        if(t==instant)return;
        const float dt=t-instant;
        instant=t;
        for(uint32_t k=0;k<reactions.size();++k){
            auto& r=reactions[k];
            const auto& a=animaux[saisons[saison]+k];
            const auto& p=positions[a.position];V origine={p.x,p.y,p.z};
            const Voiture* danger=nullptr;
            float d2=1e10f;
            for(int j=0;j<engages;++j){
                const auto& v=voitures[j];
                const float d=simd_length_squared(origine-v.p)*v.attenuation;
                if(d<d2){d2=d;danger=&v;}
            }
            const float seuil=std::clamp(43.f+16.f*a.hauteur,48.f,85.f);
            const bool alerte=d2<3.6f*seuil*seuil;
            if((alerte&&r.alerte==0)||(!alerte&&r.alerte==1))
                r.cleAlerte=roundf(t*a.frequence+a.phase);
            r.alerte=std::clamp(r.alerte+dt*(alerte?3.f:-.75f),0.f,1.f);
            if(danger&&d2<seuil*seuil){
                if(!r.retour)r.refuge=abriter(sol,origine,*danger,a.phase);
                r.retour=t+16+16*a.phase;
            }
            if(!r.retour)continue;
            const bool rentrer=t>=r.retour;
            const float longueur=simd_length(r.refuge);
            const float cible=longueur<.1f||(rentrer&&r.progression<=0)?p.cap:
                atan2f(r.refuge.z,r.refuge.x)+(rentrer?3.14159265f:0);
            const float angle=remainderf(cible-r.cap,6.283185307f);
            const float rotation=std::clamp(angle,-5.5f*dt,5.5f*dt);
            r.cap+=rotation;
            float avance=fabsf(rotation)*.23f;
            if(fabsf(angle)<.4f&&longueur>.1f){
                const float vitesse=rentrer?-1.4f:3.85f;
                float fraction=std::clamp(r.progression+dt*vitesse/longueur,0.f,1.f);
                avance+=fabsf(fraction-r.progression)*longueur;
                if(fraction!=r.progression){
                    const V appui=origine+r.refuge*fraction;
                    const float hauteur=sol.altitude(appui.x,appui.z);
                    r.hauteur=fabsf(hauteur-appui.y)<.12f?hauteur-origine.y:r.refuge.y*fraction;
                    if(!fraction)r.hauteur=0;
                }
                r.progression=fraction;
            }
            r.foulee+=avance/std::clamp(a.hauteur*1.35f,.48f,2.4f);
            // Après un tour complet, l'écart de cap peut osciller d'un ULP
            // autour de 2π. Une fraction de millimètre ne relance pas le pas.
            r.allure=std::clamp(r.allure+dt*(avance>.0001f?7.f:-6.f),0.f,1.f);
            if(rentrer&&r.progression<=0&&fabsf(remainderf(p.cap-r.cap,6.283185307f))<.01f&&!r.allure)
                r.retour=0;
        }
    }

    void charger(const fs::path& nom,uint32_t indices){
        *this=Faune{};
        if(!fs::exists(nom))return; // formes communes ou ancienne exportation
        NSError* e=nil;
        auto f=[NSData dataWithContentsOfFile:@(nom.c_str()) options:NSDataReadingMappedIfSafe error:&e];
        auto brut=[f decompressedDataUsingAlgorithm:NSDataCompressionAlgorithmZlib error:&e];
        verifier(brut.length>=sizeof(Entete),"Faune illisible "+nom.string());
        Entete h;
        std::memcpy(&h,brut.bytes,sizeof h);
        verifier(h.cle==0x42464131&&brut.length==sizeof h+sizeof(Animal)*h.n+
                 sizeof(Piece)*h.pieces+sizeof(Position)*h.positions+4ul*h.couleurs,"Format de faune invalide");
        auto p=static_cast<const uint8_t*>(brut.bytes)+sizeof h;
        auto lire=[&](auto& valeurs,size_t n){
            valeurs.resize(n);
            if(n){std::memcpy(valeurs.data(),p,n*sizeof(valeurs[0]));p+=n*sizeof(valeurs[0]);}
        };
        lire(animaux,h.n);lire(pieces,h.pieces);lire(positions,h.positions);lire(couleurs,h.couleurs);
        for(const auto& part:pieces){
            verifier(part.nombre&&part.nombre%3==0&&uint64_t(part.premier)+part.nombre<=indices&&
                     part.sx>0&&part.sy>0&&part.sz>0,"Maillage animal invalide");
            for(const auto& c:part.cycle){
                float norme=c.qx*c.qx+c.qy*c.qy+c.qz*c.qz+c.qw*c.qw;
                verifier(std::isfinite(c.x+c.y+c.z)&&fabsf(norme-1.f)<.001f,"Clé d'articulation invalide");
            }
        }
        for(const auto& p:positions)
            verifier(std::isfinite(p.x+p.y+p.z+p.cap+p.pente+p.roulis),"Position animale invalide");
        uint32_t saison=0;
        uint64_t fin=0;
        for(const auto& a:animaux){
            verifier(a.saison>=saison&&a.saison<4&&a.genre<=5&&a.position==fin&&
                     ((a.genre==0||a.genre==5)?a.n==1:a.n>=4)&&uint64_t(a.position)+a.n<=h.positions&&
                     a.debut[0]<a.debut[1]&&a.debut[1]<a.debut[2]&&a.debut[2]<a.debut[3]&&a.debut[3]<=h.pieces&&
                     uint64_t(a.teinte)+a.debut[3]-a.debut[0]<=h.couleurs&&a.rayon>0&&a.hauteur>0&&a.echelle>0&&
                     a.duree>0&&a.periode>=a.duree&&std::isfinite(a.depart+a.periode+a.frequence+a.phase),
                     "Habitat ou articulation invalide");
            ++saisons[a.saison+1];saison=a.saison;
            fin+=a.n;
            if(a.genre==1||a.genre==2)fermer(positions.data()+a.position,a.n);
        }
        for(int i=1;i<=4;i++)saisons[i]+=saisons[i-1];
        candidats.reserve(h.n);lots.resize(h.pieces);actifs.reserve(h.pieces);
    }

    // Dans le jeu web le centre du thermique dérive lentement et l'altitude
    // oscille sur une autre période que le tour. Répartir la dérive sur le
    // cycle évite une accélération au raccord. Ne jamais abaisser la courbe
    // d'altitude issue du relief, y compris au-dessus des falaises.
    static void fermer(Position* p,uint32_t n){
        auto corriger=[&](float Position::*axe,bool hauteur=false){
            const float ecart=p[n-1].*axe-p[0].*axe;
            const float deriv=(p[1].*axe-p[0].*axe+p[n-1].*axe-p[n-2].*axe)*.5f;
            const float derive=ecart+deriv;
            const float marge=hauteur?std::max(0.f,derive):0.f;
            for(uint32_t i=0;i<n;++i)p[i].*axe+=marge-derive*(float(i)/n);
        };
        corriger(&Position::x);corriger(&Position::y,true);corriger(&Position::z);
        corriger(&Position::pente);corriger(&Position::roulis);
    }

    bool position(const Animal& a,float t,Position& p)const{
        const auto* poses=positions.data()+a.position;
        if(a.n==1){p=poses[0];return true;}
        const float u=fmodf(a.depart+t,a.periode);
        if(!(u>=0&&u<a.duree))return false;
        const bool boucle=a.genre<=2;
        const float phase=u/a.duree*(boucle?a.n:a.n-1);
        const unsigned i=std::min(unsigned(phase),a.n-1);
        const auto& g=poses[i];
        const auto& d=poses[i+1<a.n?i+1:boucle?0:i];
        const float k=phase-i;
        p={g.x+k*(d.x-g.x),g.y+k*(d.y-g.y),g.z+k*(d.z-g.z),
           g.cap+k*remainderf(d.cap-g.cap,6.283185307f),
           g.pente+k*(d.pente-g.pente),g.roulis+k*(d.roulis-g.roulis)};
        return true;
    }
    const Reaction* reaction(uint32_t i)const{
        if(saisonCourante<0||i<saisons[saisonCourante])return nullptr;
        size_t k=i-saisons[saisonCourante];
        return k<reactions.size()?&reactions[k]:nullptr;
    }

    // Dans le poseur web, les quatre pattes précèdent la queue. Les
    // bipèdes terrestres ont deux pattes en fin de maillage. Au détail
    // fin chaque segment distal tourne autour du genou déjà déplacé.
    void pas(const Animal& a,const Reaction& r,int niveau,uint32_t n,V& centre,V4& q)const{
        const bool bipede=a.debut[3]-a.debut[2]<12;
        const unsigned segments=niveau==2?2:1;
        const uint32_t fin=a.debut[niveau+1]-(niveau==2&&!bipede?1:0);
        const uint32_t nombre=segments*(bipede?2:4);
        if(n>=fin||fin-n>nombre)return;
        const unsigned patte=(nombre-(fin-n))/segments;
        const bool deuxieme=segments==2&&((fin-n)&1);
        const float ph=6.283185307f*(r.foulee+((patte==1||patte==2)?.5f:0.f));
        float angle=.40f*r.allure*sinf(ph);
        float articulation=r.allure*std::max(0.f,-cosf(ph))*(patte<2?-.88f:.76f);
        if(segments==1)angle+=articulation*.45f;
        auto pivot=[&](uint32_t indice){
            const auto& piece=pieces[indice];
            const auto& c=piece.cycle[0];
            V axeY={2*(c.qx*c.qy-c.qz*c.qw),1-2*(c.qx*c.qx+c.qz*c.qz),2*(c.qy*c.qz+c.qx*c.qw)};
            return V{c.x,c.y,c.z}+axeY*(piece.sy*.5f);
        };
        auto tourner=[&](V axe,float theta){
            float x=centre.x-axe.x,y=centre.y-axe.y,c=cosf(theta),s=sinf(theta);
            centre.x=axe.x+x*c-y*s;centre.y=axe.y+y*c+x*s;
        };
        if(deuxieme)tourner(pivot(n),articulation);
        tourner(pivot(n-deuxieme),angle);
        const float demi=.5f*(angle+(deuxieme?articulation:0.f));
        q=q*cosf(demi)+V4{-q.y,q.x,q.w,-q.z}*sinf(demi);
    }
    void articuler(const Animal& a,const Position& p,float t,float opacite,int niveau,const Reaction* r=nullptr)const{
        const float ca=cosf(p.cap),sa=sinf(p.cap),ct=cosf(p.pente),st=sinf(p.pente);
        const float cr=cosf(p.roulis),sr=sinf(p.roulis);
        const V X={ca*ct,st,sa*ct},Y={-ca*st,ct,-sa*st},Z={-sa,0,ca};
        const V bx=X*a.echelle,by=(Y*cr+Z*sr)*a.echelle,bz=(Z*cr-Y*sr)*a.echelle;
        auto tourner=[&](V v){return bx*v.x+by*v.y+bz*v.z;};
        float phase=t*a.frequence+a.phase;
        if(r)phase+=(r->cleAlerte-phase)*r->alerte;
        const float j=(phase-floorf(phase))*cles;
        const unsigned i=std::min(unsigned(j),cles-1);
        const float k=j-i;
        for(uint32_t n=a.debut[niveau];n<a.debut[niveau+1];n++){
            const auto& part=pieces[n];
            const auto& g=part.cycle[i];
            const auto& d=part.cycle[(i+1)%cles];
            V4 q0={g.qx,g.qy,g.qz,g.qw},q1={d.qx,d.qy,d.qz,d.qw};
            // Nlerp sur le petit arc, y compris au retour à la première clé.
            V4 q=simd_normalize(q0*(1-k)+q1*(simd_dot(q0,q1)<0?-k:k));
            V origine={g.x+k*(d.x-g.x),g.y+k*(d.y-g.y),g.z+k*(d.z-g.z)};
            if(niveau&&r&&r->allure>0)pas(a,*r,niveau,n,origine,q);
            const V centre=V{p.x,p.y,p.z}+tourner(origine);
            auto axe=[&](V v,float taille){
                V rot=2.f*simd_cross(q.xyz,v);
                V col=tourner(v+q.w*rot+simd_cross(q.xyz,rot))*taille;
                return vec(col,1.f/std::max(1e-14f,simd_length_squared(col)));
            };
            const uint32_t pigment=couleurs[a.teinte+(n-a.debut[0])];
            const V couleur={float(pigment&255),float((pigment>>8)&255),float((pigment>>16)&255)};
            auto& lot=lots[n];
            if(lot.empty())actifs.push_back(n);
            lot.push_back({vec(centre,opacite),axe(V{1,0,0},part.sx),axe(V{0,1,0},part.sy),
                axe(V{0,0,1},part.sz),vec(couleur*couleur/(255.f*255.f),float(pigment>>24)/8.f)});
        }
    }
    template<typename Visible> void selectionner(Visible visible,int saison,int niveau,float temps,V oeil,
                                                  float focale,float pluie,float nuit,bool ombres)const{
        for(auto n:actifs)lots[n].clear();
        actifs.clear();candidats.clear();
        if(niveau<1||niveau>4||saison<0||saison>3||!std::isfinite(temps))return;
        // Seuils projetés de src/animaux.js. Pas de division du budget de
        // la vue principale par le nombre de glaces ou d'autres pilotes.
        struct Budget {int total,proches,moyens,patures;float proche,moyen,minimum;};
        constexpr Budget budgets[]={{10,0,0,4,0,0,.9f},{400,5,36,12,48,9,.8f},
                                    {2000,50,360,120,38,8,.7f},{2600,64,450,160,28,6,.6f}};
        const auto& b=budgets[niveau-1];
        const float t=std::max(0.f,temps);
        for(uint32_t i=saisons[saison];i<saisons[saison+1];++i){
            const auto& a=animaux[i];
            if((a.genre==1&&(nuit>=.6f||pluie>=.55f))||(a.genre==2&&nuit>=.7f)||(a.genre==3&&nuit>=.5f))continue;
            Position p;
            if(!position(a,t,p))continue;
            if(const auto* r=reaction(i)){
                const V ecart=r->refuge*r->progression;
                p.x+=ecart.x;p.y+=r->hauteur;p.z+=ecart.z;
                if(r->cap!=p.cap){
                    float c=cosf(r->cap-p.cap),s=sinf(r->cap-p.cap);
                    const float pente=p.pente*c-p.roulis*s;
                    p.roulis=p.pente*s+p.roulis*c;p.pente=pente;
                    p.cap=r->cap;
                }
            }
            const float portee=a.genre==5?202.f:360.f;
            V centre={p.x,p.y,p.z};
            if(!visible(centre,a.rayon,ombres?136.f:portee))continue;
            float d=simd_length(centre-oeil);
            float px=a.hauteur*focale/std::max(1.f,d);
            if(d>=portee||px<b.minimum)continue;
            float u=std::clamp((portee-d)/(.2f*portee),0.f,1.f);
            candidats.push_back({i,p,px,u*u*(3-2*u)});
        }
        std::sort(candidats.begin(),candidats.end(),[](auto& a,auto& b){
            return a.px>b.px||(a.px==b.px&&a.i<b.i);
        });
        int total=0,proches=0,moyens=0,patures=0;
        for(const auto& c:candidats){
            const auto& a=animaux[c.i];
            if(a.genre==5?patures++>=b.patures:total++>=b.total)continue;
            int lod=0;
            if(c.px>=b.proche&&proches<b.proches){++proches;lod=2;}
            else if(c.px>=b.moyen&&moyens<b.moyens){++moyens;lod=1;}
            articuler(a,c.p,t,c.opacite,lod,reaction(c.i));
        }
    }
    template<typename Visible> void afficher(id<MTLRenderCommandEncoder> enc,id<MTLBuffer> sommets,
                                              id<MTLBuffer> indices,Visible visible,int saison,int niveau,
                                              float temps,V oeil,float focale,float pluie,float nuit,bool ombres)const{
        selectionner(visible,saison,niveau,temps,oeil,focale,pluie,nuit,ombres);
        if(actifs.empty())return;
        const uint32_t programme=8;
        [enc setVertexBytes:&programme length:sizeof programme atIndex:3];
        [enc setVertexBuffer:sommets offset:0 atIndex:1];
        for(auto i:actifs){
            const auto& lot=lots[i];
            const auto& forme=pieces[i];
            constexpr size_t bloc=4096/sizeof(InstanceDecor);
            for(size_t j=0;j<lot.size();j+=bloc){
                size_t n=std::min(bloc,lot.size()-j);
                [enc setVertexBytes:lot.data()+j length:n*sizeof(InstanceDecor) atIndex:2];
                [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:forme.nombre indexType:MTLIndexTypeUInt32
                      indexBuffer:indices indexBufferOffset:forme.premier*4ul instanceCount:n];
            }
        }
    }
};
}
