#pragma once
#include "interface/Parcours.hpp"
#include "interface/Instruments.hpp"
#include "interface/Demonstration.hpp"

namespace bitume {
// Les coordonnées du menu sont celles du Mac. L'appelant garde la main sur
// BeginDraw / EndDraw de la surface DXGI et sur la présentation de l'image.
struct Interface : ui::Navigation {
    std::string annonceDemo;  // compte à rebours sous l'accueil
    void liberer(){
        cache.Reset();atelier={};cartePiste={};derniereCible=nullptr;
    }
    void dessiner(ID2D1RenderTarget* cible,int w,int h,const std::vector<Circuit>& pistes,const Course& course,float fps){
        if(!cible||w<1||h<1||pistes.empty())return;
        if(derniereCible!=cible){liberer();derniereCible=cible;}
        nombreCircuits=int(pistes.size());circuit=std::clamp(circuit,0,nombreCircuits-1);
        if(!reprise&&!attenteClassement&&page==ui::Page::Piste&&course.fini&&!depart)terminer();
        ui::Peintre p(cible,typo);
        if(reprise){
            p.cadreMenu(ui::Cadre(w,h));ui::lectureReprise(p,*this);
        }else if(page==ui::Page::Piste){
            if(cache){cache.Reset();atelier={};}
            ui::instruments(p,cartePiste,ecarts,*this,pistes[circuit],course,w,h);
            if(attenteClassement){
                p.cadreMenu(ui::Cadre(w,h));
                p.cadre(445,374,622,142,24,ui::fond,.89f);
                p.centre("ARRIVÉE",756,437,43,443);
                p.centre("Classement en cours…",756,482,24,478,ui::ocre);
            }
        }else if(page==ui::Page::Salon){
            if(salon.ouvert&&ligne>=7)ligne=5;
            if(!salon.ouvert&&ongletSalon&&ligne>=4)ligne=2;
            p.cadreMenu(ui::Cadre(w,h));ui::salon(p,*this,pistes);
        }else if(page==ui::Page::Resultats){
            p.cadreMenu(ui::Cadre(w,h));ui::resultats(p,*this,pistes[circuit],course);
        }else{
            // Les miniatures et les menus sont immobiles au-dessus de la vue
            // 3D. Ne repeindre que si les données visibles ont changé.
            auto cle=etat(w,h);
            if(!cache||dernierEtat!=cle){
                cache.Reset();
                ui::ComPtr<ID2D1BitmapRenderTarget> couche;
                auto format=D2D1::PixelFormat(DXGI_FORMAT_B8G8R8A8_UNORM,D2D1_ALPHA_MODE_PREMULTIPLIED);
                auto taille=D2D1::SizeU(w,h);
                if(SUCCEEDED(cible->CreateCompatibleRenderTarget(nullptr,&taille,&format,D2D1_COMPATIBLE_RENDER_TARGET_OPTIONS_NONE,&couche))){
                    couche->SetDpi(96,96);couche->BeginDraw();couche->Clear(D2D1::ColorF(0,0.f));
                    {
                        ui::Peintre plan(couche.Get(),typo);
                        menu(plan,w,h,pistes);
                    }
                    if(SUCCEEDED(couche->EndDraw())&&SUCCEEDED(couche->GetBitmap(&cache)))dernierEtat=cle;
                }
            }
            if(cache){
                p.repere(ui::Matrice::Identity());
                cible->DrawBitmap(cache.Get(),D2D1::RectF(0,0,float(w),float(h)));
            }else menu(p,w,h,pistes);
            if(page==ui::Page::Parcours&&survole>=0){
                p.cadreMenu(ui::Cadre(w,h));
                if(survole<4)p.filet(p.forme(ui::etape(survole)),2,ui::ocre);
                else if(survole<=5)p.lueur(p.forme(ui::fleche(survole==4?235:1320)),.94f);
            }
            if(page==ui::Page::Accueil&&!annonceDemo.empty())ui::attenteDemo(p,annonceDemo,w,h);
        }
        compteur(p,w,h,fps,page==ui::Page::Piste?151.f:15.f);
    }
    // Démonstration : la tour lit la course entière, dans l'ordre des pilotes.
    void filmer(ID2D1RenderTarget* cible,int w,int h,const Circuit& piste,const Course& course,const ui::Filme& f,float fps){
        if(!cible||w<1||h<1)return;
        if(derniereCible!=cible){liberer();derniereCible=cible;}
        ui::Peintre p(cible,typo);
        ui::demonstration(p,ecarts,*this,piste,course,f,w,h);
        compteur(p,w,h,fps,151);
    }
private:
    void compteur(ui::Peintre& p,int w,int h,float fps,float y){
        if(!afficherFps)return;
        p.cadreMenu(ui::Cadre(w,h));
        p.cadre(1354,y,134,37,8,ui::fond,.79f);
        p.centre(ui::fmt("%.0f FPS",fps),1420,y+26,22,118,fps<55?ui::ocre:ui::creme);
    }
    ui::Typographie typo;
    ui::Atelier atelier;
    ui::Carte cartePiste;
    ui::Ecarts ecarts;
    ui::ComPtr<ID2D1Bitmap> cache;
    ID2D1RenderTarget* derniereCible=nullptr; // Identité uniquement, aucune référence sur le swapchain.
    using Cle=std::array<int,32>;
    Cle dernierEtat{};
    Cle etat(int w,int h){
        Cle cle={w,h,int(page),circuit,joueurs,mode,ligne,tab,selection,choixPneus,championnatActif,multiActif,routeActive,
                page==ui::Page::Parcours?-1:survole,manche,coupe};
        cle[25]=selectionStand;cle[26]=saisonEnCours;cle[27]=sectionImage;cle[28]=int(revisionMaj);
        cle[29]=sectionCommandes;cle[30]=joueurManette;cle[31]=int(revisionManette)+(actionCapture+2)*65536;
        if(page!=ui::Page::Accueil&&page!=ui::Page::Parcours){
            auto v=lignes();
            for(size_t i=0;i<v.size()&&16+i<25;i++)cle[16+i]=v[i].index;
        }
        return cle;
    }
    void menu(ui::Peintre& p,int w,int h,const std::vector<Circuit>& pistes){
        p.cadreMenu(ui::Cadre(w,h));
        switch(page){
            case ui::Page::Accueil:ui::accueil(p,*this);break;
            case ui::Page::Parcours:ui::Diorama::dessiner(p,atelier,*this,pistes);break;
            case ui::Page::Conditions:ui::conditions(p,*this);break;
            case ui::Page::Partage:case ui::Page::Garage:case ui::Page::Coupe:ui::preparation(p,*this,pistes);break;
            case ui::Page::Options:ui::reglages(p,*this);break;
            case ui::Page::MiseAJour:ui::miseAJour(p,*this);break;
            case ui::Page::Pause:ui::pause(p,*this,atelier);break;
            default:break;
        }
    }
};
}
