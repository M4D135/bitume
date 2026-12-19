// Membres de Rendu. Les cibles de travail sont réutilisées dans l'ordre de la
// file Metal. Un historique distinct par joueur évite les échanges de vues.
    struct Perspective {
        V4 oeil,axe,droit,haut,projection;
        static Perspective depuis(const Vue& v){
            return {v.oeil,v.axe,v.droit,v.haut,{v.decalage.x,v.decalage.y,
                .045f/(v.distances.z+32.f),0}};
        }
    };
    struct Historique {
        Texture couleur=nil;
        Perspective vue{};
        float temps=-1;
        int plan=-1;
    };
    std::array<Historique,4> historique{};
    Texture scene,profondeurLue,intermediaire;
    Programme composite,vitrine,panneaux,copie;
    unsigned numeroImage=0;
    int echantillons=0,gouttes=100;
    ProfilImage profil;
    Definition image;
    float echelle=1.f;
    struct Retroviseurs {Texture gauche=nil,droite=nil;float temps=-1;};
    std::array<Retroviseurs,4> glaces{};
    int compteurAdaptation=0;
    std::shared_ptr<std::atomic<float>> cout=std::make_shared<std::atomic<float>>(0);
    int profilMachine()const{
        auto memoire=gpu.recommendedMaxWorkingSetSize;
        if(memoire<(2ull<<30))return 0;
        if(memoire<(5ull<<30))return 1;
        if(memoire<(12ull<<30)||![gpu supportsFamily:MTLGPUFamilyApple9])return 3;
        return 4;
    }
    void debutImage(Commande commande,const Definition& choix){
        ombrePrete=false;++numeroImage;
        const auto p=choix.resoudre(profilMachine());
        if(!p.allegement){
            echelle=1;compteurAdaptation=0;cout->store(0);
            return;
        }
        // L'adaptation de la définition est exclusivement sur demande.
        // Le bloc ne capture aucun pointeur vers le jeu ou le moteur.
        auto dernier=cout;
        [commande addCompletedHandler:^(id<MTLCommandBuffer> c){
            double dt=c.GPUEndTime-c.GPUStartTime;
            if(dt>0)dernier->store(float(dt));
        }];
        if(++compteurAdaptation<30)return;
        compteurAdaptation=0;
        float t=dernier->load();
        float cible=1.f/(p.cadence==2?120:p.cadence==4?30:60);
        if(t>cible*1.04f)echelle=std::max(.625f,echelle-.0625f);
        if(t>0&&t<cible*.74f)echelle=std::min(1.f,echelle+.0625f);
    }
    void regler(const Definition& choix,int intensite){
        auto p=choix.resoudre(profilMachine());
        if(p.glaces!=profil.glaces)glaces={};
        if(p.aa!=profil.aa||p.definition!=profil.definition||p.route!=profil.route)historique={};
        profil=p;image=choix;gouttes=intensite;
        programmes(p.aa==2?4:1);
    }
    void parametrer(Vue& v,bool temporel){
        v.effets={float(profil.penombre),float(profil.route),float(profil.halo),float(profil.matieres)};
        v.ambiance={float(profil.densite),float(profil.detail),float(1<<anisotropie),float(profil.glaces)};
        float source=grainMateriau.width;
        v.distances={float(image.proche),float(image.loin),float(profil.portee()),source};
        v.pluieOptions={gouttes*.01f,float(profil.pluie),float(profil.raycast()),float(profil.foveal())};
        for(int i=0;i<47;++i){
            auto& m=image.surface(i);
            float plafond=m.taille?float(m.taille):image.source?source:float(256<<materiaux);
            float mip=std::max(0.f,log2f(source/plafond));
            v.matieres[i]={m.motif*.01f,m.pres*.25f,m.loin*.25f,mip};
        }
        if(temporel){
            // Séquence de Halton (2,3) recentrée sur huit images.
            static constexpr float dx[]={.0546875f,-.1953125f,.3046875f,-.3203125f,.1796875f,-.0703125f,.4296875f,-.3828125f};
            static constexpr int dy[]={-3,3,-7,-1,5,-5,1,7};
            unsigned i=numeroImage%8;
            v.decalage={2*dx[i]/largeur,dy[i]/(9.f*hauteur),0,0};
        }
    }
    void panneauxHUD(Passe enc,const std::vector<Carte>& cartes){
        for(const auto& q:cartes){
            [enc setVertexBytes:&q.rect length:sizeof(V4) atIndex:0];
            [enc setFragmentTexture:q.image atIndex:0];
            [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6];
        }
    }
    void composer(Commande cmd,const Vue& v,int plan,bool ssr,bool taa,bool contrejour,float sol,Texture sortie,const std::vector<Carte>& cartes){
        auto& h=historique[joueur];
        Perspective maintenant=Perspective::depuis(v);
        bool garder=taa&&h.couleur&&h.plan==plan&&h.temps<v.temps.z&&v.temps.z-h.temps<.15f&&
            simd_distance(h.vue.oeil.xyz,v.oeil.xyz)<16.f&&simd_dot(h.vue.axe.xyz,v.axe.xyz)>.93f;
        struct Raccord {Perspective vue,avant;V4 effets;};
        Raccord raccord{maintenant,h.vue,{ssr?v.temps.w:0.f,float(garder),sol,0}};
        auto passe=[&](Texture destination){
            auto d=[MTLRenderPassDescriptor renderPassDescriptor];
            auto col=d.colorAttachments[0];col.texture=destination;
            col.loadAction=MTLLoadActionDontCare;col.storeAction=MTLStoreActionStore;
            return [cmd renderCommandEncoderWithDescriptor:d];
        };
        if(taa&&!intermediaire)intermediaire=cible(format,largeur,hauteur,1);
        auto enc=passe(taa?intermediaire:sortie);
        enc.label=@"Composition des reflets et du mouvement";
        if(ssr||taa||contrejour){
            [enc setRenderPipelineState:contrejour?vitrine:composite];
            if(contrejour){
                [enc setFragmentBytes:&v length:sizeof(v) atIndex:1];
                [enc setFragmentTexture:ombre atIndex:3];
            }
            [enc setFragmentBytes:&raccord length:sizeof(raccord) atIndex:0];
            [enc setFragmentTexture:scene atIndex:0];
            [enc setFragmentTexture:profondeurLue atIndex:1];
            [enc setFragmentTexture:garder?h.couleur:scene atIndex:2];
            [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
        }else{
            [enc setRenderPipelineState:copie];
            panneauxHUD(enc,{{scene,{0,0,1,1}}});
        }
        if(taa){
            [enc endEncoding];
            std::swap(h.couleur,intermediaire);h.vue=maintenant;h.temps=v.temps.z;h.plan=plan;
            enc=passe(sortie);
            enc.label=@"Écran et instruments";
            [enc setRenderPipelineState:copie];
            panneauxHUD(enc,{{h.couleur,{0,0,1,1}}});
        }
        [enc setRenderPipelineState:panneaux];
        panneauxHUD(enc,cartes);
        [enc endEncoding];
    }
