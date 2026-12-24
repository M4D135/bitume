#pragma once
#include <windows.h>
#include <wrl/client.h>
#include <d3d11_1.h>
#include <dxgi1_3.h>
#include <dwmapi.h>
#include <d2d1.h>
#include <dwrite.h>
#include <wincodec.h>
#include <span>
#include <cstring>
#include <chrono>
#include <memory>
#include <map>
#include "Commun.hpp"

namespace bitume {
using Microsoft::WRL::ComPtr;
inline void verifierHR(HRESULT hr,const char* operation){
    if(FAILED(hr)){
        char code[32];std::snprintf(code,sizeof(code)," (0x%08lX)",(unsigned long)hr);
        throw std::runtime_error(std::string(operation)+code);
    }
}
struct TableauGPU {
    ComPtr<ID3D11Buffer> tampon;
    ComPtr<ID3D11ShaderResourceView> vue;
    UINT n=0;
};
struct Surface {
    ComPtr<ID3D11Texture2D> texture;
    ComPtr<ID3D11RenderTargetView> couleur;
    ComPtr<ID3D11DepthStencilView> z;
    ComPtr<ID3D11ShaderResourceView> vue;
    UINT w=0,h=0,aa=1;
};
struct Direct3D {
    ComPtr<ID3D11Device> gpu;
    ComPtr<ID3D11DeviceContext> ctx;
    ComPtr<IDXGIFactory2> fabrique;
    ComPtr<IDXGISwapChain1> chaine;
    ComPtr<ID2D1Factory> usine;
    ComPtr<ID2D1RenderTarget> interface2D;
    Surface affichage;
    DXGI_ADAPTER_DESC materiel{};
    std::map<std::string,ComPtr<ID3D11VertexShader>,std::less<>> vs;
    std::map<std::string,ComPtr<ID3D11PixelShader>,std::less<>> ps;
    std::array<ComPtr<ID3D11RasterizerState>,3> raster;
    std::array<ComPtr<ID3D11BlendState>,4> melange;
    std::array<ComPtr<ID3D11DepthStencilState>,4> profondeur;
    std::array<ComPtr<ID3D11SamplerState>,6> filtres;
    std::array<ComPtr<ID3D11Buffer>,4> cb;
    static constexpr DXGI_FORMAT format=DXGI_FORMAT_B8G8R8A8_UNORM;
    Direct3D(const fs::path& dossier,bool logiciel=false){
        D3D_FEATURE_LEVEL niveau=D3D_FEATURE_LEVEL_11_0;
        verifierHR(D3D11CreateDevice(nullptr,logiciel?D3D_DRIVER_TYPE_WARP:D3D_DRIVER_TYPE_HARDWARE,nullptr,
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,&niveau,1,D3D11_SDK_VERSION,&gpu,nullptr,&ctx),"Initialisation Direct3D 11");
        ComPtr<IDXGIDevice1> dx;verifierHR(gpu.As(&dx),"DXGI");// En mode flip, laisser le GPU commencer la vue suivante pendant
        // que la précédente attend la prochaine synchronisation verticale.
        verifierHR(dx->SetMaximumFrameLatency(2),"File DXGI");
        ComPtr<IDXGIAdapter> carte;verifierHR(dx->GetAdapter(&carte),"Adaptateur");
        carte->GetDesc(&materiel);
        verifierHR(carte->GetParent(IID_PPV_ARGS(&fabrique)),"Fabrique DXGI");
        verifierHR(D2D1CreateFactory(D2D1_FACTORY_TYPE_SINGLE_THREADED,usine.GetAddressOf()),"Direct2D");
        auto creer=[&](const std::string& nom,bool sommet){
            auto code=flux<uint8_t>(dossier/(nom+".cso"));
            auto hr=sommet?gpu->CreateVertexShader(code.data(),code.size(),nullptr,&vs[nom])
                          :gpu->CreatePixelShader(code.data(),code.size(),nullptr,&ps[nom]);
            verifierHR(hr,nom.c_str());
        };
        for(auto n:{"piste","fond","arbre","herbe","masqueReflet","voiture","silhouette","voitureExterne","silhouetteExterne","environnement","batiment","empreinte","contact",
                    "echappement","gerbe","feuilleMorte","brasier","averse","visiere","ecranMetal","tableau"})creer(n,true);
        for(auto n:{"sol","ciel","masque","feuilles","brin","matiere","paysage","facade","animal","caoutchouc","tache",
                    "combustion","embruns","limbe","incendie","goutte","menisque","vitrineMetal","compositionMetal","pixel","profondeurMS"})creer(n,false);
        for(int i=0;i<3;i++){
            D3D11_RASTERIZER_DESC d{};d.FillMode=D3D11_FILL_SOLID;d.CullMode=i?D3D11_CULL_BACK:D3D11_CULL_NONE;
            d.FrontCounterClockwise=i==1;d.DepthClipEnable=TRUE;d.MultisampleEnable=TRUE;d.ScissorEnable=TRUE;
            verifierHR(gpu->CreateRasterizerState(&d,&raster[i]),"Rasterisation");
            D3D11_BLEND_DESC b{};auto& m=b.RenderTarget[0];b.AlphaToCoverageEnable=i==2;m.BlendEnable=i==1;
            m.RenderTargetWriteMask=D3D11_COLOR_WRITE_ENABLE_ALL;m.BlendOp=m.BlendOpAlpha=D3D11_BLEND_OP_ADD;
            m.SrcBlend=D3D11_BLEND_SRC_ALPHA;m.SrcBlendAlpha=D3D11_BLEND_ONE;
            m.DestBlend=m.DestBlendAlpha=D3D11_BLEND_INV_SRC_ALPHA;
            verifierHR(gpu->CreateBlendState(&b,&melange[i]),"Transparences");
            if(i!=1)continue;
            // Couleur déjà multipliée par son opacité : une flamme ajoute sa lumière.
            m.SrcBlend=D3D11_BLEND_ONE;
            verifierHR(gpu->CreateBlendState(&b,&melange[3]),"Lumières ajoutées");
        }
        for(int i=0;i<4;i++){
            D3D11_DEPTH_STENCIL_DESC d{};d.DepthEnable=i!=3;
            d.DepthWriteMask=i<2?D3D11_DEPTH_WRITE_MASK_ALL:D3D11_DEPTH_WRITE_MASK_ZERO;
            d.DepthFunc=i==1?D3D11_COMPARISON_LESS_EQUAL:D3D11_COMPARISON_GREATER_EQUAL;
            verifierHR(gpu->CreateDepthStencilState(&d,&profondeur[i]),"Profondeur");
        }
        for(int i=0;i<6;i++){
            D3D11_SAMPLER_DESC d{};d.AddressU=d.AddressV=d.AddressW=(i==1||i==2)?D3D11_TEXTURE_ADDRESS_WRAP:D3D11_TEXTURE_ADDRESS_CLAMP;
            d.MaxAnisotropy=16;d.MaxLOD=D3D11_FLOAT32_MAX;d.ComparisonFunc=D3D11_COMPARISON_LESS_EQUAL;
            d.Filter=i<=1?D3D11_FILTER_ANISOTROPIC:i==4?D3D11_FILTER_COMPARISON_MIN_MAG_LINEAR_MIP_POINT:
                i==5?D3D11_FILTER_MIN_MAG_MIP_POINT:D3D11_FILTER_MIN_MAG_MIP_LINEAR;
            verifierHR(gpu->CreateSamplerState(&d,&filtres[i]),"Filtrage");
            ctx->PSSetSamplers(i,1,filtres[i].GetAddressOf());
            if(i==4)ctx->VSSetSamplers(4,1,filtres[4].GetAddressOf()); // carte d'ombre lue par la visière
        }
        for(int i=0;i<4;i++){
            D3D11_BUFFER_DESC d{};d.Usage=D3D11_USAGE_DYNAMIC;d.BindFlags=D3D11_BIND_CONSTANT_BUFFER;
            d.CPUAccessFlags=D3D11_CPU_ACCESS_WRITE;d.ByteWidth=i==3?16:i==2?sizeof(Objet):sizeof(Vue);
            verifierHR(gpu->CreateBuffer(&d,nullptr,&cb[i]),"Constantes");
            ctx->VSSetConstantBuffers(i,1,cb[i].GetAddressOf());ctx->PSSetConstantBuffers(i,1,cb[i].GetAddressOf());
        }
        ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    }
    void redimensionner(HWND fenetre,UINT w,UINT h){
        if(!w||!h||(affichage.w==w&&affichage.h==h))return;
        ctx->OMSetRenderTargets(0,nullptr,nullptr);interface2D.Reset();affichage={};
        if(!chaine){
            DXGI_SWAP_CHAIN_DESC1 d{};d.Width=w;d.Height=h;d.Format=format;d.SampleDesc.Count=1;
            d.BufferCount=3;d.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT;d.SwapEffect=DXGI_SWAP_EFFECT_FLIP_DISCARD;
            verifierHR(fabrique->CreateSwapChainForHwnd(gpu.Get(),fenetre,&d,nullptr,nullptr,&chaine),"Fenêtre DXGI");
            fabrique->MakeWindowAssociation(fenetre,DXGI_MWA_NO_ALT_ENTER);
        }else verifierHR(chaine->ResizeBuffers(0,w,h,format,0),"Redimensionnement");
        verifierHR(chaine->GetBuffer(0,IID_PPV_ARGS(&affichage.texture)),"Surface DXGI");
        affichage.w=w;affichage.h=h;
        verifierHR(gpu->CreateRenderTargetView(affichage.texture.Get(),nullptr,&affichage.couleur),"Écran");
        creerInterface();
    }
    void creerInterface(){
        ComPtr<IDXGISurface> surface;
        verifierHR(affichage.texture.As(&surface),"Surface 2D");
        auto options=D2D1::RenderTargetProperties(D2D1_RENDER_TARGET_TYPE_DEFAULT,
            D2D1::PixelFormat(format,D2D1_ALPHA_MODE_IGNORE),96,96);
        interface2D.Reset();
        verifierHR(usine->CreateDxgiSurfaceRenderTarget(surface.Get(),&options,&interface2D),"Interface Direct2D");
    }
    // Durée d'un balayage de l'écran, d'après les dates que DXGI donne à ses
    // balayages. Avant la première seconde, ou sans elles, le compositeur
    // l'annonce ; à défaut, 60 Hz.
    DXGI_FRAME_STATISTICS reperage{};
    double periode=0;
    int synchroVue=-1;
    UINT demandes=0,demandesRepere=0;       // balayages demandés à Present
    double balayage(){
        LARGE_INTEGER f;QueryPerformanceFrequency(&f);
        DXGI_FRAME_STATISTICS s{};
        // Un échec annonce que les relevés précédents ne valent plus rien :
        // autre écran, autre fréquence ou sortie de veille.
        if(!chaine||FAILED(chaine->GetFrameStatistics(&s)))reperage={};
        else if(s.SyncQPCTime.QuadPart){
            UINT n=s.SyncRefreshCount-reperage.SyncRefreshCount;
            const UINT m=demandes-demandesRepere;
            if(!reperage.SyncQPCTime.QuadPart||n>6000){reperage=s;demandesRepere=demandes;}
            else if(n>=60){
                // Un écran à fréquence variable attend l'image au lieu de la
                // répéter : compter les balayages demandés, sinon une image sur
                // deux balayages paraîtrait en durer un seul, deux fois plus long.
                if(m>n+n/4&&m<=4*n)n=m;
                const double t=double(s.SyncQPCTime.QuadPart-reperage.SyncQPCTime.QuadPart)/double(f.QuadPart)/n;
                if(t>.002&&t<.05)periode=t;
                if(n>=120){reperage=s;demandesRepere=demandes;}     // suivre un changement d'écran
            }
        }
        if(!(periode>0)){
            DWM_TIMING_INFO d{};d.cbSize=sizeof(d);
            if(SUCCEEDED(DwmGetCompositionTimingInfo(nullptr,&d))&&d.qpcRefreshPeriod)
                periode=double(d.qpcRefreshPeriod)/double(f.QuadPart);
            if(!(periode>.002&&periode<.05))periode=1./60;
        }
        return periode;
    }
    void presenter(int synchro){
        if(synchro!=synchroVue){synchroVue=synchro;reperage={};}
        demandes+=UINT(std::max(0,synchro));
        auto hr=chaine->Present(synchro,0);
        if(hr==DXGI_STATUS_OCCLUDED)Sleep(45);
        else verifierHR(hr,"Présentation");
    }
    template<class T> void constante(UINT i,const T& t){
        D3D11_MAPPED_SUBRESOURCE m{};
        verifierHR(ctx->Map(cb[i].Get(),0,D3D11_MAP_WRITE_DISCARD,0,&m),"Actualisation des constantes");
        std::memcpy(m.pData,&t,sizeof(t));ctx->Unmap(cb[i].Get(),0);
    }
    void lot(UINT type=0,UINT instances=0,UINT sommets=0){const UINT valeurs[4]={type,instances,sommets,0};constante(3,valeurs);}
    template<class T> TableauGPU charger(const T* p,size_t n,bool indices=false){
        if(!n)return {};
        verifier(n<=UINT_MAX/sizeof(T),"Tableau trop grand");
        TableauGPU t;t.n=UINT(n);D3D11_BUFFER_DESC d{};
        d.ByteWidth=UINT(sizeof(T)*n);d.Usage=D3D11_USAGE_IMMUTABLE;
        d.BindFlags=indices?D3D11_BIND_INDEX_BUFFER:D3D11_BIND_SHADER_RESOURCE;
        if(!indices){d.MiscFlags=D3D11_RESOURCE_MISC_BUFFER_STRUCTURED;d.StructureByteStride=sizeof(T);}
        D3D11_SUBRESOURCE_DATA init{p,0,0};
        verifierHR(gpu->CreateBuffer(&d,&init,&t.tampon),"Chargement du maillage");
        if(!indices)verifierHR(gpu->CreateShaderResourceView(t.tampon.Get(),nullptr,&t.vue),"Lecture du maillage");
        return t;
    }
    template<class T> TableauGPU charger(const std::vector<T>& t,bool indices=false){return charger(t.data(),t.size(),indices);}
    template<class T> void actualiser(TableauGPU& t,const T* p,UINT n){
        if(!n)return;
        if(n>t.n){
            // Amortir les nouveaux records de densité sans recréer les deux
            // objets Direct3D pour chaque instance supplémentaire.
            UINT capacite=std::max({n,128u,t.n+t.n/2});
            t={};t.n=capacite;
            D3D11_BUFFER_DESC d{};d.ByteWidth=UINT(sizeof(T)*t.n);d.Usage=D3D11_USAGE_DYNAMIC;
            d.CPUAccessFlags=D3D11_CPU_ACCESS_WRITE;
            d.BindFlags=D3D11_BIND_SHADER_RESOURCE;d.MiscFlags=D3D11_RESOURCE_MISC_BUFFER_STRUCTURED;d.StructureByteStride=sizeof(T);
            verifierHR(gpu->CreateBuffer(&d,nullptr,&t.tampon),"Instances");
            verifierHR(gpu->CreateShaderResourceView(t.tampon.Get(),nullptr,&t.vue),"Vue des instances");
        }
        // Le même tampon sert à plusieurs vues d'une image encore en file.
        // L'écriture avec abandon donne au pilote une zone neuve sans copie
        // différée : les dessins déjà soumis gardent leurs instances.
        D3D11_MAPPED_SUBRESOURCE zone{};
        verifierHR(ctx->Map(t.tampon.Get(),0,D3D11_MAP_WRITE_DISCARD,0,&zone),"Actualisation des instances");
        std::memcpy(zone.pData,p,size_t(n)*sizeof(T));
        ctx->Unmap(t.tampon.Get(),0);
    }
    void sommet(UINT slot,const TableauGPU& t){ctx->VSSetShaderResources(slot,1,t.vue.GetAddressOf());}
    void index(const TableauGPU& t){ctx->IASetIndexBuffer(t.tampon.Get(),DXGI_FORMAT_R32_UINT,0);}
    Surface cible(UINT w,UINT h,UINT aa=1,bool z=false,DXGI_FORMAT ton=format,UINT niveaux=1){
        Surface s;s.w=w;s.h=h;s.aa=aa;
        D3D11_TEXTURE2D_DESC d{};d.Width=w;d.Height=h;d.SampleDesc.Count=aa;
        d.ArraySize=1;d.MipLevels=niveaux;d.Format=z?DXGI_FORMAT_R32_TYPELESS:ton;
        if(niveaux>1)d.MiscFlags=D3D11_RESOURCE_MISC_GENERATE_MIPS;
        d.BindFlags=(z?D3D11_BIND_DEPTH_STENCIL:D3D11_BIND_RENDER_TARGET)|D3D11_BIND_SHADER_RESOURCE;
        verifierHR(gpu->CreateTexture2D(&d,nullptr,&s.texture),"Texture de rendu");
        D3D11_SHADER_RESOURCE_VIEW_DESC vue{};
        vue.Format=z?DXGI_FORMAT_R32_FLOAT:d.Format;
        vue.ViewDimension=aa>1?D3D11_SRV_DIMENSION_TEXTURE2DMS:D3D11_SRV_DIMENSION_TEXTURE2D;
        if(aa==1)vue.Texture2D.MipLevels=niveaux;
        verifierHR(gpu->CreateShaderResourceView(s.texture.Get(),&vue,&s.vue),"Échantillonnage");
        if(z){
            D3D11_DEPTH_STENCIL_VIEW_DESC p{};p.Format=DXGI_FORMAT_D32_FLOAT;
            p.ViewDimension=aa>1?D3D11_DSV_DIMENSION_TEXTURE2DMS:D3D11_DSV_DIMENSION_TEXTURE2D;
            verifierHR(gpu->CreateDepthStencilView(s.texture.Get(),&p,&s.z),"Profondeur de la scène");
        }else verifierHR(gpu->CreateRenderTargetView(s.texture.Get(),nullptr,&s.couleur),"Couleur de la scène");
        return s;
    }
    template<class Remplir> Surface atlas(UINT cote,UINT couches,Remplir remplir){
        Surface s;s.w=s.h=cote;
        D3D11_TEXTURE2D_DESC d{};d.Width=d.Height=cote;d.SampleDesc.Count=1;d.ArraySize=couches;
        d.Format=DXGI_FORMAT_R8G8B8A8_UNORM;d.BindFlags=D3D11_BIND_SHADER_RESOURCE|D3D11_BIND_RENDER_TARGET;
        d.MiscFlags=D3D11_RESOURCE_MISC_GENERATE_MIPS;
        verifierHR(gpu->CreateTexture2D(&d,nullptr,&s.texture),"Atlas");s.texture->GetDesc(&d);
        verifierHR(gpu->CreateShaderResourceView(s.texture.Get(),nullptr,&s.vue),"Lecture de l’atlas");
        std::vector<uint32_t> pixels(cote*cote);
        for(UINT i=0;i<couches;++i){
            remplir(pixels,i);
            ctx->UpdateSubresource(s.texture.Get(),i*d.MipLevels,nullptr,pixels.data(),4*cote,0);
        }
        ctx->GenerateMips(s.vue.Get());return s;
    }
    void texture(UINT i,const Surface& s){ctx->PSSetShaderResources(i,1,s.vue.GetAddressOf());}
    void textureSommet(UINT i,const Surface& s){ctx->VSSetShaderResources(i,1,s.vue.GetAddressOf());}
    void vider(){
        ID3D11ShaderResourceView* rien[7]={};ctx->PSSetShaderResources(0,7,rien);
        ctx->OMSetRenderTargets(0,nullptr,nullptr);
    }
    void cible(const Surface& s,const Surface* z=nullptr,bool ombre=false,UINT debut=0){
        vider();
        ctx->OMSetRenderTargets(s.couleur?1:0,s.couleur.GetAddressOf(),z?z->z.Get():nullptr);
        if(z)ctx->ClearDepthStencilView(z->z.Get(),D3D11_CLEAR_DEPTH,ombre?1.f:0.f,0);
        // Le reflet peut ignorer les lignes au-dessus du bitume. Rétablir
        // le rectangle entier à chaque autre passe, y compris les glaces.
        D3D11_RECT rectangle{0,LONG(debut),LONG(s.w),LONG(s.h)};
        ctx->RSSetScissorRects(1,&rectangle);
        D3D11_VIEWPORT v{0,0,float(s.w),float(s.h),0,1};ctx->RSSetViewports(1,&v);lot();
    }
    void passe(std::string_view vertex,std::string_view pixel,int prof=0,int alpha=0,int faces=0){
        ctx->VSSetShader(vs.find(vertex)->second.Get(),nullptr,0);
        ctx->PSSetShader(pixel.empty()?nullptr:ps.find(pixel)->second.Get(),nullptr,0);
        ctx->OMSetDepthStencilState(profondeur[prof].Get(),0);
        ctx->RSSetState(raster[faces].Get());ctx->OMSetBlendState(melange[alpha].Get(),nullptr,~0u);
    }
    void capturer(const fs::path& chemin);
};
}
