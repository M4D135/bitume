// Validation FXC de toutes les entrées, y compris celles réservées aux rétros
// et aux ombres. Aucun périphérique graphique requis. Le répertoire de sortie
// ne reçoit les fichiers qu'après validation du dernier programme.
#include <windows.h>
#include <initguid.h>
#include <d3dcompiler.h>
#include <d3d11shader.h>
#include <wrl/client.h>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>

using Microsoft::WRL::ComPtr;
namespace fs=std::filesystem;
struct Entree {const char* nom;const char* profil;};
constexpr Entree entrees[]={
    {"fond","vs_5_0"},{"ciel","ps_5_0"},{"piste","vs_5_0"},{"sol","ps_5_0"},
    {"arbre","vs_5_0"},{"masque","ps_5_0"},{"feuilles","ps_5_0"},
    {"herbe","vs_5_0"},{"brin","ps_5_0"},
    {"masqueReflet","vs_5_0"},{"silhouette","vs_5_0"},{"voiture","vs_5_0"},{"matiere","ps_5_0"},
    {"contact","vs_5_0"},{"tache","ps_5_0"},
    {"echappement","vs_5_0"},{"combustion","ps_5_0"},{"gerbe","vs_5_0"},{"embruns","ps_5_0"},
    {"feuilleMorte","vs_5_0"},{"limbe","ps_5_0"},
    {"brasier","vs_5_0"},{"incendie","ps_5_0"},
    {"averse","vs_5_0"},{"goutte","ps_5_0"},{"visiere","vs_5_0"},{"menisque","ps_5_0"},
    {"tableau","vs_5_0"},{"pixel","ps_5_0"},
    {"environnement","vs_5_0"},{"animal","ps_5_0"},{"paysage","ps_5_0"},
    {"batiment","vs_5_0"},{"facade","ps_5_0"},
    {"empreinte","vs_5_0"},{"caoutchouc","ps_5_0"},
    {"ecranMetal","vs_5_0"},{"compositionMetal","ps_5_0"},{"vitrineMetal","ps_5_0"},
    {"profondeurMS","ps_5_0"},
    {"silhouetteExterne","vs_5_0"},{"voitureExterne","vs_5_0"}
};

void exiger(bool valeur,const std::string& raison){
    if(!valeur)throw std::runtime_error(raison);
}

void controle(const Entree& e,ID3DBlob* code){
    ComPtr<ID3D11ShaderReflection> reflection;
    exiger(SUCCEEDED(D3DReflect(code->GetBufferPointer(),code->GetBufferSize(),
        IID_ID3D11ShaderReflection,reinterpret_cast<void**>(reflection.GetAddressOf()))),"D3DReflect");
    D3D11_SHADER_DESC desc{};
    exiger(SUCCEEDED(reflection->GetDesc(&desc)),"GetDesc");
    const std::string nom=e.nom;
    std::printf("%-17s %s %4u instructions",e.nom,e.profil,desc.InstructionCount);
    for(UINT i=0;i<desc.BoundResources;i++){
        D3D11_SHADER_INPUT_BIND_DESC liaison{};
        exiger(SUCCEEDED(reflection->GetResourceBindingDesc(i,&liaison)),"Ressource inconnue");
        const auto n=liaison.BindPoint;
        std::printf(" %c%u",liaison.Type==D3D_SIT_CBUFFER?'b':liaison.Type==D3D_SIT_SAMPLER?'s':'t',n);
        if(liaison.Type==D3D_SIT_CBUFFER){
            D3D11_SHADER_BUFFER_DESC bloc{};
            auto c=reflection->GetConstantBufferByName(liaison.Name);
            exiger(c&&SUCCEEDED(c->GetDesc(&bloc))&&n<=3,"Bloc constant inconnu");
            const UINT taille=n==3?16:n==2?112:n==1?1024:nom=="tableau"?16:
                              (nom=="compositionMetal"||nom=="vitrineMetal")?176:1024;
            exiger(bloc.Size==taille,"Disposition des constantes, attendu "+std::to_string(taille)+
                                      " obtenu "+std::to_string(bloc.Size));
        }
    }
    std::putchar('\n');
}

int wmain(int argc,wchar_t**argv){
    try{
        exiger(argc==3,"Usage : shaders.exe Piste.hlsl dossierCSO");
        std::vector<ComPtr<ID3DBlob>> codes;
        for(const auto& e:entrees){
            const auto cle=std::string("BITUME_")+e.nom;
            D3D_SHADER_MACRO marque[]={{cle.c_str(),"1"},{nullptr,nullptr}};
            ComPtr<ID3DBlob> code,messages;
            auto hr=D3DCompileFromFile(argv[1],marque,nullptr,e.nom,e.profil,
                D3DCOMPILE_ENABLE_STRICTNESS|D3DCOMPILE_OPTIMIZATION_LEVEL3,0,&code,&messages);
            // Sur la sortie standard : compiler.ps1 la relit et refuse tout
            // avertissement du compilateur.
            if(messages)std::printf("%s : %s\n",e.nom,(const char*)messages->GetBufferPointer());
            if(FAILED(hr)){
                std::fprintf(stderr,"%s : FXC 0x%08lx\n",e.nom,static_cast<unsigned long>(hr));
                continue;
            }
            controle(e,code.Get());
            codes.push_back(code);
        }
        exiger(codes.size()==std::size(entrees),"Échec de compilation HLSL");
        const fs::path chemin=argv[2];
        fs::create_directories(chemin);
        for(size_t i=0;i<codes.size();i++){
            const auto fichier=chemin/(std::string(entrees[i].nom)+".cso");
            std::ofstream out(fichier,std::ios::binary);
            out.write(static_cast<const char*>(codes[i]->GetBufferPointer()),codes[i]->GetBufferSize());
            out.close();
            exiger(out.good(),"Impossible d'écrire un programme compilé");
        }
        std::printf("%zu programmes Direct3D validés\n",codes.size());
        return 0;
    }catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
}
