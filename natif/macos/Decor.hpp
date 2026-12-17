#pragma once
#include "Monde.hpp"
#import <Metal/Metal.h>
#include <cstring>

namespace bitume {
// Les nappes et leurs instances utilisent un seul programme. Le registre
// de primitives de FERRO est partagé entre les neuf scènes.
struct Tuile {
    float x,y,z,rayon;
    uint32_t premier,nombre,origine,instances,type; // 1 talus, 2 eau, 3 panorama, 4 objet, 5 public lointain, 6 public proche
};
struct PoseDecor {
    float x,y,z,sx,sy,sz,rx,ry,rz;
    uint32_t pigment;
    float emission,interieur;
};
struct InstanceDecor { V4 p,a,b,c,teinte; };
struct EnteteDecor {
    uint32_t cle,sommets,indices,tuiles,poses,abris,nx,nz;
    float x,z,pas;uint32_t bandes;
};
static_assert(sizeof(Tuile)==36&&sizeof(PoseDecor)==48&&sizeof(EnteteDecor)==48&&sizeof(Abri)==16);
struct Decor {
    id<MTLBuffer> sommets,indices,poses,palettes;
    NSUInteger pasPalette=0;
    std::vector<Tuile> lots;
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
            uint64_t grille=uint64_t(h.nx)*h.nz;
            verifier(h.cle==0x42445431&&h.sommets&&h.indices&&h.indices%3==0&&grille<100000000&&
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
                verifier(t.type<=6&&t.nombre%3==0&&fin<=(t.type>=4?indicesCommuns:h.indices)&&
                         (t.type<4||uint64_t(t.origine)+t.instances<=h.poses),"Plage de décor invalide");
            }
            std::vector<PoseDecor> objets;lire(objets,h.poses);
            if(gpu&&!objets.empty()){
                poses=[gpu newBufferWithLength:objets.size()*sizeof(InstanceDecor) options:MTLResourceStorageModeShared];
                verifier(poses!=nil,"Allocation du mobilier impossible");
                auto sortie=static_cast<InstanceDecor*>(poses.contents);
                for(size_t i=0;i<objets.size();i++)sortie[i]=instance(objets[i]);
            }
            lire(abords.abris,h.abris);lire(abords.altitudes,grille);
            auto suivant=[&](){
                uint32_t i;
                std::memcpy(&i,p,4);p+=4;
                verifier(i<h.sommets,"Bande d’herbe hors du sol");
                float xyz[3];
                std::memcpy(xyz,positions+i*20ul,12);
                return V{xyz[0],xyz[1],xyz[2]};
            };
            abords.bandes.clear();abords.bandes.reserve(h.bandes);
            for(uint32_t i=0;i<h.bandes;++i)
                abords.bandes.push_back({suivant(),suivant(),suivant(),suivant()});
            abords.nx=h.nx;abords.nz=h.nz;abords.x0=h.x;abords.z0=h.z;abords.pas=h.pas;
            verifier(p==static_cast<const uint8_t*>(brut.bytes)+brut.length,"Données de décor incomplètes");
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
                if(gpu){
                    palettes=[gpu newBufferWithBytes:static_cast<const uint8_t*>(tons.bytes)+8
                        length:3*pasPalette options:MTLResourceStorageModeShared];
                    verifier(palettes!=nil,"Allocation des palettes impossible");
                }
            }
        }
    }
    template<typename Visible> void afficher(id<MTLRenderCommandEncoder> enc,const Decor& formes,
                                             Visible visible,bool ombres,bool reflet,int saison=2)const{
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
        for(auto& l:lots){
            if((reflet||ombres)&&l.type<4)continue;
            if(!visible(V{l.x,l.y,l.z},l.rayon,ombres?136.f:622.f))continue;
            if(l.type>=5){
                // Deux maillages du public partagent les mêmes instances.
                // Une seule plage est émise par groupe, ombres comprises.
                bool proche=!ombres&&!reflet&&visible(V{l.x,l.y,l.z},l.rayon,65.f);
                if((l.type==6)!=proche)continue;
            }
            const auto& g=l.type>=4?formes:*this;
            if(l.type!=type){
                if(type==99||(type>=4)!=(l.type>=4))[enc setVertexBuffer:g.sommets offset:0 atIndex:1];
                type=l.type;
                uint32_t programme=type|((variante&&type<=1)?256u:0u);
                [enc setVertexBytes:&programme length:sizeof(programme) atIndex:3];
            }
            [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:l.nombre indexType:MTLIndexTypeUInt32
                  indexBuffer:g.indices indexBufferOffset:l.premier*4ul instanceCount:l.instances baseVertex:0 baseInstance:l.origine];
        }
    }
};
}
