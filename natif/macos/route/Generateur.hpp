#pragma once
#import <JavaScriptCore/JavaScriptCore.h>
#include "../Pilotage.hpp"
#include "Profil.hpp"
#include <filesystem>
#include <functional>
#include <stdexcept>

namespace bitume::route {
using Installation=std::function<void()>;
using Preparation=std::function<Installation(Monde&)>;
struct Troncon {double debut,fin;std::string biome,nom,theme;};
struct Fenetre {
    Circuit piste;
    Profil profil;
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
        for(NSDictionary* v in resultat[@"stations"].toArray){
            auto lire=[&](NSString* champ){return [v[champ] floatValue];};
            StationRoute s{lire(@"debut"),lire(@"fin"),lire(@"garage0"),lire(@"garage1"),lire(@"cote"),
                lire(@"mur0"),lire(@"mur1"),lire(@"dMur"),lire(@"sBox"),lire(@"dBox"),
                lire(@"d"),lire(@"demi"),lire(@"dFond"),lire(@"vitesse")};
            exiger(s.debut>=0&&s.fin<=c.longueur&&s.debut<s.mur0&&s.mur0<s.sBox&&
                   s.sBox<s.mur1&&s.mur1<s.fin&&std::abs(s.cote)==1&&s.cote*s.dBox>s.cote*s.d,
                   "station incompatible avec la fenêtre");
            c.stations.push_back(s);
        }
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
        f.profil.description=resultat[@"description"].toString.UTF8String;
        JSValue* colonnes=resultat[@"colonnes"];
        tab=JSValueToObject(ctx,colonnes.JSValueRef,&erreur);
        exiger(!erreur&&tab&&JSValueGetTypedArrayType(ctx,tab,&erreur)==kJSTypedArrayTypeFloat64Array,
               "profil de conduite absent");
        const size_t compte=JSObjectGetTypedArrayLength(ctx,tab,&erreur);
        exiger(!erreur&&compte>0&&compte%n==0&&compte<=32*n,"taille du profil invalide");
        auto debut=static_cast<const double*>(JSObjectGetTypedArrayBytesPtr(ctx,tab,&erreur));
        exiger(debut&&!erreur,"profil inaccessible");
        f.profil.colonnes.assign(debut,debut+compte);
        return f;
    }
};
}
