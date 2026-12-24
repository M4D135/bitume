// Validation CPU de la prairie de BITUME Metal. Ne lance ni rendu ni GPU.
// Protocole, commandes et limites de mesure dans prairie.md.
#include "Monde.hpp"
#include "Pilotage.hpp"
#ifdef BITUME_PRAIRIE_FERRO
#include "Decor.hpp"
#endif
#include <iostream>
#include <iomanip>
#include <iterator>
#include <limits>
#include <cctype>
#include <cstring>

using namespace bitume;
namespace {
constexpr unsigned lames=234;
constexpr float pleine=42.f,fin=145.f;
struct Camera { V oeil,axe,droit,haut; };
struct Releve {
    uint64_t images=0,comparaisons=0,trous=0,proches=0,apparitions=0,sauts=0,arrets=0,absents=0;
    float pas=0,hausse=0,proche=0,arret=0,virage=0,borne=0,ecart=0;
};
float alea(uint32_t x);
// La base se rétracte autour de la même racine. Tester la géométrie du
// triangle en coordonnées locales, y compris au moment où son aire devient nulle.
void geometrie(){
    for(uint32_t j=0;j<512;j++){
        float z=alea(j*3),u=alea(j*3+1),r=alea(j*3+2);
        V b={.5f-u,0,.5f-z},centre={0,-.019f,0};
        float h=.058f+.197f*r;
        V pointe=centre+V{0,h,0}+b*.42f*h;
        float airePleine=.034f*simd_length(b)*h;
        verifier(airePleine>0,"Brin de contrôle dégénéré");
        for(float f:{0.f,.001f,.05f,.25f,.5f,.95f,1.f}){
            V a=centre+b*.034f*f,c=centre-b*.034f*f;
            float aire=.5f*simd_length(simd_cross(c-a,pointe-a));
            verifier(simd_distance((a+c)*.5f,centre)<.000001f,"Racine mobile");
            verifier(std::abs(aire/airePleine-f)<.000001f,"Aire non proportionnelle au fondu");
        }
    }
}
std::string nettoyer(const std::string& texte){
    std::string t;
    for(unsigned char c:texte)if(!std::isspace(c))t+=char(c);
    return t;
}
// Les formules sont en Metal et Objective-C++. Refuser de vérifier un autre contrat par inadvertance.
void contrat(const fs::path& chemin,std::initializer_list<std::string> expressions){
    std::ifstream f(chemin);
    const auto texte=nettoyer(std::string(std::istreambuf_iterator<char>(f),{}));
    for(auto& expression:expressions)
        verifier(texte.find(nettoyer(expression))!=std::string::npos,"Contrat à actualiser dans "+chemin.string()+" pour "+expression);
}
uint32_t entier(uint32_t x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
float alea(uint32_t x){return float(entier(x)>>8u)/16777216.f;}
V racine(const Semis& t,uint32_t inst,uint32_t lame){
    inst+=uint32_t(t.db.w);
    uint32_t j=lame+inst*269u;
    const float z=alea(j*3),u=alea(j*3+1);
    const V d=t.d.xyz+u*t.db.xyz;
    V p=t.p.xyz+d*(t.p.w+z*4.3f)+u*t.a.xyz;
    if(t.a.w>0.f){
        float s=(t.d.w+u)/t.a.w;
        p+=t.db.xyz*((4.3f*t.a.w)*(std::min(s,z)-s*z));
    }
    return p;
}
float facteur(float distance){
    float t=std::clamp((distance-pleine)/(fin-pleine),0.f,1.f);
    return 1.f-t*t*(3.f-2.f*t);
}
// Pour un intervalle donné, le plus grand écart du smoothstep est centré sur son inflexion.
float borne(float d){
    float q=std::min(d/(fin-pleine),1.f);
    return q*(1.5f-.5f*q*q);
}
Camera cockpit(const Circuit& c,float s){
    auto r=repere(positionPiste(c,s),axe(positionPiste(c,s+.65f))-axe(positionPiste(c,s-.65f)));
    r.d=simd_cross(r.a,r.h);
    const V p=r.p+(-.61f*r.a+.779f*r.h);
    const V a=simd_normalize(r.a-.02245f*r.h-.003044f*r.d);
    const V d=simd_normalize(simd_cross(a,r.h));
    return {p,a,d,simd_cross(d,a)};
}
bool dedans(V delta,const Camera& cam){
    static const float tg=std::tan(65.f*.0087266463f);
    float z=simd_dot(delta,cam.axe);
    return z>.045f&&std::abs(simd_dot(delta,cam.droit))<=z*tg&&std::abs(simd_dot(delta,cam.haut))<=z*tg*(2146.f/3420.f);
}
struct Audit {
    const Circuit& c;
    Monde m;
    std::vector<V> points;
    float marge=std::numeric_limits<float>::max();
    // Comparaison indépendante aux coordonnées barycentriques des faces
    // réellement transmises à Metal, y compris les bandes très inclinées.
    size_t rivesFerro(const Abords& site)const{
        size_t attendu=0;
        float erreur=0;
        verifier(site.bandes.size()==site.pigments.size(),"Rive sans pigments");
        verifier(m.pigments.size()==m.prairie.size(),"Décalage des pigments et des semis");
        for(size_t i=0;i<site.bandes.size();++i){
            const auto& [a,b,c,d]=site.bandes[i];
            const float longueur=(simd_distance(a,d)+simd_distance(b,c))*.5f;
            const float largeur=(simd_distance(a,b)+simd_distance(d,c))*.5f;
            if(largeur<.05f||longueur<.05f)continue;
            const int nb=std::max(1,int(ceilf(longueur*1.35f)));
            for(int q=0;q<nb;q++,attendu++){
                verifier(attendu<m.prairie.size(),"Semis FERRO absent");
                verifier(std::memcmp(&m.pigments[attendu],&site.pigments[i],sizeof(PigmentsHerbe))==0,
                         "Mauvaise palette de la rive");
                const auto& semis=m.prairie[attendu];
                verifier(semis.d.w==q&&semis.a.w==nb&&semis.db.w==0,"Rang du semis incorrect");
                for(unsigned lame=0;lame<lames;lame++){
                    const uint32_t j=lame+uint32_t(attendu)*269u;
                    const float z=alea(j*3),u=(q+alea(j*3+1))/nb;
                    V sol=u<z?a*(1-z)+b*(z-u)+c*u:a*(1-u)+c*z+d*(u-z);
                    V p=racine(semis,uint32_t(attendu),lame);
                    erreur=std::max(erreur,simd_distance(p,sol));
                }
            }
        }
        std::cerr<<c.id<<" semis="<<attendu<<" bandes="<<site.bandes.size()<<" erreur_max_m="<<erreur<<'\n';
        verifier(attendu>0&&erreur<=.001f,"Écart au maillage FERRO supérieur au millimètre");
        return attendu;
    }
    size_t rivesProcedurales()const{
        // Compter pour les deux rives, y compris le raccord du dernier sommet.
        const size_t n=c.points.size(),limite=n-size_t(c.ouvert);
        size_t attendu=0;
        for(size_t i=0;i<limite;++i){
            const auto& A=c.points[i];
            const auto& B=c.points[(i+1)%n];
            const float ds=(i+1==n?c.longueur:B.distance)-A.distance;
            const size_t nb=std::max(1,int(ceilf(ds*1.35f)));
            for(float cote:{-1.f,1.f}){
                const V a=axe(A)+droite(A)*cote*A.demiLargeur;
                const V b=axe(B)+droite(B)*cote*B.demiLargeur;
                for(size_t j=0;j<nb;++j){
                    verifier(attendu<m.prairie.size(),"Bande absente à "+std::to_string(A.distance));
                    const auto& s=m.prairie[attendu++];
                    verifier(s.d.w==cote&&simd_distance(s.p.xyz,a+(float(j)/nb)*(b-a))<.001f&&
                             simd_distance(s.p.xyz+s.a.xyz,a+(float(j+1)/nb)*(b-a))<.001f&&
                             simd_distance(s.d.xyz,(droite(A)+(float(j)/nb)*(droite(B)-droite(A)))*cote)<.0001f&&
                             simd_distance(s.d.xyz+s.db.xyz,(droite(A)+(float(j+1)/nb)*(droite(B)-droite(A)))*cote)<.0001f,
                             "Discontinuité des semis sur "+c.id);
                }
            }
        }
        return attendu;
    }
    explicit Audit(const Circuit& circuit,const Abords* site):c(circuit),m(c,site){
        const size_t attendu=site?rivesFerro(*site):rivesProcedurales();
        verifier(attendu==m.prairie.size(),"Surplus de semis");
        points.reserve(attendu*lames);
        for(auto& lot:m.lots){
            if(site&&!lot.brins)continue; // Les lots de bosquets sont indépendants du ruban.
            verifier(lot.prairie*lames==points.size()&&lot.brins>0&&lot.prairie+lot.brins<=attendu,"Tranche de lot absente");
            float rayon=0;
            for(size_t inst=lot.prairie;inst<lot.prairie+lot.brins;inst++)
                for(uint32_t k=0;k<lames;k++){
                    V p=racine(m.prairie[inst],uint32_t(inst),k);
                    const float d=simd_distance(lot.centre,p);
                    verifier(std::isfinite(d)&&d<=lot.rayonHerbe,"Brin exclu par le rayon de son lot");
                    rayon=std::max(rayon,d);points.push_back(p);
                }
            marge=std::min(marge,lot.rayonHerbe-rayon);
        }
        verifier(points.size()==attendu*lames,"Perte de brins au raccord de lots");
    }
    void pas(Releve& r,float s0,float s1)const{
        auto a=cockpit(c,s0),b=cockpit(c,s1);
        const float d=simd_distance(a.oeil,b.oeil);
        verifier(std::isfinite(d),"Caméra non finie");
        r.pas=std::max(r.pas,d);r.borne=std::max(r.borne,borne(d));
        r.virage=std::max(r.virage,acosf(std::clamp(simd_dot(a.axe,b.axe),-1.f,1.f)));
        r.images++;
        for(const auto& l:m.lots){
            const bool av=simd_distance(l.centre,a.oeil)<=fin+l.rayonHerbe;
            const bool ap=simd_distance(l.centre,b.oeil)<=fin+l.rayonHerbe;
            if(!av&&!ap)continue; // La marge de chaque racine a été prouvée avant le parcours.
            const size_t max=(l.prairie+l.brins)*lames;
            for(size_t i=l.prairie*lames;i<max;i++){
                V da=points[i]-a.oeil,db=points[i]-b.oeil;
                if(!dedans(db,b))continue;
                const float y=simd_length(db);
                if(y>fin)continue;
                const float fb=ap?facteur(y):0.f;
                if(!ap)r.absents++;
                if(y<=pleine){
                    r.proches++;
                    if(fb!=1.f)r.trous++;
                }
                if(!dedans(da,a))continue;
                const float x=simd_length(da),fa=av?facteur(x):0.f;
                const float diff=fb-fa;
                r.comparaisons++;
                r.ecart=std::max(r.ecart,diff-borne(d));
                r.hausse=std::max(r.hausse,diff);
                if(y<=pleine)r.proche=std::max(r.proche,diff);
                if(diff>.20f)r.sauts++;
                if(fa<.05f&&fb>=.35f)r.apparitions++;
                if(s0==s1){r.arrets++;r.arret=std::max(r.arret,std::abs(diff));}
            }
        }
    }
};
void ligne(const Circuit& c,const char *nom,const Audit& a,const Releve& r){
    std::cout<<c.id<<'\t'<<nom<<'\t'<<a.points.size()<<'\t'<<a.marge<<'\t'<<r.images<<'\t'<<r.comparaisons<<'\t'<<r.proches<<'\t'<<r.pas
        <<'\t'<<r.virage<<'\t'<<r.borne<<'\t'<<r.hausse<<'\t'<<r.proche<<'\t'<<r.arret<<'\t'<<r.trous<<'\t'<<r.absents<<'\t'<<r.sauts
        <<'\t'<<r.apparitions<<'\t'<<r.ecart<<std::endl;
}
bool valide(const Releve& r){
    return r.images&&r.comparaisons&&r.proches&&r.arret==0&&r.trous==0&&r.absents==0&&r.sauts==0&&r.apparitions==0&&r.ecart<.00002f;
}
} // namespace
int main(int argc,char** argv){
    try{
        verifier(argc==3,"Indiquer les ressources puis le répertoire des sources macOS");
        const fs::path src=argv[2];
        static_assert(sizeof(Semis)==64);
        contrat(src/"Piste.metal",{
            "x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);",
            "return float(entier(x)>>8u)/16777216.f;",
            "inst+=uint(t.db.w);",
            // Fleurs et feuilles mortes : un groupe de brins voisins part du pied du premier.
            "uint lame=id/3u,petale=0u,espece=0u;","petale=lame&1u;lame-=petale;","petale=lame-5u*touffe;lame=5u*touffe;",
            "uint j=lame+inst*269u;float z=alea(j*3),u=alea(j*3+1),r=alea(j*3+2);",
            "float3 d=t.d.xyz+u*t.db.xyz;","float3 p=t.p.xyz+d*(t.p.w+z*4.3f)+u*t.a.xyz;",
            "if(t.a.w>0.f){float s=(t.d.w+u)/t.a.w;p+=t.db.xyz*((4.3f*t.a.w)*(min(s,z)-s*z));}",
            "float facteur=1.f-smoothstep(42.f,145.f,distance(v.oeil.xyz,p));",
            "float h=.058f+.197f*r;","float3 b=float3(.5f-u,0,.5f-z);",
            "p+=sommet?(float3(0,h,0)+b*.42f*h):b*(id%3==0?.034f:-.034f)*facteur;",
            "p.y-=.019f;"});
        contrat(src/"Rendu.hpp",{
            "auto r=repere(positionPiste(c,p.s),axe(positionPiste(c,p.s+.65f))-axe(positionPiste(c,p.s-.65f)));",
            "p+=-.61f*r.a+.779f*r.h;","a=simd_normalize(a-.02245f*h-.003044f*r.d);angle=std::tan(fov*.0087266463f);",
            "if(l.brins)herbe.push_back({vec(l.centre,l.rayonHerbe),l.prairie,l.brins});",
            "for(const auto& l:lots.herbe)if(simd_distance(l.sphere.xyz,v.oeil.xyz)<=145.f+l.sphere.w",
            "vertexStart:0 vertexCount:3*234 instanceCount:l.brins baseInstance:l.prairie"});
        geometrie();
        const auto parcours=catalogue(argv[1]);
        size_t avec=0,sans=0;bool ok=true;
        std::cout<<std::setprecision(9)<<"id\tserie\tlames\tmarge\timages\tcomparaisons\tproches\tpasMax\tangleMaxRad\tborne\thausse\thausse42\tarret\ttrous\tabsents\tsauts20\tentrees35\tecartBorne"<<std::endl;
#ifdef BITUME_PRAIRIE_FERRO
        Decor formes;
        formes.charger(nil,fs::path(argv[1])/"formes.btd");
#endif
        for(const auto& c:parcours){
            const Abords* site=nullptr;
#ifdef BITUME_PRAIRIE_FERRO
            Decor decor;
            decor.charger(nil,fs::path(argv[1])/(c.id+".btd"),formes.nombreIndices);
            site=&decor.abords;
#endif
            if(c.biome=="sierra"||c.biome=="baikal"||c.biome=="hiver"){
                Monde m(c,site);
                verifier(m.prairie.empty(),"Herbe dans une zone aride ou enneigée");
                for(auto& l:m.lots)verifier(!l.brins,"Lot d'herbe inattendu");
                std::cerr<<c.id<<" absence d'herbe confirmée\n";sans++;continue;
            }
            const Audit a(c,site);avec++;
            for(float d:{90.f/7,11.f,13.f}){
                Releve r;
                float s=0;
                while(s<c.longueur){
                    float t=std::min(c.longueur,s+d);
                    a.pas(r,s,t);s=t;
                }
                ligne(c,d==11?"11m":d==13?"13m":"324a7",a,r);
                ok=valide(r)&&r.virage>.01f&&ok;
            }
            Releve r;float s=0;
            for(float d:{0.f,0.f,.5f,1.f,3.f,6.f,10.f,13.f,13.f,11.f,5.f,1.f,0.f,0.f,0.f,1.f,3.f,6.f,9.f,11.f,13.f}){
                a.pas(r,s,s+d);s+=d;
            }
            ligne(c,"reprise",a,r);ok=valide(r)&&r.arrets>0&&ok;
        }
        verifier(avec==7&&sans==2,"Biomes modifiés");
        return ok?0:1;
    }catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 2;}
}
