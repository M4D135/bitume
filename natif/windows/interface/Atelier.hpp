#pragma once
#include "Peintre.hpp"
#include "../../macos/Canopee.hpp"

namespace bitume::ui {
struct Generateur {
    uint32_t e;
    float operator()(){e^=e<<13;e^=e>>17;e^=e<<5;return (e>>8)*(1.f/16777216);}
};
// Silhouettes, relief et pneumatiques sont les mêmes calculs que dans
// macos/Diorama.hpp et macos/Controles.hpp, écrits ici en BGRA pour Direct2D.
struct Atelier {
    using Image=ComPtr<ID2D1Bitmap>;
    Image sol;
    static constexpr size_t nuances=4;
    std::array<Image,essences.size()*nuances> arbres;
    std::array<Image,4> roues;
    static Image transferer(ID2D1RenderTarget* cible,const std::vector<uint32_t>& pixels,int w,int h){
        Image image;
        auto format=D2D1::BitmapProperties(D2D1::PixelFormat(DXGI_FORMAT_B8G8R8A8_UNORM,D2D1_ALPHA_MODE_PREMULTIPLIED));
        verifierDessin(cible->CreateBitmap(D2D1::SizeU(w,h),pixels.data(),UINT32(w*4),format,&image));
        return image;
    }
    void preparer(ID2D1RenderTarget* cible){
        if(!sol)sol=talus(cible);
        if(arbres.back())return;
        constexpr int cote=512,n=128;
        std::vector<uint32_t> source(cote*cote),pixels(n*n);
        for(size_t espece=0;espece<essences.size();++espece){
            Botanique::dessiner(source.data(),cote,espece);
            for(size_t nuance=0;nuance<nuances;++nuance){
                const float automne=(espece==2?.07f:.10f)+nuance*(espece==2?.035f:.17f);
                for(int y=0;y<n;y++)for(int x=0;x<n;x++){
                    int ix=(nuance&1)?n-1-x:x;
                    // Réduction 4 × 4 prémultipliée. Botanique stocke du RGBA.
                    uint32_t r=0,v=0,b=0,a=0;
                    for(int j=0;j<4;j++)for(int i=0;i<4;i++){
                        uint32_t q=source[(y*4+j)*cote+ix*4+i];
                        r+=q&255;v+=(q>>8)&255;b+=(q>>16)&255;a+=q>>24;
                    }
                    pixels[y*n+x]=(a/16)<<24|(r/16)<<16|(v/16)<<8|(b/16);
                }
                for(int y=0;y<n;y++)for(int x=0;x<n;x++){
                    int i=y*n+x;
                    uint32_t q=pixels[i],alpha=q>>24;
                    if(!alpha)continue;
                    float r=(q>>16)&255,v=(q>>8)&255,b=q&255;
                    float feuilles=std::clamp(2*v-r-b,0.f,v)*automne;
                    float jour=x+3<n?float(pixels[i+3]>>24):0.f;
                    float bord=std::max(0.f,float(alpha)-jour)*(.07f+.21f*x/n);
                    float gain=.77f+.31f*x/n+.045f*nuance;
                    auto canal=[&](float teinte){return uint32_t(std::clamp(teinte+.5f,0.f,float(alpha)));};
                    pixels[i]=alpha<<24|canal(gain*(r+1.12f*feuilles)+bord)<<16|
                                canal(gain*(v-.23f*feuilles)+.69f*bord)<<8|canal(gain*(b-.12f*feuilles)+.24f*bord);
                }
                arbres[espece*nuances+nuance]=transferer(cible,pixels,n,n);
            }
        }
    }
    static Image talus(ID2D1RenderTarget* cible){
        constexpr int w=1024,h=512;
        Generateur rand{271828};
        std::vector<float> z(w*h);
        float gain=1;
        for(int pas=128;pas>=2;pas/=2,gain*=.68f){
            int colonnes=w/pas+1,rangees=2*h/pas+1;
            std::vector<float> n(colonnes*rangees);
            for(auto& q:n)q=gain*(rand()-.5f);
            for(int y=0;y<h;y++){
                float ty=2.f*y/pas;
                int debut=int(ty)*colonnes;
                for(int x=0;x<w;x++){
                    float tx=float(x)/pas;
                    int j=debut+int(tx);
                    float g=n[j]+(n[j+colonnes]-n[j])*(ty-int(ty));
                    float d=n[j+1]+(n[j+1+colonnes]-n[j+1])*(ty-int(ty));
                    z[y*w+x]+=g+(d-g)*(tx-int(tx));
                }
            }
        }
        std::vector<uint32_t> pixels(w*h);
        for(int y=0;y<h;y++)for(int x=0;x<w;x++){
            int t=y*w+x;
            float pente=z[t]-z[std::max(0,y-1)*w+std::min(w-1,x+2)];
            float lumiere=std::clamp(.49f+pente*2.7f+.35f*(rand()-.5f),0.f,1.f);
            float roche=std::clamp((z[t]-.18f)*6,0.f,1.f);
            float opacite=.31f+.46f*roche;
            auto canal=[&](float a,float b){return unsigned((a+b*lumiere)*opacite);};
            pixels[t]=unsigned(255*opacite)<<24|canal(37,156)<<16|canal(29,124)<<8|canal(18,70+65*roche);
        }
        return transferer(cible,pixels,w,h);
    }
    static float sillon(int type,float u,float v){
        auto cycle=[](float x){return std::abs(x-std::round(x));};
        auto relief=[](float d,float largeur){return std::clamp(.5f+22.f*(largeur-d),0.f,1.f);};
        float a=std::abs(u);
        if(type==0)return 0;
        if(type==1){
            float d=std::min(std::abs(a-.13f),std::abs(a-.34f));
            return std::max(relief(d,.015f),.42f*relief(cycle((v+.3f*a)*9),.022f));
        }
        if(type==2){
            float arc=v-.86f*a+.57f*a*a;
            float s=relief(cycle(arc*4.45f),.097f);
            float b=relief(cycle((arc+.11f+.17f*a)*4.45f),.063f)*std::clamp((a-.08f)*18,0.f,1.f);
            return std::max(std::max(s,b),relief(a,.012f));
        }
        float i=std::floor(u*6);
        float s=relief(cycle((u+.014f*sinf(v*31))*6),.083f);
        float b=relief(cycle(v*6.4f+.093f*i),.093f);
        return std::max(std::max(s,b),.39f*relief(cycle(v*31.4f+.36f*i+1.4f*sinf(u*45)),.055f));
    }
    static Image fabriquer(ID2D1RenderTarget* cible,int type){
        constexpr int w=384,h=460;
        std::vector<uint32_t> pixels(w*h);
        const float sinus=type==2?.18f:type==3?.29f:.34f,cosinus=sqrtf(1-sinus*sinus);
        Generateur bruit{uint32_t(198348+type)};
        for(int j=0;j<h;j++){
            float y=(h*.5f-j-.5f)/224.f;
            if(fabsf(y)>=1)continue;
            for(int i=0;i<w;i++){
                float x=(i+.5f-w*.5f)/224.f;
                float z=std::min((sqrtf(1-y*y)+sinus*x)/cosinus,(.57f-cosinus*x)/sinus);
                float u=0,q=0,r=0,a=0,b=0,d=1;
                // Congé de 0,14 rayon entre le flanc et l’épaulement.
                for(int n=0;n<16;n++){
                    u=cosinus*x+sinus*z;q=cosinus*z-sinus*x;r=sqrtf(q*q+y*y);
                    a=std::max(0.f,fabsf(u)-.43f);b=std::max(0.f,r-.86f);
                    d=sqrtf(a*a+b*b)-.14f;
                    if(d<.0002f||d>1)break;
                    z-=d;
                }
                if(d>.0008f)continue;
                float v=atan2f(y,q),flanc=std::min(1.f,a/.14f);
                float s=sillon(type,u,v)*(1-flanc);
                float du=sillon(type,u+.006f,v)-sillon(type,u-.006f,v);
                float dv=sillon(type,u,v+.008f)-sillon(type,u,v-.008f);
                float nr=b/.14f,nu=std::copysign(flanc,u)+du*(1-flanc)*1.3f;
                float ny=(nr*y+dv*q*1.1f)/std::max(.01f,r),nq=(nr*q-dv*y*1.1f)/std::max(.01f,r);
                float nx=nu*cosinus-nq*sinus,nz=nu*sinus+nq*cosinus;
                float norm=1/std::max(.0001f,sqrtf(nx*nx+ny*ny+nz*nz));
                nx*=norm;ny*=norm;nz*=norm;
                float soleil=std::max(0.f,nx*.49f+ny*.815f-nz*.27f);
                float spot=std::max(0.f,-nx*.16f+ny*.814f+nz*.556f);
                float bord=powf(1-std::clamp(nz,0.f,1.f),4);
                float grain=bruit(),clair=15+11*grain+23*std::max(0.f,ny)+33*soleil;
                float reflet=88*powf(spot,15)+soleil*bord*175+21*bord;
                // Lèvres de moulage, anneau intérieur et cavité du talon.
                if(r<.89f){
                    float anneaux=expf(-fabsf(r-.64f)*98)+.46f*expf(-fabsf(r-.80f)*118);
                    reflet+=anneaux*(40+36*y);clair*=.59f+.23f*y;
                    if(r<.60f){reflet=8+14*std::max(.0f,-y);clair=3+grain*5;}
                }
                if(type==3)clair+=70*nr*std::max(0.f,.44f+ny*.45f)*(.38f+bruit());
                if(grain>.992f&&r>.85f)reflet+=90*(1+y)*bruit();
                float ombre=(1-.84f*s)*(.68f+.32f*std::max(.0f,y+.53f));
                auto canal=[&](float t){return uint32_t(std::clamp(t*ombre,0.f,255.f));};
                pixels[j*w+i]=0xff000000u|(canal(clair+reflet*1.12f)<<16)|(canal(clair*.91f+reflet*.86f)<<8)|canal(clair*.88f+reflet*.64f);
            }
        }
        return transferer(cible,pixels,w,h);
    }
    void pneusStand(ID2D1RenderTarget* cible){
        for(int i=0;i<4;i++)if(!roues[i])roues[i]=fabriquer(cible,i);
    }
};
}
