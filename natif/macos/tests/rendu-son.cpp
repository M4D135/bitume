// Rendu et analyse hors ligne de la synthèse sonore, sans sortie audio.
// Le même programme se compile contre l'ancienne et la nouvelle synthèse :
//   git show 2fb439b9:natif/macos/Son.hpp > "$BUILD/avant/Son.hpp"
//   xcrun clang++ -O3 -std=c++20 -DAVANT -I "$BUILD/avant" -I natif/macos natif/macos/tests/rendu-son.cpp \
//       -framework AudioToolbox -o "$BUILD/rendu-avant"
//   xcrun clang++ -O3 -std=c++20 -I natif/macos natif/macos/tests/rendu-son.cpp -framework AudioToolbox -o "$BUILD/rendu-apres"
//   "$BUILD/rendu-avant" mesurer avant "$SORTIE" ; "$BUILD/rendu-apres" mesurer apres "$SORTIE"
//   "$BUILD/rendu-apres" comparer "$SORTIE/avant.tsv" "$SORTIE/apres.tsv" "$SORTIE/tableau.md"
// Sous Windows : -include SonWin.hpp à la place de -I natif/macos.
// Mesures par scène, sur le signal brut puis derrière un passe-haut de
// Butterworth d'ordre 4 à 300 Hz (modèle de petits haut-parleurs) : niveau
// efficace, crête, niveau pondéré A, centre de gravité spectral, énergie
// par bande, partiels dominants et hauteur perçue estimée.
#ifndef _WIN32
#include "Son.hpp"
#endif
#include <chrono>
#include <complex>
#include <cstring>
#include <fstream>
#include <map>
#include <memory>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
using namespace bitume;
using namespace bitume::acoustique;
using Mix=std::vector<float>;
constexpr double pi=3.14159265358979323846;
void exiger(bool ok,const char* cause){if(!ok)throw std::runtime_error(cause);}

// ---------------------------------------------------------------- rendu
std::unique_ptr<Synthese> nouvelle(){return std::make_unique<Synthese>();}
void jouer(Synthese& s,const Consigne& c,Mix& mix){
    const unsigned n=unsigned(mix.size()/2);
    for(unsigned i=0;i<n;i+=taille)s.rendre(mix.data()+i*2,std::min(taille,n-i),c);
}
Mix rendu(const Consigne& c,unsigned n=2*frequence,unsigned chauffe=48){
    auto s=nouvelle();
    Mix tmp(taille*2),mix(n*2);
    for(unsigned i=0;i<chauffe;++i)jouer(*s,c,tmp);
    jouer(*s,c,mix);return mix;
}
Mix ecart(Mix signal,const Mix& temoin){
    exiger(signal.size()==temoin.size(),"Mauvais témoin");
    for(size_t i=0;i<signal.size();++i)signal[i]-=temoin[i];
    return signal;
}
struct Scene { std::string nom;Mix son;bool tonal=false;bool fichier=false; };
std::vector<Scene> scenes(){
    std::vector<Scene> liste;
    Course course;
    course.participants=1;
    Contact sol;
    auto& p=course.pilotes[0];
    // V12 seul, régime stabilisé, plein gaz puis gaz coupé.
    for(float gaz:{1.f,0.f})for(int rpm:{3000,6000,9000,12000,13000}){
        p.regime=float(rpm);sol.gaz=gaz;
        auto c=ecouter(course,0,true,1,1000,&sol);
        c.effets=0;
        liste.push_back({"v12-"+std::to_string(rpm)+(gaz>0?"-plein":"-coupe"),rendu(c),true,
                         gaz>0&&(rpm==6000||rpm==12000)});
    }
    sol.gaz=1;
    {
        // Montée de 3 000 à 13 000 tr/min avec deux passages de rapport.
        auto s=nouvelle();
        Mix son(2*6*frequence);
        const unsigned blocs=unsigned(son.size()/(2*taille));
        for(unsigned i=0;i<blocs;++i){
            const float t=float(i)*taille/frequence;
            const float rampe=t<2?t/2:t<4?(t-2)/2:(t-4)/2;
            p.regime=(t<2?3000:t<4?7600:8600)+(t<2?9800:t<4?5300:4400)*rampe;
            p.coupure=(t>=2&&t<2.05f)||(t>=4&&t<4.05f)?.05f:0;
            auto c=ecouter(course,0,true,1,1000,&sol);
            c.effets=0;
            s->rendre(son.data()+2*i*taille,taille,c);
        }
        p.coupure=0;
        liste.push_back({"montee",son,false,true});
    }
    p.regime=9600;p.vitesse=60;
    auto vitesse=ecouter(course,0,true,1,1000,&sol);
    vitesse.effets=0;
    {
        auto s=nouvelle();
        Mix bloc(2*taille);
        for(int i=0;i<48;i++)jouer(*s,vitesse,bloc);
        vitesse.changement=true;
        Mix passage(2*12000);jouer(*s,vitesse,passage);
        liste.push_back({"passage",passage});
        vitesse.changement=false;
    }
    // Le moteur voisin est isolé en soustrayant le même mélange sans voisin.
    course.participants=2;
    auto& r=course.pilotes[1];r.regime=8100;r.vitesse=80;r.d=-3;
    for(int d:{-6,6}){
        r.s=float(d);auto c=ecouter(course,0,true,1,1000,&sol);c.effets=0;
        liste.push_back({d<0?"rival-approche":"rival-sortie",ecart(rendu(c),rendu(vitesse)),true,d<0});
    }
    course.participants=1;
    auto effets=[&](float pluie=0){
        auto c=ecouter(course,pluie,true,1,1000,&sol);c.moteurs=0;return c;
    };
    auto vent=rendu(effets());
    liste.push_back({"vent",vent,false,true});
    liste.push_back({"pluie",ecart(rendu(effets(1)),vent),false,true});
    sol.roulement=1;liste.push_back({"route-mouillee",ecart(rendu(effets()),vent)});sol.roulement=0;
    sol.derive=1.65f;liste.push_back({"derive",ecart(rendu(effets()),vent),false,true});sol.derive=0;
    sol.patinage=1;liste.push_back({"patinage",ecart(rendu(effets()),vent)});sol.patinage=0;
    sol.blocage=1;liste.push_back({"blocage",ecart(rendu(effets()),vent)});sol.blocage=0;
    course.participants=12;p.echappement={};
    for(int i=1;i<12;i++){
        auto& v=course.pilotes[i];v.regime=5800+510*i;v.vitesse=45+i;v.d=i%2==0?2:-2;v.s=i*3;
    }
    sol.roulement=.7f;sol.derive=1.1f;
    liste.push_back({"peloton-pluie",rendu(ecouter(course,1,true,1,1000,&sol),3*frequence),false,true});
    return liste;
}
// Une seconde de course à douze voitures, pluie, dérive, impacts et
// claquements : temps de calcul par échantillon stéréo.
double coutCalcul(){
    Course course;
    for(int i=0;i<12;i++){
        auto& p=course.pilotes[i];
        p.regime=13000;p.s=i*2;p.d=i%2==0?1:-1;p.vitesse=75;
    }
    Contact sol{1,1.8f,0,1,1,1,0,1,0};
    auto s=std::make_unique<Synthese>();
    Mix b(2*taille);
    double meilleur=1e30;
    for(int essai=0;essai<5;++essai){
        constexpr int blocs=940; // dix secondes
        const auto debut=std::chrono::steady_clock::now();
        for(int i=0;i<blocs;++i){
            course.pilotes[0].s=i%24;sol.numero=i/10;
            if(i%10==0)for(auto& p:course.pilotes){
                auto& e=p.echappement;
                ++e.numero;e.genre=1+i/10%3;e.variante=i/10%7;e.force=1;
            }
            s->rendre(b.data(),taille,ecouter(course,1,true,1,1000,&sol));
        }
        const double ns=std::chrono::duration<double,std::nano>(std::chrono::steady_clock::now()-debut).count();
        meilleur=std::min(meilleur,ns/(blocs*taille));
    }
    return meilleur;
}

// ---------------------------------------------------------------- analyse
void fft(std::vector<std::complex<double>>& a){
    const size_t n=a.size();
    for(size_t i=1,j=0;i<n;++i){
        size_t bit=n>>1;
        for(;j&bit;bit>>=1)j^=bit;
        j^=bit;
        if(i<j)std::swap(a[i],a[j]);
    }
    for(size_t l=2;l<=n;l<<=1){
        const std::complex<double> w=std::polar(1.,-2*pi/double(l));
        for(size_t i=0;i<n;i+=l){
            std::complex<double> k=1;
            for(size_t j=0;j<l/2;++j,k*=w){
                const auto u=a[i+j],v=a[i+j+l/2]*k;
                a[i+j]=u+v;a[i+j+l/2]=u-v;
            }
        }
    }
}
constexpr unsigned fenetre=16384;
constexpr double pasHz=double(frequence)/fenetre;
// Estimateur de Welch stéréo, Hann, recouvrement de moitié.
std::vector<double> densite(const Mix& x){
    const unsigned n=unsigned(x.size()/2);
    std::vector<double> p(fenetre/2+1);
    std::vector<std::complex<double>> z(fenetre);
    for(int canal=0;canal<2;++canal)for(unsigned debut=0;;debut+=fenetre/2){
        const bool dernier=debut+fenetre>=n;
        for(unsigned i=0;i<fenetre;++i){
            const double v=debut+i<n?x[2*(debut+i)+canal]:0;
            z[i]=v*(.5-.5*std::cos(2*pi*i/fenetre));
        }
        fft(z);
        for(unsigned i=0;i<=fenetre/2;++i)p[i]+=std::norm(z[i]);
        if(dernier)break;
    }
    return p;
}
double ponderationA(double f){
    const double f2=f*f;
    const double a=12194.*12194.*f2*f2/((f2+20.6*20.6)*std::sqrt((f2+107.7*107.7)*(f2+737.9*737.9))*(f2+12194.*12194.));
    return a*1.2589254;
}
// Passe-haut de Butterworth d'ordre 4 : deux cellules du second ordre.
Mix petitsHautParleurs(const Mix& x,double coupe=300){
    Mix y(x);
    for(double q:{.54119610,1.30656296}){
        const double w=2*pi*coupe/frequence,c=std::cos(w),alpha=std::sin(w)/(2*q);
        const double b0=(1+c)/2/(1+alpha),b1=-(1+c)/(1+alpha),a1=-2*c/(1+alpha),a2=(1-alpha)/(1+alpha);
        for(int canal=0;canal<2;++canal){
            double x1=0,x2=0,y1=0,y2=0;
            for(size_t i=canal;i<y.size();i+=2){
                const double v=y[i],s=b0*v+b1*x1+b0*x2-a1*y1-a2*y2;
                x2=x1;x1=v;y2=y1;y1=s;y[i]=float(s);
            }
        }
    }
    return y;
}
double db(double puissance){return puissance>0?10*std::log10(puissance):-200;}
struct Partiel { double hz=0,niveau=0; }; // niveau en dB sous le total
struct Mesure {
    double efficace=-200,crete=-200,pondere=-200,centre=0,hauteur=0,deux=0;
    std::array<double,6> bandes{};
    std::vector<Partiel> partiels;
};
Mesure mesurer(const Mix& x,bool tonal){
    Mesure m;
    double energie=0,pic=0;
    for(float v:x){energie+=double(v)*v;pic=std::max(pic,std::abs(double(v)));}
    if(!(energie>0))return m;
    m.efficace=db(energie/x.size());m.crete=db(pic*pic);
    const auto p=densite(x);
    constexpr double bornes[]={0,250,500,1000,2000,4000,24001};
    double total=0,moment=0,a=0;
    for(unsigned i=1;i<p.size();++i){
        const double f=i*pasHz;
        total+=p[i];moment+=p[i]*f;
        const double pa=ponderationA(f);a+=p[i]*pa*pa;
        for(int b=0;b<6;++b)if(f>=bornes[b]&&f<bornes[b+1])m.bandes[b]+=p[i];
    }
    for(auto& b:m.bandes)b*=100/total;
    m.centre=moment/total;m.pondere=m.efficace+db(a/total);
    if(!tonal)return m;
    // Raies élargies par le vibrato et le désaccord des deux bancs : une
    // raie rassemble l'énergie à ±0,8 % de son sommet (deux cases au moins).
    auto demi=[](unsigned i){return std::max(2u,unsigned(std::lround(.008*i)));};
    std::vector<double> lisse(p.size());
    for(unsigned i=1;i<p.size();++i){
        const unsigned h=demi(i);
        for(unsigned j=i>h?i-h:1;j<=std::min<unsigned>(i+h,unsigned(p.size())-1);++j)lisse[i]+=p[j];
    }
    std::vector<Partiel> raies;
    for(unsigned i=3;i+3<p.size();++i){
        const unsigned garde=std::max(3u,unsigned(std::lround(.02*i)));
        bool sommet=lisse[i]>total*1e-6;
        for(unsigned j=i>garde?i-garde:1;sommet&&j<=std::min<unsigned>(i+garde,unsigned(p.size())-1);++j)
            sommet=lisse[j]<lisse[i]||(lisse[j]==lisse[i]&&j>=i);
        if(!sommet)continue;
        const unsigned h=demi(i);
        double poids=0,centre=0;
        for(unsigned j=i-std::min(i-1,h);j<=std::min<unsigned>(i+h,unsigned(p.size())-1);++j){poids+=p[j];centre+=p[j]*j;}
        raies.push_back({centre/poids*pasHz,db(poids/total)});
    }
    std::sort(raies.begin(),raies.end(),[](auto& u,auto& v){return u.niveau>v.niveau;});
    if(raies.empty())return m;
    m.deux=100*(std::pow(10,raies[0].niveau/10)+(raies.size()>1?std::pow(10,raies[1].niveau/10):0));
    // Hauteur perçue : plus grand diviseur commun des raies à moins de
    // 12 dB de la plus forte, à 1,8 % près (3 Hz au moins).
    std::vector<double> fortes;
    for(auto& r:raies)if(r.niveau>=raies[0].niveau-12&&fortes.size()<8)fortes.push_back(r.hz);
    for(double f:fortes)for(int n=1;n<=60;++n){
        const double f0=f/n;
        if(f0<20||f0<=m.hauteur)continue;
        bool commun=true;
        for(double g:fortes){
            const double rang=std::max(1.,std::round(g/f0));
            commun&=std::abs(g-rang*f0)<=std::max(3.,.018*g);
        }
        if(commun)m.hauteur=f0;
    }
    if(raies.size()>10)raies.resize(10);
    std::sort(raies.begin(),raies.end(),[](auto& u,auto& v){return u.hz<v.hz;});
    m.partiels=raies;
    return m;
}
void ecrireWav(const std::string& chemin,const Mix& x){
    std::ofstream f(chemin,std::ios::binary);
    f.exceptions(std::ios::badbit|std::ios::failbit);
    const uint32_t octets=uint32_t(x.size()*2),hz=frequence;
    auto u32=[&](uint32_t v){f.write(reinterpret_cast<const char*>(&v),4);};
    auto u16=[&](uint16_t v){f.write(reinterpret_cast<const char*>(&v),2);};
    f.write("RIFF",4);u32(36+octets);f.write("WAVEfmt ",8);u32(16);u16(1);u16(2);u32(hz);u32(hz*4);u16(4);u16(16);
    f.write("data",4);u32(octets);
    for(float v:x)u16(uint16_t(int16_t(std::lround(32767.*std::clamp(v,-1.f,1.f)))));
}
void ligne(std::ostream& o,const std::string& nom,const char* variante,const Mesure& m,bool tonal){
    o<<nom<<'\t'<<variante<<'\t'<<m.efficace<<'\t'<<m.crete<<'\t'<<m.pondere<<'\t'<<m.centre;
    for(double b:m.bandes)o<<'\t'<<b;
    o<<'\t'<<tonal<<'\t'<<m.hauteur<<'\t'<<m.deux<<'\t';
    for(auto& p:m.partiels)o<<p.hz<<':'<<p.niveau<<';';
    o<<'\n';
}
#ifndef AVANT
// Voix d'un rival seule, sans limiteur : chaîne linéaire, donc niveaux
// des harmoniques prévisibles depuis le spectre de l'onde et les filtres.
void grapheRival(std::ostream& o){
    const auto& onde=OndeMoteur::banque();
    const float regime=8100,gaz=.55f;
    Voix v;
    Mix x(2*3*frequence);
    v.melanger(x.data(),unsigned(x.size()/2),{regime,1,1,gaz},onde);
    Biquad corps,pb;
    corps.regler(Biquad::Crete,170,1.1,5);
    pb.regler(Biquad::PasseBas,.75*std::clamp(700+2600*gaz+.22*regime,600.,6500.),.8);
    double pire=0;
    o<<"\n## Voix de rival : harmoniques prévues par le graphe Web et mesurées\n\n"
       "Chaîne linéaire (onde de cycle × 0,9, crête +5 dB à 170 Hz, passe-bas), 8 100 tr/min, gaz 0,55.\n\n"
       "| Harmonique | Hz | Prévu (dB) | Mesuré (dB) | Écart (dB) |\n|---:|---:|---:|---:|---:|\n";
    double pic=0;
    {
        // Crête brute de l'onde : rapport entre le spectre de son.js et la table normalisée.
        double energie=0;
        for(unsigned k=1;k<=OndeMoteur::harmoniques;++k)energie+=.5*onde.spectre[k]*onde.spectre[k];
        pic=std::sqrt(energie)/onde.efficace;
    }
    for(unsigned k:{1u,2u,4u,6u,8u,12u,18u,24u,36u,48u}){
        const double f=k*regime/120.;
        double re=0,im=0;
        for(unsigned i=frequence;i<3*frequence;++i){
            const double a=2*pi*f*i/frequence;
            re+=x[2*i]*std::cos(a);im+=x[2*i]*std::sin(a);
        }
        const double mesure=std::hypot(re,im)/frequence;
        const double prevu=onde.spectre[k]/pic*.9*niveauRival*corps.reponse(f)*pb.reponse(f);
        const double delta=20*std::log10(mesure/prevu);
        pire=std::max(pire,std::abs(delta));
        char t[160];
        std::snprintf(t,sizeof t,"| %u | %.1f | %.2f | %.2f | %+.3f |\n",k,f,20*std::log10(prevu),20*std::log10(mesure),delta);
        o<<t;
    }
    char t[160];
    std::snprintf(t,sizeof t,"\nÉcart maximal : %.3f dB. Crête brute de l'onde avant normalisation : %.6f (Web : 2,258881).\n",pire,pic);
    o<<t;
}
#endif
int produire(const std::string& etiquette,const std::string& dossier){
    std::ofstream tsv(dossier+"/"+etiquette+".tsv");
    tsv.exceptions(std::ios::badbit|std::ios::failbit);
    for(auto& s:scenes()){
        const auto brut=mesurer(s.son,s.tonal);
        const auto filtre=petitsHautParleurs(s.son);
        const auto petit=mesurer(filtre,s.tonal);
        ligne(tsv,s.nom,"brut",brut,s.tonal);
        ligne(tsv,s.nom,"hp300",petit,s.tonal);
        std::printf("%-22s efficace %7.2f dBFS  crête %7.2f  centre %7.0f Hz  hauteur %6.1f Hz | 300 Hz : %7.2f dBFS  centre %7.0f Hz  hauteur %6.1f Hz\n",
                    s.nom.c_str(),brut.efficace,brut.crete,brut.centre,brut.hauteur,petit.efficace,petit.centre,petit.hauteur);
        if(s.fichier){
            ecrireWav(dossier+"/"+s.nom+"-"+etiquette+".wav",s.son);
            if(s.nom=="v12-6000-plein"||s.nom=="montee"||s.nom=="peloton-pluie")
                ecrireWav(dossier+"/"+s.nom+"-"+etiquette+"-petits-haut-parleurs.wav",filtre);
        }
    }
    const double ns=coutCalcul();
    tsv<<"cout\tns\t"<<ns<<'\n';
    std::printf("Douze voitures sous la pluie : %.1f ns par échantillon, %.2f %% d'un cœur.\n",ns,ns*frequence*1e-7);
#ifndef AVANT
    std::ofstream g(dossier+"/graphe-web.md");
    grapheRival(g);
#endif
    return 0;
}
struct Ligne { std::vector<std::string> c; };
std::map<std::string,Ligne> lire(const std::string& chemin,std::vector<std::string>* ordre=nullptr){
    std::ifstream f(chemin);
    exiger(f.good(),"Tableau de mesures introuvable");
    std::map<std::string,Ligne> t;
    for(std::string l;std::getline(f,l);){
        Ligne x;std::stringstream s(l);
        for(std::string c;std::getline(s,c,'\t');)x.c.push_back(c);
        if(x.c.size()<3)continue;
        if(ordre&&x.c[1]=="brut")ordre->push_back(x.c[0]);
        t[x.c[0]+"/"+x.c[1]]=x;
    }
    return t;
}
int comparer(const std::string& avant,const std::string& apres,const std::string& sortie){
    std::vector<std::string> ordre;
    const auto a=lire(avant,&ordre),b=lire(apres);
    std::ofstream o(sortie);
    o.exceptions(std::ios::badbit|std::ios::failbit);
    auto nombre=[](const std::string& s,int decimales){
        char t[32];std::snprintf(t,sizeof t,"%.*f",decimales,std::stod(s));return std::string(t);
    };
    o<<"# Synthèse native : avant et après, par scène\n\n"
       "Niveaux en dBFS sur les deux canaux, à volume général 1 (gain du mixeur 0,15). « 300 Hz » : même signal "
       "derrière un passe-haut de Butterworth d'ordre 4 à 300 Hz, modèle de petits haut-parleurs. Bandes en % de "
       "l'énergie. Hauteur : plus grand diviseur commun des raies à moins de 12 dB de la plus forte. Deux raies : "
       "part de l'énergie portée par les deux raies les plus fortes.\n\n";
    o<<"| Scène | Synthèse | Écoute | Efficace | Crête | Pondéré A | Centre (Hz) | <250 | 250–500 | 500–1k | 1–2k | 2–4k | >4k | Hauteur (Hz) | Deux raies (%) |\n"
       "|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n";
    for(auto& nom:ordre)for(const char* variante:{"brut","hp300"})for(int cote=0;cote<2;++cote){
        const auto& t=cote?b:a;
        const auto it=t.find(nom+"/"+variante);
        if(it==t.end())continue;
        const auto& c=it->second.c;
        const bool tonal=c[12]=="1";
        o<<"| "<<nom<<" | "<<(cote?"après":"avant")<<" | "<<(std::strcmp(variante,"brut")?"300 Hz":"pleine bande")<<" | "
         <<nombre(c[2],1)<<" | "<<nombre(c[3],1)<<" | "<<nombre(c[4],1)<<" | "<<nombre(c[5],0);
        for(int k=6;k<12;++k)o<<" | "<<nombre(c[k],1);
        o<<" | "<<(tonal?nombre(c[13],1):"—")<<" | "<<(tonal?nombre(c[14],0):"—")<<" |\n";
    }
    o<<"\n## Raies dominantes des scènes tonales (Hz : dB sous le total), dix au plus\n\n";
    for(auto& nom:ordre)for(const char* variante:{"brut","hp300"})for(int cote=0;cote<2;++cote){
        const auto& t=cote?b:a;
        const auto it=t.find(nom+"/"+variante);
        if(it==t.end()||it->second.c[12]!="1"||it->second.c.size()<16)continue;
        o<<"- "<<nom<<", "<<(cote?"après":"avant")<<", "<<(std::strcmp(variante,"brut")?"300 Hz":"pleine bande")<<" : ";
        std::stringstream s(it->second.c[15]);
        bool premier=true;
        for(std::string r;std::getline(s,r,';');){
            const auto deux=r.find(':');
            if(deux==std::string::npos)continue;
            o<<(premier?"":" ; ")<<nombre(r.substr(0,deux),1)<<" : "<<nombre(r.substr(deux+1),1);
            premier=false;
        }
        o<<"\n";
    }
    const auto ca=a.find("cout/ns"),cb=b.find("cout/ns");
    if(ca!=a.end()&&cb!=b.end()){
        const double x=std::stod(ca->second.c[2]),y=std::stod(cb->second.c[2]);
        char t[240];
        std::snprintf(t,sizeof t,"\n## Coût\n\nDouze voitures à 13 000 tr/min, pluie, dérive, impacts et claquements : "
            "%.1f ns par échantillon avant (%.2f %% d'un cœur), %.1f ns après (%.2f %%).\n",x,x*frequence*1e-7,y,y*frequence*1e-7);
        o<<t;
    }
    return 0;
}
}
int main(int argc,char** argv)try{
    const std::string mode=argc>1?argv[1]:"";
    if(mode=="mesurer"&&argc==4)return produire(argv[2],argv[3]);
    if(mode=="comparer"&&argc==5)return comparer(argv[2],argv[3],argv[4]);
    std::fprintf(stderr,"rendu-son mesurer <étiquette> <dossier> | comparer <avant.tsv> <après.tsv> <tableau.md>\n");
    return 2;
}catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
