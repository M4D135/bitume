#pragma once
#include "Mesures.hpp"
#include "Indices.hpp"
#include "Rayons.hpp"
#include "Visiere.hpp"
#include "Ombrage.hpp"
#include "Traces.hpp"
#include "Feux.hpp"
#include "Scene.hpp"
#include "Feuilles.hpp"
#include "Maillage.hpp"
#include "MasqueReflet.hpp"
#include "Modeles.hpp"
#include <future>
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
// Archive compressée personnages.btd : uint32 'BPER', 1, F, sommets, indices,
// F×(premier indice, nombre), sommets de 20 octets, puis indices uint32.
struct Personnages {
    TableauGPU sommets,indices;
    std::array<LotScene,SceneAnimee::maxFormes> formes{};
    size_t nbFormes=0;
    uint32_t nbIndices=0;
    void charger(Direct3D& r,const fs::path& nom){
        sommets={};indices={};formes={};nbFormes=0;nbIndices=0;
        if(!fs::exists(nom))return;
        Archive brut(nom);
        verifier(brut.length>=20,"Personnages illisibles "+nom.string());
        struct Entete {uint32_t cle,version,formes,sommets,indices;} h{};
        std::memcpy(&h,brut.bytes,sizeof h);
        verifier(h.cle==0x42504552u&&h.version==1u,"Archive personnages incompatible "+nom.string());
        verifier(h.formes>0&&h.formes<=SceneAnimee::maxFormes&&h.sommets>0&&h.indices>0&&h.indices%3==0,
                 "En-tête personnages invalide");
        const uint64_t attendu=20ull+8ull*h.formes+20ull*h.sommets+4ull*h.indices;
        verifier(attendu==brut.length,"Longueur personnages incorrecte");
        const auto* p=brut.bytes+20;
        for(uint32_t k=0;k<h.formes;++k){
            uint32_t plage[2];
            std::memcpy(plage,p+8ul*k,sizeof plage);
            verifier(plage[1]%3==0&&uint64_t(plage[0])+plage[1]<=h.indices,"Plage personnages invalide");
            formes[k]={plage[0],plage[1]};
        }
        p+=8ul*h.formes;
        static_assert(sizeof(Faune::Sommet)==20);
        std::vector<Faune::Sommet> som(h.sommets);
        std::memcpy(som.data(),p,20ul*h.sommets);
        p+=20ul*h.sommets;
        std::vector<uint32_t> tri(h.indices);
        std::memcpy(tri.data(),p,4ul*h.indices);
        for(uint32_t idx:tri)verifier(idx<h.sommets,"Indice personnages hors maillage");
        sommets=r.charger(som);
        indices=r.charger(tri,true);
        nbFormes=h.formes;nbIndices=h.indices;
    }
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
        const float horizon=v.haut.w*(std::abs(v.droit.y)/v.droit.w-v.axe.y)/std::max(.2f,v.haut.y);
        return UINT(std::max(0.f,.5f*(1.f-pic)*hauteur-margeReflet(pic,horizon,float(hauteur),v.temps.y)));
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
    // geste : le gant droit porte son marquage (groupe 5,5) et peut quitter la jante.
    struct Modele {TableauGPU t;IndicesAuto indices;UINT n,opaques;TableauGPU contour;IndicesAuto triangles;bool exterieur=false,geste=false;};
    struct Geometrie {
        TableauGPU sommets,indices;
        void lier(Rendu& r)const{r.sommet(8,sommets);r.index(indices);}
    };
    fs::path dossier;
    Modele voiture,cockpit,compacte,familiale;
    // Monoplace allégée (Maillage.hpp), du palier le plus fin au plus sobre.
    // `ecart` borne le déplacement de toute la surface, en mètres : une passe
    // ne prend un palier que s'il y tient en moins d'un demi-pixel, un pixel
    // dans le reflet que le film d'eau déforme. Les paliers partagent le tampon
    // de sommets du modèle : seules leurs listes d'indices s'ajoutent.
    struct Palier {Modele modele;float ecart=0;};
    std::vector<Palier> paliers;
    Modele contourJoueur,contourAutres;     // dans la carte d'ombre
    bool allegement=true;                   // faux : modèle complet partout, pour comparer
    // Triangles des monoplaces soumis par passe (vue, ombres, reflet, rétros).
    std::array<uint32_t,5> chargeAutos{};
    Pilote fantome{};
    bool avecFantome=false;
    std::array<V4,4> embouchures{};
    Surface bruit,grain,foret,ombre,reflet,refletZ,arriereZ,scene,couleur,z,zLu,composition;
    struct Paire {Surface gauche,droite;float date=-1;};
    std::array<Paire,4> glaces;
    int echantillons=1,livree=0;
    Geometrie commun,terrain;
    Decor decor;
    std::array<Decor,4> fetes; // décors de fête, une archive par saison
    std::array<Geometrie,4> formesFetes;
    std::array<TableauGPU,4> posesFetes;
    // Bâti de Marseille : même archive et même décodage que sous Metal.
    Bati bati;
    TableauGPU batiSommets,batiIndices,batiFiches;
    struct ChargeBati {uint32_t triangles[5]{},lots[5]{};} chargeBati;
    UINT indicesCommuns=0;
    TableauGPU insectes,poses,sol,facesPlante,gazon,pigments,animaux,spray,mortes,flammes,incendies,marques;
    std::array<TableauGPU,4> palettes;
    std::vector<std::pair<float,size_t>> ordreArbres;
    std::vector<Plante> arbres,rangee;
    std::vector<V4> spheresArbres;
    std::array<TableauGPU,5> arbresVue;
    LotsRendu lots;
    LimiteReflet limiteReflet;
    Ombrage ombrage;
    MasqueReflet masque;
    TableauGPU masqueMiroir;
    static constexpr UINT nombreGouttes=23970;
    TableauGPU indicesPluie;
    Traces traces;
    Gerbes gerbes;
    std::array<Feuilles,4> feuillesMortes; // une fenêtre par joueur
    Feux feux;
    Personnages personnages;
    const SceneAnimee* sceneAnimee=nullptr;
    const SceneAnimee* sceneCopiee=nullptr;
    uint32_t tramePiecesCopiee=UINT32_MAX;
    size_t nbPiecesCopiees=0;
    TableauGPU piecesScene,grainsScene;
    void effacerScene(){
        sceneCopiee=nullptr;tramePiecesCopiee=UINT32_MAX;nbPiecesCopiees=0;
    }
    struct Perspective {
        V4 oeil,axe,droit,haut,projection;
        static Perspective depuis(const Vue& v){
            return {v.oeil,v.axe,v.droit,v.haut,{v.decalage.x,v.decalage.y,
                .045f/(v.distances.z+32.f),0}};
        }
    };
    // Sommets uniques d'un modèle. Les douze concurrents utilisent la même
    // géométrie complète : dédupliquer strictement les 48 octets de chaque
    // sommet, sans confondre les coutures, les normales ni les groupes animés.
    struct Maille {
        std::vector<Sommet> sommets;
        std::vector<uint32_t> indices;
        size_t opaques=0;                   // panneaux d'abord, vitres ensuite
        std::vector<V4> points;             // contour : place et groupe seuls
        std::vector<uint32_t> point;        // sommet -> point du contour
        bool exterieur=false,geste=false;
        Maille()=default;
        Maille(ModeleRange&& range,bool contour):sommets(std::move(range.sommets)),indices(std::move(range.indices)){
            opaques=size_t(std::find_if(indices.begin(),indices.end(),[&](uint32_t i){return sommets[i].a<.99999f;})-indices.begin());
            verifier(opaques%3==0&&indices.size()%3==0,"Triangle incomplet");
            exterieur=std::none_of(sommets.begin(),sommets.end(),[](auto& v){
                int g=int(v.groupe);return g==5||g==6||g==10||g==11||g==12;
            });
            geste=std::any_of(sommets.begin(),sommets.end(),[](auto& v){return v.groupe==5.5f;});
            if(!contour||!opaques)return;
            // Dans la passe de profondeur, seuls la position et le groupe
            // d’animation comptent. Conserver les flottants d’origine, y
            // compris ceux des articulations. Les vues pointent sur points,
            // réservé à sa taille maximale.
            std::unordered_map<std::string_view,uint32_t> vus;
            vus.reserve(sommets.size());
            points.reserve(sommets.size());point.assign(sommets.size(),UINT32_MAX);
            for(size_t i=0;i<opaques;++i){
                auto& rang=point[indices[i]];
                if(rang!=UINT32_MAX)continue;
                const auto& v=sommets[indices[i]];
                points.push_back(V4{v.x,v.y,v.z,v.groupe});
                const auto [it,nouveau]=vus.try_emplace({reinterpret_cast<const char*>(&points.back()),sizeof(V4)},uint32_t(points.size()-1));
                if(!nouveau)points.pop_back();
                rang=it->second;
            }
        }
        // Triangles opaques du contour, dans l'ordre exact du modèle.
        std::vector<uint32_t> tracer(std::span<const uint32_t> tri)const{
            std::vector<uint32_t> r;r.reserve(tri.size());
            for(auto i:tri)r.push_back(point[i]);
            return r;
        }
    };
    Modele modele(const Maille& m){
        Modele r{charger(m.sommets),{*this,m.indices},UINT(m.indices.size()),UINT(m.opaques),{},{},m.exterieur,m.geste};
        if(!m.points.empty()){
            r.contour=charger(m.points);
            r.triangles={*this,m.tracer(std::span(m.indices).first(m.opaques))};
        }
        return r;
    }
    static Maille maille(const fs::path& nom,bool contour=true){
        const auto brut=flux<uint8_t>(nom);
        try{return {ModeleRange(brut),contour};}
        catch(const std::exception& e){
            throw std::runtime_error(nom.filename().string()+" : "+e.what()+
                ". Ressources d’un paquet antérieur ? Les refaire avec ressources.cjs.");
        }
    }
    // Paliers calculés au chargement à partir du modèle complet, pendant que le
    // reste se prépare : ni fichier de plus dans le paquet, ni maillage qui
    // pourrait s'en écarter.
    struct Allegements {std::vector<EtageAllege> vues,ombres;};
    static Allegements alleger(const Maille& m){
        const auto opaques=std::span<const uint32_t>(m.indices).first(m.opaques);
        // Le contour n'a ni teinte ni matière ; ses normales disent seulement
        // de quel côté est la surface.
        auto nus=m.sommets;
        for(auto& v:nus){v.r=v.g=v.b=v.a=1;v.matiere=0;}
        return {bitume::alleger(std::span<const Sommet>(m.sommets),opaques,std::span<const Etage>(etagesVoiture)),
                bitume::alleger(std::span<const Sommet>(nus),opaques,std::span<const Etage>(etagesOmbre),false)};
    }
    void poser(const Maille& m,const Allegements& a){
        paliers.clear();
        for(const auto& e:a.vues){
            verifier(!e.indices.empty(),"Modèle allégé vide");
            auto indices=e.indices;
            indices.insert(indices.end(),m.indices.begin()+std::ptrdiff_t(m.opaques),m.indices.end());
            Palier p{voiture,e.ecart};
            p.modele.indices={*this,indices};
            p.modele.n=UINT(indices.size());p.modele.opaques=UINT(e.indices.size());
            paliers.push_back(std::move(p));
        }
        auto contour=[&](const EtageAllege& e){
            Modele c=voiture;
            c.triangles={*this,m.tracer(e.indices)};
            c.n=c.opaques=UINT(e.indices.size());
            return c;
        };
        contourJoueur=contour(a.ombres.at(0));contourAutres=contour(a.ombres.at(1));
    }
    // Palier le plus sobre dont l'écart, vu de cette distance, reste sous la
    // tolérance en pixels. `focale` : pixels par unité de tangente de la passe.
    // Il se prend avec un cinquième de marge et se garde jusqu'à la tolérance :
    // une voiture suivie de près ne va pas et vient entre deux paliers.
    std::array<std::array<std::array<uint8_t,12>,5>,4> paliersVus{};     // par joueur, passe et voiture
    const Modele& monoplace(float distance,float focale,float tolerance,uint8_t& palier)const{
        const float permis=tolerance*std::max(.1f,distance)/focale;
        size_t k=allegement?std::min<size_t>(palier,paliers.size()):0;
        while(k&&paliers[k-1].ecart>permis)--k;
        while(allegement&&k<paliers.size()&&paliers[k].ecart<=.8f*permis)++k;
        palier=uint8_t(k);
        return k?paliers[k-1].modele:voiture;
    }
    explicit Rendu(const fs::path& racine,bool logiciel=false):Direct3D(racine/"CSO",logiciel),dossier(racine/"Ressources"){
        facesPlante=charger(indicesPlante(),true);
        const auto sorties=flux<V4>(dossier/"echappements.bin");
        verifier(sorties.size()==embouchures.size(),"Embouchures d’échappement absentes");
        std::copy(sorties.begin(),sorties.end(),embouchures.begin());
        auto poste=std::async(std::launch::async,[&]{return maille(dossier/"cockpit.modele",false);});
        const Maille exterieure=maille(dossier/"voiture.modele");
        auto allegements=std::async(std::launch::async,[&]{return alleger(exterieure);});
        voiture=modele(exterieure);
        cockpit=modele(poste.get());
        compacte=modele(maille(dossier/"compacte.modele"));
        familiale=modele(maille(dossier/"break.modele"));
        Decor formes;
        formes.charger(dossier/"formes.btd");
        personnages.charger(*this,dossier/"personnages.btd");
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
        poser(exterieure,allegements.get());
    }
    void circuit(const Circuit& c,const Monde* route=nullptr){
        decor={};glaces={};traces={};gerbes.effacer();feux.effacer();effacerScene();
        // Une nouvelle fenêtre de la Route sans fin garde ses feuilles.
        if(!route)for(auto& f:feuillesMortes)f.effacer();
        if(!route)decor.charger(dossier/(c.id+".btd"),indicesCommuns);
        for(int s=0;s<4;++s){
            fetes[s]={};formesFetes[s]={};posesFetes[s]={};
            const auto fete=dossier/(c.id+suffixeFete(s));
            if(route||!decor.nombreIndices||!fs::exists(fete))continue;
            fetes[s].charger(fete,UINT32_MAX);
            decor.feter(fetes[s]);
            formesFetes[s]={charger(fetes[s].sommets),charger(fetes[s].indices,true)};
            posesFetes[s]=charger(fetes[s].poses);
        }
        limiteReflet.preparer(decor);
        bati={};
        if(const auto fichier=dossier/(c.id+".bati");!route&&fs::exists(fichier)){
            Archive brut(fichier);
            bati.decoder(brut.bytes,brut.length);
        }
        batiSommets=charger(bati.sommets);batiIndices=charger(bati.indices,true);batiFiches=charger(bati.immeubles);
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
            bati.planter(monde);
            route=paysage.get();
        }
        const Monde& monde=*route;
        arbres=monde.arbres;decor.abords.arbres=monde.arbres;
        // Une seule tranche par vue. Réserver au chargement, pour éviter de
        // recréer un tampon et sa vue à chaque nouveau pic de visibilité.
        ordreArbres.reserve(arbres.size());rangee.reserve(arbres.size());
        for(auto& tampon:arbresVue)
            if(tampon.n<arbres.size())actualiser(tampon,arbres.data(),UINT(arbres.size()));
        spheresArbres.clear();spheresArbres.reserve(arbres.size());
        for(const auto& arbre:arbres){
            // Le pivot le plus décentré vaut .353. Les pans reculent de
            // .48*x² et le vent ajoute au plus .016 fois la largeur.
            float h=.5f*arbre.p.w;
            float rayon=std::hypot(h,.71f*arbre.p.w*arbre.d.y)+.05f;
            spheresArbres.push_back(vec(arbre.p.xyz+V{0,h,0},rayon));
        }
        sol=charger(monde.sol);gazon=charger(monde.prairie);
        // Le shader lit des uint4, quatre par bande : même pas des deux côtés.
        pigments=charger(reinterpret_cast<const simd_uint4*>(monde.pigments.data()),4*monde.pigments.size());
        lots=LotsRendu(monde.lots);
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
        reflet=cible(w,h,1,false,format,niveauxReflet);refletZ=cible(w,h,1,true);composition=cible(w,h);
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
            lot(l.type|((variante&&(l.type<=1||l.type==3))?256u:0),origine);
            ctx->DrawIndexedInstanced(l.nombre,n,l.premier,0,0);
        };
        float focale=v.temps.y*.5f*v.haut.w;
        if(const auto& fete=fetes[size_t(saison)];fete.nombreIndices){
            // Guirlandes, fanions et bonshommes de neige de la saison.
            auto sobre=profil;sobre.faune=0;
            sommet(9,posesFetes[size_t(saison)]);formesFetes[size_t(saison)].lier(*this);
            fete.afficher(visible,[&](const Tuile& l,uint32_t origine,uint32_t n){
                lot(4,origine);ctx->DrawIndexedInstanced(l.nombre,n,l.premier,0,0);
            },occ,miroir,sobre,v.oeil.xyz,focale);
            sommet(9,poses);
        }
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
    // Murs, toits et saillies de l'archive du bâti. Les acrotères ont une
    // épaisseur et les mitoyens sont découpés à l'export : plus aucune face
    // dos à dos, donc plus de filtre des façades à la chaux. Seuls les
    // repères lointains, solides FERRO fermés, perdent leurs faces arrière.
    template<class Visible> void batiments(Visible visible,const Vue& v,bool occ){
        if(bati.indices.empty())return;
        const int mode=int(v.oeil.w);
        passe("batiment",occ?"":"facade",occ);
        sommet(8,batiSommets);sommet(9,batiFiches);index(batiIndices);
        bool repere=false;
        bati.afficher(visible,[&](const LotBati& l,uint32_t portee){
            if(l.anneau==3)portee|=65536u;
            if((l.anneau==2)!=repere){
                repere=l.anneau==2;
                // Le reflet et les deux glaces inversent l’enroulement.
                ctx->RSSetState(raster[repere?(mode>=2?2:1):0].Get());
            }
            lot(portee);
            ctx->DrawIndexed(l.nombre,l.premier,0);
            chargeBati.triangles[mode]+=l.nombre/3;++chargeBati.lots[mode];
        },mode,profil);
        if(repere)ctx->RSSetState(raster[0].Get());
    }
    void dessinerPersonnages(bool occ){
        // Même programme et mêmes liaisons que les décors de fête : t10 n'est pas
        // lu quand programme vaut 4 (bit saisonnier 256 nul), conserver le tampon uint.
        passe("environnement",occ?"":"paysage",occ);
        sommet(8,personnages.sommets);sommet(9,piecesScene);sommet(10,palettes[saison]);
        index(personnages.indices);
        const size_t nFormes=std::min(sceneAnimee->formes,personnages.nbFormes);
        for(size_t f=0;f<nFormes;++f){
            const auto& lotScene=sceneAnimee->lots[f];
            const auto& forme=personnages.formes[f];
            if(!lotScene.nombre||!forme.nombre)continue;
            lot(4u,lotScene.premier);
            ctx->DrawIndexedInstanced(forme.nombre,lotScene.nombre,forme.premier,0,0);
        }
    }
    // Plan suivant de la démonstration : les rétroviseurs montraient une autre
    // voiture. Le rendu de Windows ne garde rien d'autre d'une image à l'autre.
    void couper(){for(auto& g:glaces)g.date=-1;}
    void dessiner(const Circuit& c,const Course& course,int plan,float temps,float meteo,int joueur,
                  D3D11_VIEWPORT cadre,bool masquerVoiture=false){
        bool taa=false,ssr=meteo>0&&profil.route==2,contrejour=plan==2&&profil.halo&&profil.penombre&&moment!=3;
        auto r=orientation(c,course.pilotes[0]);
        auto vue=camera(r,temps,meteo,plan,course.pilotes[0].vitesse);
        parametrer(vue,taa);
        vue.decalage.z=course.pilotes[0].s; // repère du voile de soleil dans la visière
        vue.decalage.w=plan!=2&&sceneAnimee?sceneAnimee->grele():0.f;
        if(vue.cimes.w!=1.f&&vue.cimes.w!=2.f){
            if(saison==0){vue.cimes.xyz=V{.18,.305,.068};vue.gazon.xyz=V{.151,.213,.044};}
            if(saison==1){vue.cimes.xyz=V{.083,.169,.034};vue.gazon.xyz=V{.134,.167,.038};}
            if(saison==3&&vue.cimes.w!=3.f){vue.cimes.xyz=V{.32,.36,.33};vue.gazon.xyz=V{.605,.638,.682};}
        }
        vue.gazon.w=decor.abords.dehors(plan==8?poste.s:course.pilotes[0].s);
        std::array<Objet,12> objets,contacts;
        constexpr V couleurs[]={{.8,.008,.01},{.035,.152,.59},{.091,.39,.2},{.93,.44,.015},
                              {.33,.048,.31},{.75,.78,.785},{.96,.21,.03},{.12,.13,.15},
                              {.43,.008,.037},{.18,.34,.61},{.68,.735,.11},{.078,.36,.33}};
        int nombre=plan==2?1:course.participants;
        const int vu=sujet<0?joueur:sujet;
        for(int i=0;i<nombre;i++){
            const auto& p=course.pilotes[i];auto f=orientation(c,p);
            int identite=i==0?vu:i==vu?0:i;
            int couleur=identite==0?livree:identite==livree?0:identite;
            // La quatrième composante de l'axe porte le feu stop de cette voiture,
            // celle du travers l'avancement du passage de rapport (0 hors geste),
            // et celle du haut le masque des roues déposées (bits 0..3) et du pilote sorti (bit 4).
            const float cric=p.civil?0.f:std::clamp(p.cric,0.f,1.f);
            f.p.y+=cric;
            const int masque=p.civil?0:int(p.rouesDeposees&15u)|(p.piloteDehors?16:0);
            objets[i]={vec(f.p,p.gomme<0?(meteo>0?2:0):p.gomme),vec(f.a,p.feuStop?1.f:0.f),
                       vec(f.d,cockpit.geste&&p.passage<1.f?p.passage:0.f),vec(f.h,float(masque)),
                       V4{p.rotation,p.braquage,p.volant,p.regime},p.epave?V4{.013f,.011f,.010f,-1}:vec(couleurs[couleur],couleur?1:0),p.debattement};
            const auto bas=solVoiture(c,p);
            const float hauteur=f.p.y-bas.p.y;
            // Une route au-dessus du châssis ne peut recevoir son ombre.
            contacts[i]={vec(bas.p,hauteur<-.15f?20.f:std::max(0.f,hauteur)),vec(bas.a,0),vec(bas.d,0),vec(bas.h,0),{},{}};
        }
        if(plan==2&&masquerVoiture)nombre=0;
        const bool avecScene=plan!=2&&sceneAnimee!=nullptr;
        const bool avecPerso=avecScene&&personnages.nbIndices&&sceneAnimee->nbPieces;
        if(avecPerso&&(sceneCopiee!=sceneAnimee||tramePiecesCopiee!=sceneAnimee->trame||nbPiecesCopiees!=sceneAnimee->nbPieces)){
            actualiser(piecesScene,sceneAnimee->pieces.data(),UINT(sceneAnimee->nbPieces));
            sceneCopiee=sceneAnimee;tramePiecesCopiee=sceneAnimee->trame;nbPiecesCopiees=sceneAnimee->nbPieces;
        }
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
        chargeAutos={};chargeBati={};
        auto rendue=[&](int mode){
            if(mode==1)return !reutiliser&&profil.penombre!=0;
            if(mode==2)return profil.route&&meteo!=0&&(sol.n||vue.gazon.w!=0.f);
            return mode<3||glace;
        };
        // Plan du reflet : la chaussée sous la voiture, ou sous le poste de
        // bord de piste s'il est plus bas, pour rester devant le miroir.
        const float eau=plan==8?std::min(contacts[0].p.y,poste.sol):contacts[0].p.y;
        // Vue de chaque passe. Celle des ombres consulte les suivantes.
        auto point=[&](int mode){
            Vue v=vue;
            v.oeil.w=mode;
            if(mode)v.decalage={0,0,0,v.decalage.w};
            v.soleil.w=(!mode&&echantillons==1)?1.f:0.f;
            if(mode>=3){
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
            }else if(mode==2){
                v.temps.x=reflet.w;v.temps.y=reflet.h;
                v.oeil.y=2*eau-v.oeil.y;
                v.axe.y*=-1;v.haut.y*=-1;v.droit.y*=-1;
            }
            return v;
        };
        ombrage.vues.clear();
        if(!partageOmbre){
            ombrage.centre=vue.centre.xyz;ombrage.soleil=vue.soleil.xyz;
            for(int mode:{0,2,3,4})if(rendue(mode))ombrage.vues.emplace_back(point(mode));
        }
        for(int mode:{1,2,3,4,0}){
            mesures.marquer(mode?Mesures::Etape(mode-1):Mesures::Autos);
            if(!rendue(mode))continue;
            const Vue v=point(mode);
            const bool occ=mode==1,miroir=mode==2,retro=mode>=3,principal=!mode;
            UINT debutReflet=miroir&&!sol.n?limiteReflet.premiereLigne(vue,reflet.h):0;
            if(occ){
                cible(ombre,&ombre,true);
                // En course, seul eclat() lit la profondeur du soleil.
                // Le contraste est nul dès |q.xy| >= .97, soit .015
                // de marge par côté en UV. La sonde PCSS la plus large
                // atteint 2*(.40+1.05) texels, plus le filtrage bilinéaire, et
                // eclat() décale le récepteur d'au plus 2,5 texels le long de
                // sa normale. Conserver neuf texels au-delà du dernier centre.
                if(!contrejour&&v.centre.w<=1.f){
                    LONG cote=LONG(ombre.w),bord=cote*15/1000-9;
                    if(bord>0){
                        D3D11_RECT utile{bord,bord,cote-bord,cote-bord};
                        ctx->RSSetScissorRects(1,&utile);
                    }
                }
            }
            else if(miroir)cible(reflet,&refletZ,false,debutReflet);
            else if(retro)cible(mode==3?gauche:droite,&arriereZ);
            else cible(couleur,&z);
            constante(0,v);texture(0,bruit);texture(3,foret);texture(6,grain);
            if(!occ){
                texture(1,ombre);texture(2,miroir?bruit:reflet);
                texture(4,principal&&plan==0?gauche:bruit);texture(5,principal&&plan==0?droite:bruit);
            }
            if(miroir&&plan==0&&!course.pilotes[0].civil){
                masque.preparer(point(0),objets[0],{2*colonnesReflet(float(reflet.w),vue.temps.y)/reflet.w,
                                                    2*lignesReflet(float(reflet.h),vue.temps.y)/reflet.h});
                if(masque.nombre){
                    actualiser(masqueMiroir,masque.sommets.data(),UINT(masque.nombre));
                    lot();sommet(8,masqueMiroir);passe("masqueReflet","");
                    ctx->Draw(UINT(masque.nombre),0);
                }
            }
            Champ champ(v);Rayons rayons(v);
            auto visible=[&](V p,float rayon,float portee){
                V delta=p-(occ?v.centre.xyz:v.oeil.xyz);
                float lim=portee+rayon+(occ&&partageOmbre?17.f:0.f);
                if(simd_length_squared(delta)>lim*lim)return false;
                if(occ)return fabsf(simd_dot(delta,v.ombreX.xyz))<=1.f+rayon/68.f&&
                              fabsf(simd_dot(delta,v.ombreY.xyz))<=1.f+rayon/68.f&&ombrage.utile(p,rayon);
                return champ.contient(p,rayon)&&(!profil.raycast()||rayons.atteint(delta,rayon));
            };
            const float focaleAutos=v.temps.y*.5f*v.haut.w;
            auto monoplaces=[&](bool vitres){
                lot();
                int actif=-1;
                for(int i=0;i<nombre;i++){
                    // Éviter que la géométrie de la caméra embarquée
                    // (ailerons et pilote) masque la route et les concurrents.
                    if((retro&&i==0)||(i&&course.pilotes[i].absente()))continue;
                    if(!visible(objets[i].p.xyz,4,occ?112:profil.portee()))continue;
                    // Dans l'habitacle, le reflet de sa propre voiture ne se
                    // voit sur la route qu'au-delà du museau.
                    const float distance=std::max(simd_distance(objets[i].p.xyz,v.oeil.xyz)-2.6f,miroir&&!i&&plan==0?1.f:.1f);
                    const auto& m=course.pilotes[i].civil==1?compacte:course.pilotes[i].civil==2?familiale:
                                  i==0&&plan==0&&principal?cockpit:
                                  occ?(!allegement?voiture:i?contourAutres:contourJoueur):
                                  monoplace(distance,focaleAutos,miroir?1.f:.5f,paliersVus[size_t(joueur)][size_t(mode)][size_t(i)]);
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
                    chargeAutos[mode]+=(vitres?m.n-m.opaques:m.opaques)/3;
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
            if(avecPerso)dessinerPersonnages(occ);
            batiments(visible,v,occ);
            if(debutReflet)champ.limiterHaut(v,debutReflet,reflet.h);
            if(principal)mesures.marquer(Mesures::Bois);
            if(!arbres.empty()){
                ordreArbres.clear();
                V direction=occ?-v.soleil.xyz:v.axe.xyz;
                // Ne pas appliquer la portée par plante. Seuls les plans
                // de découpe éliminent des pans entièrement hors image.
                auto dansCadre=[&](V4 sphere){
                    if(!occ)return v.decalage.x!=0.f||v.decalage.y!=0.f||champ.contient(sphere.xyz,sphere.w);
                    V delta=sphere.xyz-v.centre.xyz;
                    float bord=1.f+sphere.w/68.f;
                    return fabsf(simd_dot(delta,v.ombreX.xyz))<=bord&&
                           fabsf(simd_dot(delta,v.ombreY.xyz))<=bord&&
                           fabsf(simd_dot(delta,v.soleil.xyz))<=120.f+sphere.w&&ombrage.utile(sphere.xyz,sphere.w);
                };
                for(auto j:lots.arbres){
                    const auto& l=lots[j];
                    if(!visible(l.centre,l.rayonArbres,occ?140:profil.portee()))continue;
                    if(occ||principal){
                        for(size_t k=l.arbres;k<l.arbres+l.feuilles;++k){
                            auto sphere=spheresArbres[k];
                            if(dansCadre(sphere))ordreArbres.emplace_back(simd_dot(direction,sphere.xyz),k);
                        }
                    }else ordreArbres.emplace_back(simd_dot(direction,l.centre),j);
                }
                std::sort(ordreArbres.begin(),ordreArbres.end());
                rangee.clear();
                if(occ||principal){
                    for(auto& entree:ordreArbres)rangee.push_back(arbres[entree.second]);
                }else{
                    // Rétros et reflet gardent le tri des lots, puis leur
                    // ordre interne. Le shader arbre() ne lit l’indice que
                    // pour charger la Plante, jamais pour la graine.
                    for(const auto& entree:ordreArbres){
                        const auto& l=lots[entree.second];
                        for(size_t k=l.arbres;k<l.arbres+l.feuilles;++k)
                            if(dansCadre(spheresArbres[k]))rangee.push_back(arbres[k]);
                    }
                }
                if(!rangee.empty()){
                    const auto [loin,simples]=repartirPlantes(rangee.data(),rangee.size(),v.oeil.xyz);
                    auto& visibles=arbresVue[mode];
                    actualiser(visibles,rangee.data(),UINT(rangee.size()));
                    passe("arbre",occ?"masque":"feuilles",occ,principal&&echantillons>1?2:0);
                    sommet(8,visibles);
                    ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
                    ctx->IASetIndexBuffer(facesPlante.tampon.Get(),DXGI_FORMAT_R16_UINT,0);
                    auto dessiner=[&](size_t debut,size_t compte,unsigned indices){
                        if(!compte)return;
                        lot(0,UINT(debut),0);
                        ctx->DrawIndexedInstanced(indices,UINT(compte),0,0,0);
                    };
                    dessiner(0,loin,sommetsLointains);
                    dessiner(loin,simples-loin,sommetsCouronne);
                    dessiner(simples,rangee.size()-simples,sommetsPlante);
                }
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
            // Incendies et explosions. Au poste de pilotage, ses propres flammes
            // sont dans le dos : elles ne se voient que dans les glaces.
            auto flamber=[&](){
                if(plan==2)return;
                if(!feux.vide(course,nombre)){
                    static thread_local std::array<GrainFeu,Feux::maxTotal> grains;
                    const size_t n=feux.extraire(grains,course,nombre,v.oeil.xyz,v.axe.xyz,
                        [&](int i){const auto& o=objets[i];return Cadre{o.p.xyz,o.d.xyz,o.h.xyz,o.a.xyz};},
                        plan==0&&principal?0:-1,1.f-v.climat.x,niveauFeux(profil),profil.portee(),visible);
                    if(n){
                        actualiser(incendies,grains.data(),UINT(n));sommet(8,incendies);
                        lot();passe("brasier","incendie",2,3);ctx->DrawInstanced(6,UINT(n),0,0);
                    }
                }
                if(avecScene&&sceneAnimee->nbGrains){
                    static thread_local std::array<GrainFeu,SceneAnimee::maxGrains> grains;
                    const size_t ng=sceneAnimee->extraireGrains(grains,v.oeil.xyz,v.axe.xyz,profil.portee(),visible);
                    if(ng){
                        actualiser(grainsScene,grains.data(),UINT(ng));sommet(8,grainsScene);
                        lot();passe("brasier","incendie",2,3);ctx->DrawInstanced(6,UINT(ng),0,0);
                    }
                }
            };
            if(!occ&&!principal)flamber();
            if(principal){
                if(plan!=2&&traces.nombre){
                    std::array<Empreinte,512> visibles;
                    UINT n=0;
                    for(int i=0;i<traces.nombre;i++){
                        auto& m=traces.gomme[i];float age=float(course.temps)-m.a.w;
                        if(age<0||age>24||!visible(m.a.xyz,6,168))continue;
                        // Le nuanceur lit l'âge à l'horloge de l'image, en avance
                        // sur celle de la course de toute la durée des feux.
                        visibles[n]=m;visibles[n++].a.w+=temps-float(course.temps);
                    }
                    if(n){
                        actualiser(marques,visibles.data(),n);sommet(8,marques);
                        passe("empreinte","caoutchouc",2,1);ctx->DrawInstanced(12,n,0,0);
                    }
                }
                passe("contact","tache",2,1);
                for(int i=0;i<nombre;i++)if((!i||!course.pilotes[i].absente())&&visible(objets[i].p.xyz,4,245)){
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
                {
                    // Feuilles de l'automne : ni sable ni neige, et moins sous les conifères.
                    auto& tapis=feuillesMortes[size_t(std::clamp(joueur,0,3))];
                    const float climat=teinteArbre.w,densite=saison!=2||climat==1||climat==2?0.f:climat>2?.45f:1.f;
                    const int niveau=std::clamp(profil.detail,0,3);
                    tapis.noter(c,decor.abords,course,temps,v.temps.w,2.2f*v.climat.y,niveau,densite,climat==0);
                    std::array<GrainEau,Feuilles::maxTotal> grains;
                    if(const size_t n=tapis.extraire(grains,temps,v.oeil.xyz,niveau,visible)){
                        actualiser(mortes,grains.data(),UINT(n));sommet(8,mortes);
                        lot();passe("feuilleMorte","limbe",2,1);ctx->DrawInstanced(6,UINT(n),0,0);
                    }
                }
                if(plan!=2&&!gerbes.vide()){
                    std::array<GrainEau,Gerbes::maxTotal> grains;
                    const size_t n=gerbes.extraire(grains,float(course.temps),v.oeil.xyz,r,plan,vu,
                                                   niveauGerbes(profil),visible);
                    if(n){
                        actualiser(spray,grains.data(),UINT(n));sommet(8,spray);
                        lot();passe("gerbe","embruns",2,1);ctx->DrawInstanced(6,UINT(n),0,0);
                    }
                }
                flamber();
                if(meteo>0&&v.gazon.w>0){
                    index(indicesPluie);
                    passe("averse","goutte",2,1);ctx->DrawIndexed(6*(nombreGouttes*(2+profil.pluie)/4),0,0);
                }
                if(plan==0&&gouttes>0){
                    const bool chargee=meteo>0&&v.gazon.w>0,soleilDeFace=eblouissement(v)>.01f;
                    if(chargee||soleilDeFace){
                        // Le voile du soleil lit la carte d'ombre depuis ses sommets.
                        index(indicesPluie);passe("visiere","menisque",3,1);textureSommet(1,ombre);
                        if(soleilDeFace)ctx->DrawIndexed(6,6*rangVoile,0);
                        if(chargee)ctx->DrawIndexed(6*152*4,0,0);
                        textureSommet(1,{});
                    }
                }
            }
            if(miroir){
                // La chaussée mouillée étale cette image vers la caméra. Les
                // niveaux réduits évitent de multiplier les lectures.
                ctx->OMSetRenderTargets(0,nullptr,nullptr);
                ctx->GenerateMips(reflet.vue.Get());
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
            cible(direct?affichage:composition);constante(0,Raccord{p,p,{ssr?meteo:0.f,0,eau,0}});constante(1,vue);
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
