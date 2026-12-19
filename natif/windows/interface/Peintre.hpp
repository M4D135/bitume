#pragma once
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <d2d1.h>
#include <dwrite.h>
#include <wrl/client.h>
#include "Navigation.hpp"
#include "../../macos/Signature.hpp"
#include <cstdint>
#include <list>
#include <map>
#include <stdexcept>
#include <tuple>
#include <utility>

namespace bitume::ui {
using Microsoft::WRL::ComPtr;
using Matrice=D2D1::Matrix3x2F;
using Couleur=std::uint32_t;
inline constexpr Couleur creme=0xffecd4,sable=0xe6cfb7,ocre=0xffb042,fond=0x0c1219;
inline void verifierDessin(HRESULT hr){
    if(FAILED(hr))throw std::runtime_error(fmt("Dessin de l’interface BITUME (0x%08x)",unsigned(hr)));
}
inline D2D1_COLOR_F couleur(Couleur c,float a=1){return D2D1::ColorF(c,a);}
inline D2D1_GRADIENT_STOP ton(float t,Couleur c,float a=1){return {t,couleur(c,a)};}
using Degrade=std::initializer_list<D2D1_GRADIENT_STOP>;

struct Typographie {
    using Cle=std::tuple<std::string,float,bool>;
    struct Inscription {
        ComPtr<IDWriteTextLayout> ligne;
        float largeur=0,base=0;
        std::list<Cle>::iterator place;
    };
    Typographie()=default;
    Typographie(const Typographie&)=delete;
    Typographie& operator=(const Typographie&)=delete;
    ComPtr<IDWriteFactory> usine;
    std::map<std::pair<float,bool>,ComPtr<IDWriteTextFormat>> polices;
    std::list<Cle> ordre;
    std::map<Cle,Inscription> inscriptions;
    const Inscription& preparer(const std::string& texte,float taille,bool gras){
        if(!usine)verifierDessin(DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED,__uuidof(IDWriteFactory),
                       reinterpret_cast<IUnknown**>(usine.GetAddressOf())));
        // Le chrono change à chaque image. Évincer uniquement la ligne la
        // moins récente au lieu de libérer et reconstruire tout le tableau.
        Cle cle{texte,taille,gras};
        if(auto it=inscriptions.find(cle);it!=inscriptions.end()){
            ordre.splice(ordre.begin(),ordre,it->second.place);
            return it->second;
        }
        Inscription e;
        auto& style=polices[{taille,gras}];
        if(!style){
            verifierDessin(usine->CreateTextFormat(L"Segoe UI",nullptr,gras?DWRITE_FONT_WEIGHT_BOLD:DWRITE_FONT_WEIGHT_MEDIUM,
                           DWRITE_FONT_STYLE_NORMAL,DWRITE_FONT_STRETCH_NORMAL,taille,L"fr-FR",&style));
            verifierDessin(style->SetWordWrapping(DWRITE_WORD_WRAPPING_NO_WRAP));
        }
        int n=MultiByteToWideChar(CP_UTF8,0,texte.c_str(),-1,nullptr,0);
        std::wstring large(size_t(n),0);
        MultiByteToWideChar(CP_UTF8,0,texte.c_str(),-1,large.data(),n);
        verifierDessin(usine->CreateTextLayout(large.data(),UINT32(n-1),style.Get(),4096,240,&e.ligne));
        DWRITE_TEXT_METRICS m{};verifierDessin(e.ligne->GetMetrics(&m));e.largeur=m.width;
        DWRITE_LINE_METRICS l{};UINT32 compte=0;
        verifierDessin(e.ligne->GetLineMetrics(&l,1,&compte));e.base=l.baseline;
        if(ordre.size()>=512){
            inscriptions.erase(ordre.back());
            ordre.pop_back();
        }
        ordre.push_front(cle);
        e.place=ordre.begin();
        return inscriptions.emplace(std::move(cle),std::move(e)).first->second;
    }
};
class Peintre {
    ComPtr<ID2D1Factory> fabrique;
    ComPtr<ID2D1SolidColorBrush> encre;
    ComPtr<ID2D1StrokeStyle> rond;
    Typographie& police;
    D2D1_MATRIX_3X2_F initial{};
    D2D1_TEXT_ANTIALIAS_MODE texteInitial;
    ComPtr<ID2D1GradientStopCollection> nuances(Degrade tons){
        ComPtr<ID2D1GradientStopCollection> stops;
        verifierDessin(cible->CreateGradientStopCollection(tons.begin(),UINT32(tons.size()),D2D1_GAMMA_2_2,D2D1_EXTEND_MODE_CLAMP,&stops));
        return stops;
    }
public:
    using Forme=ComPtr<ID2D1PathGeometry>;
    ID2D1RenderTarget* cible;
    Matrice matrice=Matrice::Identity();
    Peintre(ID2D1RenderTarget* t,Typographie& f):police(f),cible(t){
        t->GetFactory(&fabrique);t->GetTransform(&initial);
        verifierDessin(t->CreateSolidColorBrush(couleur(0),&encre));
        D2D1_STROKE_STYLE_PROPERTIES style=D2D1::StrokeStyleProperties(D2D1_CAP_STYLE_ROUND,D2D1_CAP_STYLE_ROUND,
                        D2D1_CAP_STYLE_ROUND,D2D1_LINE_JOIN_ROUND);
        verifierDessin(fabrique->CreateStrokeStyle(&style,nullptr,0,&rond));
        texteInitial=t->GetTextAntialiasMode();t->SetTextAntialiasMode(D2D1_TEXT_ANTIALIAS_MODE_GRAYSCALE);
    }
    ~Peintre(){cible->SetTransform(initial);cible->SetTextAntialiasMode(texteInitial);}
    void repere(Matrice m){matrice=m;cible->SetTransform(m);}
    void cadreMenu(const Cadre& c){repere(Matrice::Scale(c.sx,c.sy)*Matrice::Translation(c.x,c.y));}
    void local(float x,float y,float degres=0,float e=1){
        repere(Matrice::Scale(e,e)*Matrice::Rotation(degres)*Matrice::Translation(x,y)*matrice);
    }
    ID2D1SolidColorBrush* brosse(Couleur c,float a=1){encre->SetColor(couleur(c,a));return encre.Get();}
    Forme forme(const Trace& t,bool fermer=true){
        Forme g;verifierDessin(fabrique->CreatePathGeometry(&g));
        ComPtr<ID2D1GeometrySink> s;verifierDessin(g->Open(&s));
        if(!t.empty()){
            s->BeginFigure({t.front().x,t.front().y},fermer?D2D1_FIGURE_BEGIN_FILLED:D2D1_FIGURE_BEGIN_HOLLOW);
            for(size_t i=1;i<t.size();i++)s->AddLine({t[i].x,t[i].y});
            s->EndFigure(fermer?D2D1_FIGURE_END_CLOSED:D2D1_FIGURE_END_OPEN);
        }
        verifierDessin(s->Close());return g;
    }
    void aplat(const Forme& t,Couleur c,float a=1){cible->FillGeometry(t.Get(),brosse(c,a));}
    void filet(const Forme& t,float l,Couleur c,float a=1){cible->DrawGeometry(t.Get(),brosse(c,a),l,rond.Get());}
    void trait(float x,float y,float u,float v,float l,Couleur c,float a=1){
        cible->DrawLine({x,y},{u,v},brosse(c,a),l,rond.Get());
    }
    void cadre(float x,float y,float w,float h,float r,Couleur c,float a=1){
        if(w<=0||h<=0)return;
        D2D1_ROUNDED_RECT z={{x,y,x+w,y+h},r,r};cible->FillRoundedRectangle(z,brosse(c,a));
    }
    void disque(float x,float y,float r,Couleur c,float a=1,float ry=0){
        cible->FillEllipse(D2D1::Ellipse({x,y},r,ry?ry:r),brosse(c,a));
    }
    // Avatar de David (Signature.hpp), de rayon r autour de (x, y).
    void avatar(float x,float y,float r){
        namespace s=bitume::signature;
        const auto base=matrice,place=Matrice::Scale(r,r)*Matrice::Translation(x,y)*base;
        repere(place);
        disque(0,0,1,s::disque);
        Forme g;verifierDessin(fabrique->CreatePathGeometry(&g));
        ComPtr<ID2D1GeometrySink> puits;verifierDessin(g->Open(&puits));
        s::masque([&](float a,float b){puits->BeginFigure({a,b},D2D1_FIGURE_BEGIN_FILLED);},
                  [&](float a,float b,float c,float d,float e,float f){puits->AddBezier({{a,b},{c,d},{e,f}});});
        puits->EndFigure(D2D1_FIGURE_END_CLOSED);verifierDessin(puits->Close());
        aplat(g,0);
        s::yeux([&](float u,float v,float a,float b,float angle){
            repere(Matrice::Rotation(angle)*Matrice::Translation(u,v)*place);
            disque(0,0,a,s::amandes,1,b);
        });
        repere(base);
    }
    ComPtr<ID2D1LinearGradientBrush> lineaire(Coord a,Coord b,Degrade tons){
        auto s=nuances(tons);ComPtr<ID2D1LinearGradientBrush> g;
        D2D1_LINEAR_GRADIENT_BRUSH_PROPERTIES p={{a.x,a.y},{b.x,b.y}};
        verifierDessin(cible->CreateLinearGradientBrush(p,s.Get(),&g));return g;
    }
    void fondu(const Forme& t,Coord a,Coord b,Degrade tons){
        auto g=lineaire(a,b,tons);cible->FillGeometry(t.Get(),g.Get());
    }
    void voile(float y,float z,float haut,float bas){
        auto g=lineaire({0,y},{0,z},{ton(0,0x0f0804,haut),ton(1,0x0f0804,bas)});
        cible->FillRectangle(D2D1::RectF(-3600,y==0?-3000:y,5200,z==950?3950:z),g.Get());
    }
    void reflet(const Forme& t,float x,float y,float a,float b,float intensite,float contour=0){
        auto s=nuances({ton(0,0xffedc7,intensite),ton(.33f,0xff9e45,.39f*intensite),ton(1,0xff6821,0)});
        ComPtr<ID2D1RadialGradientBrush> g;D2D1_RADIAL_GRADIENT_BRUSH_PROPERTIES k={{x,y},{0,0},a,b};
        verifierDessin(cible->CreateRadialGradientBrush(k,s.Get(),&g));
        if(contour>0)cible->DrawGeometry(t.Get(),g.Get(),contour,rond.Get());
        else cible->FillGeometry(t.Get(),g.Get());
    }
    void ombre(const Forme& t,float x,float y,float force=.6f){
        Matrice m=matrice;local(x,y);
        filet(t,18,0x0a0503,.15f*force);filet(t,10,0x0a0503,.3f*force);aplat(t,0x0a0503,force);
        repere(m);
    }
    void lueur(const Forme& t,float e=1){
        filet(t,22,0xff7712,.04f*e);filet(t,12,0xff7814,.10f*e);
        filet(t,7,0xff7910,.21f*e);filet(t,4.7f,0xff8423,.55f*e);
        filet(t,2.4f,0xffc36a,.95f*e);
    }
    void volume(const Forme& t,float x,float y,float h,float angle,bool actif,bool lateral=false){
        ombre(t,0,lateral?13.f:6.f);Coord a{x,y},b{x-h*angle,y+h};
        if(actif)fondu(t,a,b,{ton(0,0xba7748),ton(.045f,0x69432e),ton(.30f,0x422c25),ton(.71f,0x32231e),ton(.955f,0x4a2a18),ton(1,0x964b19)});
        else fondu(t,a,b,{ton(0,0x8a6c5c),ton(.045f,0x5b483e),ton(.30f,0x45362f),ton(.71f,0x322622),ton(.955f,0x2d221e),ton(1,0x2f241f)});
        fondu(t,{lateral?25:x-114,y},{lateral?428:x+132,y},
              {ton(0,0x040202,.42f),ton(.42f,0x080505,.05f),ton(.81f,0xeab485,.095f),ton(1,0xfcc38f,.26f)});
        if(actif){
            reflet(t,x+97,y+5,lateral?187:145,99,.29f);lueur(t);
            reflet(t,lateral?91:x-67,lateral?296:y+6,lateral?206:113,52,.97f,3.8f);
            reflet(t,lateral?399:x+69,lateral?381:y+73,lateral?192:105,57,.90f,3.8f);
        }else filet(t,1.35f,0xffdebf,.36f);
    }
    void bouton(float x,float y,float l,float h,bool actif,float dy=0){
        auto t=forme(ruban(x,y,l,h,dy));ombre(t,1,6);Coord a{x+l-45,y},b{x+l-45+dy*h/l,y+h};
        if(actif){
            fondu(t,a,b,{ton(0,0xffcf73),ton(.024f,0xde7424),ton(.18f,0x87401b),ton(.72f,0x4a2211),ton(1,0x993f0f)});
            lueur(t);
        }else{
            fondu(t,a,b,{ton(0,0xd1ab8a),ton(.024f,0x6e584a),ton(.18f,0x4e3c33),ton(.72f,0x291f1a),ton(1,0x4f3c30)});
            filet(t,1.15f,0xe9c69e,.37f);
        }
    }
    // Aligner sur la ligne de base, indépendamment des métriques de la police.
    void label(const std::string& texte,float x,float y,float taille,Couleur c=creme,bool italique=true,
               float limite=4096,bool centre=false,bool gras=true,float extension=1){
        if(texte.empty())return;
        auto& t=police.preparer(texte,taille,gras);
        float e=std::min(extension,limite/std::max(t.largeur,1.f));
        if(centre)x-=e*t.largeur*.5f;
        Matrice m=matrice;
        repere(Matrice(e,0,italique?-.23f*e:0,1,x,y)*m);
        cible->DrawTextLayout({0,-t.base},t.ligne.Get(),brosse(c));
        repere(m);
    }
    void centre(const std::string& texte,float x,float y,float taille,float limite,Couleur c=creme){
        label(texte,x,y,taille,c,true,limite,true);
    }
    void chevron(float x,float y,int d,float n=1){
        trait(x-d*6*n,y-14*n,x+d*6*n,y,4*n,creme);
        trait(x-d*6*n,y+14*n,x+d*6*n,y,4*n,creme);
    }
};
}
