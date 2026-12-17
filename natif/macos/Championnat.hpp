#pragma once
#import <Foundation/Foundation.h>
#include "Pilotage.hpp"
#include <string_view>

// Portage du règlement de src/championnat.js. Les résultats validés sont
// conservés par identifiant de circuit. Le classement en est toujours déduit.
namespace bitume {
struct ResultatCoupe {
    int id=0,rang=0,points=0;
    bool abandon=false,bonus=false;
    double meilleurTour=0,temps=0;
};
struct MancheCoupe {
    std::string circuitId;
    int circuitIndex=-1;
    bool pluie=false;
    int tours=0;
    std::array<ResultatCoupe,12> resultats{};
};
struct PiloteCoupe {
    int id=0;
    std::string nom;
    int points=0,victoires=0,podiums=0;
    double meilleurTour=0;
};
class Championnat {
    static constexpr int bareme[]={25,18,15,12,10,8,6,4,2,1,0,0};
    static constexpr const char* noms[]={"Vous","R. Castagnet","E. Varenne","P. Morvan",
        "L. Brasquet","H. Delacour","T. Okafor","J. Vanmeer","S. Ferrandi","K. Lindgren",
        "M. Duvernet","A. Kowalczyk"};
    std::string formule;
    std::vector<MancheCoupe> calendrier;
    int prochaine=0;
    bool stockageOK=true;

    struct Passage {
        int tours=0;
        double dernier=0,meilleur=0,arrivee=0;
    };
    struct Suivi {
        int manche=-1;
        double instant=0,drapeau=0;
        std::array<Passage,12> passages{};
    } suivi;
    static int chercher(const std::vector<Circuit>& liste,const std::string& id){
        for(size_t i=0;i<liste.size();i++)if(liste[i].id==id)return int(i);
        return -1;
    }
    static int rattacher(const std::vector<Circuit>& liste,const std::string& id){
        int i=chercher(liste,id);
        if(i>=0)return i;
        if(id=="val-brule"||id=="cap-sequoia")return chercher(liste,"forets-du-pacifique");
        if(id=="brume-de-jade"||id=="corail")return chercher(liste,"karst-et-lagon");
        if(id=="fjord"||id=="lande-noire")return chercher(liste,"nord-atlantique");
        return -1;
    }
    // Premier tour le plus rapide dans l’ordre du classement, sans
    // redistribution si son auteur est au-delà de la dixième place.
    static void attribuer(MancheCoupe& m){
        ResultatCoupe* rapide=nullptr;
        for(auto& r:m.resultats){
            if(!r.abandon&&r.meilleurTour>0&&(!rapide||r.meilleurTour<rapide->meilleurTour))rapide=&r;
        }
        int i=0;
        for(auto& r:m.resultats){
            r.bonus=&r==rapide&&i<10;
            r.points=r.abandon?0:bareme[i]+int(r.bonus);
            r.rang=++i;
        }
    }
public:
    bool active()const{return !calendrier.empty();}
    bool termine()const{return active()&&prochaine==nombre();}
    int index()const{return prochaine;}
    int nombre()const{return int(calendrier.size());}
    int circuit()const{return prochaine<nombre()?calendrier[prochaine].circuitIndex:-1;}
    const std::string& saison()const{return formule;}
    static std::string titre(std::string_view code){
        if(code=="europe")return "Coupe d'Europe";
        if(code=="monde")return "Tour du Monde";
        if(code=="integral")return "Grand Championnat Intégral";
        return {};
    }
    std::string nom()const{return titre(formule);}
    bool sauvegardeOK()const{return stockageOK;}
    const std::vector<MancheCoupe>& manches()const{return calendrier;}
    const MancheCoupe* derniere()const{return prochaine?&calendrier[prochaine-1]:nullptr;}
    static const char* pilote(int id){return noms[id];}
    bool creer(const std::string& code,const std::vector<Circuit>& liste){
        if(titre(code).empty()||liste.empty())return false;
        Championnat neuf;
        neuf.formule=code;
        auto ajouter=[&](int i){
            if(i>=0&&i<int(liste.size()))neuf.calendrier.push_back({liste[i].id,i});
        };
        if(code=="integral"){
            for(size_t i=0;i<liste.size();i++)ajouter(int(i));
        }else{
            const bool europe=code=="europe";
            const std::vector<std::string> actuels=europe
                ?std::vector<std::string>{"forets-du-pacifique","marseille","nord-atlantique","route-des-cimes"}
                :std::vector<std::string>{"forets-du-pacifique","marseille","karst-et-lagon","nord-atlantique",
                                          "route-des-cimes","sierra","baikal"};
            const std::vector<std::string> anciens=europe
                ?std::vector<std::string>{"val-brule","marseille","fjord","route-des-cimes","larche"}
                :std::vector<std::string>{"val-brule","marseille","corail","cap-sequoia","fjord","route-des-cimes",
                                          "sierra","brume-de-jade"};
            const bool ancien=std::any_of(anciens.begin(),anciens.end(),[&](const auto& id){
                return chercher(liste,id)>=0&&std::find(actuels.begin(),actuels.end(),id)==actuels.end();
            });
            for(const auto& id:ancien?anciens:actuels)ajouter(chercher(liste,id));
            if(!neuf.active()){
                if(europe)for(int i:{0,1,4,5,6})ajouter(i);
                else for(int i=0;i<8;i++)ajouter(i);
            }
        }
        if(!neuf.active())return false;
        *this=std::move(neuf);
        return true;
    }
    // Un redémarrage ne touche pas au championnat enregistré. Quitter
    // depuis la pause annule cette tentative et conserve la même manche.
    void annuler(){suivi={};}
    bool demarrer(const Course& co,const Circuit& c){
        annuler();
        if(prochaine>=nombre()||calendrier[prochaine].circuitId!=c.id||
           co.participants!=12||co.fini||co.temps!=0)return false;
        suivi.manche=prochaine;
        return true;
    }
    void suivre(const Course& co){
        if(suivi.manche!=prochaine||co.temps<=suivi.instant)return;
        suivi.instant=co.temps;
        for(size_t i=0;i<suivi.passages.size();i++){
            auto& t=suivi.passages[i];
            const auto& p=co.pilotes[i];
            const int tours=p.tour-1+int(p.arrive);
            if(tours<=t.tours)continue;
            const double duree=co.temps-t.dernier;
            if(tours==t.tours+1&&(!t.meilleur||duree<t.meilleur))t.meilleur=duree;
            t.tours=tours;t.dernier=co.temps;
            if(p.arrive){
                t.arrivee=co.temps;
                if(!suivi.drapeau)suivi.drapeau=co.temps;
            }
        }
    }
    // Le moteur p65 dispose des instants interpolés, des tours invalidés,
    // des abandons et de son propre départage des places. Les conserver tels
    // quels, sans convertir une élimination en passage de la ligne.
    template<class Telemetrie>
    bool valider(const Course& co,const Circuit& c,float pluie,bool abandon,const std::array<Telemetrie,12>& etats){
        if(suivi.manche!=prochaine||prochaine>=nombre()||calendrier[prochaine].circuitId!=c.id||
           co.participants!=12||co.tours<1||(!co.fini&&!abandon))return false;
        auto& m=calendrier[prochaine];
        m.pluie=pluie>0;m.tours=co.tours;
        for(int i=0;i<12;i++){
            const auto& e=etats[i];auto& r=m.resultats[i];
            r.id=i;r.abandon=e.abandon||(i==0&&abandon);
            r.meilleurTour=std::max(0.,double(e.meilleur));
            r.temps=std::max(0.,double(e.tempsFinal));
        }
        std::sort(m.resultats.begin(),m.resultats.end(),[&](const auto& a,const auto& b){
            if(a.abandon!=b.abandon)return !a.abandon;
            const auto& u=etats[a.id];const auto& v=etats[b.id];
            return u.position==v.position?a.id<b.id:u.position<v.position;
        });
        attribuer(m);
        ++prochaine;
        annuler();
        return true;
    }
    bool valider(const Course& co,const Circuit& c,float pluie,bool abandon=false){
        if(suivi.manche!=prochaine||prochaine>=nombre()||calendrier[prochaine].circuitId!=c.id||
           co.participants!=12||co.tours<1||co.temps<suivi.instant||
           (!abandon&&(!co.fini||!co.pilotes.front().arrive)))return false;
        suivre(co);
        // Comme finirClassement dans jeu.js, terminer les tours des IA au
        // pas réel, sans prolonger ni modifier la course affichée au joueur.
        Course fin=co;
        if(!abandon){
            const double limite=suivi.drapeau+std::max(40.,1.25*suivi.drapeau/co.tours);
            fin.fini=false;
            for(int pas=0;pas<120*240&&fin.temps<limite;pas++){
                if(std::all_of(fin.pilotes.begin(),fin.pilotes.end(),[](auto& p){return p.arrive;}))break;
                avancer(fin,c,{},1.f/120,pluie);
                suivre(fin);
            }
        }
        auto& m=calendrier[prochaine];
        m.pluie=pluie>0;m.tours=co.tours;
        for(int i=0;i<12;i++){
            const auto& t=suivi.passages[i];
            auto& r=m.resultats[i];
            r.id=i;r.abandon=i==0&&abandon;
            r.meilleurTour=i==0&&co.meilleur>0?co.meilleur:t.meilleur;
            r.temps=t.arrivee;
        }
        std::sort(m.resultats.begin(),m.resultats.end(),[&](const auto& a,const auto& b){
            if(a.abandon!=b.abandon)return !a.abandon;
            const auto& u=fin.pilotes[a.id];const auto& v=fin.pilotes[b.id];
            if(u.arrive!=v.arrive)return u.arrive;
            if(u.arrive&&a.temps!=b.temps)return a.temps<b.temps;
            if(u.tour!=v.tour)return u.tour>v.tour;
            if(u.s!=v.s)return u.s>v.s;
            return a.id<b.id;
        });
        attribuer(m);
        ++prochaine;
        annuler();
        return true;
    }
    std::array<PiloteCoupe,12> classement()const{
        std::array<PiloteCoupe,12> liste{};
        for(int i=0;i<12;i++){liste[i].id=i;liste[i].nom=noms[i];}
        for(int i=0;i<prochaine;i++)for(const auto& r:calendrier[i].resultats){
            auto& p=liste[r.id];
            p.points+=r.points;
            if(!r.abandon){p.victoires+=int(r.rang==1);p.podiums+=int(r.rang<=3);}
            if(r.meilleurTour>0&&(!p.meilleurTour||r.meilleurTour<p.meilleurTour))p.meilleurTour=r.meilleurTour;
        }
        std::sort(liste.begin(),liste.end(),[](const auto& a,const auto& b){
            if(a.points!=b.points)return a.points>b.points;
            if(a.victoires!=b.victoires)return a.victoires>b.victoires;
            if(a.podiums!=b.podiums)return a.podiums>b.podiums;
            return a.nom<b.nom;
        });
        return liste;
    }
    // Property list intégrée à NSUserDefaults. Aucune écriture depuis le
    // moteur, les essais, les captures ni la restauration d’un état incomplet.
    NSDictionary* donnees()const{
        auto etapes=[NSMutableArray array];
        for(const auto& m:calendrier){
            auto lignes=[NSMutableArray array];
            if(m.tours)for(const auto& r:m.resultats){
                [lignes addObject:@{@"id":@(r.id),@"abandon":@(r.abandon),@"meilleurTour":@(r.meilleurTour),
                                    @"temps":@(r.temps)}];
            }
            [etapes addObject:@{@"circuitId":@(m.circuitId.c_str()),@"circuitIndex":@(m.circuitIndex),
                                @"tours":@(m.tours),@"pluie":@(m.pluie),@"resultats":lignes}];
        }
        return @{@"version":@1,@"saisonId":@(formule.c_str()),@"indexManche":@(prochaine),
                 @"termine":@(termine()),@"manches":etapes};
    }
    bool restaurer(NSDictionary* objet,const std::vector<Circuit>& liste){
        auto entier=[](NSNumber* n,int min,int max){
            return [n isKindOfClass:NSNumber.class]&&n.doubleValue>=min&&n.doubleValue<=max&&n.doubleValue==n.intValue;
        };
        auto duree=[](NSNumber* n){
            return [n isKindOfClass:NSNumber.class]&&std::isfinite(n.doubleValue)&&n.doubleValue>=0&&n.doubleValue<1e12;
        };
        if(![objet isKindOfClass:NSDictionary.class]||!entier(objet[@"version"],1,1))return false;
        NSArray* manches=objet[@"manches"];
        NSString* code=objet[@"saisonId"];
        if(![code isKindOfClass:NSString.class]||!code.UTF8String||titre(code.UTF8String).empty()||
           ![manches isKindOfClass:NSArray.class]||!manches.count||manches.count>64||
           !entier(objet[@"indexManche"],0,int(manches.count))||!entier(objet[@"termine"],0,1))return false;
        Championnat lu;
        lu.formule=code.UTF8String;
        lu.prochaine=[objet[@"indexManche"] intValue];
        if(bool([objet[@"termine"] boolValue])!=(lu.prochaine==int(manches.count)))return false;
        int n=0;
        for(NSDictionary* d in manches){
            if(![d isKindOfClass:NSDictionary.class]||!entier(d[@"pluie"],0,1)||
               !entier(d[@"circuitIndex"],-1,100000)||!entier(d[@"tours"],0,5))return false;
            NSString* cle=d[@"circuitId"];
            if(![cle isKindOfClass:NSString.class]||!cle.length||!cle.UTF8String)return false;
            MancheCoupe m;
            m.circuitId=cle.UTF8String;m.circuitIndex=rattacher(liste,m.circuitId);
            m.pluie=[d[@"pluie"] boolValue];m.tours=[d[@"tours"] intValue];
            const bool courue=n++<lu.prochaine;
            NSArray* lignes=d[@"resultats"];
            if(![lignes isKindOfClass:NSArray.class]||lignes.count!=(courue?12U:0U)||
               (courue?(m.tours!=1&&m.tours!=3&&m.tours!=5):m.tours!=0))return false;
            if(!courue){
                // Une piste supprimée ne retire aucun point déjà acquis.
                if(m.circuitIndex<0)continue;
                m.circuitId=liste[m.circuitIndex].id;
            }else{
                std::array<bool,12> vus{};
                int k=0;
                for(NSDictionary* l in lignes){
                    if(![l isKindOfClass:NSDictionary.class]||!entier(l[@"id"],0,11)||
                       !entier(l[@"abandon"],0,1)||!duree(l[@"temps"])||!duree(l[@"meilleurTour"]))return false;
                    auto& r=m.resultats[k++];
                    r.id=[l[@"id"] intValue];
                    if(vus[r.id])return false;
                    vus[r.id]=true;
                    r.abandon=[l[@"abandon"] boolValue];
                    r.meilleurTour=[l[@"meilleurTour"] doubleValue];r.temps=[l[@"temps"] doubleValue];
                }
                attribuer(m);
            }
            lu.calendrier.push_back(std::move(m));
        }
        if(!lu.active())return false;
        *this=std::move(lu);
        return true;
    }
    bool sauver(){
        if(!active())return false;
        @try {
            [NSUserDefaults.standardUserDefaults setObject:donnees() forKey:@"bitume.championnat.v1"];
            stockageOK=true;
        }@catch(NSException*){stockageOK=false;}
        return stockageOK;
    }
    bool charger(const std::vector<Circuit>& liste){
        @try {
            return restaurer([NSUserDefaults.standardUserDefaults dictionaryForKey:@"bitume.championnat.v1"],liste);
        }@catch(NSException*){return false;}
    }
};
} // namespace bitume
