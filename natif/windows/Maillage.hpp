#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <functional>
#include <future>
#include <memory>
#include <queue>
#include <span>
#include <thread>
#include <tuple>
#include <unordered_map>
#include <vector>

namespace bitume {
// Modèle allégé d'une voiture pour les passes où son détail complet ne se voit
// pas : concurrents à plus de quelques mètres, reflet de la chaussée mouillée,
// rétroviseurs et carte d'ombre.
//
// Les sommets s'en vont un à un, chacun replié sur un voisin. Tout sommet gardé
// est un sommet du modèle : un étage n'est qu'une liste d'indices sur le même
// tampon, et le shader l'articule comme le modèle complet.
//
// L'écart est mesuré, pas estimé. Des témoins gardent ce que montrait le modèle
// d'origine à un endroit donné : place, normale, teinte, matière. Chacun reste
// attaché au triangle qui le représente et il est remesuré à chaque retrait
// voisin. Un retrait n'a lieu que si tous les témoins touchés retrouvent, à
// moins de `erreur`, leur matière, leur teinte, leur normale à `normale` près et
// l'ombre que leur portent les pièces voisines.
// Entre deux pièces superposées, l'écart ne prend pas la moitié du jeu : une
// plaque posée à un millimètre de la coque ne s'y enfonce pas.
struct Etage {
    float erreur;   // écart de forme permis, en mètres
    float normale;  // cosinus minimal entre la normale d'origine et l'affichée
};
// Laque, visière et métal poli renvoient le paysage : un reflet y tourne deux
// fois plus vite que la normale, l'angle permis y est donc moitié moindre.
inline bool brillante(float matiere){return (matiere>=15.8f&&matiere<17.4f)||(matiere>=1.f&&matiere<2.f);}
struct EtageAllege {
    std::vector<uint32_t> indices;
    float ecart=0;       // plus grand écart mesuré d'un témoin, en mètres
    float disparue=0;    // diagonale de la plus grande pièce disparue
};
// Étages de la monoplace. Près de l'œil l'écart et la normale sont serrés ; au
// loin la voiture ne couvre plus que quelques dizaines de pixels.
inline constexpr Etage etagesVoiture[]={
    {.0003f,.9998f},{.0006f,.9995f},{.001f,.999f},{.0017f,.998f},{.0025f,.997f},{.004f,.995f},
    {.006f,.99f},{.01f,.98f},{.016f,.97f},{.025f,.95f},{.04f,.9f},{.08f,.8f}};
// Étages de son contour dans la carte d'ombre, où un texel couvre au moins
// 33 mm : la voiture du joueur, qui reçoit sa propre ombre, puis les autres.
inline constexpr Etage etagesOmbre[]={{.002f,.3f},{.006f,.3f}};
namespace maillage {
struct P {
    float x=0,y=0,z=0;
    P operator+(P b)const{return {x+b.x,y+b.y,z+b.z};}
    P operator-(P b)const{return {x-b.x,y-b.y,z-b.z};}
    P operator*(float k)const{return {x*k,y*k,z*k};}
};
// Sans contraction : un produit-somme fondu arrondirait autrement sur Mac et
// sur PC, et les deux machines doivent obtenir les mêmes étages.
inline float prod(P a,P b){
#pragma STDC FP_CONTRACT OFF
    return a.x*b.x+a.y*b.y+a.z*b.z;
}
inline P vectoriel(P a,P b){
#pragma STDC FP_CONTRACT OFF
    return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};
}
inline float longueur(P a){return std::sqrt(prod(a,a));}
inline P melange(P a,P b,P c,const std::array<float,3>& w){
#pragma STDC FP_CONTRACT OFF
    return {a.x*w[0]+b.x*w[1]+c.x*w[2],a.y*w[0]+b.y*w[1]+c.y*w[2],a.z*w[0]+b.z*w[1]+c.z*w[2]};
}
// Point le plus proche sur un triangle (Ericson) : poids de a, b et c. En
// double : un longeron de deux mètres large d'un centimètre y perdrait sinon
// plusieurs dixièmes de millimètre.
inline std::array<float,3> proche(P p,P a,P b,P c){
#pragma STDC FP_CONTRACT OFF
    struct D {double x,y,z;};
    auto moins=[](P u,P v){return D{double(u.x)-v.x,double(u.y)-v.y,double(u.z)-v.z};};
    auto par=[](D u,D v){return u.x*v.x+u.y*v.y+u.z*v.z;};
    const D ab=moins(b,a),ac=moins(c,a),ap=moins(p,a);
    const double d1=par(ab,ap),d2=par(ac,ap);
    if(d1<=0&&d2<=0)return {1,0,0};
    const D bp=moins(p,b);
    const double d3=par(ab,bp),d4=par(ac,bp);
    if(d3>=0&&d4<=d3)return {0,1,0};
    const double vc=d1*d4-d3*d2;
    if(vc<=0&&d1>=0&&d3<=0){const float v=float(d1/(d1-d3));return {1-v,v,0};}
    const D cp=moins(p,c);
    const double d5=par(ab,cp),d6=par(ac,cp);
    if(d6>=0&&d5<=d6)return {0,0,1};
    const double vb=d5*d2-d1*d6;
    if(vb<=0&&d2>=0&&d6<=0){const float w=float(d2/(d2-d6));return {1-w,0,w};}
    const double va=d3*d6-d5*d4;
    if(va<=0&&d4-d3>=0&&d5-d6>=0){const float w=float((d4-d3)/((d4-d3)+(d5-d6)));return {0,1-w,w};}
    const double s=va+vb+vc;
    if(!(s>0))return {1,0,0};
    const float v=float(vb/s),w=float(vc/s);
    return {1-v-w,v,w};
}
// Le canal a porte deux choses (Abri.cjs) : jusqu'à 1 l'opacité, au-dessus la
// part de ciel que les pièces voisines cachent à une pièce opaque.
template<class S> float opacite(const S& s){return std::min(s.a,1.f);}
template<class S> float abri(const S& s){return std::max(s.a,1.f)-1.f;}
inline float distanceSegment(P p,P a,P b){
#pragma STDC FP_CONTRACT OFF
    const P ab=b-a;
    const float l=prod(ab,ab);
    const float t=l>0?std::clamp(prod(p-a,ab)/l,0.f,1.f):0.f;
    return longueur(p-(a+ab*t));
}
// Le modèle est fait de pièces sans lien entre elles. Un nœud réunit les
// sommets d'un même endroit et d'un même groupe animé : le long d'une arête
// vive il en porte plusieurs, un par normale.
template<class S> struct Pieces {
    std::vector<uint32_t> noeud;    // sommet -> nœud
    std::vector<P> pos;             // nœud -> place
    std::vector<uint32_t> piece;    // triangle -> pièce, UINT32_MAX s'il est plat
    uint32_t nombre=0;
    Pieces(std::span<const S> sommets,std::span<const uint32_t> indices):noeud(sommets.size()),piece(indices.size()/3,UINT32_MAX){
        struct Lieu {int32_t x,y,z;uint32_t g;bool operator==(const Lieu&)const=default;};
        struct Hachage {size_t operator()(const Lieu& l)const{
            uint64_t h=1469598103934665603ull;
            for(uint32_t m:{uint32_t(l.x),uint32_t(l.y),uint32_t(l.z),l.g}){h^=m;h*=1099511628211ull;h^=h>>29;}
            return size_t(h);
        }};
        std::unordered_map<Lieu,uint32_t,Hachage> lieux;lieux.reserve(sommets.size());
        for(size_t i=0;i<sommets.size();++i){
            const auto& s=sommets[i];
            uint32_t g;std::memcpy(&g,&s.groupe,4);
            const Lieu l{int32_t(std::lround(s.x*2e5f)),int32_t(std::lround(s.y*2e5f)),int32_t(std::lround(s.z*2e5f)),g};
            const auto [it,neuf]=lieux.try_emplace(l,uint32_t(pos.size()));
            if(neuf)pos.push_back({s.x,s.y,s.z});
            noeud[i]=it->second;
        }
        std::vector<uint32_t> parent(pos.size()),numero(pos.size(),UINT32_MAX);
        for(size_t i=0;i<parent.size();++i)parent[i]=uint32_t(i);
        auto racine=[&](uint32_t x){while(parent[x]!=x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
        auto coin=[&](size_t t,size_t k){return noeud[indices[3*t+k]];};
        auto plat=[&](size_t t){return coin(t,0)==coin(t,1)||coin(t,1)==coin(t,2)||coin(t,0)==coin(t,2);};
        for(size_t t=0;t<piece.size();++t)if(!plat(t)){
            const auto a=racine(coin(t,0));
            parent[racine(coin(t,1))]=a;parent[racine(coin(t,2))]=a;
        }
        for(size_t t=0;t<piece.size();++t)if(!plat(t)){
            auto& n=numero[racine(coin(t,0))];
            if(n==UINT32_MAX)n=nombre++;
            piece[t]=n;
        }
    }
};
// Jeu entre une pièce et celles qui la recouvrent ou qu'elle recouvre, tournées
// du même côté à 45° près. Au-delà de `portee`, il n'est pas cherché.
struct Couches {
    static constexpr float portee=.02f;
    struct Face {P a,b,c,n;uint32_t piece;};
    std::vector<Face> faces;
    std::unordered_map<uint64_t,std::vector<uint32_t>> cases;
    static uint64_t cle(int x,int y,int z){
        auto v=[](int i){return uint64_t(uint32_t(i+(1<<20))&0x1fffffu);};
        return v(x)<<42|v(y)<<21|v(z);
    }
    static int rang(float v){return int(std::floor(v/portee));}
    template<class S> Couches(std::span<const uint32_t> indices,const Pieces<S>& modele){
#pragma STDC FP_CONTRACT OFF
        for(size_t t=0;t<modele.piece.size();++t)if(modele.piece[t]!=UINT32_MAX){
            const P a=modele.pos[modele.noeud[indices[3*t]]],b=modele.pos[modele.noeud[indices[3*t+1]]],c=modele.pos[modele.noeud[indices[3*t+2]]];
            P n=vectoriel(b-a,c-a);
            const float l=longueur(n);
            if(!(l>1e-12f))continue;
            n=n*(1/l);
            const auto f=uint32_t(faces.size());
            faces.push_back({a,b,c,n,modele.piece[t]});
            const auto [x0,x1]=std::minmax({a.x,b.x,c.x});
            const auto [y0,y1]=std::minmax({a.y,b.y,c.y});
            const auto [z0,z1]=std::minmax({a.z,b.z,c.z});
            // Demi-diagonale d'une case : un grand panneau oblique n'entre que
            // dans celles que son plan traverse.
            const float demi=.5f*portee*(std::abs(n.x)+std::abs(n.y)+std::abs(n.z))+1e-6f;
            for(int x=rang(x0);x<=rang(x1);++x)for(int y=rang(y0);y<=rang(y1);++y)for(int z=rang(z0);z<=rang(z1);++z){
                const P m{(float(x)+.5f)*portee,(float(y)+.5f)*portee,(float(z)+.5f)*portee};
                if(std::abs(prod(m-a,n))<=demi)cases[cle(x,y,z)].push_back(f);
            }
        }
    }
    float jeu(P p,P n,uint32_t piece)const{
#pragma STDC FP_CONTRACT OFF
        float m=portee*portee;
        const float l=longueur(n)*.7f;
        const int X=rang(p.x),Y=rang(p.y),Z=rang(p.z);
        for(int x=X-1;x<=X+1;++x)for(int y=Y-1;y<=Y+1;++y)for(int z=Z-1;z<=Z+1;++z){
            const auto it=cases.find(cle(x,y,z));
            if(it==cases.end())continue;
            for(auto i:it->second){
                const auto& f=faces[i];
                if(f.piece==piece||prod(f.n,n)<l)continue;
                const float d=prod(p-f.a,f.n);
                if(d*d>=m)continue;
                const auto w=proche(p,f.a,f.b,f.c);
                const P e=p-melange(f.a,f.b,f.c,w);
                m=std::min(m,prod(e,e));
            }
        }
        return m<portee*portee?std::sqrt(m):1e9f;
    }
};
struct Garde {uint32_t triangle;std::array<uint32_t,3> sommets;};
struct Pli {std::vector<Garde> gardes;float ecart=0,disparue=0;};
// Allège les triangles `sujets`, un étage après l'autre, chacun partant du
// précédent. `semis` : espacement des témoins le long des arêtes.
template<class S> std::vector<Pli> plier(std::span<const S> sommets,std::span<const uint32_t> indices,const Pieces<S>& modele,
                                         const Couches* couches,const std::vector<uint32_t>& sujets,std::span<const Etage> etages,float semis){
#pragma STDC FP_CONTRACT OFF
    const size_t nt=sujets.size();
    using Triple=std::array<uint32_t,3>;
    std::vector<P> pos;
    std::vector<Triple> tri(nt),nd(nt);         // sommets et nœuds de chaque triangle
    {
        std::unordered_map<uint32_t,uint32_t> local;local.reserve(nt);
        for(size_t t=0;t<nt;++t)for(size_t k=0;k<3;++k){
            const auto s=indices[3*size_t(sujets[t])+k],g=modele.noeud[s];
            const auto [it,neuf]=local.try_emplace(g,uint32_t(pos.size()));
            if(neuf)pos.push_back(modele.pos[g]);
            tri[t][k]=s;nd[t][k]=it->second;
        }
    }
    const size_t nn=pos.size();
    std::vector<uint8_t> vif(nt,1);
    std::vector<std::vector<uint32_t>> anneau(nn),attaches(nt);
    for(size_t t=0;t<nt;++t)for(auto n:nd[t])anneau[n].push_back(uint32_t(t));
    auto normale=[&](uint32_t s){return P{sommets[s].nx,sommets[s].ny,sommets[s].nz};};
    auto pareils=[&](uint32_t a,uint32_t b){
        const auto &x=sommets[a],&y=sommets[b];
        return x.matiere==y.matiere&&x.groupe==y.groupe&&x.r==y.r&&x.g==y.g&&x.b==y.b&&opacite(x)==opacite(y);
    };
    auto aire=[&](const Triple& n){return .5*double(longueur(vectoriel(pos[n[1]]-pos[n[0]],pos[n[2]]-pos[n[0]])));};
    struct Piece {double debut=0,reste=0;P bas{1e9f,1e9f,1e9f},haut{-1e9f,-1e9f,-1e9f};float diagonale=0;};
    std::vector<Piece> pieces;
    std::vector<uint32_t> piece(nt);
    {
        std::unordered_map<uint32_t,uint32_t> rang;
        for(size_t t=0;t<nt;++t){
            const auto [it,neuve]=rang.try_emplace(modele.piece[sujets[t]],uint32_t(pieces.size()));
            if(neuve)pieces.emplace_back();
            auto& p=pieces[piece[t]=it->second];
            p.debut+=aire(nd[t]);
            for(auto n:nd[t]){
                const P q=pos[n];
                p.bas={std::min(p.bas.x,q.x),std::min(p.bas.y,q.y),std::min(p.bas.z,q.z)};
                p.haut={std::max(p.haut.x,q.x),std::max(p.haut.y,q.y),std::max(p.haut.z,q.z)};
            }
        }
        for(auto& p:pieces){p.reste=p.debut;p.diagonale=longueur(p.haut-p.bas);}
    }
    // Les sommets deviennent témoins en partant. Les arêtes et le centre de
    // chaque triangle en portent d'avance : deux nappes qui partagent leurs
    // sommets peuvent s'écarter au milieu d'un panneau vrillé.
    struct Temoin {P p,n;float r,g,b,matiere,marge,abri;};  // marge : écart que lui laisse la couche voisine
    std::vector<Temoin> temoins;temoins.reserve(3*nt);
    auto marger=[&](P p,P n,size_t t){
        if(!couches)return 1e9f;
        // matiere() lit le relief au millimètre : bombé des feux stop, de 1 à
        // 11 mm, et retrait de l'épaule des pneus, à partir de 2 mm. Un pneu
        // aux cordes plus creuses s'éclairerait par taches tournantes.
        const auto& s=sommets[tri[t][0]];
        const float lu=int(s.groupe)==7?1e-5f:s.matiere==7.25f&&s.groupe>=1&&s.groupe<5?.0015f:1e9f;
        return std::min(lu,std::max(1e-5f,.45f*couches->jeu(p,n,modele.piece[sujets[t]])));
    };
    std::unordered_map<uint32_t,float> marges;marges.reserve(couches?2*nt:0);
    if(couches)for(size_t t=0;t<nt;++t)for(size_t k=0;k<3;++k)
        if(const auto [it,neuf]=marges.try_emplace(tri[t][k],0.f);neuf)it->second=marger(pos[nd[t][k]],normale(tri[t][k]),t);
    for(size_t t=0;t<nt;++t){
        const auto &a=sommets[tri[t][0]],&b=sommets[tri[t][1]],&c=sommets[tri[t][2]];
        auto semer=[&](const std::array<float,3>& w){
            attaches[t].push_back(uint32_t(temoins.size()));
            const P p=melange(pos[nd[t][0]],pos[nd[t][1]],pos[nd[t][2]],w),n=melange(normale(tri[t][0]),normale(tri[t][1]),normale(tri[t][2]),w);
            temoins.push_back({p,n,a.r*w[0]+b.r*w[1]+c.r*w[2],a.g*w[0]+b.g*w[1]+c.g*w[2],a.b*w[0]+b.b*w[1]+c.b*w[2],a.matiere,marger(p,n,t),abri(a)*w[0]+abri(b)*w[1]+abri(c)*w[2]});
        };
        for(size_t k=0;k<3;++k){
            const size_t l=(k+1)%3;
            // Une arête partagée n'est semée que d'un côté.
            const auto& voisins=anneau[nd[t][k]];
            if(tri[t][k]>tri[t][l]&&std::any_of(voisins.begin(),voisins.end(),[&](uint32_t q){
                for(size_t i=0;i<3;++i)if(tri[q][i]==tri[t][l]&&tri[q][(i+1)%3]==tri[t][k])return true;
                return false;}))continue;
            const int m=std::min(16,int(longueur(pos[nd[t][l]]-pos[nd[t][k]])/semis));
            for(int i=1;i<=m;++i){
                std::array<float,3> w{};
                w[l]=float(i)/float(m+1);w[k]=1-w[l];
                semer(w);
            }
        }
        semer({1.f/3,1.f/3,1.f/3});
    }

    float permis=0,cosinus=1,atteint=0,disparue=0;
    std::vector<uint32_t> version(nn),marque(nn);
    uint32_t tampon=0;
    std::unordered_map<uint64_t,float> rives;             // écart déjà pris par une lisière repliée
    auto arete=[](uint32_t a,uint32_t b){return a<b?uint64_t(a)<<32|b:uint64_t(b)<<32|a;};
    std::vector<std::pair<uint32_t,uint32_t>> carte;      // sommet de u -> sommet de v
    std::vector<Triple> neufs,neufsNd;                    // triangles repliés
    std::vector<uint32_t> restes,morts,voisins,lisiere,propres,candidats;
    std::vector<P> faces;
    // Voisins de u, et parmi eux ceux que joint une lisière : une arête où un
    // triangle n'a pas de suite du même côté, bord d'une tôle ou d'un trou, que
    // la tôle ait une face ou deux. Une lisière ne se plie que sur elle-même,
    // sinon un trou pourrait se reboucher sans qu'aucun témoin ne le voie.
    auto entourer=[&](uint32_t u){
        lisiere.clear();voisins.clear();faces.clear();
        for(auto t:anneau[u]){
            const P f=vectoriel(pos[nd[t][1]]-pos[nd[t][0]],pos[nd[t][2]]-pos[nd[t][0]]);
            const float l=longueur(f);
            faces.push_back(l>1e-12f?f*(1/l):P{});
            for(auto n:nd[t])if(n!=u&&std::find(voisins.begin(),voisins.end(),n)==voisins.end())voisins.push_back(n);
        }
        for(auto n:voisins){
            auto porte=[&](size_t i){const auto& a=nd[anneau[u][i]];return a[0]==n||a[1]==n||a[2]==n;};
            bool seule=false;
            for(size_t i=0;i<faces.size()&&!seule;++i)if(porte(i)){
                seule=true;
                for(size_t j=0;j<faces.size()&&seule;++j)if(j!=i&&porte(j)&&prod(faces[i],faces[j])>=0)seule=false;
            }
            if(seule)lisiere.push_back(n);
        }
    };
    // Replie u sur v. Faux si la couture, la topologie ou l'orientation d'un
    // triangle l'interdit.
    auto replier=[&](uint32_t u,uint32_t v)->bool{
        carte.clear();neufs.clear();neufsNd.clear();restes.clear();morts.clear();
        tampon+=2;
        for(auto t:anneau[u]){
            size_t iu=3,iv=3;
            for(size_t k=0;k<3;++k){if(nd[t][k]==u)iu=k;else if(nd[t][k]==v)iv=k;}
            if(iv==3){restes.push_back(t);continue;}
            morts.push_back(t);
            marque[nd[t][3-iu-iv]]=tampon;
            const uint32_t a=tri[t][iu],b=tri[t][iv];
            if(!pareils(a,b))return false;
            bool connu=false;
            for(const auto& [x,y]:carte)if(x==a){if(y!=b)return false;connu=true;}
            if(!connu)carte.push_back({a,b});
        }
        if(morts.empty()||restes.empty())return false;
        // Un voisin commun hors des triangles qui disparaissent : pli interdit.
        for(auto t:anneau[v])for(auto n:nd[t])if(n!=u&&n!=v&&marque[n]!=tampon)marque[n]=tampon+1;
        for(auto t:restes)for(auto n:nd[t])if(n!=u&&marque[n]==tampon+1)return false;
        for(auto t:restes){
            Triple q=tri[t],m=nd[t];
            size_t iu=0;
            while(m[iu]!=u)++iu;
            uint32_t vers=UINT32_MAX;
            for(const auto& [x,y]:carte)if(x==q[iu])vers=y;
            if(vers==UINT32_MAX)for(const auto& [x,y]:carte)
                if(pareils(x,q[iu])&&prod(normale(x),normale(q[iu]))>.9995f){vers=y;break;}
            if(vers==UINT32_MAX)return false;
            const P avant=vectoriel(pos[m[1]]-pos[m[0]],pos[m[2]]-pos[m[0]]);
            q[iu]=vers;m[iu]=v;
            const P apres=vectoriel(pos[m[1]]-pos[m[0]],pos[m[2]]-pos[m[0]]);
            const float la=longueur(avant),lb=longueur(apres);
            if(!(lb>1e-10f)||(la>1e-10f&&prod(avant,apres)<.5f*la*lb))return false;
            neufs.push_back(q);neufsNd.push_back(m);
        }
        return true;
    };
    // Distance d'un témoin au triangle replié qui le représente, et son rang ;
    // négatif si aucun ne convient.
    auto mesurer=[&](const Temoin& v,int& rang)->float{
        float mieux=1e9f;rang=-1;
        const float ln=longueur(v.n),seuil=brillante(v.matiere)?.75f+.25f*cosinus:cosinus;
        for(size_t k=0;k<neufs.size();++k){
            const auto& q=neufs[k];const auto& m=neufsNd[k];
            const auto &a=sommets[q[0]],&b=sommets[q[1]],&c=sommets[q[2]];
            if(a.matiere!=v.matiere)continue;
            const auto w=proche(v.p,pos[m[0]],pos[m[1]],pos[m[2]]);
            const P e=v.p-melange(pos[m[0]],pos[m[1]],pos[m[2]],w);
            const float d=prod(e,e);
            if(d>=mieux)continue;
            const P r=melange(normale(q[0]),normale(q[1]),normale(q[2]),w);
            const float l=longueur(r);
            if(!(l>1e-6f)||prod(r,v.n)<seuil*l*ln)continue;
            if(std::abs(a.r*w[0]+b.r*w[1]+c.r*w[2]-v.r)>.004f||std::abs(a.g*w[0]+b.g*w[1]+c.g*w[2]-v.g)>.004f||
               std::abs(a.b*w[0]+b.b*w[1]+c.b*w[2]-v.b)>.004f)continue;
            // Un douzième de la lumière du ciel ne se voit pas d'un étage à
            // l'autre. Au loin la tolérance suit l'écart permis.
            if(std::abs(abri(a)*w[0]+abri(b)*w[1]+abri(c)*w[2]-v.abri)>.08f+10.f*permis)continue;
            mieux=d;rang=int(k);
        }
        mieux=std::sqrt(mieux);
        if(mieux>std::min(permis,v.marge))rang=-1;
        return mieux;
    };
    auto temoigner=[&](uint32_t s,uint32_t u){
        const auto& v=sommets[s];
        return Temoin{pos[u],normale(s),v.r,v.g,v.b,v.matiere,couches?marges.find(s)->second:1e9f,abri(v)};
    };
    auto relever=[&](uint32_t u){
        propres.clear();
        for(auto t:anneau[u])for(size_t k=0;k<3;++k)
            if(nd[t][k]==u&&std::find(propres.begin(),propres.end(),tri[t][k])==propres.end())propres.push_back(tri[t][k]);
    };
    using Entree=std::tuple<float,uint32_t,uint32_t,uint32_t>;   // coût, u, v, version de u
    std::priority_queue<Entree,std::vector<Entree>,std::greater<Entree>> file;
    auto evaluer=[&](uint32_t u){
        ++version[u];
        if(anneau[u].empty())return;
        entourer(u);
        if(!lisiere.empty()&&lisiere.size()!=2)return;
        candidats=lisiere.empty()?voisins:lisiere;
        relever(u);
        for(auto v:candidats){
            float d=0;
            if(!lisiere.empty()){
                d=distanceSegment(pos[u],pos[v],pos[lisiere[lisiere[0]==v]]);
                if(d>permis)continue;
            }
            if(!replier(u,v))continue;
            bool tenu=true;
            for(auto s:propres){
                int k;const float e=mesurer(temoigner(s,u),k);
                if(k<0){tenu=false;break;}
                d=std::max(d,e);
            }
            // À écart égal, replier sur le plus proche : triangles moins étirés.
            if(tenu)file.push({d+longueur(pos[u]-pos[v])*1e-3f,u,v,version[u]});
        }
    };
    std::vector<Pli> sortie;
    std::vector<uint32_t> touches,concernes;
    std::vector<int> places;
    for(const auto& etage:etages){
        permis=etage.erreur;cosinus=etage.normale;
        // Une pièce plus petite que la moitié de l'écart permis disparaît.
        for(size_t t=0;t<nt;++t)if(vif[t]&&pieces[piece[t]].diagonale<.5f*permis){
            disparue=std::max(disparue,pieces[piece[t]].diagonale);
            vif[t]=0;attaches[t].clear();
            for(auto n:nd[t]){auto& a=anneau[n];a.erase(std::find(a.begin(),a.end(),uint32_t(t)));}
        }
        for(uint32_t u=0;u<nn;++u)evaluer(u);
        while(!file.empty()){
            const auto [cout,u,v,ver]=file.top();file.pop();
            if(ver!=version[u]||!replier(u,v))continue;
            // Une pièce garde neuf dixièmes de sa surface : un tube reste
            // au moins un prisme, une tôle ne se réduit pas à une arête.
            auto& p=pieces[piece[restes[0]]];
            double delta=0;
            for(auto t:morts)delta-=aire(nd[t]);
            for(auto t:restes)delta-=aire(nd[t]);
            for(const auto& q:neufsNd)delta+=aire(q);
            if(p.reste+delta<.9*p.debut)continue;
            entourer(u);
            float pris=0;
            uint32_t autre=UINT32_MAX;
            if(!lisiere.empty()){
                autre=lisiere[lisiere[0]==v];
                auto deja=[&](uint32_t n){const auto it=rives.find(arete(u,n));return it==rives.end()?0.f:it->second;};
                pris=distanceSegment(pos[u],pos[v],pos[autre])+std::max(deja(v),deja(autre));
                if(pris>permis)continue;
            }
            // Mesure complète : les sommets de u et tous les témoins alentour.
            relever(u);
            const size_t debut=temoins.size();
            concernes.clear();places.clear();
            for(auto s:propres){concernes.push_back(uint32_t(temoins.size()));temoins.push_back(temoigner(s,u));}
            for(auto t:morts)concernes.insert(concernes.end(),attaches[t].begin(),attaches[t].end());
            for(auto t:restes)concernes.insert(concernes.end(),attaches[t].begin(),attaches[t].end());
            bool tenu=true;float pire=pris;
            for(auto c:concernes){
                int k;const float d=mesurer(temoins[c],k);
                if(k<0){tenu=false;break;}
                pire=std::max(pire,d);places.push_back(k);
            }
            if(!tenu){temoins.resize(debut);continue;}
            atteint=std::max(atteint,pire);
            p.reste+=delta;
            if(autre!=UINT32_MAX){rives.erase(arete(u,v));rives.erase(arete(u,autre));rives[arete(v,autre)]=pris;}
            touches.clear();
            auto toucher=[&](uint32_t n){if(n!=u&&std::find(touches.begin(),touches.end(),n)==touches.end())touches.push_back(n);};
            for(auto t:morts){
                vif[t]=0;attaches[t].clear();
                for(auto n:nd[t])if(n!=u){auto& a=anneau[n];a.erase(std::find(a.begin(),a.end(),t));toucher(n);}
            }
            for(size_t k=0;k<restes.size();++k){
                const auto t=restes[k];
                tri[t]=neufs[k];nd[t]=neufsNd[k];attaches[t].clear();anneau[v].push_back(t);
                for(auto n:nd[t])toucher(n);
            }
            for(size_t k=0;k<concernes.size();++k)attaches[restes[size_t(places[k])]].push_back(concernes[k]);
            anneau[u].clear();++version[u];
            for(auto n:touches)evaluer(n);
        }
        Pli pli;pli.ecart=atteint;pli.disparue=disparue;
        for(size_t t=0;t<nt;++t)if(vif[t])pli.gardes.push_back({sujets[t],tri[t]});
        sortie.push_back(std::move(pli));
    }
    return sortie;
}
}
// Étages de plus en plus sobres d'un modèle. Chaque pièce se plie seule : elles
// sont réparties entre les fils selon leur poids, puis l'ordre des triangles du
// modèle est rétabli. Le résultat ne dépend pas du nombre de fils.
// `superposees` : tenir le jeu entre pièces superposées, inutile à un contour.
template<class S> std::vector<EtageAllege> alleger(std::span<const S> sommets,std::span<const uint32_t> indices,
                                                   std::span<const Etage> etages,bool superposees=true,unsigned fils=0,float semis=.008f){
    using namespace maillage;
    const Pieces<S> modele(sommets,indices);
    std::unique_ptr<const Couches> couches;
    if(superposees)couches=std::make_unique<const Couches>(indices,modele);
    const unsigned n=std::max(1u,fils?fils:std::min(8u,std::thread::hardware_concurrency()));
    std::vector<uint32_t> poids(modele.nombre),ordre(modele.nombre),fil(modele.nombre);
    for(auto p:modele.piece)if(p!=UINT32_MAX)++poids[p];
    for(uint32_t i=0;i<modele.nombre;++i)ordre[i]=i;
    std::stable_sort(ordre.begin(),ordre.end(),[&](uint32_t a,uint32_t b){return poids[a]>poids[b];});
    std::vector<uint64_t> charge(n);
    for(auto p:ordre){
        const auto k=size_t(std::min_element(charge.begin(),charge.end())-charge.begin());
        fil[p]=uint32_t(k);charge[k]+=poids[p];
    }
    std::vector<std::vector<uint32_t>> sujets(n);
    for(size_t t=0;t<modele.piece.size();++t)if(modele.piece[t]!=UINT32_MAX)sujets[fil[modele.piece[t]]].push_back(uint32_t(t));
    std::vector<std::future<std::vector<Pli>>> travaux;
    for(const auto& s:sujets)travaux.push_back(std::async(std::launch::async,[&]{return plier(sommets,indices,modele,couches.get(),s,etages,semis);}));
    std::vector<std::vector<Garde>> gardes(etages.size());
    std::vector<EtageAllege> sortie(etages.size());
    for(auto& travail:travaux){
        const auto plis=travail.get();
        for(size_t e=0;e<plis.size();++e){
            gardes[e].insert(gardes[e].end(),plis[e].gardes.begin(),plis[e].gardes.end());
            sortie[e].ecart=std::max(sortie[e].ecart,plis[e].ecart);
            sortie[e].disparue=std::max(sortie[e].disparue,plis[e].disparue);
        }
    }
    for(size_t e=0;e<etages.size();++e){
        std::sort(gardes[e].begin(),gardes[e].end(),[](const Garde& a,const Garde& b){return a.triangle<b.triangle;});
        sortie[e].indices.reserve(3*gardes[e].size());
        for(const auto& g:gardes[e])sortie[e].indices.insert(sortie[e].indices.end(),g.sommets.begin(),g.sommets.end());
    }
    return sortie;
}
}
