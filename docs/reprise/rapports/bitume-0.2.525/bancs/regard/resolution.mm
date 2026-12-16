#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <algorithm>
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
    bool direct=false,varie=false;
    id<MTLDevice> gpu;
    id<MTLCommandQueue> file;
    id<MTLRenderPipelineState> motif[2],relire,tuile;
    id<MTLComputePipelineState> regard;
    id<MTLTexture> miroir,carte[2];
    id<MTLBuffer> mesures[2];
    id<MTLDepthStencilState> profondeur;
    Paire msaa[2],sorties[2];
};
id<MTLTexture> cible(id<MTLDevice> gpu,MTLPixelFormat format,bool multi,bool locale,bool sortieDirecte=false) {
    auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:W height:H mipmapped:NO];
    if(multi){d.textureType=MTLTextureType2DMultisample;d.sampleCount=4;}
    d.storageMode=locale?MTLStorageModeMemoryless:MTLStorageModePrivate;
    d.usage=MTLTextureUsageRenderTarget;
    if(multi&&!locale)d.usage|=MTLTextureUsageShaderRead;
    if(sortieDirecte)d.usage=MTLTextureUsageShaderWrite|MTLTextureUsageShaderRead;
    auto texture=[gpu newTextureWithDescriptor:d];
    exiger(texture!=nil,"Allocation de texture impossible");
    return texture;
}
void preparer(Banc& b,NSString* chemin) {
    b.gpu=MTLCreateSystemDefaultDevice();
    exiger(b.gpu&&[b.gpu supportsFamily:MTLGPUFamilyApple4]&&[b.gpu supportsTextureSampleCount:4],
           "Ce banc demande une puce Apple avec mémoire de tuile et MSAA 4×");
    exiger(b.gpu.supports32BitMSAA,"MSAA 32 bits par composante absent");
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
    auto pipeline=[&](NSString* fonction,NSUInteger echantillons,bool miroir=false) {
        auto d=[MTLRenderPipelineDescriptor new];
        d.label=fonction;
        d.vertexFunction=[lib newFunctionWithName:@"ecran"];
        d.fragmentFunction=[lib newFunctionWithName:fonction];
        d.rasterSampleCount=echantillons;
        d.colorAttachments[0].pixelFormat=RGBA;
        if(miroir)d.colorAttachments[1].pixelFormat=MTLPixelFormatR32Float;
        d.depthAttachmentPixelFormat=Z;
        NSError* cause=nil;
        auto p=[b.gpu newRenderPipelineStateWithDescriptor:d error:&cause];
        exiger(p!=nil,"Création du pipeline de rendu impossible",cause);
        return p;
    };
    b.motif[0]=pipeline(b.varie?@"mireParEchantillon":@"mire",4);
    b.motif[1]=pipeline(b.varie?@"localeParEchantillon":@"mireLocale",4,true);
    b.relire=pipeline(@"relire",1);
    b.regard=[b.gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:@"regardSepare"] error:&err];
    exiger(b.regard!=nil,"Création du pipeline REGARD impossible",err);
    auto td=[MTLTileRenderPipelineDescriptor new];
    td.label=@"résolution HDR sur tuile";
    td.tileFunction=[lib newFunctionWithName:b.direct?@"lectureDirecte":@"surTuile"];
    td.rasterSampleCount=4;
    td.colorAttachments[0].pixelFormat=RGBA;
    td.colorAttachments[1].pixelFormat=MTLPixelFormatR32Float;
    td.threadgroupSizeMatchesTileSize=YES;
    b.tuile=[b.gpu newRenderPipelineStateWithTileDescriptor:td options:MTLPipelineOptionNone reflection:nil error:&err];
    exiger(b.tuile!=nil,"Création du pipeline de tuile impossible",err);
    auto z=[MTLDepthStencilDescriptor new];
    z.depthCompareFunction=MTLCompareFunctionAlways;
    z.depthWriteEnabled=YES;
    b.profondeur=[b.gpu newDepthStencilStateWithDescriptor:z];
    exiger(b.profondeur!=nil,"État de profondeur absent");
    b.miroir=cible(b.gpu,MTLPixelFormatR32Float,true,true);
    for(int i=0;i<2;++i){
        b.msaa[i]={cible(b.gpu,RGBA,true,i==1),cible(b.gpu,Z,true,i==1)};
        b.sorties[i]={cible(b.gpu,RGBA,false,false,b.direct&&i==1),cible(b.gpu,Z,false,false)};
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatR32Float width:CW height:CH mipmapped:NO];
        d.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
        d.storageMode=MTLStorageModePrivate;
        b.carte[i]=[b.gpu newTextureWithDescriptor:d];
        b.mesures[i]=[b.gpu newBufferWithLength:CW*CH*4*sizeof(float) options:MTLResourceStorageModeShared];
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
        c.clearColor=MTLClearColorMake(.0625,.5,1.5,1);
        z.clearDepth=1;
        c.loadAction=z.loadAction=MTLLoadActionClear;
        c.storeAction=z.storeAction=i?MTLStoreActionMultisampleResolve:MTLStoreActionStore;
        if(i){
            p.tileWidth=T;p.tileHeight=T;
            if(!b.direct)p.threadgroupMemoryLength=64*sizeof(float);
            auto miroir=p.colorAttachments[1];
            miroir.texture=b.miroir;
            miroir.loadAction=MTLLoadActionClear;
            miroir.clearColor=MTLClearColorMake(1,0,0,0);
            miroir.storeAction=MTLStoreActionDontCare;
            if(b.direct)c.storeAction=MTLStoreActionDontCare;
            else c.resolveTexture=b.sorties[i].c;
            z.resolveTexture=b.sorties[i].z;
            z.depthResolveFilter=MTLMultisampleDepthResolveFilterMin;
        }
        auto enc=[cmd renderCommandEncoderWithDescriptor:p];
        exiger(enc!=nil,"Encodeur de mire absent");
        [enc setRenderPipelineState:b.motif[i]];
        [enc setDepthStencilState:b.profondeur];
        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
        if(i){
            [enc setRenderPipelineState:b.tuile];
            const uint32_t taille[2]={W,H};
            [enc setTileTexture:b.carte[i] atIndex:1];
            [enc setTileBuffer:b.mesures[i] offset:0 atIndex:0];
            [enc setTileBytes:&audit length:sizeof(audit) atIndex:1];
            [enc setTileBytes:taille length:sizeof(taille) atIndex:2];
            if(b.direct)[enc setTileTexture:b.sorties[i].c atIndex:0];
            else [enc setThreadgroupMemoryLength:p.threadgroupMemoryLength offset:0 atIndex:0];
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
            [e setDepthStencilState:b.profondeur];
            [e setFragmentTexture:b.msaa[0].c atIndex:0];
            [e setFragmentTexture:b.msaa[0].z atIndex:1];
            [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
            [e endEncoding];
            auto g=[cmd computeCommandEncoder];
            [g setComputePipelineState:b.regard];
            [g setTexture:b.msaa[0].z atIndex:0];
            [g setTexture:b.carte[0] atIndex:1];
            [g setBuffer:b.mesures[0] offset:0 atIndex:0];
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
    size_t ecartC=0,ecartZ=0,refus=0,partiels=0;
    double plusGrand=0;
    for(uint32_t y=0;y<H;++y){
        const auto za=reinterpret_cast<const float*>(pa+finC+y*pasZ);
        const auto zt=reinterpret_cast<const float*>(pt+finC+y*pasZ);
        for(uint32_t x=0;x<W;++x){
            const auto ca=pa+y*pasC+x*8,ct=pt+y*pasC+x*8;
            ecartC+=std::memcmp(ca,ct,8)!=0;
            ecartZ+=std::memcmp(za+x,zt+x,4)!=0;
            const uint32_t k=(x+3*y+((x+y)>>2))&31u;
            const int n=k<14?0:k==14?1:k==15?2:k<=17?3:4;
            partiels+=(n>0&&n<4);
            const uint32_t h=x*1664525u+y*1013904223u;
            const uint32_t premier=b.varie?(k==14?3:k==17?1:0):0;
            const float attendu=n?(32u+((h>>22)&255u)+premier)/512.f:1.f;
            bool mauvais=za[x]!=attendu||zt[x]!=attendu;
            const double fond[4]={.0625,.5,1.5,1};
            const double avant[4]={(1+(h&255u))/32.,(1+((h>>8)&255u))/32.,(1+((h>>16)&255u))/32.,1};
            const double u=n/(1.+2.*std::max({avant[0],avant[1],avant[2]})),v=(4-n)/4.;
            for(int j=0;j<4;++j){
                const double cible=(u*avant[j]+v*fond[j])/(u+v);
                for(const auto p:{ca,ct}){
                    __fp16 val;
                    std::memcpy(&val,p+2*j,2);
                    const double err=std::abs(static_cast<double>(val)-cible);
                    plusGrand=std::max(plusGrand,err);
                    mauvais|=!(err<=cible*.00051);
                }
            }
            refus+=mauvais;
        }
    }
    std::printf("{\"pixels\":%zu,\"partiels\":%zu,\"couleurs_distinctes\":%zu,\"profondeurs_distinctes\":%zu,"
                "\"hors_reference_cpu\":%zu,\"erreur_max_cpu\":%.9g}\n",
                size_t(W*H),partiels,ecartC,ecartZ,refus,plusGrand);
    const auto da=static_cast<const float*>(b.mesures[0].contents);
    const auto dt=static_cast<const float*>(b.mesures[1].contents);
    constexpr uint32_t dx[]={0,2,1,3},dy[]={1,0,3,2};
    size_t brut=0,carte=0,rejets=0,bords=0,effetMin=0;
    for(uint32_t y=0;y<CH;y++){
        const auto ga=reinterpret_cast<const float*>(pa+finZ+y*pasG);
        const auto gt=reinterpret_cast<const float*>(pt+finZ+y*pasG);
        for(uint32_t x=0;x<CW;x++){
            float m=0,avecMin=0;
            bool incorrect=false;
            for(uint32_t j=0;j<4;j++){
                const uint32_t u=std::min(x*4+dx[j],uint32_t(W-1)),v=std::min(y*4+dy[j],uint32_t(H-1));
                bords+=(u!=x*4+dx[j]||v!=y*4+dy[j]);
                const uint32_t h=u*1664525u+v*1013904223u;
                const uint32_t k=(u+3*v+((u+v)>>2))&31u;
                const uint32_t masque=k<14?0:k==14?8:k==15?5:k==16?7:k==17?14:15;
                const float avant=(32u+((h>>22)&255u))/512.f;
                const float attendu=(masque&(1u<<j))?avant+(b.varie?j/512.f:0.f):1.f;
                const size_t idx=(y*CW+x)*4+j;
                brut+=std::memcmp(da+idx,dt+idx,4)!=0;
                incorrect|=da[idx]!=attendu||dt[idx]!=attendu;
                m=std::max(m,attendu);
                const uint32_t premier=b.varie?(k==14?3:k==17?1:0):0;
                avecMin=std::max(avecMin,masque?avant+premier/512.f:1.f);
            }
            effetMin+=avecMin!=m;
            const double n=.04,f=230;
            const double cible=m>=1?f:2*f*n/(f+n-(2*m-1)*(f-n));
            carte+=std::memcmp(ga+x,gt+x,4)!=0;
            rejets+=incorrect||!(std::abs(ga[x]-cible)<=2e-6*cible&&std::abs(gt[x]-cible)<=2e-6*cible);
        }
    }
    std::printf("{\"blocs\":%zu,\"profondeurs_brutes\":%zu,\"lectures_bornees\":%zu,"
                "\"brutes_distinctes\":%zu,\"carte_distincte\":%zu,\"blocs_hors_cpu\":%zu,"
                "\"blocs_perdus_avec_min\":%zu}\n",
                size_t(CW*CH),size_t(CW*CH*4),bords,brut,carte,rejets,effetMin);
    return !ecartC&&!ecartZ&&!refus&&partiels>0&&!brut&&!carte&&!rejets&&bords==2*CW&&effetMin>0;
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
        exiger(argc==5,"Usage : resolution chemin-vers-resolution.metal nombre-pair partage|direct pixel|echantillon");
        char* fin=nullptr;
        const long n=std::strtol(argv[2],&fin,10);
        exiger(fin&&!*fin&&n>=2&&n<=500&&n%2==0,"Nombre de paires attendu entre 2 et 500, pair");
        Banc b{};
        b.direct=std::strcmp(argv[3],"direct")==0;
        exiger(b.direct||std::strcmp(argv[3],"partage")==0,"Variante inconnue");
        b.varie=std::strcmp(argv[4],"echantillon")==0;
        exiger(b.varie||std::strcmp(argv[4],"pixel")==0,"Fréquence de la mire inconnue");
        preparer(b,[NSString stringWithUTF8String:argv[1]]);
        std::printf("{\"gpu\":\"%s\",\"largeur\":%lu,\"hauteur\":%lu,\"msaa\":4,\"paires\":%ld,\"variante\":\"%s\",\"mire\":\"%s\"}\n",
                    b.gpu.name.UTF8String,(unsigned long)W,(unsigned long)H,n,argv[3],argv[4]);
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
