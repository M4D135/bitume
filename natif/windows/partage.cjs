// Extrait les parties C++ du moteur natif. On partage les transformations de
// caméra, les articulations et budgets de faune et le décodage des circuits.
// Les appels Objective-C ne sont jamais compilés pour Windows.
const fs=require('node:fs'),path=require('node:path');
const sortie=path.resolve(process.argv[2]);
fs.mkdirSync(sortie,{recursive:true});
function lire(n){return fs.readFileSync(path.join(__dirname,'../macos',n+'.hpp'),'utf8').replaceAll('\r','');}
function entre(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
 if(i<0||j<0)throw Error('En-tête Mac à raccorder entre '+a+' et '+b);
 return s.slice(i,j);
}
function remplacer(s,a,b,t){return s.replace(entre(s,a,b),t);}
const r=lire('Rendu'),d=lire('Decor'),c=lire('Composition');
let faune=entre(lire('Faune'),'struct InstanceDecor','    template<typename Visible> void afficher(');
faune=remplacer(faune,'        NSError* e=nil;', '        verifier(brut.length','        Archive brut(nom);\n');
faune=faune.replace('template<typename Visible> unsigned insectes(id<MTLRenderCommandEncoder> enc,','template<typename Visible,typename Emettre> unsigned insectes(Emettre emettre,');
faune=remplacer(faune,'            [enc setVertexBytes:poses.', '            n=0;', '            emettre(maille,poses.data(),n);\n');
faune=remplacer(faune,'            if(!total){\n                const uint32_t programme=8;', '            const float angle=temps','');
let decor=entre(d,'struct Tuile','    template<typename Visible> void afficher(');
decor=remplacer(decor,'    id<MTLBuffer>', '    std::vector<Tuile>',`
    std::vector<Faune::Sommet> sommets;
    std::vector<uint32_t> indices;
    std::vector<InstanceDecor> poses;
    std::array<std::vector<uint32_t>,4> palettes;
    size_t pasPalette=0;
`);
decor=remplacer(decor,'    void charger(id<MTLDevice>', '            verifier(brut.length',`    void charger(const fs::path& nom,uint32_t indicesCommuns=0){
        {
            Archive brut(nom);
`);
decor=remplacer(decor,'            auto creer=', '            auto positions=', '');
decor=remplacer(decor,'            // Le contrôle CPU', '            nombreIndices=h.indices;', '');
decor=decor.replace('lire(lots,h.tuiles);','lire(sommets,h.sommets);lire(indices,h.indices);lire(lots,h.tuiles);');
decor=remplacer(decor,'            if(gpu&&!objets.empty())', '            lire(abords.abris',`            poses.reserve(objets.size());
            for(auto& o:objets)poses.push_back(instance(o));
`);
decor=decor.replace('palettes=nil;','');
decor=remplacer(decor,'                auto f=[NSData', '                pasPalette=sizeof', '                Archive tons(couleurs);\n');
decor=decor.replace('for(uint32_t i=0;i<h.bandes;++i)for(int j=0;j<4;++j){',`palettes[saison].resize(h.sommets);
                    std::memcpy(palettes[saison].data(),debut,pasPalette);
                    for(uint32_t i=0;i<h.bandes;++i)for(int j=0;j<4;++j){`);
decor=remplacer(decor,'                if(gpu){','            }\n        }\n    }','');
const code=`#pragma once
#include "Monde.hpp"
#include "Pilotage.hpp"
#include "Definition.hpp"
#include "Canopee.hpp"
#include "Inflate.hpp"
#include "Bati.hpp"
#include <cstring>
namespace bitume {
// Tables du décor, de la faune et des saisons : mêmes octets compressés
// que dans l'application macOS, décompressés à la lecture.
struct Archive {
    std::vector<uint8_t> contenu;
    const uint8_t* bytes;
    size_t length;
    explicit Archive(const fs::path& nom):contenu(ouvrir(nom)),bytes(contenu.data()),length(contenu.size()){}
    // Nommer le fichier : un exécutable récent sur des ressources anciennes
    // échoue ici, et « table invalide » seul n'aiderait personne.
    static std::vector<uint8_t> ouvrir(const fs::path& nom){
        const auto brut=flux<uint8_t>(nom);
        try{return Inflate::decompresser(brut);}
        catch(const std::exception& e){
            throw std::runtime_error(nom.filename().string()+" : "+e.what()+
                ". Ressources d’un paquet antérieur ? Les refaire avec ressources.cjs.");
        }
    }
};
${faune}
};
${decor}
    template<class Visible,class Dessin>
    void afficher(Visible visible,Dessin dessiner,bool ombres,bool reflet,const ProfilImage& profil,V oeil,float focale) const{
${entre(d,'        const int detail=','        if(profil.faune)')}
    }
};
${entre(r,'struct Vue {','struct Modele {').replaceAll('NSUInteger','size_t')}
${entre(r,'inline Cadre orientation', 'inline std::string erreur(')}
struct Projection {
    int largeur=0,hauteur=0,saison=2,moment=1,vent=0,anisotropie=4,gouttes=100,materiaux=2;
    float fov=58,secousses=1,orbite=0;
    PosteCamera poste;
    int sujet=-1;
    bool partageOmbre=false;
    V soleil{},matin{};
    V4 teinteSol{},teinteArbre{};
    int resolutionOmbre=4096,resolutionMatiere=1024;
    unsigned numeroImage=0;
    ProfilImage profil;
    Definition image;
${entre(r,'    Vue camera(', '    void dessiner(Commande').replace('ombre.width','resolutionOmbre')}
${entre(c,'    void parametrer(', '    void panneauxHUD(').replace('grainMateriau.width','resolutionMatiere')}
};
}
`;
if(/MTL|\[enc |NSError|@autoreleasepool|#import/.test(code))throw Error('Appel Metal non portable');
fs.writeFileSync(path.join(sortie,'Commun.hpp'),code);

// Les poses du fantôme et la bande de reprise sont communes. Seul le
// stockage des records change, car NSUserDefaults n'existe pas sur Windows.
const reprise=remplacer(lire('Reprise'),'    void charger(NSString* cle){',
    '    void noter(const Course& c,bool passage,bool meilleur){','');
if(/NSData|NSString|NSUserDefaults|#import/.test(reprise))throw Error('Stockage Mac dans Reprise');
fs.writeFileSync(path.join(sortie,'RepriseWin.hpp'),reprise);
