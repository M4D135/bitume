#pragma once
#include "Menu.hpp"
#include <algorithm>
#include <array>
#include <cmath>

namespace bitume {
// Échantillonnage orthographique du profil de gomme. L’axe incliné montre
// le flanc et la bande de roulement, dont le motif suit le tour de la roue.
// Ces quatre petites images sont calculées une fois à l’ouverture des stands.
struct Pneumatiques {
    std::array<CGImageRef,4> images{};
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
    static CGImageRef fabriquer(int type){
        constexpr int w=384,h=460;
        auto cs=CGColorSpaceCreateDeviceRGB();
        auto ctx=CGBitmapContextCreate(nullptr,w,h,8,4*w,cs,uint32_t(kCGBitmapByteOrder32Little)|kCGImageAlphaPremultipliedFirst);
        CGColorSpaceRelease(cs);
        verifier(ctx,"Pneumatique indisponible");
        auto pixels=static_cast<uint32_t*>(CGBitmapContextGetData(ctx));
        const float sinus=type==2?.18f:type==3?.29f:.34f,cosinus=sqrtf(1-sinus*sinus);
        Hasard bruit{uint32_t(198348+type)};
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
                auto n=simd_normalize(V{nu*cosinus-nq*sinus,ny,nu*sinus+nq*cosinus});
                float soleil=std::max(0.f,simd_dot(n,V{.49f,.815f,-.27f}));
                float spot=std::max(0.f,simd_dot(n,V{-.16f,.814f,.556f}));
                float bord=powf(1-std::clamp(n.z,0.f,1.f),4);
                float grain=bruit(),clair=15+11*grain+23*std::max(0.f,n.y)+33*soleil;
                float reflet=88*powf(spot,15)+soleil*bord*175+21*bord;
                // Lèvres de moulage, anneau intérieur et cavité du talon.
                if(r<.89f){
                    float anneaux=expf(-fabsf(r-.64f)*98)+.46f*expf(-fabsf(r-.80f)*118);
                    reflet+=anneaux*(40+36*y);clair*=.59f+.23f*y;
                    if(r<.60f){reflet=8+14*std::max(.0f,-y);clair=3+grain*5;}
                }
                if(type==3)clair+=70*nr*std::max(0.f,.44f+n.y*.45f)*(.38f+bruit());
                if(grain>.992f&&r>.85f)reflet+=90*(1+y)*bruit();
                float ombre=(1-.84f*s)*(.68f+.32f*std::max(.0f,y+.53f));
                auto canal=[&](float t){return uint32_t(std::clamp(t*ombre,0.f,255.f));};
                pixels[j*w+i]=0xff000000u|(canal(clair+reflet*1.12f)<<16)|(canal(clair*.91f+reflet*.86f)<<8)|canal(clair*.88f+reflet*.64f);
            }
        }
        auto image=CGBitmapContextCreateImage(ctx);CGContextRelease(ctx);
        return image;
    }
    Pneumatiques(){for(int i=0;i<4;i++)images[i]=fabriquer(i);}
    ~Pneumatiques(){for(auto a:images)if(a)CGImageRelease(a);}
    Pneumatiques(const Pneumatiques&)=delete;
};
inline bool pageOptions(Page p){return p==Reglages||p==ImagePage||p==SonPage||p==CommandesPage;}
inline bool pageSpeciale(Page p){return p==Conditions||p==Arret||pageOptions(p);}
inline constexpr Page ongletsOptions[]={ImagePage,Reglages,SonPage,CommandesPage};
enum class Effet {Action,Retour,Onglet,Section,Selection,Glissiere,Pilote};
struct ZoneMenu {
    float x,y,w,h;
    int ligne;
    Effet effet=Effet::Action;
    int courant=0,valeur=0;
    float centrePoignee()const{return x+w*courant/valeur;}
    bool surPoignee(float px,float py)const{
        if(effet!=Effet::Glissiere)return false;
        // La poignée de 45 × 32 est inclinée comme les autres touches.
        // Ses extrémités restent saisissables au-delà du rail.
        float v=py-(y+11);
        float u=px-centrePoignee()+16+.24f*v;
        return v>=0&&v<=32&&u>=0&&u<=43;
    }
    bool contient(float px,float py)const{
        return (px>=x&&px<=x+w&&py>=y&&py<=y+h)||surPoignee(px,py);
    }
};
struct CommandesMenu {
    Peintre* p;
    const Lignes& lignes;
    const Preferences& prefs;
    int focus;
    bool enPause;
    std::vector<ZoneMenu> zones;
    CommandesMenu(Peintre* dessin,const Lignes& liste,const Preferences& options,int ligne,bool pause):
        p(dessin),lignes(liste),prefs(options),focus(ligne),enPause(pause){}
    static constexpr unsigned sable=0xf2d1af;
    void label(std::string nom,float x,float y,float taille,unsigned teinte=creme,float max=1000,bool italique=true){
        if(p)p->label(nom,x,y,taille,teinte,italique,false,max);
    }
    void centre(const std::string& nom,float x,float y,float taille,float largeur,unsigned teinte=creme){
        if(!p)return;
        auto police=CTFontCreateUIFontForLanguage(kCTFontUIFontEmphasizedSystem,taille,nullptr);
        auto texte=CFStringCreateWithCString(nullptr,nom.c_str(),kCFStringEncodingUTF8);
        const void* cle[]={kCTFontAttributeName};const void* prop[]={police};
        auto d=CFDictionaryCreate(nullptr,cle,prop,1,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
        auto attr=CFAttributedStringCreate(nullptr,texte,d);auto l=CTLineCreateWithAttributedString(attr);
        float w=CTLineGetTypographicBounds(l,nullptr,nullptr,nullptr);
        float k=std::min(1.f,(largeur-8.f)/std::max(w,1.f));
        CGContextSaveGState(p->ctx);
        CGContextTranslateCTM(p->ctx,x-w*k*.5f-1,y+taille*.32f);CGContextScaleCTM(p->ctx,k,1);
        p->label(nom,0,0,taille,teinte,true);
        CGContextRestoreGState(p->ctx);
        CFRelease(l);CFRelease(attr);CFRelease(d);CFRelease(texte);CFRelease(police);
    }
    void ligne(float x,float y,float u,float v,float l=2,unsigned couleur=ocre,float a=1){
        if(!p)return;
        p->couleur(couleur,a);auto c=p->ctx;CGContextSetLineWidth(c,l);
        CGContextMoveToPoint(c,x,y);CGContextAddLineToPoint(c,u,v);CGContextStrokePath(c);
    }
    void ombre(float rayon,float profondeur,bool orClair=false){
        auto color=CGColorCreateGenericRGB(orClair?1:.04,orClair?.46:.02,orClair?.03:.01,.87);
        CGContextSetShadowWithColor(p->ctx,CGSizeMake(0,profondeur),rayon,color);
        CGColorRelease(color);
    }
    void degrade(float y,float h,bool actif,float force=1){
        auto cs=CGColorSpaceCreateDeviceRGB();
        CGFloat o[]={0,.058,.42,.90,1};
        CGFloat brun[]={.51,.40,.34,force,.31,.234,.203,force,.232,.17,.148,force,.133,.097,.086,force,.30,.23,.19,force};
        CGFloat ambre[]={.96,.58,.21,1,.62,.31,.11,1,.36,.158,.074,1,.46,.184,.068,1,.92,.44,.066,1};
        auto g=CGGradientCreateWithColorComponents(cs,actif?ambre:brun,o,5);
        CGContextDrawLinearGradient(p->ctx,g,{0,y},{0,y+h},kCGGradientDrawsBeforeStartLocation|kCGGradientDrawsAfterEndLocation);
        CGGradientRelease(g);CGColorSpaceRelease(cs);
    }
    void touche(float x,float y,float w,float h,bool actif,bool flamme=false){
        if(!p)return;
        auto c=p->ctx;CGContextSaveGState(c);CGContextTranslateCTM(c,x+6,y);
        CGContextConcatCTM(c,CGAffineTransformMake(1,0,-.24,1,0,0));
        auto t=CGPathCreateWithRoundedRect(CGRectMake(0,0,w-2,h),9,9,nullptr);
        ombre(actif?9:5,actif?0:4,actif);
        p->couleur(0x190f0c);CGContextAddPath(c,t);CGContextFillPath(c);
        CGContextSetShadowWithColor(c,CGSizeZero,0,nullptr);
        CGContextSaveGState(c);CGContextAddPath(c,t);CGContextClip(c);
        degrade(0,h,actif);CGContextRestoreGState(c);
        if(actif||flamme)ombre(6,0,true);
        p->couleur(actif||flamme?0xffc36e:0xf1c9a9,actif?1:flamme?.83f:.4f);
        CGContextSetLineWidth(c,actif?2.45f:1.15f);
        CGContextAddPath(c,t);CGContextStrokePath(c);
        CGPathRelease(t);CGContextRestoreGState(c);
    }
    void panneau(float y,float largeur,float h,bool accent=false){
        if(!p)return;
        auto c=p->ctx;CGContextSaveGState(c);CGContextTranslateCTM(c,0,y);
        auto t=CGPathCreateMutable();
        CGPathMoveToPoint(t,nullptr,-70,h+26);CGPathAddCurveToPoint(t,nullptr,-11,48,21,5,170,3);
        CGPathAddCurveToPoint(t,nullptr,419,-6,largeur-196,3,largeur-45,12);
        CGPathAddQuadCurveToPoint(t,nullptr,largeur+12,14,largeur-2,52);
        CGPathAddLineToPoint(t,nullptr,largeur-16,h-25);
        CGPathAddQuadCurveToPoint(t,nullptr,largeur-24,h+9,largeur-96,h+5);
        CGPathAddCurveToPoint(t,nullptr,largeur-302,h+1,108,h-31,-70,h+54);
        CGPathCloseSubpath(t);ombre(18,9);
        p->couleur(0x191310,.95);CGContextAddPath(c,t);CGContextFillPath(c);
        CGContextSetShadowWithColor(c,CGSizeZero,0,nullptr);
        CGContextSaveGState(c);CGContextAddPath(c,t);CGContextClip(c);
        degrade(0,h,false,.88f);CGContextRestoreGState(c);
        if(accent)ombre(10,0,true);
        p->couleur(accent?0xffbc63:0xebc19a,accent?.81f:.52f);CGContextSetLineWidth(c,accent?2.55f:1.3f);
        CGContextAddPath(c,t);CGContextStrokePath(c);
        CGPathRelease(t);CGContextRestoreGState(c);
    }
    void signature(const char* titre){
        if(!p)return;
        p->voile(0,312,.72f,.0f);p->voile(777,950,0,.68f);
        auto c=p->ctx;CGContextSaveGState(c);ombre(8,3);
        CGContextTranslateCTM(c,54,60);CGContextScaleCTM(c,1.42,1);
        p->label("BITUME",0,0,49,creme,true);CGContextRestoreGState(c);
        p->couleur(ocre);CGContextSetLineWidth(c,2);
        CGContextMoveToPoint(c,217,72);CGContextAddCurveToPoint(c,389,65,521,8,891,10);CGContextStrokePath(c);
        if(titre)label(titre,54,151,57);
    }
    void choix(int i,float x,float y,float largeur,int valeur,std::initializer_list<const char*> liste,bool verrou=false){
        float w=largeur/liste.size();
        int n=0;
        for(auto texte:liste){
            touche(x+w*n,y,w-3,46,n==valeur);
            centre(texte,x+w*(n+.5f),y+23,21,w-16,n==valeur?creme:sable);
            if(!verrou)zones.push_back({x+w*n,y-4,w,54,i,Effet::Selection,valeur,n});
            ++n;
        }
    }
    void glissiere(int i,float x,float y,float w,int position,int crans){
        ZoneMenu zone{x,y-26,w,52,i,Effet::Glissiere,position,crans};
        float u=zone.centrePoignee();
        if(p){
            p->cadre(CGRectMake(x-1,y-7,w+2,18),8,0x806454);
            p->cadre(CGRectMake(x,y-7,w,16),7,0x160e0c);
            CGContextSaveGState(p->ctx);ombre(9,0,true);
            if(u>x+2)p->cadre(CGRectMake(x,y-3,u-x,8),4,0xff9f2d);
            CGContextRestoreGState(p->ctx);
            touche(u-22,y-15,45,32,false,focus==i);
            touche(x+w+37,y-19,104,39,false);
        }
        centre(lignes[i].valeur,x+w+88,y,21,96);
        zones.push_back(zone);
    }
    void nom(int i,float x,float y,float taille=24){
        if(focus==i&&x<126)ligne(x-23,y+4,x-12,y-26,3.8f);
        label(lignes[i].nom,x,y,taille,focus==i?ocre:creme);
    }
    void pictogramme(int type,float x,float y,float taille=1){
        if(!p)return;
        auto c=p->ctx;
        CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);CGContextScaleCTM(c,taille,taille);
        p->couleur(sable);CGContextSetLineWidth(c,2.7);
        switch(type){
            case 0:{
                CGContextRotateCTM(c,.22);
                ligne(-13,-12,-13,15,2.3f,sable);
                for(int n=0;n<12;n++)if((n/4+n)%2==0)
                    CGContextFillRect(c,CGRectMake(-12+n%4*6,-12+n/4*6,6,6));
                break;
            }
            case 1:
                for(int n=-1;n<=1;n++)ligne(n*10+2,-12,n*10-2,12,2.7f,sable);
                ligne(-10,0,10,0,2.7f,sable);
                break;
            case 2:
                CGContextStrokeEllipseInRect(c,CGRectMake(-14,-14,28,28));
                ligne(-12,-4,12,-4,2.9f,sable);ligne(-8,-3,0,5,3,sable);
                ligne(8,-3,0,5,3,sable);ligne(0,5,0,13,3,sable);
                break;
            case 3:
                p->cadre(CGRectMake(-16,-9,21,18),3,sable);
                CGContextMoveToPoint(c,8,-4);CGContextAddLineToPoint(c,16,-10);
                CGContextAddLineToPoint(c,16,10);CGContextAddLineToPoint(c,8,4);CGContextFillPath(c);
                break;
            case 4:
                for(int k=0;k<8;k++){
                    CGContextRotateCTM(c,.78539816f);
                    CGContextFillRect(c,CGRectMake(-2,-15,4,6));
                }
                CGContextSetLineWidth(c,5.5);CGContextStrokeEllipseInRect(c,CGRectMake(-9,-9,18,18));
                break;
            default:break;
        }
        CGContextRestoreGState(c);
    }
    void retour(int i=-1){
        if(p){
            p->ruban(-64,852,1635,111,15,false,false);
            p->ruban(-44,849,330,75,10,focus==i);
        }
        label("←   Retour",55,903,28);
        zones.push_back({0,843,285,98,i,Effet::Retour});
    }
    void conditions(const std::string& nomPiste,int tours,bool special,bool sansRivaux,bool championnat){
        signature(nullptr);
        label("C O N D I T I O N S   D E   C O U R S E",56,91,14,sable);
        const char* etapes[]={"01   Circuit","02   Conditions","03   Garage et pilotes","04   Départ"};
        float x[]={534,754,976,1259,1476},y[]={52,38,47,70},f[]={19,6,-6,-16};
        for(int i=3;i>=0;i--){
            if(p)p->ruban(x[i],y[i],x[i+1]-x[i],59,f[i],i==1,false);
            centre(i==0&&championnat?"01   Saison":etapes[i],(x[i]+x[i+1])*.5f-9,y[i]+32+f[i]*.5f,22,x[i+1]-x[i]-34);
            if(i!=1)zones.push_back({x[i]-8,y[i]-6,x[i+1]-x[i],74,i==0?-1:i+5,i==0?Effet::Retour:Effet::Action});
        }
        panneau(144,993,97,focus<=1);
        nom(0,83,205,21);
        if(!special)choix(0,196,173,244,tours==5?3:tours-1,{"1","2","3","5"});
        else label(lignes[0].valeur,199,205,20,sable);
        nom(1,482,205,21);
        if(!sansRivaux)choix(1,565,173,391,prefs.rivaux,{"Faciles","Normaux","Coriaces"});
        else label(lignes[1].valeur,633,205,21,sable);
        panneau(254,972,123,focus==2);panneau(388,935,125,focus==3);panneau(526,905,279,focus>=4&&focus<=6);
        for(int i=0;i<3;i++){
            int y=321+134*i;
            if(p){
                auto c=p->ctx;
                CGContextSaveGState(c);CGContextTranslateCTM(c,115-11*i,y);
                p->couleur(sable);CGContextSetLineWidth(c,3);
                if(i==0){
                    for(int j=0;j<6;j++){
                        ligne(0,-23,0,0,2.4f,sable);ligne(-6,-17,0,-10,2,sable);ligne(6,-17,0,-10,2,sable);
                        CGContextRotateCTM(c,1.04719755f);
                    }
                }else if(i==1){
                    CGContextAddArc(c,0,5,13,3.14159265,6.2831853,0);CGContextStrokePath(c);
                    ligne(-26,8,26,8,3,sable);ligne(-19,15,19,15,2,sable);
                    for(int j=-2;j<=2;j++){
                        float a=j*.61f;ligne(18*sinf(a),5-18*cosf(a),24*sinf(a),5-24*cosf(a),2,sable);
                    }
                }else{
                    CGContextMoveToPoint(c,-18,2);CGContextAddCurveToPoint(c,-37,0,-29,-19,-15,-15);
                    CGContextAddCurveToPoint(c,-6,-34,14,-28,16,-14);CGContextAddCurveToPoint(c,33,-16,34,2,18,2);
                    CGContextClosePath(c);CGContextStrokePath(c);
                    for(int j=-1;j<=1;j++)ligne(j*13,10,j*13-6,21,3,sable);
                }
                CGContextRestoreGState(c);
            }
            ligne(146-11*i,y+24,163-11*i,y-22,2,ocre,.72f);
        }
        nom(2,181,332,31);choix(2,348,299,571,prefs.saison,{"Printemps","Été","Automne","Hiver"});
        label("Moment de",161,453,25,focus==3?ocre:creme);
        label("la course",157,482,25,focus==3?ocre:creme);
        choix(3,323,432,571,prefs.moment,{"Aube","Crépuscule","Jour","Nuit","Cycle"});
        nom(4,148,600,31);choix(4,309,565,537,prefs.meteo,{"Soleil","Pluie","Variable"});
        nom(5,118,675,23);glissiere(5,368,667,325,prefs.intensite,4);
        nom(6,110,751);choix(6,224,719,605,prefs.vent,{"Naturel","Calme","Brise","Fort","Tempête"});
        retour();
        label(nomPiste,298,898,21,sable,324);
        if(p)p->ruban(682,836,415,80,17,true);
        centre("Garage et pilotes  →",875,886,32,356);
        zones.push_back({660,829,439,109,7});
        if(focus==7)ligne(712,909,1023,900);
        if(focus==8)ligne(1293,114,1426,124,3);
    }
    void ficheOptions(const FicheOptions& fiche){
        int n=int(fiche.champs.size());
        panneau(190,1096,53+n*82);
        for(int i=0;i<n;i++){
            const auto& champ=fiche.champs[i];
            const float y=258+i*82,x=437-i*7,w=588;
            nom(i,114-4*i,y+9,24);
            if(i+1<n)ligne(105-i*4,y+41,x+w-5,y+41,1,sable,.14f);
            if(champ.crans){
                glissiere(i,x,y,w-144,champ.position,champ.crans);
            }else if(lignes[i].action){
                touche(x,y-23,w,46,focus==i);
                centre(lignes[i].valeur,x+w*.5f,y,22,w-29);
                zones.push_back({x,y-27,w,54,i});
            }else{
                int nb=int(champ.etiquettes.size());
                if(nb>5&&!std::all_of(champ.etiquettes.begin(),champ.etiquettes.end(),[](auto& s){return s.size()<=5;})){
                    touche(x,y-23,66,46,false,focus==i);
                    touche(x+w-66,y-23,66,46,false,focus==i);
                    touche(x+69,y-23,w-138,46,true);
                    centre("‹",x+33,y-2,34,41);centre("›",x+w-33,y-2,34,41);
                    centre(lignes[i].valeur,x+w*.5f-25,y,23,w-216);
                    centre(texte("%d/%d",champ.position+1,nb),x+w-112,y,17,51,sable);
                    zones.push_back({x,y-28,67,56,i,Effet::Selection,1,0});
                    zones.push_back({x+67,y-28,w-67,56,i,Effet::Selection,0,1});
                }else for(int k=0;k<nb;k++){
                    bool actif=k==champ.position;
                    float pas=w/nb;
                    touche(x+k*pas,y-23,pas-3,46,actif);
                    centre(champ.etiquettes[k],x+(k+.5f)*pas,y,21,pas-16,actif?creme:sable);
                    zones.push_back({x+k*pas,y-27,pas,54,i,Effet::Selection,champ.position,k});
                }
            }
        }
    }
    void options(Page page,const std::string& note,const OptionsMenu& menu={},int machine=4){
        signature(nullptr);
        label("RÉGLAGES",74,151,51);
        const char* titres[]={"Image","Pilotage","Son","Commandes"};
        float x[]={460,654,872,1036,1287},y[]={86,73,78,94},f[]={15,6,-5,-16};
        for(int i=3;i>=0;i--){
            if(p)p->ruban(x[i],y[i],x[i+1]-x[i],67,f[i],page==ongletsOptions[i],false);
            centre(titres[i],(x[i]+x[i+1])*.5f-10,y[i]+35+f[i]*.5f,27,x[i+1]-x[i]-42);
            zones.push_back({x[i]-8,y[i]-7,x[i+1]-x[i],79,-1,Effet::Onglet,0,i});
        }
        int fin=int(lignes.size())-1;
        std::string conseil=note;
        if(menu.compose(page)){
            auto fiche=menu.lire(page,prefs,machine);
            ficheOptions(fiche);conseil=fiche.conseil;
            const int n=int(fiche.notes.size());
            if(n)panneau(433,1068,50+35*n);
            for(int i=0;i<n;i++)label(fiche.notes[i],101-3*i,478+35*i,i?20:25,i?sable:creme,905,!i);
        }else if(page==Reglages){
            panneau(188,1096,255,focus<3);
            panneau(451,1068,365,focus>=3&&focus<=7);
            for(int i=0;i<3;i++){
                pictogramme(i,95-11*i,252+72*i,1.08f);
                ligne(121-i*11,269+i*72,132-i*11,236+i*72,2,ocre,.72f);
                nom(i,151-i*11,262+i*72,26);
                if(i!=2)ligne(105-i*11,288+i*72,1033-i*11,288+i*72,1,sable,.17f);
            }
            choix(0,482,230,542,prefs.niveau,{"Arcade","Sport","Simulation"},enPause);
            choix(1,470,302,542,prefs.boite,{"Automatique","Manuelle"});
            choix(2,458,374,542,1+prefs.aide,{"Profil","Aucune","Légère","Forte"},enPause);
            pictogramme(3,83,494);ligne(110,510,121,477,2);label("Caméra et effets",139,504,32);
            const int pos[]={prefs.champ-45,prefs.secousses,prefs.gouttes/10,prefs.sensibilite-1};
            const int max[]={60,20,20,19};
            for(int i=0;i<4;i++){
                nom(3+i,112-5*i,560+55*i,22);
                glissiere(3+i,415-5*i,552+55*i,431,pos[i],max[i]);
            }
            nom(7,88,780,23);choix(7,381,748,565,prefs.ghost,{"Masqué","Visible"});
        }else if(page==SonPage){
            panneau(208,1070,527,true);
            int niveaux[]={prefs.volume,prefs.moteurs,prefs.effets,prefs.aigus};
            for(int i=0;i<4;i++){
                nom(i,117-i*5,286+72*i,26);
                glissiere(i,408-i*5,276+72*i,441,niveaux[i],20);
            }
            nom(4,98,585,25);choix(4,388,552,545,prefs.musiqueTitre,{"Non","Oui"});
            nom(5,92,655,25);choix(5,365,622,617,prefs.stationRadio,{"Éteinte","Nuit","Crête","Port"});
            centre(lignes[5].valeur,673,702,21,565,sable);
        }else{
            panneau(183,1094,622,false);
            for(int i=0;i<fin;i++){
                nom(i,108,253+i*71,24);
                touche(511,221+i*71,448,46,false,focus==i);
                centre(lignes[i].valeur,735,244+i*71,23,416,sable);
            }
        }
        retour(fin);
        auto noms=menu.rubriques(page);
        int n=int(noms.size());
        if(n){
            float pas=std::min(217.f,1160.f/n);
            for(int i=0;i<n;i++){
                float x=313+pas*i;
                touche(x,856,pas-4,50,i==menu.section);
                centre(noms[i],x+pas*.5f-2,881,23,pas-22,i==menu.section?creme:sable);
                zones.push_back({x-2,849,pas,64,-1,Effet::Section,0,i});
            }
            label(conseil,302,934,17,sable,807,false);
            label("A / E ou Y    Page      Tab ou X    Onglet",1138,934,17,sable,349);
        }else{
            label(conseil,299,897,20,sable,900,false);
            label("Tab    Onglet suivant",1245,924,16,sable);
        }
    }
    void pause(int pilote,int gomme,int nb,const std::string& note){
        signature("PAUSE");
        if(p)p->ruban(-43,189,542,106,38,focus==0);
        label("▶    Reprendre",105,270,34);
        zones.push_back({0,191,485,125,0});
        const int premier=1+nb;
        if(nb){
            const int j=std::clamp(pilote,0,nb-1);
            // Le support et les flancs partagent les mêmes axes que les zones de clic.
            if(p){
                p->ruban(463,370,941,82,17,false,false);
                p->ruban(459,289,994,108,22,false);
                p->ruban(-61,323,611,116,43,focus>=1&&focus<=nb);
            }
            pictogramme(0,83,403,1.28f);label("Stratégie de stand",119,416,34);
            zones.push_back({0,331,535,127,j+1});
            for(int k=0;k<4;k++){
                float cx=685+k*206,cy=315-8*sinf(k*.96f);
                bool choix=k==gomme;
                if(p){
                    static const Pneumatiques roues;
                    auto c=p->ctx;
                    CGContextSaveGState(c);
                    if(choix)ombre(14,0,true);
                    p->couleur(choix?0xa64a0c:0x100b09,.76f);
                    CGContextFillEllipseInRect(c,CGRectMake(cx-91,cy-11,182,32));
                    if(choix){
                        p->couleur(0xffbe53);CGContextSetLineWidth(c,4.2);
                        CGContextStrokeEllipseInRect(c,CGRectMake(cx-90,cy-12,180,31));
                    }
                    CGContextRestoreGState(c);
                    CGContextSaveGState(c);CGContextTranslateCTM(c,cx,cy+5);CGContextScaleCTM(c,1/p->aspect,-1);
                    float h=(choix?221.f:199.f)*std::min(1.f,p->aspect);
                    CGContextDrawImage(c,CGRectMake(-h*.414,0,h*.828,h),roues.images[k]);
                    CGContextRestoreGState(c);
                    if(choix)touche(cx-91,cy+15,184,47,true);
                }
                centre(pneus[k],cx,cy+39,25,186);
                zones.push_back({cx-101,86,202,303,1+j,Effet::Selection,gomme,k});
            }
            if(nb>1){
                for(int k=0;k<nb;k++){
                    float x=558+102*k;
                    touche(x,404,94,44,k==j);
                    centre(texte("J%d",k+1),x+46,426,23,82);
                    zones.push_back({x,399,96,55,k+1,Effet::Pilote});
                }
            }
            label("Pneus au prochain arrêt",nb>1?985:787,434,25);
        }
        int k=0;
        for(int i=premier;i<int(lignes.size());i++,k++){
            float y=nb?489:358;
            y+=k*70;
            if(p)p->ruban(-46,y,538-k*8,62,20,focus==i);
            if(i==premier){pictogramme(4,77,y+40);label(lignes[i].nom,111,y+49,26);}
            else label(lignes[i].nom,86,y+49,26);
            label(lignes[i].valeur,392,y+46,23,sable);
            zones.push_back({0,y+7,474,69,i});
        }
        if(p)p->ruban(-35,879,1110,92,9,false,false);
        label("P    Reprendre",42,924,21,sable);
        label(note,257,924,19,sable,721,false);
    }
};
}
