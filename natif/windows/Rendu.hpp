#pragma once
#include "Mesures.hpp"
#include "Indices.hpp"
#include "Rayons.hpp"
#include "Traces.hpp"
#include <unordered_map>
namespace bitume {
class LotsRendu {
    std::vector<Lot> source;
public:
    struct Parcelle {
        V4 sphere;
        size_t prairie,brins;
    };
    std::vector<size_t> sol,ouvrages,arbres;
    std::vector<Parcelle> herbe;
    LotsRendu()=default;
    explicit LotsRendu(std::vector<Lot> donnees):source(std::move(donnees)){
        // Les parcelles FERRO sont les plus nombreuses. Lire leur sphère
        // et leurs instances de suite, sans parcourir le reste de chaque Lot.
        herbe.reserve(source.size());
        for(size_t i=0;i<source.size();++i){
            const auto& l=source[i];
            if(l.nb)sol.push_back(i);
            if(l.solides&&l.solides!=SIZE_MAX)ouvrages.push_back(i);
            if(l.feuilles)arbres.push_back(i);
            if(l.brins)herbe.push_back({vec(l.centre,l.rayonHerbe),l.prairie,l.brins});
        }
    }
    const Lot& operator[](size_t i)const{return source[i];}
    const std::vector<Lot>& liste()const{return source;}
};
// Même borne conservative que macos/Reflet.hpp, calculée ici à partir
// des tableaux CPU conservés après le chargement du décor Windows.
struct LimiteReflet {
    struct Triangle {V a,b,c;};
    struct Zone {V centre;float rayon;size_t debut,fin;};
    std::vector<Triangle> triangles;
    std::vector<Zone> zones;
    void preparer(const Decor& decor){
        triangles.clear();zones.clear();
        auto point=[&](uint32_t i){
            const auto& p=decor.sommets[i];
            return V{p.x,p.y,p.z};
        };
        auto sec=[&](uint32_t i){
            // Exclure uniquement le sol végétal (25 × 8) commun aux
            // quatre saisons. Les bordures interpolées restent incluses.
            if((decor.sommets[i].teinte>>24)!=200u)return false;
            for(const auto& palette:decor.palettes)
                if(!palette.empty()&&(palette[i]>>24)!=200u)return false;
            return true;
        };
        for(const auto& l:decor.lots){
            if(l.type!=1)continue;
            size_t debut=triangles.size();
            for(size_t j=l.premier;j<size_t(l.premier)+l.nombre;j+=3){
                auto a=decor.indices[j],b=decor.indices[j+1],c=decor.indices[j+2];
                if(!sec(a)||!sec(b)||!sec(c))triangles.push_back({point(a),point(b),point(c)});
            }
            if(debut<triangles.size())zones.push_back({V{l.x,l.y,l.z},l.rayon,debut,triangles.size()});
        }
    }
    UINT premiereLigne(const Vue& v,UINT hauteur)const{
        if(zones.empty())return 0;
        Champ champ(v);
        float pic=0;
        V haut=v.haut.xyz*v.haut.w+v.axe.xyz*v.decalage.y;
        auto maximum=[](V q){return std::max(q.x,std::max(q.y,q.z));};
        for(const auto& l:zones){
            float portee=622.f+l.rayon;
            if(simd_length_squared(l.centre-v.oeil.xyz)>portee*portee||!champ.contient(l.centre,l.rayon))continue;
            for(size_t i=l.debut;i<l.fin;++i){
                const auto& t=triangles[i];
                V a=t.a-v.oeil.xyz,b=t.b-v.oeil.xyz,c=t.c-v.oeil.xyz;
                V y={simd_dot(a,haut),simd_dot(b,haut),simd_dot(c,haut)};
                if(maximum(y)<=0)continue;
                V z={simd_dot(a,v.axe.xyz),simd_dot(b,v.axe.xyz),simd_dot(c,v.axe.xyz)};
                if(maximum(z)<=0)continue;
                // Une coupe par le plan proche invalide la borne y/z.
                if(std::min(z.x,std::min(z.y,z.z))<.05f)return 0;
                pic=std::max(pic,maximum(y/z));
                if(pic>=1.f)return 0;
            }
        }
        // Déplacement maximal de filmEau, filtrage bilinéaire et MSAA.
        return UINT(std::max(0.f,(.5f*(1.f-pic)-.024f)*hauteur-4.f));
    }
};
struct Rendu : Direct3D,Projection {
    struct IndicesAuto {
        TableauGPU elements;
        PlagesIndices plages;
        IndicesAuto()=default;
        IndicesAuto(Direct3D& r,const std::vector<uint32_t>& indices){
            auto courts=plages.compacter(indices);
            elements=courts.empty()?r.charger(indices,true):r.charger(courts,true);
        }
        void lier(Direct3D& r)const{
            r.ctx->IASetIndexBuffer(elements.tampon.Get(),plages.nombre?DXGI_FORMAT_R16_UINT:DXGI_FORMAT_R32_UINT,0);
        }
        void dessiner(Direct3D& r,UINT debut,UINT fin)const{
            // Le VS reconstruit l'indice absolu par baseSommet dans b3.
            // Revenir à zéro pour les autres modèles et les effets suivants.
            UINT base=0;
            plages.parcourir(debut,fin,[&](UINT premier,UINT n,UINT origine){
                if(base!=origine){r.lot(0,0,origine);base=origine;}
                r.ctx->DrawIndexed(n,premier,0);
            });
            if(base)r.lot();
        }
    };
    struct Modele {TableauGPU t;IndicesAuto indices;UINT n,opaques;TableauGPU contour;IndicesAuto triangles;bool exterieur=false;};
    struct Geometrie {
        TableauGPU sommets,indices;
        void lier(Rendu& r)const{r.sommet(8,sommets);r.index(indices);}
    };
    fs::path dossier;
    Modele voiture,cockpit,compacte,familiale;
    Pilote fantome{};
    bool avecFantome=false;
    std::array<V4,4> embouchures{};
    Surface bruit,grain,foret,ombre,reflet,refletZ,arriereZ,scene,couleur,z,zLu,composition;
    struct Paire {Surface gauche,droite;float date=-1;};
    std::array<Paire,4> glaces;
    int echantillons=1,livree=0;
    Geometrie commun,terrain;
    Decor decor;
    UINT indicesCommuns=0;
    TableauGPU insectes,poses,sol,bosquet,gazon,pigments,animaux,spray,flammes,marques;
    std::array<TableauGPU,4> palettes;
    std::vector<std::pair<float,size_t>> ordreArbres;
    std::vector<Plante> arbres,rangee;
    TableauGPU arbresOmbre,arbresVue;
    LotsRendu lots;
    LimiteReflet limiteReflet;
    static constexpr UINT nombreGouttes=23970;
    TableauGPU indicesPluie;
    Traces traces;
    struct Perspective {
        V4 oeil,axe,droit,haut,projection;
        static Perspective depuis(const Vue& v){
            return {v.oeil,v.axe,v.droit,v.haut,{v.decalage.x,v.decalage.y,
                .045f/(v.distances.z+32.f),0}};
        }
    };
    Modele modele(const fs::path& nom){
        auto data=flux<Sommet>(nom);
        auto it=std::find_if(data.begin(),data.end(),[](Sommet s){return s.a<.99999f;});
        size_t k=it-data.begin();
        verifier(k%3==0&&data.size()%3==0,"Triangle incomplet");
        // Les douze concurrents utilisent la même géométrie complète.
        // Dédupliquer strictement les 48 octets de chaque sommet, sans
        // confondre les coutures, les normales ni les groupes animés.
        // Les vues pointent sur data, immuable jusqu'à la fin de la méthode.
        std::unordered_map<std::string_view,uint32_t> correspondance;
        std::vector<Sommet> sommets;
        std::vector<uint32_t> indices;
        correspondance.reserve(data.size()/3);
        sommets.reserve(data.size()/3);indices.reserve(data.size());
        for(const auto& v:data){
            std::string_view cle(reinterpret_cast<const char*>(&v),sizeof(v));
            auto [it,nouveau]=correspondance.try_emplace(cle,uint32_t(sommets.size()));
            if(nouveau)sommets.push_back(v);
            indices.push_back(it->second);
        }
        Modele m{charger(sommets),{*this,indices},UINT(indices.size()),UINT(k),{},{}};
        m.exterieur=std::none_of(data.begin(),data.end(),[](auto& v){
            int g=int(v.groupe);return g==5||g==6||g==10||g==11||g==12;
        });
        if(nom.filename()=="cockpit.bin"||!k)return m;
        // Dans la passe de profondeur, seuls la position et le groupe
        // d’animation comptent. Conserver exactement l’ordre des triangles
        // opaques et les flottants d’origine, y compris les articulations.
        correspondance.clear();
        std::vector<V4> points;
        points.reserve(sommets.size());
        for(size_t i=0;i<k;++i){
            const auto& v=data[i];
            V4 q={v.x,v.y,v.z,v.groupe};
            std::string_view cle(reinterpret_cast<const char*>(&q),sizeof(q));
            auto it=correspondance.find(cle);
            if(it!=correspondance.end()){indices[i]=it->second;continue;}
            indices[i]=uint32_t(points.size());points.push_back(q);
            correspondance.emplace(std::string_view(reinterpret_cast<const char*>(&points.back()),sizeof(q)),indices[i]);
        }
        m.contour=charger(points);
        indices.resize(k);m.triangles={*this,indices};
        return m;
    }
    explicit Rendu(const fs::path& racine,bool logiciel=false):Direct3D(racine/"CSO",logiciel),dossier(racine/"Ressources"){
        const auto sorties=flux<V4>(dossier/"echappements.bin");
        verifier(sorties.size()==embouchures.size(),"Embouchures d’échappement absentes");
        std::copy(sorties.begin(),sorties.end(),embouchures.begin());
        voiture=modele(dossier/"voiture.bin");
        cockpit=modele(dossier/"cockpit.bin");
        compacte=modele(dossier/"compacte.bin");
        familiale=modele(dossier/"break.bin");
        Decor formes;
        formes.charger(dossier/"formes.btd");
        indicesCommuns=formes.nombreIndices;
        commun={charger(formes.sommets),charger(formes.indices,true)};
        auto motif=[](auto& v,UINT i,unsigned graine){Hasard h{graine};for(auto& x:v){h();x=h.e;}};
        bruit=atlas(512,1,[&](auto& v,UINT i){motif(v,i,1358985);});
        grain=atlas(resolutionMatiere,1,[&](auto& v,UINT i){motif(v,i,26765);});
        foret=atlas(2048,4,[](auto& v,UINT i){Botanique::dessiner(v.data(),2048,i);});
        // coin[3] = coin[0] et coin[4] = coin[2]. Réutiliser les deux
        // sommets partagés de chaque paire de triangles, sans changer id/6.
        std::vector<uint32_t> quadrilateres;
        quadrilateres.reserve(6*nombreGouttes);
        for(UINT i=0;i<6*nombreGouttes;i+=6)
            quadrilateres.insert(quadrilateres.end(),{i,i+1,i+2,i,i+2,i+5});
        indicesPluie=charger(quadrilateres,true);
    }
    void circuit(const Circuit& c,const Monde* route=nullptr){
        decor={};glaces={};traces={};
        if(!route)decor.charger(dossier/(c.id+".btd"),indicesCommuns);
        limiteReflet.preparer(decor);
        terrain={charger(decor.sommets),charger(decor.indices,true)};
        poses=charger(decor.poses);
        for(int i=0;i<4;i++)palettes[i]=charger(decor.palettes[i]);
        std::unique_ptr<Monde> paysage;
        if(!route){
            paysage=std::make_unique<Monde>(c,decor.nombreIndices?&decor.abords:nullptr);
            auto& monde=*paysage;
            // Un lot par obstacle isolé, même dans les secteurs sans forêt.
            for(const auto& arbre:decor.allee){
                float h=.5f*arbre.p.w;
                V centre=arbre.p.xyz+V{0,h,0};
                float rayon=std::hypot(h,.71f*arbre.p.w*arbre.d.y)+.02f;
                monde.lots.push_back({centre,rayon,0,0,monde.arbres.size(),1,0,0,0,rayon});
                monde.arbres.push_back(arbre);
            }
            route=paysage.get();
        }
        const Monde& monde=*route;
        arbres=monde.arbres;
        sol=charger(monde.sol);bosquet=charger(monde.arbres);gazon=charger(monde.prairie);
        pigments=charger(monde.pigments);lots=LotsRendu(monde.lots);
        teinteSol=vec(monde.gazon,0);teinteArbre=vec(monde.feuillage,float(monde.climat));
        if(c.biome=="ovale")teinteArbre.w=3.f;
        auto r=orientation(c,Pilote{});
        soleil=simd_normalize(r.a+r.d*.157f+V{0,.214f,0});
        // Ancrer l'azimut du matin au circuit. Le volant et les virages
        // ne doivent pas faire pivoter le soleil et les ombres avec l'auto.
        matin=simd_normalize(soleil-.79f*r.d);
    }
    Mesures mesures;
    int filtreActuel=4;
    void textures(){
        if(anisotropie!=filtreActuel){
            for(int i=0;i<2;++i){
                D3D11_SAMPLER_DESC d{};filtres[i]->GetDesc(&d);
                d.MaxAnisotropy=1<<anisotropie;
                verifierHR(gpu->CreateSamplerState(&d,filtres[i].ReleaseAndGetAddressOf()),"Anisotropie");
                ctx->PSSetSamplers(i,1,filtres[i].GetAddressOf());
            }
            filtreActuel=anisotropie;
        }
        image.qualite=profil.qualite;
        int taille=image.tailleSource(256<<materiaux,std::max(materiel.SharedSystemMemory,materiel.DedicatedVideoMemory),foret.w);
        if(taille!=resolutionMatiere){
            grain=atlas(taille,1,[](auto& v,UINT){Hasard h{26765};for(auto& x:v){h();x=h.e;}});
            resolutionMatiere=taille;
        }
    }
    void dimensions(int w,int h){
        textures();
        int aa=profil.aa==2?4:1;
        resolutionOmbre=1024*(1+profil.penombre);
        if(ombre.w!=resolutionOmbre)ombre=cible(resolutionOmbre,resolutionOmbre,1,true);
        if(w==largeur&&h==hauteur&&aa==echantillons)return;
        largeur=w;hauteur=h;echantillons=aa;
        z=cible(w,h,aa,true);scene=cible(w,h);couleur=aa==1?scene:cible(w,h,aa);
        zLu=aa==1?z:cible(w,h,1,false,DXGI_FORMAT_R32_FLOAT);
        reflet=cible(w,h);refletZ=cible(w,h,1,true);composition=cible(w,h);
        glaces={};
        int gw=std::max(384,(w+8)/9);
        arriereZ=cible(gw,(gw*56+92)/93,1,true);
    }
    template<class Visible> void environnement(Visible visible,const Vue& v,bool occ,bool miroir){
        bool variante=!occ&&!miroir&&saison!=2&&palettes[saison].n;
        passe("environnement",occ?"":"paysage",occ);
        sommet(9,poses);sommet(10,palettes[saison]);
        const Geometrie* precedente=nullptr;
        auto dessiner=[&](const Tuile& l,uint32_t origine,uint32_t n){
            const auto& g=l.type>=4?commun:terrain;
            if(&g!=precedente){g.lier(*this);precedente=&g;}
            lot(l.type|((variante&&l.type<=1)?256u:0),origine);
            ctx->DrawIndexedInstanced(l.nombre,n,l.premier,0,0);
        };
        float focale=v.temps.y*.5f*v.haut.w;
        decor.afficher(visible,dessiner,occ,miroir,profil,v.oeil.xyz,focale);
        if(!profil.faune)return;
        auto& f=decor.faune;
        f.reagir(decor.abords,v.temps.z,saison);
        f.selectionner(visible,saison,profil.faune,v.temps.z,v.oeil.xyz,focale,v.temps.w,1.f-v.climat.x,occ);
        struct Groupe {UINT debut,n,premier,nombre;};
        std::vector<Groupe> groupes;
        std::vector<InstanceDecor> visibles;
        auto emettre=[&](const auto& piece,const InstanceDecor* p,UINT n){
            if(!n)return;
            groupes.push_back({UINT(visibles.size()),n,piece.premier,piece.nombre});
            visibles.insert(visibles.end(),p,p+n);
        };
        for(auto i:f.actifs)emettre(f.pieces[i],f.lots[i].data(),UINT(f.lots[i].size()));
        auto insecte=[&](const auto& maille,const InstanceDecor* p,UINT n){
            if(!insectes.n)insectes=charger(maille.data(),maille.size());
            actualiser(animaux,p,n);sommet(9,animaux);sommet(8,insectes);
            passe("environnement","animal");lot(8);ctx->DrawInstanced(insectes.n,n,0,0);
        };
        if(!occ)f.insectes(insecte,visible,saison,profil.faune,v.temps.z,v.oeil.xyz,focale,v.temps.w,1.f-v.climat.x);
        if(visibles.empty())return;
        actualiser(animaux,visibles.data(),UINT(visibles.size()));commun.lier(*this);
        sommet(9,animaux);passe("environnement",occ?"":"animal",occ);
        for(auto g:groupes){lot(8,g.debut);ctx->DrawIndexedInstanced(g.nombre,g.n,g.premier,0,0);}
    }
    void dessiner(const Circuit& c,const Course& course,int plan,float temps,float meteo,int joueur,
                  D3D11_VIEWPORT cadre,bool masquerVoiture=false){
        bool taa=false,ssr=meteo>0&&profil.route==2,contrejour=plan==2&&profil.halo&&profil.penombre&&moment!=3;
        auto r=orientation(c,course.pilotes[0]);
        auto vue=camera(r,temps,meteo,plan,course.pilotes[0].vitesse);
        parametrer(vue,taa);
        if(vue.cimes.w!=1.f&&vue.cimes.w!=2.f){
            if(saison==0){vue.cimes.xyz=V{.18,.305,.068};vue.gazon.xyz=V{.151,.213,.044};}
            if(saison==1){vue.cimes.xyz=V{.083,.169,.034};vue.gazon.xyz=V{.134,.167,.038};}
            if(saison==3&&vue.cimes.w!=3.f){vue.cimes.xyz=V{.32,.36,.33};vue.gazon.xyz=V{.605,.638,.682};}
        }
        vue.gazon.w=decor.abords.dehors(course.pilotes[0].s);
        std::array<Objet,12> objets,contacts;
        constexpr V couleurs[]={{.8,.008,.01},{.035,.152,.59},{.091,.39,.2},{.93,.44,.015},
                              {.33,.048,.31},{.75,.78,.785},{.96,.21,.03},{.12,.13,.15},
                              {.43,.008,.037},{.18,.34,.61},{.68,.735,.11},{.078,.36,.33}};
        int nombre=plan==2?1:course.participants;
        for(int i=0;i<nombre;i++){
            const auto& p=course.pilotes[i];auto f=orientation(c,p);
            int identite=i==0?joueur:i==joueur?0:i;
            int couleur=identite==0?livree:identite==livree?0:identite;
            // La quatrième composante de l'axe porte le feu stop de cette voiture.
            objets[i]={vec(f.p,p.gomme<0?(meteo>0?2:0):p.gomme),vec(f.a,p.feuStop?1.f:0.f),vec(f.d,0),vec(f.h,0),
                       V4{p.rotation,p.braquage,p.volant,p.regime},vec(couleurs[couleur],couleur?1:0),p.debattement};
            Pilote pied=p;pied.hauteur=0;pied.roulis=0;pied.tangage=0;
            auto bas=orientation(c,pied);
            contacts[i]={vec(bas.p,p.hauteur),vec(bas.a,0),vec(bas.d,0),vec(bas.h,0),{},{}};
        }
        if(plan==2&&masquerVoiture)nombre=0;
        decor.faune.peloton(plan==2||!profil.faune?0:nombre,
            [&](int i){return vec(contacts[i].p.xyz,course.pilotes[i].vitesse);},
            [&](int i){return V(contacts[i].a.xyz);});
        auto& paire=glaces[joueur];
        auto& gauche=paire.gauche;auto& droite=paire.droite;
        if(plan==0&&profil.glaces&&!gauche.w){
            gauche=cible(arriereZ.w,arriereZ.h);droite=cible(arriereZ.w,arriereZ.h);
        }
        float& derniereGlace=paire.date;
        const bool reutiliser=false;
        const float periode=profil.glaces==1?1.f/15:1.f/30;
        bool glace=plan==0&&profil.glaces&&(profil.glaces==3||derniereGlace<0||
                   temps<derniereGlace||temps-derniereGlace>=periode-.0001f);
        if(plan!=0)derniereGlace=-1;
        else if(glace)derniereGlace=temps;
        mesures.commencer();
        for(int mode:{1,2,3,4,0}){
            mesures.marquer(mode?Mesures::Etape(mode-1):Mesures::Autos);
            if(mode==1&&(reutiliser||!profil.penombre))continue;
            bool retro=mode>=3;
            if(retro&&!glace)continue;
            if(mode==2&&(!profil.route||meteo==0||(!sol.n&&vue.gazon.w==0.f)))continue;
            Vue v=vue;
            v.oeil.w=mode;
            if(mode)v.decalage={};
            v.soleil.w=(!mode&&echantillons==1)?1.f:0.f;
            bool occ=mode==1,miroir=mode==2,principal=!mode;
            if(retro){
                // Deux objectifs de 26° décalés de 6°, aux centres des glaces
                // de src/poste/retroviseurs.js. Inversion optique horizontale.
                float k=mode==3?-1.f:1.f;
                V centre=r.p+.295f*r.a+(mode==3?.5605f:.557f)*r.h+(mode==3?-.335f:.3377f)*r.d;
                V axe=simd_normalize(-r.a-.022f*r.h+k*.10510424f*r.d);
                V droit=simd_normalize(simd_cross(r.h,axe));
                V haut=simd_cross(axe,droit);
                v.oeil=vec(centre,mode);v.axe=vec(axe,v.axe.w);
                v.droit=vec(droit,4.3314759f);v.haut=vec(haut,v.droit.w*93.f/56.f);
                v.temps.x=gauche.w;v.temps.y=gauche.h;
            }else if(miroir){
                v.temps.x=reflet.w;v.temps.y=reflet.h;
                v.oeil.y=2*contacts[0].p.y-v.oeil.y;
                v.axe.y*=-1;v.haut.y*=-1;v.droit.y*=-1;
            }
            UINT debutReflet=miroir&&!sol.n?limiteReflet.premiereLigne(vue,reflet.h):0;
            if(occ)cible(ombre,&ombre,true);
            else if(miroir)cible(reflet,&refletZ,false,debutReflet);
            else if(retro)cible(mode==3?gauche:droite,&arriereZ);
            else cible(couleur,&z);
            constante(0,v);texture(0,bruit);texture(3,foret);texture(6,grain);
            if(!occ){
                texture(1,ombre);texture(2,miroir?bruit:reflet);
                texture(4,principal&&plan==0?gauche:bruit);texture(5,principal&&plan==0?droite:bruit);
            }
            Champ champ(v);Rayons rayons(v);
            auto visible=[&](V p,float rayon,float portee){
                V delta=p-(occ?v.centre.xyz:v.oeil.xyz);
                float lim=portee+rayon+(occ&&partageOmbre?17.f:0.f);
                if(simd_length_squared(delta)>lim*lim)return false;
                if(occ)return fabsf(simd_dot(delta,v.ombreX.xyz))<=1.f+rayon/68.f&&
                              fabsf(simd_dot(delta,v.ombreY.xyz))<=1.f+rayon/68.f;
                return champ.contient(p,rayon)&&(!profil.raycast()||rayons.atteint(delta,rayon));
            };
            auto monoplaces=[&](bool vitres){
                lot();
                int actif=-1;
                for(int i=0;i<nombre;i++){
                    // Éviter que la géométrie de la caméra embarquée
                    // (ailerons et pilote) masque la route et les concurrents.
                    if((retro&&i==0)||(i&&course.pilotes[i].arrive))continue;
                    if(!visible(objets[i].p.xyz,4,occ?112:profil.portee()))continue;
                    const auto& m=course.pilotes[i].civil==1?compacte:course.pilotes[i].civil==2?familiale:
                                  i==0&&plan==0&&principal?cockpit:voiture;
                    if(vitres&&m.opaques==m.n)continue;
                    if(actif!=int(m.exterieur)){
                        actif=int(m.exterieur);
                        const char* vsAuto=occ?(actif?"silhouetteExterne":"silhouette"):(actif?"voitureExterne":"voiture");
                        passe(vsAuto,occ?"":"matiere",occ?1:vitres?2:0,vitres?1:0,miroir||retro?2:1);
                    }
                    constante(2,objets[i]);
                    sommet(8,occ?m.contour:m.t);
                    const auto& indices=occ?m.triangles:m.indices;
                    indices.lier(*this);
                    // Les panneaux et les pneus du cockpit recouvrent le châssis.
                    // Conserver exactement les positions et l’alpha de la passe
                    // couleur, et rejeter en amont les fragments opaques cachés.
                    if(principal&&plan==0&&!i&&!vitres){
                        passe("voiture","",0,0,1);
                        indices.dessiner(*this,0,m.opaques);
                        passe("voiture","matiere",0,0,1);
                    }
                    indices.dessiner(*this,vitres?m.opaques:0,vitres?m.n:m.opaques);
                }
            };
            monoplaces(false);
            if(principal)mesures.marquer(Mesures::Paysage);
            if(sol.n){
                passe("piste",occ?"":"sol",occ);sommet(8,sol);
                for(auto i:(principal||retro)?lots.sol:lots.ouvrages){
                    const auto& l=lots[i];
                    if(visible(l.centre,l.rayon,occ?140:profil.portee()+25)){
                        lot(0,0,UINT(l.debut));ctx->Draw(UINT(principal||retro?l.nb:l.solides),0);
                    }
                }
            }
            if(decor.nombreIndices)environnement(visible,v,occ,miroir);
            if(debutReflet)champ.limiterHaut(v,debutReflet,reflet.h);
            if(principal)mesures.marquer(Mesures::Bois);
            if(bosquet.n){
                passe("arbre",occ?"masque":"feuilles",occ,principal&&echantillons>1?2:0);
                sommet(8,bosquet);ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
                ordreArbres.clear();
                V direction=occ?-v.soleil.xyz:v.axe.xyz;
                for(auto j:lots.arbres){
                    const auto& l=lots[j];
                    if(!visible(l.centre,l.rayonArbres,occ?140:profil.portee()))continue;
                    if(occ||principal){
                        for(size_t k=l.arbres;k<l.arbres+l.feuilles;++k){
                            auto p=arbres[k].p;
                            ordreArbres.emplace_back(simd_dot(direction,p.xyz+V{0,p.w*.5f,0}),k);
                        }
                    }else ordreArbres.emplace_back(simd_dot(direction,l.centre),j);
                }
                std::sort(ordreArbres.begin(),ordreArbres.end());
                if((occ||principal)&&!ordreArbres.empty()){
                    rangee.clear();rangee.reserve(ordreArbres.size());
                    for(auto& entree:ordreArbres)rangee.push_back(arbres[entree.second]);
                    auto& visibles=occ?arbresOmbre:arbresVue;
                    actualiser(visibles,rangee.data(),UINT(rangee.size()));
                    lot();sommet(8,visibles);ctx->DrawInstanced(10,UINT(rangee.size()),0,0);
                }else if(!occ)for(const auto& entree:ordreArbres){
                    const auto& l=lots[entree.second];
                    lot(0,UINT(l.arbres));ctx->DrawInstanced(10,UINT(l.feuilles),0,0);
                }
                ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
            }
            if(occ)continue;
            if(principal)mesures.marquer(Mesures::Prairie);
            if(gazon.n&&profil.densite){
                passe("herbe","brin");sommet(8,gazon);sommet(9,pigments);
                // Ne joindre que les tranches contiguës du semis, dans leur
                // ordre de dessin. Les indices absolus et les pigments restent
                // identiques aux appels séparés, même après un raccord de route.
                UINT debut=0,quantite=0;
                auto envoyer=[&](){
                    if(!quantite)return;
                    lot(0,debut);ctx->DrawInstanced(702,quantite,0,0);
                    quantite=0;
                };
                for(const auto& l:lots.herbe)if(simd_distance(l.sphere.xyz,v.oeil.xyz)<=145.f+l.sphere.w
                                                  &&champ.contient(l.sphere.xyz,l.sphere.w)){
                    if(debut+quantite!=l.prairie)envoyer();
                    if(!quantite)debut=UINT(l.prairie);
                    quantite+=UINT(l.brins);
                }
                envoyer();
            }
            if(principal)mesures.marquer(Mesures::Ciel);
            lot();passe("fond","ciel",2);ctx->Draw(3,0);
            // Une seule soumission pour toutes les impulsions visibles.
            // Chaque caméra garde sa profondeur. Une voiture ne projette
            // jamais ses propres flammes devant la vue du pilote.
            if(!occ&&plan!=2){
                struct Jet {V4 base,axe,haut,effet;};
                std::array<Jet,12*4> jets;
                static_assert(sizeof(jets)<=4096);
                size_t n=0;
                for(int i=plan==0?1:0;i<nombre;i++){
                    const auto& p=course.pilotes[i];
                    if(p.civil||(i&&p.arrive))continue;
                    const auto& o=objets[i];
                    const auto& ech=p.echappement;
                    for(size_t k=0;k<ech.sorties.size();k++){
                        const auto& f=ech.sorties[k];
                        if(f.intensite<=.004f&&f.bouffee<=0)continue;
                        const V4 m=embouchures[k];
                        const V base=o.p.xyz+m.x*o.a.xyz+m.y*o.h.xyz+m.z*o.d.xyz;
                        if(!visible(base,2.f,profil.portee()))continue;
                        const V axe=simd_normalize(-o.a.xyz+f.lacet*o.d.xyz-f.tangage*o.h.xyz);
                        const float graine=float((ech.numero*37u+uint64_t(i*71+k*193))%1021u)/1021.f;
                        jets[n++]={vec(base,f.intensite),vec(axe,f.longueur),vec(o.h.xyz,f.largeur),
                                   V4{f.teinte,f.bouffee,f.age,graine}};
                    }
                }
                if(n){
                    actualiser(flammes,jets.data(),UINT(n));sommet(8,flammes);
                    passe("echappement","combustion",2,1);ctx->DrawInstanced(6,UINT(n),0,0);
                }
            }
            if(principal){
                if(plan!=2&&traces.nombre){
                    std::array<Empreinte,512> visibles;
                    UINT n=0;
                    for(int i=0;i<traces.nombre;i++){
                        auto& m=traces.gomme[i];float age=temps-m.a.w;
                        if(age>=0&&age<=24&&visible(m.a.xyz,6,168))visibles[n++]=m;
                    }
                    if(n){
                        actualiser(marques,visibles.data(),n);sommet(8,marques);
                        passe("empreinte","caoutchouc",2,1);ctx->DrawInstanced(12,n,0,0);
                    }
                }
                passe("contact","tache",2,1);
                for(int i=0;i<nombre;i++)if((!i||!course.pilotes[i].arrive)&&visible(objets[i].p.xyz,4,245)){
                    constante(2,contacts[i]);ctx->Draw(6,0);
                }
                monoplaces(true);
                if(avecFantome){
                    // Même halo que sur Mac. Le fantôme ne participe ni aux
                    // ombres, ni au tampon de profondeur, ni aux projections.
                    auto f=orientation(c,fantome);
                    float ecart=simd_distance(f.p,r.p);
                    if(ecart>1.8f&&visible(f.p,4,470)){
                        Objet trace={vec(f.p,0),vec(f.a,0),vec(f.d,0),vec(f.h,0),
                            V4{fantome.rotation,fantome.braquage,fantome.volant,fantome.regime},
                            V4{.17f,.74f,1.f,1.f+std::clamp((ecart-1.8f)/3.f,0.f,1.f)},fantome.debattement};
                        constante(2,trace);sommet(8,voiture.t);voiture.indices.lier(*this);
                        voiture.indices.dessiner(*this,0,voiture.opaques);
                    }
                }
                mesures.marquer(Mesures::Eau);
                if(meteo>0&&v.gazon.w>0){
                    index(indicesPluie);
                    if(plan!=2&&profil.pluie==2){
                        std::array<Objet,12> sillages;
                        int n=0;
                        for(int i=plan==0?1:0;i<nombre;i++){
                            const auto& p=course.pilotes[i];
                            if(p.arrive||p.vitesse<=3.f||p.hauteur>.04f||!visible(contacts[i].p.xyz,16,90))continue;
                            sillages[n]=contacts[i];
                            sillages[n++].pilote={p.vitesse,float(i),0,0};
                        }
                        if(n){
                            actualiser(spray,sillages.data(),n);sommet(9,spray);
                            passe("gerbe","embruns",2,1);ctx->DrawIndexedInstanced(1152,n,0,0,0);
                        }
                    }
                    passe("averse","goutte",2,1);ctx->DrawIndexed(6*(nombreGouttes*(2+profil.pluie)/4),0,0);
                    if(plan==0&&gouttes>0){passe("visiere","menisque",3,1);ctx->DrawIndexed(6*152*4,0,0);}
                }
            }
        }
        vider();
        mesures.marquer(Mesures::Composition);
        bool effets=ssr||contrejour;
        bool direct=cadre.Width==affichage.w&&cadre.Height==affichage.h&&affichage.w==scene.w&&affichage.h==scene.h;
        if(echantillons>1){
            auto& destination=direct&&!effets?affichage:scene;
            ctx->ResolveSubresource(destination.texture.Get(),0,couleur.texture.Get(),0,format);
        }
        if(effets){
            if(echantillons>1){
                cible(zLu);texture(0,z);passe("ecranMetal","profondeurMS",3);ctx->Draw(3,0);
            }
            struct Raccord {Perspective vue,avant;V4 effets;};
            auto p=Perspective::depuis(vue);
            cible(direct?affichage:composition);constante(0,Raccord{p,p,{ssr?meteo:0.f,0,0,0}});constante(1,vue);
            texture(0,scene);texture(1,zLu);texture(2,scene);texture(3,ombre);
            passe("ecranMetal",contrejour?"vitrineMetal":"compositionMetal",3);ctx->Draw(3,0);
        }
        if(!direct){
            cible(affichage);ctx->RSSetViewports(1,&cadre);constante(0,V4{0,0,1,1});
            texture(0,effets?composition:scene);passe("tableau","pixel",3);ctx->Draw(6,0);
        }else if(!effets&&echantillons==1)ctx->CopyResource(affichage.texture.Get(),scene.texture.Get());
        vider();mesures.marquer(Mesures::Fin);numeroImage++;
    }
};
}
