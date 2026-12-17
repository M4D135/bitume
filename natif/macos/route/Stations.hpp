#pragma once
#include "../Monde.hpp"
#include "../Pilotage.hpp"
#include <string_view>

namespace bitume::station {
// Dimensions, pigments et emprises de src/equipe-stands.js, construireDecors.
inline constexpr V acier={.37f,.42f,.45f},anthracite={.085f,.10f,.12f},gomme={.075f,.077f,.081f};
inline constexpr V ivoire={.85f,.85f,.77f},atelier={.045f,.20f,.24f},orange={.94f,.35f,.095f};
inline constexpr V rouge={.96f,.075f,.045f},vert={.12f,.97f,.35f},ambre={1,.62f,.12f};

// Le canal 5 du sol lit le pigment linéaire et l'émission de chaque sommet.
// Dans chaque lot, seuls les premiers volumes vont aussi dans le maillage PhysX.
struct Ouvrage {
    Monde& monde;
    V origine,a,h,d;
    size_t debut=monde.sol.size(),solides=0;
    V point(V p)const{return origine+a*p.x+h*p.y+d*p.z;}
    void sommet(V p,V n,V col,float lumiere=0){
        monde.sol.push_back({vec(p,col.x),vec(n,col.y),V4{5,col.z,0,lumiere}});
    }
    void face(V centre,V u,V v,V normale,V col,float lumiere=0){
        for(V p:{centre-u-v,centre+u-v,centre+u+v,centre-u-v,centre+u+v,centre-u+v})
            sommet(p,normale,col,lumiere);
    }
    void bloc(V p,V taille,V col,float lumiere=0){
        V axes[]={a,h,d},c=point(p);
        for(int i=0;i<3;i++){
            int j=(i+1)%3,k=(i+2)%3;
            for(float sens:{-1.f,1.f}){
                V n=axes[i]*sens;
                face(c+n*(taille[i]*.5f),axes[j]*(taille[j]*.5f),axes[k]*(taille[k]*.5f*sens),n,col,lumiere);
            }
        }
    }
    void cylindre(V p,float rayon,float hauteur,V col,bool pneu=false){
        // Flanc arrondi et jour central des roues empilées.
        V haut=point(p)+h*(hauteur*.5f),bas=haut-h*hauteur;
        auto rayonA=[&](int i){
            float t=(i%16)*.392699082f;
            return (a*cosf(t)+d*sinf(t))*rayon;
        };
        V r=rayonA(0);
        for(int i=1;i<=16;++i){
            V s=rayonA(i);
            face((haut+bas+r+s)*.5f,(s-r)*.5f,h*(hauteur*.5f),simd_normalize(r+s),col);
            if(pneu){
                for(V v:{r,s,s*.57f,r,s*.57f,r*.57f})sommet(haut+v,h,col);
                face((haut+bas+(r+s)*.57f)*.5f,(s-r)*.285f,h*(hauteur*.5f),-simd_normalize(r+s),col*.45f);
            }else{
                sommet(haut,h,col);sommet(haut+s,h,col);sommet(haut+r,h,col);
            }
            r=s;
        }
    }
    void finSolides(){solides=monde.sol.size()-debut;}
    void terminer(){
        if(monde.sol.size()==debut)return;
        V mini=monde.sol[debut].p.xyz,maxi=mini;
        for(size_t i=debut+1;i<monde.sol.size();++i){
            V p=monde.sol[i].p.xyz;mini=simd_min(mini,p);maxi=simd_max(maxi,p);
        }
        monde.lots.push_back({(mini+maxi)*.5f,simd_length(maxi-mini)*.5f+.01f,debut,monde.sol.size()-debut,
                              monde.arbres.size(),0,monde.prairie.size(),0,0});
        monde.lots.back().solides=solides;
    }
};

// Grille 3 × 5 de src/signalisation-course.js. La lecture reste de gauche
// à droite des deux côtés de la route, même lorsque le bras pointe à gauche.
inline std::array<int,5> lettre(char c){
    switch(c){
        case 'P':return {6,5,6,4,4};
        case 'I':return {7,2,2,2,7};
        case 'T':return {7,2,2,2,2};
        case 'N':return {5,7,7,7,5};
        case 'O':return {2,5,5,5,2};
        case 'U':return {5,5,5,5,7};
        default:return {};
    }
}
inline void potence(Monde& monde,const Circuit& c,const StationRoute& st,bool entree){
    float s=entree?st.debut+2.f:st.fin-2.f;
    auto p=positionPiste(c,s);
    V haut={0,1,0},droit=droite(p),avant=simd_normalize(simd_cross(haut,droit));
    Ouvrage m{monde,axe(p),avant,haut,droit};
    float t=entree?2.f/(st.mur0-st.debut):2.f/(st.fin-st.mur1);
    float bord=st.cote*(6.f-1.6f),d=bord+(st.d-bord)*StationRoute::transition(t);
    float pied=st.cote*(std::max(d*st.cote+st.demi,st.bord(s,p.demiLargeur))+.95f);
    m.bloc({0,2.66f,pied},{.26f,5.32f,.29f},acier);
    m.finSolides();
    m.bloc({0,.23f,pied},{.56f,.46f,.56f},anthracite);
    m.bloc({0,5.09f,(pied+d)*.5f},{.25f,.25f,fabsf(pied-d)+.27f},acier);
    m.bloc({0,4.83f,d},{.32f,.68f,2.4f},anthracite);
    m.bloc({-.17f,4.595f,d},{.025f,.042f,1.84f},entree?ambre:vert,.65f);
    std::string_view texte=entree?"PIT IN":"PIT OUT";
    for(size_t i=0;i<texte.size();++i){
        auto grille=lettre(texte[i]);
        float milieu=d+(float(i)-.5f*float(texte.size()-1))*.29f;
        for(int j=0;j<5;++j)for(int k=0;k<3;++k)if(grille[j]&(4>>k))
            m.face(m.point({-.19f,4.89f+(2-j)*.07f,milieu+(k-1)*(.235f/3)}),
                   droit*.03525f,haut*.0315f,-avant,ivoire,.6f);
    }
    m.terminer();
}

inline void garage(Monde& monde,const Circuit& c,const StationRoute& st){
    auto sol=[&](float x){
        auto p=positionPiste(c,st.sBox+x);
        return axe(p)+droite(p)*st.dBox;
    };
    // Ossature d'un seul tenant, inclinée suivant la pente moyenne du box.
    V a=simd_normalize(sol(7)-sol(-7)),d=simd_normalize(simd_cross(a,V{0,1,0})),h=simd_cross(d,a);
    Ouvrage m{monde,sol(0),a,h,d*st.cote};
    m.bloc({0,1.74f,9.78f},{14.35f,3.48f,.18f},anthracite);
    for(float x:{-7.f,7.f}){
        m.bloc({x,1.7f,8.52f},{.18f,3.4f,2.62f},atelier);
        for(float z:{3.65f,9.5f})m.bloc({x,1.73f,z},{.18f,3.46f,.18f},acier);
    }
    m.finSolides();
    m.bloc({0,-.291f,6.54f},{14.4f,.618f,6.82f},{.32f,.34f,.34f});
    m.bloc({0,3.54f,6.45f},{14.6f,.24f,7},atelier);
    m.bloc({0,3.54f,3.02f},{14.65f,.32f,.16f},ivoire);
    m.bloc({0,3.37f,3.f},{14.64f,.075f,.17f},orange);
    for(float x:{-4.7f,0.f,4.7f}){
        m.bloc({x,3.32f,6.45f},{.1f,.19f,6.55f},acier);
        m.bloc({x,3.34f,4.35f},{2.4f,.04f,.12f},ivoire,.75f);
    }
    m.bloc({4.9f,3.53f,2.9f},{1.45f,.42f,.06f},atelier);
    for(float x:{4.70f,5.08f})m.bloc({x,3.54f,2.856f},{.075f,.28f,.025f},ivoire,.45f);
    // Établi, deux écrans de télémétrie, servantes et deux piles de pneus.
    m.bloc({.45f,.58f,8.7f},{4.35f,1.12f,.92f},atelier);
    m.bloc({.45f,1.17f,8.7f},{4.5f,.1f,1.04f},acier);
    for(float x:{-.65f,.85f}){
        m.bloc({x,1.71f,8.94f},{1.25f,.74f,.15f},anthracite);
        m.bloc({x,1.71f,8.85f},{1.1f,.58f,.035f},{.075f,.32f,.34f},.6f);
        for(int n=0;n<3;++n)m.bloc({x-.2f,1.55f+n*.11f,8.826f},{.36f+n*.15f,.021f,.015f},ivoire,.6f);
    }
    for(float x:{-4.65f,4.4f}){
        m.bloc({x,.58f,7.55f},{1.5f,.9f,.72f},orange);
        for(int j=0;j<3;++j)m.bloc({x,.38f+.22f*j,7.17f},{1.23f,.035f,.04f},acier);
        for(float dx:{-.53f,.53f})m.bloc({x+dx,.14f,7.5f},{.16f,.22f,.46f},anthracite);
    }
    for(float x:{-5.7f,-4.7f})for(int n=0;n<3;n++)m.cylindre({x,.16f+n*.29f,8.86f},.38f,.28f,gomme,true);
    for(float x:{-2.4f,-1.96f}){
        m.cylindre({x,.48f,8.05f},.145f,.89f,rouge);
        m.bloc({x,.98f,8.05f},{.21f,.12f,.15f},acier);
    }
    m.bloc({-.85f,2.1f,4.f},{.22f,4.2f,.22f},acier);
    m.bloc({-.85f,4.05f,2.75f},{.2f,.22f,2.7f},acier);
    m.cylindre({-.85f,3.89f,1.53f},.21f,.33f,orange);
    m.terminer();
}

inline void peinture(Monde& monde,const Circuit& c,const StationRoute& st){
    // Ligne de rive de decor.js et quatre marques du box. Les extrémités
    // suivent les points de la nappe, également dans les raccords courbes.
    V haut={0,1,0};
    Ouvrage m{monde,axe(positionPiste(c,st.sBox)),{},haut,{}};
    auto bande=[&](float s0,float s1,float d0,float d1,float largeur,V col,float niveau){
        auto bords=[&](float s,float d){
            Point p=positionPiste(c,s);
            return std::array<V,2>{axe(p)+droite(p)*(d-.5f*largeur)+haut*niveau,
                                   axe(p)+droite(p)*(d+.5f*largeur)+haut*niveau};
        };
        auto a=bords(s0,d0),b=bords(s1,d1);
        for(V p:{a[0],b[1],b[0],a[0],a[1],b[1]})m.sommet(p,haut,col,.16f);
    };
    auto rive=[&](float s){return st.cote*(st.bord(s,positionPiste(c,s).demiLargeur)-.14f);};
    float pas=c.longueur/float(c.points.size()-1);
    for(float s=st.debut;s<st.fin;){
        float t=std::min(s+pas,st.fin);
        bande(s,t,rive(s),rive(t),.18f,V{.90f,.89f,.83f},.02f);
        s=t;
    }
    for(float signe:{-1.f,1.f}){
        float x=st.sBox+2.65f*signe,d=st.dBox+1.23f*signe;
        bande(x-.065f,x+.065f,st.dBox,st.dBox,2.58f,ivoire,.035f);
        for(float s=st.sBox-2.59f;s<st.sBox+2.59f;){
            float t=std::min(s+pas,st.sBox+2.59f);
            bande(s,t,d,d,.10f,orange,.035f);s=t;
        }
    }
    m.terminer();
}

inline void installer(Monde& monde,const Circuit& c){
    for(const auto& st:c.stations){
        potence(monde,c,st,true);
        potence(monde,c,st,false);
        garage(monde,c,st);
        peinture(monde,c,st);
    }
}
}
