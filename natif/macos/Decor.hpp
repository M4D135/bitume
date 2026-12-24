#pragma once
#include "Monde.hpp"
#include "Definition.hpp"
#include "Faune.hpp"
#import <Metal/Metal.h>
#include <cstring>

namespace bitume {
// Les nappes et leurs instances utilisent un seul programme. Le registre
// de primitives de FERRO est partagé entre les neuf scènes.
struct Tuile {
    float x,y,z,rayon;
    uint32_t premier,nombre,origine,instances,type; // 1 talus, 2 eau, 3 panorama, 4 objet, 5..7 public, 8 arbres de bord
};
struct PoseDecor {
    float x,y,z,sx,sy,sz,rx,ry,rz;
    uint32_t pigment;
    float emission,interieur;
};
struct EnteteDecor {
    uint32_t cle,sommets,indices,tuiles,poses,abris,nx,nz;
    float x,z,pas;uint32_t bandes;
};
static_assert(sizeof(Tuile)==36&&sizeof(PoseDecor)==48&&sizeof(EnteteDecor)==48&&sizeof(Abri)==16);
struct Decor {
    id<MTLBuffer> sommets,indices,poses,palettes;
    NSUInteger pasPalette=0;
    std::vector<Tuile> lots;
    std::vector<Plante> allee;
    Faune faune;
    struct Tribune {size_t indice;uint32_t niveaux;};
    struct TribuneVisible {Tribune tribune;float distance;};
    std::vector<Tribune> tribunes;
    mutable std::vector<TribuneVisible> proches;
    Abords abords;
    uint32_t nombreIndices=0;
    // Rz·Ry·Rx. Les trois composantes w contiennent les inverses des
    // échelles au carré pour transformer les normales par la matrice inverse transposée.
    static InstanceDecor instance(const PoseDecor& t){
        float cx=cosf(t.rx),sx=sinf(t.rx),cy=cosf(t.ry),sy=sinf(t.ry),cz=cosf(t.rz),sz=sinf(t.rz);
        V x={cz*cy,sz*cy,-sy},y={cz*sy*sx-sz*cx,sz*sy*sx+cz*cx,cy*sx};
        V z={cz*sy*cx+sz*sx,sz*sy*cx-cz*sx,cy*cx};
        V couleur={float(t.pigment&255),float((t.pigment>>8)&255),float((t.pigment>>16)&255)};
        auto axe=[](V a,float k){return vec(a*k,1.f/std::max(k*k,1e-14f));};
        return {V4{t.x,t.y,t.z,1+t.emission+2*t.interieur},axe(x,t.sx),axe(y,t.sy),axe(z,t.sz),
                vec(couleur*couleur/(255.f*255.f),float(t.pigment>>24)/8.f)};
    }
    void charger(id<MTLDevice> gpu,const fs::path& nom,uint32_t indicesCommuns=0){
        @autoreleasepool {
            NSError* e=nil;
            auto f=[NSData dataWithContentsOfFile:@(nom.c_str()) options:NSDataReadingMappedIfSafe error:&e];
            auto brut=[f decompressedDataUsingAlgorithm:NSDataCompressionAlgorithmZlib error:&e];
            verifier(brut.length>=sizeof(EnteteDecor),"Décor illisible "+nom.string());
            EnteteDecor h;
            std::memcpy(&h,brut.bytes,sizeof h);
            // Un décor de fête porte ses propres formes.
            if(indicesCommuns==UINT32_MAX)indicesCommuns=h.indices;
            uint64_t grille=uint64_t(h.nx)*h.nz;
            verifier(h.cle==0x42445432,"Décor ancien. Relancer compiler.zsh sans --sans-export.");
            verifier(h.sommets&&h.indices&&h.indices%3==0&&grille<100000000&&
                    ((!h.nx&&!h.nz)||(h.nx>1&&h.nz>1&&h.pas>0)),"En-tête de décor invalide");
            size_t taille=sizeof h+20ul*h.sommets+4ul*h.indices+sizeof(Tuile)*h.tuiles+
                          sizeof(PoseDecor)*h.poses+sizeof(Abri)*h.abris+sizeof(float)*grille+16ul*h.bandes;
            verifier(taille==brut.length,"Longueur de décor incorrecte");
            auto p=static_cast<const uint8_t*>(brut.bytes)+sizeof h;
            auto creer=[&](size_t octets){
                auto b=[gpu newBufferWithBytes:p length:octets options:MTLResourceStorageModeShared];
                verifier(b!=nil,"Allocation du décor indisponible");
                p+=octets;
                return b;
            };
            auto positions=p;
            // Une plage valide peut encore désigner un sommet absent. Les
            // triangles indexent à la fois le maillage et sa palette de saison.
            const auto* triangles=positions+20ul*h.sommets;
            for(size_t j=0;j<h.indices;++j){
                uint32_t i;
                std::memcpy(&i,triangles+sizeof(i)*j,sizeof(i));
                if(i>=h.sommets)verifier(false,"Indice de décor hors du maillage");
            }
            // Le contrôle CPU des semis décode le même fichier avec gpu=nil.
            if(gpu){sommets=creer(h.sommets*20ul);indices=creer(h.indices*4ul);}
            else p+=h.sommets*20ul+h.indices*4ul;
            nombreIndices=h.indices;
            auto lire=[&](auto& valeurs,size_t n){
                valeurs.resize(n);
                if(n){std::memcpy(valeurs.data(),p,n*sizeof(valeurs[0]));p+=n*sizeof(valeurs[0]);}
            };
            lire(lots,h.tuiles);
            for(auto& t:lots){
                uint64_t fin=uint64_t(t.premier)+t.nombre;
                verifier(t.type<=8&&t.nombre%3==0&&fin<=(t.type>=4?indicesCommuns:h.indices)&&
                         (t.type<4||uint64_t(t.origine)+t.instances<=h.poses),"Plage de décor invalide");
            }
            // Une seule épreuve du champ par gradin. Les niveaux consécutifs
            // partagent les mêmes spectateurs, y compris dans les anciens BTD.
            tribunes.clear();
            for(size_t i=0;i<lots.size();i++){
                const auto& t=lots[i];
                if(t.type==8){
                    verifier(i+1==lots.size()&&t.premier==0&&t.nombre==0&&t.instances>0&&
                             uint64_t(t.origine)+t.instances==h.poses,"Plage d’arbres de bord invalide");
                    continue;
                }
                if(t.type<5)continue;
                if(t.type==5)tribunes.push_back({i,1});
                else {
                    verifier(i>0&&!tribunes.empty()&&lots[i-1].type+1==t.type&&
                             lots[i-1].origine==t.origine&&lots[i-1].instances==t.instances,
                             "Plages du public incompatibles");
                    ++tribunes.back().niveaux;
                }
            }
            proches.reserve(tribunes.size());
            std::vector<PoseDecor> objets;lire(objets,h.poses);
            // Le dernier lot décrit les obstacles de bords.js. Il ne contient
            // ni primitive de mobilier ni doublon des collisions de PhysX.
            allee.clear();
            if(!lots.empty()&&lots.back().type==8){
                auto t=lots.back();lots.pop_back();
                for(const auto& l:lots)if(l.type>=4)
                    verifier(uint64_t(l.origine)+l.instances<=t.origine,"Instances du mobilier et des arbres superposées");
                for(size_t i=t.origine;i<objets.size();++i){
                    const auto& o=objets[i];
                    verifier(o.sx>0&&o.sy>0&&o.sz>0&&o.sz<o.sx&&(o.emission==0||o.emission==1),
                             "Dimensions ou essence d’arbre de bord invalides");
                    // d.w vaut 3 pour un feuillu balisé et 4 pour un conifère balisé.
                    // Conserver le diamètre relatif du tronc dans d.z.
                    allee.push_back({{o.x,o.y,o.z,o.sy},{o.ry,o.sx/o.sy,o.sz/o.sx,3.f+o.emission}});
                }
                objets.resize(t.origine);
            }
            if(gpu&&!objets.empty()){
                poses=[gpu newBufferWithLength:objets.size()*sizeof(InstanceDecor) options:MTLResourceStorageModeShared];
                verifier(poses!=nil,"Allocation du mobilier impossible");
                auto sortie=static_cast<InstanceDecor*>(poses.contents);
                for(size_t i=0;i<objets.size();i++)sortie[i]=instance(objets[i]);
            }
            lire(abords.abris,h.abris);lire(abords.altitudes,grille);
            // Disques à garder libres le long d'une voie de stands détachée (decor.cjs).
            std::erase_if(abords.abris,[&](const Abri& a){
                if(a.galerie!=3)return false;
                abords.reserves.push_back(simd_float3{a.debut,a.fin,a.demiLargeur});
                return true;
            });
            std::vector<simd_uint4> coins;
            lire(coins,h.bandes);
            auto position=[&](uint32_t i){
                verifier(i<h.sommets,"Bande d’herbe hors du sol");
                float xyz[3];
                std::memcpy(xyz,positions+i*20ul,12);
                return V{xyz[0],xyz[1],xyz[2]};
            };
            abords.bandes.clear();abords.bandes.reserve(h.bandes);
            abords.pigments.resize(h.bandes);
            for(uint32_t i=0;i<h.bandes;++i){
                auto q=coins[i];
                abords.bandes.push_back({position(q.x),position(q.y),position(q.z),position(q.w)});
                // Sans fichier .saisons, le décor emploie la palette du maillage toute l’année.
                simd_uint4 tons;
                for(int j=0;j<4;++j){
                    uint32_t rgb;
                    std::memcpy(&rgb,positions+q[j]*20ul+16,4);
                    tons[j]=rgb;
                }
                abords.pigments[i].fill(tons);
            }
            abords.nx=h.nx;abords.nz=h.nz;abords.x0=h.x;abords.z0=h.z;abords.pas=h.pas;
            verifier(p==static_cast<const uint8_t*>(brut.bytes)+brut.length,"Données de décor incomplètes");
            faune.charger(fs::path(nom).replace_extension(".faune"),indicesCommuns);
            if(h.nx&&nom.stem()!="baikal"&&nom.stem()!="sierra")faune.peupler(abords);
            palettes=nil;pasPalette=0;
            auto couleurs=fs::path(nom).replace_extension(".saisons");
            if(fs::exists(couleurs)){
                auto f=[NSData dataWithContentsOfFile:@(couleurs.c_str()) options:NSDataReadingMappedIfSafe error:&e];
                auto tons=[f decompressedDataUsingAlgorithm:NSDataCompressionAlgorithmZlib error:&e];
                pasPalette=sizeof(uint32_t)*h.sommets;
                verifier(tons.length==8+3*pasPalette,"Longueur de palettes incorrecte");
                uint32_t entete[2];
                std::memcpy(entete,tons.bytes,8);
                verifier(entete[0]==0x42545331&&entete[1]==h.sommets,"Palettes incompatibles");
                const auto* palette=static_cast<const uint8_t*>(tons.bytes)+8;
                for(int saison:{0,1,3}){
                    const auto* debut=palette+pasPalette*(saison==3?2:saison);
                    for(uint32_t i=0;i<h.bandes;++i)for(int j=0;j<4;++j){
                        uint32_t rgb;
                        std::memcpy(&rgb,debut+coins[i][j]*4ul,4);
                        abords.pigments[i][saison][j]=rgb;
                    }
                }
                if(gpu){
                    palettes=[gpu newBufferWithBytes:static_cast<const uint8_t*>(tons.bytes)+8
                        length:3*pasPalette options:MTLResourceStorageModeShared];
                    verifier(palettes!=nil,"Allocation des palettes impossible");
                }
            }
        }
    }
    // Joindre le décor de fête d'une saison (fetes.cjs) : clairières à garder
    // dans le sous-bois, et sapins de Noël traités comme les autres arbres.
    void feter(const Decor& fete){
        for(const auto& a:fete.abords.abris)abords.reserves.push_back(simd_float3{a.debut,a.fin,a.demiLargeur});
        for(auto t:fete.allee){
            const float graine=t.d.x*.75487766f;
            t.d.z=graine-std::floor(graine);
            t.d.w=sapinDeNoel;
            allee.push_back(t);
        }
    }
    template<typename Visible> void afficher(id<MTLRenderCommandEncoder> enc,const Decor& formes,
                                             Visible visible,bool ombres,bool reflet,int saison=2,
                                             const ProfilImage& profil={},float temps=0,V oeil={},
                                             float focale=900,float pluie=0,float nuit=0,
                                             id<MTLRenderPipelineState> animaux=nil)const{
        if(lots.empty())return;
        // Les plages restent regroupées par tampon. Conserver les bâtiments
        // et les volumes rocheux dans les reflets, jamais le dessous du sol.
        [enc setVertexBuffer:poses offset:0 atIndex:2];
        // Le BTD porte l'automne et sert de repli aux anciennes archives.
        // Un seul décalage par passe, aucune copie des sommets à la volée.
        bool variante=palettes&&!ombres&&!reflet&&(saison==0||saison==1||saison==3);
        NSUInteger debut=variante?pasPalette*(saison==3?2:saison):0;
        [enc setVertexBuffer:(variante?palettes:sommets) offset:debut atIndex:4];
        uint32_t type=99;
        auto dessiner=[&](const Tuile& l,uint32_t origine,uint32_t n){
            const auto& g=l.type>=4?formes:*this;
            if(l.type!=type){
                if(type==99||(type>=4)!=(l.type>=4))[enc setVertexBuffer:g.sommets offset:0 atIndex:1];
                type=l.type;
                uint32_t programme=type|((variante&&(type<=1||type==3))?256u:0u);
                [enc setVertexBytes:&programme length:sizeof(programme) atIndex:3];
            }
            [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:l.nombre indexType:MTLIndexTypeUInt32
                  indexBuffer:g.indices indexBufferOffset:l.premier*4ul instanceCount:n baseVertex:0 baseInstance:origine];
        };
        const int detail=std::clamp(profil.detail,0,3);
        constexpr float distances[]={156,280,450,622};
        const float distance=ombres?136.f:distances[detail];
        for(const auto& l:lots){
            if(l.type>=5||((reflet||ombres)&&l.type<4))continue;
            // Le réglage de détail concerne le mobilier. Le terrain continu
            // et la mer ne doivent pas se trouer quand l'horizon est lointain.
            float portee=l.type==3?float(profil.portee()):l.type==4?distance:622.f;
            if(visible(V{l.x,l.y,l.z},l.rayon,portee))dessiner(l,l.origine,l.instances);
        }
        if(profil.public3d){
            proches.clear();
            for(const auto& t:tribunes){
                const auto& l=lots[t.indice];
                const V centre={l.x,l.y,l.z};
                if(!visible(centre,l.rayon,distance))continue;
                proches.push_back({t,std::max(1.f,simd_length(centre-oeil)-l.rayon)});
            }
            std::sort(proches.begin(),proches.end(),[](auto& a,auto& b){
                return a.distance<b.distance||(a.distance==b.distance&&a.tribune.indice<b.tribune.indice);
            });
            // Plafonds des maillages articulés de public.js. Un rang coupé
            // entre deux niveaux reste complet, sans double soumission.
            uint32_t fins=detail==3?64:0,moyens=detail==3?560:detail?220:0;
            for(const auto& t:proches){
                const auto& l=lots[t.tribune.indice];
                const float px=1.75f*focale/t.distance;
                uint32_t reste=l.instances;
                auto tranche=[&](uint32_t niveau,uint32_t& budget){
                    const auto n=std::min(budget,reste);
                    if(!n||t.tribune.niveaux<=niveau)return;
                    dessiner(lots[t.tribune.indice+niveau],l.origine+(l.instances-reste),n);
                    reste-=n;budget-=n;
                };
                if(!ombres&&!reflet){
                    if(px>=95.f)tranche(2,fins);
                    if(px>=18.f||(detail==3&&t.distance<=65.f))tranche(1,moyens);
                    // En Max, les places déjà détaillées à 65 m avant
                    // l'ajout du niveau fin conservent au moins ce maillage.
                    if(detail==3&&t.distance<=65.f&&reste){
                        uint32_t places=reste;
                        tranche(1,places);
                    }
                }
                if(reste)dessiner(l,l.origine+(l.instances-reste),reste);
            }
        }
        if(profil.faune){
            faune.reagir(abords,temps,saison);
            if(animaux)[enc setRenderPipelineState:animaux];
            faune.afficher(enc,formes.sommets,formes.indices,visible,saison,profil.faune,temps,
                           oeil,focale,pluie,nuit,ombres);
            if(!ombres)faune.insectes(enc,visible,saison,profil.faune,temps,oeil,focale,pluie,nuit);
        }
    }
};
}
