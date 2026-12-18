#pragma once
#include "Navigation.hpp"

namespace bitume::ui {
// Projection du ruban de macos/Diorama.hpp, dans les coordonnées de la miniature.
struct Plan {
    Trace ruban,bord;
    float angle=0,altitude=0,virages=0,vitesse=0;
    explicit Plan(const Circuit& c){
        const auto& points=c.points;if(points.empty())return;
        float cout=1e8f,x0=0,x1=0,z0=0,z1=0,bas=1e8f,haut=-bas;
        for(int k=-18;k<18;k++){
            float a=k*.08726646f,cs=cosf(a),sn=sinf(a);
            float g=1e8f,d=-g,b=g,h=d;
            for(auto& q:points){
                float x=cs*q.x-sn*q.z,z=sn*q.x+cs*q.z;
                g=std::min(g,x);d=std::max(d,x);b=std::min(b,z);h=std::max(h,z);
            }
            float critere=fabsf(logf(std::max(.01f,d-g)/std::max(.01f,h-b)/1.44f))+.004f*std::abs(k+5);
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
            float x=(cs*q.x-sn*q.z-.5f*(x0+x1))/std::max(.01f,x1-x0);
            float z=(sn*q.x+cs*q.z-.5f*(z0+z1))/std::max(.01f,z1-z0);
            float k=1/(1-.36f*z),relief=(q.y-bas)*std::min(1.7f,75/std::max(1.f,altitude));
            Coord a{x*k,(z*365-relief)*k};
            g=std::min(g,a.x);d=std::max(d,a.x);b=std::min(b,a.y);h=std::max(h,a.y);
            ruban.push_back(a);
        }
        for(auto& a:ruban){a.x=824*(a.x-g)/std::max(.01f,d-g)-412;a.y=332*(a.y-b)/std::max(.01f,h-b)-166;}
        // Enveloppe convexe arrondie du socle, tangente aux virages extérieurs.
        for(int i=0;i<80;i++){
            float a=.078539816f*i,x=cosf(a),y=sinf(a),max=-1e8f;Coord pt{};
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
}
