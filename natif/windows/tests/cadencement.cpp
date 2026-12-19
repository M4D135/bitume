// Régularité des pas de simulation, image par image.
//   cadencement [Images.csv ...] : rejoue aussi des chronologies du PC.
#include "Cadencement.hpp"
#include "Cadence.hpp"
#include "Types.hpp"
#include <array>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <map>
#include <random>
#include <sstream>
#include <string>
#include <vector>
using namespace bitume;
static int echecs=0;
static void tenir(bool ok,const char* quoi){if(!ok){++echecs;std::fprintf(stderr,"ÉCHEC : %s\n",quoi);}}
struct Bilan {std::map<int,int> pas;double simule=0,reel=0;int images=0;
    double part(int n)const{const auto i=pas.find(n);return images&&i!=pas.end()?double(i->second)/images:0;}};
// Même boucle que BITUME.cpp. `cale` faux : ancienne horloge du processeur.
static Bilan rejouer(const std::vector<double>& dts,double duree,bool cale){
    Bilan b;Cadencement c;double reste=0;
    for(double dt:dts){
        reste+=(cale?c.avancer(dt,duree):dt)*120;
        const int n=int(reste+1e-6);reste-=n;
        ++b.pas[n];++b.images;b.simule+=n/120.;b.reel+=dt;
    }
    return b;
}
static std::vector<double> trembler(int n,double duree,double ecart,unsigned graine){
    std::mt19937 h(graine);std::vector<double> dts;double avant=0;
    for(int i=0;i<n;++i){
        // Bruit du retour de Present, reproductible d'une machine à l'autre.
        const double e=ecart*(double(h()%2001)/1000-1);
        dts.push_back(duree+e-avant);avant=e;
    }
    return dts;
}
// File de l'écran à 60 Hz : Present rend la main quand moins de `latence`
// images attendent leur balayage. Compare ce dont chaque image affichée avance
// au temps que la précédente a passé à l'écran.
struct File {double ecart=0,vitesse=0,ips=0;};
static File afficher(double processeur,double gpu,int latence,bool cale){
    std::mt19937 h(3);auto bruit=[&]{return 1+.02*(double(h()%2001)/1000-1);};
    constexpr double periode=1/60.;Cadencement c;File f;
    std::vector<double> vues;double debut=0,avant=-periode,fin=0,t0=0,simule=0;int n=0;
    for(int i=0;i<6000;++i){
        const double dt=std::min(.25,debut-avant),pas=cale?c.avancer(dt,periode):dt;avant=debut;
        const double soumis=debut+processeur*bruit()/1000;
        fin=std::max(fin,soumis)+gpu*bruit()/1000;
        double vue=std::ceil(fin/periode-1e-9)*periode;
        if(i)vue=std::max(vue,vues.back()+periode);
        if(i>600){const double e=pas-(vue-vues.back());f.ecart+=e*e;simule+=pas;++n;}
        else t0=vue;
        vues.push_back(vue);
        debut=std::max(soumis,i>=latence?vues[i-latence]:0)+.0002;
    }
    f.ecart=1000*std::sqrt(f.ecart/n);f.vitesse=simule/(vues.back()-t0);f.ips=n/(vues.back()-t0);
    return f;
}
static void decrire(const char* nom,const Bilan& a,const Bilan& b){
    std::printf("%s : ",nom);
    for(const auto* x:{&a,&b}){
        for(const auto& [n,c]:x->pas)std::printf("%d pas %.2f %%  ",n,100.*c/x->images);
        std::printf(x==&a?"-> ":"\n");
    }
}
int main(int argc,char** argv){
    // Écrans courants : la simulation avance du même nombre de pas à chaque image.
    for(const auto [hz,pas]:{std::pair{59.94,2},{59.98,2},{60.,2},{60.02,2},{119.88,1},{120.,1}}){
        const auto dts=trembler(36000,1/hz,.0006,7);
        const auto avant=rejouer(dts,1/hz,false),apres=rejouer(dts,1/hz,true);
        char nom[32];std::snprintf(nom,sizeof nom,"%.2f Hz",hz);decrire(nom,avant,apres);
        tenir(apres.part(pas)==1,"un écran régulier reçoit des images régulières");
        tenir(std::abs(apres.simule/apres.reel-1)<.0012,"le temps simulé suit le temps réel au millième");
    }
    // 30 Hz choisis sur 60, 60 choisis sur 120.
    tenir(rejouer(trembler(3600,2/59.98,.002,3),2/59.98,true).part(4)==1,"30 Hz : quatre pas par image");
    // Écran de 144 Hz : 0,83 pas par image en moyenne, jamais deux.
    {
        const auto b=rejouer(trembler(14400,1/144.,.0004,5),1/144.,true);
        tenir(b.part(2)==0&&std::abs(b.simule/b.reel-1)<.0012,"144 Hz : ni saut ni dérive");
    }
    // Une image manquée isolée ne provoque pas de second saut.
    {
        auto dts=trembler(3600,1/60.,.0005,9);dts[1000]+=1/60.;dts[2000]+=1/60.;dts[3000]+=1/60.;
        tenir(rejouer(dts,1/60.,true).part(2)==1,"une image manquée ne fait pas sauter la suivante");
    }
    // Un hoquet absorbé par la file de l'écran non plus.
    {
        auto dts=trembler(3600,1/60.,.0005,9);dts[1000]+=.022;dts[1001]-=.011;dts[1002]-=.011;
        tenir(rejouer(dts,1/60.,true).part(2)==1,"un hoquet absorbé par la file ne se voit pas");
    }
    // Les premières images remplissent la file plus vite que le balayage.
    {
        auto dts=trembler(3600,1/60.,.0005,9);dts[0]=0;dts[1]=.006;dts[2]=.006;
        tenir(rejouer(dts,1/60.,true).part(2)==1,"départ régulier");
    }
    // Un PC trop lent garde la vitesse réelle de la course.
    for(double ips:{57.,50.,45.,40.,30.,24.,15.}){
        std::vector<double> dts;double t=0,affiche=0;
        for(int i=0;i<3000;++i){          // chaque image attend le balayage qui suit
            t+=1/ips;const double b=std::ceil(t*60-1e-9)/60;dts.push_back(b-affiche);affiche=b;
        }
        const auto b=rejouer(dts,1/60.,true);
        std::printf("%.0f images/s : course à %.2f %% de la vitesse réelle\n",ips,100*b.simule/b.reel);
        tenir(std::abs(b.simule/b.reel-1)<.001,"une cadence basse ne ralentit pas la course");
    }
    // Et elle avance sans à-coups : jamais deux pas puis six à 30 images/s.
    for(const auto& [processeur,gpu]:{std::pair{3.,14.},{3.,17.},{3.,20.},{3.,22.},{3.,25.},{3.,28.},{3.,33.},{3.,40.},{3.,55.},
                                      {17.5,5.},{20.,5.},{25.,5.},{33.,5.},{80.,5.}}){
        double avant=0,apres=0,ips=0;
        for(int latence=1;latence<4;++latence){
            const File a=afficher(processeur,gpu,latence,false),b=afficher(processeur,gpu,latence,true);
            avant=std::max(avant,a.ecart);apres=std::max(apres,b.ecart);ips=b.ips;
            tenir(std::abs(b.vitesse-1)<.001,"vitesse réelle derrière la file de l'écran");
        }
        std::printf("Processeur %.1f ms, GPU %.0f ms, %.1f images/s : écart de %.1f ms au plus, %.1f sur la seule horloge du processeur\n",
                    processeur,gpu,ips,apres,avant);
        tenir(apres<=avant+.1&&apres<(processeur+gpu<18?.1:processeur==33||gpu==33?3.3:9),"images régulières quand le PC ne tient pas la cadence");
    }
    // De 60 à 30 images/s et retour : recalé sur l'écran une seconde après.
    {
        auto dts=trembler(3600,1/60.,.0005,9);for(int i=600;i<900;++i)dts[i]+=1/60.;
        Cadencement c;double pire=0,loin=0;
        for(int i=0;i<3600;++i){
            const double a=c.avancer(dts[i],1/60.);
            if(i>=640&&i<900)pire=std::max(pire,std::abs(a-1/30.));
            if(i<600||i>=1000)loin=std::max(loin,std::abs(a-1/60.));
        }
        tenir(pire<.0015&&loin<1e-9,"passage de 60 à 30 images/s et retour");
    }
    // Arrêts, images manquées et changements de cadence : aucune image n'avance
    // la course de plus que la plus longue des dernières. Le temps perdu se
    // borne aux images manquées isolées, que l'horloge ne rattrape pas.
    auto jouer=[](const std::vector<double>& dts,double d,double& pire,double& avance,double& du){
        Cadencement c;double reel=0,simule=0;
        for(size_t i=0;i<dts.size();++i){
            const double a=c.avancer(dts[i],d);reel+=dts[i];simule+=a;
            const double longue=*std::max_element(dts.begin()+std::ptrdiff_t(i>5?i-5:0),dts.begin()+std::ptrdiff_t(i)+1);
            pire=std::max(pire,a/longue);avance=std::max(avance,(simule-reel)/d);
            if(a<0)pire=9;
        }
        du=std::max(du,(reel-simule)/d);
    };
    {
        std::mt19937 h(17);double pire=0,avance=0,du=0;
        for(const double d:{1/60.,1/30.,1/120.})for(int essai=0;essai<4000;++essai){
            std::vector<double> dts(400,d);
            dts[100]=.06+.19*double(h()%1001)/1000;
            const int manquees=1+int(h()%3);
            for(int k=0;k<manquees;++k){const int i=essai<12?std::array{94,99,101,102,105,110}[size_t(essai%6)]:60+int(h()%100);if(i!=100)dts[size_t(i)]=2*d;}
            jouer(dts,d,pire,avance,du);
        }
        std::printf("Arrêt de 60 à 250 ms et images manquées : %.2f fois la plus longue image au plus, %.2f durée d'avance et %.2f perdues au plus\n",pire,avance,du);
        tenir(pire<1.15&&avance<1&&du<4.5,"un arrêt près d'une image manquée n'emballe pas la course");
    }
    {
        // Suites de régimes au hasard, de 15 images/s à la cadence de l'écran,
        // avec gigue, images manquées et arrêts.
        std::mt19937 h(23);double pire=0,avance=0,du=0;
        auto u=[&](double a,double b){return a+(b-a)*double(h())/4294967295.;};
        for(int essai=0;essai<3000;++essai){
            const double d=std::array{1/60.,1/30.,1/120.,1/144.,1/75.}[size_t(essai%5)],gigue=essai%2?u(0,.25):0;
            std::vector<double> dts;double periode=d,avant=0;int reste=0;
            for(int i=0;i<1500;++i){
                if(!reste--){periode=u(0,1)<.5?d:u(d,std::max(d,1/15.));reste=int(u(20,400));}
                const double k=u(0,1),plein=k<.004?u(.05,.24):k<.02?periode+d*double(1+h()%2):periode,decale=gigue*periode*u(-.5,.5);
                dts.push_back(std::clamp(plein+decale-avant,1e-4,.25));avant=decale;
            }
            jouer(dts,d,pire,avance,du);
        }
        std::printf("Régimes au hasard : %.2f fois la plus longue image au plus, %.1f durées d'avance et %.1f de retard au plus\n",pire,avance,du);
        tenir(pire<1.3&&avance<30&&du<60,"cadences changeantes sans recul ni emballement");
    }
    // Present sans attente du balayage : chaque image avance de sa durée.
    {
        Cadencement c;double pire=0;
        for(int i=0;i<2000;++i){const double a=c.avancer(.005,1/60.);if(i>200)pire=std::max(pire,std::abs(a-.005));}
        tenir(pire<1e-4,"200 images/s sans attente");
    }
    // Écrans dont une image ne contient pas un nombre entier de pas : la
    // simulation reçoit tantôt un pas, tantôt deux, la pose affichée avance
    // toujours d'autant. Réglage 60, puis 120.
    for(const auto [cadence,hz]:{std::pair{60,75.},{60,90.},{60,100.},{60,144.},{60,165.},{60,180.},{120,144.},{120,165.},{120,240.}}){
        const double image=balayages(cadence,hz)/hz;
        Cadencement c;Course course{};course.participants=1;
        auto& p=course.pilotes[0];p.vitesse=70;p.lacet=.02f;
        constexpr float tour=5200;double reste=0,avant=0,pire=0,pireBrut=0;float brut=0;
        for(int i=0;i<6000;++i){
            reste+=c.avancer(image,image)*120;
            const int n=int(reste+1e-6);reste-=n;
            for(int k=0;k<n;++k){p.s=std::fmod(p.s+p.vitesse*std::cos(p.lacet)/120,tour);course.temps+=1/120.;}
            Course vue=course;prolonger(vue,tour,false,reste>1e-4?reste/120:0);
            auto ecart=[&](double a,double b){return std::remainder(b-a,double(tour))-70*std::cos(.02)*image;};
            if(i>1){pire=std::max(pire,std::abs(ecart(avant,vue.pilotes[0].s)));pireBrut=std::max(pireBrut,std::abs(ecart(brut,p.s)));}
            avant=vue.pilotes[0].s;brut=p.s;
        }
        std::printf("%d i/s sur %.0f Hz : avance à %.1f mm près, %.0f mm sans prolongement\n",cadence,hz,1000*pire,1000*pireBrut);
        tenir(pire<.004,"avance affichée régulière");
    }
    {
        Course c{};c.participants=2;c.pilotes[0].vitesse=80;c.pilotes[1].vitesse=80;c.pilotes[1].arrive=true;
        c.pilotes[0].s=999.9f;c.temps=c.tempsTour=5;
        Course v=c;prolonger(v,1000,false,.004);
        tenir(v.pilotes[0].s>=0&&v.pilotes[0].s<1&&v.pilotes[1].s==0&&v.temps>5&&v.tempsTour>5,"prolongement au passage de la ligne");
        v=c;prolonger(v,1000,true,.004);tenir(v.pilotes[0].s==999,"prolongement au bout d'un parcours ouvert");
        v=c;prolonger(v,1000,false,0);tenir(v.pilotes[0].s==c.pilotes[0].s&&v.temps==5,"rien à prolonger à 60 Hz");
        c.fini=true;v=c;prolonger(v,1000,false,.004);tenir(v.pilotes[0].s==c.pilotes[0].s,"course finie, pose arrêtée");
    }
    // Course en ligne : mêmes pas à chaque image, sans s'écarter de l'horloge
    // commune, qu'elle avance ou recule. Sa phase, l'arrondi du balayage et un
    // recalage dans les deux sens sont couverts.
    const double enLigne[][2]={{60,59.94},{60,59.98},{60,60},{60,120},{60,144},{120,120},{120,120.05},{120,144},{120,240.1}};
    for(const auto& [cadence,hz]:enLigne){
        const double image=balayages(int(cadence),hz)/hz;
        const int images=int(90/image);
        int pireBrut=0,pire=0;
        for(double recalage:{0.,.003,.06,-.03,-.15})for(int phase=0;phase<32;++phase)for(bool corrige:{false,true}){
            Cadencement c;std::mt19937 h(11);
            double reste=0,temps=0;long faits=0;int irreguliers=0,premier=-1,loin=0;
            for(int i=0;i<images;++i){
                temps+=image;
                // L'horloge commune se lit au retour de Present, qui tremble.
                const double lu=temps+.0006*(double(h()%2001)/1000-1);
                const double commune=(lu-.5-phase/(32*120.)+(i>images/2?recalage:0))*120;
                const long cible=long(std::floor(commune+1e-6));
                const int dus=int(std::clamp(cible-faits,faits?-24l:0l,24l));
                reste+=c.avancer(image,image)*120;const int ecran=int(reste+1e-6);reste-=ecran;
                const int n=corrige?pasCommuns(ecran,dus,faits>0):std::max(0,dus);
                tenir(n>=0,"la course ne recule pas");
                if(premier<0&&n){premier=i;tenir(commune>=1-1e-6,"rien ne bouge avant le départ commun");}
                // Laisser deux images au départ, et au recalage le temps qu'il dure.
                const bool pose=i<images/2-2||i>images/2+std::max(8.,(.02-std::min(0.,recalage))/image);
                if(premier>=0&&i>premier+2&&pose)irreguliers+=n!=ecran;
                faits+=n;
                if(premier>=0&&pose)loin=std::max(loin,int(std::abs(cible-faits)));
            }
            tenir(premier>=0&&loin<=2,"à deux pas au plus de l'horloge commune");
            (corrige?pire:pireBrut)=std::max(corrige?pire:pireBrut,irreguliers);
        }
        std::printf("En ligne, %.0f i/s sur %.2f Hz : au pire %d images irrégulières en 90 s, %d sur la seule horloge commune\n",cadence,hz,pire,pireBrut);
        // Arrondir 59,94 Hz à deux pas ronds doit un pas toutes les huit
        // secondes à l'horloge commune ; un recalage de 60 ms en doit sept.
        tenir(pire<=(hz<59.95?19:hz<60?12:8)&&pire*4<pireBrut,"images régulières en ligne");
    }
    tenir(pasCommuns(2,0,false)==0&&pasCommuns(2,9,true)==9&&pasCommuns(2,3,true)==2&&pasCommuns(2,4,true)==3&&
          pasCommuns(2,1,true)==2&&pasCommuns(2,0,true)==1&&pasCommuns(1,0,true)==1&&pasCommuns(1,-1,true)==0&&
          pasCommuns(1,-18,true)==0&&pasCommuns(1,-5,false)==0,"recalage d'un pas par image, dans les deux sens");
    // Sans balayage, temps réel ; après une reprise, aucun retard conservé.
    {
        Cadencement c;tenir(c.avancer(.0031,0)==.0031,"sans attente du balayage, temps réel");
        c.avancer(.04,1/60.);c.reprendre();tenir(c.avancer(1/60.,1/60.)==1/60.,"reprise sans retard");
        tenir(std::abs(c.avancer(.2,1/60.)-.2)<.026,"un long arrêt se rattrape aussitôt");
    }
    const int attendus[][3]={{60,60,1},{60,59,1},{60,120,2},{60,144,2},{60,165,2},{60,240,4},{60,75,1},{60,100,1},{60,50,1},
                             {30,60,2},{30,120,4},{30,240,4},{120,60,0},{120,120,1},{120,144,1},{120,240,2},{60,0,1}};
    for(const auto& [cadence,hz,n]:attendus)tenir(balayages(cadence,hz==59?59.94:hz)==n,"balayages par image");
    for(int i=1;i<argc;++i){
        std::ifstream f(argv[i]);std::string ligne;std::getline(f,ligne);
        std::vector<double> dts;
        while(std::getline(f,ligne)){
            std::stringstream s(ligne);std::string champ;
            for(int k=0;k<3;++k)std::getline(s,champ,',');
            dts.push_back(std::min(.25,std::atof(champ.c_str())/1000));
        }
        tenir(dts.size()>100,"chronologie lisible");
        decrire(argv[i],rejouer(dts,1/59.98,false),rejouer(dts,1/59.98,true));
    }
    if(echecs){std::fprintf(stderr,"%d échec(s)\n",echecs);return 1;}
    std::puts("Pas de simulation réguliers");
    return 0;
}
