// Démonstration de l'accueil dans le vrai jeu, avec le vrai rendu, sans
// fenêtre, sans sortie audio ni accès aux préférences du joueur.
//   demo <ressources>                          enchaînements et retour à l'accueil
//   demo <ressources> <dossier> <circuit 0-9> [plans] [pluie 0-1] [moment]
//                                              une image par plan, pour l'œil
//   demo <ressources> <dossier> -1             l'accueil, les feux et l'arrivée
#define main DemarrerBitumeDemo
#include "BITUME.mm"
#undef main

namespace {
struct Essai {
    Jeu& j;
    Texture cible;
    double t=10;
    Essai(Jeu& jeu,int w,int h):j(jeu),cible(jeu.rendu.cible(format,w,h,1)){}
    void image(){
        @autoreleasepool{
            auto c=j.image(cible);[c commit];[c waitUntilCompleted];
            verifier(c.status==MTLCommandBufferStatusCompleted,erreur(c.error));
        }
    }
    // Un balayage de l'écran, dans l'ordre de BITUME.mm.
    void balayage(){
        t+=1./60;
        j.animerAccueil(true,t,t);
        j.miseAJour(false,t);
    }
    double lancer(int circuit){
        j.tournee.reste={circuit};
        j.geste(t);
        while(!j.chargementDemo)balayage();
        const double debut=heure();
        balayage();
        verifier(j.demonstration&&!j.chargementDemo&&j.circuitDemo==circuit,"Démonstration non lancée");
        return 1000*(heure()-debut);
    }
};
// La gomme au sol garde son âge quand l'horloge de l'image compte aussi
// l'attente aux feux : la même trace assombrit autant la chaussée sans feux.
void dater(Jeu& j){
    Essai e(j,960,600);
    auto& r=j.rendu;
    const int w=960,h=600,pas=(w*4+255)&~255;
    Tampon pixels=[r.gpu newBufferWithLength:pas*h options:MTLResourceStorageModeShared];
    verifier(pixels!=nil,"Allocation impossible");
    j.plan=1;j.pluie=0;j.course.temps=60;
    const auto f=orientation(j.piste(),j.course.pilotes[0]);
    auto clarte=[&](int nombre){
        r.traces.nombre=nombre;r.couper();
        @autoreleasepool{
            auto c=j.image(e.cible);auto b=[c blitCommandEncoder];
            [b copyFromTexture:e.cible sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0)
              sourceSize:MTLSizeMake(w,h,1) toBuffer:pixels destinationOffset:0
              destinationBytesPerRow:pas destinationBytesPerImage:pas*h];
            [b endEncoding];[c commit];[c waitUntilCompleted];
            verifier(!c.error,erreur(c.error));
        }
        double somme=0;
        for(int y=0;y<h;++y){
            auto ligne=static_cast<const uint8_t*>(pixels.contents)+y*pas;
            for(int x=0;x<4*w;++x)if(x%4<3)somme+=ligne[x];
        }
        return somme;
    };
    auto noirceur=[&](float age,double feux){
        j.physique.attenteDepart=feux;
        for(int i=0;i<12;++i){
            const V p=f.p+f.a*(2.f+2.f*i)+f.h*.012f;
            r.traces.gomme[size_t(i)]={vec(p,float(j.course.temps)-age),vec(p+f.a*2.f,1),vec(f.d,0),vec(f.d,0)};
        }
        const double sans=clarte(0);
        return sans-clarte(12);
    };
    const double fraiche=noirceur(2,0);
    verifier(fraiche>20000,"Gomme absente de la chaussée");
    for(float age:{2.f,12.f,18.f}){
        const double sans=noirceur(age,0),avec=noirceur(age,6.4);
        std::printf("Gomme de %2.0f s : %.0f sans feux, %.0f après 6,4 s de feux\n",age,sans,avec);
        verifier(std::abs(avec-sans)<.04*fraiche&&(age<8||sans<.9*fraiche),"Gomme effacée à la mauvaise heure");
    }
    r.traces={};
}
void verifierDecor(Jeu& j){
    const auto faces=indicesPlante();
    verifier(faces.size()==180*6&&sommetsCouronne==84*6,"Fût et couronne communs à tous les budgets");
    std::array<bool,180> vues{};
    for(size_t i=0;i<faces.size();i+=6){
        const unsigned q=faces[i]/6;
        verifier(q<vues.size()&&!vues[q],"Chaque face doit être envoyée une fois");
        vues[q]=true;
        verifier((i<sommetsLointains)==(q<6||(q>=36&&q<84&&(q%3!=2||q==83))),
                 "Couronne persistante incomplète");
        verifier((i<sommetsCouronne)==(q<84),"Ordre des fourches incorrect");
        for(unsigned k=0;k<6;k++)verifier(faces[i+k]/6==q,"Indices de face mélangés");
    }
    const V oeil={0,0,0};
    for(float espece:{0.f,.5f,1.f,sapinDeNoel,2.f,3.f,4.f}){
        Plante plantes[3]={{{0,0,148,12},{0,1,.5f,espece}},
                           {{0,0,12,2},{0,1,.5f,espece}},
                           {{0,0,260,24},{0,1,1,espece}}};
        const auto [loin,simples]=repartirPlantes(plantes,3,oeil);
        verifier(loin==0&&simples==(espece==2.f?3u:1u)&&(espece==2.f||plantes[0].p.z==260),
                 "Ne retirer que les faces sans surface");
        for(float taille:{2.f,8.f,12.f,24.f})for(float graine:{0.f,.5f,1.f}){
            const float limite=120.f+std::min(taille,12.f)*10.f+12.f*graine;
            verifier(limite+1.f<=porteeRamure,"Lot lointain trop proche");
            for(int i=0;i<=1800;i++){
                float d=.25f*i;
                Plante a={{0,0,d,taille},{0,1,graine,espece}};
                const auto plage=repartirPlantes(&a,1,oeil);
                verifier(plage.lointaines==size_t(d>=421.f)&&plage.simples==size_t(espece==2.f||d>=limite+1.f),
                         "Conserver les faces jusqu'à la fin du déploiement");
            }
        }
    }
    const auto it=std::find_if(j.circuits.begin(),j.circuits.end(),[](const auto& p){return p.id=="grand-huit";});
    verifier(it!=j.circuits.end(),"Grand Huit absent");
    const auto& c=*it;
    verifier(c.reception-c.envol>18,"Ouverture du Grand Huit absente");
    Pilote p{};
    p.s=(c.envol+c.reception)*.5f;
    const auto vol=orientation(c,p);
    const auto bas=solVoiture(c,p);
    verifier(vol.p.y>bas.p.y+2,"Ombre suspendue dans le vide");
    p.hauteur=bas.p.y-vol.p.y;p.tangage=-.6f;
    verifier(std::abs(orientation(c,p).p.y-solVoiture(c,p).p.y)<.01f,"Ombre au-dessus de la voiture tombée");
    p.hauteur=p.tangage=0;p.s=c.envol-2;
    verifier(simd_length(orientation(c,p).p-solVoiture(c,p).p)<.01f,"Ombre absente de la rampe");

    auto& r=j.rendu;
    r.chargerBati(r.ressourcesDecor/"marseille.bati");
    const auto& b=r.bati;
    ProfilImage profil{};profil.detail=3;
    auto compter=[&](float distance,int mode){
        size_t triangles=0;
        b.afficher([&](V,float,float portee){return portee>=distance;},[&](const LotBati& l,uint32_t){
            if(l.anneau==1||l.anneau==2)return;
            verifier((l.anneau==3)==(distance>240),"Niveau de détail du bâti incorrect");
            if(l.anneau==3)verifier(l.nombre*2==l.sommets*3,"Façade sans ses deux triangles");
            triangles+=l.nombre/3;
        },mode,profil);
        return triangles;
    };
    const auto pres=compter(20,0),loin=compter(300,0);
    verifier(loin>0&&loin<pres&&compter(20,1)==pres,"Niveau de détail du bâti ou des ombres");
    std::printf("Marseille, volumes %zu triangles, façades lointaines %zu\n",pres,loin);
    r.chargerBati(r.ressourcesDecor/(j.piste().id+".bati"));
}
void enchainer(Jeu& j){
    verifierDecor(j);
    for(int i=1;i<12;++i)verifier(std::string(Championnat::pilote(i))==regie::pilotes[i],"Pilotes différents du championnat");
    Essai e(j,960,600);
    e.image();
    // Le délai ne court qu'après le premier affichage, et se relance au geste.
    verifier(j.prefs.image.demo==1,"Démonstration absente des réglages de départ");
    j.attenteDemo={};
    j.animerAccueil(true,500);verifier(!j.demonstration&&!j.chargementDemo,"Départ au premier affichage");
    j.geste(10);j.animerAccueil(true,10.1);verifier(j.compteDemo==5,"Compte à rebours absent");
    e.image();
    j.effleurer(12);j.animerAccueil(true,16.9);verifier(j.compteDemo==1&&!j.chargementDemo,"Souris ignorée");
    // Une souris en mouvement ou une gâchette tenue ne redessine l'accueil qu'au
    // changement du compte.
    j.effleurer(17);j.animerAccueil(true,17);verifier(j.compteDemo==5,"Attente non relancée par la souris");
    j.sale=false;
    for(int i=1;i<60;++i){j.effleurer(17+i/60.);j.animerAccueil(true,17+i/60.);}
    verifier(!j.sale&&j.compteDemo==5,"Accueil redessiné à chaque mouvement de souris");
    for(int i=1;i<60;++i){j.geste(18+i/60.);j.animerAccueil(true,18+i/60.);}
    verifier(!j.sale&&j.compteDemo==5,"Accueil redessiné tant qu'une gâchette est tenue");
    j.prefs.image.demo=0;j.animerAccueil(true,30);j.animerAccueil(true,60);
    verifier(!j.compteDemo&&!j.chargementDemo,"Réglage « Jamais » ignoré");
    j.prefs.image.demo=1;
    // Flocons à l'image, flocons dans les légendes.
    verifier(tombeNeige(2,0)&&tombeNeige(0,3)&&tombeNeige(4,3)&&!tombeNeige(1,3)&&!tombeNeige(3,3)&&!tombeNeige(0,1),"Neige");
    j.prefs.livree=3;
    const int numero=j.numero;
    const auto course=j.course.pilotes[0].s;
    e.t=100;
    for(int circuit:{7,regie::routeSansFin,0}){
        const double ms=e.lancer(circuit);
        verifier(j.physique.feuxAllumes>=0&&j.tourTV.suivie>=0,"Feux de départ absents");
        verifier(j.tourTV.livree==3,"Couleur du joueur absente de la tour");
        e.image();
        unsigned coupes=j.realisateur.coupes;
        std::array<bool,9> cameras{};
        int changements=0;
        for(int k=0;k<60*24;++k){
            e.balayage();
            if(k%90==0||j.realisateur.coupes!=coupes)e.image();
            if(j.realisateur.coupes!=coupes){coupes=j.realisateur.coupes;++changements;}
            cameras[size_t(j.realisateur.courant().camera())]=true;
            if(j.chargementDemo)break;
        }
        verifier(changements>=2&&std::count(cameras.begin(),cameras.end(),true)>=2,"Plans immobiles");
        verifier(j.defilement.temps>12||circuit==regie::routeSansFin,"Course de démonstration arrêtée");
        // Les secondes passées sous les feux datent la pluie et le vent, puis n'augmentent plus.
        verifier(circuit==regie::routeSansFin||(j.physique.attenteDepart>3&&j.physique.attenteDepart<14&&
                 std::abs(j.physique.attenteDepart+j.defilement.temps-double(j.physique.pasEffectues)/120)<.02),
                 "Horloge de l'image");
        verifier(j.course.temps==0&&j.course.pilotes[0].s==course&&j.phase==Phase::Choix&&j.numero==numero,"Sélection du joueur modifiée");
        // Une touche ramène à l'accueil, sans autre effet.
        j.effleurer(e.t);verifier(j.demonstration,"Un mouvement de souris arrête la course");
        verifier(j.geste(e.t)&&!j.demonstration&&!j.chargementDemo,"Retour à l'accueil");
        verifier(!j.geste(e.t)&&j.numeroDecor==numero&&j.rendu.sujet==-1&&j.physique.graine==42,"Accueil non rétabli");
        verifier(circuit!=regie::routeSansFin||j.route.piste().points.empty(),"Route sans fin encore active");
        e.image();
        std::printf("Démonstration %d : %d changements de plan, chargement %.0f ms\n",circuit,changements,ms);
        std::fflush(stdout);
    }
    // Jusqu'au drapeau, puis le circuit suivant, sans geste.
    e.lancer(7);
    j.tournee.reste={6};
    int pas=0;
    while(!j.chargementDemo&&pas<120*400){j.avancerDemo(2);pas+=2;j.chargementDemo=j.realisateur.terminee(j.defilement);}
    verifier(j.chargementDemo&&j.realisateur.annonce().pilote>=0,"Fin de course sans vainqueur");
    e.image();
    e.balayage();
    verifier(j.demonstration&&!j.chargementDemo&&j.circuitDemo==6&&j.defilement.temps<.1,"Circuit suivant non enchaîné");
    std::string legende;
    for(int k=0;k<120*240&&!legende.starts_with("Sous la ");k+=2){j.avancerDemo(2);legende=j.realisateur.legende();}
    verifier(legende.starts_with("Sous la neige · "),"Pluie annoncée sous la neige du Baïkal");
    e.image();
    // Fenêtre cachée : retour à l'accueil, rien ne tourne derrière.
    j.animerAccueil(false,e.t);
    verifier(!j.demonstration&&j.numeroDecor==numero,"Démonstration active fenêtre cachée");
    // Une vraie course garde ses propres réglages.
    j.commencer();
    for(int i=0;i<240;++i)j.pas(true);
    verifier(j.phase==Phase::Piste&&std::abs(j.course.temps-2)<1e-6&&j.course.participants==12&&
             j.physique.difficulte==j.prefs.rivaux&&j.physique.graine==42,"Course du joueur après la démonstration");
    e.image();
    dater(j);
}
// L'accueil et son compte à rebours, le chargement, puis l'arrivée.
void photographierAccueil(Jeu& j,const fs::path& dossier){
    Essai e(j,1920,1080);
    auto prendre=[&](const char* nom){e.image();e.image();capturer(j,e.cible,dossier/nom);};
    j.geste(e.t);
    while(j.compteDemo!=3)e.balayage();
    prendre("accueil-compte.png");
    j.tournee.reste={3};
    while(!j.chargementDemo)e.balayage();
    prendre("accueil-chargement.png");
    e.balayage();
    while(j.physique.feuxAllumes<3)e.balayage();
    prendre("demo-feux.png");
    while(std::string(j.realisateur.annonce().titre)!="Départ")j.avancerDemo(2);
    j.avancerDemo(60);
    prendre("demo-depart.png");
    while(j.realisateur.annonce().pilote<0)j.avancerDemo(2);
    j.avancerDemo(90);
    prendre("demo-arrivee.png");
    j.avancerDemo(5*120);
    prendre("demo-honneur.png");
    j.geste(e.t);
    prendre("accueil-retour.png");
}
void photographier(Jeu& j,const fs::path& dossier,int circuit,int plans){
    Essai e(j,1280,720);
    e.lancer(circuit);
    unsigned coupes=j.realisateur.coupes;
    double prise=.8;
    int n=0;
    for(int k=0;k<60*900&&n<plans&&!j.chargementDemo;++k){
        e.balayage();
        if(j.realisateur.coupes!=coupes){coupes=j.realisateur.coupes;prise=j.realisateur.temps()+.8;}
        if(prise<0||j.realisateur.temps()<prise)continue;
        prise=-1;
        e.image();e.image();
        constexpr const char* noms[]={"tele","cockpit","poursuite","arceau","arriere","sol","peloton"};
        char nom[80];
        std::snprintf(nom,sizeof nom,"c%d-%03d-%05.1f-%s.png",circuit,n++,j.realisateur.temps(),noms[int(j.realisateur.courant().vue)]);
        capturer(j,e.cible,dossier/nom);
    }
    j.geste(e.t);
}
}
int main(int argc,char** argv){
    @autoreleasepool{
        try{
            if(argc!=2&&argc<4)return 2;
            Options o(1,argv);
            o.ressources=argv[1];o.interactif=false;o.muet=true;
            if(argc>=4){
                if(argc>5)o.pluie=std::stof(argv[5]);else o.pluie=0;
                if(argc>6)o.moment=std::stoi(argv[6]);
            }
            Jeu j(o);
            if(argc==2){enchainer(j);std::puts("Démonstration de l'accueil : départ, plans, enchaînement et retour conformes");}
            else{
                fs::create_directories(argv[2]);
                j.cadence.reinitialiser(false);
                const int circuit=std::stoi(argv[3]);
                if(circuit<0)photographierAccueil(j,argv[2]);
                else photographier(j,argv[2],circuit,argc>4?std::stoi(argv[4]):12);
            }
        }catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
    }
    return 0;
}
