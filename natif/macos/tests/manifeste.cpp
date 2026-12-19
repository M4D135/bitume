// Contrôle un fichier versions.txt avec le vrai lecteur du jeu.
#include "../MiseAJour.hpp"
#include <algorithm>
#include <fstream>
#include <iostream>
#include <iterator>
#include <string>
#include <string_view>

int main(int argc,char** argv){
    if(argc!=2){std::cerr<<"Usage : manifeste <fichier>\n";return 2;}
    std::ifstream f(argv[1],std::ios::binary);
    if(!f){std::cerr<<"Lecture impossible : "<<argv[1]<<"\n";return 1;}
    const std::string texte{std::istreambuf_iterator<char>(f),{}};
    const auto lu=bitume::maj::lire(texte);
    if(!lu.liste){std::cerr<<lu.erreur<<"\n";return 1;}
    for(std::string_view p:{"macos","windows","windows-autonome"}){
        const bool ok=std::any_of(lu.liste->archives.begin(),lu.liste->archives.end(),[&](const auto& a){return a.plateforme==p;});
        if(!ok){std::cerr<<"Plateforme absente : "<<p<<"\n";return 1;}
    }
    return 0;
}
