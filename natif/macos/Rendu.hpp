#pragma once
#import <Metal/Metal.h>
#include "Canopee.hpp"
#include "Monde.hpp"
#include "Definition.hpp"
#include <atomic>
#include <memory>
#include "route/Portiques.hpp"
#include "Decor.hpp"
#include "Bati.hpp"
#include "Pilotage.hpp"
#include <string_view>

namespace bitume {
using Texture=id<MTLTexture>;
using Tampon=id<MTLBuffer>;
using Programme=id<MTLRenderPipelineState>;
using Profondeur=id<MTLDepthStencilState>;
using Passe=id<MTLRenderCommandEncoder>;
using Commande=id<MTLCommandBuffer>;
constexpr MTLPixelFormat format=MTLPixelFormatBGRA8Unorm, profondeur=MTLPixelFormatDepth32Float;
struct Vue {
    V4 oeil,axe,droit,haut,soleil,gazon,cimes,temps;
    V4 centre,ombreX,ombreY,climat;
    V4 effets{},ambiance{},distances{},pluieOptions{};
    V4 matieres[47]{};
    V4 decalage{};
};
// Plans homogènes de la projection Metal, recalculés pour chaque objectif.
// La marge de 1 m du rayon de semis englobe aussi la pointe inclinée.
struct Champ {
    V oeil;
    std::array<V,5> plans;
    explicit Champ(const Vue& v):oeil(v.oeil.xyz){
        V a=v.axe.xyz,x=v.droit.xyz*v.droit.w,y=v.haut.xyz*v.haut.w;
        plans={simd_normalize(a),simd_normalize(a+x),simd_normalize(a-x),
               simd_normalize(a+y),simd_normalize(a-y)};
    }
    void limiterHaut(const Vue& v,NSUInteger y,NSUInteger hauteur){
        // Dans projet(), w vaut la profondeur le long de l’axe, avant
        // transformation de z. Garder deux lignes pour les arrondis.
        if(y<=2||y>=hauteur)return;
        float plafond=1.f-2.f*float(y-2)/float(hauteur)-v.decalage.y;
        plans[4]=simd_normalize(plafond*v.axe.xyz-v.haut.w*v.haut.xyz);
    }
    bool contient(V p,float rayon)const{
        for(auto n:plans)if(simd_dot(p-oeil,n)<-rayon)return false;
        return true;
    }
};
static_assert(sizeof(Vue)==64*sizeof(V4));
struct Objet {V4 p,a,d,h,pilote,livree;std::array<float,4> debattement{};};
static_assert(sizeof(Objet)==7*sizeof(V4));
struct Modele {
    Tampon t,indices;
    NSUInteger n,opaques;
    Tampon contour,triangles;
    MTLIndexType typeContour=MTLIndexTypeUInt32,type=MTLIndexTypeUInt32;
    NSUInteger pas=4;
    // Le gant droit porte son marquage (groupe 5,5) et peut quitter la jante.
    bool geste=false;
};
struct Carte { Texture image;V4 rect; };
inline Cadre orientation(const Circuit& c,const Pilote& p){
    auto r=repere(positionPiste(c,p.s),axe(positionPiste(c,p.s+.65f))-axe(positionPiste(c,p.s-.65f)));
    r.p+=p.d*r.d;
    r.a=r.a*cosf(p.lacet)+r.d*sinf(p.lacet);
    r.d=simd_cross(r.a,r.h);
    r.p.y+=p.hauteur;
    r.a=r.a*cosf(p.tangage)+r.h*sinf(p.tangage);
    r.h=simd_cross(r.d,r.a);
    r.d=r.d*cosf(p.roulis)-r.h*sinf(p.roulis);
    r.h=simd_cross(r.d,r.a);
    return r;
}
// Le ruban servant au classement traverse le vide. L’ombre de contact
// et les traces, elles, se posent sur la chaussée qui passe en dessous.
inline Cadre solVoiture(const Circuit& c,const Pilote& p){
    Pilote pied=p;pied.hauteur=pied.roulis=pied.tangage=0;
    auto sol=orientation(c,pied);
    if(c.dansOuverture(p.s)){
        sol.p.y=c.solBas;
        sol.h=V{0,1,0};
        sol.a=simd_normalize(V{sol.a.x,0,sol.a.z});
        sol.d=simd_cross(sol.a,sol.h);
    }
    return sol;
}
inline std::string erreur(NSError* e){return e?std::string(e.localizedDescription.UTF8String):"Erreur Metal";}
}
#include "Traces.hpp"
#include "Feux.hpp"
#include "Scene.hpp"
#include "Feuilles.hpp"
#include "Rayons.hpp"
#include "Visiere.hpp"
#include "Ombrage.hpp"
#include "MasqueReflet.hpp"
#include "Reflet.hpp"
namespace bitume {
// L'ordre de Monde est celui du dessin. Un même lot peut alimenter
// plusieurs passes. Les indices d'origine départagent aussi les arbres
// à même profondeur. Aucun pointeur ne survit à un changement de fenêtre.
class LotsRendu {
    std::vector<Lot> source;
public:
    struct Parcelle {
        V4 sphere;
        size_t prairie,brins;
    };
    std::vector<size_t> sol,ouvrages,arbres;
    std::vector<Parcelle> herbe;
    LotsRendu()=default;
    explicit LotsRendu(std::vector<Lot> donnees):source(std::move(donnees)){
        // Les parcelles FERRO sont les plus nombreuses. Lire leur sphère
        // et leurs instances de suite, sans parcourir le reste de chaque Lot.
        herbe.reserve(source.size());
        for(size_t i=0;i<source.size();++i){
            const auto& l=source[i];
            if(l.nb)sol.push_back(i);
            if(l.solides&&l.solides!=SIZE_MAX)ouvrages.push_back(i);
            if(l.feuilles)arbres.push_back(i);
            if(l.brins)herbe.push_back({vec(l.centre,l.rayonHerbe),l.prairie,l.brins});
        }
    }
    const Lot& operator[](size_t i)const{return source[i];}
    const std::vector<Lot>& liste()const{return source;}
};
// Archive compressée personnages.btd : uint32 'BPER', 1, F, sommets, indices,
// F×(premier indice, nombre), sommets de 20 octets, puis indices uint32.
struct Personnages {
    Tampon sommets=nil,indices=nil;
    std::array<LotScene,SceneAnimee::maxFormes> formes{};
    size_t nbFormes=0;
    uint32_t nbIndices=0;
    void charger(id<MTLDevice> gpu,const fs::path& nom){
        sommets=nil;indices=nil;formes={};nbFormes=0;nbIndices=0;
        if(!fs::exists(nom))return;
        @autoreleasepool {
            NSError* e=nil;
            auto f=[NSData dataWithContentsOfFile:@(nom.c_str()) options:NSDataReadingMappedIfSafe error:&e];
            auto brut=[f decompressedDataUsingAlgorithm:NSDataCompressionAlgorithmZlib error:&e];
            verifier(brut&&brut.length>=20,"Personnages illisibles "+nom.string());
            struct Entete {uint32_t cle,version,formes,sommets,indices;} h{};
            std::memcpy(&h,brut.bytes,sizeof h);
            verifier(h.cle==0x42504552u&&h.version==1u,"Archive personnages incompatible "+nom.string());
            verifier(h.formes>0&&h.formes<=SceneAnimee::maxFormes&&h.sommets>0&&h.indices>0&&h.indices%3==0,
                     "En-tête personnages invalide");
            const uint64_t attendu=20ull+8ull*h.formes+20ull*h.sommets+4ull*h.indices;
            verifier(attendu==brut.length,"Longueur personnages incorrecte");
            const auto* p=static_cast<const uint8_t*>(brut.bytes)+20;
            for(uint32_t k=0;k<h.formes;++k){
                uint32_t plage[2];
                std::memcpy(plage,p+8ul*k,sizeof plage);
                verifier(plage[1]%3==0&&uint64_t(plage[0])+plage[1]<=h.indices,"Plage personnages invalide");
                formes[k]={plage[0],plage[1]};
            }
            p+=8ul*h.formes;
            const auto* som=p;
            p+=20ul*h.sommets;
            const auto* tri=p;
            for(size_t j=0;j<h.indices;++j){
                uint32_t idx;
                std::memcpy(&idx,tri+4ul*j,sizeof idx);
                verifier(idx<h.sommets,"Indice personnages hors maillage");
            }
            sommets=[gpu newBufferWithBytes:som length:20ul*h.sommets options:MTLResourceStorageModeShared];
            indices=[gpu newBufferWithBytes:tri length:4ul*h.indices options:MTLResourceStorageModeShared];
            verifier(sommets!=nil&&indices!=nil,"Allocation personnages impossible");
            nbFormes=h.formes;nbIndices=h.indices;
        }
    }
};
struct Rendu {
    Traces traces;
    Gerbes gerbes;
    std::array<Feuilles,4> feuillesMortes; // une fenêtre par joueur
    Feux feux;
    Personnages personnages;
    const SceneAnimee* sceneAnimee=nullptr;
    unsigned imagePiecesCopiee=UINT32_MAX;
    uint32_t tramePiecesCopiee=UINT32_MAX;
    std::array<Tampon,3> tamponsGerbes{},tamponsFeux{},tamponsFeuilles{},tamponsPieces{},tamponsGrains{};
    bool masquerVoiture=false;
    id<MTLDevice> gpu;
    id<MTLCommandQueue> file;
    id<MTLLibrary> lib;
    Programme ciel,route,arbres,herbe,autoOpaque,verre,contact,pluie,hud;
    Programme embruns,limbe,empreinte,visiere,flammes,flammesSimples,incendie,incendieSimple;
    std::array<V4,4> embouchures{};
    Programme decorPrincipal,decorSimple,decorOmbres,animal,animalSimple;
    // Bâti de Marseille : sa propre archive, ses sommets et ses fiches.
    Programme batiPrincipal,batiSimple,batiOmbres;
    Bati bati;
    Tampon batiSommets,batiIndices,batiFiches;
    // Triangles et lots du bâti soumis à la dernière image, par vue.
    struct ChargeBati {uint32_t triangles[5]{},lots[5]{};} chargeBati;
    fs::path ressourcesDecor;
    Decor formes,decor;
    std::array<Decor,4> fetes; // décors de fête, une archive par saison
    LimiteReflet limiteReflet;
    Ombrage ombrage;
    MasqueReflet masque;
#ifdef BITUME_TEST_REFLET
    bool refletEntier=false,ombresInitiales=false;
    NSUInteger hautIgnore=0;
    size_t ombresEcartees=0;
#else
    static constexpr bool refletEntier=false,ombresInitiales=false;
#endif
    std::vector<std::pair<float,size_t>> ordreArbres;
    std::vector<std::pair<float,unsigned>> ordrePlantes;
    Programme herbeMiroir,routeArriere,ouvrageOmbre,cielMiroir,arbresMiroir,autoMiroir,masqueMiroir,arbresOmbre,autoOmbre;
    Profondeur test,ecrire,ecrireOmbre,toujours;
    Texture couleur,z,reflet,refletZ,ombre,bruit,foret,gauche,droite,arriereZ;
    Texture grainMateriau;
    std::array<id<MTLSamplerState>,5> filtres{},repetition{};
    int materiaux=2,vegetation=2,anisotropie=4;
    Modele voiture,cockpit,compacte,familiale;
    int joueur=0,livree=0,saison=2,moment=1,vent=0;
    int detailRetro=2,detailReflets=2,detailPluie=2;
    float fov=65,secousses=1,orbite=0;
    // Démonstration : caméra posée au bord de la piste, et voiture filmée.
    // Cette dernière prend le premier rang du dessin avec ses couleurs.
    PosteCamera poste;
    int sujet=-1;
    Pilote fantome{};
    bool avecFantome=false;
    // En écran partagé, élargir le champ d’ombre de 17 m de chaque
    // côté, à pas de texel inchangé. Le fondu reste propre à chaque vue.
    V4 centreOmbre{},soleilOmbre{};
    bool partageOmbre=false,ombrePrete=false;
    void qualite(int ombres,int retro,int reflets,int pluie,bool partage){
        partageOmbre=partage;
        int cote=(partage?1280:1024)*(ombres+1);
        if(ombre.width!=NSUInteger(cote))ombre=cible(profondeur,cote,cote,1);
        if(detailRetro!=retro||detailReflets!=reflets)largeur=0;
        detailRetro=retro;detailReflets=reflets;detailPluie=pluie;
    }
    Tampon sol,bosquet,facesPlante,gazon,pigmentsHerbe;
    LotsRendu lots;
    V4 teinteSol,teinteArbre;
    V soleil,matin;
    int largeur=0,hauteur=0;

    Programme programme(NSString* v,NSString* f,int msaa=4,int alpha=0,bool ombres=false,bool final=false){
        auto p=[MTLRenderPipelineDescriptor new];
        p.vertexFunction=[lib newFunctionWithName:v];
        if(f)p.fragmentFunction=[lib newFunctionWithName:f];
        p.rasterSampleCount=msaa;if(!final)p.depthAttachmentPixelFormat=profondeur;
        if(!ombres){
            auto c=p.colorAttachments[0];c.pixelFormat=format;
            if(alpha==1||alpha==2){
                c.blendingEnabled=YES;
                c.sourceRGBBlendFactor=alpha==1?MTLBlendFactorSourceAlpha:MTLBlendFactorOne;
                c.destinationRGBBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
                c.sourceAlphaBlendFactor=MTLBlendFactorOne;
                c.destinationAlphaBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
            }
            if(alpha==3&&msaa>1)p.alphaToCoverageEnabled=YES;
        }
        NSError* e=nil;
        auto r=[gpu newRenderPipelineStateWithDescriptor:p error:&e];
        verifier(r!=nil,erreur(e));
        return r;
    }
    template<typename T> Tampon charger(const std::vector<T>& tab){
        if(tab.empty())return nil;
        auto b=[gpu newBufferWithBytes:tab.data() length:tab.size()*sizeof(T) options:MTLResourceStorageModeShared];
        verifier(b!=nil,"Mémoire insuffisante pour la scène");
        return b;
    }
    Modele modele(const fs::path& nom){
        auto data=flux<Sommet>(nom);
        auto it=std::find_if(data.begin(),data.end(),[](Sommet s){return s.a<.99999f;});
        size_t k=it-data.begin();
        verifier(k%3==0&&data.size()%3==0,"Triangle incomplet");
        // Les douze concurrents utilisent la même géométrie complète.
        // Dédupliquer strictement les 48 octets de chaque sommet, sans
        // confondre les coutures, les normales ni les groupes animés.
        // Les vues pointent sur data, immuable jusqu'à la fin de la méthode.
        std::unordered_map<std::string_view,uint32_t> correspondance;
        std::vector<Sommet> sommets;
        std::vector<uint32_t> indices;
        correspondance.reserve(data.size()/3);
        sommets.reserve(data.size()/3);indices.reserve(data.size());
        for(const auto& v:data){
            std::string_view cle(reinterpret_cast<const char*>(&v),sizeof(v));
            auto [it,nouveau]=correspondance.try_emplace(cle,uint32_t(sommets.size()));
            if(nouveau)sommets.push_back(v);
            indices.push_back(it->second);
        }
        Modele m{charger(sommets),nil,indices.size(),k,nil,nil};
        m.geste=std::any_of(data.begin(),data.end(),[](const Sommet& v){return v.groupe==5.5f;});
        if(sommets.size()<=65536&&k%2==0){
            // Le début du verre doit aussi être aligné sur quatre octets.
            m.indices=charger(std::vector<uint16_t>(indices.begin(),indices.end()));
            m.type=MTLIndexTypeUInt16;m.pas=2;
        }else m.indices=charger(indices);
        if(nom.filename()=="cockpit.bin"||!k)return m;
        // Dans la passe de profondeur, seuls la position et le groupe
        // d’animation comptent. Conserver exactement l’ordre des triangles
        // opaques et les flottants d’origine, y compris les articulations.
        correspondance.clear();
        std::vector<V4> points;
        points.reserve(sommets.size());
        for(size_t i=0;i<k;++i){
            const auto& v=data[i];
            V4 q={v.x,v.y,v.z,v.groupe};
            std::string_view cle(reinterpret_cast<const char*>(&q),sizeof(q));
            auto it=correspondance.find(cle);
            if(it!=correspondance.end()){indices[i]=it->second;continue;}
            indices[i]=uint32_t(points.size());points.push_back(q);
            correspondance.emplace(std::string_view(reinterpret_cast<const char*>(&points.back()),sizeof(q)),indices[i]);
        }
        m.contour=charger(points);
        if(points.size()<=65536){
            std::vector<uint16_t> courts(indices.begin(),indices.begin()+k);
            m.triangles=charger(courts);m.typeContour=MTLIndexTypeUInt16;
        }else{indices.resize(k);m.triangles=charger(indices);}
        return m;
    }
    Texture cible(MTLPixelFormat f,int w,int h,int echantillons,bool temporaire=false,int niveaux=1) {
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:f width:w height:h mipmapped:NO];
        if(echantillons>1){d.textureType=MTLTextureType2DMultisample;d.sampleCount=echantillons;}
        d.mipmapLevelCount=niveaux;
        d.usage=MTLTextureUsageRenderTarget|(temporaire?0:MTLTextureUsageShaderRead);
        d.storageMode=temporaire?MTLStorageModeMemoryless:MTLStorageModePrivate;
        auto t=[gpu newTextureWithDescriptor:d];verifier(t!=nil,"Cible Metal indisponible");
        return t;
    }
    Texture motif(const std::vector<uint32_t>& image,int largeur){
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm width:largeur height:largeur mipmapped:YES];
        d.usage=MTLTextureUsageShaderRead;
        // Les atlas restent en lecture seule après leur transfert. La copie
        // et les mipmaps passent sur la file du dessin, dans cet ordre. Le
        // buffer de transfert est retenu par Metal jusqu'à la fin de la copie.
        d.storageMode=MTLStorageModePrivate;
        auto t=[gpu newTextureWithDescriptor:d];
        verifier(t!=nil,"Motif Metal indisponible");
        auto transfert=[gpu newBufferWithBytes:image.data() length:image.size()*sizeof(uint32_t)
                                     options:MTLResourceStorageModeShared|MTLResourceCPUCacheModeWriteCombined];
        verifier(transfert!=nil,"Transfert de motif Metal indisponible");
        auto commande=[file commandBuffer];
        auto b=[commande blitCommandEncoder];
        [b copyFromBuffer:transfert sourceOffset:0 sourceBytesPerRow:4*largeur
             sourceBytesPerImage:0 sourceSize:MTLSizeMake(largeur,largeur,1)
             toTexture:t destinationSlice:0 destinationLevel:0 destinationOrigin:MTLOriginMake(0,0,0)];
        [b generateMipmapsForTexture:t];
        [b optimizeContentsForGPUAccess:t];
        [b endEncoding];[commande commit];
        return t;
    }
    Texture chargerBois(int cote){
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm
            width:cote height:cote mipmapped:YES];
        d.textureType=MTLTextureType2DArray;d.arrayLength=essences.size();
        d.usage=MTLTextureUsageShaderRead;d.storageMode=MTLStorageModePrivate;
        auto atlas=[gpu newTextureWithDescriptor:d];
        verifier(atlas!=nil,"Texture des essences indisponible");
        // Le tampon partagé reçoit directement les pixels de la ramure.
        // La file libère chaque transfert dès sa copie, avant le changement de vue.
        for(size_t i=0;i<essences.size();++i){
            @autoreleasepool {
                auto pixels=[gpu newBufferWithLength:4*cote*cote options:MTLResourceStorageModeShared];
                verifier(pixels!=nil,"Transfert de feuillage indisponible");
                Botanique::dessiner(static_cast<uint32_t*>(pixels.contents),cote,i);
                auto cmd=[file commandBuffer];auto b=[cmd blitCommandEncoder];
                [b copyFromBuffer:pixels sourceOffset:0 sourceBytesPerRow:4*cote
                     sourceBytesPerImage:0 sourceSize:MTLSizeMake(cote,cote,1)
                     toTexture:atlas destinationSlice:i destinationLevel:0 destinationOrigin:MTLOriginMake(0,0,0)];
                if(i+1==essences.size()){
                    [b generateMipmapsForTexture:atlas];
                    [b optimizeContentsForGPUAccess:atlas];
                }
                [b endEncoding];[cmd commit];
            }
        }
        return atlas;
    }
    void textures(){
        // Un seul tableau pour toutes les essences, y compris les routes mixtes.
        int cote=512<<vegetation;
        if(!foret||foret.width!=NSUInteger(cote))foret=chargerBois(cote);
        int taille=image.tailleSource(256<<materiaux,gpu.recommendedMaxWorkingSetSize,cote);
        if(!grainMateriau||grainMateriau.width!=NSUInteger(taille)){
            std::vector<uint32_t> fibres(taille*taille);
            Hasard rand{26765};
            for(auto& q:fibres){rand();q=rand.e;}
            grainMateriau=motif(fibres,taille);
        }
    }
#include "Composition.hpp"
    void programmes(int n){
        if(echantillons==n)return;
        largeur=0;echantillons=n;
        ciel=programme(@"fond",@"ciel",n);route=programme(@"piste",@"sol",n);
        arbres=programme(@"arbre",@"feuilles",n,3);
        herbe=programme(@"herbe",@"brin",n);autoOpaque=programme(@"voiture",@"matiere",n);
        verre=programme(@"voiture",@"matiere",n,1);
        contact=programme(@"contact",@"tache",n,1);pluie=programme(@"averse",@"goutte",n,1);
        visiere=programme(@"visiere",@"menisque",n,1);
        empreinte=programme(@"empreinte",@"caoutchouc",n,1);
        embruns=programme(@"gerbe",@"embruns",n,1);
        limbe=programme(@"feuilleMorte",@"limbe",n,1);
        incendie=programme(@"brasier",@"incendie",n,2);
        flammes=programme(@"echappement",@"combustion",n,1);
        hud=programme(@"tableau",@"pixel",n,2);
        animal=programme(@"environnement",@"animal",n);
        decorPrincipal=programme(@"environnement",@"paysage",n);
        batiPrincipal=programme(@"batiment",@"facade",n);
    }
    Rendu(id<MTLDevice> g,const fs::path& dossier):gpu(g) {
        verifier(gpu!=nil&&[gpu supportsTextureSampleCount:4],"Metal MSAA 4× indisponible");
        file=[gpu newCommandQueue];
        facesPlante=charger(indicesPlante());
        for(int i=0;i<5;i++){
            MTLSamplerDescriptor* d=[MTLSamplerDescriptor new];
            d.minFilter=MTLSamplerMinMagFilterLinear;d.magFilter=MTLSamplerMinMagFilterLinear;
            d.mipFilter=MTLSamplerMipFilterLinear;d.maxAnisotropy=1<<i;
            d.sAddressMode=MTLSamplerAddressModeClampToEdge;d.tAddressMode=MTLSamplerAddressModeClampToEdge;
            filtres[i]=[gpu newSamplerStateWithDescriptor:d];
            d.sAddressMode=MTLSamplerAddressModeRepeat;d.tAddressMode=MTLSamplerAddressModeRepeat;
            repetition[i]=[gpu newSamplerStateWithDescriptor:d];
            verifier(repetition[i]&&filtres[i]!=nil,"Filtrage des feuillages indisponible");
        }
        NSError *e=nil;
        NSString* source=[NSString stringWithContentsOfFile:@((dossier/"Piste.metal").c_str()) encoding:NSUTF8StringEncoding error:&e];
        verifier(source!=nil,erreur(e));
        lib=[gpu newLibraryWithSource:source options:nil error:&e];
        verifier(lib!=nil,erreur(e));
        programmes(4);
        vitrine=programme(@"ecranMetal",@"vitrineMetal",1,0,false,true);
        composite=programme(@"ecranMetal",@"compositionMetal",1,0,false,true);
        panneaux=programme(@"tableau",@"pixel",1,2,false,true);
        copie=programme(@"tableau",@"pixel",1,0,false,true);
        herbeMiroir=programme(@"herbe",@"brin",1);
        routeArriere=programme(@"piste",@"sol",1);
        ouvrageOmbre=programme(@"piste",nil,1,0,true);
        cielMiroir=programme(@"fond",@"ciel",1);
        arbresMiroir=programme(@"arbre",@"feuilles",1);
        autoMiroir=programme(@"voiture",@"matiere",1);
        masqueMiroir=programme(@"masqueReflet",nil,1);
        flammesSimples=programme(@"echappement",@"combustion",1,1);
        incendieSimple=programme(@"brasier",@"incendie",1,2);
        const auto sorties=flux<V4>(dossier/"echappements.bin");
        verifier(sorties.size()==embouchures.size(),"Embouchures d’échappement absentes");
        std::copy(sorties.begin(),sorties.end(),embouchures.begin());
        arbresOmbre=programme(@"arbre",@"masque",1,0,true);
        autoOmbre=programme(@"silhouette",nil,1,0,true);
        animalSimple=programme(@"environnement",@"animal",1);
        decorSimple=programme(@"environnement",@"paysage",1);
        decorOmbres=programme(@"environnement",nil,1,0,true);
        batiSimple=programme(@"batiment",@"facade",1);
        batiOmbres=programme(@"batiment",nil,1,0,true);
        ressourcesDecor=dossier;
        formes.charger(gpu,dossier/"formes.btd");
        personnages.charger(gpu,dossier/"personnages.btd");
        auto z=[MTLDepthStencilDescriptor new];
        z.depthCompareFunction=MTLCompareFunctionLessEqual;
        z.depthWriteEnabled=YES;ecrireOmbre=[gpu newDepthStencilStateWithDescriptor:z];
        // Seule la carte orthographique conserve la comparaison usuelle.
        z.depthCompareFunction=MTLCompareFunctionGreaterEqual;
        ecrire=[gpu newDepthStencilStateWithDescriptor:z];
        z.depthWriteEnabled=NO;test=[gpu newDepthStencilStateWithDescriptor:z];
        z.depthCompareFunction=MTLCompareFunctionAlways;toujours=[gpu newDepthStencilStateWithDescriptor:z];
        ombre=cible(profondeur,3072,3072,1);
        std::vector<uint32_t> grain(512*512);
        Hasard rand{1358985};
        for(auto& q:grain){rand();q=rand.e;}
        bruit=motif(grain,512);
        voiture=modele(dossier/"voiture.bin");
        cockpit=modele(dossier/"cockpit.bin");
        compacte=modele(dossier/"compacte.bin");
        familiale=modele(dossier/"break.bin");
        for(auto& b:tamponsGerbes){
            b=[gpu newBufferWithLength:4*Gerbes::maxTotal*sizeof(GrainEau)
                               options:MTLResourceStorageModeShared|MTLResourceCPUCacheModeWriteCombined];
            verifier(b!=nil,"Tampon des gerbes Metal indisponible");
        }
        for(auto& b:tamponsFeuilles){
            b=[gpu newBufferWithLength:4*Feuilles::maxTotal*sizeof(GrainEau)
                               options:MTLResourceStorageModeShared|MTLResourceCPUCacheModeWriteCombined];
            verifier(b!=nil,"Tampon des feuilles Metal indisponible");
        }
        // Une tranche par joueur et par vue : route, reflet et deux glaces.
        for(auto& b:tamponsFeux){
            b=[gpu newBufferWithLength:16*Feux::maxTotal*sizeof(GrainFeu)
                               options:MTLResourceStorageModeShared|MTLResourceCPUCacheModeWriteCombined];
            verifier(b!=nil,"Tampon des feux Metal indisponible");
        }
        for(auto& b:tamponsPieces){
            b=[gpu newBufferWithLength:SceneAnimee::maxPieces*sizeof(PieceScene)
                               options:MTLResourceStorageModeShared|MTLResourceCPUCacheModeWriteCombined];
            verifier(b!=nil,"Tampon des personnages Metal indisponible");
        }
        for(auto& b:tamponsGrains){
            b=[gpu newBufferWithLength:16*SceneAnimee::maxGrains*sizeof(GrainFeu)
                               options:MTLResourceStorageModeShared|MTLResourceCPUCacheModeWriteCombined];
            verifier(b!=nil,"Tampon des grains de scène Metal indisponible");
        }
    }
    // Même archive et mêmes octets que le paquet Windows (Deflate brut).
    void chargerBati(const fs::path& fichier){
        bati={};batiSommets=nil;batiIndices=nil;batiFiches=nil;
        if(!fs::exists(fichier))return;
        @autoreleasepool {
            NSError* e=nil;
            auto f=[NSData dataWithContentsOfFile:@(fichier.c_str()) options:NSDataReadingMappedIfSafe error:&e];
            auto brut=[f decompressedDataUsingAlgorithm:NSDataCompressionAlgorithmZlib error:&e];
            verifier(brut!=nil,"Bâti illisible "+fichier.string());
            bati.decoder(static_cast<const uint8_t*>(brut.bytes),brut.length);
        }
        batiSommets=charger(bati.sommets);batiIndices=charger(bati.indices);batiFiches=charger(bati.immeubles);
    }
    // Coupe franche d'un plan à l'autre : ni l'image précédente ni les
    // glaces de l'autre voiture ne doivent traîner sur la suivante.
    void couper(){
        for(auto& h:historique){h.temps=-1;h.plan=-1;}
        for(auto& g:glaces)g.temps=-1;
    }
    void chargerCircuit(const Circuit& c){
        decor={};historique={};glaces={};gerbes.effacer();feux.effacer();
        imagePiecesCopiee=UINT32_MAX;tramePiecesCopiee=UINT32_MAX;
        for(auto& f:feuillesMortes)f.effacer();
        auto fichier=ressourcesDecor/(c.id+".btd");
        if(c.id!="sans-fin"&&fs::exists(fichier))decor.charger(gpu,fichier,formes.nombreIndices);
        for(int s=0;s<4;++s){
            fetes[s]={};
            const auto fete=ressourcesDecor/(c.id+suffixeFete(s));
            if(!decor.nombreIndices||!fs::exists(fete))continue;
            fetes[s].charger(gpu,fete,UINT32_MAX);
            decor.feter(fetes[s]);
        }
        limiteReflet.preparer(decor);
        chargerBati(ressourcesDecor/(c.id+".bati"));
        Monde monde(c,decor.nombreIndices?&decor.abords:nullptr);
        if(c.id=="sans-fin")portiquesRoute(monde,c);
        bati.planter(monde);
        // Un lot par obstacle isolé. Le tronc et son trait de peinture
        // restent à la position physique, même dans les secteurs sans forêt.
        for(const auto& arbre:decor.allee){
            float h=.5f*arbre.p.w;
            V centre=arbre.p.xyz+V{0,h,0};
            float rayon=std::hypot(h,.71f*arbre.p.w*arbre.d.y)+.02f;
            monde.lots.push_back({centre,rayon,0,0,monde.arbres.size(),1,0,0,0,rayon});
            monde.arbres.push_back(arbre);
        }
        decor.abords.arbres=monde.arbres;
        sol=charger(monde.sol);bosquet=charger(monde.arbres);gazon=charger(monde.prairie);
        pigmentsHerbe=charger(monde.pigments);
        lots=LotsRendu(std::move(monde.lots));
        teinteSol=vec(monde.gazon,0);teinteArbre=vec(monde.feuillage,float(monde.climat));
        if(c.biome=="ovale")teinteArbre.w=3.f;
        auto r=orientation(c,Pilote{});
        soleil=simd_normalize(r.a+r.d*.157f+V{0,.214f,0});
        // Ancrer l'azimut du matin au circuit. Le volant et les virages
        // ne doivent pas faire pivoter le soleil et les ombres avec l'auto.
        matin=simd_normalize(soleil-.79f*r.d);
    }
    void dimensions(int w,int h){
        if(w==largeur&&h==hauteur)return;
        largeur=w;hauteur=h;
        historique={};intermediaire=nil;glaces={};
        couleur=echantillons>1?cible(format,w,h,echantillons,true):nil;
        z=cible(profondeur,w,h,echantillons,true);
        scene=nil;profondeurLue=nil;
        int rw=w*(detailReflets+2)/4,rh=h*(detailReflets+2)/4;
        reflet=cible(format,rw,rh,1,false,niveauxReflet);
        refletZ=cible(profondeur,rw,rh,1,true);
        // Une glace fait environ 8 % de la largeur projetée. Suréchantillonner
        // le verre indépendamment du framebuffer et conserver les deux vues.
        int gw=std::max(384,(w+8)/9)*(detailRetro+2)/4,gh=(gw*56+92)/93;
        gauche=nil;droite=nil;
        arriereZ=cible(profondeur,gw,gh,1,true);
    }
    Vue camera(const Cadre& r,float temps,float pluie,int vue,float vitesse){
        V p=r.p,a=r.a,h=r.h;
        float angle=.64f;
        if(vue==0){
            p+=-.61f*r.a+.779f*r.h;
            a=simd_normalize(a-.02245f*h-.003044f*r.d);angle=std::tan(fov*.0087266463f);
            float vibration=secousses*std::min(1.f,std::abs(vitesse)/70.f);
            p+=r.h*(.0011f*vibration*(sinf(temps*64)+.5f*sinf(temps*119)));
        }else if(vue==1){
            p+=-6.75f*r.a+2.36f*r.h;
            a=simd_normalize(r.a-.183f*r.h);angle=.766f;
        }else if(vue==3){
            p+=r.a*1.72f+r.h*.5f;a=simd_normalize(r.a-.047f*r.h);angle=.88f;
        }else if(vue==4){
            p+=-1.42f*r.a+1.36f*r.h;a=simd_normalize(r.a-.198f*r.h);angle=.786f;
        }else if(vue==5){
            if(sujet>=0){
                p+=-9.2f*r.a+2.65f*r.h;a=simd_normalize(r.a-.166f*r.h);
            }else{
                p+=-10.2f*r.a+4.9f*r.h;a=simd_normalize(r.a-.291f*r.h);
            }
            angle=.74f;
        }else if(vue==6){
            p+=-2.05f*r.a+1.18f*r.h;a=simd_normalize(-r.a-.12f*r.h);angle=.85f;
        }else if(vue==7){
            p+=r.a*7.f+r.d*6.9f+r.h*2.7f;a=simd_normalize(r.p+r.h*.64f-p);angle=.38f;
        }else if(vue==8){
            p=poste.oeil;a=simd_normalize(poste.cible-p);h={0,1,0};angle=poste.angle;
        }else{
            V avant=cosf(orbite)*r.a+sinf(orbite)*r.d,cote=cosf(orbite)*r.d-sinf(orbite)*r.a;
            p+=6.48f*avant+3.46f*cote+.92f*r.h;
            a=simd_normalize(r.p+.756f*r.h+.84f*cote-p);angle=.458f;
        }
        V d=simd_normalize(simd_cross(a,h));h=simd_cross(d,a);
        // En présentation, le contre-jour vient de la droite du capot.
        // Le même soleil éclaire les ombres, la carrosserie et sa réflexion.
        V lumiere=vue==2?simd_normalize(-r.a-.92f*r.d+V{0,.23f,0}):soleil;
        float cycle=cosf(temps*.017453293f);
        float jour=moment==3?0.f:moment==4?std::clamp(.65f+cycle,0.f,1.f):1.f;
        float elevation=moment==2?.92f:moment==4?.15f+.73f*std::abs(cycle):moment==3?.55f:.214f;
        if(vue==2&&moment<=1)elevation=.18f;
        if(moment==0)lumiere=vue==2?simd_normalize(lumiere-.79f*r.d):matin;
        lumiere=simd_normalize(V{lumiere.x,elevation,lumiere.z});
        if(vue==0&&hauteur*2<largeur)angle*=std::min(1.65f,float(largeur)/(2*hauteur));
        V ex=simd_normalize(simd_cross(-lumiere,V{0,1,0})),ey=simd_cross(ex,-lumiere);
        V cible=r.p+r.a*(vue==2||vue==8?0.f:32.f);
        // Accrocher la grille d'ombre au monde pour immobiliser les pénombres.
        float pas=(partageOmbre?170.f:136.f)/float(ombre.width);
        cible-=ex*std::remainder(simd_dot(ex,cible),pas)+ey*std::remainder(simd_dot(ey,cible),pas);
        return {vec(p,0),vec(a,vue>=6?0.f:vitesse),vec(d,1.f/angle),vec(h,float(largeur)/(hauteur*angle)),
                vec(lumiere,0),teinteSol,teinteArbre,V4{float(largeur),float(hauteur),temps,pluie},
                vec(cible,0),vec(ex/68.f,0),vec(ey/68.f,0),V4{jour,vent==0?1.f:float(vent-1),float(saison),elevation}};
    }
    void dessiner(Commande cmd,Texture sortie,const Circuit& c,const Course& course,
                  int plan,float temps,float meteo,const std::vector<Carte>& cartes){
        const int W=sortie.width,H=sortie.height;
        const int limite=profil.definition==1?720:profil.definition==2?1080:profil.definition==3?1440:H;
        const float facteur=std::min(1.f,float(limite)/H)*echelle;
        dimensions(std::max(1,int(roundf(W*facteur))),std::max(1,int(roundf(H*facteur))));
        bool taa=profil.aa==3,ssr=meteo>0&&profil.route==2;
        bool contrejour=plan==2&&profil.halo&&profil.penombre&&moment!=3;
        bool composerImage=taa||ssr||contrejour||largeur!=W||hauteur!=H;
        if(composerImage&&!scene)scene=cible(format,largeur,hauteur,1);
        if((taa||ssr||contrejour)&&!profondeurLue)profondeurLue=cible(profondeur,largeur,hauteur,1);
        Texture destination=composerImage?scene:sortie;
        textures();
        auto r=orientation(c,course.pilotes[0]);
        auto vue=camera(r,temps,meteo,plan,course.pilotes[0].vitesse);
        parametrer(vue,taa);
        vue.decalage.z=course.pilotes[0].s; // repère du voile de soleil dans la visière
        vue.decalage.w=plan!=2&&sceneAnimee?sceneAnimee->grele():0.f;
        if(vue.cimes.w!=1.f&&vue.cimes.w!=2.f){
            if(saison==0){vue.cimes.xyz=V{.18,.305,.068};vue.gazon.xyz=V{.151,.213,.044};}
            if(saison==1){vue.cimes.xyz=V{.083,.169,.034};vue.gazon.xyz=V{.134,.167,.038};}
            if(saison==3&&vue.cimes.w!=3.f){vue.cimes.xyz=V{.32,.36,.33};vue.gazon.xyz=V{.605,.638,.682};}
        }
        vue.gazon.w=decor.abords.dehors(plan==8?poste.s:course.pilotes[0].s);
        std::array<Objet,12> objets,contacts;
        constexpr V couleurs[]={{.8,.008,.01},{.035,.152,.59},{.091,.39,.2},{.93,.44,.015},
                              {.33,.048,.31},{.75,.78,.785},{.96,.21,.03},{.12,.13,.15},
                              {.43,.008,.037},{.18,.34,.61},{.68,.735,.11},{.078,.36,.33}};
        int nombre=plan==2?1:course.participants;
        const int vu=sujet<0?joueur:sujet;
        for(int i=0;i<nombre;i++){
            const auto& p=course.pilotes[i];auto f=orientation(c,p);
            int identite=i==0?vu:i==vu?0:i;
            int couleur=identite==0?livree:identite==livree?0:identite;
            // La quatrième composante de l'axe porte le feu stop de cette voiture,
            // celle du travers l'avancement du passage de rapport (0 hors geste),
            // et celle du haut le masque des roues déposées (bits 0..3) et du pilote sorti (bit 4).
            const float cric=p.civil?0.f:std::clamp(p.cric,0.f,1.f);
            f.p.y+=cric;
            const int masque=p.civil?0:int(p.rouesDeposees&15u)|(p.piloteDehors?16:0);
            objets[i]={vec(f.p,p.gomme<0?(meteo>0?2:0):p.gomme),vec(f.a,p.feuStop?1.f:0.f),
                       vec(f.d,cockpit.geste&&p.passage<1.f?p.passage:0.f),vec(f.h,float(masque)),
                       V4{p.rotation,p.braquage,p.volant,p.regime},p.epave?V4{.013f,.011f,.010f,-1}:vec(couleurs[couleur],couleur?1:0),p.debattement};
            const auto bas=solVoiture(c,p);
            const float hauteur=f.p.y-bas.p.y;
            // Une route au-dessus du châssis ne peut recevoir son ombre.
            contacts[i]={vec(bas.p,hauteur<-.15f?20.f:std::max(0.f,hauteur)),vec(bas.a,0),vec(bas.d,0),vec(bas.h,0),{},{}};
        }
        if(plan==2&&masquerVoiture)nombre=0;
        const bool avecScene=plan!=2&&sceneAnimee!=nullptr;
        const bool avecPerso=avecScene&&personnages.nbIndices&&sceneAnimee->nbPieces;
        Tampon tamponPieces=tamponsPieces[numeroImage%tamponsPieces.size()];
        if(avecPerso&&(imagePiecesCopiee!=numeroImage||tramePiecesCopiee!=sceneAnimee->trame)){
            std::memcpy(tamponPieces.contents,sceneAnimee->pieces.data(),sceneAnimee->nbPieces*sizeof(PieceScene));
            imagePiecesCopiee=numeroImage;tramePiecesCopiee=sceneAnimee->trame;
        }
        decor.faune.peloton(plan==2||!profil.faune?0:nombre,
            [&](int i){return vec(contacts[i].p.xyz,course.pilotes[i].vitesse);},
            [&](int i){return V(contacts[i].a.xyz);});
        bool reutiliser=false;
        if(partageOmbre){
            // Le premier joueur d’un groupe dessine tous les lanceurs
            // d’ombre à portée. Le suivant ne peut réutiliser cette carte
            // que dans la même commande et pour le même soleil.
            bool complet=std::none_of(course.pilotes.begin(),course.pilotes.begin()+nombre,
                                      [](const Pilote& p){return p.absente();});
            reutiliser=ombrePrete&&complet&&simd_equal(soleilOmbre,vue.soleil)&&
                       simd_distance(centreOmbre,vue.centre)<16.f;
            if(!reutiliser){
                centreOmbre=vue.centre;soleilOmbre=vue.soleil;ombrePrete=complet;
            }
            V decalage=centreOmbre.xyz-vue.centre.xyz;
            vue.ombreX.w=simd_dot(decalage,vue.ombreX.xyz);
            vue.ombreY.w=simd_dot(decalage,vue.ombreY.xyz);
            vue.centre=centreOmbre;vue.centre.w=1.25f;
            vue.ombreX.xyz*=.8f;vue.ombreY.xyz*=.8f;
        }
        // Une seule définition pour la vue, les reflets et les objets visibles.
        auto& paire=glaces[joueur];
        if(plan==0&&profil.glaces){
            if(!paire.gauche){
                paire.gauche=cible(format,int(arriereZ.width),int(arriereZ.height),1);
                paire.droite=cible(format,int(arriereZ.width),int(arriereZ.height),1);
            }
            gauche=paire.gauche;droite=paire.droite;
        }
        const float periode=profil.glaces==1?1.f/15:1.f/30;
        float& derniereGlace=paire.temps;
        bool glace=plan==0&&profil.glaces&&(profil.glaces==3||derniereGlace<0||
                   temps<derniereGlace||temps-derniereGlace>=periode-.0001f);
        if(plan!=0)derniereGlace=-1;
        else if(glace)derniereGlace=temps;
        auto rendue=[&](int mode){
            if(mode==1)return !reutiliser&&profil.penombre!=0;
            if(mode==2)return profil.route&&meteo!=0&&(sol||vue.gazon.w!=0.f);
            return mode<3||glace;
        };
        // Plan du reflet : la chaussée sous la voiture, ou sous le poste de
        // bord de piste s'il est plus bas, pour rester devant le miroir.
        const float eau=plan==8?std::min(contacts[0].p.y,poste.sol):contacts[0].p.y;
        // Vue de chaque passe. Celle des ombres consulte les suivantes.
        auto point=[&](int mode){
            Vue v=vue;
            v.oeil.w=mode;
            if(mode)v.decalage={0,0,0,v.decalage.w};
            v.soleil.w=(!mode&&echantillons==1)?1.f:0.f;
            if(mode>=3){
                // Deux objectifs de 26° décalés de 6°, aux centres des glaces
                // de src/poste/retroviseurs.js. Inversion optique horizontale.
                float k=mode==3?-1.f:1.f;
                V centre=r.p+.295f*r.a+(mode==3?.5605f:.557f)*r.h+(mode==3?-.335f:.3377f)*r.d;
                V axe=simd_normalize(-r.a-.022f*r.h+k*.10510424f*r.d);
                V droit=simd_normalize(simd_cross(r.h,axe));
                V haut=simd_cross(axe,droit);
                v.oeil=vec(centre,mode);v.axe=vec(axe,v.axe.w);
                v.droit=vec(droit,4.3314759f);v.haut=vec(haut,v.droit.w*93.f/56.f);
                v.temps.x=gauche.width;v.temps.y=gauche.height;
            }else if(mode==2){
                v.temps.x=reflet.width;v.temps.y=reflet.height;
                v.oeil.y=2*eau-v.oeil.y;
                v.axe.y*=-1;v.haut.y*=-1;v.droit.y*=-1;
            }
            return v;
        };
        // La carte commune à deux joueurs garde tous ses lanceurs : la vue
        // du second n'est pas encore connue.
        ombrage.vues.clear();
        if(!partageOmbre&&!ombresInitiales){
            ombrage.centre=vue.centre.xyz;ombrage.soleil=vue.soleil.xyz;
            for(int mode:{0,2,3,4})if(rendue(mode))ombrage.vues.emplace_back(point(mode));
        }
        for(int mode:{1,2,3,4,0}){
            if(!rendue(mode))continue;
            const Vue v=point(mode);
            const bool occ=mode==1,miroir=mode==2,retro=mode>=3,principal=!mode;
            auto cible=[MTLRenderPassDescriptor renderPassDescriptor];
            auto dep=cible.depthAttachment;
            dep.texture=occ?ombre:miroir?refletZ:retro?arriereZ:z;
            dep.loadAction=MTLLoadActionClear;dep.clearDepth=occ?1:0;
            dep.storeAction=occ?MTLStoreActionStore:MTLStoreActionDontCare;
            if(principal&&(taa||ssr||contrejour)){
                if(echantillons==1){
                    dep.texture=profondeurLue;dep.storeAction=MTLStoreActionStore;
                }else{
                    dep.resolveTexture=profondeurLue;dep.storeAction=MTLStoreActionMultisampleResolve;
                    dep.depthResolveFilter=MTLMultisampleDepthResolveFilterSample0;
                }
            }
            if(!occ){
                auto col=cible.colorAttachments[0];
                col.texture=principal?(echantillons>1?couleur:destination):miroir?reflet:mode==3?gauche:droite;
                col.loadAction=MTLLoadActionDontCare;
                col.storeAction=principal&&echantillons>1?MTLStoreActionMultisampleResolve:MTLStoreActionStore;
                if(principal&&echantillons>1)col.resolveTexture=destination;
            }
#ifdef BITUME_TEST_REFLET
            if(miroir){
                // Faire apparaître tout échantillonnage hors de la zone écrite.
                cible.colorAttachments[0].loadAction=MTLLoadActionClear;
                cible.colorAttachments[0].clearColor=MTLClearColorMake(1,0,1,1);
                hautIgnore=0;
            }
#endif
            Passe enc=[cmd renderCommandEncoderWithDescriptor:cible];
            NSUInteger debutReflet=0;
            if(miroir&&!sol&&!refletEntier){
                debutReflet=limiteReflet.premiereLigne(vue,reflet.height);
#ifdef BITUME_TEST_REFLET
                hautIgnore=debutReflet;
#endif
                if(debutReflet)[enc setScissorRect:MTLScissorRect{0,debutReflet,reflet.width,reflet.height-debutReflet}];
            }
            enc.label=occ?@"Ombres":miroir?@"Reflets":retro?@"Rétroviseur":@"Course";
            [enc setVertexBytes:&v length:sizeof(v) atIndex:0];[enc setFragmentBytes:&v length:sizeof(v) atIndex:0];
            [enc setFragmentTexture:bruit atIndex:0];
            if(!occ)[enc setFragmentTexture:ombre atIndex:1];
            [enc setFragmentTexture:foret atIndex:3];
            [enc setFragmentSamplerState:filtres[anisotropie] atIndex:0];
            [enc setFragmentTexture:grainMateriau atIndex:6];
            [enc setFragmentSamplerState:repetition[anisotropie] atIndex:1];
            [enc setFragmentTexture:principal&&plan==0&&profil.glaces?gauche:bruit atIndex:4];
            [enc setFragmentTexture:principal&&plan==0&&profil.glaces?droite:bruit atIndex:5];
            [enc setDepthStencilState:occ?ecrireOmbre:ecrire];
            [enc setFrontFacingWinding:miroir||retro?MTLWindingClockwise:MTLWindingCounterClockwise];
            if(miroir&&plan==0&&!course.pilotes[0].civil&&!refletEntier){
                masque.preparer(point(0),objets[0],{2*colonnesReflet(reflet.width,vue.temps.y)/reflet.width,
                                                    2*lignesReflet(reflet.height,vue.temps.y)/reflet.height});
                if(masque.nombre){
                    [enc setRenderPipelineState:masqueMiroir];[enc setCullMode:MTLCullModeNone];
                    [enc setVertexBytes:masque.sommets.data() length:masque.nombre*sizeof(V4) atIndex:1];
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:masque.nombre];
                }
            }
            Champ champ(v);Rayons rayons(v);
            auto visible=[&](V p,float rayon,float portee){
                V delta=p-(occ?v.centre.xyz:v.oeil.xyz);
                float lim=portee+rayon+(occ&&partageOmbre?17.f:0.f);
                if(simd_length_squared(delta)>lim*lim)return false;
                if(occ){
                    if(fabsf(simd_dot(delta,v.ombreX.xyz))>1.f+rayon/68.f||
                       fabsf(simd_dot(delta,v.ombreY.xyz))>1.f+rayon/68.f)return false;
                    const bool utile=ombrage.utile(p,rayon);
#ifdef BITUME_TEST_REFLET
                    ombresEcartees+=!utile;
#endif
                    return utile;
                }
                return champ.contient(p,rayon)&&(!profil.raycast()||rayons.atteint(delta,rayon));
            };
            auto monoplaces=[&](bool vitres){
                [enc setRenderPipelineState:occ?autoOmbre:(miroir||retro)?autoMiroir:vitres?verre:autoOpaque];
                [enc setCullMode:MTLCullModeBack];
                for(int i=0;i<nombre;i++){
                    // Éviter que la géométrie de la caméra embarquée
                    // (ailerons et pilote) masque la route et les concurrents.
                    if((retro&&i==0)||(i&&course.pilotes[i].absente()))continue;
                    if(!visible(objets[i].p.xyz,4,occ?112:profil.portee()))continue;
                    const auto& m=course.pilotes[i].civil==1?compacte:course.pilotes[i].civil==2?familiale:
                                  i==0&&plan==0&&principal?cockpit:voiture;
                    if(vitres&&m.opaques==m.n)continue;
                    [enc setVertexBytes:&objets[i] length:sizeof(Objet) atIndex:2];
                    if(occ){
                        [enc setVertexBuffer:m.contour offset:0 atIndex:1];
                        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:m.opaques
                             indexType:m.typeContour indexBuffer:m.triangles indexBufferOffset:0];
                        continue;
                    }
                    [enc setVertexBuffer:m.t offset:0 atIndex:1];
                    [enc setFragmentBytes:&objets[i] length:sizeof(Objet) atIndex:2];
                    [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle
                                   indexCount:vitres?m.n-m.opaques:m.opaques
                                    indexType:m.type indexBuffer:m.indices
                            indexBufferOffset:vitres?m.opaques*m.pas:0];
                }
                [enc setCullMode:MTLCullModeNone];
            };
            monoplaces(false);
            if((principal||retro)&&sol){
                [enc setRenderPipelineState:retro?routeArriere:route];[enc setVertexBuffer:sol offset:0 atIndex:1];
                [enc setFragmentTexture:reflet atIndex:2];
                for(auto i:lots.sol){
                    const auto& l=lots[i];
                    if(visible(l.centre,l.rayon,profil.portee()+25))
                        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:l.debut vertexCount:l.nb];
                }
            }
            if((occ||miroir)&&sol){
                // Portiques, potences et ateliers. Aucun ruban de chaussée
                // ni marquage au sol dans le miroir situé sous la piste.
                [enc setRenderPipelineState:occ?ouvrageOmbre:routeArriere];
                [enc setVertexBuffer:sol offset:0 atIndex:1];
                if(miroir)[enc setFragmentTexture:bruit atIndex:2];
                for(auto i:lots.ouvrages){
                    const auto& l=lots[i];
                    if(visible(l.centre,l.rayon,occ?140:profil.portee()+25))
                        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:l.debut vertexCount:l.nb];
                }
            }
            if(decor.nombreIndices){
                [enc setFragmentTexture:miroir?bruit:reflet atIndex:2];
                [enc setRenderPipelineState:occ?decorOmbres:principal?decorPrincipal:decorSimple];
                if(const auto& fete=fetes[size_t(saison)];fete.nombreIndices){
                    auto sobre=profil;sobre.faune=0;
                    fete.afficher(enc,fete,visible,occ,miroir,2,sobre);
                }
                decor.afficher(enc,formes,visible,occ,miroir,saison,profil,v.temps.z,v.oeil.xyz,
                               v.temps.y*.5f*v.haut.w,v.temps.w,1.f-v.climat.x,occ?nil:principal?animal:animalSimple);
            }
            if(avecPerso){
                [enc setFragmentTexture:miroir?bruit:reflet atIndex:2];
                [enc setRenderPipelineState:occ?decorOmbres:principal?decorPrincipal:decorSimple];
                [enc setVertexBuffer:personnages.sommets offset:0 atIndex:1];
                [enc setVertexBuffer:tamponPieces offset:0 atIndex:2];
                [enc setVertexBuffer:personnages.sommets offset:0 atIndex:4];
                uint32_t programme=4u;
                [enc setVertexBytes:&programme length:sizeof(programme) atIndex:3];
                const size_t nFormes=std::min(sceneAnimee->formes,personnages.nbFormes);
                for(size_t f=0;f<nFormes;++f){
                    const auto& lot=sceneAnimee->lots[f];
                    const auto& forme=personnages.formes[f];
                    if(!lot.nombre||!forme.nombre)continue;
                    [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:forme.nombre indexType:MTLIndexTypeUInt32
                                   indexBuffer:personnages.indices indexBufferOffset:forme.premier*4ul
                                 instanceCount:lot.nombre baseVertex:0 baseInstance:lot.premier];
                }
            }
            if(batiIndices){
                [enc setRenderPipelineState:occ?batiOmbres:principal?batiPrincipal:batiSimple];
                [enc setVertexBuffer:batiSommets offset:0 atIndex:1];
                [enc setVertexBuffer:batiFiches offset:0 atIndex:2];
                chargeBati.triangles[mode]=chargeBati.lots[mode]=0;
                bool repere=false;
                bati.afficher(visible,[&](const LotBati& l,uint32_t portee){
                    if(l.anneau==3)portee|=65536u;
                    // Les repères lointains sont des solides FERRO fermés :
                    // sans leurs faces arrière, rien ne s'y dispute la profondeur.
                    if((l.anneau==2)!=repere){
                        repere=l.anneau==2;
                        [enc setCullMode:repere?MTLCullModeBack:MTLCullModeNone];
                    }
                    [enc setVertexBytes:&portee length:sizeof(portee) atIndex:3];
                    [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:l.nombre indexType:MTLIndexTypeUInt32
                                   indexBuffer:batiIndices indexBufferOffset:l.premier*4ul];
                    chargeBati.triangles[mode]+=l.nombre/3;++chargeBati.lots[mode];
                },mode,profil);
                if(repere)[enc setCullMode:MTLCullModeNone];
            }
            // Le ciseau de la chaussée vaut aussi pour les cimes et la prairie.
            if(debutReflet)champ.limiterHaut(v,debutReflet,reflet.height);
            if(bosquet){
                [enc setRenderPipelineState:occ?arbresOmbre:(miroir||retro)?arbresMiroir:arbres];
                [enc setVertexBuffer:bosquet offset:0 atIndex:1];
                // Les trois budgets partagent les mêmes faces de couronne.
                // Les lots hors de la zone proche restent dans le tampon statique.
                constexpr size_t taille=3840/sizeof(Plante);
                Plante rangee[taille];
                auto envoyer=[&](size_t n){
                    const auto [loin,simples]=repartirPlantes(rangee,n,v.oeil.xyz);
                    [enc setVertexBytes:rangee length:n*sizeof(Plante) atIndex:1];
                    auto dessiner=[&](size_t debut,size_t compte,unsigned indices){
                        if(compte)[enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:indices
                                    indexType:MTLIndexTypeUInt16 indexBuffer:facesPlante indexBufferOffset:0
                                    instanceCount:compte baseVertex:0 baseInstance:debut];
                    };
                    dessiner(0,loin,sommetsLointains);
                    dessiner(loin,simples-loin,sommetsCouronne);
                    dessiner(simples,n-simples,sommetsPlante);
                };
                auto plantes=static_cast<const Plante*>(bosquet.contents);
                auto dessinerLot=[&](const Lot& l){
                    if(simd_distance(l.centre,v.oeil.xyz)>l.rayonArbres+porteeRamure){
                        [enc setVertexBuffer:bosquet offset:0 atIndex:1];
                        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:sommetsLointains
                             indexType:MTLIndexTypeUInt16 indexBuffer:facesPlante indexBufferOffset:0
                             instanceCount:l.feuilles baseVertex:0 baseInstance:l.arbres];
                    }else for(size_t j=0;j<l.feuilles;j+=taille){
                        const auto n=std::min(taille,l.feuilles-j);
                        // Comme sous Direct3D, éviter le volume coûteux des plantes hors champ.
                        size_t visibles=0;
                        for(size_t k=0;k<n;++k){
                            const auto& a=plantes[l.arbres+j+k];
                            const float h=.5f*a.p.w;
                            if(occ||v.decalage.x!=0.f||v.decalage.y!=0.f||
                               champ.contient(a.p.xyz+V{0,h,0},std::hypot(h,.71f*a.p.w*a.d.y)+.05f))
                                rangee[visibles++]=a;
                        }
                        if(visibles)envoyer(visibles);
                    }
                };
                if(occ&&!ombresInitiales){
                    // Les cimes proches du soleil masquent les suivantes.
                    ordrePlantes.clear();
                    for(auto i:lots.arbres){
                        const auto& l=lots[i];
                        if(!visible(l.centre,l.rayonArbres,140))continue;
                        for(size_t j=l.arbres;j<l.arbres+l.feuilles;j++){
                            // Même sphère que LotsRendu pour Windows : pivot
                            // décentré, recul des pans et vent compris. Les
                            // coins de la carte sont à 154 m de son centre.
                            const auto& a=plantes[j];
                            const V milieu=a.p.xyz+V{0,a.p.w*.5f,0};
                            if(visible(milieu,std::hypot(.5f*a.p.w,.71f*a.p.w*a.d.y)+.05f,160))
                                ordrePlantes.emplace_back(-simd_dot(v.soleil.xyz,milieu),j);
                        }
                    }
                    std::sort(ordrePlantes.begin(),ordrePlantes.end());
                    for(size_t debut=0;debut<ordrePlantes.size();debut+=taille){
                        auto n=std::min(taille,ordrePlantes.size()-debut);
                        for(size_t k=0;k<n;k++)rangee[k]=plantes[ordrePlantes[debut+k].second];
                        envoyer(n);
                    }
                }else if(!occ){
                    // Un lot proche peut masquer les suivants avant la lecture
                    // du feuillage. Refaire le tri pour chaque point de vue.
                    // En cas d’égalité, l’indice départage les lots.
                    V direction=v.axe.xyz;
                    ordreArbres.clear();
                    for(auto j:lots.arbres){
                        const auto& l=lots[j];
                        if(visible(l.centre,l.rayonArbres,profil.portee()))
                            ordreArbres.emplace_back(simd_dot(direction,l.centre),j);
                    }
                    std::sort(ordreArbres.begin(),ordreArbres.end());
                    for(auto& entree:ordreArbres)dessinerLot(lots[entree.second]);
                }else{
                    for(auto i:lots.arbres){
                        const auto& l=lots[i];
                        if(visible(l.centre,l.rayonArbres,140))dessinerLot(l);
                    }
                }
            }
            if(!occ&&gazon&&profil.densite){
                [enc setRenderPipelineState:principal?herbe:herbeMiroir];
                [enc setVertexBuffer:gazon offset:0 atIndex:1];
                // La route continue emploie directement la teinte uniforme de son sol.
                [enc setVertexBuffer:(pigmentsHerbe?pigmentsHerbe:gazon) offset:0 atIndex:2];
                // Garder les mêmes limites de dessin quel que soit le champ.
                // La fusion selon les voisins visibles modifiait l’arrondi de
                // fragments MSAA à la jonction de deux lots sur Apple M5.
                for(const auto& l:lots.herbe)if(simd_distance(l.sphere.xyz,v.oeil.xyz)<=145.f+l.sphere.w
                                                  &&champ.contient(l.sphere.xyz,l.sphere.w))
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3*234 instanceCount:l.brins baseInstance:l.prairie];
            }
            [enc setDepthStencilState:test];
            if(!occ){
                [enc setRenderPipelineState:(miroir||retro)?cielMiroir:ciel];
                [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
            }
            // Une seule soumission pour toutes les impulsions visibles.
            // Chaque caméra garde sa profondeur. Une voiture ne projette
            // jamais ses propres flammes devant la vue du pilote.
            if(!occ&&plan!=2){
                struct Jet {V4 base,axe,haut,effet;};
                std::array<Jet,12*4> jets;
                static_assert(sizeof(jets)<=4096);
                size_t n=0;
                for(int i=plan==0?1:0;i<nombre;i++){
                    const auto& p=course.pilotes[i];
                    if(p.civil||(i&&p.arrive))continue;
                    const auto& o=objets[i];
                    const auto& ech=p.echappement;
                    for(size_t k=0;k<ech.sorties.size();k++){
                        const auto& f=ech.sorties[k];
                        if(f.intensite<=.004f&&f.bouffee<=0)continue;
                        const V4 m=embouchures[k];
                        const V base=o.p.xyz+m.x*o.a.xyz+m.y*o.h.xyz+m.z*o.d.xyz;
                        if(!visible(base,2.f,profil.portee()))continue;
                        const V axe=simd_normalize(-o.a.xyz+f.lacet*o.d.xyz-f.tangage*o.h.xyz);
                        const float graine=float((ech.numero*37u+uint64_t(i*71+k*193))%1021u)/1021.f;
                        jets[n++]={vec(base,f.intensite),vec(axe,f.longueur),vec(o.h.xyz,f.largeur),
                                   V4{f.teinte,f.bouffee,f.age,graine}};
                    }
                }
                if(n){
                    [enc setRenderPipelineState:principal?flammes:flammesSimples];
                    [enc setCullMode:MTLCullModeNone];
                    [enc setVertexBytes:jets.data() length:n*sizeof(Jet) atIndex:1];
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6 instanceCount:n];
                }
            }
            // Incendies et explosions. Au poste de pilotage, ses propres flammes
            // sont dans le dos : elles ne se voient que dans les glaces.
            auto flamber=[&](){
                if(plan==2)return;
                if(!feux.vide(course,nombre)){
                    static thread_local std::array<GrainFeu,Feux::maxTotal> grains;
                    const size_t n=feux.extraire(grains,course,nombre,v.oeil.xyz,v.axe.xyz,
                        [&](int i){const auto& o=objets[i];return Cadre{o.p.xyz,o.d.xyz,o.h.xyz,o.a.xyz};},
                        plan==0&&principal?0:-1,1.f-v.climat.x,niveauFeux(profil),profil.portee(),visible);
                    if(n){
                        const size_t vue=size_t(4*std::clamp(joueur,0,3)+(principal?0:mode-1));
                        const size_t tranche=vue*Feux::maxTotal*sizeof(GrainFeu);
                        auto& tampon=tamponsFeux[numeroImage%tamponsFeux.size()];
                        std::memcpy(static_cast<char*>(tampon.contents)+tranche,grains.data(),n*sizeof(GrainFeu));
                        [enc setRenderPipelineState:principal?incendie:incendieSimple];
                        [enc setCullMode:MTLCullModeNone];
                        [enc setVertexBuffer:tampon offset:tranche atIndex:1];
                        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6 instanceCount:n];
                    }
                }
                if(avecScene&&sceneAnimee->nbGrains){
                    static thread_local std::array<GrainFeu,SceneAnimee::maxGrains> grainsScene;
                    const size_t ng=sceneAnimee->extraireGrains(grainsScene,v.oeil.xyz,v.axe.xyz,profil.portee(),visible);
                    if(ng){
                        const size_t vue=size_t(4*std::clamp(joueur,0,3)+(principal?0:mode-1));
                        const size_t tranche=vue*SceneAnimee::maxGrains*sizeof(GrainFeu);
                        auto& tampon=tamponsGrains[numeroImage%tamponsGrains.size()];
                        std::memcpy(static_cast<char*>(tampon.contents)+tranche,grainsScene.data(),ng*sizeof(GrainFeu));
                        [enc setRenderPipelineState:principal?incendie:incendieSimple];
                        [enc setCullMode:MTLCullModeNone];
                        [enc setVertexBuffer:tampon offset:tranche atIndex:1];
                        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6 instanceCount:ng];
                    }
                }
            };
            if(!occ&&!principal)flamber();
            if(principal){
                if(plan!=2&&traces.nombre){
                    std::array<Empreinte,60> visibles;
                    int n=0;
                    auto envoyer=[&](){
                        [enc setRenderPipelineState:empreinte];
                        [enc setVertexBytes:visibles.data() length:sizeof(Empreinte)*n atIndex:1];
                        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:12 instanceCount:n];
                        n=0;
                    };
                    for(int i=0;i<traces.nombre;i++){
                        auto& m=traces.gomme[i];float age=float(course.temps)-m.a.w;
                        if(age<0||age>24||!visible(m.a.xyz,6,168))continue;
                        // Le nuanceur lit l'âge à l'horloge de l'image, en avance
                        // sur celle de la course de toute la durée des feux.
                        visibles[n]=m;visibles[n].a.w+=temps-float(course.temps);
                        if(++n==int(visibles.size()))envoyer();
                    }
                    if(n)envoyer();
                }
                [enc setRenderPipelineState:contact];
                for(int i=0;i<nombre;i++)if((!i||!course.pilotes[i].absente())&&visible(objets[i].p.xyz,4,245)){
                    [enc setVertexBytes:&contacts[i] length:sizeof(Objet) atIndex:2];
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6];
                }
                monoplaces(true);
                if(avecFantome){
                    auto f=orientation(c,fantome);
                    float ecart=simd_distance(f.p,r.p);
                    if(ecart>1.8f&&visible(f.p,4,470)){
                        Objet trace={vec(f.p,0),vec(f.a,0),vec(f.d,0),vec(f.h,0),
                            V4{fantome.rotation,fantome.braquage,fantome.volant,fantome.regime},
                            V4{.17f,.74f,1.f,1.f+std::clamp((ecart-1.8f)/3.f,0.f,1.f)},fantome.debattement};
                        [enc setRenderPipelineState:verre];[enc setCullMode:MTLCullModeBack];
                        [enc setVertexBuffer:voiture.t offset:0 atIndex:1];
                        [enc setVertexBytes:&trace length:sizeof(trace) atIndex:2];
                        [enc setFragmentBytes:&trace length:sizeof(trace) atIndex:2];
                        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:voiture.opaques
                           indexType:voiture.type indexBuffer:voiture.indices indexBufferOffset:0];
                        [enc setCullMode:MTLCullModeNone];
                    }
                }
                {
                    // Feuilles de l'automne : ni sable ni neige, et moins sous les conifères.
                    auto& mortes=feuillesMortes[size_t(std::clamp(joueur,0,3))];
                    const float climat=teinteArbre.w,densite=saison!=2||climat==1||climat==2?0.f:climat>2?.45f:1.f;
                    const int niveau=std::clamp(profil.detail,0,3);
                    mortes.noter(c,decor.abords,course,temps,v.temps.w,2.2f*v.climat.y,niveau,densite,climat==0);
                    std::array<GrainEau,Feuilles::maxTotal> grains;
                    if(const size_t n=mortes.extraire(grains,temps,v.oeil.xyz,niveau,visible)){
                        const size_t tranche=size_t(std::clamp(joueur,0,3))*Feuilles::maxTotal*sizeof(GrainEau);
                        auto& tampon=tamponsFeuilles[numeroImage%tamponsFeuilles.size()];
                        std::memcpy(static_cast<char*>(tampon.contents)+tranche,grains.data(),n*sizeof(GrainEau));
                        [enc setRenderPipelineState:limbe];
                        [enc setVertexBuffer:tampon offset:tranche atIndex:1];
                        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6 instanceCount:n];
                    }
                }
                if(plan!=2&&!gerbes.vide()){
                    std::array<GrainEau,Gerbes::maxTotal> grains;
                    const size_t n=gerbes.extraire(grains,float(course.temps),v.oeil.xyz,r,plan,vu,
                                                   niveauGerbes(profil),visible);
                    if(n){
                        const size_t tranche=size_t(std::clamp(joueur,0,3))*Gerbes::maxTotal*sizeof(GrainEau);
                        auto& tampon=tamponsGerbes[numeroImage%tamponsGerbes.size()];
                        std::memcpy(static_cast<char*>(tampon.contents)+tranche,grains.data(),n*sizeof(GrainEau));
                        [enc setRenderPipelineState:embruns];
                        [enc setVertexBuffer:tampon offset:tranche atIndex:1];
                        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6 instanceCount:n];
                    }
                }
                flamber();
                if(meteo>0&&v.gazon.w>0){
                    [enc setRenderPipelineState:pluie];
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6*(23970*(2+detailPluie)*(2+profil.pluie)/16)];
                }
                if(plan==0&&gouttes>0){
                    const bool chargee=meteo>0&&v.gazon.w>0,soleilDeFace=eblouissement(v)>.01f;
                    if(chargee||soleilDeFace){
                        [enc setRenderPipelineState:visiere];[enc setDepthStencilState:toujours];
                        [enc setVertexTexture:ombre atIndex:1];
                    }
                    if(soleilDeFace)[enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:6*rangVoile vertexCount:6];
                    if(chargee)[enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6*152*(2+detailPluie)];
                }
                if(!composerImage){
                    [enc setRenderPipelineState:hud];[enc setDepthStencilState:toujours];
                    panneauxHUD(enc,cartes);
                }
            }
            [enc endEncoding];
            if(miroir){
                // La chaussée mouillée étale cette image vers la caméra. Les
                // niveaux réduits évitent de multiplier les lectures.
                auto copie=[cmd blitCommandEncoder];
                copie.label=@"Niveaux du reflet";
                [copie generateMipmapsForTexture:reflet];
                [copie endEncoding];
            }
        }
        if(composerImage)composer(cmd,vue,plan,ssr,taa,contrejour,eau,sortie,cartes);
    }
};
}
