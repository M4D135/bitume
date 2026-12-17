#pragma once
#import <CoreText/CoreText.h>
#include "Rendu.hpp"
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
struct Peintre {
    CGContextRef ctx;
    int w,h;
    Texture texture;
    Peintre(id<MTLDevice> gpu,float e,int l,int haut):w(ceilf(e*l)),h(ceilf(e*haut)){
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:w height:h mipmapped:NO];
        d.usage=MTLTextureUsageShaderRead;d.storageMode=MTLStorageModeShared;
        texture=[gpu newTextureWithDescriptor:d];
        auto s=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        ctx=CGBitmapContextCreate(nullptr,w,h,8,w*4,s,uint32_t(kCGBitmapByteOrder32Little)|kCGImageAlphaPremultipliedFirst);
        CGColorSpaceRelease(s);
        verifier(texture&&ctx,"Initialisation du tableau impossible");
        CGContextTranslateCTM(ctx,0,h);CGContextScaleCTM(ctx,e,-e);
        CGContextSetLineJoin(ctx,kCGLineJoinRound);CGContextSetLineCap(ctx,kCGLineCapRound);
    }
    ~Peintre(){CGContextRelease(ctx);}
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
        CGContextDrawLinearGradient(ctx,grad,CGPointMake(0,y),CGPointMake(0,z),0);
        CGGradientRelease(grad);CGColorSpaceRelease(cs);
    }
    void fleche(float x,float y,int sens){
        couleur(creme);CGContextBeginPath(ctx);
        CGContextMoveToPoint(ctx,x-sens*7,y-14);
        CGContextAddLineToPoint(ctx,x+sens*6,y);
        CGContextAddLineToPoint(ctx,x-sens*7,y+14);
        CGContextSetLineWidth(ctx,4);CGContextStrokePath(ctx);
    }
    void circuit(const Circuit& c,CGRect r,const Course* course=nullptr){
        float x0=1e9f,y0=x0,x1=-x0,y1=-y0;
        for(auto& p:c.points){x0=std::min(x0,p.x);x1=std::max(x1,p.x);y0=std::min(y0,p.z);y1=std::max(y1,p.z);}
        float k=std::min(r.size.width/(x1-x0),r.size.height/(y1-y0));
        auto plan=[&](Point p){return CGPointMake(CGRectGetMidX(r)+(p.x-.5f*(x0+x1))*k,CGRectGetMidY(r)+(p.z-.5f*(y0+y1))*k);};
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
struct Tableau {
    std::vector<Carte> cartes;
    int choix=-1,camera=-1,participants=-1,tours=-1;
    float W=0,H=0,meteo=-1;
    Phase phase=Phase::Piste;
    const std::vector<Carte>& peindre(id<MTLDevice> gpu,const std::vector<Circuit>& liste,const Course& course,
                                     int selection,float pluie,Phase etat,float largeur,float hauteur,int plan=0,
                                     const RecordChrono& record={}){
        if(etat!=Phase::Piste&&etat==phase&&W==largeur&&H==hauteur&&selection==choix&&meteo==pluie&&camera==plan&&
           participants==course.participants&&tours==course.tours)return cartes;
        cartes.clear();
        participants=course.participants;tours=course.tours;
        camera=plan;W=largeur;H=hauteur;phase=etat;choix=selection;meteo=pluie;
        const auto& piste=liste[choix];
        float e=std::min(W/1512.f,H/950.f);
        if(phase==Phase::Choix){
            Peintre p(gpu,e,1512,950);
            p.voile(0,346,.74f,0);p.voile(514,770,0,.81f);p.voile(770,950,.81f,.96f);
            CGContextSaveGState(p.ctx);
            CGContextTranslateCTM(p.ctx,60,101);
            CGContextScaleCTM(p.ctx,1.42,1);
            p.label("BITUME",0,3,75,0x231815,true);
            p.label("BITUME",0,0,75,creme,true);
            CGContextRestoreGState(p.ctx);
            p.label("C O U R S E    P R O C É D U R A L E",79,134,16,0xffdbac);
            // La ligne d'épaule se prolonge au-dessus du capot, sans le masquer.
            p.couleur(0xffbe66,.89f);CGContextSetLineWidth(p.ctx,2.1);
            CGContextMoveToPoint(p.ctx,-12,251);
            CGContextAddCurveToPoint(p.ctx,97,121,455,197,641,133);
            CGContextStrokePath(p.ctx);
            const auto distance=piste.ouvert?std::string("Point à point"):texte(tours==1?"%d tour":"%d tours",tours);
            p.ruban(577,114,236,72,20,participants>1,false);
            p.ruban(820,97,236,72,10,participants==1,false);
            p.ruban(1060,105,232,72,-9,false,false);
            p.label("Course",628,166,32,creme,true);
            p.label("Chrono",869,147,32,creme,true);
            p.label(distance,piste.ouvert?1088:1106,147,27,creme,true,false,174);
            if(!piste.ouvert)p.label("N",1240,148,17,ocre,true);
            p.ruban(-54,209,563,107,39,true);
            p.ruban(-46,350,479,75,25);
            p.ruban(-46,447,451,72,22);
            // Drapeau à damier incliné.
            CGContextSaveGState(p.ctx);CGContextTranslateCTM(p.ctx,91,291);
            CGContextRotateCTM(p.ctx,-.117);
            for(int j=0;j<3;j++)for(int i=0;i<5;++i){
                if((i+j)%2==0)p.cadre(CGRectMake(9*i-2*j,-28+9*j,9.3,9.3),.6,creme);
            }
            p.couleur(creme);CGContextSetLineWidth(p.ctx,2.6);CGContextMoveToPoint(p.ctx,-1,-27);
            CGContextAddLineToPoint(p.ctx,-10,13);CGContextStrokePath(p.ctx);
            CGContextRestoreGState(p.ctx);
            p.label("Départ",175,297,56,creme,true);
            p.label("Entrée",386,282,19,0xffdbac,true);
            p.label("M",69,414,20,ocre,true);p.label("Météo",122,414,29,creme,true);
            p.label(pluie>0?"Pluie":"Sec",297,404,26,0xffd592,true);
            p.label("V",69,506,20,ocre,true);p.label("Vue",122,506,29,creme,true);
            p.label(camera==0?"Cockpit":"Poursuite",220,498,25,0xffd592,true);
            p.ruban(49,606,67,73,0,false,false);p.fleche(75,642,-1);
            p.ruban(635,606,67,73,0,false,false);p.fleche(661,642,1);
            p.label(piste.nom,134,639,34,0x221814,true,false,462);
            p.label(piste.nom,134,637,34,creme,true,false,462);
            auto km=texte("%.2f",piste.longueur/1000.f);
            std::replace(km.begin(),km.end(),'.',',');
            p.label(km+" km   /   "+distance+(participants==1?"   /   Chrono":"   /   12 pilotes"),136,673,19,creme,false,true);
            for(size_t j=0;j<liste.size();++j){
                float x=48+160*j,y=727+1.06f*(float(j)-4)*(float(j)-4);
                bool actif=int(j)==choix;
                if(actif)y-=14;
                p.ruban(x,y,148,106,0,actif,false);
                p.label(texte("%02d",int(j)+1),x+13,y+26,15,actif?creme:0xe1b892,true);
                p.circuit(liste[j],CGRectMake(x+16,y+33,101,55));
            }
            p.label("←  →   Circuit",59,913,20,creme,false,true);
            p.label("↑  ↓   Accélérer et freiner",275,913,20,creme,false,true);
            p.label("Échap   Pause",621,913,20,creme,false,true);
            p.label("T   Course ou chrono",848,913,20,creme,false,true);
            if(!piste.ouvert)p.label("N   Tours",1120,913,20,creme,false,true);
            p.label("F E R R O",1358,913,17,0xe6c9ac);
            cartes.push_back(p.sortie((W-p.w)*.5f,(H-p.h)*.5f,W,H));
        }else if(phase==Phase::Piste){
            auto& pilote=course.pilotes[0];
            Peintre p(gpu,e,392,102);
            p.cadre(CGRectMake(0,0,392,102),14,0x0c1219,.81);
            p.cadre(CGRectMake(12,6,365,2),1,0xdb4d32);
            p.label(participants==1?"CHRONO":"POSITION",18,32,12);p.label("TOUR",135,32,12);p.label("RAPPORT",233,32,12);
            p.label("KM/H",324,32,12);
            p.label(participants==1?std::string("Solo"):texte("%d/%d",course.position,participants),14,73,34,creme,true);
            p.label(texte("%d/%d",std::min(pilote.tour,course.tours),course.tours),130,73,34,creme,true);
            p.label(texte("%d",pilote.rapport),242,73,34,ocre,true);
            p.label(texte("%03d",int(pilote.vitesse*3.6f+.5f)),302,73,34,creme,true);
            for(int i=0;i<26;i++)p.cadre(CGRectMake(15+i*14,87,11,5),2,i<pilote.regime/500?(i<20?ocre:0xf9492c):0x55565b);
            cartes.push_back(p.sortie(24*e,22*e,W,H));
            const bool solo=participants==1;
            const int largeurTemps=solo?266:233,hauteurTemps=record.actif?120:90;
            Peintre temps(gpu,e,largeurTemps,hauteurTemps);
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
            Peintre plan(gpu,e,225,222);
            plan.circuit(piste,CGRectMake(14,14,197,194),&course);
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
            p.label("V   Caméra       M   Météo       Espace   Frein",44,332,20,creme,false,true);
            cartes.push_back(p.sortie(.5f*(W-p.w),.5f*(H-p.h),W,H));
        }
        return cartes;
    }
};
}
