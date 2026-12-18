#pragma once
#include "Record.hpp"
#include "RepriseWin.hpp"
#include <cstdio>
#include <filesystem>
#include <fstream>

namespace bitume {

// Une clé par piste, niveau, état de la chaussée et intensité, comme
// cleRecord() sur Mac. Le fichier .trace est le bloc NSData du fantôme,
// sans en-tête, dix float par pose. Le temps est le double de la clé Mac.
class Chrono {
    using Chemin=std::filesystem::path;
    using Pose=Fantome::Echantillon;
    static_assert(sizeof(Pose)==40);
    Fantome fantome;
    Chemin cle;
    double meilleur=0;
    float longueur=0,pluie=0;
    bool ouvert=false,parti=false;
    int tour=0,niveau=0;

    static bool tempsValide(double t){return t>0&&t<86400;}
    void charger(){
        double t=0;
        std::ifstream temps(cle,std::ios::binary);
        if(!temps.read(reinterpret_cast<char*>(&t),sizeof(t))||!tempsValide(t))return;
        record.temps=t;
        std::ifstream trace(Chemin(cle)+=".trace",std::ios::binary|std::ios::ate);
        if(!trace)return;
        auto n=trace.tellg();
        if(n<=0||size_t(n)%sizeof(Pose)||size_t(n)>Fantome::limite*sizeof(Pose))return;
        std::vector<Pose> poses(size_t(n)/sizeof(Pose));
        trace.seekg(0);
        if(!trace.read(reinterpret_cast<char*>(poses.data()),n))return;
        float dernier=-1;
        for(const auto& p:poses){
            if(!(p.temps>=0&&p.temps>dernier&&p.temps<=t+.01&&std::abs(p.s)<1e7&&
                 std::abs(p.d)<1e4&&std::abs(p.hauteur)<1e4&&std::abs(p.lacet)<1e6&&
                 std::abs(p.tangage)<1e6&&std::abs(p.roulis)<1e6&&std::abs(p.rotation)<1e9&&
                 std::abs(p.braquage)<100&&std::abs(p.volant)<100))return;
            dernier=p.temps;
        }
        // Un fichier tronqué ne doit pas faire disparaître le temps validé.
        if(poses.size()>=2&&t-dernier<.1)fantome.trace=std::move(poses);
    }
    static bool enregistrer(const Chemin& nom,const void* source,size_t octets){
        auto temporaire=nom;temporaire+=".tmp";
        std::ofstream fichier(temporaire,std::ios::binary|std::ios::trunc);
        if(!fichier)return false;
        fichier.write(static_cast<const char*>(source),std::streamsize(octets));
        fichier.close();
        std::error_code e;
        if(fichier){
            std::filesystem::rename(temporaire,nom,e);
            if(!e)return true;
        }
        std::filesystem::remove(temporaire,e);
        return false;
    }
    void sauver(double t){
        if(!tempsValide(t)||(record.temps>0&&t>=record.temps)||cle.empty())return;
        std::error_code e;
        std::filesystem::create_directories(cle.parent_path(),e);
        if(e||!enregistrer(cle,&t,sizeof(t))){
            std::fprintf(stderr,"BITUME — enregistrement du record impossible\n");
            return;
        }
        record.temps=t;record.nouveau=true;
        const auto& poses=fantome.record;
        auto trace=cle;trace+=".trace";
        if(poses.empty()||!enregistrer(trace,poses.data(),poses.size()*sizeof(Pose)))
            std::filesystem::remove(trace,e);
    }
public:
    RecordChrono record{};
    template<class Simulation> void depart(const Course& c,const Circuit& piste,const Simulation& sim,
                                          bool actif,const Chemin& dossier){
        *this={};
        if(!actif||c.participants!=1||piste.id=="sans-fin")return;
        ouvert=piste.ouvert;longueur=piste.longueur;pluie=sim.pluie;niveau=sim.niveau;
        parti=ouvert||sim.chronoParti;
        record.actif=true;record.pluie=pluie>0;
        tour=c.pilotes[0].tour;meilleur=c.meilleur;
        if(!dossier.empty()&&!piste.id.empty()&&piste.id.find_first_not_of(
            "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-")==std::string::npos){
            constexpr float intensites[]={.12f,.28f,.5f,.75f,1.f};
            int indice=0;
            if(record.pluie)for(int i=1;i<5;++i)
                if(std::abs(pluie-intensites[i])<std::abs(pluie-intensites[indice]))indice=i;
            cle=dossier/("BITUME.p65."+piste.id+(record.pluie?".pluie.":".sec.")+
                         std::to_string(niveau)+"."+std::to_string(indice));
            charger();
        }
        if(parti)fantome.noter(c,false,false);
    }
    template<class Simulation> void noter(const Course& c,const Simulation& sim,bool piloteAuto){
        if(!record.actif||record.nouveau||record.meteoChangee)return;
        if(piloteAuto||sim.niveau!=niveau){record.actif=false;return;}
        if(sim.pluie!=pluie){record.meteoChangee=true;return;}
        parti=ouvert||sim.chronoParti;
        if(!parti)return;
        fantome.noter(c,c.fini||tour!=c.pilotes[0].tour,meilleur!=c.meilleur);
        tour=c.pilotes[0].tour;meilleur=c.meilleur;
        if(c.fini)sauver(meilleur);
    }
    bool chercher(const Course& c,Pilote& pose)const{
        return record.actif&&parti&&!record.meteoChangee&&!c.fini&&longueur>0&&
               fantome.chercher(float(c.tempsTour),longueur,ouvert,pose);
    }
};

} // namespace bitume
