// Sonde de boucle pour le PC : joue des scènes calibrées par la vraie classe
// Son (WASAPI ou WinMM, fil audio, file de consignes) et capture en même temps
// le mélange de la sortie par défaut par la boucle WASAPI. Compare la capture
// aux mêmes scènes rendues hors ligne par la synthèse : hauteur du V12 et du
// titre cherchée sur ±2 octaves, tempo du titre, débit, famines et ruptures.
// Verdict chiffré : code 0 conforme, 1 non conforme, 2 non concluant.
//
//   test-boucle.exe [--volume 0.05] [--sortie partage|brut|winmm] [--wav capture.wav]
//
// À lancer sans autre son sur la machine : la boucle capte tout ce que
// Windows mélange vers la sortie. Elle se place après le mixeur et avant le
// haut-parleur : elle ne dit rien de la réponse acoustique du portable.
// Compilation (console) :
//   clang++ -std=c++20 -O2 -DWIN32_LEAN_AND_MEAN -DUNICODE -D_UNICODE -DNOMINMAX -D_WIN32_WINNT=0x0A00
//       -I . -I ../macos -static -municode tests/boucle.cpp -o test-boucle.exe -lole32 -lwinmm -luuid
// Hors Windows, le même fichier contrôle ses propres mesures sans sortie
// audio : les scènes relues à treize vitesses (justes, 44,1/48 kHz dans les
// deux sens, double, moitié, triple, tiers, quinte, quarte, quadruple, quart)
// et derrière une correction de tonalité. Chaque vitesse doit être retrouvée
// à 12 cents près ; aucune autre que la bonne ne doit passer pour conforme.
//   xcrun clang++ -O3 -std=c++20 -I natif/macos natif/windows/tests/boucle.cpp -framework AudioToolbox -o "$BUILD/boucle"
#ifdef _WIN32
#include "SonWin.hpp"
#else
#include "Son.hpp"
#endif
#include <complex>
#include <cstring>
#include <string>
#include <vector>

namespace {
using namespace bitume;
constexpr double pi=3.14159265358979323846;
#ifdef _WIN32
using Microsoft::WRL::ComPtr;

// Capture du mélange de la sortie par défaut, ramenée en mono.
struct Boucle {
    ComPtr<IAudioClient> client;
    ComPtr<IAudioCaptureClient> capture;
    std::vector<float> mono;
    unsigned hz=0,canaux=0,octets=0;
    bool flottant=false;
    uint64_t discontinuites=0,paquets=0;
    bool ouvrir(){
        ComPtr<IMMDeviceEnumerator> liste;
        ComPtr<IMMDevice> dispositif;
        if(FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator),nullptr,CLSCTX_INPROC_SERVER,
                                   IID_PPV_ARGS(liste.GetAddressOf()))))return false;
        if(FAILED(liste->GetDefaultAudioEndpoint(eRender,eConsole,dispositif.GetAddressOf())))return false;
        if(FAILED(dispositif->Activate(__uuidof(IAudioClient),CLSCTX_INPROC_SERVER,nullptr,
                                       reinterpret_cast<void**>(client.GetAddressOf()))))return false;
        WAVEFORMATEX* format=nullptr;
        if(FAILED(client->GetMixFormat(&format))||!format)return false;
        hz=format->nSamplesPerSec;canaux=format->nChannels;octets=format->wBitsPerSample/8;
        flottant=format->wFormatTag==WAVE_FORMAT_IEEE_FLOAT||
            (format->wFormatTag==WAVE_FORMAT_EXTENSIBLE&&format->cbSize>=22&&
             reinterpret_cast<WAVEFORMATEXTENSIBLE*>(format)->SubFormat.Data1==WAVE_FORMAT_IEEE_FLOAT);
        // Une seconde de réserve : la sonde relève la capture toutes les 5 ms.
        const HRESULT hr=client->Initialize(AUDCLNT_SHAREMODE_SHARED,AUDCLNT_STREAMFLAGS_LOOPBACK,10000000,0,format,nullptr);
        CoTaskMemFree(format);
        if(FAILED(hr)||!canaux||!octets||(flottant&&octets!=4))return false;
        if(FAILED(client->GetService(IID_PPV_ARGS(capture.GetAddressOf()))))return false;
        mono.reserve(size_t(hz)*40);
        return SUCCEEDED(client->Start());
    }
    float echantillon(const BYTE* p)const{
        if(flottant){float v;std::memcpy(&v,p,4);return v;}
        if(octets==2){int16_t v;std::memcpy(&v,p,2);return v/32768.f;}
        if(octets==3)return float(int32_t(uint32_t(p[0])<<8|uint32_t(p[1])<<16|uint32_t(p[2])<<24)>>8)/8388608.f;
        if(octets==4){int32_t v;std::memcpy(&v,p,4);return float(v/2147483648.);}
        return 0;
    }
    void relever(){
        for(;;){
            UINT32 suivant=0;
            if(FAILED(capture->GetNextPacketSize(&suivant))||!suivant)return;
            BYTE* donnees=nullptr;
            UINT32 trames=0;
            DWORD drapeaux=0;
            if(FAILED(capture->GetBuffer(&donnees,&trames,&drapeaux,nullptr,nullptr)))return;
            if(paquets++&&(drapeaux&AUDCLNT_BUFFERFLAGS_DATA_DISCONTINUITY))++discontinuites;
            for(UINT32 i=0;i<trames;++i){
                float somme=0;
                if(!(drapeaux&AUDCLNT_BUFFERFLAGS_SILENT))
                    for(unsigned c=0;c<canaux;++c)somme+=echantillon(donnees+(size_t(i)*canaux+c)*octets);
                mono.push_back(somme/canaux);
            }
            capture->ReleaseBuffer(trames);
        }
    }
};
#endif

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
// Densité de puissance moyenne d'un extrait : fenêtres de Hann de 65 536
// points, recouvrement de moitié.
constexpr unsigned fenetre=65536;
std::vector<double> densite(const float* x,size_t n){
    std::vector<double> p(fenetre/2+1);
    std::vector<std::complex<double>> z(fenetre);
    for(size_t debut=0;;debut+=fenetre/2){
        const bool dernier=debut+fenetre>=n;
        for(unsigned i=0;i<fenetre;++i)z[i]=(debut+i<n?x[debut+i]:0.f)*(.5-.5*std::cos(2*pi*i/fenetre));
        fft(z);
        for(unsigned i=0;i<=fenetre/2;++i)p[i]+=std::norm(z[i]);
        if(dernier)break;
    }
    return p;
}
double efficaceDb(const float* x,size_t n){
    double e=0;
    for(size_t i=0;i<n;++i)e+=double(x[i])*x[i];
    return e>0?10*std::log10(e/n):-200;
}
// Spectre sur une échelle logarithmique, 5 cents par case de 40 Hz à 14,5 kHz.
// Chaque case porte ce qui dépasse de son voisinage (un tiers d'octave de
// part et d'autre), en décibels : les raies ressortent, le timbre général
// et une correction de tonalité du périphérique s'effacent.
constexpr int parOctave=240,cases=parOctave*17/2;
constexpr double graveHz=40;
std::vector<double> relief(const float* x,size_t n,unsigned hz){
    const auto p=densite(x,n);
    const double pas=double(hz)/fenetre;
    std::vector<double> cumul(p.size()+1);
    for(size_t i=0;i<p.size();++i)cumul[i+1]=cumul[i]+p[i];
    // Énergie de 0 à f, la case i de la transformée couvrant (i ± 0,5) pas.
    auto jusque=[&](double f){
        const double c=std::clamp(f/pas+.5,0.,double(p.size()));
        const size_t i=size_t(c);
        return cumul[i]+(i<p.size()?p[i]*(c-double(i)):0.);
    };
    std::vector<double> e(cases);
    double sommet=0;
    for(int i=0;i<cases;++i){
        const double bas=graveHz*std::exp2((i-.5)/parOctave),haut=graveHz*std::exp2((i+.5)/parOctave);
        e[i]=(jusque(haut)-jusque(bas))/(haut-bas);
        sommet=std::max(sommet,e[i]);
    }
    std::vector<double> r(cases);
    if(!(sommet>0))return r;
    // 70 dB de dynamique sous la plus forte densité.
    for(auto& v:e)v=10*std::log10(v/sommet+1e-7);
    constexpr int voisinage=parOctave/3;
    double somme=0;
    int debut=0,fin=0;
    for(int i=0;i<cases;++i){
        for(;fin<cases&&fin<=i+voisinage;++fin)somme+=e[fin];
        for(;debut<i-voisinage;++debut)somme-=e[debut];
        r[i]=std::max(0.,e[i]-somme/(fin-debut));
    }
    return r;
}
struct Calage { double cents=0,accord=0,ailleurs=0;bool valide=false; };
// Rapport de vitesse entre une capture et le même passage rendu hors ligne
// par la synthèse : décalage qui superpose le mieux les deux reliefs, cherché
// sur ±2,25 octaves. Une lecture au double, à la moitié, au triple ou à la
// quinte n'aligne qu'une raie sur deux ou sur trois : « ailleurs » donne la
// meilleure corrélation à plus d'un demi-ton du calage retenu.
Calage caler(const std::vector<double>& capture,const std::vector<double>& reference){
    Calage c;
    constexpr int portee=parOctave*9/4,minimum=parOctave*3;
    std::vector<double> correlation(2*portee+1,-1.);
    for(int d=-portee;d<=portee;++d){
        // capture[i+d] en face de reference[i]
        const int de=std::max(0,-d),a=std::min(cases,cases-d);
        if(a-de<minimum)continue;
        double sc=0,sr=0;
        for(int i=de;i<a;++i){sc+=capture[i+d];sr+=reference[i];}
        sc/=a-de;sr/=a-de;
        double cr=0,cc=0,rr=0;
        for(int i=de;i<a;++i){
            const double u=capture[i+d]-sc,v=reference[i]-sr;
            cr+=u*v;cc+=u*u;rr+=v*v;
        }
        if(cc>0&&rr>0)correlation[d+portee]=cr/std::sqrt(cc*rr);
    }
    int meilleur=0;
    for(int k=1;k<=2*portee;++k)if(correlation[k]>correlation[meilleur])meilleur=k;
    c.accord=correlation[meilleur];
    if(!(c.accord>0))return c;
    for(int k=0;k<=2*portee;++k)if(std::abs(k-meilleur)>parOctave/12)c.ailleurs=std::max(c.ailleurs,correlation[k]);
    double fin=0;
    if(meilleur>0&&meilleur<2*portee){
        const double u=correlation[meilleur-1],v=correlation[meilleur],w=correlation[meilleur+1];
        if(u-2*v+w<0)fin=std::clamp(.5*(u-w)/(u-2*v+w),-.5,.5);
    }
    c.cents=(meilleur-portee+fin)*1200./parOctave;
    c.valide=true;
    return c;
}
// Un calage n'est retenu que s'il superpose nettement les raies et s'il
// domine tous les autres : sinon la mesure est déclarée non concluante.
bool net(const Calage& c){return c.valide&&c.accord>=.6&&c.accord-c.ailleurs>=.15;}
struct Timbre { double centre=0;std::array<double,6> bandes{};bool valide=false; };
Timbre timbre(const float* x,size_t n,unsigned hz){
    Timbre m;
    if(n<fenetre)return m;
    const auto p=densite(x,n);
    const double pas=double(hz)/fenetre;
    double total=0,moment=0;
    constexpr double bornes[]={0,250,500,1000,2000,4000,1e9};
    for(unsigned i=1;i<p.size();++i){
        const double f=i*pas;
        total+=p[i];moment+=p[i]*f;
        for(int b=0;b<6;++b)if(f>=bornes[b]&&f<bornes[b+1])m.bandes[b]+=p[i];
    }
    if(!(total>0))return m;
    for(auto& b:m.bandes)b*=100/total;
    m.centre=moment/total;m.valide=true;
    return m;
}
// Tempo du titre : autocorrélation de l'enveloppe du grave (sous 120 Hz),
// cherchée de 5/6 à 25/21 du tempo attendu. Cette fenêtre contient une
// lecture 8,8 % trop rapide ou trop lente, mais pas les retards d'un temps
// et demi que la basse en croches fait aussi ressortir. Elle se replie donc
// sur une lecture au double ou à la moitié : « attendu » vient du calage des
// raies du même extrait, qui ne se replie pas.
double tempo(const float* x,size_t n,unsigned hz,double attendu){
    const double w=2*pi*120/hz,c=std::cos(w),alpha=std::sin(w)/(2*.7071);
    const double b0=(1-c)/2/(1+alpha),a1=-2*c/(1+alpha),a2=(1-alpha)/(1+alpha);
    const unsigned saut=std::max(1u,hz/400);
    const double cadence=double(hz)/saut;
    std::vector<double> enveloppe;
    double x1=0,x2=0,y1=0,y2=0,e=0;
    for(size_t i=0;i<n;++i){
        const double v=x[i],y=b0*(v+2*x1+x2)-a1*y1-a2*y2;
        x2=x1;x1=v;y2=y1;y1=y;
        e+=y*y;
        if((i+1)%saut==0){enveloppe.push_back(e);e=0;}
    }
    const int court=int(60*cadence/(attendu*25/21)),lent=int(60*cadence/(attendu*5/6));
    if(court<4||enveloppe.size()<size_t(6*lent))return 0;
    double moyenne=0;
    for(double v:enveloppe)moyenne+=v;
    moyenne/=enveloppe.size();
    if(!(moyenne>0))return 0;
    for(double& v:enveloppe)v=std::log1p(v/moyenne);
    double centre=0;
    for(double v:enveloppe)centre+=v;
    centre/=enveloppe.size();
    for(double& v:enveloppe)v-=centre;
    auto correlation=[&](int retard){
        double s=0;
        for(size_t i=0;i+retard<enveloppe.size();++i)s+=enveloppe[i]*enveloppe[i+retard];
        return s;
    };
    int choix=court;
    double pic=-1e300;
    for(int r=court;r<=lent;++r){const double v=correlation(r);if(v>pic){pic=v;choix=r;}}
    // Affiner sur quatre temps : le sommet y est quatre fois plus précis et
    // dépend moins de la forme de l'enveloppe.
    int large=4*choix;
    pic=-1e300;
    for(int r=4*choix-std::max(2,choix/12);r<=4*choix+std::max(2,choix/12);++r){
        const double v=correlation(r);
        if(v>pic){pic=v;large=r;}
    }
    const double a=correlation(large-1),b=pic,d=correlation(large+1);
    const double fin=a-2*b+d<0?.5*(a-d)/(a-2*b+d):0;
    return 4*60*cadence/(large+std::clamp(fin,-.5,.5));
}
// Les scènes de la sonde, rendues hors ligne par la même synthèse : deux
// régimes du V12 à la suite, puis le titre. Extraits pris de 0,6 s après le
// début de chaque scène à 0,2 s avant sa fin, comme dans la capture. Le
// contrôle hors ligne allonge les scènes : une lecture trop rapide en joue
// davantage dans le même temps.
constexpr double dureeMoteur=3.6,dureeTitre=9,marge=.6,retrait=.2;
constexpr double regimes[]={6000,12000};
struct Reference { std::vector<float> moteurs[2],titre; };
Reference rendreReference(float volume,double allonge=1){
    using namespace acoustique;
    Reference r;
    auto s=std::make_unique<Synthese>();
    Course course;
    course.participants=1;
    Contact sol;
    sol.gaz=1;
    auto jouer=[&](const Consigne& c,double duree){
        const unsigned n=unsigned(duree*frequence);
        std::vector<float> stereo(2*size_t(n)),x(n);
        for(unsigned i=0;i<n;i+=taille)s->rendre(stereo.data()+2*size_t(i),std::min(taille,n-i),c);
        for(unsigned i=0;i<n;++i)x[i]=.5f*(stereo[2*size_t(i)]+stereo[2*size_t(i)+1]);
        return x;
    };
    for(int k=0;k<2;++k){
        course.pilotes[0].regime=float(regimes[k]);
        auto c=ecouter(course,0,true,volume,1000,&sol);
        c.effets=0;c.general=volume;
        r.moteurs[k]=jouer(c,dureeMoteur*allonge);
    }
    Consigne titre{};
    titre.station=Radio::titre;titre.general=volume;
    r.titre=jouer(titre,dureeTitre*allonge);
    return r;
}
std::vector<double> reliefExtrait(const std::vector<float>& x,double duree){
    const size_t debut=size_t(marge*acoustique::frequence);
    const size_t n=std::min(x.size()-debut,size_t((duree-marge-retrait)*acoustique::frequence));
    return relief(x.data()+debut,n,acoustique::frequence);
}
#ifdef _WIN32
void ecrireWav(const wchar_t* chemin,const std::vector<float>& x,unsigned hz){
    FILE* f=_wfopen(chemin,L"wb");
    if(!f)return;
    const uint32_t octets=uint32_t(x.size()*2);
    auto u32=[&](uint32_t v){std::fwrite(&v,4,1,f);};
    auto u16=[&](uint16_t v){std::fwrite(&v,2,1,f);};
    std::fwrite("RIFF",1,4,f);u32(36+octets);std::fwrite("WAVEfmt ",1,8,f);u32(16);u16(1);u16(1);u32(hz);u32(hz*2);u16(2);u16(16);
    std::fwrite("data",1,4,f);u32(octets);
    for(float v:x)u16(uint16_t(int16_t(std::lround(32767.*std::clamp(v,-1.f,1.f)))));
    std::fclose(f);
}
#endif
}

#ifndef _WIN32
int main(){
    using namespace bitume::acoustique;
    constexpr float volume=.05f;
    // Capture simulée d'une lecture à une autre vitesse : interpolation
    // linéaire, puis les 16 bits d'une sortie ordinaire.
    auto lire=[](const std::vector<float>& x,double vitesse,double duree){
        std::vector<float> y;
        for(double t=0;t+1<x.size()&&y.size()<size_t(duree*frequence);t+=vitesse){
            const size_t i=size_t(t);
            y.push_back(float(std::lround(32767.*(x[i]+(x[i+1]-x[i])*(t-double(i))))/32767.));
        }
        return y;
    };
    // Correction de tonalité d'un périphérique : grave coupé à 250 Hz et
    // aigu adouci à 1 500 Hz (premier ordre).
    auto colorer=[](std::vector<float> y){
        const double a=std::exp(-2*pi*250/frequence),b=std::exp(-2*pi*1500/frequence);
        double grave=0,doux=0;
        for(float& v:y){grave=a*grave+(1-a)*v;doux=b*doux+(1-b)*(v-grave);v=float(doux);}
        return y;
    };
    const auto reference=rendreReference(volume),source=rendreReference(volume,4.2);
    const std::vector<double> reliefs[]={reliefExtrait(reference.moteurs[0],dureeMoteur),
                                         reliefExtrait(reference.moteurs[1],dureeMoteur)};
    const auto reliefTitre=reliefExtrait(reference.titre,dureeTitre);
    struct Essai { double vitesse;bool colore; };
    bool ok=true;
    for(auto essai:{Essai{1,false},Essai{1,true},Essai{48000./44100,false},Essai{44100./48000,false},Essai{2,false},
                    Essai{.5,false},Essai{3,false},Essai{1./3,false},Essai{1.5,false},Essai{2./3,false},
                    Essai{4./3,false},Essai{.75,false},Essai{4,false},Essai{.25,false}}){
        const double v=essai.vitesse,attendu=1200*std::log2(v);
        std::printf("Lecture ×%.4f%s (%+.0f cents) :",v,essai.colore?" colorée":"",attendu);
        bool juste=true;
        for(int k=0;k<2;++k){
            auto y=lire(source.moteurs[k],v,dureeMoteur);
            if(essai.colore)y=colorer(y);
            const auto c=caler(reliefExtrait(y,dureeMoteur),reliefs[k]);
            std::printf(" V12 %.0f %+.1f cents (%.2f, ailleurs %.2f) ;",regimes[k],c.cents,c.accord,c.ailleurs);
            juste&=net(c)&&std::abs(c.cents-attendu)<=12;
            if(v==1&&!essai.colore){
                // Niveau et centre du même extrait, comme les affiche la sonde sur le PC.
                const size_t debut=size_t(marge*frequence),n=y.size()-debut-size_t(retrait*frequence);
                const auto m=timbre(y.data()+debut,n,frequence);
                std::printf(" %.1f dBFS, centre %.0f Hz ;",efficaceDb(y.data()+debut,n),m.centre);
                juste&=m.valide;
            }
        }
        auto y=lire(source.titre,v,dureeTitre);
        if(essai.colore)y=colorer(y);
        const size_t debut=size_t(marge*frequence),n=y.size()-debut-size_t(retrait*frequence);
        const auto c=caler(relief(y.data()+debut,n,frequence),reliefTitre);
        const double bpm=net(c)?tempo(y.data()+debut,n,frequence,126*std::exp2(c.cents/1200)):0;
        std::printf(" titre %+.1f cents (%.2f, ailleurs %.2f), %.2f battements par minute\n",c.cents,c.accord,c.ailleurs,bpm);
        // À la bonne vitesse, tout doit se mesurer juste. Ailleurs, le titre
        // ne joue plus le même passage : sa mesure peut ne pas conclure, mais
        // ne doit jamais retomber sur la hauteur ni sur le tempo attendus.
        if(v==1)juste&=net(c)&&std::abs(c.cents)<=12&&std::abs(bpm-126)<=.5;
        else juste&=!net(c)||(std::abs(c.cents-attendu)<=12&&std::abs(bpm-126*v)<=.5*v);
        ok&=juste;
        if(!juste)std::puts("    mesure en défaut");
    }
    std::puts(ok?"Mesures de la sonde de boucle validées hors ligne.":"Mesures de la sonde de boucle en défaut.");
    return ok?0:1;
}
#else
int wmain(int argc,wchar_t** argv){
    SetConsoleOutputCP(CP_UTF8);
    float volume=.05f;
    auto sortie=Son::Sortie::Automatique;
    const wchar_t* wav=nullptr;
    for(int i=1;i<argc;++i){
        const std::wstring a=argv[i];
        if(a==L"--volume"&&i+1<argc)volume=std::clamp(float(_wtof(argv[++i])),.001f,1.f);
        else if(a==L"--sortie"&&i+1<argc){
            const std::wstring s=argv[++i];
            sortie=s==L"brut"?Son::Sortie::Brut:s==L"winmm"?Son::Sortie::WinMM:Son::Sortie::Automatique;
        }else if(a==L"--wav"&&i+1<argc)wav=argv[++i];
        else{
            std::puts("test-boucle [--volume 0.05] [--sortie partage|brut|winmm] [--wav capture.wav]");
            return 2;
        }
    }
    if(FAILED(CoInitializeEx(nullptr,COINIT_MULTITHREADED))){std::puts("NON CONCLUANT : COM indisponible.");return 2;}
    int code=2;
    {
        Boucle boucle;
        if(!boucle.ouvrir()){std::puts("NON CONCLUANT : boucle WASAPI de la sortie par défaut indisponible.");CoUninitialize();return 2;}
        Son son;
        son.ouvrir(sortie);
        Course course;
        course.participants=1;
        acoustique::Contact sol;
        sol.gaz=1;
        son.effets=0;son.moteurs=1;
        LARGE_INTEGER base,graduation;
        QueryPerformanceFrequency(&graduation);
        auto maintenant=[&]{QueryPerformanceCounter(&base);return double(base.QuadPart)/double(graduation.QuadPart);};
        struct Extrait { size_t debut=0,fin=0; };
        // Joue un état pendant « duree » secondes et rend la portion de
        // capture qui commence 0,6 s après son début et finit 0,2 s avant sa
        // fin : la même que dans les scènes de référence.
        auto jouer=[&](double duree,auto&& emettre){
            Extrait e;
            const double t0=maintenant();
            bool pose=false;
            for(;;){
                const double t=maintenant()-t0;
                emettre();
                boucle.relever();
                if(!pose&&t>=marge){e.debut=boucle.mono.size();pose=true;}
                if(t>=duree-retrait&&!e.fin)e.fin=boucle.mono.size();
                if(t>=duree)break;
                Sleep(5);
            }
            return e;
        };
        auto moteur=[&](double regime){
            course.pilotes[0].regime=float(regime);
            son.musique(false,0);
            return jouer(dureeMoteur,[&]{son.emettre(course,0,true,volume,1000,&sol);});
        };
        // Laisser la sortie s'ouvrir avant la première mesure.
        const auto attente=jouer(1.2,[&]{son.emettre(course,0,false,0,1000,&sol);});
        (void)attente;
        const auto avant=son.etat();
        const double depart=maintenant();
        const size_t captureDepart=boucle.mono.size();
        const auto a=moteur(regimes[0]),b=moteur(regimes[1]);
        son.musique(true,0);
        const auto titre=jouer(dureeTitre,[&]{son.emettre(course,0,false,volume,1000,&sol);});
        const double duree=maintenant()-depart;
        const auto apres=son.etat();
        const size_t captureFin=boucle.mono.size();
        son.musique(false,0);
        const auto silence=jouer(1.2,[&]{son.taire();});
        son.fermer();
        boucle.client->Stop();

        const unsigned hz=boucle.hz;
        const float* x=boucle.mono.data();
        std::printf("Sortie : %s, fil audio %s, mixeur %u Hz, capture %u Hz sur %u canaux.\n",
                    apres.mode,apres.priorite,apres.hzMixeur,hz,boucle.canaux);
        std::printf("Volume général %.3f. Flux ouverts %llu, perdus %llu.\n",volume,
                    static_cast<unsigned long long>(apres.ouvertures),static_cast<unsigned long long>(apres.pertes));
        std::printf("Équilibre de sortie : %s.\n",apres.portable?"haut-parleurs de portable":"neutre");
        // Retard entre le jeu et la sortie : l'avance tenue dans le tampon.
        std::printf("Tampon de la sortie %u trames (%.1f ms), avance tenue %u trames (%.1f ms).\n",
                    apres.tampon,apres.tampon/48.,apres.avance,apres.avance/48.);
        bool concluant=std::strcmp(apres.mode,"Inactif")!=0,conforme=true;
        if(!concluant)std::puts("Aucune sortie ouverte par le jeu.");
        // Les mêmes scènes rendues hors ligne : la capture leur est comparée.
        const auto reference=rendreReference(volume);
        // Hauteur du V12 aux deux régimes.
        const struct { const char* nom;Extrait e;int k; } moteurs[]={{"V12 6 000 tr/min",a,0},{"V12 12 000 tr/min",b,1}};
        for(const auto& s:moteurs){
            const size_t n=s.e.fin>s.e.debut?s.e.fin-s.e.debut:0;
            const double niveau=n?efficaceDb(x+s.e.debut,n):-200;
            const auto m=timbre(x+s.e.debut,n,hz);
            const auto c=n>=fenetre?caler(relief(x+s.e.debut,n,hz),reliefExtrait(reference.moteurs[s.k],dureeMoteur)):Calage{};
            if(!m.valide||niveau<-96||!net(c)){
                std::printf("%s : capture insuffisante ou raies non reconnues (%zu trames, %.1f dBFS, accord %.2f, ailleurs %.2f).\n",
                            s.nom,n,niveau,c.accord,c.ailleurs);
                concluant=false;
                continue;
            }
            const bool ok=std::abs(c.cents)<=35;
            conforme&=ok;
            std::printf("%s : écart de hauteur %+.1f cents (tolérance ±35, recherche sur ±2 octaves, accord %.2f, ailleurs %.2f), "
                        "fondamentale du cycle %.2f Hz attendue %.2f, niveau %.1f dBFS, centre spectral %.0f Hz — %s\n",s.nom,c.cents,
                        c.accord,c.ailleurs,regimes[s.k]/120*std::exp2(c.cents/1200),regimes[s.k]/120,niveau,m.centre,ok?"conforme":"NON CONFORME");
            std::printf("    énergie <250 / 250–500 / 500–1k / 1–2k / 2–4k / >4k Hz : %.1f / %.1f / %.1f / %.1f / %.1f / %.1f %%\n",
                        m.bandes[0],m.bandes[1],m.bandes[2],m.bandes[3],m.bandes[4],m.bandes[5]);
        }
        // Titre : hauteur de ses notes, puis tempo de 126 battements par
        // minute cherché autour de celui que cette hauteur annonce.
        {
            const size_t n=titre.fin>titre.debut?titre.fin-titre.debut:0;
            const auto c=n>=fenetre?caler(relief(x+titre.debut,n,hz),reliefExtrait(reference.titre,dureeTitre)):Calage{};
            const double bpm=net(c)?tempo(x+titre.debut,n,hz,126*std::exp2(c.cents/1200)):0;
            if(!(bpm>0)){
                std::printf("Titre : capture insuffisante ou notes non reconnues (%zu trames, accord %.2f, ailleurs %.2f).\n",n,c.accord,c.ailleurs);
                concluant=false;
            }else{
                const bool ok=std::abs(c.cents)<=35&&std::abs(bpm-126)<=1.5;
                conforme&=ok;
                std::printf("Titre : écart de hauteur %+.1f cents (tolérance ±35, accord %.2f, ailleurs %.2f), %.2f battements par minute, "
                            "attendu 126 (tolérance ±1,5) — %s\n",c.cents,c.accord,c.ailleurs,bpm,ok?"conforme":"NON CONFORME");
            }
        }
        // Débit : trames remises par le jeu, horloge du périphérique, capture.
        {
            const double remises=double(apres.trames-avant.trames)/duree;
            const bool okRemises=std::abs(remises/48000-1)<=.02;
            conforme&=okRemises;
            std::printf("Débit remis par le jeu : %.0f trames/s sur %.1f s, attendu 48 000 (±2 %%) — %s\n",remises,duree,
                        okRemises?"conforme":"NON CONFORME");
            if(apres.debit>0){
                const bool ok=std::abs(apres.debit/48000-1)<=.005;
                conforme&=ok;
                std::printf("Débit lu par le périphérique : %.1f trames/s, attendu 48 000 (±0,5 %%) — %s\n",apres.debit,ok?"conforme":"NON CONFORME");
            }else std::puts("Débit lu par le périphérique : non mesuré sur cette sortie.");
            const double captes=double(captureFin-captureDepart)/duree;
            std::printf("Débit de la capture : %.0f trames/s pour %u Hz annoncés, %llu discontinuités signalées.\n",captes,hz,
                        static_cast<unsigned long long>(boucle.discontinuites));
            if(std::abs(captes/hz-1)>.03)concluant=false;
        }
        // Famines, pertes et trous dans les scènes de moteur (2 ms de zéros).
        {
            const uint64_t famines=apres.famines-avant.famines,pertes=apres.pertes-avant.pertes;
            unsigned trous=0;
            for(const auto& s:moteurs){
                unsigned suite=0;
                for(size_t i=s.e.debut;i<s.e.fin;++i){
                    suite=x[i]==0?suite+1:0;
                    if(suite==hz/500)++trous;
                }
            }
            const bool ok=!famines&&!pertes&&!trous;
            conforme&=ok;
            std::printf("Famines %llu, flux perdus %llu, trous de 2 ms dans le moteur %u — %s\n",
                        static_cast<unsigned long long>(famines),static_cast<unsigned long long>(pertes),trous,ok?"conforme":"NON CONFORME");
        }
        // Silence demandé par le jeu : information seulement, un autre
        // programme peut jouer en même temps.
        if(silence.fin>silence.debut)
            std::printf("Silence demandé : %.1f dBFS dans la capture.\n",efficaceDb(x+silence.debut,silence.fin-silence.debut));
        if(wav)ecrireWav(wav,boucle.mono,hz);
        // Un défaut mesuré l'emporte sur une mesure qui n'a pas conclu.
        code=!conforme?1:concluant?0:2;
        std::printf("VERDICT : %s (code %d).\n",code==0?"CONFORME":code==1?"NON CONFORME":"NON CONCLUANT",code);
    }
    CoUninitialize();
    return code;
}
#endif
