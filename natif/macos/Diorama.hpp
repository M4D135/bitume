#pragma once
#include "Tableau.hpp"
#include <algorithm>
#include <array>
#include <cmath>

namespace bitume {
// Les coupes, la ligne et le relief sont projetés depuis le circuit jouable.
// Une seule texture transparente est envoyée au GPU par changement de sélection.
struct Diorama {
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
    // Petites couronnes de feuillage éclairées en contre-jour. Les amas
    // d’aiguilles et de feuilles restent fixes d’une visite à l’autre.
    std::array<CGImageRef,24> arbres{};
    void ramure(){
        if(arbres[0])return;
        auto cs=CGColorSpaceCreateDeviceRGB();
        Hasard rand{10389};
        for(int i=0;i<int(arbres.size());i++){
            auto ctx=CGBitmapContextCreate(nullptr,96,146,8,96*4,cs,uint32_t(kCGBitmapByteOrder32Little)|kCGImageAlphaPremultipliedFirst);
            CGContextSetShouldAntialias(ctx,true);
            CGContextSetRGBFillColor(ctx,.14,.088,.042,1);CGContextFillRect(ctx,CGRectMake(46,0,4,91));
            bool pin=i>=12;
            const float miel=(i%5==1?1.02f:i%5==0?.81f:.52f),vert=.41f+.17f*rand();
            for(int k=0;k<930;k++){
                float h=rand(),a=rand()*6.283185f,r=std::sqrt(rand());
                float x=cosf(a)*r,z=sinf(a)*r;
                float l=(pin?39*(1-h):37*sqrtf(4*h*(1-h)));
                float y=19+h*118+z*13;
                float e=(.08f+.12f*rand()+.85f*powf(std::max(.0f,x*.44f+.59f*h+.15f*z),2))*(.5f+.96f*rand());
                float rayon=(k<300?5.3f:1.55f)*(.66f+rand()*.84f);
                CGContextSetRGBFillColor(ctx,.045f+e*miel,.037f+e*vert,.013f+e*.16f,.99f);
                CGContextFillEllipseInRect(ctx,CGRectMake(48+x*l-rayon,y-rayon,2*rayon,2*rayon));
            }
            arbres[i]=CGBitmapContextCreateImage(ctx);CGContextRelease(ctx);
        }
        CGColorSpaceRelease(cs);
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
        for(int k:{31,26,8,4,0}){
            CGContextSaveGState(ctx);CGContextTranslateCTM(ctx,0,k);
            if(k==31)ombre(ctx,taille>.9f?21:10,15,1);
            p.couleur(k==31?0x130e0b:k==26?0x34251b:k==8?0x755039:k==4?0xd39b60:0x493728);
            CGContextAddPath(ctx,base);CGContextFillPath(ctx);
            if(k==31)trait(base,3,0x92724d);
            CGContextRestoreGState(ctx);
        }
        CGContextSaveGState(ctx);CGContextAddPath(ctx,base);CGContextClip(ctx);
        bool neige=c.biome=="baikal",sec=c.biome=="sierra";
        fondu(ctx,-110,175,40,-240,neige?0x998e82:sec?0x66371c:0x29220d,neige?0xf9dfc2:sec?0xe5a869:0xa7933f);
        Hasard rand{uint32_t(c.points.size())*371+237};
        for(int i=0;i<1250;i++){
            float r=2+rand()*22;
            float px=rand()*1020-510,py=rand()*466-233;
            p.couleur(i%2?0x181507:0xe9a553,.13f*rand());
            if(visible(px))CGContextFillEllipseInRect(ctx,CGRectMake(px,py,r,r*.44));
        }
        trait(piste,41,0x201c15,.51f);trait(piste,36,0x9b815b);
        trait(piste,31,0xcac1ab);trait(piste,29,0x50443d);trait(piste,26,0x7d6a57);
        trait(piste,23,0x65594f);
        CGContextSaveGState(ctx);CGContextAddPath(ctx,piste);CGContextSetLineWidth(ctx,21);
        CGContextReplacePathWithStrokedPath(ctx);CGContextClip(ctx);
        fondu(ctx,-330,200,234,-150,0x3c3937,0xa18b72);
        CGContextRestoreGState(ctx);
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
            auto u=r[(i+n-k)%n],v=r[(i+k)%n];
            float courbe=(a.x-u.x)*(v.y-a.y)-(a.y-u.y)*(v.x-a.x);
            if(fabsf(courbe)>2){
                float cote=std::copysign(15.4f,courbe)/l;
                p.couleur(int(cumul/7)%2?0xf3cf99:0xb4321a);
                CGContextSetLineWidth(ctx,3.8);CGContextMoveToPoint(ctx,b.x-dy*cote,b.y+dx*cote);
                CGContextAddLineToPoint(ctx,a.x-dy*cote,a.y+dx*cote);CGContextStrokePath(ctx);
            }
        }
        trait(piste,.67f,0xeed6aa,.29f);
        int i=int(std::max_element(r.begin(),r.end(),[](auto a,auto b){return a.y<b.y;})-r.begin());
        struct Arbre {float x,y,r;int genre;};
        std::vector<Arbre> bois;
        for(int essai=0;essai<(neige?135:sec?330:1850);essai++){
            float px=rand()*990-495,py=rand()*428-214;
            if(!visible(px)||asphalte[cellule(px,py)]||!CGPathContainsPoint(base,nullptr,{px,py},false))continue;
            if(fabsf(px-r[i].x)<45&&py>r[i].y-10)continue;
            float l=17+rand()*22+py*.018f;
            int genre=int(rand()*12)+12*(neige||c.biome=="montagne"||c.biome=="fjord"||rand()<.4f);
            bois.push_back({px,py,l,genre});
            p.couleur(0x160d08,.32f);CGContextFillEllipseInRect(ctx,CGRectMake(px-l*.89f,py-l*.05f,l*1.21f,l*.49f));
        }
        CGContextRestoreGState(ctx);trait(base,1.45f,0xf6c991,.6f);
        std::sort(bois.begin(),bois.end(),[](auto a,auto b){return a.y<b.y;});
        CGContextSetInterpolationQuality(ctx,kCGInterpolationLow);
        for(auto a:bois){
            CGContextSaveGState(ctx);CGContextTranslateCTM(ctx,a.x,a.y);CGContextScaleCTM(ctx,1,-1);
            CGContextDrawImage(ctx,CGRectMake(-a.r*.48f,0,a.r*.96f,a.r*1.46f),arbres[a.genre]);
            CGContextRestoreGState(ctx);
        }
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
    Carte derniere{};
    float largeur=0,hauteur=0;
    int numero=-1;
public:
    Diorama()=default;
    Diorama(const Diorama&)=delete;
    ~Diorama(){for(auto a:arbres)if(a)CGImageRelease(a);}
    Carte dessiner(id<MTLDevice> gpu,const std::vector<Circuit>& liste,int choix,float W,float H){
        if(derniere.image&&choix==numero&&largeur==W&&hauteur==H&&derniere.image.device==gpu)return derniere;
        ramure();
        float e=std::min(W/1512.f,H/950.f);Peintre p(gpu,e,1512,950);auto ctx=p.ctx;
        const auto& c=liste.at(choix);int n=int(liste.size());
        const auto& g=liste[(choix+n-1)%n];const auto& d=liste[(choix+1)%n];
        Plan plan(c);
        p.voile(0,440,.81f,.46f);p.voile(440,950,.46f,.83f);
        CGContextSaveGState(ctx);CGContextSetAlpha(ctx,.79);
        ile(p,g,Plan(g),-78,493,.55f);ile(p,d,Plan(d),1590,493,.55f);CGContextRestoreGState(ctx);
        ile(p,c,plan,756,523,.96f);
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
        for(float cx:{235.f,1320.f}){
            p.ruban(cx-31,456,85,84,0,false,false);p.fleche(cx,498,cx<600?-1:1);
        }
        p.ruban(-30,802,1592,116,14);p.ruban(30,824,285,88,0);
        p.label("←    Retour",71,881,29,creme,true);
        p.ruban(1157,764,344,108,32,true);p.label("Conditions  →",1186,853,36,creme,true,false,263);
        const char* criteres[]={"Vitesse","Technique","Relief"};
        float notes[]={plan.vitesse/78,plan.virages*240/c.longueur,plan.altitude/58};
        for(int i=0;i<3;i++){
            int score=std::clamp(int(std::lround(5*notes[i])),1,5);
            float pos=378+i*254;
            p.label(criteres[i],pos,852,23,creme,true);
            for(int j=0;j<5;j++)p.cadre(CGRectMake(pos+j*36,867,31,11),4,j<score?ocre:0x685448);
        }
        numero=choix;largeur=W;hauteur=H;
        derniere=p.sortie((W-p.w)*.5f,(H-p.h)*.5f,W,H);
        return derniere;
    }
};
}
