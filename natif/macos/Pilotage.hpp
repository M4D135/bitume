#pragma once
#include "Types.hpp"
#include <algorithm>
#include <cmath>
#include <span>

// BITUME Mac. Pas fixe de 1/120 s. Modèle natif en repère curviligne.
// Les coefficients de moteur et de boîte viennent de conduite.js. Ce modèle
// de contact en plan n'emploie pas encore les corps et suspensions PhysX p65.
namespace bitume {
namespace pilotage {
using std::clamp;
constexpr float g=9.81f, empattement=2.85f, courbureMax=.14015f; // tan(.38) / 2.85
inline float ramener(const Circuit& c,float s) {
    if (c.ouvert) return clamp(s,0.f,c.longueur);
    if (s>=0 && s<c.longueur) return s;
    return s-std::floor(s/c.longueur)*c.longueur;
}
inline float ecart(const Circuit& c,float ds) {
    if (!c.ouvert) {
        if (ds>c.longueur*.5f) ds-=c.longueur;
        if (ds< -c.longueur*.5f) ds+=c.longueur;
    }
    return ds;
}
struct Intervalle { size_t a,b; float t; };
inline Intervalle intervalle(const Circuit& c,float s) {
    // Axe uniformément échantillonné. Une spéciale garde son ultime sommet.
    const size_t n=c.points.size();
    float f=ramener(c,s)*float(n-size_t(c.ouvert))/c.longueur;
    size_t i=std::min(n-1,size_t(std::max(0.f,f)));
    return {i,i==n-1 ? (c.ouvert?i:0) : i+1,clamp(f-float(i),0.f,1.f)};
}
inline float interieur(float a,float b,float t) { return a+(b-a)*t; }
inline float limite(float v) { return clamp(v,0.f,1.f); }
inline float courbure(const Point& a,const Point& b,float ds) {
    return std::atan2(a.droitX*b.droitZ-a.droitZ*b.droitX,
                      a.droitZ*b.droitZ+a.droitX*b.droitX)/ds;
}
inline float adherence(float v,float pluie) {
    return 1.72f*(1.f-.34f*limite(pluie))*(g+.0022f*v*v);
}
inline float butee(float v,float pluie) {
    return std::min(courbureMax,adherence(v,pluie)/std::max(1.f,v*v));
}
inline float couple(float rpm) {
    if (rpm<7000) return interieur(.62f,.86f,(rpm-4000)/3000);
    if (rpm<10500) return interieur(.86f,1.f,(rpm-7000)/3500);
    return interieur(1.f,.88f,limite((rpm-10500)/2300));
}
inline float moteur(Pilote& p,float gaz,float dt) {
    static constexpr float pointe[]={27,40,52,63,75,86};
    auto tours=[&](int rapport) {return 4000.f+8800.f*p.vitesse/pointe[rapport-1];};
    p.coupure=std::max(0.f,p.coupure-dt);
    if (!p.coupure) {
        const int ancien=p.rapport;
        if (p.rapport<6 && tours(p.rapport)>=12300) ++p.rapport;
        else if (p.rapport>1 && tours(p.rapport-1)<11000) --p.rapport;
        if (p.rapport!=ancien) p.coupure=.08f;
    }
    const float lie=tours(p.rapport), lancement=p.rapport==1?4000+6300*gaz:0;
    const float cible=clamp(std::max(lie,lancement),4000.f,13000.f);
    p.regime+=(cible-p.regime)*(1-std::exp(-dt/(lancement>lie?.09f:.05f)));
    if (p.coupure>0 || lie>=12800) return 0;
    return gaz*13.f*std::pow(27.f/pointe[p.rapport-1],.8f)*couple(p.regime);
}
} // namespace pilotage

inline Point positionPiste(const Circuit& c,float s) {
    using namespace pilotage;
    auto [i,j,t]=intervalle(c,s);
    const Point& a=c.points[i]; const Point& b=c.points[j];
    auto m=[t](float x,float y){return interieur(x,y,t);};
    const float x=m(a.droitX,b.droitX), y=m(a.droitY,b.droitY), z=m(a.droitZ,b.droitZ);
    const float inv=1.f/std::sqrt(x*x+y*y+z*z);
    return {m(a.x,b.x),m(a.y,b.y),m(a.z,b.z),m(a.demiLargeur,b.demiLargeur),
            x*inv,y*inv,z*inv,ramener(c,s)};
}
inline void depart(Course& course,const Circuit& c,int participants=12,int tours=3) {
    course=Course{};
    course.participants=std::clamp(participants,1,int(course.pilotes.size()));
    course.position=course.participants;
    course.tours=c.ouvert || tours==1 ? 1 : tours==5 ? 5 : tours==2 ? 2 : 3;
    for (int i=0;i<course.participants;i++) {
        Pilote& p=course.pilotes[i];
        p.s=float(i)*4.5f;
        p.d=course.participants==1 ? 0.f : (i&1)?-2.15f:2.15f;
        p.regime=4000;
    }
}
namespace pilotage {
// La vitesse et la ligne de course sont celles du jeu aux mêmes abscisses.
// Une marge de freinage par anticipation évite de découvrir un virage à son entrée.
inline Commandes ia(const Course& course,const Circuit& c,size_t i,float pluie) {
    const Pilote& p=course.pilotes[i];
    const float v=p.vitesse, vise=9+.29f*v;
    const auto [a,b,t]=intervalle(c,p.s+vise);
    const auto& ligne=c.consignes;
    const float pref=(i&1)?-1.f:1.f;
    float cible=.56f*interieur(ligne[a][0],ligne[b][0],t) + pref*(.38f+.09f*float(i%4));
    const float rythme=i==0?.97f:.86f+.009f*float((7*i)%12);
    float vitesse=86;
    const float sec=1-.23f*pluie;
    for (float avance : {0.f,10.f,20.f,35.f,55.f,80.f,110.f,145.f,185.f,235.f}) {
        auto [u,w,k]=intervalle(c,p.s+avance);
        float cibleV=interieur(ligne[u][1],ligne[w][1],k)*rythme*sec;
        // Une rampe qui dépasse 18 % impose de viser la zone de réception
        // au-delà du croisement et de garder une réserve pour le virage suivant.
        if (c.points[w].y-c.points[u].y>.18f*c.longueur/float(c.points.size()))
            cibleV=std::min(cibleV,26.5f);
        vitesse=std::min(vitesse,std::sqrt(cibleV*cibleV+2*(10.2f-3.f*pluie)*avance));
    }
    float prochain=22;
    for (size_t j=0;j<size_t(course.participants);j++) {
        if (i==j || course.pilotes[j].arrive) continue;
        const Pilote& q=course.pilotes[j];
        const float ds=ecart(c,q.s-p.s), lat=p.d-q.d;
        if (ds< -4.5f || ds>prochain) continue;
        if (std::abs(lat)>2.6f && std::abs(cible-q.d)>2.6f) continue;
        prochain=std::max(ds,5.f);
        const float cote=std::abs(lat)>.16f ? std::copysign(1.f,lat) : pref;
        const float eviter=q.d+2.85f*cote;
        if (cote*(cible-q.d)<2.85f) cible=interieur(cible,eviter,limite((22.f-ds)/14.f));
        if (ds>0 && std::abs(lat)<2.2f)
            vitesse=std::min(vitesse,std::max(0.f,q.vitesse+(ds-6.5f)*1.5f));
    }
    const Point route=positionPiste(c,p.s);
    cible=clamp(cible,2.4f-route.demiLargeur,route.demiLargeur-2.4f);
    const float k=courbure(route,positionPiste(c,p.s+vise),vise);
    const float corr=2*(cible-p.d-vise*p.lacet)/(vise*vise);
    const float rayon=k/std::max(.55f,1.f-k*p.d)+corr+g*route.droitY/std::max(90.f,v*v);
    return {limite((vitesse-v)*.68f+.16f),limite((v-vitesse)*.26f),
            clamp(rayon/butee(v,pluie),-1.f,1.f)};
}
inline void integrer(Pilote& p,const Circuit& c,Commandes cmd,float dt,float pluie) {
    const Point ici=positionPiste(c,p.s), puis=positionPiste(c,p.s+2.f);
    const float k=courbure(ici,puis,2.f), pente=(puis.y-ici.y)*.5f;
    const float v=p.vitesse, gaz=limite(cmd.gaz), frein=limite(cmd.frein);
    const bool enVol=p.hauteur>0;
    const float tau=(p.volant*cmd.direction<0 || std::abs(cmd.direction)<std::abs(p.volant))?.026f:.030f+.0002f*v;
    p.volant+=(clamp(cmd.direction,-1.f,1.f)-p.volant)*(1-std::exp(-dt/tau));
    // Échantillonner les centres de contact des quatre roues. Le vibreur
    // de Monde.hpp occupe les 75 premiers centimètres dans les courbes.
    const float cs=std::cos(p.lacet), sn=std::sin(p.lacet);
    float mu=0, herbe=0, motrices=0;
    for (float cote:{-1.f,1.f}) for (bool avant:{true,false}) {
        const float d=p.d+sn*(avant?1.35f:-1.02f)+cs*cote*(avant?.85f:.883f);
        const float hors=std::abs(d)-ici.demiLargeur;
        if (hors<=0) mu+=1.72f;
        else if (hors<=.75f && std::abs(k)>.0022f) mu+=1.58f;
        else {
            mu+=.94f; herbe+=.25f;
            if (!avant) motrices+=.5f;
        }
    }
    const float inclinaison=pente/std::sqrt(1+pente*pente);
    const float normale=std::sqrt(std::max(0.f,1-ici.droitY*ici.droitY-inclinaison*inclinaison));
    const float grip=.25f*mu*(1-.34f*limite(pluie))*(g*normale+.0022f*v*v);
    const float traction=std::min(moteur(p,gaz,dt)*(1-.35f*motrices),grip*.77f);
    const float freinage=frein*.92f*grip+(v>.5f?1.6f*(1-gaz):0);
    const float roulement=.25f+.00059f*v*v+herbe*(2.5f+.05f*v);
    // Projection de la gravité sur les axes de la voiture. La décroissance
    // sous 1 m/s évite une dérive latérale à l’arrêt sur la grille.
    const float penteG=g*(inclinaison*cs+ici.droitY*sn)*limite(v+gaz);
    const float deversG=g*(inclinaison*sn-ici.droitY*cs)*limite(v);
    const float acceleration=enVol ? -.0011f*v*v : traction-freinage-roulement-penteG;
    p.vitesse=std::max(0.f,v+acceleration*dt);
    const float vitesse=.5f*(v+p.vitesse);
    const float utilisation=(traction-freinage)/grip;
    const float lateral=grip*std::sqrt(std::max(.12f,1.f-utilisation*utilisation));
    const float rotation=enVol ? 0.f : clamp(p.volant*std::min(courbureMax,lateral/std::max(1.f,vitesse*vitesse))
                              +deversG/std::max(90.f,vitesse*vitesse),-courbureMax,courbureMax);
    p.braquage=clamp(std::atan(empattement*rotation)+.105f*p.volant*limite((v-2)/4),-.38f,.38f);
    const float pas=vitesse*dt;
    const float avance=pas*cs/std::max(.48f,1.f-k*p.d);
    const float angle=pas*rotation-avance*k;
    const float y=ici.y+p.d*ici.droitY;
    p.d+=pas*std::sin(p.lacet+angle*.5f);
    p.s+=avance;
    p.lacet=clamp(p.lacet+angle,-1.24f,1.24f);
    // En crête, l’appui et le poids ne suffisent plus à plaquer les roues
    // quand l’accélération du profil dépasse leur somme. La vitesse verticale
    // d’appel suit la pente entrante, sans connaître la position des bosses.
    const float vs=avance/dt;
    const Point avant=positionPiste(c,ici.distance-2.f);
    const float courbeY=.25f*(2*ici.y-avant.y-puis.y);
    const bool decollage=courbeY*vs*vs>g+.0022f*v*v;
    if (!enVol) p.vertical=.5f*(ici.y-avant.y)*vs+sn*v*ici.droitY;
    if (enVol || decollage) {
        const Point sol=positionPiste(c,p.s);
        const float chute=g+.0022f*v*v/(1+20*p.hauteur);
        p.hauteur=std::max(0.f,p.hauteur+(y-sol.y-p.d*sol.droitY)+dt*(p.vertical-.5f*chute*dt));
        p.vertical-=chute*dt;
    }
    const float tangage=p.hauteur>0
        ? clamp(std::atan2(p.vertical,std::max(1.f,v))-std::atan(pente),-.18f,.18f)
        : clamp(.0035f*acceleration,-.05f,.05f);
    const float roulis=clamp(-.0025f*rotation*v*v,-.04f,.04f);
    const float filtre=1-std::exp(-dt/.1f);
    p.tangage+=filtre*(tangage-p.tangage);
    p.roulis+=filtre*(roulis-p.roulis);
    // 345/369 = 115/123. Attendre la période commune aux deux essieux
    // pour ramener la phase à zéro sans saut de 23° à l’arrière.
    p.rotation=std::fmod(p.rotation+pas/.345f,123.f*6.283185307f);
}
// Enveloppe des deux maillages exportés, 4,347 m de bout en bout
// et jusqu’à 2,209 m aux moyeux arrière, avec le lacet instantané.
inline float emprise(const Pilote& p) {
    return 1.105f*std::abs(std::cos(p.lacet))+2.21f*std::abs(std::sin(p.lacet));
}
inline void rail(Pilote& p,const Circuit& c) {
    // Le rail de Monde.hpp commence à 3,21 m du bord de la chaussée.
    const float limiteD=positionPiste(c,p.s).demiLargeur+3.21f-emprise(p);
    if (std::abs(p.d)<=limiteD) return;
    if (p.lacet*p.d>0) {
        const float tangent=std::cos(p.lacet), normal=-.05f*std::sin(p.lacet);
        p.vitesse*=std::hypot(tangent,normal);
        p.lacet=std::atan2(normal,tangent);
    }
    p.d=std::copysign(limiteD,p.d);
}
inline void contact(Pilote& a,Pilote& b,const Circuit& c) {
    const float ds=ecart(c,b.s-a.s), dd=b.d-a.d;
    if (std::abs(ds)>5 || std::abs(dd)>5 || std::abs(a.hauteur-b.hauteur)>1.09f) return;
    const auto longueur=[](const Pilote& p){
        return 2.21f*std::abs(std::cos(p.lacet))+1.105f*std::abs(std::sin(p.lacet));
    };
    const float longi=longueur(a)+longueur(b)-std::abs(ds), lat=emprise(a)+emprise(b)-std::abs(dd);
    if (longi<=0 || lat<=0) return;
    if (longi<=lat) {
        Pilote& derriere=ds>=0?a:b;
        Pilote& devant=ds>=0?b:a;
        const float impulsion=.56f*std::max(0.f,derriere.vitesse-devant.vitesse);
        derriere.vitesse-=impulsion;
        devant.vitesse+=impulsion;
        // Pas de franchissement compté en repoussant la voiture vers l'arrière.
        const float recul=std::min(.5f*longi,derriere.s);
        derriere.s-=recul;
        devant.s+=longi-recul;
    } else {
        const float pouss=std::copysign(.5f*lat,dd);
        a.d-=pouss; b.d+=pouss;
        const float correction=std::copysign(.04f,dd);
        if ((a.lacet-b.lacet)*dd>0) { a.lacet-=correction; b.lacet+=correction; }
    }
}
} // namespace pilotage

inline Commandes automatique(const Course& course,const Circuit& c,float pluie) {
    return pilotage::ia(course,c,0,pluie);
}
inline void avancer(Course& course,const Circuit& c,const Commandes& cmd,float dt,float pluie) {
    if (course.fini || !(dt>0)) return;
    // En chrono, la vue ne contient que le joueur. Pas de calcul d’IA, de
    // paire de contact ou de classement avec les onze places inoccupées.
    auto tous=std::span{course.pilotes}.first(course.participants);
    std::array<Commandes,12> ordres{};
    ordres[0]=cmd;
    for (size_t i=1;i<tous.size();i++) if (!tous[i].arrive) ordres[i]=pilotage::ia(course,c,i,pluie);
    course.temps+=dt; course.tempsTour+=dt;
    for (size_t i=0;i<tous.size();i++) {
        if (!tous[i].arrive) pilotage::integrer(tous[i],c,ordres[i],dt,pluie);
    }
    for (size_t i=0;i<tous.size();i++) for (size_t j=i+1;j<tous.size();j++)
        if (!tous[i].arrive && !tous[j].arrive) pilotage::contact(tous[i],tous[j],c);
    const float fin=c.ouvert?c.longueur-240.f:c.longueur;
    for (auto& p:tous) {
        if (p.arrive) continue;
        pilotage::rail(p,c);
        if (p.s<fin) continue;
        if (&p==&tous[0]) {
            if (!course.meilleur || course.tempsTour<course.meilleur) course.meilleur=course.tempsTour;
            course.tempsTour=0;
        }
        if (p.tour>=course.tours) {
            p.arrive=true;
            if (&p==&tous[0]) course.fini=true;
        } else {
            p.s-=fin;
            ++p.tour;
        }
    }
    course.position=1;
    for (size_t i=1;i<tous.size();i++) {
        const auto& p=tous[i]; const auto& joueur=tous[0];
        if (p.arrive || p.tour>joueur.tour || (p.tour==joueur.tour && p.s>joueur.s)) ++course.position;
    }
}
} // namespace bitume
