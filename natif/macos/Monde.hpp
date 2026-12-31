#pragma once
#include "Types.hpp"
#include "Abords.hpp"
#include <simd/simd.h>
#include <algorithm>
#include <cmath>
#include <fstream>
#include <sstream>
#include <stdexcept>
#include <unordered_map>
#include <utility>
#include <filesystem>

namespace bitume {
namespace fs=std::filesystem;
using V=simd_float3;
using V4=simd_float4;
using Mat=simd_float4x4;
inline V4 vec(V p,float w) {return {p.x,p.y,p.z,w};}
inline V axe(const Point& p){return {p.x,p.y,p.z};}
inline V droite(const Point& p){return {p.droitX,p.droitY,p.droitZ};}
inline void verifier(bool b,const std::string& raison){if(!b)throw std::runtime_error(raison);}
template<typename T> std::vector<T> flux(const fs::path& nom,bool entete=false){
    std::ifstream f(nom,std::ios::binary|std::ios::ate);
    const auto taille=f.tellg();
    verifier(taille>4 && taille<200000000,"Fichier absent ou taille incorrecte "+nom.string());
    f.seekg(0);
    uint32_t n=uint32_t(taille/sizeof(T));
    if(entete)f.read(reinterpret_cast<char*>(&n),4);
    verifier(n>1 && std::streamoff(n*sizeof(T)+(entete?4:0))==taille,"Trame invalide "+nom.string());
    std::vector<T> contenu(n);
    verifier(bool(f.read(reinterpret_cast<char*>(contenu.data()),n*sizeof(T))),"Lecture incomplète "+nom.string());
    return contenu;
}
inline std::vector<Circuit> catalogue(const fs::path& dossier){
    std::ifstream f(dossier/"index.txt");
    std::string ligne;
    std::vector<Circuit> liste;
    while(std::getline(f,ligne)){
        if(ligne.empty())continue;
        std::istringstream entree(ligne);
        Circuit c;
        std::getline(entree,c.id,'\t');std::getline(entree,c.nom,'\t');std::getline(entree,c.biome,'\t');
        entree>>c.longueur>>c.ouvert>>c.depart>>c.arrivee;
        verifier(bool(entree)&&c.longueur>100&&c.depart>=0&&c.arrivee>c.depart&&c.arrivee<=c.longueur+1,"Index de piste invalide");
        if(entree>>c.envol)
            verifier(bool(entree>>c.reception>>c.solBas)&&c.envol<c.reception&&c.reception<c.longueur,"Ouverture du tremplin invalide");
        c.points=flux<Point>(dossier/(c.id.ends_with(".bin")?c.id:c.id+".bin"),true);
        c.consignes=flux<std::array<float,2>>(dossier/(c.id+".ia"));
        verifier(c.consignes.size()==c.points.size(),"Consignes IA absentes");
        c.rails=flux<std::array<uint8_t,2>>(dossier/(c.id+".rails"),true);
        verifier(c.rails.size()==c.points.size(),"Bords de piste absents");
        liste.push_back(std::move(c));
    }
    verifier(liste.size()==9,"La liste des neuf circuits manque dans "+dossier.string());
    return liste;
}
struct Cadre { V p,d,h,a; };
inline Cadre repere(const Point& p,V direction) {
    V d=droite(p),h=simd_normalize(simd_cross(d,direction));
    return {axe(p),d,h,simd_cross(h,d)};
}
// Caméra libre, vue 8 : les postes de bord de piste de la démonstration.
// L'angle est la tangente du demi-champ horizontal, comme pour les autres
// vues. s et sol situent le pied du poste sur la piste.
struct PosteCamera { V oeil{},cible{0,0,1};float angle=.5f,s=0,sol=0; };
struct Hasard {
    uint32_t e;
    float operator()(){e^=e<<13;e^=e>>17;e^=e<<5;return (e>>8)*(1.f/16777216);}
};
struct Sol { V4 p,n,c; }; // xyz, U / normale, V / matière, paramètres
// Les trois budgets sont des préfixes du même maillage. Une face
// n'en sort qu'après avoir atteint une surface nulle dans arbre().
constexpr unsigned sommetsLointains=(6+16*2+1)*6;
constexpr unsigned sommetsCouronne=(6*6+16*3)*6;
constexpr unsigned sommetsPlante=sommetsCouronne+16*6*6;
inline std::vector<uint16_t> indicesPlante(){
    std::vector<uint16_t> indices;
    indices.reserve(sommetsPlante);
    auto face=[&](unsigned q){
        for(unsigned coin:{0u,1u,2u,0u,2u,5u})indices.push_back(uint16_t(q*6+coin));
    };
    // Base du tronc, deux éventails par nœud et la flèche entière.
    for(unsigned q=0;q<6;q++)face(q);
    for(unsigned q=36;q<84;q++)if(q%3!=2||q==83)face(q);
    // Assises du tronc et troisième éventail, puis fourches et aiguilles.
    for(unsigned q=6;q<36;q++)face(q);
    for(unsigned q=38;q<83;q+=3)face(q);
    for(unsigned q=84;q<180;q++)face(q);
    return indices;
}
// Un mètre de marge sur les extrémités des courbes couvre les arrondis CPU/GPU.
constexpr float porteeRamure=420.f+1.f;
struct PlagesPlantes {size_t lointaines,simples;};
inline PlagesPlantes repartirPlantes(Plante* plantes,size_t n,V oeil){
    auto couronne=std::partition(plantes,plantes+n,[&](const Plante& a){
        return simd_distance(a.p.xyz,oeil)>=porteeRamure;
    });
    auto fin=std::partition(couronne,plantes+n,[&](const Plante& a){
        const float genre=a.d.w>=3.f?a.d.w-3.f:a.d.w;
        const float limite=120.f+std::min(120.f,a.p.w*10.f)+12.f*std::clamp(a.d.z,0.f,1.f);
        return genre==2.f||simd_distance(a.p.xyz,oeil)>=limite+1.f;
    });
    return {size_t(couronne-plantes),size_t(fin-plantes)};
}
struct Semis { V4 p,d,a,db; };
struct Lot {
    V centre;
    float rayon;
    size_t debut,nb,arbres,feuilles,prairie,brins;
    float rayonHerbe;
    float rayonArbres=62.f;
    size_t solides=SIZE_MAX; // sommets physiques au début du lot, sans la peinture
};
// Flocons ou gouttes : la règle d'« averse » dans Piste.metal, pour les textes.
// Le climat est celui de « teinteArbre » dans Rendu.hpp.
inline bool tombeNeige(int climat,int saison){return (climat==2||saison==3)&&climat!=1&&climat!=3;}

struct Monde {
    std::vector<Sol> sol;
    std::vector<Plante> arbres;
    std::vector<Semis> prairie;
    std::vector<PigmentsHerbe> pigments;
    std::vector<Lot> lots;
    V gazon,feuillage;
    float densite=1;
    int climat=0;
    // Muret du box, fermé aux deux bouts. Les faces triangulées ici
    // fournissent aussi les deux côtés de la barrière PhysX.
    void murStation(const StationRoute& st,const Cadre& a,const Cadre& b,float s,float t){
        if(t<=st.mur0||s>=st.mur1)return;
        auto pied=[&](float x,float offset){
            const auto d=st.dMur+offset;
            return a.p+a.d*d+(b.p+b.d*d-(a.p+a.d*d))*std::clamp((x-s)/(t-s),0.f,1.f);
        };
        auto face=[&](V p,V q,V r,V u,V normal){
            auto sommet=[&](V pos){
                sol.push_back({vec(pos,.77f),vec(normal,.76f),V4{5,.70f,0,0}});
            };
            sommet(p);sommet(q);sommet(r);sommet(p);sommet(r);sommet(u);
        };
        const V g=pied(st.mur0,-.21f),d=pied(st.mur0,.21f);
        const V h=pied(st.mur1,-.21f),e=pied(st.mur1,.21f),haut={0,1.02f,0};
        face(g,h,h+haut,g+haut,-a.d);
        face(e,d,d+haut,e+haut,a.d);
        face(g+haut,h+haut,e+haut,d+haut,a.h);
        if(s<=st.mur0)face(d,g,g+haut,d+haut,-a.a);
        if(t>=st.mur1)face(h,e,e+haut,h+haut,b.a);
    }
    explicit Monde(const Circuit& c,const Abords* site=nullptr) {
        const auto& points=c.points;
        const bool continu=c.id=="sans-fin";
        const float origine=continu?points.front().distance*3.f:0.f;
        bool sable=c.biome=="sierra",neige=c.biome=="hiver"||c.biome=="baikal",mer=c.biome=="cote";
        bool alpin=c.biome=="fjord"||c.biome=="montagne"||neige;
        // 5 : l'Islande, alpine comme 4, avec ses aurores la nuit.
        climat=sable?1:neige?2:mer?3:c.biome=="fjord"?5:alpin?4:0;
        gazon=sable?V{.44,.24,.125}:neige?V{.66,.72,.76}:mer?V{.23,.20,.083}:V{.125,.144,.041};
        feuillage=alpin?V{.046,.093,.055}:c.biome=="asie"?V{.25,.071,.021}:V{.121,.132,.029};
        densite=sable?0:mer?.28f:c.biome=="ovale"?.25f:.84f;
        // La grille de proximité interdit les troncs dans un virage voisin.
        auto cle=[](V p){return (uint64_t(uint32_t(floorf(p.x/24)))<<32)|uint32_t(floorf(p.z/24));};
        std::unordered_multimap<uint64_t,size_t> voisins;
        size_t n=points.size();
        for(size_t i=0;i<n;++i)voisins.emplace(cle(axe(points[i])),i);
        auto libre=[&](V p){
            for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
                auto [a,b]=voisins.equal_range(cle(p+V{i*24.f,0,j*24.f}));
                for(;a!=b;++a){
                    auto& q=points[a->second];V delta=axe(q)-p;delta.y=0;
                    if(simd_length_squared(delta)<powf(q.demiLargeur+3.4f,2.f))return false;
                }
            }
            return true;
        };
        // Les tirages restent les mêmes : seule la plante gênante n'est pas gardée.
        auto planter=[&](const Plante& t){
            if(site)for(const auto& r:site->reserves){
                const float marge=r.z+.24f*std::min(t.p.w*t.d.y,12.f),x=t.p.x-r.x,z=t.p.z-r.y;
                if(x*x+z*z<marge*marge)return;
            }
            arbres.push_back(t);
        };
        auto sommet=[&](size_t k){
            size_t i=k%n,g=i?i-1:c.ouvert?0:n-1,d=i+1<n?i+1:c.ouvert?i:0;
            return repere(points[i],axe(points[d])-axe(points[g]));
        };
        auto quad=[&](V a,V b,V e,V f,V na,V nb,float x,float y,float s,float t,V4 m){
            Sol v0{vec(a,x),vec(na,s),m},v1{vec(b,x),vec(nb,t),m},v2{vec(e,y),vec(nb,t),m},v3{vec(f,y),vec(na,s),m};
            sol.insert(sol.end(),{v0,v1,v2,v0,v2,v3});
        };
        const size_t fin=c.ouvert?n-1:n;
        Hasard rand{738973};
        for(size_t i=0;i<fin;){
            const auto premiere=i;
            size_t z0=sol.size(),a0=arbres.size(),p0=prairie.size();
            float debut=points[i].distance;
            while(i<fin && points[i].distance-debut<42.f){
                size_t j=(i+1)%n;
                auto A=sommet(i),B=sommet(j);
                float wa=points[i].demiLargeur,wb=points[j].demiLargeur;
                float s=points[i].distance,t=j?points[j].distance:c.longueur;
                if(continu){
                    rand.e=738973u^(uint32_t(s)*2654435761u);
                    // Le chargement d’une fenêtre ne doit ni recolorer
                    // l’ensemble du terrain ni déplacer le couvert forestier.
                    for(const auto& [fin,theme]:c.paysages)if(s<fin){
                        alpin=theme=="montagne"||theme=="andes"||theme=="islande";
                        const bool littoral=theme=="cote"||theme=="corail"||theme=="pacifique";
                        densite=littoral?.28f:theme=="sierra"?.19f:alpin?.53f:.84f;
                        break;
                    }
                }
                float ds=t-s;
                verifier(ds>0 && ds<40,"Pas longitudinal incorrect dans "+c.nom);
                if(!site)quad(A.p-wa*A.d,B.p-wb*B.d,B.p+wb*B.d,A.p+wa*A.d,A.h,B.h,-1,1,s,t,V4{0,wa,0,0});
                for(float cote:{-1.f,1.f}){
                    V da=A.d*cote,db=B.d*cote,pa=A.p+da*wa,pb=B.p+db*wb;
                    bool acces=false;
                    if(continu)for(const auto& st:c.stations){
                        const float l=s-points.front().distance,r=t-points.front().distance;
                        if(st.cote!=cote||r<=st.debut||l>=st.fin)continue;
                        // La voie prolonge exactement le bord de piste. L'UV
                        // conserve le grain métrique sans peindre un second trait.
                        const float aa=st.bord(l,wa),bb=st.bord(r,wb);
                        V qa=A.p+da*aa,qb=B.p+db*bb;
                        if(aa>wa||bb>wb)
                            quad(pa,pb,qb,qa,A.h,B.h,wa/32,aa/32,s,t,V4{0,32,0,0});
                        // Réserver l'arrière de l'atelier. Toute la lisière,
                        // y compris ses indices de semis, suit ce nouveau bord.
                        auto fond=[&](float x){
                            return 6*StationRoute::transition((21-std::abs(x-st.sBox))/9);
                        };
                        const float ga=fond(l),gb=fond(r);
                        pa=qa+ga*da;pb=qb+gb*db;
                        if(ga>0||gb>0)quad(qa,qb,pb,pa,A.h,B.h,0,6,s,t,V4{2,0,0,0});
                        murStation(st,A,B,l,r);
                        acces=true;
                        break;
                    }
                    auto bande=[&](float x,float h,float y,float k,V4 m,bool vertical=false){
                        quad(pa+x*da+h*A.h,pb+x*db+h*B.h,pb+y*db+k*B.h,pa+y*da+k*A.h,
                             vertical?-da:A.h,vertical?-db:B.h,x,y,s,t,m);
                    };
                    if(!site){
                        // Bordure rainurée, accotement, talus et double glissière.
                        float virage=simd_dot(B.a-A.a,da)/ds;
                        // Pour la route continue on mesure la courbure en plan.
                        // La pente de la maille terminale est unilatérale.
                        if(continu)virage=simd_dot(simd_cross(V{0,1,0},B.d-A.d),da)/ds;
                        bool vibreur=!acces&&fabsf(virage)>.0022f;
                        if(vibreur){
                            bande(0,0,.49,.052,V4{1,0,0,0});bande(.49,.052,.75,0,V4{1,0,0,0});
                        }
                        bande(vibreur?.75f:0,0,2.85,0,V4{2,0,0,0});
                        bande(2.85,0,5,0,V4{2,0,0,0});
                        bande(5,0,9,.44,V4{2,0,0,0});bande(9,.44,16,1.3,V4{2,0,0,0});
                        bande(16,1.3,30,-1,V4{2,0,0,0});bande(30,-1,62,-17,V4{2,0,0,0});
                        for(float h:{.18f,.48f}){
                            bande(3.28,h,3.21,h+.155f,V4{3,0,0,0},true);
                            bande(3.21,h+.155f,3.28,h+.295f,V4{3,0,0,0},true);
                        }
                        bande(3.28,.775,3.42,.775,V4{3,0,0,0});
                        for(float u=ceilf(s/3.f)*3.f;u<t;u+=3.f){
                            float l=(u-s)/ds;
                            V p=pa+l*(pb-pa)+3.36f*da;
                            quad(p,p+.12f*A.a,p+.12f*A.a+.84f*A.h,p+.84f*A.h,-da,-da,0,1,0,1,V4{4,0,0,0});
                            quad(p-.07f*da,p+.07f*da,p+.07f*da+.84f*A.h,p-.07f*da+.84f*A.h,-A.a,-A.a,0,1,0,1,V4{4,0,0,0});
                        }
                        if(!sable&&!neige){
                            // Positions déterministes, jamais réattribuées au déplacement.
                            int semis=std::max(1,int(ceilf(ds*1.35f)));
                            for(int q=0;q<semis;++q){
                                float u=q/float(semis);
                                prairie.push_back({vec(pa+u*(pb-pa),vibreur?.76f:.10f),vec(da+u*(db-da),cote),
                                                   vec((pb-pa)/float(semis),0),vec((db-da)/float(semis),origine)});
                            }
                        }
                    }
                    if(site&&(site->couvert(s,12.f)||site->nx<2))continue;
                    float retrait=site&&(site->stands(s,48.f)||s<225||s>c.longueur-100)?28.f:0.f;
                    for(float u=ceilf(s/1.1f)*1.1f;u<t;u+=1.1f){
                        float couvert=.75f+.21f*sinf(u*.116f+cote)+.17f*sinf(u*.27f);
                        if(rand()>densite*couvert)continue;
                        float dist=retrait+5.8f+rand()*18;
                        V p=pa+(pb-pa)*((u-s)/ds)+da*dist;
                        if(!libre(p))continue;
                        float h=(alpin?10:8)+rand()*16;
                        if(site){
                            float sol=site->altitude(p.x,p.z);
                            if(fabsf(sol-p.y)>42)continue;
                            p.y=sol-.70f;
                        }else p.y+=(dist<16?(dist-5)*.11f:1.28f-.17f*(dist-16))-1;
                        planter({vec(p,h),{rand()*6.28f,(alpin?.38f:.64f)+rand()*.34f,rand(),alpin?1.f:0.f}});
                        // Un sous-bois irrégulier entre le rail et les fûts, et une seconde
                        // strate plus haute dans les trouées derrière les premiers feuillus.
                        for(int k=0;k<3;++k){
                            float recul=k==0?4.7f+rand()*2.5f:k==1?7.f+rand()*7.f:15+rand()*7;
                            recul+=retrait;
                            V b=pa+(pb-pa)*rand()+da*recul;
                            float hauteur=k==0?.64f+rand()*1.75f:k==1?2+rand()*4.7f:4+rand()*8;
                            if(!libre(b))continue;
                            if(site){
                                float sol=site->altitude(b.x,b.z);
                                if(fabsf(sol-b.y)>42)continue;
                                b.y=sol-hauteur*.22f;
                            }else b.y+=std::min((recul-5)*.11f,1.3f)-hauteur*.25f;
                            planter({vec(b,hauteur),{rand()*6.28f,1.17f+rand()*.75f,rand(),2}});
                        }
                    }
                }
                i++;
            }
            V centre=axe(points[(premiere+i-1)/2]);
            float rayonHerbe=0;
            for(size_t k=p0;k<prairie.size();k++){
                auto& b=prairie[k];
                for(float u:{0.f,1.f})for(float v:{b.p.w,b.p.w+4.3f})
                    rayonHerbe=std::max(rayonHerbe,simd_distance(centre,b.p.xyz+u*b.a.xyz+v*(b.d.xyz+u*b.db.xyz)));
            }
            Lot lot{centre,76,z0,sol.size()-z0,a0,arbres.size()-a0,p0,prairie.size()-p0,rayonHerbe+1.f};
            // Aux abords des stands et dans les pentes, une cime peut
            // dépasser le rayon nominal. Cette borne inclut le pivot décentré,
            // la courbure de la ramure et le déport au vent.
            for(size_t k=a0;k<arbres.size();k++){
                const auto& t=arbres[k];
                float h=t.p.w*.5f;
                float rayon=std::hypot(h,.701f*t.p.w*t.d.y);
                lot.rayonArbres=std::max(lot.rayonArbres,simd_distance(centre,t.p.xyz+V{0,h,0})+rayon+.02f);
            }
            lots.push_back(lot);
        }
        // Sur les circuits FERRO les bords incluent les bretelles et les
        // vibreurs véritables. Une bande utilise les quatre sommets du sol.
        if(site&&!sable&&!neige){
            verifier(site->pigments.size()==site->bandes.size(),"Palettes des rives incomplètes");
            for(size_t i=0;i<site->bandes.size();++i){
                const auto& rive=site->bandes[i];
                V a=rive.a,b=rive.b,c=rive.c,d=rive.d;
                V centre=(a+b+c+d)*.25f;
                float longueur=.5f*(simd_distance(a,d)+simd_distance(b,c));
                float largeur=.5f*(simd_distance(a,b)+simd_distance(d,c));
                if(largeur<.05f||longueur<.05f)continue;
                if(lots.empty()||!lots.back().brins||simd_distance(centre,lots.back().centre)>10.f)
                    lots.push_back({centre,0,0,0,0,0,prairie.size(),0,0});
                auto& l=lots.back();
                for(V v:{a,b,c,d})l.rayonHerbe=std::max(l.rayonHerbe,simd_distance(l.centre,v)+1.f);
                int nb=std::max(1,int(ceilf(longueur*1.35f)));
                V da=(b-a)/4.3f,db=(c-d)/4.3f;
                for(int q=0;q<nb;q++){
                    float u=q/float(nb);
                    pigments.push_back(site->pigments[i]);
                    // q et nb retrouvent la diagonale du maillage dans herbe.
                    prairie.push_back({vec(a+u*(d-a),0),vec(da+u*(db-da),float(q)),
                                       vec((d-a)/float(nb),float(nb)),vec((db-da)/float(nb),0)});
                }
                l.brins+=nb;
            }
        }
    }
};
}
