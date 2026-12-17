#pragma once
#include "Monde.hpp"
namespace bitume {
// Synthèse à la sélection du circuit. Plusieurs tailles de branches et
// d'amas forment une découpe stable, y compris dans la passe d'ombres.
struct Ramure {
    const int taille;
    const float echelle;
    std::vector<uint32_t> image;
    Hasard tirage{9059214};
    void tache(float x,float y,float a,float b,float clair,bool feuille) {
        // Les branches utilisent la même géométrie à toutes les définitions.
        // Rasteriser chaque ellipse dans l’atlas demandé.
        x*=echelle;y*=echelle;a*=echelle;b*=echelle;
        uint32_t c=0xff000000u|(feuille?0xff00u:0u)|uint32_t(std::clamp(clair,0.f,1.f)*255);
        for(int j=std::max(0,int(y-b));j<=std::min(taille-1,int(y+b));++j){
            float d=(j+.5f-y)/b;
            float l=a*sqrtf(std::max(0.f,1-d*d));
            for(int i=std::max(0,int(x-l));i<std::min(taille,int(x+l));++i)image[j*taille+i]=c;
        }
    }
    void branche(float x,float y,float a,float b,float rayon,int niveau,bool sapin){
        float clair=.18f+tirage()*.30f;
        int n=int(hypotf(a,b)*1.12f)+1;
        for(int i=0;i<n;++i){
            float u=i/float(n),r=rayon*(1.f-.61f*u);
            tache(x+a*u,y+b*u+sin(u*3.14f)*a*.071f,r,r,clair,false);
        }
        x+=a;y+=b;
        if(!niveau){
            float l=24+tirage()*24,h=(sapin?.39f:.78f)*l;
            float v=tirage()*.48f;
            for(int i=0;i<148;i++){
                float angle=tirage()*6.2832f,r=sqrtf(tirage());
                float z=r*sinf(angle),s=1.5f+tirage()*3.05f;
                tache(x+r*cosf(angle)*l,y+z*h,s*1.35f,s,v+.21f+z*.32f+tirage()*.26f,true);
            }
            return;
        }
        for(int i=0;i<3;i++){
            float u=.51f+tirage()*.48f;
            float dx=a*.48f+(i-1)*(.64f+tirage()*.43f)*hypotf(a,b)*.45f;
            float dy=(sapin?-.096f:.31f)*hypotf(a,b)+b*.34f+tirage()*25;
            branche(x-a*(1-u),y-b*(1-u),dx,dy,rayon*.53f,niveau-1,sapin);
        }
    }
    explicit Ramure(bool sapin,int cote=1024):taille(cote),echelle(cote/1024.f),image(cote*cote) {
        for(int y=0;y<935;y++){
            float z=y/935.f,r=(sapin?16:21)*(1-.91f*z);
            tache(512+z*13+sinf(y*.017f)*7,float(y),r,1.5,.25f,false);
        }
        if(sapin){
            // Verticilles de branches tombantes. La flèche va en se
            // rétrécissant vers la cime et reste reliée au tronc.
            for(int j=0;j<57;++j){
                float y=121+15.35f*j+tirage()*7,u=(y-121.f)/890;
                float centre=512+13*u+7*sinf(y*.017f);
                for(float signe:{-1.f,1.f})for(int couche=0;couche<2;couche++){
                    float l=(12+418*powf(1-u,.82f))*(.65f+.35f*tirage())*(couche?.53f:1.f);
                    float chute=(.085f+.311f*tirage())*l,h=16+(1-u)*76;
                    for(float k=0;k<l;k+=1.65f){
                        float t=k/l,x=centre+signe*k;
                        float b=y-chute*t+16*t*t+sinf(k*.18f)*3,hamecon=h*(1.f-.59f*t);
                        float ombre=.17f+.38f*tirage()+.19f*t;
                        tache(x,b,3,2,.19f,false);
                        for(int i=0;i<7;i++){
                            float d=tirage();
                            tache(x+signe*(d-.32f)*23,b+hamecon*(.29f-d)*tirage(),3.4f,5.6f,ombre+.31f*(1-d),true);
                        }
                    }
                }
            }
            for(int i=0;i<58;++i){
                float y=121+tirage()*813,u=(y-121.f)/890;
                float l=(i%2?1.f:-1.f)*(8.f+tirage()*49.f)*(1.f-u);
                branche(512+13*u+7*sinf(y*.017f),y,l,-12.f,3.1f,2,true);
            }
        }else for(int i=0;i<72;++i){
            float u=tirage(),y=236.f+u*526.f;
            float a=(i%2?1.f:-1.f)*175.f*(1.f-.40f*u)*(.19f+.81f*tirage());
            branche(512+u*13+sinf(y*.017f)*7,y,a,50+70*tirage(),5.3f,3,false);
        }
        // Grain des feuilles, creux des écorces et bords découpés sans
        // contact avec le rectangle de la texture.
        for(int j=0;j<taille;j++)for(int i=0;i<taille;i++){
            uint32_t& a=image[j*taille+i];if(!a)continue;
            int marge=std::min({i,taille-1-i,taille-1-j});
            bool feuille=a&0xff00u;
            if(marge<4+int(35*tirage())||(feuille&&tirage()>.855f)){
                a=0;
            }else{
                float k=feuille?.47f+tirage():.62f+.25f*sinf(.61f*i+.08f*j)+tirage()*.29f;
                a=(a&0xffffff00u)|uint32_t(std::min(255.f,k*float(a&255)));
            }
        }
    }
};
}
