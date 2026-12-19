// Lecture du paquet ZIP. Les archives sont fabriquées ici, octet par octet ;
// « vraie.zip » et son dossier « source », s'ils existent, en ajoutent une de zip(1).
#include "Archive.hpp"
#include <algorithm>
#include <array>
#include <chrono>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <functional>
#include <iostream>
#include <iterator>
#include <map>
#include <random>
#include <string>
#include <vector>

using namespace bitume::maj;
namespace fs=std::filesystem;

static int echecs=0;
static void verifier(bool ok,const std::string& qui){
    if(ok)return;
    std::cerr<<"ÉCHEC : "<<qui<<"\n";++echecs;
}
static void refuse(const std::function<void()>& f,const std::string& qui){
    try{f();}
    catch(const std::runtime_error&){return;}
    catch(...){verifier(false,qui+" : exception inattendue");return;}
    verifier(false,qui+" : aucune exception");
}
static void p16(std::vector<uint8_t>& v,uint16_t x){v.push_back(uint8_t(x));v.push_back(uint8_t(x>>8));}
static void p32(std::vector<uint8_t>& v,uint32_t x){p16(v,uint16_t(x));p16(v,uint16_t(x>>16));}
static void m16(std::vector<uint8_t>& v,size_t i,uint16_t x){v[i]=uint8_t(x);v[i+1]=uint8_t(x>>8);}
static void m32(std::vector<uint8_t>& v,size_t i,uint32_t x){m16(v,i,uint16_t(x));m16(v,i+2,uint16_t(x>>16));}
static void pch(std::vector<uint8_t>& v,const std::string& s){v.insert(v.end(),s.begin(),s.end());}
static size_t chercher(const std::vector<uint8_t>& v,uint32_t sig,size_t depuis=0){
    for(size_t i=depuis;i+4<=v.size();++i)
        if(v[i]==uint8_t(sig)&&v[i+1]==uint8_t(sig>>8)&&v[i+2]==uint8_t(sig>>16)&&v[i+3]==uint8_t(sig>>24))return i;
    return std::string::npos;
}
static size_t cdAt(const std::vector<uint8_t>& v,size_t i){
    size_t pos=0;
    for(size_t k=0;k<=i;++k){
        pos=chercher(v,0x02014b50u,pos);
        if(pos==std::string::npos)return pos;
        ++pos;
    }
    return pos-1;
}
static size_t eocdAt(const std::vector<uint8_t>& v){return v.size()-22;}
static uint32_t crc32(const std::vector<uint8_t>& d){
    static const std::array<uint32_t,256> table=[]{
        std::array<uint32_t,256> t{};
        for(uint32_t i=0;i<256;++i){uint32_t c=i;for(int k=0;k<8;++k)c=(c>>1)^((c&1u)?0xedb88320u:0u);t[i]=c;}
        return t;
    }();
    uint32_t c=0xffffffffu;
    for(uint8_t b:d)c=table[(c^b)&0xffu]^(c>>8);
    return c^0xffffffffu;
}
// Blocs « stored » : un seul suffit sous 64 Kio, sinon on les enchaîne.
static std::vector<uint8_t> deflate(const std::vector<uint8_t>& d){
    std::vector<uint8_t> v;size_t i=0;
    do{
        size_t n=std::min<size_t>(65535,d.size()-i);
        v.push_back(i+n==d.size()?1:0);
        p16(v,uint16_t(n));p16(v,uint16_t(~n));
        v.insert(v.end(),d.begin()+std::ptrdiff_t(i),d.begin()+std::ptrdiff_t(i+n));
        i+=n;
    }while(i<d.size());
    return v;
}
struct Piece{
    std::string nom;
    std::vector<uint8_t> donnees;
    uint16_t methode=0;
    bool dossier=false,bit3=false,chiffre=false;
    uint32_t attributs=0;
    uint16_t faitPar=0;
};
static std::vector<uint8_t> zip(const std::vector<Piece>& ps,const std::string& commentaire={}){
    std::vector<uint8_t> z;std::vector<uint32_t> offsets;
    for(const auto& p:ps){
        offsets.push_back(uint32_t(z.size()));
        uint16_t flag=(p.bit3?8u:0u)|(p.chiffre?1u:0u);
        auto comp=p.methode==8?deflate(p.donnees):p.donnees;
        p32(z,0x04034b50u);p16(z,20);p16(z,flag);p16(z,p.methode);p16(z,0);p16(z,0);
        p32(z,p.bit3?0:crc32(p.donnees));p32(z,p.bit3?0:uint32_t(comp.size()));p32(z,p.bit3?0:uint32_t(p.donnees.size()));
        p16(z,uint16_t(p.nom.size()));p16(z,0);pch(z,p.nom);
        z.insert(z.end(),comp.begin(),comp.end());
        if(p.bit3){p32(z,0x08074b50u);p32(z,crc32(p.donnees));p32(z,uint32_t(comp.size()));p32(z,uint32_t(p.donnees.size()));}
    }
    size_t debutCD=z.size();
    for(size_t i=0;i<ps.size();++i){
        const auto& p=ps[i];
        uint16_t flag=(p.bit3?8u:0u)|(p.chiffre?1u:0u);
        auto comp=p.methode==8?deflate(p.donnees):p.donnees;
        p32(z,0x02014b50u);p16(z,p.faitPar);p16(z,20);p16(z,flag);p16(z,p.methode);p16(z,0);p16(z,0);
        p32(z,crc32(p.donnees));p32(z,uint32_t(comp.size()));p32(z,uint32_t(p.donnees.size()));
        p16(z,uint16_t(p.nom.size()));p16(z,0);p16(z,0);p16(z,0);p16(z,0);
        p32(z,p.attributs);p32(z,offsets[i]);pch(z,p.nom);
    }
    uint32_t tailleCD=uint32_t(z.size()-debutCD);
    p32(z,0x06054b50u);p16(z,0);p16(z,0);p16(z,uint16_t(ps.size()));p16(z,uint16_t(ps.size()));
    p32(z,tailleCD);p32(z,uint32_t(debutCD));p16(z,uint16_t(commentaire.size()));pch(z,commentaire);
    return z;
}
static fs::path ecrire(const fs::path& dir,const std::string& nom,const std::vector<uint8_t>& o){
    fs::path p=dir/nom;
    std::ofstream f(p,std::ios::binary|std::ios::trunc);
    if(!o.empty())f.write(reinterpret_cast<const char*>(o.data()),std::streamsize(o.size()));
    return p;
}
static std::vector<uint8_t> lireFichier(const fs::path& p){
    std::ifstream f(p,std::ios::binary);
    return std::vector<uint8_t>(std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>());
}
static bool memeContenu(const fs::path& p,const std::vector<uint8_t>& attendu){
    return lireFichier(p)==attendu;
}

int main(){
    auto grain=std::chrono::steady_clock::now().time_since_epoch().count();
    fs::path temp("tmp-essai-archive-"+std::to_string(grain));
    fs::create_directories(temp);

    std::vector<uint8_t> a(1000),b(2000),c(3000);
    for(size_t i=0;i<a.size();++i)a[i]=uint8_t(i*3+1);
    for(size_t i=0;i<b.size();++i)b[i]=uint8_t(i*5+2);
    for(size_t i=0;i<c.size();++i)c[i]=uint8_t(i*7+3);
    auto base=zip({{"dossier/",{},0,true},{"dossier/a.bin",a},{"dossier/b.bin",b,8,false,true},
                   {"vide.txt",{}},{"troisieme.txt",c,8}},"commentaire d'essai");
    auto p=ecrire(temp,"base.zip",base);
    ArchiveZip z(p);
    verifier(z.entrees().size()==5,"entrées");
    verifier(z.taille()==a.size()+b.size()+c.size(),"taille totale");
    verifier(z.entrees()[0].dossier&&z.entrees()[0].taille==0,"entrée dossier");
    verifier(z.entrees()[1].nom=="dossier/a.bin"&&z.entrees()[1].taille==a.size(),"entrée fichier");
    fs::path out=temp/"sortie";
    z.extraire(out);
    verifier(memeContenu(out/"dossier"/"a.bin",a),"extrait 0");
    verifier(memeContenu(out/"dossier"/"b.bin",b),"extrait bit3");
    verifier(memeContenu(out/"vide.txt",{}),"extrait vide");
    verifier(memeContenu(out/"troisieme.txt",c),"extrait compressé");
    fs::create_directories(temp/"sortie-vide");
    z.extraire(temp/"sortie-vide");
    verifier(memeContenu(temp/"sortie-vide"/"dossier"/"a.bin",a),"dossier vide accepté");
    std::vector<double> fractions;
    z.extraire(temp/"sortie-cb",[&](double f){fractions.push_back(f);return true;});
    verifier(!fractions.empty()&&fractions.back()==1.,"progression");
    refuse([&]{z.extraire(temp/"annule",[](double){return false;});},"annulation");
    refuse([&]{fs::create_directories(temp/"occupe");ecrire(temp/"occupe","x",{1});z.extraire(temp/"occupe");},"dossier non vide");

    // Contenu du dossier BITUME seul, comme le fait la mise à jour.
    auto range=ecrire(temp,"range.zip",zip({{"BITUME/",{},0,true},{"BITUME/jeu.exe",a},{"BITUME/Ressources/b.bin",b,8}}));
    ArchiveZip(range).extraire(temp/"range",{},"BITUME/");
    verifier(memeContenu(temp/"range"/"jeu.exe",a)&&memeContenu(temp/"range"/"Ressources"/"b.bin",b)&&
             !fs::exists(temp/"range"/"BITUME"),"racine retirée");
    refuse([&]{z.extraire(temp/"racine",{},"BITUME/");},"entrée hors de la racine");
    verifier(!fs::exists(temp/"racine"),"rien d'écrit avant le refus");

    auto nomRefus=[&](const std::string& nom,const char* qui){
        auto chemin=ecrire(temp,"nom.zip",zip({{nom,{1,2,3}}}));
        refuse([&]{ArchiveZip w(chemin);},qui);
    };
    nomRefus("","nom vide");nomRefus("/abs.bin","absolu");nomRefus("a\\b.bin","antislash");
    nomRefus("a:b.bin","deux-points");nomRefus("a\nb.bin","contrôle");nomRefus("a<b.bin","chevron");
    nomRefus("a\"b.bin","guillemet");nomRefus("a|b.bin","barre");nomRefus("a?b.bin","interrogation");
    nomRefus("a*b.bin","étoile");nomRefus("a//b.bin","composant vide");nomRefus("./a.bin","point");
    nomRefus("a/../b.bin","double point");nomRefus("a./b.bin","point final");nomRefus("a /b.bin","espace final");
    nomRefus("CON.txt","CON");nomRefus("CON .txt","CON avec espace");nomRefus("\xC3\xA9.txt","accent");nomRefus("d/com1","com1");nomRefus("lpt9.conf","lpt9");nomRefus("nul","nul");
    nomRefus(std::string(241,'a'),"chemin long");
    auto pDouble=ecrire(temp,"double.zip",zip({{"A.txt",{1}},{"a.txt",{2}}}));
    refuse([&]{ArchiveZip w(pDouble);},"double nom");
    auto pConflict=ecrire(temp,"conflit.zip",zip({{"d",{1}},{"d/f.bin",{2}}}));
    refuse([&]{ArchiveZip w(pConflict);},"fichier et dossier");
    Piece lien{"s.bin",{1}};lien.attributs=0120000u<<16;lien.faitPar=(3u<<8)|20u;
    auto pLien=ecrire(temp,"lien.zip",zip({lien}));
    refuse([&]{ArchiveZip w(pLien);},"lien symbolique");

    auto enteteRefus=[&](std::vector<uint8_t> v,void(*patch)(std::vector<uint8_t>&),const char* qui){
        patch(v);auto chemin=ecrire(temp,"entete.zip",v);
        refuse([&]{ArchiveZip w(chemin);w.extraire(temp/"entete-sortie");},qui);
        fs::remove_all(temp/"entete-sortie");
    };
    auto simple=zip({{"f.bin",a}});
    enteteRefus(simple,[](auto& v){m16(v,eocdAt(v)+10,0xffff);},"ZIP64");
    enteteRefus(simple,[](auto& v){m16(v,eocdAt(v)+4,1);},"multi-disques");
    enteteRefus(simple,[](auto& v){m16(v,eocdAt(v)+8,2);m16(v,eocdAt(v)+10,2);},"nombre exact");
    enteteRefus(simple,[](auto& v){m16(v,eocdAt(v)+8,0);m16(v,eocdAt(v)+10,0);},"zéro entrée");
    enteteRefus(simple,[](auto& v){m16(v,eocdAt(v)+8,20001);m16(v,eocdAt(v)+10,20001);},"trop d'entrées");
    enteteRefus(simple,[](auto& v){m32(v,eocdAt(v)+16,0xfffffff0u);},"CD hors fichier");
    enteteRefus(simple,[](auto& v){m32(v,eocdAt(v)+12,0x7fffffffu);},"CD trop long");
    enteteRefus(simple,[](auto& v){m32(v,cdAt(v,0)+24,0x40000001u);},"entrée > 1 Go");
    auto trois=zip({{"x",{1}},{"y",{2}},{"z",{3}}});
    enteteRefus(trois,[](auto& v){for(size_t i=0;i<3;++i)m32(v,cdAt(v,i)+24,0x40000000u);},"somme > 2 Go");
    auto mauvaisMeth=ecrire(temp,"meth.zip",zip({{"f.bin",a,12}}));
    refuse([&]{ArchiveZip w(mauvaisMeth);},"méthode inconnue");
    auto chiffre=ecrire(temp,"chiffre.zip",zip({{"f.bin",a,0,false,false,true}}));
    refuse([&]{ArchiveZip w(chiffre);},"chiffré");
    enteteRefus(simple,[](auto& v){v[0]=0;},"signature locale");
    enteteRefus(simple,[](auto& v){m16(v,8,8);},"méthode locale");
    enteteRefus(zip({{"abc.bin",a}}),[](auto& v){v[30]='z';},"nom local");
    enteteRefus(simple,[](auto& v){m16(v,6,1);},"chiffrement local");
    enteteRefus(simple,[](auto& v){m32(v,cdAt(v,0)+42,uint32_t(v.size()-5));},"données après CD");
    enteteRefus(simple,[](auto& v){m32(v,cdAt(v,0)+16,0xffffffffu);},"CRC faux");
    enteteRefus(simple,[](auto& v){m32(v,cdAt(v,0)+24,1001);},"taille fausse");

    if(fs::exists("vraie.zip")){
        ArchiveZip vraie("vraie.zip");
        verifier(!vraie.entrees().empty(),"vraie.zip : entrées");
        fs::path sortieVraie=temp/"vraie";
        vraie.extraire(sortieVraie);
        size_t nb=0;
        for(const auto& it:fs::recursive_directory_iterator("source")){
            if(!it.is_regular_file())continue;
            ++nb;
            fs::path rel=fs::relative(it.path(),"source");
            verifier(memeContenu(sortieVraie/rel,lireFichier(it.path())),"vraie.zip : "+rel.string());
        }
        size_t nb2=0;
        for(const auto& it:fs::recursive_directory_iterator(sortieVraie))if(it.is_regular_file())++nb2;
        verifier(nb==nb2,"vraie.zip : nombre de fichiers");
    }

    std::vector<uint8_t> d1(65536),d2(65536),d3(65536);
    for(size_t i=0;i<d1.size();++i){d1[i]=uint8_t(i*7+1);d2[i]=uint8_t(i*13+2);d3[i]=uint8_t(i*17+3);}
    auto altBase=zip({{"a",d1,8},{"b",d2,8},{"c",d3,8}});
    std::vector<std::vector<uint8_t>> attendu{d1,d2,d3};
    std::sort(attendu.begin(),attendu.end());
    std::mt19937_64 rng(987654321ULL);
    fs::path altSortie=temp/"alt";
    for(int i=0;i<3000;++i){
        auto v=altBase;
        v[size_t(rng()%v.size())]^=uint8_t(1+(rng()&254u));
        auto chemin=ecrire(temp,"alt.zip",v);
        fs::remove_all(altSortie);
        try{
            ArchiveZip w(chemin);
            w.extraire(altSortie);
            std::vector<std::vector<uint8_t>> obtenus;
            for(const auto& it:fs::recursive_directory_iterator(altSortie))
                if(it.is_regular_file())obtenus.push_back(lireFichier(it.path()));
            std::sort(obtenus.begin(),obtenus.end());
            verifier(obtenus==attendu,"altération "+std::to_string(i));
        }catch(const std::runtime_error&){}
        catch(...){verifier(false,"altération "+std::to_string(i)+" : exception inattendue");}
    }
    fs::remove_all(temp);
    if(echecs){std::cerr<<echecs<<" échec(s)\n";return 1;}
    std::cout<<"Archive OK : extraction, noms et en-têtes refusés, 3 000 altérations\n";
    return 0;
}
