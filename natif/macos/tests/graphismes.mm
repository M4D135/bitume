// Enchaînement réel des profils, des cibles et des commandes sur un seul
// appareil, sans fenêtre, sans sortie audio ni accès aux préférences du joueur.
#define main DemarrerBitumeGraphismes
#include "BITUME.mm"
#undef main

int main(int argc,char** argv){
 @autoreleasepool{
 try{
    if(argc!=2)return 2;
    Options o(1,argv);o.ressources=argv[1];o.interactif=false;
    Jeu j(o);
    auto& r=j.rendu;
    // Une même formule reconstruit les mètres du reflet et du filtre temporel.
    for(float portee:{140.f,510.f,620.f}){
        Vue v{};v.distances.z=portee;v.axe={0,0,1,0};v.haut={0,1,0,1};v.droit={1,0,0,1};
        auto projection=Rendu::Perspective::depuis(v).projection;
        float dernier=1.f;
        for(float metres:{.045f,.2f,2.f,20.f,155.f,portee+32.f}){
            float z=.045f/metres-.045f/(portee+32.f);
            verifier(z>=0&&z<dernier,"Profondeur inversée décroissante");
            verifier(fabsf(.045f/(projection.z+z)-metres)<.0002f,"Reconstruction en mètres");
            dernier=z;
        }
        Champ champ(v);
        champ.limiterHaut(v,400,1000);
        verifier(champ.contient(V{0,2,10},0)&&champ.contient(V{0,3,10},1.1f)&&
                 !champ.contient(V{0,3,10},.1f),"Cimes en bord de reflet");
    }
    Texture cible=r.cible(format,1344,840,1);
    auto dessiner=[&](){
        @autoreleasepool{
            auto c=j.image(cible);[c commit];[c waitUntilCompleted];
            verifier(c.status==MTLCommandBufferStatusCompleted,erreur(c.error));
        }
    };
    auto& p=j.prefs.image;
    // En l'absence de SSR et de TAA, seule la lumière de présentation
    // peut demander la résolution de profondeur de l'accueil.
    p.selectionnerProfil(4);
    p.route=0;p.halo=0;dessiner();
    verifier(!r.profondeurLue,"Accueil sans halo");
    p.halo=1;j.prefs.moment=3;dessiner();
    verifier(!r.profondeurLue,"Accueil de nuit");
    j.prefs.moment=1;p.penombre=0;dessiner();
    verifier(!r.profondeurLue,"Accueil sans ombre");
    p.penombre=3;dessiner();
    verifier(r.profondeurLue&&r.scene&&r.vitrine&&r.echantillons==4,"Contre-jour MSAA");
    p.selectionnerProfil(4);p.aa=3;dessiner();
    verifier(r.historique[0].couleur&&r.historique[0].plan==2,"Accueil humide et temporel");
    p.selectionnerProfil(4);p.demo=1;
    j.geste(10);j.animerAccueil(true,14.999);
    verifier(!j.demonstration,"Démonstration prématurée");
    j.animerAccueil(true,15.01);j.animerAccueil(true,15.1);
    verifier(j.demonstration&&j.defilement.temps>0&&j.defilement.participants==12,"Course automatique");
    dessiner();
    verifier(j.geste(16)&&!j.demonstration&&j.phase==Phase::Choix&&j.course.temps==0,"Retour de démonstration");
    j.animerAccueil(false,44);verifier(!j.demonstration,"Démo masquée");
    j.commencer();
    auto avancer=[&](){j.pas(true);j.pas(true);dessiner();};
    for(int niveau:{0,1,2,3,4}){
        p.selectionnerProfil(niveau);avancer();
        verifier(r.echantillons==(r.profil.aa==2?4:1),"Échantillons incohérents");
    }
    verifier(r.largeur==1344&&r.hauteur==840&&r.echantillons==4&&r.echelle==1&&
        r.profil.penombre==3&&r.profil.route==2&&r.profil.densite==4&&r.profil.glaces==3,
        "Profil Max natif complet");
    p.definition=1;p.aa=3;avancer();avancer();
    verifier(r.hauteur==720&&r.largeur==1152&&r.historique[0].couleur&&r.intermediaire,"Deux historiques temporels");
    p.aa=1;p.definition=4;p.penombre=0;p.route=0;p.glaces=0;p.densite=0;
    avancer();
    verifier(r.echantillons==1&&!r.historique[0].couleur&&!r.glaces[0].gauche,"Sortie TAA et rétroviseurs simples");
    p.selectionnerProfil(4);p.glaces=1;p.aa=3;
    j.joueurs=2;j.plans[1]=0;j.commencer();avancer();
    auto premier=r.glaces[0].temps;
    verifier(r.glaces[0].gauche&&r.glaces[1].gauche&&r.glaces[0].gauche!=r.glaces[1].gauche,
        "Deux paires de glaces");
    verifier(r.historique[0].couleur!=r.historique[1].couleur,"Historique par joueur");
    avancer();verifier(r.glaces[0].temps==premier&&r.glaces[1].temps==premier,"Conservation à 15 Hz");
    for(int i=0;i<4;i++)avancer();
    verifier(r.glaces[0].temps>premier&&r.glaces[1].temps>premier,"Actualisation à 15 Hz");
    j.prefs.vertical=1;avancer();
    verifier(j.ecrans[0].width==672&&j.ecrans[1].height==840,"Partage vertical");
    j.joueurs=1;j.commencer();p.selectionnerProfil(4);
    j.prefs.materiaux=1;p.source=0;p.couches[43]={1024,120,-1,2,1};
    avancer();
    Vue v{};r.parametrer(v,false);
    verifier(r.grainMateriau.width==1024&&v.matieres[43].w==0&&v.matieres[0].w==1,"Plafonds indépendants");
    for(Texture t:{r.bruit,r.foret,r.grainMateriau}){
        verifier(t.storageMode==MTLStorageModePrivate&&t.mipmapLevelCount>1&&t.usage==MTLTextureUsageShaderRead,
                 "Atlas privés en lecture seule avec mipmaps");
    }
    p.source=64;avancer();verifier(r.grainMateriau.width==64,"Source explicite");
    p.source=8192;p.budget=128;
    verifier(p.tailleSource(1024,4ull<<30,2048)==4096,"Plafond de mémoire");
    p.budget=-1;
    verifier(p.tailleSource(1024,4ull<<30,2048)==8192,"Budget libre");
    p.source=0;
    for(int i=0;i<=4;i++){
        p.filtre=i;avancer();
        verifier(r.anisotropie==i&&r.filtres[i]&&r.repetition[i],"Filtre GPU");
    }
    j.mode=Infini;j.commencer();j.touche(100,true);j.touche(100,true);
    verifier(j.prefs.stationRadio==1,"F8 n'avance qu'une fois");
    j.touche(100,false);j.pause();j.touche(100,true);
    verifier(j.prefs.stationRadio==2,"Radio de la Route en pause");
    puts("Démo isolée, Max natif, cinq profils, AA, glaces, textures, anisotropie, radio validés");
    return 0;
 }catch(const std::exception& e){fprintf(stderr,"%s\n",e.what());return 1;}
 }
}
