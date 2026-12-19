#pragma once
#include "Direct3D.hpp"
#include <algorithm>
#include <ostream>
namespace bitume {
// Les horodatages GPU sont prélevés en différé. Ne jamais bloquer la file
// de commandes pour observer les performances d'une image.
struct Mesures {
    enum Etape {Ombres,Reflet,Gauche,Droite,Autos,Paysage,Bois,Prairie,Ciel,Eau,Composition,Fin};
    static constexpr const char* noms[]={"ombres","reflet","gauche","droite","autos","décor","arbres","herbe","ciel","pluie","composition"};
    struct Serie {
        ComPtr<ID3D11Query> plage;
        std::array<ComPtr<ID3D11Query>,Fin+1> heures;
        unsigned echantillon=0;
        bool attente=false;
    };
    std::array<Serie,10> file;
    ID3D11DeviceContext* ctx=nullptr;
    unsigned numero=0;
    Serie* active=nullptr;
    std::array<std::vector<double>,Fin+1> valeurs;
    // En mode chronologie, numéroter les vues à la soumission. Les
    // compteurs reviennent dix vues plus tard, parfois davantage.
    std::vector<unsigned> echantillons;
    bool chronologie=false;
    void preparer(Direct3D& r, int secondes, bool detail){
        chronologie=detail;
        size_t capacite=size_t(secondes+4)*120;
        for(auto& v:valeurs)v.reserve(capacite);
        if(detail)echantillons.reserve(capacite);
        ctx=r.ctx.Get();
        for(auto& serie:file){
            D3D11_QUERY_DESC d{D3D11_QUERY_TIMESTAMP_DISJOINT,0};
            verifierHR(r.gpu->CreateQuery(&d,&serie.plage),"Fréquence GPU");
            d.Query=D3D11_QUERY_TIMESTAMP;
            for(auto& q:serie.heures)verifierHR(r.gpu->CreateQuery(&d,&q),"Horloge GPU");
        }
    }
    void commencer(){
        if(!ctx)return;
        auto& serie=file[numero++%file.size()];
        if(serie.attente){
            D3D11_QUERY_DATA_TIMESTAMP_DISJOINT d{};
            const UINT option=D3D11_ASYNC_GETDATA_DONOTFLUSH;
            if(ctx->GetData(serie.plage.Get(),&d,sizeof(d),option)!=S_OK)return;
            if(!d.Disjoint&&d.Frequency){
                UINT64 t[Fin+1]{};
                for(int i=0;i<=Fin;i++)if(ctx->GetData(serie.heures[i].Get(),t+i,sizeof(UINT64),option)!=S_OK)return;
                if(chronologie)echantillons.push_back(serie.echantillon);
                for(int i=0;i<Fin;i++)valeurs[i].push_back((t[i+1]-t[i])*1000./d.Frequency);
                valeurs[Fin].push_back((t[Fin]-t[0])*1000./d.Frequency);
            }
            serie.attente=false;
        }
        serie.echantillon=numero;
        active=&serie;ctx->Begin(serie.plage.Get());
    }
    void marquer(Etape e){
        if(!active)return;
        ctx->End(active->heures[e].Get());
        if(e==Fin){ctx->End(active->plage.Get());active->attente=true;active=nullptr;}
    }
    void chronologieGPU(std::ostream& f)const{
        f<<"vue";
        for(auto nom:noms)f<<","<<nom;
        f<<",total_ms\n";
        for(size_t j=0;j<echantillons.size();++j){
            f<<echantillons[j];
            for(const auto& v:valeurs)f<<","<<v[j];
            f<<"\n";
        }
    }
    void rapport(std::ostream& log){
        if(valeurs.back().empty())return;
        log<<"GPU en ms, médiane et P95 sur "<<valeurs.back().size()<<" images\n";
        for(int i=0;i<=Fin;i++){
            auto& v=valeurs[i];std::sort(v.begin(),v.end());
            log<<(i==Fin?"Total":noms[i])<<" "<<v[v.size()/2]<<" "<<v[size_t(.95*v.size())]<<"\n";
        }
    }
};
}
