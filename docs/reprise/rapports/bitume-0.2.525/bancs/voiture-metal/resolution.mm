#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>
#import <CommonCrypto/CommonDigest.h>
#include <algorithm>
#include <bit>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>

namespace {
constexpr NSUInteger W=3420, H=2146, T=16;
constexpr NSUInteger CW=(W+3)/4, CH=(H+3)/4;
constexpr auto RGBA=MTLPixelFormatRGBA16Float, Z=MTLPixelFormatDepth32Float;
constexpr size_t pasC=(W*8+255)&~size_t(255), pasZ=(W*4+255)&~size_t(255);
constexpr size_t finC=pasC*H,finZ=finC+pasZ*H,pasG=(CW*4+255)&~size_t(255);
static_assert(T==16);

void exiger(bool ok,const char* quoi,NSError* erreur=nil) {
    if(ok)return;
    std::fprintf(stderr,"%s%s%s\n",quoi,erreur?" — ":"",erreur?erreur.localizedDescription.UTF8String:"");
    std::exit(2);
}
struct Paire { id<MTLTexture> c,z; };
struct Banc {
    bool enPlace=false;
    NSString* capture;
    NSUInteger nombre,opaques;
    id<MTLBuffer> sommets;
    id<MTLDevice> gpu;
    id<MTLCommandQueue> file;
    id<MTLRenderPipelineState> voiture,vitre,relire,tuile;
    id<MTLComputePipelineState> regard,apercu;
    id<MTLTexture> carte[2];
    id<MTLBuffer> mesures[2];
    id<MTLDepthStencilState> profondeur,sansEcriture,resoudre;
    Paire msaa[2],sorties[2];
};
id<MTLTexture> cible(id<MTLDevice> gpu,MTLPixelFormat format,bool multi,bool locale,bool sortieDirecte=false) {
    auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:W height:H mipmapped:NO];
    if(multi){d.textureType=MTLTextureType2DMultisample;d.sampleCount=4;}
    d.storageMode=locale?MTLStorageModeMemoryless:MTLStorageModePrivate;
    d.usage=MTLTextureUsageRenderTarget;
    if((multi&&!locale)||(!multi&&format==RGBA))d.usage|=MTLTextureUsageShaderRead;
    if(sortieDirecte)d.usage=MTLTextureUsageShaderWrite|MTLTextureUsageShaderRead;
    auto texture=[gpu newTextureWithDescriptor:d];
    exiger(texture!=nil,"Allocation de texture impossible");
    return texture;
}
// Les octets de la source vont directement dans le tampon Metal partagé.
void charger(Banc& b,const char* chemin) {
    static_assert(std::endian::native==std::endian::little&&sizeof(float)==4);
    auto fichier=std::fopen(chemin,"rb");
    exiger(fichier!=nullptr,"Fichier de triangles introuvable");
    exiger(fseeko(fichier,0,SEEK_END)==0,"Taille du fichier illisible");
    const auto taille=ftello(fichier);
    exiger(taille>0&&taille%96==0&&taille<=UINT32_MAX&&NSUInteger(taille)<=b.gpu.maxBufferLength,
           "Taille du flux invalide ou incompatible avec ce GPU");
    std::rewind(fichier);
    const auto octets=NSUInteger(taille);
    b.sommets=[b.gpu newBufferWithLength:octets options:MTLResourceStorageModeShared];
    exiger(b.sommets!=nil,"Tampon de géométrie indisponible");
    b.sommets.label=@"BITUME · clip + HDR";
    exiger(std::fread(b.sommets.contents,1,octets,fichier)==octets&&std::fgetc(fichier)==EOF&&!std::ferror(fichier),
           "Flux tronqué ou modifié en cours de lecture");
    std::fclose(fichier);
    const auto valeurs=static_cast<const float*>(b.sommets.contents);
    b.nombre=octets/32;
    size_t transparents=0;
    for(NSUInteger i=0;i<b.nombre;++i) {
        const float* p=valeurs+8*i;
        for(int j=0;j<8;++j)exiger(std::isfinite(p[j]),"Nombre non fini dans les triangles");
        for(int j=4;j<8;++j)exiger(std::abs(p[j])<=65504.f,"Débordement sur un canal HDR demi-précision");
        exiger(p[7]>=0&&p[7]<=1,"Alpha hors domaine");
        if(p[7]<1){
            exiger(transparents||i%3==0,"Triangle opaque et translucide à la fois");
            ++transparents;
        }else exiger(!transparents,"Les translucides doivent suivre les opaques");
    }
    b.opaques=b.nombre-transparents;
    unsigned char sha[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256(b.sommets.contents,CC_LONG(octets),sha);
    std::printf("{\"triangles\":%lu,\"sommets\":%lu,\"octets\":%lu,\"alpha_non_unitaire\":%zu,\"sha256\":\"",
                (unsigned long)(b.nombre/3),(unsigned long)b.nombre,(unsigned long)octets,transparents);
    for(auto h:sha)std::printf("%02x",unsigned(h));
    std::printf("\"}\n");
}

// Export par le GPU à partir de la texture de B, après la comparaison brute.
void finir(id<MTLCommandBuffer> cmd);
void exporter(const Banc& b) {
    if(!b.capture.length)return;
    __attribute__((objc_precise_lifetime)) id<MTLBuffer> rgba=[b.gpu newBufferWithLength:W*H*4 options:MTLResourceStorageModeShared];
    exiger(rgba!=nil,"Allocation de la capture impossible");
    auto cmd=[b.file commandBuffer];
    auto e=[cmd computeCommandEncoder];
    [e setComputePipelineState:b.apercu];
    [e setTexture:b.sorties[1].c atIndex:0];
    [e setBuffer:rgba offset:0 atIndex:0];
    [e dispatchThreadgroups:MTLSizeMake((W+7)/8,(H+7)/8,1) threadsPerThreadgroup:MTLSizeMake(8,8,1)];
    [e endEncoding];
    finir(cmd);
    auto donnees=CGDataProviderCreateWithData(nullptr,rgba.contents,rgba.length,nullptr);
    auto espace=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    exiger(donnees&&espace,"Construction de l'aperçu impossible");
    auto image=CGImageCreate(W,H,8,32,W*4,espace,kCGImageAlphaNoneSkipLast,donnees,nullptr,false,kCGRenderingIntentDefault);
    exiger(image!=nullptr,"Construction des pixels impossible");
    auto destination=CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:b.capture],CFSTR("public.png"),1,nullptr);
    exiger(destination!=nullptr,"Destination PNG inaccessible");
    CGImageDestinationAddImage(destination,image,nullptr);
    exiger(CGImageDestinationFinalize(destination),"Écriture PNG impossible");
    CFRelease(destination);
    CGImageRelease(image);
    CGColorSpaceRelease(espace);
    CGDataProviderRelease(donnees);
    std::printf("{\"capture\":\"Metal AgX, exposition 1, PNG RVB 8 bits\"}\n");
}
void preparer(Banc& b,NSString* chemin,const char* triangles) {
    b.gpu=MTLCreateSystemDefaultDevice();
    exiger(b.gpu&&[b.gpu supportsFamily:MTLGPUFamilyApple4]&&[b.gpu supportsTextureSampleCount:4],
           "Ce banc demande une puce Apple avec mémoire de tuile et MSAA 4×");
    charger(b,triangles);
    b.file=[b.gpu newCommandQueue];
    exiger(b.file!=nil,"File de commandes indisponible");
    NSError* err=nil;
    auto source=[NSString stringWithContentsOfFile:chemin encoding:NSUTF8StringEncoding error:&err];
    exiger(source!=nil,"Lecture du source Metal impossible",err);
    auto opts=[MTLCompileOptions new];
    opts.languageVersion=MTLLanguageVersion3_1;
    opts.mathMode=MTLMathModeSafe;
    opts.mathFloatingPointFunctions=MTLMathFloatingPointFunctionsPrecise;
    auto lib=[b.gpu newLibraryWithSource:source options:opts error:&err];
    exiger(lib!=nil,"Compilation du source Metal impossible",err);
    auto pipeline=[&](NSString* fonction,NSUInteger echantillons,bool transparent=false) {
        auto d=[MTLRenderPipelineDescriptor new];
        d.label=fonction;
        d.vertexFunction=[lib newFunctionWithName:echantillons==4?@"voiture":@"ecran"];
        d.fragmentFunction=[lib newFunctionWithName:fonction];
        d.rasterSampleCount=echantillons;
        d.colorAttachments[0].pixelFormat=RGBA;
        if(transparent){
            auto c=d.colorAttachments[0];
            c.blendingEnabled=YES;
            c.sourceRGBBlendFactor=MTLBlendFactorSourceAlpha;
            c.destinationRGBBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
            c.sourceAlphaBlendFactor=MTLBlendFactorOne;
            c.destinationAlphaBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
        }
        d.depthAttachmentPixelFormat=Z;
        NSError* cause=nil;
        auto p=[b.gpu newRenderPipelineStateWithDescriptor:d error:&cause];
        exiger(p!=nil,"Création du pipeline de rendu impossible",cause);
        return p;
    };
    b.voiture=pipeline(@"peinture",4);
    b.vitre=pipeline(@"peinture",4,true);
    b.relire=pipeline(@"relire",1);
    b.regard=[b.gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:@"regardSepare"] error:&err];
    exiger(b.regard!=nil,"Création du pipeline REGARD impossible",err);
    if(b.capture.length){
        b.apercu=[b.gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:@"apercu"] error:&err];
        exiger(b.apercu!=nil,"Création du pipeline de capture impossible",err);
    }
    auto td=[MTLTileRenderPipelineDescriptor new];
    td.label=@"résolution HDR sur tuile";
    td.tileFunction=[lib newFunctionWithName:b.enPlace?@"couleurEnPlace":@"couleurLocale"];
    td.rasterSampleCount=4;
    td.colorAttachments[0].pixelFormat=RGBA;
    td.threadgroupSizeMatchesTileSize=YES;
    b.tuile=[b.gpu newRenderPipelineStateWithTileDescriptor:td options:MTLPipelineOptionNone reflection:nil error:&err];
    exiger(b.tuile!=nil,"Création du pipeline de tuile impossible",err);
    auto z=[MTLDepthStencilDescriptor new];
    z.depthCompareFunction=MTLCompareFunctionAlways;
    z.depthWriteEnabled=YES;
    b.resoudre=[b.gpu newDepthStencilStateWithDescriptor:z];
    z.depthCompareFunction=MTLCompareFunctionLessEqual;
    b.profondeur=[b.gpu newDepthStencilStateWithDescriptor:z];
    z.depthWriteEnabled=NO;
    b.sansEcriture=[b.gpu newDepthStencilStateWithDescriptor:z];
    exiger(b.profondeur&&b.sansEcriture&&b.resoudre,"État de profondeur absent");
    for(int i=0;i<2;++i){
        b.msaa[i]={cible(b.gpu,RGBA,true,i==1),cible(b.gpu,Z,true,false)};
        b.sorties[i]={cible(b.gpu,RGBA,false,false,i==1&&!b.enPlace),cible(b.gpu,Z,false,false)};
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatR32Float width:CW height:CH mipmapped:NO];
        d.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
        d.storageMode=MTLStorageModePrivate;
        b.carte[i]=[b.gpu newTextureWithDescriptor:d];
        b.mesures[i]=[b.gpu newBufferWithLength:W*H*4*sizeof(float) options:MTLResourceStorageModeShared];
        exiger(b.carte[i]&&b.mesures[i],"Allocation de la carte REGARD impossible");
        std::memset(b.mesures[i].contents,0xff,b.mesures[i].length);
    }
}
void finir(id<MTLCommandBuffer> cmd) {
    [cmd commit];
    [cmd waitUntilCompleted];
    exiger(cmd.status==MTLCommandBufferStatusCompleted,"Échec d'une commande GPU",cmd.error);
}
double image(const Banc& b,int i,uint32_t audit=0) {
    @autoreleasepool {
        auto cmd=[b.file commandBuffer];
        cmd.label=i?@"B · en tuile":@"A · deux passes";
        auto p=[MTLRenderPassDescriptor renderPassDescriptor];
        auto c=p.colorAttachments[0];
        auto z=p.depthAttachment;
        c.texture=b.msaa[i].c;
        z.texture=b.msaa[i].z;
        c.clearColor=MTLClearColorMake(.024,.022,.021,1);
        z.clearDepth=1;
        c.loadAction=z.loadAction=MTLLoadActionClear;
        c.storeAction=z.storeAction=i?MTLStoreActionMultisampleResolve:MTLStoreActionStore;
        if(i){
            p.tileWidth=T;p.tileHeight=T;
            z.storeAction=MTLStoreActionStoreAndMultisampleResolve;
            if(b.enPlace)c.resolveTexture=b.sorties[i].c;
            else c.storeAction=MTLStoreActionDontCare;
            z.resolveTexture=b.sorties[i].z;
            z.depthResolveFilter=MTLMultisampleDepthResolveFilterMin;
        }
        auto enc=[cmd renderCommandEncoderWithDescriptor:p];
        exiger(enc!=nil,"Encodeur de géométrie absent");
        [enc setRenderPipelineState:b.voiture];
        [enc setVertexBuffer:b.sommets offset:0 atIndex:0];
        [enc setFrontFacingWinding:MTLWindingCounterClockwise];
        [enc setCullMode:MTLCullModeBack];
        [enc setDepthStencilState:b.profondeur];
        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:b.opaques];
        if(b.nombre>b.opaques){
            [enc setRenderPipelineState:b.vitre];
            [enc setDepthStencilState:b.sansEcriture];
            [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:b.opaques vertexCount:b.nombre-b.opaques];
        }
        if(i){
            [enc setRenderPipelineState:b.tuile];
            if(!b.enPlace)[enc setTileTexture:b.sorties[i].c atIndex:0];
            [enc dispatchThreadsPerTile:MTLSizeMake(T,T,1)];
        }
        [enc endEncoding];
        if(!i){
            auto q=[MTLRenderPassDescriptor renderPassDescriptor];
            q.colorAttachments[0].texture=b.sorties[0].c;
            q.depthAttachment.texture=b.sorties[0].z;
            q.colorAttachments[0].loadAction=q.depthAttachment.loadAction=MTLLoadActionDontCare;
            q.colorAttachments[0].storeAction=q.depthAttachment.storeAction=MTLStoreActionStore;
            auto e=[cmd renderCommandEncoderWithDescriptor:q];
            exiger(e!=nil,"Encodeur de résolution absent");
            [e setRenderPipelineState:b.relire];
            [e setDepthStencilState:b.resoudre];
            [e setFragmentTexture:b.msaa[0].c atIndex:0];
            [e setFragmentTexture:b.msaa[0].z atIndex:1];
            [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
            [e endEncoding];
        }
        {
            auto g=[cmd computeCommandEncoder];
            [g setComputePipelineState:b.regard];
            [g setTexture:b.msaa[i].z atIndex:0];
            [g setTexture:b.carte[i] atIndex:1];
            [g setBuffer:b.mesures[i] offset:0 atIndex:0];
            [g setBytes:&audit length:sizeof(audit) atIndex:1];
            [g dispatchThreadgroups:MTLSizeMake((CW+7)/8,(CH+7)/8,1) threadsPerThreadgroup:MTLSizeMake(8,8,1)];
            [g endEncoding];
        }
        finir(cmd);
        const double ms=1000.*(cmd.GPUEndTime-cmd.GPUStartTime);
        exiger(ms>0&&std::isfinite(ms),"Durée GPU indisponible");
        return ms;
    }
}
id<MTLBuffer> lire(const Banc& b,int i) {
    const Paire& s=b.sorties[i];
    auto dst=[b.gpu newBufferWithLength:finZ+pasG*CH options:MTLResourceStorageModeShared];
    exiger(dst!=nil,"Allocation du tampon de contrôle impossible");
    auto cmd=[b.file commandBuffer];
    auto e=[cmd blitCommandEncoder];
    auto copier=[&](id<MTLTexture> t,size_t offset,size_t pas) {
        [e copyFromTexture:t sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0)
                sourceSize:MTLSizeMake(t.width,t.height,1) toBuffer:dst destinationOffset:offset
                destinationBytesPerRow:pas destinationBytesPerImage:pas*t.height];
    };
    copier(s.c,0,pasC);copier(s.z,finC,pasZ);copier(b.carte[i],finZ,pasG);
    [e endEncoding];finir(cmd);
    return dst;
}
bool verifier(const Banc& b) {
    // La lecture reste en dehors des commandes chronométrées. Les pointeurs
    // restent valides jusqu'à la fin du contrôle, y compris sous ARC optimisé.
    __attribute__((objc_precise_lifetime)) id<MTLBuffer> a=lire(b,0);
    __attribute__((objc_precise_lifetime)) id<MTLBuffer> t=lire(b,1);
    const auto pa=static_cast<const uint8_t*>(a.contents),pt=static_cast<const uint8_t*>(t.contents);
    const auto da=static_cast<const float*>(b.mesures[0].contents);
    const auto dt=static_cast<const float*>(b.mesures[1].contents);
    size_t ecartC=0,ecartZ=0,partiels=0,mobiles=0,ecartBrut=0,couverture=0,erreurMin=0;
    size_t ecartUn=0,ecartDeux=0,ecartBords=0,horsDomaine=0;
    uint32_t maxUlp=0;double maxZ=0;
    size_t silhouette=0;
    uint32_t gauche=W,haut=H,droite=0,bas=0;
    CC_SHA256_CTX hash;
    CC_SHA256_Init(&hash);
    for(uint32_t y=0;y<H;++y){
        CC_SHA256_Update(&hash,pt+y*pasC,CC_LONG(W*8));
        const auto za=reinterpret_cast<const float*>(pa+finC+y*pasZ);
        const auto zt=reinterpret_cast<const float*>(pt+finC+y*pasZ);
        for(uint32_t x=0;x<W;++x){
            ecartC+=std::memcmp(pa+y*pasC+x*8,pt+y*pasC+x*8,8)!=0;
            ecartZ+=std::memcmp(za+x,zt+x,4)!=0;
            uint32_t pleins=0,nb=0;
            float proche=1.f;
            for(uint32_t j=0;j<4;j++){
                const size_t k=(y*W+x)*4+j;
                const float a=da[k],m=dt[k];
                exiger(a>=0&&a<=1&&m>=0&&std::isfinite(m),"Profondeur absente ou non finie");
                horsDomaine+=m>1;
                proche=std::min(proche,a);
                pleins+=(a<1.f);
                couverture+=(a==1)!=(m==1);
                const uint32_t au=std::bit_cast<uint32_t>(a),mu=std::bit_cast<uint32_t>(m);
                const uint32_t ulp=std::max(au,mu)-std::min(au,mu);
                maxUlp=std::max(maxUlp,ulp);maxZ=std::max(maxZ,std::abs(double(a)-m));
                nb+=(ulp>0);ecartUn+=(ulp==1);ecartDeux+=(ulp==2);
            }
            erreurMin+=proche!=za[x];
            const bool bord=pleins>0&&pleins<4;
            if(bord)ecartBords+=nb;
            if(pleins){
                ++silhouette;
                gauche=std::min(gauche,x);droite=std::max(droite,x);
                haut=std::min(haut,y);bas=std::max(bas,y);
            }
            partiels+=bord;mobiles+=pleins;ecartBrut+=nb;
        }
    }
    unsigned char sha[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256_Final(sha,&hash);
    std::printf("{\"silhouette_pixels\":%zu,\"bornes_inclusives\":[%u,%u,%u,%u],\"sha256_rgba16f_B\":\"",
                silhouette,gauche,haut,droite,bas);
    for(auto h:sha)std::printf("%02x",unsigned(h));
    std::printf("\"}\n");
    std::printf("{\"pixels\":%zu,\"partiels\":%zu,\"echantillons\":%zu,\"couverts\":%zu,"
                "\"couleurs_distinctes\":%zu,\"minima_distincts\":%zu,\"minima_invalides\":%zu,"
                "\"couverture_distincte\":%zu,\"profondeurs_brutes_distinctes\":%zu,\"dont_bords\":%zu,"
                "\"hors_domaine\":%zu,\"ulp1\":%zu,\"ulp2\":%zu,\"ulp_max\":%u,\"erreur_z_max\":%.12g}\n",
                size_t(W*H),partiels,size_t(W*H*4),mobiles,ecartC,ecartZ,erreurMin,couverture,
                ecartBrut,ecartBords,horsDomaine,ecartUn,ecartDeux,maxUlp,maxZ);
    constexpr uint32_t dx[]={0,2,1,3},dy[]={1,0,3,2};
    size_t brut=0,carte=0,bords=0,surestimes=0,sousestimes=0;
    double maxCarte=0,somme=0;
    for(uint32_t y=0;y<CH;y++){
        const auto ga=reinterpret_cast<const float*>(pa+finZ+y*pasG);
        const auto gt=reinterpret_cast<const float*>(pt+finZ+y*pasG);
        for(uint32_t x=0;x<CW;x++){
            float m=0,t=0;
            for(uint32_t j=0;j<4;j++){
                const uint32_t u=std::min(x*4+dx[j],uint32_t(W-1)),v=std::min(y*4+dy[j],uint32_t(H-1));
                bords+=(u!=x*4+dx[j]||v!=y*4+dy[j]);
                const size_t idx=(v*W+u)*4+j;
                brut+=std::memcmp(da+idx,dt+idx,4)!=0;
                m=std::max(m,da[idx]);t=std::max(t,dt[idx]);
            }
            exiger(std::isfinite(ga[x])&&std::isfinite(gt[x])&&ga[x]>0&&gt[x]>0,"Carte REGARD invalide");
            exiger((ga[x]==24.f)==(m>=1.f)&&(gt[x]==24.f)==(t>=1.f),"Fond de la carte incohérent");
            carte+=std::memcmp(ga+x,gt+x,4)!=0;
            const double e=double(gt[x])-ga[x];
            surestimes+=e>0;sousestimes+=e<0;
            maxCarte=std::max(maxCarte,std::abs(e));somme+=std::abs(e);
        }
    }
    const bool valide=!ecartC&&!ecartZ&&!erreurMin&&!couverture&&partiels>0&&!brut&&!carte&&!ecartBrut&&bords==2*CW;
    std::printf("{\"blocs\":%zu,\"lectures_bornees\":%zu,\"prises_distinctes\":%zu,"
                "\"carte_distincte\":%zu,\"surestimes\":%zu,\"sousestimes\":%zu,"
                "\"erreur_max_m\":%.12g,\"erreur_moyenne_m\":%.12g,\"identique\":%s}\n",
                size_t(CW*CH),bords,brut,carte,surestimes,sousestimes,maxCarte,somme/(CW*CH),valide?"true":"false");
    if(valide)exporter(b);
    return valide;
}
double quantile(std::vector<double> v,double p) {
    std::sort(v.begin(),v.end());
    const auto rang=p*(v.size()-1);
    const auto i=size_t(rang);
    return v[i]+(rang-i)*(v[std::min(v.size()-1,i+1)]-v[i]);
}
}

int main(int argc,char** argv) {
    @autoreleasepool {
        exiger(argc==6,"Usage : resolution resolution.metal nombre-pair hybride|enPlace triangles.bin [capture.png]");
        char* fin=nullptr;
        const long n=std::strtol(argv[2],&fin,10);
        exiger(fin&&!*fin&&n>=2&&n<=500&&n%2==0,"Nombre de paires attendu entre 2 et 500, pair");
        Banc b{};
        b.enPlace=std::strcmp(argv[3],"enPlace")==0;
        exiger(b.enPlace||std::strcmp(argv[3],"hybride")==0,"Variante inconnue");
        b.capture=[NSString stringWithUTF8String:argv[5]];
        exiger(!b.capture.length||[b.capture.pathExtension.lowercaseString isEqualToString:@"png"],"La capture doit avoir une extension .png");
        preparer(b,[NSString stringWithUTF8String:argv[1]],argv[4]);
        std::printf("{\"gpu\":\"%s\",\"largeur\":%lu,\"hauteur\":%lu,\"msaa\":4,\"paires\":%ld,\"variante\":\"%s\"}\n",
                    b.gpu.name.UTF8String,(unsigned long)W,(unsigned long)H,n,argv[3]);
        image(b,0,1);image(b,1,1);
        if(!verifier(b)){std::fprintf(stderr,"Contrôle refusé. Performances non comparées.\n");return 3;}
        for(int i=0;i<4;++i){image(b,i&1);image(b,1-(i&1));}
        std::vector<double> a,t,d;
        for(int i=0;i<n;++i){
            double ms[2];const int premier=i&1;
            ms[premier]=image(b,premier);ms[1-premier]=image(b,1-premier);
            a.push_back(ms[0]);t.push_back(ms[1]);d.push_back(ms[0]-ms[1]);
            std::printf("{\"paire\":%d,\"ordre\":\"%s\",\"A_ms\":%.6f,\"B_ms\":%.6f}\n",
                        i+1,premier?"BA":"AB",ms[0],ms[1]);
        }
        std::printf("{\"A_p50_ms\":%.6f,\"B_p50_ms\":%.6f,\"A_p95_ms\":%.6f,"
                    "\"B_p95_ms\":%.6f,\"gain_paire_p50_ms\":%.6f}\n",
                    quantile(a,.5),quantile(t,.5),quantile(a,.95),quantile(t,.95),quantile(d,.5));
        return 0;
    }
}
