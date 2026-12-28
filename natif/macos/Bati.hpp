#pragma once
#include "Monde.hpp"
#include "Definition.hpp"
#include <cstring>
#include <map>

namespace bitume {
// Bâti de Marseille écrit par bati.cjs : murs, toits et saillies en
// coordonnées monde, une fiche par immeuble, trois anneaux de détail.
// En-tête portable, sans appel Metal : le même décodage sert Direct3D 11.
// Le fichier range les sommets par colonnes de 16 bits (position en
// centimètres autour du centre du lot, écarts successifs) ; les tampons du
// GPU reçoivent des sommets de 24 octets et des indices absolus.
struct SommetBati {
    float x,y,z;
    uint32_t normale; // 3 × 10 bits signés, puis la partie : 0 mur, 1 tuiles, 2 toit plat, 3 saillie
    uint32_t facade;  // abscisse le long du mur et hauteur, 2 × 16 bits signés au 1/64 m ; garde-corps : abscisse et distance au mur
    uint32_t mot;     // immeuble (16 bits), longueur du mur au 1/8 m (10 bits), drapeaux et vis-à-vis du mur ou genre de saillie (6 bits)
};
struct Immeuble {
    uint32_t mur,toit,menuiserie,accent; // pigments en racine carrée et matière au huitième, comme PoseDecor
    float sol,egout,rdc,etage,travee,recul;
    uint32_t style,graine;
};
struct LotBati {
    float x,y,z,rayon;
    uint32_t premier,nombre,origine,sommets,anneau; // 0 volumes, 1 saillies du premier rang, 2 repères lointains
};
static_assert(sizeof(SommetBati)==24&&sizeof(Immeuble)==48&&sizeof(LotBati)==36&&sizeof(Plante)==32);
struct Bati {
    std::vector<SommetBati> sommets;
    std::vector<uint32_t> indices;
    std::vector<LotBati> lots,facades;
    std::vector<Immeuble> immeubles;
    std::vector<Plante> arbres;
    mutable std::vector<std::pair<uint32_t,uint32_t>> ordre; // lots visibles, rangés par couronne
    void decoder(const uint8_t* octets,size_t taille){
        struct Entete {uint32_t cle,sommets,indices,lots,immeubles,arbres,reserve[2];} h;
        verifier(taille>=sizeof h,"Bâti illisible");
        std::memcpy(&h,octets,sizeof h);
        verifier(h.cle==0x42415431,"Bâti ancien. Relancer compiler.zsh sans --sans-export.");
        const uint64_t attendu=sizeof h+36ull*h.lots+48ull*h.immeubles+32ull*h.arbres+18ull*h.sommets+2ull*h.indices;
        verifier(h.indices%3==0&&h.immeubles&&h.immeubles<=65536&&attendu==taille,"Longueur du bâti incorrecte");
        const uint8_t* p=octets+sizeof h;
        auto lire=[&](auto& valeurs,size_t n){
            valeurs.resize(n);
            if(n){std::memcpy(valeurs.data(),p,n*sizeof(valeurs[0]));p+=n*sizeof(valeurs[0]);}
        };
        lire(lots,h.lots);lire(immeubles,h.immeubles);lire(arbres,h.arbres);
        const size_t n=h.sommets;
        auto court=[&](size_t colonne,size_t i){uint16_t v;std::memcpy(&v,p+2*(colonne*n+i),2);return v;};
        const uint8_t* normales=p+14*n;
        const uint8_t* liste=p+18*n;
        sommets.resize(n);indices.resize(h.indices);
        // Les lots se suivent sans trou : chaque sommet a un seul centre.
        uint16_t cumul[3]={0,0,0},rang=0;
        size_t sommet=0,indice=0;
        for(const auto& l:lots){
            verifier(l.anneau<=2&&l.nombre%3==0&&l.origine==sommet&&l.premier==indice&&l.sommets<=65536&&
                     uint64_t(l.origine)+l.sommets<=n&&uint64_t(l.premier)+l.nombre<=h.indices,"Plage de bâti invalide");
            const float centre[3]={l.x,l.y,l.z};
            for(;sommet<size_t(l.origine)+l.sommets;++sommet){
                auto& s=sommets[sommet];
                float xyz[3];
                for(int k=0;k<3;++k){
                    cumul[k]=uint16_t(cumul[k]+court(k,sommet));
                    xyz[k]=centre[k]+.01f*float(int16_t(cumul[k]));
                }
                s.x=xyz[0];s.y=xyz[1];s.z=xyz[2];
                std::memcpy(&s.normale,normales+4*sommet,4);
                s.facade=uint32_t(court(4,sommet))|uint32_t(court(5,sommet))<<16;
                const uint32_t immeuble=court(3,sommet);
                verifier(immeuble<h.immeubles,"Sommet de bâti sans immeuble");
                s.mot=immeuble|uint32_t(court(6,sommet))<<16;
            }
            for(;indice<size_t(l.premier)+l.nombre;++indice){
                uint16_t ecart;
                std::memcpy(&ecart,liste+2*indice,2);
                rang=uint16_t(rang+ecart);
                verifier(rang<l.sommets,"Indice de bâti hors de son lot");
                indices[indice]=l.origine+rang;
            }
        }
        verifier(sommet==n&&indice==h.indices,"Lots de bâti incomplets");
        preparerFacades();
    }
    // Une seule face verticale par immeuble au loin. Les quatre sommets
    // partagent le centre et les deux dimensions au sol. Le shader les
    // oriente selon la vue, sans rebâtir de géométrie à chaque image.
    void preparerFacades(){
        facades.resize(lots.size());
        for(size_t i=0;i<lots.size();i++){
            const auto& l=lots[i];
            if(l.anneau!=0)continue;
            struct Limites {V bas,haut;};
            std::map<uint32_t,Limites> boites;
            for(size_t k=l.origine;k<l.origine+l.sommets;k++){
                const auto& t=sommets[k];
                const V p={t.x,t.y,t.z};
                auto& b=boites.try_emplace(t.mot&65535u,Limites{p,p}).first->second;
                b.bas=simd_min(b.bas,p);b.haut=simd_max(b.haut,p);
            }
            auto& lot=facades[i];
            lot=l;lot.premier=uint32_t(indices.size());lot.origine=uint32_t(sommets.size());
            lot.anneau=3;
            for(const auto& [numero,b]:boites){
                const V p=(b.bas+b.haut)*.5f,d=b.haut-b.bas;
                auto cote=[](float x){return uint32_t(std::clamp(x*64.f+.5f,1.f,65535.f));};
                const uint32_t taille=cote(d.x)|(cote(d.z)<<16),k=uint32_t(sommets.size());
                for(uint32_t j=0;j<4;j++)
                    sommets.push_back({p.x,j<2?b.bas.y:b.haut.y,p.z,j&1u,taille,numero});
                indices.insert(indices.end(),{k,k+2,k+1,k+1,k+2,k+3});
            }
            lot.nombre=uint32_t(indices.size())-lot.premier;
            lot.sommets=uint32_t(sommets.size())-lot.origine;
        }
    }
    // Portées par anneau et par vue (0 principale, 1 ombres, 2 reflet, 3 et
    // 4 rétroviseurs). Le fragment éteint chaque anneau en trame sur les
    // derniers 14 % de sa portée, 3,5 % pour les saillies : rien n'apparaît
    // d'un bloc.
    template<class Visible,class Dessin> void afficher(Visible visible,Dessin dessiner,int mode,const ProfilImage& profil)const{
        const int detail=std::clamp(profil.detail,0,3);
        constexpr float objets[]={156,280,450,622},saillies[]={70,110,160,220};
        const bool principal=mode==0,ombres=mode==1;
        // Les volumes suivent la portée des objets du décor. En détail
        // maximal la vue du pilote les garde jusqu'à 1 500 m.
        const float volumes=ombres?136.f:principal&&detail==3?std::min(1500.f,float(profil.portee())):objets[detail];
        // Du proche au lointain, par couronnes : la profondeur des façades de
        // la rue écarte les îlots qu'elles cachent avant leur fragment. Les
        // repères lointains, derrière tout le reste, viennent en dernier.
        constexpr float couronnes[]={45,110,220,420};
        constexpr size_t rangs=std::size(couronnes)+2;
        size_t nombre[rangs]={};
        ordre.resize(rangs*lots.size());
        for(size_t i=0;i<lots.size();++i){
            const auto& l=lots[i];
            const float portee=l.anneau==0?volumes:l.anneau==1?(principal?saillies[detail]:0.f):
                               ombres?0.f:float(profil.portee());
            const V centre={l.x,l.y,l.z};
            if(portee<=0||!visible(centre,l.rayon,portee))continue;
            size_t rang=rangs-1;
            if(l.anneau<2)for(rang=0;rang<rangs-2&&!visible(centre,l.rayon,std::min(portee,couronnes[rang]));)++rang;
            ordre[rang*lots.size()+nombre[rang]++]={uint32_t(i),uint32_t(portee)};
        }
        for(size_t rang=0;rang<rangs;++rang)for(size_t k=0;k<nombre[rang];++k){
            const auto& [i,portee]=ordre[rang*lots.size()+k];
            const auto& l=lots[i];
            const bool loin=!ombres&&l.anneau==0&&facades[i].nombre&&
                !visible(V{l.x,l.y,l.z},l.rayon,std::min(240.f,volumes*.65f));
            dessiner(loin?facades[i]:l,portee);
        }
    }
    // Arbres de la ville : un lot de cimes par case de 84 m, à la suite
    // des plantations de Monde. Aucun n'est un obstacle.
    template<class Paysage> void planter(Paysage& monde)const{
        std::map<std::pair<int,int>,std::vector<Plante>> cases;
        for(const auto& a:arbres)cases[{int(std::floor(a.p.x/84.f)),int(std::floor(a.p.z/84.f))}].push_back(a);
        for(const auto& [cle,liste]:cases){
            V bas=liste.front().p.xyz,haut=bas;
            for(const auto& a:liste){
                bas=simd_min(bas,V(a.p.xyz));haut=simd_max(haut,V(a.p.xyz)+V{0,a.p.w,0});
            }
            const V centre=.5f*(bas+haut);
            float rayon=0;
            for(const auto& a:liste){
                const float h=.5f*a.p.w;
                rayon=std::max(rayon,simd_distance(centre,V(a.p.xyz)+V{0,h,0})+std::hypot(h,.71f*a.p.w*a.d.y)+.05f);
            }
            monde.lots.push_back({centre,rayon,0,0,monde.arbres.size(),liste.size(),0,0,0,rayon});
            monde.arbres.insert(monde.arbres.end(),liste.begin(),liste.end());
        }
    }
};
}
