// Windows uniquement, depuis natif/windows avec les mêmes -I et -D que tests/interface.cpp
// Ajouter -ldwrite et -lole32, retirer -municode.
#include "interface/Peintre.hpp"
#include <cassert>
#include <cstdio>
int main(){
    using namespace bitume::ui;
    Typographie police;
    auto stable=police.preparer("POSITION",12,true).ligne;
    assert(stable.Get()!=police.preparer("POSITION",12,false).ligne.Get());
    assert(stable.Get()!=police.preparer("POSITION",11,true).ligne.Get());
    auto vieux=police.preparer("Ancienne ligne",12,false).ligne;
    for(int i=0;i<14700;i++){
        assert(stable.Get()==police.preparer("POSITION",12,true).ligne.Get());
        auto& e=police.preparer(fmt("%d:%02d,%02d",i/6000,i/100%60,i%100),26,true);
        assert(e.ligne && e.largeur>0 && e.base>0);
        assert(police.inscriptions.size()<=512);
        assert(police.inscriptions.size()==police.ordre.size());
    }
    assert(police.inscriptions.size()==512);
    assert(vieux.Get()!=police.preparer("Ancienne ligne",12,false).ligne.Get());
    assert(stable.Get()==police.preparer("POSITION",12,true).ligne.Get());
    for(const auto& [cle,e]:police.inscriptions)assert(cle==*e.place);
    std::puts("DirectWrite, 14700 chronos, 512 compositions, titre conserve.");
}
