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
constexpr auto RGBA=MTLPixelFormatRGBA16Float, Z=MTLPixelFormatDepth32Float;
constexpr size_t pasC=(W*8+255)&~size_t(255), pasZ=(W*4+255)&~size_t(255);
constexpr size_t finC=pasC*H;

void exiger(bool ok,const char* quoi,NSError* erreur=nil) {
    if(ok)return;
    std::fprintf(stderr,"%s%s%s\n",quoi,erreur?" — ":"",erreur?erreur.localizedDescription.UTF8String:"");
    std::exit(2);
}
struct Paire { id<MTLTexture> c,z; };
struct Banc {
    id<MTLDevice> gpu;
    id<MTLCommandQueue> file;
    id<MTLRenderPipelineState> motif,relire,tuile;
    id<MTLDepthStencilState> profondeur;
    Paire msaa[2],sorties[2];
};
id<MTLTexture> cible(id<MTLDevice> gpu,MTLPixelFormat format,bool multi,bool locale) {
    auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:W height:H mipmapped:NO];
    if(multi){d.textureType=MTLTextureType2DMultisample;d.sampleCount=4;}
    d.storageMode=locale?MTLStorageModeMemoryless:MTLStorageModePrivate;
    d.usage=MTLTextureUsageRenderTarget;
    if(multi&&!locale)d.usage|=MTLTextureUsageShaderRead;
    auto texture=[gpu newTextureWithDescriptor:d];
    exiger(texture!=nil,"Allocation de texture impossible");
    return texture;
}
void preparer(Banc& b,NSString* chemin) {
    b.gpu=MTLCreateSystemDefaultDevice();
    exiger(b.gpu&&[b.gpu supportsFamily:MTLGPUFamilyApple4]&&[b.gpu supportsTextureSampleCount:4],
           "Ce banc demande une puce Apple avec mémoire de tuile et MSAA 4×");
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
    auto pipeline=[&](NSString* fonction,NSUInteger echantillons) {
        auto d=[MTLRenderPipelineDescriptor new];
        d.label=fonction;
        d.vertexFunction=[lib newFunctionWithName:@"ecran"];
        d.fragmentFunction=[lib newFunctionWithName:fonction];
        d.rasterSampleCount=echantillons;
        d.colorAttachments[0].pixelFormat=RGBA;
        d.depthAttachmentPixelFormat=Z;
        NSError* cause=nil;
        auto p=[b.gpu newRenderPipelineStateWithDescriptor:d error:&cause];
        exiger(p!=nil,"Création du pipeline de rendu impossible",cause);
        return p;
    };
    b.motif=pipeline(@"mire",4);
    b.relire=pipeline(@"relire",1);
    auto td=[MTLTileRenderPipelineDescriptor new];
    td.label=@"résolution HDR sur tuile";
    td.tileFunction=[lib newFunctionWithName:@"surTuile"];
    td.rasterSampleCount=4;
    td.colorAttachments[0].pixelFormat=RGBA;
    td.threadgroupSizeMatchesTileSize=YES;
    b.tuile=[b.gpu newRenderPipelineStateWithTileDescriptor:td options:MTLPipelineOptionNone reflection:nil error:&err];
    exiger(b.tuile!=nil,"Création du pipeline de tuile impossible",err);
    auto z=[MTLDepthStencilDescriptor new];
    z.depthCompareFunction=MTLCompareFunctionAlways;
    z.depthWriteEnabled=YES;
    b.profondeur=[b.gpu newDepthStencilStateWithDescriptor:z];
    exiger(b.profondeur!=nil,"État de profondeur absent");
    for(int i=0;i<2;++i){
        b.msaa[i]={cible(b.gpu,RGBA,true,i==1),cible(b.gpu,Z,true,i==1)};
        b.sorties[i]={cible(b.gpu,RGBA,false,false),cible(b.gpu,Z,false,false)};
    }
}
void finir(id<MTLCommandBuffer> cmd) {
    [cmd commit];
    [cmd waitUntilCompleted];
    exiger(cmd.status==MTLCommandBufferStatusCompleted,"Échec d'une commande GPU",cmd.error);
}
double image(const Banc& b,int i) {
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
            c.resolveTexture=b.sorties[i].c;
            z.resolveTexture=b.sorties[i].z;
            z.depthResolveFilter=MTLMultisampleDepthResolveFilterMin;
        }
        auto enc=[cmd renderCommandEncoderWithDescriptor:p];
        exiger(enc!=nil,"Encodeur de mire absent");
        [enc setRenderPipelineState:b.motif];
        [enc setDepthStencilState:b.profondeur];
        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
        if(i){
            [enc setRenderPipelineState:b.tuile];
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
        }
        finir(cmd);
        const double ms=1000.*(cmd.GPUEndTime-cmd.GPUStartTime);
        exiger(ms>0&&std::isfinite(ms),"Durée GPU indisponible");
        return ms;
    }
}
id<MTLBuffer> lire(const Banc& b,const Paire& s) {
    auto dst=[b.gpu newBufferWithLength:finC+pasZ*H options:MTLResourceStorageModeShared];
    exiger(dst!=nil,"Allocation du tampon de contrôle impossible");
    auto cmd=[b.file commandBuffer];
    auto e=[cmd blitCommandEncoder];
    auto copier=[&](id<MTLTexture> t,size_t offset,size_t pas) {
        [e copyFromTexture:t sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0)
                sourceSize:MTLSizeMake(W,H,1) toBuffer:dst destinationOffset:offset
                destinationBytesPerRow:pas destinationBytesPerImage:pas*H];
    };
    copier(s.c,0,pasC);copier(s.z,finC,pasZ);
    [e endEncoding];finir(cmd);
    return dst;
}
bool verifier(const Banc& b) {
    // La lecture reste en dehors des commandes chronométrées. Les pointeurs
    // restent valides jusqu'à la fin du contrôle, y compris sous ARC optimisé.
    __attribute__((objc_precise_lifetime)) id<MTLBuffer> a=lire(b,b.sorties[0]);
    __attribute__((objc_precise_lifetime)) id<MTLBuffer> t=lire(b,b.sorties[1]);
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
            const uint32_t k=(x+3*y)&31u;
            const int n=k<14?0:k==14?1:k==15?2:k<=17?3:4;
            partiels+=(n>0&&n<4);
            const float attendu=n?.25f:1.f;
            bool mauvais=za[x]!=attendu||zt[x]!=attendu;
            const uint32_t h=x*1664525u+y*1013904223u;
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
    return !ecartC&&!ecartZ&&!refus&&partiels>0;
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
        exiger(argc==3,"Usage : resolution chemin-vers-resolution.metal nombre-pair");
        char* fin=nullptr;
        const long n=std::strtol(argv[2],&fin,10);
        exiger(fin&&!*fin&&n>=2&&n<=500&&n%2==0,"Nombre de paires attendu entre 2 et 500, pair");
        Banc b{};
        preparer(b,[NSString stringWithUTF8String:argv[1]]);
        std::printf("{\"gpu\":\"%s\",\"largeur\":%lu,\"hauteur\":%lu,\"msaa\":4,\"paires\":%ld}\n",
                    b.gpu.name.UTF8String,(unsigned long)W,(unsigned long)H,n);
        image(b,0);image(b,1);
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
