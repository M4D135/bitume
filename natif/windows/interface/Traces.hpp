#pragma once
#include <algorithm>
#include <cmath>
#include <vector>

namespace bitume::ui {
// Même canevas logique et même inversion des coordonnées que le menu Metal.
// Le HUD utilise un facteur uniforme pour conserver les proportions de la carte.
struct Cadre {
    float sx,sy,x,y;
    Cadre(int w,int h,bool hud=false){
        sx=std::min(float(w),h*(16.f/9.f))/1512.f;
        sy=std::min(float(h),w*.75f)/950.f;
        if(hud)sx=sy=std::min(sx,sy);
        x=hud?0:(w-1512*sx)*.5f;y=hud?0:(h-950*sy)*.5f;
    }
};
struct Coord {float x,y;};
struct Trace:std::vector<Coord> {
    Trace()=default;
    Trace(float x,float y){push_back({x,y});}
    Trace& vers(float x,float y){push_back({x,y});return *this;}
    Trace& courbe(float x,float y,float a,float b,float u,float v){
        auto p=back();
        int n=std::clamp(int(std::hypot(u-p.x,v-p.y)/10),12,64);
        for(int i=1;i<=n;++i){
            float t=float(i)/n,s=1-t;
            vers(s*s*s*p.x+3*t*s*s*x+3*t*t*s*a+t*t*t*u,
                 s*s*s*p.y+3*t*s*s*y+3*t*t*s*b+t*t*t*v);
        }
        return *this;
    }
    Trace& arc(float x,float y,float u,float v){
        auto p=back();
        return courbe((p.x+2*x)/3,(p.y+2*y)/3,(u+2*x)/3,(v+2*y)/3,u,v);
    }
    bool contient(float x,float y)const{
        bool dedans=false;
        if(empty())return false;
        Coord p=back();
        for(auto q:*this){
            if((p.y>y)!=(q.y>y)&&x<p.x+(q.x-p.x)*(y-p.y)/(q.y-p.y))dedans=!dedans;
            p=q;
        }
        return dedans;
    }
};
// Contours de Tableau.hpp. Le clic et la peinture emploient ces mêmes chemins.
inline float arche(float x){return 167.f+.00023f*(x-909)*(x-909);}
inline float pente(float x){return .00046f*(x-909);}
inline Trace lame(int i){
    if(i==0)return Trace(-38,421).courbe(26,303,108,282,222,262).courbe(303,248,386,234,430,248)
        .courbe(464,259,459,288,447,316).vers(429,360).courbe(420,381,407,386,378,390).courbe(240,412,49,442,-38,532);
    if(i==1)return Trace(-38,580).courbe(20,482,109,461,224,435).courbe(315,415,370,404,399,420)
        .courbe(422,431,420,455,412,480).vers(400,518).courbe(393,541,386,544,362,549).courbe(215,580,46,615,-38,693);
    return Trace(-38,736).courbe(18,633,101,617,215,588).courbe(309,565,367,553,392,572)
        .courbe(413,589,406,610,399,633).vers(389,664).arc(384,683,355,690).courbe(196,730,56,763,-38,860);
}
inline Trace onglet(int k){
    float x=494+226*k,r=x+225;
    return Trace(x+23,arche(x+23)).arc(x+107,arche(x+107)-2,x+205,arche(x+205))
        .arc(r+4,arche(r),r-2,arche(r)+20).vers(r-18,arche(r-18)+61)
        .arc(r-24,arche(r-24)+79,r-43,arche(r-43)+79)
        .arc(x+76,arche(x+76)+76,x+2,arche(x+2)+80)
        .arc(x-24,arche(x-24)+80,x-17,arche(x-17)+60).vers(x+1,arche(x+1)+16)
        .arc(x+7,arche(x+7),x+23,arche(x+23));
}
inline Trace ruban(float x,float y,float l,float h,float dy=0){
    float b=y+h,r=x+l,f=std::min(20.f,h*.25f),d=std::min(85.f,l*.3f);
    return Trace(x+f,y+dy).courbe(x+l*.33f,y+dy*.2f,r-d,y,r-f,y).arc(r+4,y,r-1,y+f)
        .vers(r-14,b-f).arc(r-19,b,r-38,b).courbe(r-d,b,x+l*.29f,b+dy*.25f,x+f-13,b+dy)
        .arc(x-17,b+dy,x-12,b+dy-f).vers(x+1,y+dy+f).arc(x+6,y+dy,x+f,y+dy);
}
inline Trace fleche(float x){
    return Trace(x-37,523).vers(x-25,475).arc(x-21,456,x-3,456).vers(x+22,456)
        .arc(x+43,456,x+37,476).vers(x+25,522).arc(x+21,540,x+4,540)
        .vers(x-22,540).arc(x-42,540,x-37,523);
}
inline constexpr int ongletsX[]={415,651,905,1209,1444},ongletsY[]={96,74,78,111},ongletsDy[]={26,8,-9,-26};
inline constexpr int etapesX[]={534,754,976,1259,1476},etapesY[]={52,38,47,70},etapesDy[]={19,6,-6,-16};
struct Etape {
    float x,y,l,dy,h;
    Etape(int i,bool compact):x(compact?etapesX[i]:ongletsX[i]),y(compact?etapesY[i]:ongletsY[i]),
        l((compact?etapesX[i+1]:ongletsX[i+1])-x),dy(compact?etapesDy[i]:ongletsDy[i]),h(compact?59:69){}
};
inline Trace etape(int i,bool compact=false){
    Etape e(i,compact);return ruban(e.x,e.y,e.l,e.h,e.dy);
}
}
