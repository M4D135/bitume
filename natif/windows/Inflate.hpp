#pragma once
// Décompression « deflate » brute (RFC 1951) des tables du décor. Les fichiers
// .btd, .faune et .saisons restent ceux de l'export macOS, octet pour octet.
// Aucune dépendance : le paquet Windows n'embarque pas de bibliothèque zlib.
#include <algorithm>
#include <array>
#include <cstdint>
#include <cstring>
#include <span>
#include <stdexcept>
#include <string>
#include <vector>

namespace bitume {

class Inflate {
    // Une entrée par motif de 15 bits : symbole << 4 | longueur du code.
    // Longueur nulle : motif absent du code, donc flux corrompu.
    using Table=std::vector<uint16_t>;
    static constexpr int largeur=15;
    const uint8_t *lu,*fin;
    uint64_t bits=0;
    int nombre=0;
    std::vector<uint8_t>& sortie;
    const size_t limite;
    Table lettres=Table(1u<<largeur),distances=Table(1u<<largeur);

    [[noreturn]] static void echec(const char* cause){throw std::runtime_error(std::string("Table compressée invalide : ")+cause);}
    // Un fichier abîmé ne doit pas remplir la mémoire avant d'être refusé.
    void borner(size_t n) const{if(n>limite-sortie.size())echec("trop de données");}
    void remplir(){
        while(nombre<=56&&lu<fin){bits|=uint64_t(*lu++)<<nombre;nombre+=8;}
    }
    uint32_t prendre(int k){
        if(nombre<k){remplir();if(nombre<k)echec("fin prématurée");}
        uint32_t v=uint32_t(bits&((uint64_t(1)<<k)-1));
        bits>>=k;nombre-=k;return v;
    }
    // Codes canoniques : les codes d'une même longueur se suivent dans
    // l'ordre des symboles, bit de poids fort en premier dans le flux.
    static void construire(Table& t,const uint8_t* longueurs,int n){
        std::array<int,16> compte{},suivant{};
        for(int i=0;i<n;++i)++compte[longueurs[i]];
        compte[0]=0;
        int code=0,libre=1;
        for(int l=1;l<=15;++l){
            libre=libre*2-compte[l];
            if(libre<0)echec("code de Huffman surchargé");
            code=(code+compte[l-1])<<1;suivant[l]=code;
        }
        std::fill(t.begin(),t.end(),uint16_t(0));
        for(int s=0;s<n;++s){
            int l=longueurs[s];if(!l)continue;
            unsigned c=unsigned(suivant[l]++),inverse=0;
            for(int b=0;b<l;++b)inverse|=((c>>b)&1u)<<(l-1-b);
            uint16_t entree=uint16_t(s<<4|l);
            for(unsigned k=inverse;k<(1u<<largeur);k+=1u<<l)t[k]=entree;
        }
    }
    int symbole(const Table& t){
        uint16_t e=t[bits&((1u<<largeur)-1)];
        int l=e&15;
        if(!l||l>nombre)echec(l?"fin prématurée":"code inconnu");
        bits>>=l;nombre-=l;return e>>4;
    }
    void fixes(){
        uint8_t l[288+30];
        for(int i=0;i<144;++i)l[i]=8;
        for(int i=144;i<256;++i)l[i]=9;
        for(int i=256;i<280;++i)l[i]=7;
        for(int i=280;i<288;++i)l[i]=8;
        construire(lettres,l,288);
        for(int i=0;i<30;++i)l[i]=5;
        construire(distances,l,30);
    }
    void dynamiques(){
        static constexpr uint8_t ordre[19]={16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15};
        int nl=int(prendre(5))+257,nd=int(prendre(5))+1,nc=int(prendre(4))+4;
        if(nl>286||nd>30)echec("alphabet trop grand");
        uint8_t l[286+30]{},courts[19]{};
        for(int i=0;i<nc;++i)courts[ordre[i]]=uint8_t(prendre(3));
        Table codes(1u<<largeur);
        construire(codes,courts,19);
        for(int i=0;i<nl+nd;){
            remplir();
            int s=symbole(codes);
            if(s<16){l[i++]=uint8_t(s);continue;}
            int repete,valeur=0;
            if(s==16){if(!i)echec("répétition sans précédent");valeur=l[i-1];repete=3+int(prendre(2));}
            else if(s==17)repete=3+int(prendre(3));
            else repete=11+int(prendre(7));
            if(i+repete>nl+nd)echec("longueurs en excès");
            while(repete--)l[i++]=uint8_t(valeur);
        }
        if(!l[256])echec("fin de bloc absente");
        construire(lettres,l,nl);
        construire(distances,l+nl,nd);
    }
    void bloc(){
        static constexpr uint16_t baseL[29]={3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258};
        static constexpr uint8_t plusL[29]={0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0};
        static constexpr uint16_t baseD[30]={1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577};
        static constexpr uint8_t plusD[30]={0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13};
        for(;;){
            // Un remplissage couvre le symbole, ses bits de longueur, le
            // code de distance et ses bits : 15 + 5 + 15 + 13 = 48 bits.
            remplir();
            int s=symbole(lettres);
            if(s<256){borner(1);sortie.push_back(uint8_t(s));continue;}
            if(s==256)return;
            s-=257;if(s>=29)echec("longueur inconnue");
            size_t longueur=baseL[s]+prendre(plusL[s]);
            int d=symbole(distances);
            if(d>=30)echec("distance inconnue");
            size_t distance=baseD[d]+prendre(plusD[d]);
            size_t taille=sortie.size();
            if(distance>taille)echec("renvoi avant le début");
            borner(longueur);
            sortie.resize(taille+longueur);
            uint8_t *vers=sortie.data()+taille;const uint8_t *de=vers-distance;
            if(distance>=longueur)std::memcpy(vers,de,longueur);
            else while(longueur--)*vers++=*de++;
        }
    }
    void recopie(){
        int perdus=nombre&7;bits>>=perdus;nombre-=perdus;
        uint32_t n=prendre(16),inverse=prendre(16);
        if((n^inverse)!=0xffffu)echec("bloc brut incohérent");
        borner(n);
        while(n&&nombre){sortie.push_back(uint8_t(prendre(8)));--n;}
        if(size_t(fin-lu)<n)echec("fin prématurée");
        sortie.insert(sortie.end(),lu,lu+n);lu+=n;
    }
    Inflate(std::span<const uint8_t> entree,std::vector<uint8_t>& s,size_t max):
        lu(entree.data()),fin(entree.data()+entree.size()),sortie(s),limite(max){}
    void tout(){
        for(bool dernier=false;!dernier;){
            dernier=prendre(1)!=0;
            switch(prendre(2)){
                case 0:recopie();break;
                case 1:fixes();bloc();break;
                case 2:dynamiques();bloc();break;
                default:echec("type de bloc réservé");
            }
        }
    }
public:
    // « attendu », quand la taille finale est connue, évite les réallocations
    // et borne la sortie. Sinon, la borne est celle de l'empaquetage.
    static std::vector<uint8_t> decompresser(std::span<const uint8_t> entree,size_t attendu=0){
        std::vector<uint8_t> s;
        // Le format ne rend jamais plus de 1 032 fois son entrée.
        s.reserve(attendu?std::min(attendu,entree.size()*1032):entree.size()*4+4096);
        Inflate(entree,s,attendu?attendu:200'000'000).tout();
        return s;
    }
};

} // namespace bitume
