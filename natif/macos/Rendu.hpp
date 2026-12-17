#pragma once
#import <Metal/Metal.h>
#include "Ramure.hpp"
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
    V4 centre,ombreX,ombreY;
};
struct Objet {V4 p,a,d,h,pilote,livree;};
struct Modele {
    Tampon t,indices;
    NSUInteger n,opaques;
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
inline std::string erreur(NSError* e){return e?std::string(e.localizedDescription.UTF8String):"Erreur Metal";}
struct Rendu {
    id<MTLDevice> gpu;
    id<MTLCommandQueue> file;
    id<MTLLibrary> lib;
    Programme ciel,route,arbres,herbe,autoOpaque,verre,contact,pluie,hud;
    Programme embruns;
    Programme herbeMiroir,routeArriere,cielMiroir,arbresMiroir,autoMiroir,arbresOmbre,autoOmbre;
    Profondeur test,ecrire,toujours;
    Texture couleur,z,reflet,refletZ,ombre,bruit,foret,gauche,droite,arriereZ;
    Modele voiture,cockpit;
    Tampon sol,bosquet,gazon;
    std::vector<Lot> lots;
    V4 teinteSol,teinteArbre;
    V soleil;
    int largeur=0,hauteur=0;

    Programme programme(NSString* v,NSString* f,int msaa=4,int alpha=0,bool ombres=false){
        auto p=[MTLRenderPipelineDescriptor new];
        p.vertexFunction=[lib newFunctionWithName:v];
        if(f)p.fragmentFunction=[lib newFunctionWithName:f];
        p.rasterSampleCount=msaa;p.depthAttachmentPixelFormat=profondeur;
        if(!ombres){
            auto c=p.colorAttachments[0];c.pixelFormat=format;
            if(alpha==1||alpha==2){
                c.blendingEnabled=YES;
                c.sourceRGBBlendFactor=alpha==1?MTLBlendFactorSourceAlpha:MTLBlendFactorOne;
                c.destinationRGBBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
                c.sourceAlphaBlendFactor=MTLBlendFactorOne;
                c.destinationAlphaBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
            }
            if(alpha==3)p.alphaToCoverageEnabled=YES;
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
        return {charger(sommets),charger(indices),indices.size(),k};
    }
    Texture cible(MTLPixelFormat f,int w,int h,int echantillons,bool temporaire=false) {
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:f width:w height:h mipmapped:NO];
        if(echantillons>1){d.textureType=MTLTextureType2DMultisample;d.sampleCount=echantillons;}
        d.usage=MTLTextureUsageRenderTarget|(temporaire?0:MTLTextureUsageShaderRead);
        d.storageMode=temporaire?MTLStorageModeMemoryless:MTLStorageModePrivate;
        auto t=[gpu newTextureWithDescriptor:d];verifier(t!=nil,"Cible Metal indisponible");
        return t;
    }
    Texture motif(const std::vector<uint32_t>& image,int largeur){
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm width:largeur height:largeur mipmapped:YES];
        d.usage=MTLTextureUsageShaderRead;
        d.storageMode=MTLStorageModeShared;
        auto t=[gpu newTextureWithDescriptor:d];
        verifier(t!=nil,"Motif Metal indisponible");
        [t replaceRegion:MTLRegionMake2D(0,0,largeur,largeur) mipmapLevel:0 withBytes:image.data() bytesPerRow:4*largeur];
        auto commande=[file commandBuffer];
        auto b=[commande blitCommandEncoder];
        [b generateMipmapsForTexture:t];[b endEncoding];[commande commit];
        return t;
    }
    Rendu(id<MTLDevice> g,const fs::path& dossier):gpu(g) {
        verifier(gpu!=nil&&[gpu supportsTextureSampleCount:4],"Metal MSAA 4× indisponible");
        file=[gpu newCommandQueue];
        NSError *e=nil;
        NSString* source=[NSString stringWithContentsOfFile:@((dossier/"Piste.metal").c_str()) encoding:NSUTF8StringEncoding error:&e];
        verifier(source!=nil,erreur(e));
        lib=[gpu newLibraryWithSource:source options:nil error:&e];
        verifier(lib!=nil,erreur(e));
        ciel=programme(@"fond",@"ciel");route=programme(@"piste",@"sol");
        arbres=programme(@"arbre",@"feuilles",4,3);
        herbe=programme(@"herbe",@"brin");autoOpaque=programme(@"voiture",@"matiere");
        verre=programme(@"voiture",@"matiere",4,1);
        contact=programme(@"contact",@"tache",4,1);pluie=programme(@"averse",@"goutte",4,1);
        embruns=programme(@"gerbe",@"embruns",4,1);
        hud=programme(@"tableau",@"pixel",4,2);
        herbeMiroir=programme(@"herbe",@"brin",1);
        routeArriere=programme(@"piste",@"sol",1);
        cielMiroir=programme(@"fond",@"ciel",1);
        arbresMiroir=programme(@"arbre",@"feuilles",1);
        autoMiroir=programme(@"voiture",@"matiere",1);
        arbresOmbre=programme(@"arbre",@"masque",1,0,true);
        autoOmbre=programme(@"voiture",nil,1,0,true);
        auto z=[MTLDepthStencilDescriptor new];
        z.depthCompareFunction=MTLCompareFunctionLessEqual;
        z.depthWriteEnabled=YES;ecrire=[gpu newDepthStencilStateWithDescriptor:z];
        z.depthWriteEnabled=NO;test=[gpu newDepthStencilStateWithDescriptor:z];
        z.depthCompareFunction=MTLCompareFunctionAlways;toujours=[gpu newDepthStencilStateWithDescriptor:z];
        ombre=cible(profondeur,3072,3072,1);
        std::vector<uint32_t> grain(512*512);
        Hasard rand{1358985};
        for(auto& q:grain){rand();q=rand.e;}
        bruit=motif(grain,512);
        voiture=modele(dossier/"voiture.bin");
        cockpit=modele(dossier/"cockpit.bin");
    }
    void chargerCircuit(const Circuit& c){
        Monde monde(c);
        sol=charger(monde.sol);bosquet=charger(monde.arbres);gazon=charger(monde.prairie);
        lots=std::move(monde.lots);
        teinteSol=vec(monde.gazon,0);teinteArbre=vec(monde.feuillage,float(monde.climat));
        foret=motif(Ramure(monde.climat==2||monde.climat==4).image,Ramure::taille);
        auto r=orientation(c,Pilote{});
        soleil=simd_normalize(r.a+r.d*.157f+V{0,.214f,0});
    }
    void dimensions(int w,int h){
        if(w==largeur&&h==hauteur)return;
        largeur=w;hauteur=h;
        couleur=cible(format,w,h,4,true);
        z=cible(profondeur,w,h,4,true);
        reflet=cible(format,w,h,1);
        refletZ=cible(profondeur,w,h,1,true);
        // Une glace fait environ 8 % de la largeur projetée. Suréchantillonner
        // le verre indépendamment du framebuffer et conserver les deux vues.
        int gw=std::max(384,(w+8)/9),gh=(gw*56+92)/93;
        gauche=cible(format,gw,gh,1);droite=cible(format,gw,gh,1);
        arriereZ=cible(profondeur,gw,gh,1,true);
    }
    Vue camera(const Cadre& r,float temps,float pluie,int vue,float vitesse){
        V p=r.p,a=r.a,h=r.h;
        float angle=.64f;
        if(vue==0){
            p+=-.61f*r.a+.779f*r.h;
            a=simd_normalize(a-.02245f*h-.003044f*r.d);angle=836.f/1314.f;
        }else if(vue==1){
            p+=-6.75f*r.a+2.36f*r.h;
            a=simd_normalize(r.a-.183f*r.h);angle=.766f;
        }else{
            p+=5.87f*r.a+4.56f*r.d+1.03f*r.h;
            a=simd_normalize(r.p+.515f*r.h+1.09f*r.d-p);angle=.488f;
        }
        V d=simd_normalize(simd_cross(a,h));h=simd_cross(d,a);
        // En présentation, le contre-jour vient de la droite du capot.
        // Le même soleil éclaire les ombres, la carrosserie et sa réflexion.
        V lumiere=vue==2?simd_normalize(-r.a-1.10f*r.d+V{0,.23f,0}):soleil;
        V ex=simd_normalize(simd_cross(-lumiere,V{0,1,0})),ey=simd_cross(ex,-lumiere);
        V cible=r.p+r.a*(vue==2?0.f:32.f);
        // Accrocher la grille d'ombre au monde pour immobiliser les pénombres.
        float pas=136.f/3072.f;
        cible-=ex*std::remainder(simd_dot(ex,cible),pas)+ey*std::remainder(simd_dot(ey,cible),pas);
        return {vec(p,0),vec(a,vitesse),vec(d,1.f/angle),vec(h,float(largeur)/(hauteur*angle)),
                vec(lumiere,0),teinteSol,teinteArbre,V4{float(largeur),float(hauteur),temps,pluie},
                vec(cible,0),vec(ex/68.f,0),vec(ey/68.f,0)};
    }
    void dessiner(Commande cmd,Texture sortie,const Circuit& c,const Course& course,
                  int plan,float temps,float meteo,const std::vector<Carte>& cartes){
        dimensions(int(sortie.width),int(sortie.height));
        auto r=orientation(c,course.pilotes[0]);
        auto vue=camera(r,temps,meteo,plan,course.pilotes[0].vitesse);
        std::array<Objet,12> objets,contacts;
        constexpr V couleurs[]={{.8,.008,.01},{.035,.152,.59},{.091,.39,.2},{.93,.44,.015},
                              {.33,.048,.31},{.75,.78,.785},{.96,.21,.03},{.12,.13,.15},
                              {.43,.008,.037},{.18,.34,.61},{.68,.735,.11},{.078,.36,.33}};
        int nombre=plan==2?1:course.participants;
        for(int i=0;i<nombre;i++){
            const auto& p=course.pilotes[i];auto f=orientation(c,p);
            objets[i]={vec(f.p,0),vec(f.a,0),vec(f.d,0),vec(f.h,0),
                       V4{p.rotation,p.braquage,p.volant,p.regime},vec(couleurs[i],i>0?1:0)};
            Pilote pied=p;pied.hauteur=0;pied.roulis=0;pied.tangage=0;
            auto bas=orientation(c,pied);
            contacts[i]={vec(bas.p,p.hauteur),vec(bas.a,0),vec(bas.d,0),vec(bas.h,0),{},{}};
        }
        // Une seule définition pour la vue, les reflets et les objets visibles.
        for(int mode:{1,2,3,4,0}){
            bool retro=mode>=3;
            if(retro&&plan!=0)continue;
            if(mode==2&&meteo==0)continue;
            Vue v=vue;
            v.oeil.w=mode;
            bool occ=mode==1,miroir=mode==2,principal=!mode;
            if(retro){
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
            }else if(miroir){
                v.oeil.y=2*contacts[0].p.y-v.oeil.y;
                v.axe.y*=-1;v.haut.y*=-1;v.droit.y*=-1;
            }
            auto cible=[MTLRenderPassDescriptor renderPassDescriptor];
            auto dep=cible.depthAttachment;
            dep.texture=occ?ombre:miroir?refletZ:retro?arriereZ:z;
            dep.loadAction=MTLLoadActionClear;dep.clearDepth=1;
            dep.storeAction=occ?MTLStoreActionStore:MTLStoreActionDontCare;
            if(!occ){
                auto col=cible.colorAttachments[0];
                col.texture=principal?couleur:miroir?reflet:mode==3?gauche:droite;
                col.loadAction=MTLLoadActionDontCare;
                col.storeAction=principal?MTLStoreActionMultisampleResolve:MTLStoreActionStore;
                if(principal)col.resolveTexture=sortie;
            }
            Passe enc=[cmd renderCommandEncoderWithDescriptor:cible];
            enc.label=occ?@"Ombres":miroir?@"Reflets":retro?@"Rétroviseur":@"Course";
            [enc setVertexBytes:&v length:sizeof(v) atIndex:0];[enc setFragmentBytes:&v length:sizeof(v) atIndex:0];
            [enc setFragmentTexture:bruit atIndex:0];
            if(!occ)[enc setFragmentTexture:ombre atIndex:1];
            [enc setFragmentTexture:foret atIndex:3];
            [enc setFragmentTexture:principal&&plan==0?gauche:bruit atIndex:4];
            [enc setFragmentTexture:principal&&plan==0?droite:bruit atIndex:5];
            [enc setDepthStencilState:ecrire];
            [enc setFrontFacingWinding:miroir||retro?MTLWindingClockwise:MTLWindingCounterClockwise];
            auto visible=[&](V p,float rayon,float portee){
                V delta=p-(occ?v.centre.xyz:v.oeil.xyz);
                float lim=portee+rayon;
                if(simd_length_squared(delta)>lim*lim)return false;
                if(occ)return true;
                return simd_dot(delta,v.axe.xyz)>-rayon&&fabsf(simd_dot(delta,v.droit.xyz))<simd_dot(delta,v.axe.xyz)/v.droit.w+rayon*1.6f;
            };
            auto monoplaces=[&](bool vitres){
                [enc setRenderPipelineState:occ?autoOmbre:(miroir||retro)?autoMiroir:vitres?verre:autoOpaque];
                [enc setCullMode:MTLCullModeBack];
                for(int i=0;i<nombre;i++){
                    // Éviter que la géométrie de la caméra embarquée
                    // (ailerons et pilote) masque la route et les concurrents.
                    if((retro&&i==0)||(i&&course.pilotes[i].arrive))continue;
                    if(!visible(objets[i].p.xyz,4,occ?112:470))continue;
                    const auto& m=i==0&&plan==0&&principal?cockpit:voiture;
                    if(vitres&&m.opaques==m.n)continue;
                    [enc setVertexBuffer:m.t offset:0 atIndex:1];
                    [enc setVertexBytes:&objets[i] length:sizeof(Objet) atIndex:2];
                    [enc setFragmentBytes:&objets[i] length:sizeof(Objet) atIndex:2];
                    [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle
                                   indexCount:vitres?m.n-m.opaques:m.opaques
                                    indexType:MTLIndexTypeUInt32 indexBuffer:m.indices
                            indexBufferOffset:vitres?m.opaques*sizeof(uint32_t):0];
                }
                [enc setCullMode:MTLCullModeNone];
            };
            monoplaces(false);
            if(principal||retro){
                [enc setRenderPipelineState:retro?routeArriere:route];[enc setVertexBuffer:sol offset:0 atIndex:1];
                [enc setFragmentTexture:reflet atIndex:2];
                for(auto& l:lots)if(visible(l.centre,l.rayon,535))
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:l.debut vertexCount:l.nb];
            }
            if(bosquet){
                [enc setRenderPipelineState:occ?arbresOmbre:(miroir||retro)?arbresMiroir:arbres];
                [enc setVertexBuffer:bosquet offset:0 atIndex:1];
                for(auto& l:lots)if(l.feuilles&&visible(l.centre,62,occ?140:510))
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:12 instanceCount:l.feuilles baseInstance:l.arbres];
            }
            if(!occ&&gazon){
                [enc setRenderPipelineState:principal?herbe:herbeMiroir];
                [enc setVertexBuffer:gazon offset:0 atIndex:1];
                for(auto& l:lots)if(l.brins&&simd_distance(l.centre,v.oeil.xyz)<=145.f+l.rayonHerbe)
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3*234 instanceCount:l.brins baseInstance:l.prairie];
            }
            [enc setDepthStencilState:test];
            if(!occ){
                [enc setRenderPipelineState:(miroir||retro)?cielMiroir:ciel];
                [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
            }
            if(principal){
                [enc setRenderPipelineState:contact];
                for(int i=0;i<nombre;i++)if((!i||!course.pilotes[i].arrive)&&visible(objets[i].p.xyz,4,245)){
                    [enc setVertexBytes:&contacts[i] length:sizeof(Objet) atIndex:2];
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6];
                }
                monoplaces(true);
                if(meteo>0){
                    if(plan!=2){
                        std::array<Objet,12> sillages;
                        int n=0;
                        for(int i=plan==0?1:0;i<nombre;i++){
                            const auto& p=course.pilotes[i];
                            if(p.arrive||p.vitesse<=3.f||p.hauteur>.04f||!visible(contacts[i].p.xyz,16,90))continue;
                            sillages[n]=contacts[i];
                            sillages[n++].pilote={p.vitesse,float(i),0,0};
                        }
                        if(n){
                            [enc setRenderPipelineState:embruns];
                            [enc setVertexBytes:sillages.data() length:n*sizeof(Objet) atIndex:2];
                            [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6*2*96 instanceCount:n];
                        }
                    }
                    [enc setRenderPipelineState:pluie];
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6*23970];
                }
                [enc setRenderPipelineState:hud];[enc setDepthStencilState:toujours];
                for(auto& q:cartes){
                    [enc setVertexBytes:&q.rect length:sizeof(V4) atIndex:0];
                    [enc setFragmentTexture:q.image atIndex:0];
                    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6];
                }
            }
            [enc endEncoding];
        }
    }
};
}
