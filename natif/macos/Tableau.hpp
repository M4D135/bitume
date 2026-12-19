#pragma once
#import <CoreText/CoreText.h>
#include "Rendu.hpp"
#include "Signature.hpp"
#include <cstdio>

namespace bitume {
enum class Phase { Choix, Piste, Pause, Arrivee };
template<typename... T> inline std::string texte(const char* fmt,T... vals){
    char b[180];std::snprintf(b,sizeof(b),fmt,vals...);return b;
}
inline std::string chrono(float s){
    int t=int(s*100);
    return texte("%d:%02d,%02d",t/6000,t/100%60,t%100);
}
// Le record personnel appartient à l’interface. Les chronos de la
// simulation ne dépendent jamais des préférences d’un joueur.
inline std::string tempsPrecis(double s){
    if(!(s>0))return "—";
    auto t=std::llround(s*1000);
    return texte("%lld:%02lld,%03lld",t/60000,t/1000%60,t%1000);
}
struct RecordChrono {
    double temps=0;
    bool actif=false,pluie=false,meteoChangee=false,nouveau=false;
    std::string libelle()const{
        if(meteoChangee)return "Météo modifiée   ·   Hors record";
        return std::string(nouveau?"Nouveau record":"Record")+(pluie?" sous la pluie   ":" sur le sec   ")+tempsPrecis(temps);
    }
};
constexpr uint32_t creme=0xffecd4,ocre=0xffb042,fond=0x110f10;
// Le tracé de la mini-carte ne change pas quand les pilotes avancent.
// Conserver les pixels prémultipliés à leur échelle exacte avant les points.
struct FondCircuit {
    const Circuit* piste=nullptr;
    float e=0,cx=0,cy=0,zoom=0;
    CGRect cadre{};
    const Point* points=nullptr;
    std::vector<uint8_t> pixels;
    bool valide(const Circuit& c,CGRect r,float echelle,size_t octets)const{
        return piste==&c&&points==c.points.data()&&e==echelle&&
            CGRectEqualToRect(cadre,r)&&pixels.size()==octets;
    }
};
// Une toile CPU par instrument en mouvement. Les textures sont réutilisées
// en rotation, avec au plus deux commandes en vol sur la file. Une texture
// peut rester affichée plusieurs images, la rotation ne compte que les écritures.
struct Toile {
    std::array<Texture,3> textures{};
    CGContextRef ctx=nullptr;
    unsigned tour=0,allocations=0;
    int w=0,h=0;
    float echelle=0;
    Toile()=default;
    Toile(const Toile&)=delete;
    Toile& operator=(const Toile&)=delete;
    ~Toile(){if(ctx)CGContextRelease(ctx);}
    Texture ouvrir(id<MTLDevice> gpu,int largeur,int hauteur,float e,bool remplaceTout=false){
        if(!ctx||w!=largeur||h!=hauteur||e!=echelle){
            textures={};w=largeur;h=hauteur;echelle=e;tour=0;
            if(ctx)CGContextRelease(ctx);
            auto s=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
            ctx=CGBitmapContextCreate(nullptr,w,h,8,w*4,s,uint32_t(kCGBitmapByteOrder32Little)|kCGImageAlphaPremultipliedFirst);
            CGColorSpaceRelease(s);
            verifier(ctx,"Initialisation du tableau impossible");
            CGContextTranslateCTM(ctx,0,h);CGContextScaleCTM(ctx,e,-e);
            CGContextSetLineJoin(ctx,kCGLineJoinRound);CGContextSetLineCap(ctx,kCGLineCapRound);
        }else if(!remplaceTout){
            // Nettoyer aussi les fractions de pixel aux dimensions non entières.
            std::memset(CGBitmapContextGetData(ctx),0,size_t(w)*h*4);
        }
        auto& t=textures[tour++%textures.size()];
        if(!t){
            auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:w height:h mipmapped:NO];
            d.usage=MTLTextureUsageShaderRead;d.storageMode=MTLStorageModeShared;
            t=[gpu newTextureWithDescriptor:d];++allocations;
            verifier(t!=nil,"Texture du tableau indisponible");
        }
        return t;
    }
};
// Les menus sont dessinés en 1512 × 950. Un seul repère pilote la
// composition et son inverse pour le pointeur, y compris en points Retina.
// Au-delà de 16:9 ou en deçà de 4:3, laisser respirer le décor sur les
// côtés ou en hauteur. La toile couvre toujours le drawable en entier.
struct CadreMenu {
    float w,h,sx,sy,gauche,haut;
    CadreMenu(float largeur,float hauteur):w(largeur),h(hauteur),
        sx(std::min(w,h*(16.f/9.f))/1512.f),sy(std::min(h,w*.75f)/950.f),
        gauche((w-1512.f*sx)*.5f),haut((h-950.f*sy)*.5f){}
    float x(float u)const{return (u-gauche)/sx;}
    float y(float v)const{return (v-haut)/sy;}
};
struct Peintre {
    Toile unique;
    CGContextRef ctx;
    int w,h;
    Texture texture;
    Peintre(id<MTLDevice> gpu,float e,int l,int haut,Toile* cache=nullptr,bool remplaceTout=false):w(ceilf(e*l)),h(ceilf(e*haut)){
        Toile& toile=cache?*cache:unique;
        texture=toile.ouvrir(gpu,w,h,e,remplaceTout);ctx=toile.ctx;
        CGContextSaveGState(ctx);
    }
    Peintre(id<MTLDevice> gpu,const CadreMenu& cadre)
        :Peintre(gpu,1.f,int(cadre.w),int(cadre.h)){
        CGContextTranslateCTM(ctx,cadre.gauche,cadre.haut);
        CGContextScaleCTM(ctx,cadre.sx,cadre.sy);
        aspect=cadre.sx/cadre.sy;
    }
    float aspect=1.f;
    ~Peintre(){CGContextRestoreGState(ctx);}
    void couleur(uint32_t c,float a=1){
        float r=((c>>16)&255)/255.f,g=((c>>8)&255)/255.f,b=(c&255)/255.f;
        CGContextSetRGBFillColor(ctx,r,g,b,a);CGContextSetRGBStrokeColor(ctx,r,g,b,a);
    }
    void cadre(CGRect r,float rayon,uint32_t c,float a=1){
        couleur(c,a);auto p=CGPathCreateWithRoundedRect(r,rayon,rayon,nullptr);CGContextAddPath(ctx,p);CGContextFillPath(ctx);CGPathRelease(p);
    }
    void label(std::string s,float x,float y,float taille,uint32_t c=creme,bool italique=false,bool leger=false,float max=1000){
        auto police=CTFontCreateUIFontForLanguage(leger?kCTFontUIFontSystem:kCTFontUIFontEmphasizedSystem,taille,nullptr);
        auto str=CFStringCreateWithCString(nullptr,s.c_str(),kCFStringEncodingUTF8);
        const void* cle[]={kCTFontAttributeName,kCTForegroundColorFromContextAttributeName};
        const void* attr[]={police,kCFBooleanTrue};
        auto props=CFDictionaryCreate(nullptr,cle,attr,2,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
        auto contenu=CFAttributedStringCreate(nullptr,str,props);
        auto ligne=CTLineCreateWithAttributedString(contenu);
        double largeur=CTLineGetTypographicBounds(ligne,nullptr,nullptr,nullptr);
        couleur(c);CGContextSetTextMatrix(ctx,CGAffineTransformMake(std::min(1.,max/std::max(largeur,1.)),0,italique?.23:0,-1,0,0));
        CGContextSetTextPosition(ctx,x,y);CTLineDraw(ligne,ctx);
        CFRelease(ligne);CFRelease(contenu);CFRelease(props);CFRelease(str);CFRelease(police);
    }
    // Avatar de David (Signature.hpp), de rayon r autour de (x, y).
    void avatar(float x,float y,float r){
        namespace s=bitume::signature;
        CGContextSaveGState(ctx);
        CGContextTranslateCTM(ctx,x,y);CGContextScaleCTM(ctx,r,r);
        couleur(s::disque);CGContextFillEllipseInRect(ctx,CGRectMake(-1,-1,2,2));
        couleur(0);
        s::masque([&](float a,float b){CGContextMoveToPoint(ctx,a,b);},
                  [&](float a,float b,float c,float d,float e,float f){CGContextAddCurveToPoint(ctx,a,b,c,d,e,f);});
        CGContextClosePath(ctx);CGContextFillPath(ctx);
        couleur(s::amandes);
        s::yeux([&](float u,float v,float a,float b,float angle){
            CGContextSaveGState(ctx);
            CGContextTranslateCTM(ctx,u,v);CGContextRotateCTM(ctx,angle*.017453293f);
            CGContextFillEllipseInRect(ctx,CGRectMake(-a,-b,2*a,2*b));
            CGContextRestoreGState(ctx);
        });
        CGContextRestoreGState(ctx);
    }
    // Ruban dessiné une fois à la définition de l'écran. Les mêmes chemins
    // donnent le bord biseauté, le liseré et la découpe des dégradés.
    void ruban(float x,float y,float largeur,float hauteur,float pente,bool actif=false,bool flanc=true){
        auto t=CGPathCreateMutable();
        float b=y+hauteur,r=x+largeur,ray=std::min(20.f,hauteur*.25f);
        CGPathMoveToPoint(t,nullptr,x+ray,y+pente);
        CGPathAddCurveToPoint(t,nullptr,x+largeur*.33f,y+pente*.2f,r-85,y,r-ray,y);
        CGPathAddQuadCurveToPoint(t,nullptr,r+4,y,r-1,y+ray);
        CGPathAddLineToPoint(t,nullptr,r-14,b-ray);
        CGPathAddQuadCurveToPoint(t,nullptr,r-19,b,r-38,b);
        CGPathAddCurveToPoint(t,nullptr,r-85,b,x+largeur*.29f,b+pente*.25f,x+ray-13,b+pente);
        CGPathAddQuadCurveToPoint(t,nullptr,x-17,b+pente,x-12,b+pente-ray);
        CGPathAddLineToPoint(t,nullptr,x+1,y+pente+ray);
        CGPathAddQuadCurveToPoint(t,nullptr,x+6,y+pente,x+ray,y+pente);
        CGPathCloseSubpath(t);
        CGContextSaveGState(ctx);
        auto cs=CGColorSpaceCreateDeviceRGB();
        CGFloat o[]={0,0,0,.84};
        auto ombre=CGColorCreate(cs,o);
        CGContextSetShadowWithColor(ctx,CGSizeMake(1,flanc?9:4),flanc?15:7,ombre);
        couleur(0x160f0c,.96);CGContextAddPath(ctx,t);CGContextFillPath(ctx);
        CGContextSetShadowWithColor(ctx,CGSizeZero,0,nullptr);
        CGContextSaveGState(ctx);
        CGContextAddPath(ctx,t);CGContextClip(ctx);
        CGFloat pas[]={0,.024,.18,.72,1};
        CGFloat brun[]={.82,.67,.54,1,.43,.345,.289,1,.305,.237,.198,1,.16,.12,.1,1,.31,.237,.19,1};
        CGFloat ambre[]={1,.81,.45,1,.87,.455,.14,1,.53,.253,.107,1,.29,.132,.068,1,.598,.246,.059,1};
        auto fondus=CGGradientCreateWithColorComponents(cs,actif?ambre:brun,pas,5);
        CGContextDrawLinearGradient(ctx,fondus,CGPointMake(r-45,y),CGPointMake(r-45+pente*hauteur/largeur,b),
             kCGGradientDrawsBeforeStartLocation|kCGGradientDrawsAfterEndLocation);
        CGGradientRelease(fondus);
        CGContextRestoreGState(ctx);
        if(actif){
            CGFloat orClair[]={1,.48,.06,1};
            auto halo=CGColorCreate(cs,orClair);
            CGContextSetShadowWithColor(ctx,CGSizeZero,10,halo);
            CGColorRelease(halo);
        }
        couleur(actif?0xffd385:0xe9c69e,actif?1.f:.37f);
        CGContextSetLineWidth(ctx,actif?2.45f:1.15f);
        CGContextAddPath(ctx,t);CGContextStrokePath(ctx);
        CGColorRelease(ombre);CGColorSpaceRelease(cs);
        CGContextRestoreGState(ctx);CGPathRelease(t);
    }
    void voile(float y,float z,float a,float b){
        auto cs=CGColorSpaceCreateDeviceRGB();
        CGFloat tons[]={.056,.032,.016,a,.056,.032,.016,b};
        auto grad=CGGradientCreateWithColorComponents(cs,tons,nullptr,2);
        CGGradientDrawingOptions options=0;
        if(y==0)options|=kCGGradientDrawsBeforeStartLocation;
        if(z==950)options|=kCGGradientDrawsAfterEndLocation;
        CGContextDrawLinearGradient(ctx,grad,CGPointMake(0,y),CGPointMake(0,z),options);
        CGGradientRelease(grad);CGColorSpaceRelease(cs);
    }
    void fleche(float x,float y,int sens){
        couleur(creme);CGContextBeginPath(ctx);
        CGContextMoveToPoint(ctx,x-sens*7,y-14);
        CGContextAddLineToPoint(ctx,x+sens*6,y);
        CGContextAddLineToPoint(ctx,x-sens*7,y+14);
        CGContextSetLineWidth(ctx,4);CGContextStrokePath(ctx);
    }
    void circuit(const Circuit& c,CGRect r,const Course* course=nullptr,FondCircuit* cache=nullptr,float e=0){
        const size_t octets=size_t(w)*h*4;
        const bool enMemoire=cache&&cache->valide(c,r,e,octets);
        float cx,cy,k;
        if(enMemoire){
            cx=cache->cx;cy=cache->cy;k=cache->zoom;
        }else{
            float x0=1e9f,y0=x0,x1=-x0,y1=-y0;
            for(auto& p:c.points){x0=std::min(x0,p.x);x1=std::max(x1,p.x);y0=std::min(y0,p.z);y1=std::max(y1,p.z);}
            k=std::min(r.size.width/(x1-x0),r.size.height/(y1-y0));
            cx=.5f*(x0+x1);cy=.5f*(y0+y1);
        }
        auto plan=[&](Point p){return CGPointMake(CGRectGetMidX(r)+(p.x-cx)*k,CGRectGetMidY(r)+(p.z-cy)*k);};
        if(enMemoire){
            std::memcpy(CGBitmapContextGetData(ctx),cache->pixels.data(),octets);
        }else{
            // Le plan repeint toute sa toile lors d’une restauration.
            // Seul le premier tracé ou un changement de circuit exige un fond vide.
            if(cache)std::memset(CGBitmapContextGetData(ctx),0,octets);
            auto chemin=CGPathCreateMutable();auto a=plan(c.points.front());
            CGPathMoveToPoint(chemin,nullptr,a.x,a.y);
            for(size_t i=3;i<c.points.size();i+=3){
                auto p=plan(c.points[i]);CGPathAddLineToPoint(chemin,nullptr,p.x,p.y);
            }
            auto b=plan(c.points.back());CGPathAddLineToPoint(chemin,nullptr,b.x,b.y);
            if(!c.ouvert)CGPathCloseSubpath(chemin);
            for(int i=0;i<2;++i){
                couleur(i?creme:fond,.94f);
                CGContextAddPath(ctx,chemin);CGContextSetLineWidth(ctx,course?(i?2.6:6):(i?1.6:3));CGContextStrokePath(ctx);
            }
            CGPathRelease(chemin);
            if(cache){
                cache->piste=&c;cache->points=c.points.data();cache->cadre=r;cache->e=e;
                cache->cx=cx;cache->cy=cy;cache->zoom=k;cache->pixels.resize(octets);
                std::memcpy(cache->pixels.data(),CGBitmapContextGetData(ctx),octets);
            }
        }
        if(course)for(int i=course->participants-1;i>=0;i--){
            if(i&&course->pilotes[i].arrive)continue;
            auto p=plan(positionPiste(c,course->pilotes[i].s));float d=i?3:6;
            couleur(i?0x2d3948:creme);
            CGContextFillEllipseInRect(ctx,CGRectMake(p.x-d-1.6,p.y-d-1.6,d*2+3.2,d*2+3.2));
            couleur(i?0xd4e5e5:0xed431f);
            CGContextFillEllipseInRect(ctx,CGRectMake(p.x-d,p.y-d,d*2,d*2));
        }
    }
    Carte sortie(float x,float y,float largeur,float hauteur){
        [texture replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:CGBitmapContextGetData(ctx) bytesPerRow:w*4];
        return {texture,V4{x/largeur,y/hauteur,w/largeur,h/hauteur}};
    }
};
// Repère de l’accueil, 1512 × 950. La découpe des lames est aussi leur
// surface de clic. Les onglets suivent la même arche sur toute sa largeur.
struct AccueilFerro {
    Peintre& p;
    CGContextRef c;
    explicit AccueilFerro(Peintre& toile):p(toile),c(toile.ctx){}
    static float arche(float x){return 167.f+.00023f*(x-909)*(x-909);}
    static float pente(float x){return .00046f*(x-909);}
    static CGPathRef lame(int i){
        auto t=CGPathCreateMutable();
        if(i==0){
            CGPathMoveToPoint(t,nullptr,-38,421);
            CGPathAddCurveToPoint(t,nullptr,26,303,108,282,222,262);
            CGPathAddCurveToPoint(t,nullptr,303,248,386,234,430,248);
            CGPathAddCurveToPoint(t,nullptr,464,259,459,288,447,316);
            CGPathAddLineToPoint(t,nullptr,429,360);
            CGPathAddCurveToPoint(t,nullptr,420,381,407,386,378,390);
            CGPathAddCurveToPoint(t,nullptr,240,412,49,442,-38,532);
        }else if(i==1){
            CGPathMoveToPoint(t,nullptr,-38,580);
            CGPathAddCurveToPoint(t,nullptr,20,482,109,461,224,435);
            CGPathAddCurveToPoint(t,nullptr,315,415,370,404,399,420);
            CGPathAddCurveToPoint(t,nullptr,422,431,420,455,412,480);
            CGPathAddLineToPoint(t,nullptr,400,518);
            CGPathAddCurveToPoint(t,nullptr,393,541,386,544,362,549);
            CGPathAddCurveToPoint(t,nullptr,215,580,46,615,-38,693);
        }else{
            CGPathMoveToPoint(t,nullptr,-38,736);
            CGPathAddCurveToPoint(t,nullptr,18,633,101,617,215,588);
            CGPathAddCurveToPoint(t,nullptr,309,565,367,553,392,572);
            CGPathAddCurveToPoint(t,nullptr,413,589,406,610,399,633);
            CGPathAddLineToPoint(t,nullptr,389,664);
            CGPathAddQuadCurveToPoint(t,nullptr,384,683,355,690);
            CGPathAddCurveToPoint(t,nullptr,196,730,56,763,-38,860);
        }
        CGPathCloseSubpath(t);return t;
    }
    static CGPathRef onglet(int k){
        float x=494+226*k,r=x+225;
        auto t=CGPathCreateMutable();
        CGPathMoveToPoint(t,nullptr,x+23,arche(x+23));
        CGPathAddQuadCurveToPoint(t,nullptr,x+107,arche(x+107)-2,x+205,arche(x+205));
        CGPathAddQuadCurveToPoint(t,nullptr,r+4,arche(r),r-2,arche(r)+20);
        CGPathAddLineToPoint(t,nullptr,r-18,arche(r-18)+61);
        CGPathAddQuadCurveToPoint(t,nullptr,r-24,arche(r-24)+79,r-43,arche(r-43)+79);
        CGPathAddQuadCurveToPoint(t,nullptr,x+76,arche(x+76)+76,x+2,arche(x+2)+80);
        CGPathAddQuadCurveToPoint(t,nullptr,x-24,arche(x-24)+80,x-17,arche(x-17)+60);
        CGPathAddLineToPoint(t,nullptr,x+1,arche(x+1)+16);
        CGPathAddQuadCurveToPoint(t,nullptr,x+7,arche(x+7),x+23,arche(x+23));
        CGPathCloseSubpath(t);return t;
    }
    static int cible(float x,float y){
        if(x<0||x>1406||y<128||y>874)return -1;
        for(int i=0;i<7;i++){
            auto t=i<4?onglet(i):lame(i-4);
            bool dedans=CGPathContainsPoint(t,nullptr,CGPointMake(x,y),false);
            CGPathRelease(t);if(dedans)return i;
        }
        // Le chant supérieur et les petits joints entre onglets sont actifs.
        float v=y-arche(x);
        if(x>=465&&x<1405&&v>=-22&&v<=91)
            return std::clamp(int((x-486+v*.31f)/226),0,3);
        return -1;
    }
    void ombre(float rayon,float profondeur,bool orClair=false){
        auto teinte=CGColorCreateGenericRGB(orClair?1:.04,orClair?.46:.02,orClair?.035:.01,orClair?.93:.8);
        CGContextSetShadowWithColor(c,CGSizeMake(0,profondeur),rayon,teinte);
        CGColorRelease(teinte);
    }
    void trait(CGPathRef t,float largeur,unsigned ton,float alpha=1){
        p.couleur(ton,alpha);CGContextSetLineWidth(c,largeur);
        CGContextAddPath(c,t);CGContextStrokePath(c);
    }
    void fondu(CGPathRef t,CGPoint a,CGPoint b,const CGFloat* tons,const CGFloat* positions,int n){
        CGContextSaveGState(c);CGContextAddPath(c,t);CGContextClip(c);
        auto cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        auto g=CGGradientCreateWithColorComponents(cs,tons,positions,n);
        CGContextDrawLinearGradient(c,g,a,b,kCGGradientDrawsBeforeStartLocation|kCGGradientDrawsAfterEndLocation);
        CGGradientRelease(g);CGColorSpaceRelease(cs);CGContextRestoreGState(c);
    }
    void reflet(CGPathRef t,float x,float y,float largeur,float haut,float intensite){
        CGContextSaveGState(c);
        if(t){CGContextAddPath(c,t);CGContextClip(c);}
        CGContextTranslateCTM(c,x,y);CGContextScaleCTM(c,largeur,haut);
        auto cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        CGFloat tons[]={1,.925,.78,intensite,1,.62,.27,.39*intensite,1,.41,.13,0};
        CGFloat lieux[]={0,.33,1};
        auto g=CGGradientCreateWithColorComponents(cs,tons,lieux,3);
        CGContextDrawRadialGradient(c,g,CGPointZero,0,CGPointZero,1,0);
        CGGradientRelease(g);CGColorSpaceRelease(cs);CGContextRestoreGState(c);
    }
    void volume(CGPathRef t,float x,float y,float h,float angle,bool actif,bool lateral){
        CGContextSaveGState(c);ombre(lateral?20:9,lateral?13:6);
        p.couleur(0x160f0c);CGContextAddPath(c,t);CGContextFillPath(c);
        CGContextSetShadowWithColor(c,CGSizeZero,0,nullptr);
        CGFloat positions[]={0,.045,.30,.71,.955,1};
        CGFloat brun[]={.54,.425,.36,1,.355,.281,.245,1,.272,.211,.183,1,.197,.15,.13,1,.178,.134,.117,1,.184,.141,.123,1};
        CGFloat cuivre[]={.73,.468,.284,1,.413,.264,.18,1,.258,.174,.144,1,.198,.136,.117,1,.29,.166,.094,1,.59,.295,.098,1};
        fondu(t,CGPointMake(x,y),CGPointMake(x-h*angle,y+h),actif?cuivre:brun,positions,6);
        CGFloat lumiere[]={.015,.009,.006,.42,.03,.02,.02,.05,.916,.704,.519,.095,.99,.765,.561,.26};
        CGFloat pas[]={0,.42,.81,1};
        fondu(t,CGPointMake(lateral?25:x-114,y),CGPointMake(lateral?428:x+132,y),lumiere,pas,4);
        if(actif){
            reflet(t,x+97,y+5,lateral?187:145,99,.29f);
            ombre(18,0,true);trait(t,4.7f,0xff8423,lateral?.56f:.67f);
            ombre(6,0,true);trait(t,2.5f,0xffc36a,.90f);
            CGContextSetShadowWithColor(c,CGSizeZero,0,nullptr);
            auto bord=CGPathCreateCopyByStrokingPath(t,nullptr,3.8,kCGLineCapRound,kCGLineJoinRound,1);
            reflet(bord,lateral?91:x-67,lateral?296:y+6,lateral?206:113,52,.97f);
            reflet(bord,lateral?399:x+69,lateral?381:y+73,lateral?192:105,57,.90f);
            CGPathRelease(bord);
        }else trait(t,1.35f,0xffdebf,.36f);
        CGContextRestoreGState(c);
    }
    void modes(int choix){
        auto base=CGPathCreateMutable();
        CGPathMoveToPoint(base,nullptr,344,268);
        CGPathAddCurveToPoint(base,nullptr,416,178,673,156,873,152);
        CGPathAddCurveToPoint(base,nullptr,1085,149,1305,179,1390,220);
        CGPathAddQuadCurveToPoint(base,nullptr,1410,230,1399,256);
        CGPathAddLineToPoint(base,nullptr,1373,321);
        CGPathAddCurveToPoint(base,nullptr,1073,247,717,220,423,353);
        CGPathCloseSubpath(base);
        CGContextSaveGState(c);ombre(18,11);
        p.couleur(0x1e1512);CGContextAddPath(c,base);CGContextFillPath(c);CGContextRestoreGState(c);
        CGFloat positions[]={0,.26,.61,1};
        CGFloat tons[]={.49,.405,.345,1,.29,.215,.176,1,.16,.105,.08,1,.105,.067,.048,1};
        fondu(base,{0,149},{0,320},tons,positions,4);
        trait(base,1.4f,0xf8c290,.29);
        reflet(base,485,219,168,67,.53);CGPathRelease(base);
        const char* titres[]={"Course","Championnat","Chrono","Route sans fin"};
        constexpr float offsets[]={-57,-95,-57,-94};
        for(int k=3;k>=0;k--){
            auto t=onglet(k);
            float x=595+226*k,y=arche(x);
            volume(t,x,y,78,pente(x),choix==k,false);
            CGContextSaveGState(c);CGContextTranslateCTM(c,x,y+41);
            CGContextRotateCTM(c,std::atan(pente(x)));ombre(4,2);
            p.label(titres[k],offsets[k],10,k%2?28:31,k==choix?creme:0xe6cfb7,true,false,194);
            CGContextRestoreGState(c);CGPathRelease(t);
        }
    }
    void lateral(int i,bool actif){
        auto t=lame(i);
        float y=i==0?269:i==1?439:590;
        // La face est décalée de son chant poli. Ne pas épaissir le liseré
        // au sommet de la courbe, là où le contraste vient déjà du biseau.
        CGContextSaveGState(c);CGContextTranslateCTM(c,-7,i==0?-20:-13);ombre(13,5);
        p.couleur(0x483a35);CGContextAddPath(c,t);CGContextFillPath(c);
        CGContextSetShadowWithColor(c,CGSizeZero,0,nullptr);
        CGFloat lieux[]={0,.5,.89,1};
        CGFloat tons[]={.254,.202,.17,1,.168,.126,.112,1,.583,.449,.353,1,.93,.739,.558,1};
        fondu(t,{0,0},{430,0},tons,lieux,4);trait(t,1.4,0xf5c9a1,.36);
        reflet(t,i?371:410,y-12,94,46,actif?.64:.37);
        CGContextRestoreGState(c);
        volume(t,181,y,i?146:161,-.206f,actif,true);
        if(actif){
            reflet(t,429,301,126,150,.36);
            reflet(nullptr,114,285,105,19,.32);
            reflet(nullptr,398,386,93,15,.41);
        }
        CGPathRelease(t);
        CGContextSaveGState(c);
        unsigned encre=actif?0xffead1:0xe2c4a8;
        CGContextTranslateCTM(c,i==0?99:i==1?87:91,i==0?380:i==1?553:706);
        CGContextRotateCTM(c,i==0?-.193:-.218);
        CGContextConcatCTM(c,CGAffineTransformMake(1,0,-.17,1,0,0));
        ombre(5,2);
        if(i==0){
            for(int j=0;j<3;j++)for(int k=0;k<5;k++)if((j+k)%2==0)
                p.cadre(CGRectMake(11*k-2*j,-33+11*j,11.3,11.3),.6,encre);
            p.couleur(encre);CGContextSetLineWidth(c,3);
            CGContextMoveToPoint(c,-1,-33);CGContextAddLineToPoint(c,-10,13);CGContextStrokePath(c);
            p.cadre(CGRectMake(72,-43,3,58),1,ocre);
        }else if(i==1){
            for(int k=1;k>=0;k--){
                float x=k*20,y=-k*7;
                p.couleur(k?0xab8973:encre);
                CGContextFillEllipseInRect(c,CGRectMake(x-9,y-30,18,18));
                p.cadre(CGRectMake(x-18,y-9,36,19),9,k?0xab8973:encre);
            }
        }else{
            CGContextSaveGState(c);CGContextTranslateCTM(c,0,-12);
            for(int k=0;k<8;k++){
                p.cadre(CGRectMake(-4,-24,8,11),1,encre);CGContextRotateCTM(c,.785398);
            }
            p.couleur(encre);CGContextSetLineWidth(c,8);
            CGContextStrokeEllipseInRect(c,CGRectMake(-13,-13,26,26));CGContextRestoreGState(c);
        }
        CGContextConcatCTM(c,CGAffineTransformMake(1,0,.055,1,0,0));
        if(!i)p.label("Solo",105,7,62,encre,true);
        else if(i==1)p.label("Multijoueur",65,6,40,encre,true,false,235);
        else p.label("Réglages",58,1,44,encre,true,false,219);
        CGContextRestoreGState(c);
    }
    void peindre(int choix,int joueurs,int selectionAccueil=0){
        p.voile(0,318,.54f,0);p.voile(734,950,0,.47f);
        CGContextSaveGState(c);CGContextTranslateCTM(c,71,102);CGContextScaleCTM(c,1.42,1);
        ombre(6,3);p.label("BITUME",0,0,75,creme,true);CGContextRestoreGState(c);
        p.label("C O U R S E    P R O C É D U R A L E",94,135,15,0xc3a17e,true);
        auto aile=CGPathCreateMutable();CGPathMoveToPoint(aile,nullptr,-19,268);
        CGPathAddCurveToPoint(aile,nullptr,62,131,288,186,627,102);
        CGPathAddCurveToPoint(aile,nullptr,246,202,45,138,21,322);
        CGPathAddLineToPoint(aile,nullptr,-19,331);CGPathCloseSubpath(aile);
        CGFloat tons[]={.26,.205,.177,1,.117,.094,.084,1,.266,.181,.137,1,.574,.379,.219,1};
        CGFloat lieux[]={0,.24,.68,1};fondu(aile,{0,0},{560,0},tons,lieux,4);
        CGPathRelease(aile);
        aile=CGPathCreateMutable();CGPathMoveToPoint(aile,nullptr,-19,268);
        CGPathAddCurveToPoint(aile,nullptr,62,131,288,186,627,102);
        CGContextSaveGState(c);ombre(11,0,true);trait(aile,2.35,0xfbba66,.81f);
        CGContextRestoreGState(c);CGPathRelease(aile);
        modes(choix);
        for(int i=2;i>=0;i--)lateral(i,i==selectionAccueil);
        auto pied=CGPathCreateMutable();
        CGPathMoveToPoint(pied,nullptr,-28,904);
        CGPathAddCurveToPoint(pied,nullptr,190,774,487,927,823,960);
        CGPathAddLineToPoint(pied,nullptr,-28,978);CGPathCloseSubpath(pied);
        CGFloat bas[]={.309,.212,.149,1,.216,.154,.124,1,.126,.101,.092,1,.095,.073,.065,1};
        fondu(pied,{0,843},{0,970},bas,lieux,4);
        trait(pied,1.6f,0xe7a863,.63);reflet(pied,154,853,188,30,.46);CGPathRelease(pied);
        p.label("Entrée   Choisir",39,922,18,0xe9d2bb);
        p.label("Tab   Mode",204,922,18,0xe9d2bb);
        p.label("D   Départ rapide",328,922,18,0xe9d2bb);
        // David, 19/12/2026 : « le FERRO sur l’écran titre ça veut rien dire
        // c’est m4d135 mon pseudo, avec pti logo qui est sur mon github ».
        NSString* version=[NSBundle.mainBundle objectForInfoDictionaryKey:@"CFBundleShortVersionString"];
        p.avatar(1288,920,11);
        p.label(std::string(bitume::signature::pseudo)+([version isKindOfClass:NSString.class]?
                std::string("   ·   ")+version.UTF8String:std::string()),1306,926,17,0xe6c9ac);
        if(joueurs>1)p.label(texte("%d pilotes",joueurs),49,811,23,ocre,true);
    }
};
struct Tableau {
    std::vector<Carte> cartes;
    Carte vitesse{};
    FondCircuit fondCircuit;
    Toile compteTour,chronometre,trace;
    unsigned allocations()const{return compteTour.allocations+chronometre.allocations+trace.allocations;}
    std::array<int,10> chiffres{};
    int choix=-1,camera=-1,participants=-1,tours=-1,accueil=-1;
    float W=0,H=0,meteo=-1;
    Phase phase=Phase::Piste;
    const std::vector<Carte>& peindre(id<MTLDevice> gpu,const std::vector<Circuit>& liste,const Course& course,
                                     int selection,float pluie,Phase etat,float largeur,float hauteur,int plan=0,
                                     const RecordChrono& record={},int mode=0,int joueurs=1,bool manuelle=false,double horloge=0,
                                     int selectionAccueil=0){
        if(etat!=Phase::Piste&&etat==phase&&W==largeur&&H==hauteur&&selection==choix&&meteo==pluie&&camera==plan&&
           participants==course.participants&&tours==course.tours&&
           accueil==selectionAccueil*1024+mode*8+joueurs)return cartes;
        cartes.clear();
        participants=course.participants;tours=course.tours;accueil=selectionAccueil*1024+mode*8+joueurs;
        camera=plan;W=largeur;H=hauteur;phase=etat;choix=selection;meteo=pluie;
        const auto& piste=liste[choix];
        float e=std::min(W/1512.f,H/950.f);
        if(phase==Phase::Choix){
            Peintre p(gpu,CadreMenu(W,H));
            AccueilFerro(p).peindre(mode,joueurs,selectionAccueil);
            cartes.push_back(p.sortie((W-p.w)*.5f,(H-p.h)*.5f,W,H));
        }else if(phase==Phase::Piste){
            auto& pilote=course.pilotes[0];
            // Voyant de passage du jeu Web : la barre clignote au régime de
            // changement, 12 100 tr/min en boîte manuelle, 12 600 en automatique.
            // L'horloge est celle de la simulation, qui tourne aussi sous les feux.
            const bool passer=pilote.rapport>0&&pilote.rapport<6&&pilote.regime>(manuelle?12100.f:12600.f);
            const bool eteint=passer&&std::fmod(horloge,.12)>=.06;
            const std::array<int,10> etatMoteur={int(W),int(H),participants,course.position,pilote.tour,
                course.tours,pilote.rapport,int(std::abs(pilote.vitesse)*3.6f+.5f),int(std::ceil(pilote.regime/500)),int(eteint)};
            if(!vitesse.image||chiffres!=etatMoteur){
            Peintre p(gpu,e,392,102,&compteTour);
            p.cadre(CGRectMake(0,0,392,102),14,0x0c1219,.81);
            p.cadre(CGRectMake(12,6,365,2),1,0xdb4d32);
            p.label(participants==1?"CHRONO":"POSITION",18,32,12);p.label("TOUR",135,32,12);p.label("RAPPORT",233,32,12);
            p.label("KM/H",324,32,12);
            p.label(participants==1?std::string("Solo"):texte("%d/%d",course.position,participants),14,73,34,creme,true);
            p.label(texte("%d/%d",std::min(pilote.tour,course.tours),course.tours),130,73,34,creme,true);
            // Même affichage que le jeu Web : R en marche arrière, N au point mort.
            p.label(pilote.rapport<0?std::string("R"):pilote.rapport?texte("%d",pilote.rapport):std::string("N"),242,73,34,ocre,true);
            p.label(texte("%03d",int(std::abs(pilote.vitesse)*3.6f+.5f)),302,73,34,creme,true);
            for(int i=0;i<26;i++){
                const bool allume=i<pilote.regime/500;
                p.cadre(CGRectMake(15+i*14,87,11,5),2,allume?(i<20?ocre:0xf9492c):0x55565b,allume&&eteint?.35f:1.f);
            }
            chiffres=etatMoteur;vitesse=p.sortie(24*e,22*e,W,H);
            }
            cartes.push_back(vitesse);
            const bool solo=participants==1;
            const int largeurTemps=solo?266:233,hauteurTemps=record.actif?120:90;
            Peintre temps(gpu,e,largeurTemps,hauteurTemps,&chronometre);
            temps.cadre(CGRectMake(0,0,largeurTemps,hauteurTemps),14,0x0c1219,.73);
            temps.label("TOUR",18,34,13);
            temps.label(chrono(course.tempsTour),solo?112:82,36,26,creme,true);
            temps.label(solo?"SESSION":"RECORD",18,68,13);
            temps.label(solo?tempsPrecis(course.meilleur):course.meilleur>0?chrono(course.meilleur):"—",
                        solo?112:83,70,21,record.actif?creme:ocre,true);
            if(record.actif){
                if(record.meteoChangee)temps.label(record.libelle(),18,100,14,ocre,false,false,230);
                else{
                    temps.label(record.pluie?"REC. PLUIE":"REC. SEC",18,100,13,ocre);
                    temps.label(tempsPrecis(record.temps),112,102,21,ocre,true);
                }
            }
            cartes.push_back(temps.sortie(W-temps.w-24*e,22*e,W,H));
            Peintre plan(gpu,e,225,222,&trace,true);
            plan.circuit(piste,CGRectMake(14,14,197,194),&course,&fondCircuit,e);
            cartes.push_back(plan.sortie(15*e,H-plan.h-21*e,W,H));
        }else{
            Peintre p(gpu,e,592,376);
            p.cadre(CGRectMake(0,0,592,376),25,0x120f0f,.90);
            p.label(phase==Phase::Arrivee?"ARRIVÉE":"PAUSE",38,83,56,creme,true);
            p.label(piste.nom,42,128,26,ocre,true,false,513);
            auto bilan=participants==1?"Chrono   "+chrono(course.temps):texte("Position  %d / %d      ·      %s",course.position,participants,chrono(course.temps).c_str());
            if(participants==1&&course.meilleur>0)bilan+="     ·     Tour   "+tempsPrecis(course.meilleur);
            if(record.actif){
                p.label(bilan,44,156,19,creme,false,false,504);
                p.label(record.libelle(),44,183,20,ocre,true,false,496);
            }else p.label(bilan,44,174,22,creme,false,false,504);
            p.cadre(CGRectMake(43,194,506,1),0,creme,.5f);
            p.label(phase==Phase::Arrivee?"Entrée   Rejouer":"Entrée   Reprendre",43,238,24,ocre);
            p.label("R   Repartir      Échap   Choisir le circuit",44,285,22);
            p.label("L   Revoir la course       V   Caméra",44,332,20,creme,false,true);
            cartes.push_back(p.sortie(.5f*(W-p.w),.5f*(H-p.h),W,H));
        }
        return cartes;
    }
};
}
