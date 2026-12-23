// Enchaînement réel des profils, des cibles et des commandes sur un seul
// appareil, sans fenêtre, sans sortie audio ni accès aux préférences du joueur.
#define main DemarrerBitumeGraphismes
#include "BITUME.mm"
#undef main

// Sonder le vrai shader livré. Les deux canaux rendent le même point sur
// une carte libre (1) et une carte occultée (0). Leur écart mesure le
// contraste de l’ombre sans reproduire la formule du fondu côté CPU.
static void verifierFonduOmbres(Rendu& r,const fs::path& dossier){
    NSError* erreurMetal=nil;
    NSString* source=[NSString stringWithContentsOfFile:@((dossier/"Piste.metal").c_str())
                          encoding:NSUTF8StringEncoding error:&erreurMetal];
    verifier(source!=nil,erreur(erreurMetal));
    NSString* sonde=[NSString stringWithUTF8String:R"metal(
fragment float2 sondeOmbres(float4 pos [[position]],constant Vue* vues [[buffer(0)]],
                            depth2d<float> libre [[texture(0)]],depth2d<float> opaque [[texture(1)]]){
    uint ligne=uint(pos.y);
    constant Vue& v=vues[ligne/4u];
    if(ligne%4u==3u){
        // Un quart de tour de la couronne à position fixe puis une
        // mesure hors carte pour vérifier le retour à l'éclairage lointain.
        float angle=min(1.f,floor(pos.x)/300.f)*1.57079633f;
        float2 diffusion=diffusionRamure(float2(cos(angle),sin(angle)),.4f,.5f,v);
        float3 p=float3(pos.x>=310.f?110.f:0.f,0,0);
        return float2(eclat(p,v,libre,.0012f,diffusion),eclat(p,v,opaque,.0012f,diffusion));
    }
    float3 axe=ligne%4u==0u?float3(1,0,0):ligne%4u==1u?float3(0,v.soleil.z,-v.soleil.y):v.soleil.xyz;
    float3 p=axe*(floor(pos.x)-160.f);
    return float2(eclat(p,v,libre),eclat(p,v,opaque));
}
)metal"];
    auto lib=[r.gpu newLibraryWithSource:[source stringByAppendingString:sonde] options:nil error:&erreurMetal];
    verifier(lib!=nil,erreur(erreurMetal));
    auto desc=[MTLRenderPipelineDescriptor new];
    desc.vertexFunction=[lib newFunctionWithName:@"fond"];
    desc.fragmentFunction=[lib newFunctionWithName:@"sondeOmbres"];
    desc.colorAttachments[0].pixelFormat=MTLPixelFormatRG32Float;
    auto programme=[r.gpu newRenderPipelineStateWithDescriptor:desc error:&erreurMetal];
    verifier(programme!=nil,erreur(erreurMetal));

    struct Cas {float niveau,hauteur,biome,fond;bool partage;};
    constexpr Cas cas[]={{0,0,0,1,false},{1,0,0,.12f,false},{2,0,0,.12f,true},
                          {3,0,0,.12f,false},{3,.8f,0,.31f,true},{3,0,1,.32f,false},{3,0,2,.32f,false}};
    std::vector<Vue> vues;
    for(auto c:cas){
        Vue v{};
        v.effets.x=c.niveau;v.cimes.w=c.biome;
        v.soleil={0,c.hauteur,sqrtf(1.f-c.hauteur*c.hauteur),0};
        // Une autre voiture a centré sa carte 12 m à droite de la nôtre.
        float demi=c.partage?85.f:68.f;
        v.centre={c.partage?12.f:0.f,0,0,c.partage?1.25f:0.f};
        v.ombreX={1.f/demi,0,0,v.centre.x/68.f};
        v.ombreY={0,v.soleil.z/demi,-v.soleil.y/demi,0};
        vues.push_back(v);
    }
    constexpr int largeur=320,lignes=4*int(std::size(cas)),pas=largeur*int(sizeof(simd_float2));
    auto valeurs=[r.gpu newBufferWithLength:pas*lignes options:MTLResourceStorageModeShared];
    verifier(valeurs!=nil,"Lecture du fondu des ombres");
    auto cmd=[r.file commandBuffer];
    auto carte=[&](double z){
        Texture t=r.cible(profondeur,64,64,1);
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        d.depthAttachment.texture=t;d.depthAttachment.clearDepth=z;
        d.depthAttachment.loadAction=MTLLoadActionClear;d.depthAttachment.storeAction=MTLStoreActionStore;
        [[cmd renderCommandEncoderWithDescriptor:d] endEncoding];
        return t;
    };
    Texture libre=carte(1),opaque=carte(0),sortie=r.cible(MTLPixelFormatRG32Float,largeur,lignes,1);
    auto passe=[MTLRenderPassDescriptor renderPassDescriptor];
    passe.colorAttachments[0].texture=sortie;passe.colorAttachments[0].storeAction=MTLStoreActionStore;
    auto enc=[cmd renderCommandEncoderWithDescriptor:passe];
    [enc setRenderPipelineState:programme];
    [enc setFragmentBuffer:r.charger(vues) offset:0 atIndex:0];
    [enc setFragmentTexture:libre atIndex:0];[enc setFragmentTexture:opaque atIndex:1];
    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
    [enc endEncoding];
    auto copie=[cmd blitCommandEncoder];
    [copie copyFromTexture:sortie sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0)
             sourceSize:MTLSizeMake(largeur,lignes,1) toBuffer:valeurs destinationOffset:0
             destinationBytesPerRow:pas destinationBytesPerImage:pas*lignes];
    [copie endEncoding];[cmd commit];[cmd waitUntilCompleted];
    verifier(cmd.status==MTLCommandBufferStatusCompleted,erreur(cmd.error));
    auto pixels=static_cast<const simd_float2*>(valeurs.contents);
    for(int y=0;y<lignes;y++)for(int sens:{-1,1}){
        auto c=cas[y/4];
        float contraste=c.niveau?1.f:0.f;
        if(y%4==3){
            if(sens<0)continue;
            for(int i=0;i<largeur;i++){
                auto p=pixels[y*largeur+i];
                float ecart=p.x-p.y;
                bool ok=ecart>=-.0001f&&ecart<=contraste+.0001f;
                if(i>=310||!c.niveau)
                    ok&=fabsf(p.x-c.fond)<.001f&&fabsf(p.y-c.fond)<.001f;
                else{
                    ok&=contraste-ecart<.04f;
                    if(i==0||c.hauteur>.7f)ok&=fabsf(ecart-1)<.001f;
                    if(i==300&&c.hauteur==0)ok&=ecart<.08f&&p.y>.25f&&p.x<.42f;
                }
                verifier(ok,"Contraste des ombres dans les arbres en lumière rasante");
                contraste=ecart;
            }
            continue;
        }
        for(int d=0;d<160;d++){
            auto p=pixels[y*largeur+160+sens*d];
            float ecart=p.x-p.y;
            bool ok=ecart>=-.0001f&&ecart<=contraste+.0001f&&contraste-ecart<.055f;
            if(d<=32)ok&=fabsf(p.x-1)<.001f&&fabsf(p.y-(c.niveau?0.f:1.f))<.001f;
            if(d>=(y%4==2?102:67)||!c.niveau)
                ok&=fabsf(p.x-c.fond)<.001f&&fabsf(p.y-c.fond)<.001f;
            if(!ok)verifier(false,"Fondu des ombres, cas "+std::to_string(y/4)+", axe "+
                std::to_string(y%4)+", position "+std::to_string(sens*d)+" m, libre "+
                std::to_string(p.x)+", occulté "+std::to_string(p.y));
            contraste=ecart;
        }
    }
}

// Contrôler les couches de la texture privée réellement lue par les passes.
// Un niveau de 64 pixels suffit pour comparer les silhouettes et leurs vides.
static void verifierForet(Rendu& r,NSUInteger cote){
    Texture t=r.foret;
    NSUInteger niveau=0;
    for(NSUInteger n=cote;n>64;n/=2)++niveau;
    verifier(t.textureType==MTLTextureType2DArray&&t.pixelFormat==MTLPixelFormatRGBA8Unorm&&
             t.arrayLength==4&&t.width==cote&&t.height==cote&&t.mipmapLevelCount==niveau+7,
             "Quatre détourages RGBA8 avec une pyramide complète");
    constexpr NSUInteger pixels=64*64,octets=pixels*4;
    auto tampon=[r.gpu newBufferWithLength:4*octets options:MTLResourceStorageModeShared];
    verifier(tampon!=nil,"Lecture des détourages");
    auto cmd=[r.file commandBuffer];
    auto copie=[cmd blitCommandEncoder];
    for(NSUInteger k=0;k<4;++k)
        [copie copyFromTexture:t sourceSlice:k sourceLevel:niveau sourceOrigin:MTLOriginMake(0,0,0)
             sourceSize:MTLSizeMake(64,64,1) toBuffer:tampon destinationOffset:k*octets
             destinationBytesPerRow:64*4 destinationBytesPerImage:octets];
    [copie endEncoding];[cmd commit];[cmd waitUntilCompleted];
    verifier(cmd.status==MTLCommandBufferStatusCompleted,erreur(cmd.error));
    const auto* rgba=static_cast<const uint8_t*>(tampon.contents);
    for(NSUInteger k=0;k<4;++k){
        auto alpha=[&](NSUInteger couche,NSUInteger i){return rgba[couche*octets+4*i+3];};
        bool vide=false,plein=false;
        for(NSUInteger i=0;i<pixels;++i){
            vide|=alpha(k,i)<16;plein|=alpha(k,i)>128;
        }
        verifier(vide&&plein,"Détourage vide ou sans transparence");
        for(NSUInteger autre=0;autre<k;++autre){
            NSUInteger i=0;
            while(i<pixels&&alpha(k,i)==alpha(autre,i))++i;
            verifier(i<pixels,"Silhouettes d’arbres identiques");
        }
    }
}

int main(int argc,char** argv){
 @autoreleasepool{
 try{
    if(argc!=2)return 2;
    Options o(1,argv);o.ressources=argv[1];o.interactif=false;
    Jeu j(o);
    auto& r=j.rendu;
    verifierFonduOmbres(r,o.ressources);
    {
        const Cadre depart={{0,0,0},{0,0,1},{0,1,0},{1,0,0}};
        const Cadre virage={{0,0,0},{-1,0,0},{0,1,0},{0,0,1}};
        verifier(fabsf(r.camera(depart,0,0,0,0).oeil.y-.779f)<.00005f,
                 "Caméra au milieu de la visière de la monoplace");
        int initial=r.moment;
        for(int moment=0;moment<=4;++moment){
            r.moment=moment;
            auto soleil=r.camera(depart,10.f,0.f,0,0.f).soleil;
            verifier(simd_equal(soleil,r.camera(virage,10.f,0.f,0,0.f).soleil),
                     "Direction du soleil indépendante du cap de la voiture");
        }
        r.moment=initial;
    }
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
    p.selectionnerProfil(4);p.demo=1;j.tournee.reste={0};
    j.geste(10);j.animerAccueil(true,14.999);
    verifier(!j.demonstration,"Démonstration prématurée");
    // Annoncée sur une image, chargée avant la suivante. Le chrono attend le vert.
    j.animerAccueil(true,15.01);
    verifier(j.chargementDemo&&!j.demonstration,"Démonstration non annoncée");
    j.animerAccueil(true,15.1);
    verifier(j.demonstration&&j.circuitDemo==0&&j.defilement.participants==12&&j.realisateur.temps()>0&&
             j.physique.feuxAllumes>=0,"Course automatique");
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
    verifier(!r.ordreArbres.empty()&&std::is_sorted(r.ordreArbres.begin(),r.ordreArbres.end())&&
             std::is_sorted(r.ordrePlantes.begin(),r.ordrePlantes.end()),"Tri des arbres et ombres du circuit");
    p.definition=1;p.aa=3;avancer();avancer();
    verifier(r.hauteur==720&&r.largeur==1152&&r.historique[0].couleur&&r.intermediaire,"Deux historiques temporels");
    p.aa=1;p.definition=4;p.penombre=0;p.route=0;p.glaces=0;p.densite=0;
    avancer();
    verifier(r.echantillons==1&&!r.historique[0].couleur&&!r.glaces[0].gauche,"Sortie TAA et rétroviseurs simples");
    constexpr NSUInteger w=1344;
    auto lireBande=[&](id<MTLBuffer> pixels,NSUInteger position,NSUInteger y,NSUInteger h){
        const NSUInteger octets=w*h*4;
        auto cmd=j.image(cible);
        auto copie=[cmd blitCommandEncoder];
        [copie copyFromTexture:cible sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,y,0)
            sourceSize:MTLSizeMake(w,h,1) toBuffer:pixels destinationOffset:position
            destinationBytesPerRow:w*4 destinationBytesPerImage:octets];
        [copie endEncoding];[cmd commit];[cmd waitUntilCompleted];
        verifier(cmd.status==MTLCommandBufferStatusCompleted,erreur(cmd.error));
    };
    {
        // Même instant de course, sans ombres, reflet, TAA ni instruments.
        // À 58° en 1344 × 840, le sommet du pneu avant passe de la ligne
        // 448 à la ligne 402 en compression. Isoler la bande qu'il découvre
        // ou recouvre, au-dessus des bras, pour tester aussi le sens du mouvement.
        constexpr NSUInteger h=48,octets=w*h*4;
        auto pixels=[r.gpu newBufferWithLength:3*octets options:MTLResourceStorageModeShared];
        verifier(pixels!=nil,"Lecture du débattement en cockpit");
        const int plan=j.plan,champ=j.prefs.champ,info=j.prefs.info;
        const float pluie=j.pluie;
        auto& roues=j.course.pilotes[0].debattement;
        const auto initial=roues;
        j.plan=0;j.prefs.champ=58;j.prefs.info=0;j.pluie=0;
        for(NSUInteger i=0;i<3;i++){
            roues={};
            if(i)roues[i-1]=.075f; // AVG seule, puis AVD seule
            lireBande(pixels,i*octets,392,h);
        }
        roues=initial;
        j.plan=plan;j.prefs.champ=champ;j.prefs.info=info;j.pluie=pluie;
        const auto* base=static_cast<const uint8_t*>(pixels.contents);
        for(NSUInteger roue=0;roue<2;roue++){
            const auto* image=base+(roue+1)*octets;
            size_t ecarts[2]{};
            for(NSUInteger y=0;y<h;y++)for(NSUInteger x=0;x<w;x++){
                const auto k=4*(y*w+x);
                for(NSUInteger c=0;c<3;c++)if(std::abs(int(base[k+c])-int(image[k+c]))>12){
                    ++ecarts[x>=w/2];break;
                }
            }
            verifier(ecarts[roue]>300&&ecarts[1-roue]<30,
                     roue?"Compression avant droite absente ou couplée":"Compression avant gauche absente ou couplée");
        }
    }
    {
        // Même instant, quatre jets au maximum. Le pilote ne doit pas voir
        // ses propres flammes traverser le siège en vue intérieure.
        constexpr NSUInteger h=420,octets=w*h*4;
        auto pixels=[r.gpu newBufferWithLength:2*octets options:MTLResourceStorageModeShared];
        verifier(pixels!=nil,"Lecture des échappements");
        const int plan=j.plan,info=j.prefs.info;
        const float pluie=j.pluie;
        auto& pots=j.course.pilotes[0].echappement;
        const auto initial=pots;
        j.prefs.info=0;j.pluie=0;
        for(int vue:{1,0}){
            j.plan=vue;
            pots={};
            lireBande(pixels,0,420,h);
            pots.sorties.fill(Flamme{.96f,.58f,.24f,.94f,.78f,.016f,0,0});
            lireBande(pixels,octets,420,h);
            const auto* base=static_cast<const uint8_t*>(pixels.contents);
            size_t jets[2]{};
            for(NSUInteger i=0;i<w*h;i++){
                const auto k=4*i+2; // rouge du BGRA
                if(int(base[octets+k])-int(base[k])>32)++jets[i%w>=w/2];
            }
            verifier(vue?(jets[0]>25&&jets[1]>25):(jets[0]+jets[1]<10),
                     vue?"Flammes absentes en poursuite":"Flammes du pilote visibles en cockpit");
        }
        pots=initial;
        j.plan=plan;j.prefs.info=info;j.pluie=pluie;
    }
    {
        // Un poursuivant voit le feu du rival, même sous la pluie. Changer
        // le frein du poursuivant seul doit laisser le rival éteint.
        const auto initial=j.course;
        const int plan=j.plan,info=j.prefs.info,champ=j.prefs.champ;
        const float pluie=j.pluie;
        j.plan=0;j.prefs.info=0;j.prefs.champ=45;j.course.participants=2;
        auto& nous=j.course.pilotes[0];auto& rival=j.course.pilotes[1];
        nous.s=1150;nous.d=nous.lacet=0;nous.echappement={};
        rival=nous;rival.s+=7.3f;
        constexpr NSUInteger h=420,octets=w*h*4;
        auto pixels=[r.gpu newBufferWithLength:3*octets options:MTLResourceStorageModeShared];
        verifier(pixels!=nil,"Lecture du feu stop");
        for(float eau:{0.f,1.f}){
            j.pluie=eau;
            for(NSUInteger i=0;i<3;i++){
                nous.feuStop=i==2;rival.feuStop=i==1;
                lireBande(pixels,i*octets,350,h);
            }
            const auto* base=static_cast<const uint8_t*>(pixels.contents);
            size_t allumes=0,restes=0;
            for(NSUInteger i=0;i<w*h;i++){
                const auto k=4*i+2;
                if(int(base[octets+k])-int(base[k])>60&&base[octets+k]>190)++allumes;
                if(std::abs(int(base[2*octets+k])-int(base[k]))>60)++restes;
            }
            verifier(allumes>60&&allumes<1500&&restes<5,"Allumage ou extinction du feu stop du rival");
        }
        j.course=initial;j.plan=plan;j.prefs.info=info;j.prefs.champ=champ;j.pluie=pluie;
    }
    {
        // Visière du pilote, réglage à 100 % contre réglage à zéro. Le soleil bas voile la route quand on lui fait
        // face, sans l'effacer ; la neige se colle. Rien dos au soleil, ni la nuit, ni en changeant de caméra.
        const auto initial=j.course;const auto prefs=j.prefs;
        const int plan=j.plan;const float pluie=j.pluie;
        j.prefs.info=0;j.prefs.champ=58;j.course.participants=1;
        auto& nous=j.course.pilotes[0];
        constexpr NSUInteger h=420,octets=w*h*4;
        auto pixels=[r.gpu newBufferWithLength:2*octets options:MTLResourceStorageModeShared];
        verifier(pixels!=nil,"Lecture de la visière");
        struct Gene {double ecart,part,contraste;};
        auto gene=[&](int camera,int moment,int saison,float meteo,float lacet){
            j.plan=camera;j.prefs.moment=moment;j.prefs.saison=saison;j.pluie=meteo;
            nous.s=0;nous.d=0;nous.lacet=lacet;nous.vitesse=55;nous.echappement={};
            for(int i=0;i<2;i++){j.prefs.gouttes=100*i;lireBande(pixels,NSUInteger(i)*octets,0,h);}
            const auto* q=static_cast<const uint8_t*>(pixels.contents);
            double somme=0,change=0,m[2]={},c[2]={};size_t n=0;
            // Moitié basse de la bande : la route au loin et l'horizon, au milieu de l'image.
            for(NSUInteger y=h/2;y<h;y++)for(NSUInteger x=w/4;x<3*w/4;x++){
                const NSUInteger k=4*(y*w+x)+1;const double u=q[k],b=q[octets+k];
                somme+=std::abs(b-u);change+=std::abs(b-u)>6;m[0]+=u;m[1]+=b;c[0]+=u*u;c[1]+=b*b;++n;
            }
            const double t=double(n);
            auto ecartType=[&](int i){return std::sqrt(std::max(0.,c[i]/t-m[i]*m[i]/(t*t)));};
            return Gene{somme/t,change/t,ecartType(1)/std::max(1e-6,ecartType(0))};
        };
        constexpr float demiTour=3.14159265f;
        const Gene soir=gene(0,1,1,0,0),aube=gene(0,0,1,0,0),dos=gene(0,1,1,0,demiTour),nuit=gene(0,3,1,0,0),
            dehors=gene(1,1,1,0,0),neige=gene(0,2,3,1,0),jour=gene(0,2,1,0,0);
        std::printf("Visière : crépuscule %.1f (contraste %.2f), aube %.1f, plein jour %.1f, neige %.1f sur %.0f %% de l'image\n",
            soir.ecart,soir.contraste,aube.ecart,jour.ecart,neige.ecart,100*neige.part);
        verifier(soir.ecart>8&&soir.contraste<.87,"Le soleil bas de face doit gêner");
        verifier(soir.contraste>.45,"La route doit rester lisible face au soleil");
        verifier(aube.ecart>.2&&jour.ecart>.2&&jour.ecart<.6*soir.ecart,"Aube ou plein jour d'été mal dosés");
        verifier(dos.ecart==0&&nuit.ecart==0&&dehors.ecart==0,"Voile sans soleil de face, ou hors du casque");
        verifier(neige.part>.02&&neige.part<.45,"Neige sur la visière");
        j.course=initial;j.prefs=prefs;j.plan=plan;j.pluie=pluie;
    }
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
    for(int niveau:{0,1,2}){
        j.prefs.vegetation=niveau;avancer();
        verifierForet(r,512u<<niveau);
    }
    Texture foret=r.foret;
    p.source=64;avancer();verifier(r.grainMateriau.width==64&&r.foret==foret,"Grain indépendant du feuillage");
    p.source=8192;p.budget=128;
    verifier(p.tailleSource(1024,4ull<<30,2048)==2048,"Budget de 128 Mio avec quatre couches de feuillage");
    p.budget=256;
    verifier(p.tailleSource(1024,4ull<<30,2048)==4096,"Budget de 256 Mio avec quatre couches de feuillage");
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
