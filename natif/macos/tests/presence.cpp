// Pause automatique : un clavier pris quelques millisecondes ne suspend pas la
// course, un vrai départ la suspend une fois.
#include "Presence.hpp"
#include <cstdio>
#include <cstdlib>

static void verifier(bool ok,const char* nom){
    if(ok)return;
    std::fprintf(stderr,"ÉCHEC : %s\n",nom);std::exit(1);
}
int main(){
    using bitume::Presence;
    Presence p;
    verifier(!p.la&&!p.echue(10),"fenêtre ouverte à l'arrière-plan");
    p.partir(1);verifier(!p.echue(9)&&!p.quitter(),"rien à perdre avant le premier retour");
    verifier(!p.revenir()&&p.la,"premier plan sans frappe perdue");
    // Relevé du 22/12/2026 : des prises du clavier de 11 à 41 ms. Ces durées
    // parcourent l'intervalle.
    constexpr double prises[]={.011,.012,.013,.014,.015,.015,.016,.017,.019,.022,.027,.033,.041};
    double t=100;
    for(double duree:prises){
        p.partir(t);
        for(double x=0;x<duree;x+=1./120)verifier(!p.echue(t+x)&&p.la,"prise brève constatée");
        verifier(p.revenir(),"frappes à relire après une prise brève");
        verifier(!p.echue(t+1)&&p.la,"minuterie échue après le retour");
        t+=40;
    }
    // Deux prises rapprochées : la minuterie de la première ne juge pas la seconde.
    p.partir(t);p.revenir();p.partir(t+.30);
    verifier(!p.echue(t+Presence::delai+.01),"deux prises confondues");
    verifier(p.echue(t+.30+Presence::delai),"seconde prise durable ignorée");
    verifier(!p.la&&!p.echue(t+5)&&!p.quitter(),"départ constaté deux fois");
    verifier(!p.revenir()&&p.la,"retour après un vrai départ");
    // Une autre application passe devant : pas de délai, et une seule annonce.
    p.partir(t+10);verifier(p.quitter()&&!p.la,"départ certain");
    verifier(!p.quitter()&&!p.echue(t+20),"départ certain annoncé deux fois");
    // Un second signal de perte ne repousse pas l'échéance.
    p.revenir();p.partir(t+30);p.partir(t+30.3);
    verifier(p.echue(t+30+Presence::delai),"échéance repoussée");
    std::puts("OK  présence : 13 prises brèves sans pause, départs réels constatés une fois");
}
