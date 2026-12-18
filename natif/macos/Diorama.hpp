#pragma once
#include "Tableau.hpp"
#include "Canopee.hpp"
#include <algorithm>
#include <array>
#include <cmath>
#include <atomic>
#include <memory>
#include <mutex>
#include <dispatch/dispatch.h>

namespace bitume {
// Les coupes, la ligne et le relief sont projetés depuis le circuit jouable.
// Le dessin possède une copie immuable du catalogue, indépendante de la séance.
struct AtelierDiorama {
    struct Tuile {
        const int numero;
        Carte carte{};
        std::atomic<bool> prete{false};
        explicit Tuile(int i):numero(i){}
    };
private:
    struct P {float x,y;};
    using Ligne=std::vector<P>;
    struct Plan {
        Ligne ruban,bord;
        float angle=0,altitude=0,virages=0,vitesse=0;
        explicit Plan(const Circuit& c){
            const auto& points=c.points;
            float cout=1e8f,x0=0,x1=0,z0=0,z1=0,bas=1e8f,haut=-bas;
            for(int k=-18;k<18;k++){
                float a=k*.08726646f,cs=cosf(a),sn=sinf(a);
                float g=1e8f,d=-g,b=g,h=d;
                for(auto& q:points){
                    float x=cs*q.x-sn*q.z,z=sn*q.x+cs*q.z;
                    g=std::min(g,x);d=std::max(d,x);b=std::min(b,z);h=std::max(h,z);
                }
                float critere=fabsf(logf((d-g)/(h-b)/1.44f))+.004f*std::abs(k+5);
                if(critere<cout){angle=a;cout=critere;x0=g;x1=d;z0=b;z1=h;}
            }
            for(size_t i=0;i<points.size();i++){
                auto& q=points[i];
                bas=std::min(bas,q.y);haut=std::max(haut,q.y);
                if(i<c.consignes.size())vitesse+=c.consignes[i][1];
                if(i)virages+=fabsf(q.droitX*points[i-1].droitZ-q.droitZ*points[i-1].droitX);
            }
            vitesse/=points.size();altitude=haut-bas;
            float cs=cosf(angle),sn=sinf(angle),g=1e8f,d=-g,b=g,h=d;
            for(auto& q:points){
                float x=(cs*q.x-sn*q.z-.5f*(x0+x1))/(x1-x0);
                float z=(sn*q.x+cs*q.z-.5f*(z0+z1))/(z1-z0);
                float k=1/(1-.36f*z),relief=(q.y-bas)*std::min(1.7f,75/std::max(1.f,altitude));
                P a{x*k,(z*365-relief)*k};
                g=std::min(g,a.x);d=std::max(d,a.x);b=std::min(b,a.y);h=std::max(h,a.y);
                ruban.push_back(a);
            }
            for(auto& a:ruban){a.x=824*(a.x-g)/(d-g)-412;a.y=332*(a.y-b)/(h-b)-166;}
            // Enveloppe convexe arrondie du socle, tangente aux virages extérieurs.
            for(int i=0;i<80;i++){
                float a=.078539816f*i,x=cosf(a),y=sinf(a),max=-1e8f;P pt{};
                for(auto q:ruban)if(float dot=q.x*x+q.y*y;dot>max){pt=q;max=dot;}
                bord.push_back({pt.x+x*79,pt.y+y*47});
            }
            for(int iter=0;iter<3;iter++){
                auto prec=bord;
                for(int i=0;i<80;i++){
                    auto a=prec[(i+79)%80],b=prec[i],d=prec[(i+1)%80];
                    bord[i]={(a.x+2*b.x+d.x)*.25f,(a.y+2*b.y+d.y)*.25f};
                }
            }
        }
    };
    static CGPathRef chemin(const Ligne& ligne,bool fermer=true){
        auto t=CGPathCreateMutable();CGPathMoveToPoint(t,nullptr,ligne[0].x,ligne[0].y);
        auto a=ligne.front();
        for(size_t i=1;i<ligne.size();i++){
            auto q=ligne[i];float x=q.x-a.x,y=q.y-a.y;
            if(i+1<ligne.size()&&x*x+y*y<3.5f)continue;
            CGPathAddLineToPoint(t,nullptr,q.x,q.y);a=q;
        }
        if(fermer)CGPathCloseSubpath(t);
        return t;
    }
    static void fondu(CGContextRef ctx,float x,float y,float a,float b,uint32_t debut,uint32_t fin){
        auto cs=CGColorSpaceCreateDeviceRGB();
        auto r=[](unsigned n){return (n&255)/255.;};
        CGFloat tons[]={r(debut>>16),r(debut>>8),r(debut),1,r(fin>>16),r(fin>>8),r(fin),1};
        auto g=CGGradientCreateWithColorComponents(cs,tons,nullptr,2);
        CGContextDrawLinearGradient(ctx,g,{x,y},{a,b},kCGGradientDrawsBeforeStartLocation|kCGGradientDrawsAfterEndLocation);
        CGGradientRelease(g);CGColorSpaceRelease(cs);
    }
    // Relief en lumière rasante, partagé par les trois îlots. Les hautes
    // fréquences dessinent la pierraille sur les affleurements et le grain du sol.
    CGImageRef terrain=nullptr;
    static CGImageRef talus(CGColorSpaceRef cs){
        constexpr int w=1024,h=512;
        Hasard rand{271828};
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
        auto ctx=CGBitmapContextCreate(nullptr,w,h,8,w*4,cs,uint32_t(kCGBitmapByteOrder32Little)|kCGImageAlphaPremultipliedFirst);
        verifier(ctx,"Initialisation du relief de la miniature impossible");
        auto pixels=static_cast<uint32_t*>(CGBitmapContextGetData(ctx));
        for(int y=0;y<h;y++)for(int x=0;x<w;x++){
            int t=y*w+x;
            float pente=z[t]-z[std::max(0,y-1)*w+std::min(w-1,x+2)];
            float lumiere=std::clamp(.49f+pente*2.7f+.35f*(rand()-.5f),0.f,1.f);
            float roche=std::clamp((z[t]-.18f)*6,0.f,1.f);
            float opacite=.31f+.46f*roche;
            auto canal=[&](float a,float b){return unsigned((a+b*lumiere)*opacite);};
            pixels[t]=unsigned(255*opacite)<<24|canal(37,156)<<16|canal(29,124)<<8|canal(18,70+65*roche);
        }
        auto image=CGBitmapContextCreateImage(ctx);CGContextRelease(ctx);return image;
    }
    // Les mêmes dessins qu’en piste. Quatre variations par essence sont
    // préparées une seule fois, avant le dessin du premier îlot.
    static constexpr int coteBois(size_t espece){return espece==3?96:160;}
    static constexpr size_t nuances=4;
    std::array<CGImageRef,essences.size()*nuances> arbres{};
    static CGImageRef lumiere(CGImageRef silhouette,size_t espece,size_t nuance){
        const int n=coteBois(espece);
        auto cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        auto ctx=CGBitmapContextCreate(nullptr,n,n,8,n*4,cs,uint32_t(kCGBitmapByteOrder32Little)|kCGImageAlphaPremultipliedFirst);
        CGColorSpaceRelease(cs);
        if(!ctx)return nullptr;
        if(nuance&1){CGContextTranslateCTM(ctx,n,0);CGContextScaleCTM(ctx,-1,1);}
        CGContextDrawImage(ctx,CGRectMake(0,0,n,n),silhouette);
        auto pixels=static_cast<uint32_t*>(CGBitmapContextGetData(ctx));
        const float automne=(espece==2?.07f:.10f)+nuance*(espece==2?.035f:.17f);
        // Travailler en couleur prémultipliée. L’or suit le feuillage, laisse
        // le tronc intact et vient de droite même sur une silhouette retournée.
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
        auto image=CGBitmapContextCreateImage(ctx);CGContextRelease(ctx);return image;
    }
    void ramure(){
        if(!terrain){
            auto cs=CGColorSpaceCreateDeviceRGB();
            terrain=talus(cs);CGColorSpaceRelease(cs);
            verifier(terrain,"Relief de la miniature indisponible");
        }
        for(size_t espece=0;espece<arbres.size()/nuances;espece++){
            size_t debut=espece*nuances;
            if(arbres[debut+nuances-1])continue;
            auto silhouette=silhouetteBois(espece,coteBois(espece));
            verifier(silhouette,"Image de végétation de la miniature indisponible");
            for(size_t k=0;k<nuances;k++){
                auto& image=arbres[debut+k];
                if(!image)image=lumiere(silhouette,espece,k);
                if(!image)break;
            }
            CGImageRelease(silhouette);
            verifier(arbres[debut+nuances-1],"Préparation de la végétation de la miniature impossible");
        }
    }
    static void ombre(CGContextRef ctx,float taille,float profondeur,float force){
        auto cs=CGColorSpaceCreateDeviceRGB();CGFloat rgba[]={.04,.018,.01,force};
        auto c=CGColorCreate(cs,rgba);
        CGContextSetShadowWithColor(ctx,CGSizeMake(-taille*.3f,profondeur),taille,c);
        CGColorRelease(c);CGColorSpaceRelease(cs);
    }
    void ile(Peintre& p,const Circuit& c,const Plan& plan,float x,float y,float taille){
        auto ctx=p.ctx;CGContextSaveGState(ctx);CGContextTranslateCTM(ctx,x,y);
        CGContextScaleCTM(ctx,taille,taille);
        auto base=chemin(plan.bord),piste=chemin(plan.ruban,!c.ouvert);
        auto visible=[&](float px){return x+px*taille>-33&&x+px*taille<1545;};
        auto trait=[&](CGPathRef t,float largeur,unsigned ton,float alpha=1.f){
            p.couleur(ton,alpha);CGContextAddPath(ctx,t);CGContextSetLineWidth(ctx,largeur);CGContextStrokePath(ctx);
        };
        for(int k:{26,23,5,2}){
            CGContextSaveGState(ctx);CGContextTranslateCTM(ctx,0,k);
            if(k==26){
                ombre(ctx,taille>.9f?21:10,15,1);
                p.couleur(0x130e0b);CGContextAddPath(ctx,base);CGContextFillPath(ctx);
                trait(base,1.4f,0x77583e);
            }else{
                CGContextAddPath(ctx,base);CGContextClip(ctx);
                fondu(ctx,-380,110,420,-80,k==23?0x201610:k==5?0x493326:0x765741,
                      k==23?0x553928:k==5?0x845d43:0xe9ac68);
            }
            CGContextRestoreGState(ctx);
        }
        CGContextSaveGState(ctx);CGContextAddPath(ctx,base);CGContextClip(ctx);
        bool neige=c.biome=="baikal"||c.biome=="hiver",sec=c.biome=="sierra";
        fondu(ctx,-110,175,40,-240,neige?0x998e82:sec?0x66371c:0x392d17,neige?0xf9dfc2:sec?0xe5a869:0xa18648);
        CGContextSetInterpolationQuality(ctx,kCGInterpolationLow);
        CGContextDrawImage(ctx,CGRectMake(-512,-256,1024,512),terrain);
        trait(piste,41,0x201c15,.51f);trait(piste,36,0x9b815b);
        CGContextSetLineJoin(ctx,kCGLineJoinRound);
        trait(piste,31,0xcac1ab);trait(piste,29,0x50443d);
        // Vibreurs sur l’intérieur des courbes et fin trait de rive.
        const auto& r=plan.ruban;
        std::vector<uint8_t> asphalte(340*170);
        auto cellule=[](float x,float y){return std::clamp(int(85+y/3),0,169)*340+std::clamp(int(170+x/3),0,339);};
        float cumul=0;
        for(int i=0;i<int(r.size());i++){
            auto a=r[i];int n=int(r.size());
            for(int j=-7;j<=7;j++)for(int k=-7;k<=7;k++)if(j*j+k*k<=49)asphalte[cellule(a.x+j*3,a.y+k*3)]=1;
            if(i==0||i==n-1)continue;
            auto b=r[i-1],d=r[i+1];float dx=d.x-b.x,dy=d.y-b.y,l=std::max(.01f,hypotf(dx,dy));
            cumul+=hypotf(a.x-b.x,a.y-b.y);
            int k=std::clamp(n/170,2,32);
            if(c.ouvert&&(i<k||i+k>=n))continue;
            auto u=r[(i+n-k)%n],v=r[(i+k)%n];
            float courbe=(a.x-u.x)*(v.y-a.y)-(a.y-u.y)*(v.x-a.x);
            if(fabsf(courbe)>2){
                float cote=std::copysign(15.4f,courbe)/l;
                p.couleur(int(cumul/7)%2?0xf3cf99:0xb4321a);
                CGContextSetLineWidth(ctx,3.8);CGContextMoveToPoint(ctx,b.x-dy*cote,b.y+dx*cote);
                CGContextAddLineToPoint(ctx,a.x-dy*cote,a.y+dx*cote);CGContextStrokePath(ctx);
            }
        }
        // L’asphalte recouvre le retour intérieur des vibreurs aux épingles.
        trait(piste,26,0x7d6a57);
        trait(piste,23,0x65594f);
        CGContextSaveGState(ctx);CGContextAddPath(ctx,piste);CGContextSetLineWidth(ctx,21);
        CGContextReplacePathWithStrokedPath(ctx);CGContextClip(ctx);
        fondu(ctx,-330,200,234,-150,0x514549,0xaf9078);
        CGContextSetAlpha(ctx,.18f);
        CGContextDrawImage(ctx,CGRectMake(-512,-256,1024,512),terrain);
        CGContextRestoreGState(ctx);
        trait(piste,.67f,0xeed6aa,.29f);
        int i=int(std::max_element(r.begin(),r.end(),[](auto a,auto b){return a.y<b.y;})-r.begin());
        // La grille contient la hauteur libre au-dessus de chaque pied.
        // On vérifie toute la largeur du houppier pour dégager aussi les vibreurs.
        for(int j=0;j<int(asphalte.size());j++)
            asphalte[j]=asphalte[j]?0:1+(j>=340?asphalte[j-340]:0);
        auto libre=[&](float px,float py,float l,float h){
            int fin=cellule(px+l*.5f,py);
            for(int j=cellule(px-l*.5f,py);j<=fin;j++)if(3*asphalte[j]<h+3)return false;
            return true;
        };
        bool alpin=neige||c.biome=="montagne"||c.biome=="fjord";
        struct Arbre {float x,y,l,h;size_t genre;};
        std::vector<Arbre> bois;
        const bool clairseme=c.biome=="cote"||c.biome=="ovale";
        const int essais=sec||c.id=="marseille"?0:neige?170:clairseme?560:1750;
        bois.reserve(essais/3);
        // Une graine par emplacement. Le cadrage partiel des îlots latéraux
        // n’influe pas sur les essences ni sur leur place à l’ouverture.
        const uint32_t graine=uint32_t(c.points.size())*371+237;
        for(int essai=0;essai<essais;essai++){
            Hasard rand{graine+0x9e3779b9u*uint32_t(essai)};
            float px=rand()*990-495,py=rand()*428-214;
            if(!visible(px)||!asphalte[cellule(px,py)]||!CGPathContainsPoint(base,nullptr,{px,py},false))continue;
            if(fabsf(px-r[i].x)<45&&py>r[i].y-10)continue;
            float densite=.56f+.23f*sinf(px*.038f+py*.026f)+.22f*cosf(py*.052f-px*.013f);
            if(rand()>densite+.21f)continue;
            size_t espece=(alpin||rand()<.13f)?2:rand()<.50f?0:1;
            size_t nuance=(c.biome=="asie"&&espece!=2)?2+size_t(rand()*2):size_t(rand()*nuances);
            float h=(23+rand()*36)*(.68f+.48f*densite)*(1+py*.00085f);
            float l=h*(espece==2?.62f:espece==0?1.f:.665f)*(.91f+.18f*rand());
            // Le pied du hêtre se trouve à 35 % de la silhouette. Recadrer aussi
            // le test de dégagement pour garder le tracé entier en miroir.
            float miroir=(nuance&1)?-1.f:1.f;
            float centre=px+(espece==1?.147f:espece==2?-.033f:0.f)*miroir*l;
            if(rand()<.18f||!libre(centre,py,l,h)){
                // La lisière au premier plan descend jusqu’aux noisetiers.
                espece=3;
                h=7+rand()*12;l=h*(1.80f+.40f*rand());
                centre=px+.06f*miroir*l;
                if(!libre(centre,py,l,h))continue;
            }
            bois.push_back({centre,py,l,h,espece*nuances+nuance});
            p.couleur(0x19100b,.27f);
            CGContextFillEllipseInRect(ctx,CGRectMake(px-l*.24f,py-l*.054f,l*.4f,l*.135f));
        }
        // Projection des mêmes silhouettes vers le bas à gauche. La lumière
        // traverse les trouées du feuillage jusque sur l’asphalte.
        CGContextSaveGState(ctx);
        CGContextSetBlendMode(ctx,kCGBlendModeMultiply);CGContextSetAlpha(ctx,taille>.9f?.29f:.21f);
        CGContextConcatCTM(ctx,CGAffineTransformMake(1,0,-1.7,1,0,0));
        for(auto a:bois)
            CGContextDrawImage(ctx,CGRectMake(a.x+1.7f*a.y-a.l*.5f,a.y,a.l,.62f*a.h),arbres[a.genre]);
        CGContextRestoreGState(ctx);
        CGContextRestoreGState(ctx);trait(base,1.25f,0xf6c991,.45f);
        std::sort(bois.begin(),bois.end(),[](auto a,auto b){return a.y<b.y;});
        CGContextSetInterpolationQuality(ctx,kCGInterpolationMedium);
        CGContextScaleCTM(ctx,1,-1);
        for(auto a:bois)
            CGContextDrawImage(ctx,CGRectMake(a.x-a.l*.5f,-a.y,a.l,a.h),arbres[a.genre]);
        CGContextScaleCTM(ctx,1,-1);
        // La miniature est posée sur le vrai tronçon le plus proche du spectateur.
        P a=r[std::max(0,i-1)],b=r[std::min(int(r.size())-1,i+1)];
        CGContextTranslateCTM(ctx,r[i].x,r[i].y);CGContextRotateCTM(ctx,atan2f(b.y-a.y,b.x-a.x));
        CGContextScaleCTM(ctx,.92,.72);
        p.couleur(0x1b110d,.77f);CGContextFillEllipseInRect(ctx,CGRectMake(-31,0,53,13));
        for(int sx:{-1,1})for(int sy:{-1,1})p.cadre(CGRectMake(sx*14-5,sy*8-5,10,9),3,0x1b1611);
        for(float sx:{-14.f,14.f}){
            p.cadre(CGRectMake(sx-4,-13,8,2),1,0x765844);
            p.cadre(CGRectMake(sx-4,9,8,2),1,0x774938);
        }
        p.cadre(CGRectMake(-21,-7,31,12),4,0xad2813);p.cadre(CGRectMake(-21,-7,30,3),1,0xf66330);
        p.cadre(CGRectMake(6,-3,19,6),2,0xfde5c6);p.cadre(CGRectMake(20,-10,5,20),1,creme);
        p.cadre(CGRectMake(-24,-11,5,21),1,0xca3019);p.cadre(CGRectMake(-4,-6,9,9),4,0x231914);
        p.cadre(CGRectMake(-3,-8,7,5),2,0xe6b984);p.cadre(CGRectMake(1,-7,3,4),1,0x481e0a);
        CGPathRelease(base);CGPathRelease(piste);CGContextRestoreGState(ctx);
    }
    static void navigation(Peintre& p,const Plan& plan,const Circuit& c){
        auto ctx=p.ctx;
        AccueilFerro metal(p);
        CGContextSaveGState(ctx);
        // Les deux flèches restent disponibles aux extrémités du carrousel.
        // Un reflet sur le coin extérieur distingue leur sens sans les activer.
        for(float cx:{235.f,1320.f}){
            int sens=cx<600?-1:1;
            auto t=CGPathCreateMutable();
            CGPathMoveToPoint(t,nullptr,cx-37,523);
            CGPathAddLineToPoint(t,nullptr,cx-25,475);
            CGPathAddQuadCurveToPoint(t,nullptr,cx-21,456,cx-3,456);
            CGPathAddLineToPoint(t,nullptr,cx+22,456);
            CGPathAddQuadCurveToPoint(t,nullptr,cx+43,456,cx+37,476);
            CGPathAddLineToPoint(t,nullptr,cx+25,522);
            CGPathAddQuadCurveToPoint(t,nullptr,cx+21,540,cx+4,540);
            CGPathAddLineToPoint(t,nullptr,cx-22,540);
            CGPathAddQuadCurveToPoint(t,nullptr,cx-42,540,cx-37,523);
            CGPathCloseSubpath(t);
            metal.volume(t,cx,456,84,0,false,false);
            auto joint=CGPathCreateCopyByStrokingPath(t,nullptr,3,kCGLineCapRound,kCGLineJoinRound,1);
            metal.reflet(joint,cx+sens*22,536,58,27,.97f);
            CGPathRelease(joint);CGPathRelease(t);
            CGContextSetLineCap(ctx,kCGLineCapRound);CGContextSetLineJoin(ctx,kCGLineJoinRound);
            p.fleche(cx,498,sens);
        }

        // Deux courbes continues dégagent le bord avant de la miniature.
        // Les extrémités se prolongent dans les marges des écrans larges.
        auto bande=CGPathCreateMutable();
        CGPathMoveToPoint(bande,nullptr,-360,1020);
        CGPathAddCurveToPoint(bande,nullptr,-93,953,-91,796,147,796);
        CGPathAddCurveToPoint(bande,nullptr,623,796,1095,841,1536,699);
        CGPathAddCurveToPoint(bande,nullptr,1675,654,1784,606,1910,540);
        CGPathAddLineToPoint(bande,nullptr,1910,704);
        CGPathAddCurveToPoint(bande,nullptr,1684,809,1495,863,1232,887);
        CGPathAddCurveToPoint(bande,nullptr,853,925,484,888,178,915);
        CGPathAddCurveToPoint(bande,nullptr,-45,935,-150,1065,-360,1150);
        CGPathCloseSubpath(bande);
        CGContextSaveGState(ctx);CGContextTranslateCTM(ctx,0,13);ombre(ctx,21,11,.96f);
        p.couleur(0x160e0a);CGContextAddPath(ctx,bande);CGContextFillPath(ctx);
        CGContextRestoreGState(ctx);
        CGFloat tons[]={.41,.30,.23,1,.265,.204,.172,1,.19,.139,.118,1,.125,.09,.078,1,.29,.21,.17,1};
        CGFloat stops[]={0,.08,.33,.84,1};
        metal.fondu(bande,CGPointMake(665,795),CGPointMake(668,912),tons,stops,5);
        metal.reflet(bande,1404,748,402,149,.29f);
        metal.reflet(bande,90,798,244,98,.24f);
        metal.trait(bande,2.2f,0xe6b183,.56f);
        auto joint=CGPathCreateCopyByStrokingPath(bande,nullptr,3.8,kCGLineCapRound,kCGLineJoinRound,1);
        metal.reflet(joint,85,799,224,34,.97f);
        metal.reflet(joint,1405,738,447,76,.94f);
        metal.reflet(joint,1124,895,268,21,.85f);
        CGPathRelease(joint);CGPathRelease(bande);

        auto retour=CGPathCreateMutable();
        CGPathMoveToPoint(retour,nullptr,-95,982);
        CGPathAddCurveToPoint(retour,nullptr,4,829,74,813,187,823);
        CGPathAddCurveToPoint(retour,nullptr,271,831,273,894,391,900);
        CGPathAddCurveToPoint(retour,nullptr,137,905,46,915,-95,1012);
        CGPathCloseSubpath(retour);
        metal.volume(retour,138,818,99,-.09f,false,false);CGPathRelease(retour);
        p.label("←    Retour",71,881,29,creme,true);
        const char* criteres[]={"Vitesse","Technique","Relief"};
        float notes[]={plan.vitesse/78,plan.virages*240/c.longueur,plan.altitude/58};
        for(int i=0;i<3;i++){
            int score=std::clamp(int(std::lround(5*notes[i])),1,5);
            CGContextSaveGState(ctx);CGContextTranslateCTM(ctx,378+i*254,845-i*i*1.6f);
            CGContextRotateCTM(ctx,-.013f*i*i);
            if(i){
                p.couleur(0xffc284,.34f);CGContextSetLineWidth(ctx,1.8);
                CGContextMoveToPoint(ctx,-42,-14);CGContextAddLineToPoint(ctx,-57,29);CGContextStrokePath(ctx);
            }
            p.label(criteres[i],0,0,23,creme,true);
            CGContextConcatCTM(ctx,CGAffineTransformMake(1,0,-.32,1,2,15));
            for(int j=0;j<5;j++){
                float x=j*36;
                p.cadre(CGRectMake(x-1,-1,33,15),4,0x170e09);
                p.cadre(CGRectMake(x,0,31,11),3,j<score?ocre:0x5a4539);
                p.cadre(CGRectMake(x+1,0,29,2.5),1,0xffdda1,j<score?.9f:.23f);
            }
            CGContextRestoreGState(ctx);
        }
        CGContextTranslateCTM(ctx,1320,816);CGContextRotateCTM(ctx,-.12f);
        p.ruban(-151,-48,324,95,0,true);
        p.label("Conditions  →",-127,13,36,creme,true,false,266);
        CGContextRestoreGState(ctx);
    }
    const std::vector<Circuit> liste;
    std::mutex dessin;
public:
    explicit AtelierDiorama(const std::vector<Circuit>& circuits):liste(circuits){}
    ~AtelierDiorama(){if(terrain)CGImageRelease(terrain);for(auto a:arbres)if(a)CGImageRelease(a);}
    void preparer(id<MTLDevice> gpu,float W,float H,const std::weak_ptr<Tuile>& demande){
        std::lock_guard garde(dessin);
        auto cible=demande.lock();
        if(!cible||cible->prete)return;
        int choix=cible->numero;
        cible.reset(); // Seul le sélecteur conserve les demandes en cours.
        ramure();
        Peintre p(gpu,CadreMenu(W,H));auto ctx=p.ctx;
        const auto& c=liste.at(choix);int n=int(liste.size());
        const auto& g=liste[(choix+n-1)%n];const auto& d=liste[(choix+1)%n];
        Plan plan(c);
        p.voile(0,440,.81f,.46f);p.voile(440,950,.46f,.83f);
        CGContextSaveGState(ctx);CGContextSetAlpha(ctx,.79);
        ile(p,g,Plan(g),-78,493,.55f);
        if(!demande.expired())ile(p,d,Plan(d),1590,493,.55f);
        CGContextRestoreGState(ctx);
        if(demande.expired())return;
        ile(p,c,plan,756,523,.96f);
        if(demande.expired())return;
        CGContextSaveGState(ctx);ombre(ctx,7,3,1);
        CGContextSaveGState(ctx);CGContextTranslateCTM(ctx,70,80);CGContextScaleCTM(ctx,1.4,1);
        p.label("BITUME",0,0,67,creme,true);CGContextRestoreGState(ctx);
        p.label("C H O I S I R    L E    C I R C U I T",84,111,15,0xfce0b8);
        p.couleur(ocre);CGContextSetLineWidth(ctx,2);
        CGContextMoveToPoint(ctx,-10,246);CGContextAddCurveToPoint(ctx,109,66,407,195,695,41);CGContextStrokePath(ctx);
        p.label(c.nom,291,251,49,creme,true,false,894);
        p.couleur(ocre);CGContextSetLineWidth(ctx,3);CGContextMoveToPoint(ctx,274,218);CGContextAddLineToPoint(ctx,252,297);CGContextStrokePath(ctx);
        auto legende=texte("%s     ·     %.2f km",c.ouvert?"Point à point":"Circuit fermé",c.longueur*.001);
        std::replace(legende.begin(),legende.end(),'.',',');
        p.label(legende,292,288,23,0xffd9a8,true);
        auto autre=[&](const std::string& nom,float x){
            size_t sep=nom.size()>17?nom.rfind(' ',nom.size()/2):std::string::npos;
            if(sep==std::string::npos)p.label(nom,x,347,21,creme,true,false,210);
            else{
                p.label(nom.substr(0,sep),x,325,21,creme,true,false,210);
                p.label(nom.substr(sep+1),x,349,21,creme,true,false,210);
            }
        };
        autre(g.nom,40);autre(d.nom,1272);
        CGContextRestoreGState(ctx);
        const char* labels[]={"01   Circuit","02   Conditions","03   Garage et pilotes","04   Départ"};
        float x[]={415,651,905,1209,1444},y[]={96,74,78,111},pente[]={26,8,-9,-26};
        for(int i=3;i>=0;i--){
            p.ruban(x[i],y[i],x[i+1]-x[i],69,pente[i],i==0,false);
            p.label(labels[i],x[i]+25,y[i]+46+pente[i]*.5f,25,creme,true,false,x[i+1]-x[i]-70);
        }
        navigation(p,plan,c);
        if(demande.expired())return;
        auto carte=p.sortie((W-p.w)*.5f,(H-p.h)*.5f,W,H);
        if(auto tuile=demande.lock()){
            tuile->carte=carte;
            tuile->prete=true; // Publication atomique après transfert, carte désormais immuable.
        }
    }
};

struct Diorama {
private:
    using Tuile=AtelierDiorama::Tuile;
    std::shared_ptr<AtelierDiorama> atelier;
    dispatch_queue_t file=dispatch_queue_create("bitume.parcours",DISPATCH_QUEUE_SERIAL);
    std::array<std::shared_ptr<Tuile>,3> cache{}; // Centre, suivant, précédent.
    id<MTLDevice> appareil=nil;
    float largeur=0,hauteur=0;
    void dimensionner(id<MTLDevice> gpu,const std::vector<Circuit>& liste,float W,float H){
        if(!atelier)atelier=std::make_shared<AtelierDiorama>(liste);
        if(appareil!=gpu||largeur!=W||hauteur!=H){
            cache={};appareil=gpu;largeur=W;hauteur=H;
        }
    }
    void programmer(id<MTLDevice> gpu,float W,float H,int i){
        // Le bloc ne capture ni la séance ni le sélecteur.
        auto peintre=atelier;
        std::weak_ptr<Tuile> demande=cache[i];
        dispatch_async(file,^{
            @autoreleasepool {
                if(demande.expired())return;
                try{peintre->preparer(gpu,W,H,demande);}
                catch(const std::exception&){/* Le premier plan réessaiera à la sélection. */}
            }
        });
    }
public:
    Diorama()=default;
    Diorama(const Diorama&)=delete;
    void fermer(){cache[1].reset();cache[2].reset();}
    // Dès l’accueil, préparer le premier tracé pendant que le joueur choisit
    // son mode. Seul le sélecteur conserve les deux cartes latérales.
    void anticiper(id<MTLDevice> gpu,const std::vector<Circuit>& liste,int choix,float W,float H){
        dimensionner(gpu,liste,W,H);
        if(cache[0]&&cache[0]->numero==choix)return;
        cache[0]=std::make_shared<Tuile>(choix);
        programmer(gpu,W,H,0);
    }
    Carte dessiner(id<MTLDevice> gpu,const std::vector<Circuit>& liste,int choix,float W,float H){
        dimensionner(gpu,liste,W,H);
        if(cache[0]&&cache[0]->numero==choix&&cache[0]->prete&&cache[1]&&cache[2])return cache[0]->carte;
        // Réutiliser aussi les voisins en cours de dessin. Les autres demandes
        // expirent avant toute nouvelle allocation de texture.
        int n=int(liste.size()),indices[]={choix,(choix+1)%n,(choix+n-1)%n};
        auto avant=std::move(cache);
        bool nouvelle[3]{};
        for(int i=0;i<3;i++){
            for(auto& t:avant)if(t&&t->numero==indices[i])cache[i]=std::move(t);
            if(!cache[i]){cache[i]=std::make_shared<Tuile>(indices[i]);nouvelle[i]=true;}
        }
        avant={};
        if(!cache[0]->prete)atelier->preparer(gpu,W,H,cache[0]);
        for(int i=1;i<3;i++)if(nouvelle[i])programmer(gpu,W,H,i);
        return cache[0]->carte;
    }
};
}
