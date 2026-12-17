#pragma once
#import <JavaScriptCore/JavaScriptCore.h>
#include "../Monde.hpp"
#include <memory>

namespace bitume::route {
// Les deux contextes JS vivent sur des fils différents. Seules des données
// C++ détenues par la fenêtre passent du générateur au moteur de conduite.
struct Profil {
    std::string description;
    std::vector<double> colonnes;
    std::array<std::vector<float>,5> faces; // piste, vibreurs, terre, rails, portes

    void extraire(const Monde& monde){
        for(const auto& lot:monde.lots){
            const size_t n=std::min(lot.solides,lot.nb);
            verifier(n%3==0&&lot.debut+n<=monde.sol.size(),"Géométrie de route invalide");
            for(size_t i=lot.debut;i<lot.debut+n;i+=3){
                const Sol* t=&monde.sol[i];
                const int mat=int(t->c.x);
                const bool muret=mat==5&&lot.brins;
                auto& xyz=faces.at(muret?3:mat>=4?mat-1:mat);
                V a=t[0].p.xyz,b=t[1].p.xyz,c=t[2].p.xyz;
                // Les quads de la rive gauche et de la rive droite n'ont
                // pas le même enroulement. Orienter vers la face visible.
                const V normale=simd_cross(b-a,c-a);
                if(simd_length_squared(normale)<1.e-12f)continue; // pointe des raccords de voie
                if(simd_dot(normale,t->n.xyz)<0)std::swap(b,c);
                xyz.insert(xyz.end(),{a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z});
            }
        }
    }
    template<typename T>
    static JSValue* confier(JSContext* ctx,std::vector<T>& src,JSTypedArrayType type){
        if(src.empty())return [JSValue valueWithNullInContext:ctx];
        // JSC reprend la propriété, y compris si la création lève une exception.
        auto* v=new std::vector<T>(std::move(src));
        JSValueRef erreur=nullptr;
        auto tab=JSObjectMakeTypedArrayWithBytesNoCopy(ctx.JSGlobalContextRef,type,v->data(),
            sizeof(T)*v->size(),[](void*,void* objet){delete static_cast<std::vector<T>*>(objet);},v,&erreur);
        if(!tab||erreur)throw std::runtime_error("Transfert du profil de route impossible");
        return [JSValue valueWithJSValueRef:tab inContext:ctx];
    }
    NSArray* transmettre(JSContext* ctx){
        auto liste=[NSMutableArray new];
        [liste addObject:@(description.c_str())];
        [liste addObject:confier(ctx,colonnes,kJSTypedArrayTypeFloat64Array)];
        for(auto& f:faces)[liste addObject:confier(ctx,f,kJSTypedArrayTypeFloat32Array)];
        return liste;
    }
};
}
