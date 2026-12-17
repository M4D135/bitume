#pragma once
#import <JavaScriptCore/JavaScriptCore.h>
#include "../Pilotage.hpp"
#include <filesystem>
#include <functional>
#include <stdexcept>

namespace bitume::route {
using Installation=std::function<void()>;
using Preparation=std::function<Installation(const Circuit&)>;
struct Troncon {double debut,fin;std::string biome,nom,theme;};
struct Fenetre {
    Circuit piste;
    std::vector<Troncon> troncons;
    double origine=0,bascule=0,checkpoint=0;
    Installation installer;
};
inline void exiger(bool ok,const std::string& raison){
    if(!ok)throw std::runtime_error("Route sans fin — "+raison);
}
class Generateur {
    JSContext* contexte;
    void verifierScript()const{
        JSValue* erreur=contexte.exception;
        if(erreur)throw std::runtime_error("Route sans fin — "+std::string(erreur.toString.UTF8String));
    }
public:
    explicit Generateur(const std::filesystem::path& dossier):contexte([JSContext new]){
        exiger(contexte!=nil,"JavaScriptCore indisponible");
        for(const char* fichier:{"circuit","route-sans-fin","route-sans-fin-fenetre","route-sans-fin-seance","pont"}){
            auto nom=dossier/"route"/(std::string(fichier)+".js");
            NSURL* url=[NSURL fileURLWithPath:@(nom.c_str())];
            NSString* texte=[NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:nil];
            exiger(texte!=nil,"source manquante "+nom.filename().string());
            [contexte evaluateScript:texte withSourceURL:url];
            verifierScript();
        }
    }
    Fenetre construire(NSArray* arguments)const{
        JSValue* resultat=[contexte[@"routeMetal"] callWithArguments:arguments];
        verifierScript();
        Fenetre f;
        auto& c=f.piste;
        f.origine=resultat[@"origine"].toDouble;
        f.bascule=resultat[@"bascule"].toDouble;
        f.checkpoint=resultat[@"checkpoint"].toDouble;
        c.id="sans-fin"; c.nom="Route sans fin"; c.ouvert=true;
        c.longueur=resultat[@"longueur"].toDouble;
        size_t n=resultat[@"n"].toUInt32;
        exiger(n>=2&&n<=25000&&c.longueur>f.bascule&&f.bascule>0&&f.origine>=0&&f.checkpoint>0,"fenêtre invalide");
        for(NSDictionary* t in resultat[@"troncons"].toArray){
            f.troncons.push_back({[t[@"debut"] doubleValue],[t[@"fin"] doubleValue],
                [t[@"biome"] UTF8String],[t[@"label"] UTF8String],[t[@"theme"] UTF8String]});
        }
        exiger(!f.troncons.empty(),"biomes absents");
        // Une seule palette de lumière. L’essence des arbres et la densité
        // de la lisière restent attachées au tronçon, en abscisse absolue.
        c.biome="sans-fin";
        for(const auto& t:f.troncons)c.paysages.emplace_back(float(f.origine+t.fin),t.theme);
        c.points.resize(n); c.consignes.resize(n);
        // Une seule lecture du Float32Array. Ne plus appeler JSC pendant la
        // copie, son pointeur interne n’est garanti que jusqu’au prochain appel.
        JSGlobalContextRef ctx=contexte.JSGlobalContextRef;
        JSValue* valeurs=resultat[@"points"];
        JSValueRef erreur=nullptr;
        JSObjectRef tab=JSValueToObject(ctx,valeurs.JSValueRef,&erreur);
        exiger(!erreur&&tab&&JSValueGetTypedArrayType(ctx,tab,&erreur)==kJSTypedArrayTypeFloat32Array&&
               JSObjectGetTypedArrayLength(ctx,tab,&erreur)==n*10&&!erreur,"points manquants");
        auto p=static_cast<const float*>(JSObjectGetTypedArrayBytesPtr(ctx,tab,&erreur));
        exiger(p&&!erreur,"tampon de piste inaccessible");
        for(size_t i=0;i<n;++i,p+=10){
            if(!std::isfinite(p[0]+p[1]+p[2]+p[3]+p[4]+p[5]+p[6]+p[7]+p[8]+p[9])||p[3]<2.5f||p[9]<=0)
                throw std::runtime_error("Route sans fin — profil non valide");
            c.points[i]={p[0],p[1],p[2],p[3],p[4],p[5],p[6],float(f.origine+p[7])};
            c.consignes[i]={p[8],p[9]};
        }
        return f;
    }
};
}
