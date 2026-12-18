#pragma once
#ifndef _WIN32
#import <CoreGraphics/CoreGraphics.h>
#endif
#include <array>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <stdexcept>
#include <vector>

namespace bitume {
enum class Essence {Chene,Hetre,Epicea,Noisetier};
inline constexpr std::array essences={Essence::Chene,Essence::Hetre,Essence::Epicea,Essence::Noisetier};

// Une graine par essence, dans un carré de 1024 unités, racines en bas.
// Les coordonnées et la lumière sont indépendantes de la résolution.
// Le dessin s'effectue à la création du tableau, jamais en course par pied.
struct Botanique {
    const int cote;
    const float e;
    uint32_t* pixels;
    uint32_t etat;
    float hasard(){
        etat=1664525u*etat+1013904223u;
        return float(etat>>8)*(1.f/16777216.f);
    }
    static uint32_t pigment(bool limbe,float k){
        k=std::clamp(k,.02f,1.f);
        auto r=uint32_t(limbe?14+185*k:13+163*k);
        auto v=uint32_t(limbe?27+202*k:10+142*k);
        auto b=uint32_t(limbe?7+71*k:9+123*k);
        return 0xff000000u|(b<<16)|(v<<8)|r;
    }
    void tige(float x,float y,float a,float b,float r,float s,float lumiere){
        x*=e;y*=e;a*=e;b*=e;r*=e;s*=e;
        float dx=a-x,dy=b-y,inv=1.f/std::max(.01f,dx*dx+dy*dy);
        float m=std::max({.61f,r,s});
        int x0=std::max(0,int(std::min(x,a)-m)),x1=std::min(cote-1,int(std::max(x,a)+m));
        int y0=std::max(0,int(std::min(y,b)-m)),y1=std::min(cote-1,int(std::max(y,b)+m));
        for(int j=y0;j<=y1;++j)for(int i=x0;i<=x1;++i){
            float u=i+.5f-x,v=j+.5f-y,t=std::clamp((u*dx+v*dy)*inv,0.f,1.f);
            float l=u-t*dx,h=v-t*dy,d=std::max(.55f,r+(s-r)*t);
            if(l*l+h*h>d*d)continue;
            // Une ride verticale, éclairée du côté droit du tronc.
            float flanc=l/d;
            uint32_t cle=uint32_t(i)*0xd734d39du+uint32_t(j/14)*0x4a37a4c9u;
            cle^=cle>>15;cle*=0x846ca68bu;
            float relief=.61f+.37f*flanc+.68f*float(cle>>24)/255.f;
            pixels[(cote-1-j)*cote+i]=pigment(false,lumiere*relief);
        }
    }
    void feuille(float x,float y,float rayon,float longueur,float angle,float lumiere){
        x*=e;y*=e;
        float r=std::max(.40f,e*rayon),l=std::max(.45f,e*longueur);
        float cs=cosf(angle),sn=sinf(angle);
        float a=std::abs(l*cs)+std::abs(r*sn),b=std::abs(l*sn)+std::abs(r*cs);
        int x0=std::max(0,int(x-a)),x1=std::min(cote-1,int(x+a));
        int y0=std::max(0,int(y-b)),y1=std::min(cote-1,int(y+b));
        float il=1.f/l,ir=1.f/r;
        auto clair=pigment(true,lumiere),sombre=pigment(true,.73f*lumiere);
        for(int j=y0;j<=y1;++j)for(int i=x0;i<=x1;++i){
            float u=i+.5f-x,v=j+.5f-y;
            float p=(u*cs+v*sn)*il,q=(v*cs-u*sn)*ir;
            if(p*p+q*q<=1.f)pixels[(cote-1-j)*cote+i]=q>0?clair:sombre;
        }
    }
    // Une charpentière rejoint une position cible en déviant à chaque noeud.
    void bois(float x,float y,float a,float b,float r,float s,float teinte,float fleche=0){
        int n=std::max(2,int(hypotf(a-x,b-y)/14.f));
        float m=x,h=y,k=r;
        for(int i=1;i<=n;++i){
            float t=float(i)/n,d=i==n?0.f:.21f*r+1.6f;
            float u=x+(a-x)*t+d*(hasard()-.5f);
            float v=y+(b-y)*t+d*(hasard()-.5f);
            v+=4*t*(1-t)*fleche;
            float l=r+(s-r)*t;
            tige(m,h,u,v,k,l,teinte);
            m=u;h=v;k=l;
        }
    }
    void bouquet(float x,float y,float r,float soleil){
        // Amas orientés différemment, avec des jours entre les pousses.
        int n=int(8+r*.20f);
        float phase=hasard()*6.28f;
        for(int j=0;j<n;++j){
            float a=phase+j*2.39996f,d=sqrtf(hasard());
            float u=x+cosf(a)*r*d,v=y+sinf(a)*r*d*.82f;
            float l=r*(.14f+hasard()*.34f);
            float niveau=soleil*(.62f+.40f*hasard()+.28f*sinf(a)+.21f*cosf(a));
            for(int k=0;k<57;++k){
                float w=hasard()*6.283f,rad=sqrtf(hasard()),p=rad*cosf(w),q=rad*sinf(w);
                float taille=1.1f+hasard()*2.9f;
                float c=niveau*(.61f+.62f*hasard()+.37f*q+.25f*p)+.02f;
                feuille(u+l*p,v+l*q*.85f,taille*.64f,taille*1.63f,w+hasard(),c);
            }
        }
    }
    void feuillu(bool hetre){
        float pied=hetre?361:512,axe=hetre?447:502,bas=hetre?346:196;
        float r=hetre?21:34;
        bois(pied,-5,pied-2,52,r*1.28f,r,.41f);
        bois(pied-2,52,axe,bas,r,r*.79f,.40f);
        struct Rameau {float x,y,r,jour;};
        std::vector<Rameau> frondes;
        // La flèche, les fourches dominantes puis les branches latérales.
        for(int k=0;k<14;++k){
            float h=float(k)/13.f;
            float signe=(k&1)?1.f:-1.f;
            float px=axe+(.5f-h)*18,py=bas+(hetre?290:257)*h;
            float arrivee=bas+(898-bas)*(.15f+.85f*h)+50*(hasard()-.5f);
            float amplitude=std::min(350.f,385.f*sqrtf(1.f-h*h));
            float centre=500+(hetre?58:-31)*h;
            float xx=centre+signe*amplitude*(.63f+.31f*hasard()),yy=arrivee;
            if(k==13){xx=centre;yy=905;}
            float mx=.44f*(xx-px)+px+32*(hasard()-.5f),my=py+.52f*(yy-py)+47*(hasard()-.5f);
            float rayon=r*(.44f-.23f*h);
            if(k==0)bois(axe,bas,axe-10,bas+(hetre?300:268),r*.79f,6,.29f);
            // Deux fourches basses du hêtre se projetaient en traits
            // parallèles. Donner à chacune son port sans déplacer les
            // extrémités ni changer les tirages de la couronne.
            float fleche=hetre?(k==1?-8.f:k==3?24.f:0.f):0.f;
            bois(px,py,mx,my,rayon,rayon*.53f,.31f,fleche);
            bois(mx,my,xx,yy,rayon*.53f,1.9f,.30f);
            for(int i=0;i<8;++i){
                float t=.1f+.9f*hasard(),u=mx+(xx-mx)*t,v=my+(yy-my)*t;
                float a=hasard()*3.52f-.23f,dist=39+hasard()*92;
                float cx=std::clamp(u+cosf(a)*dist,119.f,902.f);
                float cy=std::clamp(v+sinf(a)*dist,bas+73,901.f);
                if(cy>892)cy-=hasard()*46;
                if(k==13&&i==7)cy=909;
                bois(u,v,cx,cy,3.8f,1.1f,.32f);
                float rayon=(hetre?45:50)+hasard()*40;
                float jour=.28f+.24f*cy/1024.f+.13f*cx/1024.f+.31f*(hasard()-.5f);
                frondes.push_back({cx,cy,rayon,jour});
            }
        }
        for(const auto& f:frondes)bouquet(f.x,f.y,f.r,f.jour);
        if(hetre){
            // Les jeunes pousses s'insèrent entre les deux branches et
            // retombent devant le bois. Garder du ciel près de la fourche.
            bois(492,370,527,423,3.8f,1.1f,.42f,6);
            bois(561,387,600,361,3.1f,1.1f,.39f,-3);
            bois(509,448,496,497,4.2f,1.3f,.34f,5);
            bouquet(523,426,46,.42f);
            bouquet(596,373,40,.38f);
            bouquet(560,396,37,.46f);
            bouquet(489,480,37,.43f);
        }
    }
    void epicea(){
        // Verticilles vus de profil. Les branches arrière passent derrière
        // le tronc, les rameaux de devant masquent une partie de l'écorce.
        auto lumi=[](float v){return std::clamp(v,.10f,1.f);};
        auto axe=[](float y){
            float t=y*.001f;
            return 546.f-t*(42.f+7.f*std::sin(7.f*t))+3.f*std::sin(14.f*t);
        };
        auto rayon=[](float y){
            float t=1.f-y*.001f;
            return 1.15f+24.f*t+7.f*t*t*t*t;
        };
        constexpr int niveaux=24;
        float phase[niveaux],hauteur[niveaux];
        for(int i=0;i<niveaux;i++){
            phase[i]=6.2831853f*hasard();
            hauteur[i]=207.f+33.1f*i+13.f*(hasard()-.5f);
        }
        for(int plan=0;plan<2;plan++){
            if(plan){
                for(int i=0;i<50;i++){
                    float y=i*20.f,r=rayon(y),s=rayon(y+20.f);
                    float x=axe(y),b=axe(y+20.f);
                    tige(x,y,b,y+20.f,r,s,.20f+.15f*hasard());
                    // Écailles verticales, ombre à gauche, accroches à droite.
                    for(int j=0;j<17;j++){
                        float a=hasard()*1.89f-.945f,z=y+16.f*hasard();
                        float p=axe(z)+a*rayon(z),l=3.f+hasard()*8.f;
                        float c=.32f+.16f*a+.42f*(hasard()-.5f);
                        tige(p,z,p+(hasard()-.5f)*2.8f,z+l,.55f+.055f*r,.37f,lumi(c));
                    }
                }
                // Restes de rameaux secs sous la première ramure.
                for(int i=0;i<11;i++){
                    float y=117.f+113.f*hasard(),x=axe(y);
                    float d=(i&1?1.f:-1.f)*(27.f+73.f*hasard());
                    tige(x,y,x+d*.53f,y-9.f,2.4f,1.2f,.25f);
                    tige(x+d*.53f,y-9.f,x+d,y-7.f-20.f*hasard(),1.2f,.34f,.42f);
                }
            }
            // 5 branches par niveau, 6 à 29 attaches, 43 ellipses au plus
            // par attache, soit 90 300 ellipses au maximum hors flèche.
            for(int i=0;i<niveaux;i++)for(int j=0;j<5;j++){
                float azimut=phase[i]+1.2566371f*j;
                float face=std::sin(azimut),cote=std::cos(azimut);
                if(int(face>0.f)!=plan)continue;
                float f=float(i)/23.f;
                float y0=hauteur[i]+12.f*(hasard()-.5f),x0=axe(y0);
                float portee=(438.f-405.f*f)*(.76f+.24f*hasard());
                float chute=portee*(.103f+.090f*hasard()+.057f*face-.119f*f);
                float pointe=4.f+6.f*f+portee*(.008f+.072f*hasard());
                float courbe=(hasard()-.31f)*portee*.083f;
                float largeur=1.5f+.0095f*portee;
                float exposition=.29f+.12f*f+.10f*face+.064f*cote+.15f*hasard();
                // Les anciens étages perdent parfois leurs aiguilles.
                bool mort=i<5&&hasard()<.22f;
                int n=29-i;
                float x=x0,y=y0;
                for(int k=1;k<=n;k++){
                    float u=float(k)/n,v=1.f-u,u2=u*u;
                    float a=x0+portee*cote*u+face*portee*.13f*u*v+3.f*(hasard()-.5f);
                    float b=y0-chute*u*(1.68f-.68f*u)-courbe*(4.f*u*v)
                            +pointe*u2*u2*u2+4.f*(hasard()-.5f);
                    float d=.37f+largeur*v;
                    tige(x,y,a,b,d+largeur/n,d,lumi(exposition*(.36f+.38f*u)));
                    x=a;y=b;
                    if(mort||u<.34f*hasard()||hasard()<.06f)continue;
                    float soleil=lumi(exposition+.17f*u+.19f*(hasard()-.5f));
                    // Les pousses terminales se redressent vers la lumière.
                    for(int r=0;r<3;r++){
                        float dx=(3.f+7.f*hasard())*cote,dy=2.f+6.f*hasard();
                        float angle=std::atan2(dy,dx)+.93f*(hasard()-.5f);
                        feuille(x+dx*.6f,y+dy*.5f,.64f+1.65f*hasard(),4.f+5.f*hasard(),
                                angle,lumi(soleil*(.78f+.89f*hasard())));
                    }
                    // Peignes pendants et asymétriques sur les deux côtés de
                    // la branche. Les rayons gardent des trouées jusqu'au fût.
                    for(int flanc=-1;flanc<=1;flanc+=2){
                        if(hasard()<.12f)continue;
                        float longueur=(58.f-32.f*f)*(.44f+.77f*hasard())*(1.f-.61f*u2);
                        float derive=longueur*(.34f*cote+flanc*(.16f+.53f*std::abs(face))+.34f*(hasard()-.5f));
                        float poids=.55f+.55f*hasard(),inclinaison=.22f*longueur*flanc;
                        float px=x,py=y;
                        for(int m=1;m<=4;m++){
                            float t=.25f*m;
                            float qx=x+derive*t+inclinaison*t*(1.f-t)*3.f;
                            float qy=y-longueur*t*(poids+.36f*(t-1.f));
                            float angle=std::atan2(qy-py,qx-px),cx=.5f*(px+qx),cy=.5f*(py+qy);
                            float jour=lumi(soleil*(1.08f-.57f*t)*(.72f+.61f*hasard()));
                            float taille=(1.f-.41f*t)*(.77f+.37f*hasard());
                            feuille(cx,cy,3.8f*taille,1.5f+.17f*longueur,angle,lumi(.63f*jour));
                            for(int z=0;z<4;z++){
                                float sens=z&1?1.f:-1.f;
                                float orient=angle+sens*(.41f+1.13f*hasard());
                                float aile=taille*(4.f+7.f*hasard());
                                float hx=cx+std::cos(orient)*aile*.72f+3.f*(hasard()-.5f);
                                float hy=cy+std::sin(orient)*aile*.72f+5.f*(hasard()-.5f);
                                feuille(hx,hy,.53f+1.72f*taille*hasard(),aile,orient,
                                        lumi(jour*(.59f+1.08f*hasard())));
                            }
                            px=qx;py=qy;
                        }
                    }
                }
            }
        }
        for(int j=0;j<46;j++){
            float y=965.f+j;
            float dx=(j&1?1.f:-1.f)*(12.f-.20f*j)*(.5f+.5f*hasard());
            feuille(axe(y)+.55f*dx,y,.71f+hasard(),4.3f+2.2f*hasard(),
                    std::atan2(5.f,dx),.47f+.44f*hasard());
        }
    }
    void noisetier(){
        // Rejets de la cépée, des hautes tiges du fond aux branches basses
        // du premier plan. La flèche de chaque arc s'ajoute à la hauteur.
        struct Rejet {float x,y,fleche,jour;};
        constexpr Rejet rejets[]={
            {320,792,62,.66f},{565,854,43,.76f},{200,657,85,.58f},
            {708,766,54,.68f},{461,898,38,.85f},{834,612,66,.66f},
            {131,441,95,.47f},{626,858,54,.79f},{389,696,77,.53f},
            {906,408,89,.63f},{121,250,93,.47f},{746,494,99,.48f},
            {275,373,108,.40f},{535,611,76,.44f},{646,338,95,.52f},
            {341,486,51,.59f},{875,208,75,.38f},{224,142,56,.32f},
            {688,145,59,.37f},{484,301,43,.29f}
        };
        auto bruitLocal=[&](){return hasard()-.5f;};
        auto valeur=[](float v){return std::clamp(v,.10f,1.f);};
        for(const auto& rejet:rejets){
            float cote=rejet.x<450.f?-1.f:1.f;
            float pied=450.f+14.f*cote+34.f*bruitLocal();
            float x=pied,y=0.f,r=6.f+5.f*hasard(),courbe=76.f*bruitLocal();
            for(int i=1;i<=9;++i){
                float t=i/9.f,b=4.f*t*(1.f-t);
                float u=pied+(rejet.x-pied)*t+b*courbe+13.f*bruitLocal();
                float v=rejet.y*t+b*rejet.fleche+13.f*bruitLocal();
                float fin=.8f+(1.f-t)*(6.f+3.f*hasard());
                tige(x,y,u,v,r,fin,.16f+.33f*t);
                float axe=atan2f(v-y,u-x);
                x=u;y=v;r=fin;
                if(i<3)continue;
                // Deux ramifications inégales. Chaque brin se redresse à
                // l'extrémité, même sur les tiges retombantes du pourtour.
                for(float sens:{-1.f,1.f}){
                    if(i!=9&&hasard()<.16f)continue;
                    float a=axe+sens*(.31f+.91f*hasard());
                    float longueur=(.68f+.32f*t)*(51.f+66.f*hasard());
                    float px=x,py=y,jour=rejet.jour+.22f*bruitLocal();
                    for(int j=0;j<4;++j){
                        float h=longueur*.25f;
                        a+=.26f*cosf(a)+.43f*bruitLocal();
                        float nx=px+h*.81f*cosf(a),ny=py+h*sinf(a);
                        if(nx<35.f||nx>989.f||ny<32.f||ny>987.f)break;
                        tige(px,py,nx,ny,2.f-.39f*j,1.58f-.39f*j,.22f+.081f*j);
                        px=nx;py=ny;
                        // Les feuilles alternent autour des rameaux courts.
                        // Un même panache capte un éclat commun sur sa face haute.
                        for(int k=-1;k<=1;++k){
                            float angle=a+k*(.67f+.52f*hasard())+.38f*bruitLocal();
                            float dx=cosf(angle),dy=sinf(angle);
                            float taille=14.f+31.f*hasard();
                            float lx=px+.72f*taille*dx,ly=py+taille*dy;
                            if(lx<16.f||lx>1005.f||ly<17.f||ly>1003.f)continue;
                            float face=jour+.26f*bruitLocal()+.10f*dy+.044f*j-.14f;
                            tige(px,py,lx,ly,.85f,.28f,valeur(face-.14f));
                            for(int m=0;m<10;++m){
                                float part=.22f+.087f*m;
                                float direction=angle+(m%2?1.f:-1.f)*(.48f+.97f*hasard());
                                float ex=cosf(direction),ey=sinf(direction);
                                float tailleFeuille=5.f+8.f*hasard();
                                float rayon=tailleFeuille*(.24f+.35f*hasard());
                                float cx=px+(lx-px)*part+.65f*tailleFeuille*ex;
                                float cy=py+(ly-py)*part+.65f*tailleFeuille*ey;
                                float l=face+.21f*bruitLocal()+.12f*part+.093f*ey;
                                feuille(cx,cy,rayon,tailleFeuille,direction,valeur(l));
                                if(hasard()<.23f)
                                    feuille(cx-.36f*rayon*ey,cy+.36f*rayon*ex,.29f*rayon,
                                            .83f*tailleFeuille,direction,valeur(l+.20f));
                            }
                        }
                    }
                }
            }
        }
    }
    static void dessiner(uint32_t* pixels,int cote,size_t i){
        std::fill_n(pixels,cote*cote,0u);
        Botanique arbre{cote,cote/1024.f,pixels,34937u+uint32_t(i)*53781u};
        switch(essences.at(i)){
            case Essence::Chene:arbre.feuillu(false);break;
            case Essence::Hetre:arbre.feuillu(true);break;
            case Essence::Epicea:arbre.epicea();break;
            case Essence::Noisetier:arbre.noisetier();break;
        }
    }
};

#ifndef _WIN32
// Suréchantillonner le dessin des petites couronnes du sélecteur. Les
// couleurs restent prémultipliées pendant la réduction et les reflets.
inline CGImageRef silhouetteBois(size_t espece,int cote){
    const int n=512;
    std::vector<uint32_t> pixels(n*n);
    Botanique::dessiner(pixels.data(),n,espece);
    auto cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    const auto formatBois=uint32_t(kCGBitmapByteOrder32Big)|kCGImageAlphaPremultipliedLast;
    auto grand=CGBitmapContextCreate(pixels.data(),n,n,8,4*n,cs,formatBois);
    auto petit=CGBitmapContextCreate(nullptr,cote,cote,8,4*cote,cs,formatBois);
    CGColorSpaceRelease(cs);
    CGImageRef resultat=nullptr;
    auto source=grand?CGBitmapContextCreateImage(grand):nullptr;
    if(source&&petit){
        CGContextSetInterpolationQuality(petit,kCGInterpolationHigh);
        CGContextDrawImage(petit,CGRectMake(0,0,cote,cote),source);
        resultat=CGBitmapContextCreateImage(petit);
    }
    if(source)CGImageRelease(source);
    if(grand)CGContextRelease(grand);
    if(petit)CGContextRelease(petit);
    return resultat;
}
#endif
}
