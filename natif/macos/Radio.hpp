#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace bitume::acoustique {
// Partitions de src/son.js. Le séquenceur compte les échantillons, sans
// horloge du jeu, temporisateur, décodage de fichier ni allocation audio.
class Radio {
public:
    static constexpr unsigned hz=48000;
    static constexpr int titre=-1;
    static constexpr int selection(bool accueil,int station){
        return accueil?titre:station>=1&&station<=3?station:0;
    }
    enum Onde {Sinus,Triangle,Scie,Carre,Souffle,Caisse};
private:
    struct Piste {
        const char* nom;
        unsigned tempo;
        Onde timbre;
        int racines[4],basse[8],grosse[4],motif[8];
    };
    // Dans le motif, -1 est un silence. Un intervalle de zéro joue la tonique.
    static constexpr Piste pistes[]={
        {"Traversée de nuit",108,Triangle,{38,34,41,36},{0,0,7,12,0,7,12,7},{0,7,10,-1},{0,-1,3,7,-1,10,7,3}},
        {"Ligne de crête",126,Scie,{33,36,38,31},{0,12,0,7,0,12,7,10},{0,4,8,12},{7,12,-1,10,7,3,-1,5}},
        {"Les feux du port",96,Sinus,{40,38,36,35},{0,7,12,7,0,3,5,7},{0,6,9,-1},{12,-1,7,-1,3,5,7,-1}}
    };
    static constexpr int accords[][4]={{33,0,3,7},{29,0,4,7},{36,0,4,7},{31,0,4,7}};
    static constexpr int basse[]={0,0,12,0,0,12,7,12};
    static constexpr int arpege[]={0,1,2,3,2,1,2,3};
    static constexpr int melodie[][2]={
        {76,4},{74,2},{72,2},{74,4},{76,4},{69,8},{0,4},{72,2},{74,2},{77,4},{76,2},{74,2},{72,4},{69,4},
        {72,6},{74,2},{72,4},{0,4},{79,4},{76,2},{74,2},{76,4},{79,4},{76,8},{0,4},{74,2},{76,2},
        {74,4},{71,2},{67,2},{71,4},{74,4},{76,12},{0,4}
    };
    static constexpr float tau=6.28318530718f;
    struct Filtre {
        float b0=1,b1=0,b2=0,a1=0,a2=0,z1=0,z2=0;
        void regler(float coupure,float q,bool haut=false){
            // Pour lowpass et highpass, le Q du BiquadFilter Web Audio
            // est exprimé en dB. Forme transposée à deux mémoires.
            float w=tau*coupure/hz,c=std::cos(w);
            float alpha=std::sin(w)*.5f*std::pow(10.f,-q/20.f);
            float inv=1.f/(1.f+alpha);
            b0=b2=.5f*(haut?1+c:1-c)*inv;
            b1=(haut?-2.f:2.f)*b0;
            a1=-2*c*inv;a2=(1-alpha)*inv;z1=z2=0;
        }
        float traiter(float x){
            float y=b0*x+z1;
            z1=b1*x-a1*y+z2;z2=b2*x-a2*y;
            return y;
        }
    };
    struct Note {
        Onde forme=Sinus;
        Filtre filtre{};
        unsigned age=0,attaque=0,duree=0;
        float phase=0,pas=0,amplitude=0,maximum=0,montee=0,descente=0;
        bool echo=false;
        // Compensation polynomiale des discontinuités de la dent de
        // scie et du carré pour limiter le repliement des harmoniques.
        float bord(float x)const{
            if(x<pas){x=x/pas-1;return -x*x;}
            if(x>1-pas){x=(x-1)/pas+1;return x*x;}
            return 0;
        }
        float lire(uint32_t& graine){
            float y;
            switch(forme){
            case Souffle:
                graine^=graine<<13;graine^=graine>>17;graine^=graine<<5;
                y=float(graine>>8)*(1.f/8388608.f)-1.f;break;
            case Caisse:
            case Sinus:y=std::sin(tau*phase);break;
            case Triangle:y=1.f-4.f*std::abs(phase<.75f?phase-.25f:phase-1.25f);break;
            case Scie:{
                float x=phase<.5f?phase+.5f:phase-.5f;
                y=2*x-1-bord(x);break;
            }
            case Carre:
                y=(phase<.5f?1.f:-1.f)+bord(phase)-bord(phase<.5f?phase+.5f:phase-.5f);break;
            }
            phase+=pas;
            if(phase>=1)phase-=1;
            float x=filtre.traiter(y)*amplitude;
            if(forme==Caisse&&age<5760)pas*=.999790998f; // 150 → 45 Hz en 120 ms
            ++age;
            if(age==attaque)amplitude=maximum;
            else amplitude*=age<attaque?montee:descente;
            return x;
        }
    };
    struct Rampe {
        float valeur=0,cible=0,pas=0;
        unsigned reste=0;
        void vers(float fin,unsigned duree){
            cible=fin;reste=duree;pas=(fin-valeur)/duree;
        }
        float lire(){
            if(reste)valeur=--reste?valeur+pas:cible;
            return valeur;
        }
    };
    std::array<Note,16> voix{};
    unsigned nombre=0;
    uint32_t graine=0x6a079135;
    // Trois doubles croches au tempo le plus lent, avec interpolation
    // du délai fractionnaire. Une ligne mono comme le graphe du Web.
    std::array<float,hz*45/96+2> ligne{};
    unsigned curseur=0,valides=0,retard=0;
    float fraction=0;
    Filtre retour;
    Rampe bus,maitre;
    int station=0,demande=0;
    unsigned pas=0,attente=0,tempo=0,horloge=0;
    float limiteur=1;
    static constexpr unsigned pulsation=15*hz;

    void note(Onde onde,int midi,float duree,float niveau,float coupure,float attaque=.008f,
              bool echo=false,float cents=0){
        if(nombre>=voix.size())return;
        auto& v=voix[nombre++];v={};
        v.forme=onde;v.pas=(440.f/hz)*std::exp2((midi-69+cents*.01f)/12.f);
        v.attaque=unsigned(std::round(hz*attaque));v.duree=unsigned(std::round(hz*duree));
        v.amplitude=.0001f;v.maximum=niveau;
        v.montee=std::pow(niveau/.0001f,1.f/v.attaque);
        v.descente=std::pow(.0001f/niveau,1.f/(v.duree-v.attaque));
        v.filtre.regler(coupure,.8f);v.echo=echo;
    }
    void frappe(char sorte){
        if(nombre>=voix.size())return;
        auto& v=voix[nombre++];v={};
        if(sorte=='g'){
            v.forme=Caisse;v.pas=150.f/hz;v.duree=14400;v.amplitude=.8f;
        }else{
            v.forme=Souffle;v.filtre.regler(sorte=='c'?1200:7000,.7f,true);
            v.duree=sorte=='c'?7680:sorte=='o'?9600:2160;
            v.amplitude=sorte=='c'?.4f:sorte=='o'?.11f:.08f;
        }
        v.descente=std::pow(.001f/v.amplitude,1.f/v.duree);
    }
    template<typename Instrument> static void jouerTitre(Instrument& jeu,int mesure,int k){
        constexpr float doubleCroche=15.f/126;
        const auto& accord=accords[mesure/2%4];const int racine=accord[0];
        if(k==0||k==6||k==8||(k==14&&mesure%2))jeu.frappe('g');
        if(k==4||k==12)jeu.frappe('c');
        if(k%2==0){
            jeu.frappe(k==14?'o':'h');
            jeu.note(Scie,racine+basse[k/2],doubleCroche*1.7f,.30f,650);
        }
        int d=arpege[k%8];
        jeu.note(Carre,racine+24+(d==3?12:accord[d+1]),doubleCroche*.9f,.05f,2600,.005f,true);
        if(!k&&mesure%2==0)for(int j=1;j<=3;++j)
            jeu.note(Scie,racine+12+accord[j],doubleCroche*31,.03f,1100,.35f,false,accord[j]?6:-6);
        if(mesure<8)return;
        int position=(mesure-8)*16+k;
        for(const auto& m:melodie){
            if(!position&&m[0])jeu.note(Triangle,m[0],doubleCroche*m[1]*.95f,.16f,3200,.012f,true);
            position-=m[1];if(position<0)break;
        }
    }
    template<typename Instrument> static void jouerRadio(Instrument& jeu,const Piste& p,int mesure,int k){
        const float doubleCroche=15.f/p.tempo;
        int racine=p.racines[mesure/2%4];
        for(int i:p.grosse)if(i==k)jeu.frappe('g');
        if(k==4||k==12)jeu.frappe('c');
        if(k%4==2)jeu.frappe('h');
        if(k%2)return;
        jeu.note(Triangle,racine+p.basse[k/2],doubleCroche*1.5f,.27f,780);
        int motif=p.motif[(k/2+(mesure%2)*2)%8];
        if(motif>=0)jeu.note(p.timbre,racine+24+motif,doubleCroche*1.6f,.10f,2400,.012f,true);
    }
    void commencer(){
        station=demande;pas=0;nombre=0;horloge=pulsation;attente=hz*6/100;
        tempo=station==titre?126:pistes[station-1].tempo;
        float delai=45.f*hz/tempo;retard=unsigned(delai);fraction=delai-retard;
        curseur=valides=0;retour.regler(2400,.7f);
        graine=0x6a079135;limiteur=1;
        bus.vers(station==titre?.9f:.30f,station==titre?28800:14400);
    }
    float lire(){
        if(station==demande&&bus.cible>0){
            if(attente)--attente;
            else {
                if(horloge>=pulsation){
                    horloge-=pulsation;
                    partition(*this,station,pas);
                    pas=(pas+1)%256;
                }
                horloge+=tempo;
            }
        }
        float sec=0,envoi=0;
        for(unsigned j=0;j<nombre;){
            auto& v=voix[j];float x=v.lire(graine);
            sec+=x;if(v.echo)envoi+=x;
            if(v.age>=v.duree)v=voix[--nombre];else ++j;
        }
        const unsigned a=(curseur+ligne.size()-retard)%ligne.size();
        const unsigned b=a?a-1:ligne.size()-1;
        float echo=valides>=retard?ligne[a]*(1-fraction):0;
        if(valides>retard)echo+=ligne[b]*fraction;
        ligne[curseur]=envoi+.32f*retour.traiter(echo);
        if(++curseur==ligne.size())curseur=0;
        if(valides<=retard)++valides;
        return (sec+.5f*echo)*bus.lire()*maitre.lire()*.8f;
    }
public:
    template<typename Instrument> static void partition(Instrument& jeu,int canal,unsigned i){
        const int mesure=int((i/16)%16),k=int(i%16);
        if(canal==titre)jouerTitre(jeu,mesure,k);
        else if(canal>=1&&canal<=3)jouerRadio(jeu,pistes[canal-1],mesure,k);
    }
    static constexpr const char* nom(int station){
        return station>=1&&station<=3?pistes[station-1].nom:"Éteinte";
    }
    unsigned prochainPas()const{return pas;}
    void melanger(float* stereo,unsigned n,int choix,float volume){
        if(choix<titre||choix>3)choix=0;
        if(choix!=demande){
            demande=choix;
            // Une reprise pendant le fondu d'arrêt repart elle aussi au
            // premier temps. Changer de poste ne prolonge pas son ancien écho.
            if(station)bus.vers(0,demande?960:24000);
        }
        if(!station&&!demande)return;
        volume=std::clamp(volume,0.f,1.f);
        if(volume!=maitre.cible)maitre.vers(volume,hz/20);
        for(unsigned i=0;i<n;++i){
            if(!station){
                if(!demande)return;
                commencer();
            }
            const float m=lire();
            float& g=stereo[2*i];float& d=stereo[2*i+1];
            g+=m;d+=m;
            const float pic=std::max(std::abs(g),std::abs(d));
            const float gain=pic>.501187f?.501187f/pic:1.f;
            limiteur+=(gain-limiteur)*(gain<limiteur?.010363f:.0001736f);
            g*=limiteur;d*=limiteur;
            if(!bus.reste&&bus.valeur==0){station=0;nombre=0;}
        }
    }
};
} // namespace bitume::acoustique
