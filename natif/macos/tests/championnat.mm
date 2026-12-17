// CPU uniquement. La sérialisation passe par une property list en mémoire,
// sans consulter ni modifier les préférences de l’application.
#include "Championnat.hpp"
#include "Monde.hpp"
#include <iostream>
#include <numeric>
using namespace bitume;
namespace {
void exiger(bool ok,const char* cause){if(!ok)throw std::runtime_error(cause);}
NSDictionary* copie(const Championnat& coupe){
    auto d=[NSPropertyListSerialization dataWithPropertyList:coupe.donnees()
                  format:NSPropertyListBinaryFormat_v1_0 options:0 error:nil];
    exiger(d!=nil,"écriture de la sauvegarde");
    return [NSPropertyListSerialization propertyListWithData:d options:NSPropertyListMutableContainers
                    format:nullptr error:nil];
}
void calendrier(const std::vector<Circuit>& pistes){
    Championnat coupe;
    for(const auto& [code,ordre]:std::vector<std::pair<std::string,std::vector<int>>>{
        {"europe",{0,1,4,5}},{"monde",{0,1,2,4,5,3,6}},{"integral",{0,1,2,3,4,5,6,7,8}}}){
        exiger(coupe.creer(code,pistes)&&coupe.active()&&!coupe.termine(),"création");
        exiger(int(ordre.size())==coupe.nombre(),"nombre d’épreuves");
        for(size_t i=0;i<ordre.size();i++)exiger(coupe.manches()[i].circuitIndex==ordre[i],"calendrier");
    }
    exiger(!coupe.creer("autre",pistes)&&coupe.nombre()==9,"saison inconnue");
    std::vector<Circuit> anciens(3);
    anciens[0].id="marseille";anciens[1].id="val-brule";anciens[2].id="fjord";
    exiger(coupe.creer("europe",anciens)&&coupe.nombre()==3&&coupe.circuit()==1,"ancien calendrier");
    Championnat suite;
    exiger(suite.restaurer(copie(coupe),pistes)&&suite.circuit()==0&&
           suite.manches()[2].circuitIndex==4,"fusion des tronçons");
}
// Trois tours synthétiques, dernier passage dans l’ordre des identifiants.
// Le pilote demandé réalise le meilleur premier tour sans changer sa place.
void mesurer(Championnat& coupe,const Circuit& c,int rapide,bool abandon=false){
    Course co;depart(co,c);
    exiger(coupe.demarrer(co,c),"départ témoin");
    for(int tour=1;tour<=3;tour++)for(int k=0;k<12;k++){
        int id=tour==1?(k+rapide)%12:k;
        if(abandon&&tour==3&&!id)continue;
        co.temps=(tour==1?50:60*tour)+k*.125;
        if(tour<3)++co.pilotes[id].tour;
        else co.pilotes[id].arrive=true;
        coupe.suivre(co);
    }
    co.fini=!abandon;
    exiger(coupe.valider(co,c,0,abandon),"manche témoin");
    exiger(!coupe.valider(co,c,0,abandon),"validation en double");
}
void regles(const std::vector<Circuit>& pistes){
    std::vector<Circuit> liste(5);
    for(int i=0;i<5;i++)liste[i].id="c"+std::to_string(i);
    Championnat coupe;
    exiger(coupe.creer("integral",liste),"saison synthétique");
    mesurer(coupe,liste[0],0);
    int attendus[]={26,18,15,12,10,8,6,4,2,1,0,0};
    for(int i=0;i<12;i++)
        exiger(coupe.derniere()->resultats[i].points==attendus[i],"barème ou bonus du pilote zéro");
    auto etat=copie(coupe);
    NSMutableDictionary* incomplet=[etat mutableCopy];incomplet[@"indexManche"]=@(-1);
    exiger(!coupe.restaurer(incomplet,liste)&&coupe.index()==1,"rejet transactionnel");
    auto corrompu=copie(coupe);
    NSMutableArray* lignes=corrompu[@"manches"][0][@"resultats"];
    lignes[0]=lignes[1];
    exiger(!coupe.restaurer(corrompu,liste)&&coupe.index()==1,"identifiant en double");
    Championnat reprise;
    auto autres=liste;
    autres.erase(autres.begin(),autres.begin()+2);
    std::reverse(autres.begin(),autres.end());
    exiger(reprise.restaurer(etat,autres)&&reprise.index()==1&&reprise.nombre()==4&&
           reprise.circuit()==2&&reprise.classement()[0].points==26,"points perdus après retrait de circuits");
    mesurer(coupe,liste[1],9);
    exiger(coupe.derniere()->resultats[9].points==2,"bonus dixième");
    mesurer(coupe,liste[2],10);
    for(const auto& r:coupe.derniere()->resultats)exiger(!r.bonus,"bonus indu hors des dix premiers");
    mesurer(coupe,liste[3],0,true);
    auto abandon=coupe.derniere()->resultats[11];
    exiger(abandon.id==0&&abandon.abandon&&!abandon.points&&!abandon.bonus,"abandon classé");
    mesurer(coupe,liste[4],1);
    exiger(coupe.termine()&&coupe.circuit()==-1&&coupe.index()==5,"fin de coupe");
    exiger(coupe.classement()[0].id==0&&coupe.classement()[0].points==101,"somme des points");
    exiger(coupe.classement()[0].victoires==4&&coupe.classement()[0].podiums==4,"victoires et podiums");
    exiger(coupe.classement()[0].meilleurTour==50,"meilleur tour de la saison");
    Course co;depart(co,pistes.front());
    exiger(!coupe.demarrer(co,pistes.front()),"pas de sixième épreuve");
}
void classementMoteur(const std::vector<Circuit>& pistes){
    struct Mesure {int position;bool abandon;double meilleur,tempsFinal;};
    std::array<Mesure,12> etats{};
    for(int i=0;i<12;i++)etats[i]={12-i,i==0,75.+i,150.+12-i};
    // Le pilote zéro est éliminé, l’IA en tête a invalidé tous ses tours.
    etats[0].tempsFinal=-1;etats[11].meilleur=0;
    etats[2].meilleur=74.123456;
    Course co;Championnat coupe;
    exiger(coupe.creer("europe",pistes),"saison p65");
    depart(co,pistes[0],12,1);
    exiger(coupe.demarrer(co,pistes[0]),"départ p65");
    co.fini=true;
    exiger(coupe.valider(co,pistes[0],1,false,etats),"résultats p65");
    const auto& r=coupe.derniere()->resultats;
    exiger(r[0].id==11&&r[0].points==25&&r[0].meilleurTour==0,"tour invalidé p65");
    exiger(r[9].id==2&&r[9].bonus&&r[9].points==2&&r[9].meilleurTour==74.123456,"bonus IA p65");
    exiger(r[11].id==0&&r[11].abandon&&r[11].temps==0&&!r[11].points,"abandon joueur p65");
    exiger(!coupe.valider(co,pistes[0],1,false,etats),"double validation p65");
}
void saison(const std::vector<Circuit>& pistes){
    Championnat coupe;
    exiger(coupe.creer("integral",pistes),"saison complète");
    for(int i=0;i<9;i++){
        @autoreleasepool {
            const Circuit& c=pistes.at(i);
            Course co;depart(co,c,12,i==0?3:1);
            exiger(coupe.circuit()==i&&!coupe.demarrer(co,pistes[(i+1)%9]),"circuit erroné");
            exiger(coupe.demarrer(co,c)&&!coupe.valider(co,c,0),"validation anticipée");
            for(int j=0;j<15;j++){
                avancer(co,c,{1,0,0},1.f/120,0);
                coupe.suivre(co);
            }
            coupe.annuler();
            exiger(!coupe.valider(co,c,0,true)&&coupe.index()==i,"arrêt avant validation");
            depart(co,c,12,i==0?3:1);
            exiger(coupe.demarrer(co,c),"redémarrage");
            const float pluie=float(i%2);
            for(int j=0;j<120*850&&!co.fini;j++){
                avancer(co,c,automatique(co,c,pluie),1.f/120,pluie);
                coupe.suivre(co);
            }
            const double chrono=co.temps;
            exiger(co.fini&&coupe.valider(co,c,pluie),"arrivée réelle");
            exiger(co.temps==chrono&&coupe.index()==i+1,"temps du joueur modifié");
            exiger(!coupe.valider(co,c,pluie)&&!coupe.demarrer(co,c),"rejeu dupliqué");
            const auto& m=*coupe.derniere();
            int bonus=0,rang=0;
            double temps=0;
            for(const auto& r:m.resultats){
                exiger(r.temps>=temps&&r.temps>0&&r.meilleurTour>0,"classement ou tour d’un rival");
                temps=r.temps;bonus+=int(r.bonus);
                if(!r.id){rang=r.rang;exiger(r.meilleurTour==co.meilleur&&r.temps==chrono,"temps du joueur");}
            }
            exiger(bonus<=1&&rang>0&&m.pluie==bool(pluie),"attribution ou météo");
            std::cout<<c.id<<"  manche "<<coupe.index()<<"  joueur "<<rang<<"/12  arrivée "<<chrono
                     <<" s  dernier rival ou joueur "<<temps<<" s  bonus "<<bonus<<std::endl;
            Championnat reprise;
            exiger(reprise.restaurer(copie(coupe),pistes),"reprise entre manches");
            exiger([reprise.donnees() isEqual:coupe.donnees()],"résultats altérés à la reprise");
            coupe=std::move(reprise);
        }
    }
    exiger(coupe.termine()&&coupe.derniere()&&coupe.circuit()==-1,"classement final");
    auto general=coupe.classement();
    int victoires=0,podiums=0;
    for(const auto& p:general){
        victoires+=p.victoires;podiums+=p.podiums;
        std::cout<<p.nom<<"  "<<p.points<<" pts  "<<p.victoires<<" victoires  "<<p.podiums<<" podiums\n";
    }
    exiger(victoires==9&&podiums==27,"palmarès final");
}
}
int main(int argc,char** argv){
    @autoreleasepool {
        try{
            exiger(argc==2,"test-coupe DOSSIER_RESSOURCES");
            const auto pistes=catalogue(argv[1]);
            calendrier(pistes);regles(pistes);classementMoteur(pistes);saison(pistes);
            std::cout<<"Championnat validé sur les neuf pistes, sans préférences utilisateur.\n";
            return 0;
        }catch(const std::exception& e){std::cerr<<"Échec championnat, "<<e.what()<<"\n";return 1;}
    }
}
