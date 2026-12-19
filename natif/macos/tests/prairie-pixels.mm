// Qualification hors écran de la sélection des parcelles de prairie.
// Compiler avec les en-têtes et les ressources de la même version.
#define main LanceurBITUME
#include "BITUME.mm"
#undef main
#include <iostream>

int main(int argc,char**argv){
 @autoreleasepool{
 try{
  bool limites=argc==3&&std::string_view(argv[2])=="--limites";
  verifier(argc==2||limites,"Indiquer le répertoire Contents/Resources de BITUME.app et éventuellement --limites");
  const int vues[]={0,1,3,4,5,6,7};
  Options o(1,argv);o.ressources=argv[1];o.interactif=false;o.participants=1;o.tours=1;
  Jeu jeu(o);
  auto& r=jeu.rendu;
  const int w=o.largeur,h=o.hauteur,pas=(w*4+255)&~255;
  auto cible=r.cible(format,w,h,1);
  Tampon a=[r.gpu newBufferWithLength:pas*h options:MTLResourceStorageModeShared];
  Tampon b=[r.gpu newBufferWithLength:pas*h options:MTLResourceStorageModeShared];
  verifier(a!=nil&&b!=nil,"Allocation impossible");
  auto dessiner=[&](Tampon dest){
   @autoreleasepool{
    auto cmd=jeu.image(cible);
    auto e=[cmd blitCommandEncoder];
    [e copyFromTexture:cible sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0)
      sourceSize:MTLSizeMake(w,h,1) toBuffer:dest destinationOffset:0
      destinationBytesPerRow:pas destinationBytesPerImage:pas*h];
    [e endEncoding];[cmd commit];[cmd waitUntilCompleted];
    verifier(!cmd.error,erreur(cmd.error));
   }
  };
  auto ecarts=[&](){
   size_t diff=0;
   for(int y=0;y<h;y++){
    auto p=(const uint32_t*)((const char*)a.contents+y*pas);
    auto q=(const uint32_t*)((const char*)b.contents+y*pas);
    if(std::memcmp(p,q,w*4))for(int x=0;x<w;x++)diff+=p[x]!=q[x];
   }
   return diff;
  };
  printf("circuit\tvue\tcote\timage\ts\tpas\tlargeur\thauteur\tparcelles\tretenues\tpixels_diff\tpixels_sans_herbe\n");
  size_t mesures=0,diffs=0,sans=0,signaux=0,reprises=0;
  for(int n=0;n<9;++n){
   if(n!=0)jeu.choisir(n);
   jeu.commencer();auto& c=jeu.piste();
   if(!r.gazon){verifier(c.id=="baikal"||c.id=="sierra","Prairie manquante");continue;}
   const auto courant=r.lots;
   auto plein=courant.liste(),coupe=courant.liste();
   for(auto& l:plein)l.rayonHerbe=100000.f;
   for(auto& l:coupe)l.brins=0;
   const LotsRendu integral(std::move(plein)),vide(std::move(coupe));
   verifier(!courant.herbe.empty()&&vide.herbe.empty()&&integral.herbe.size()==courant.herbe.size(),
            "Index de prairie incohérent après remplacement des lots");
   size_t parcelle=0;
   for(const auto& l:courant.liste())if(l.brins){
    const auto& p=courant.herbe.at(parcelle++);
    verifier(simd_equal(p.sphere,vec(l.centre,l.rayonHerbe))&&p.prairie==l.prairie&&p.brins==l.brins,
             "Parcelle de prairie modifiée ou déplacée dans l’index");
   }
   verifier(parcelle==courant.herbe.size(),"Parcelle supplémentaire dans l’index");
   auto& p=jeu.course.pilotes[0];
   for(int cote:{-1,1}){
    for(int vue:vues){
     if(!limites&&vue>1)continue;
     jeu.plan=vue;
     // Deux scénarios. Départ, freinage et reprise, ou passage sur la
     // ligne de bouclage à 324 km/h avec les champs de vision extrêmes.
     if(limites)jeu.prefs.champ=cote>0?105:45;
     r.fov=jeu.prefs.champ;
     r.dimensions(w,h);
     p.s=vue?.33f*c.longueur:10.f;
     if(limites)p.s=c.ouvert?.64f*c.longueur:c.longueur-19.f;
     for(int i=0;i<(limites?6:18);i++)@autoreleasepool{
      float avance=i==0?0.f:(limites||i<9)?90.f/7.f:i==9?7.f:i<13?0.f:i==13?11.f:13.f;
      p.s+=avance;
      if(!c.ouvert&&p.s>=c.longueur)p.s-=c.longueur;
      p.d=cote*(positionPiste(c,p.s).demiLargeur-.65f);
      p.vitesse=avance*7.f;p.rotation=p.s/.345f;
      jeu.course.temps=jeu.course.tempsTour=i/7.;
      auto cam=r.camera(orientation(c,p),jeu.course.temps,1,vue,p.vitesse);
      size_t utiles=0;Champ champ(cam);
      for(auto& l:courant.liste())if(l.brins&&simd_distance(l.centre,cam.oeil.xyz)<=145.f+l.rayonHerbe&&champ.contient(l.centre,l.rayonHerbe))++utiles;
      verifier(utiles>0&&utiles<courant.liste().size(),"Sélection sans effet");
      size_t diff=0;
      // Quand une autre application occupe le GPU, deux rendus de la même
      // scène peuvent différer de quelques pixels, d'un niveau ou deux. Une
      // parcelle écartée à tort manque à tous les essais, ce bruit non.
      for(int essai=0;essai<4&&(!essai||diff);essai++){
       r.lots=courant;dessiner(a);
       r.lots=integral;dessiner(b);
       diff=ecarts();reprises+=essai>0;
      }
      r.lots=vide;dessiner(b);
      size_t temoin=ecarts();
      printf("%s\t%d\t%d\t%d\t%.3f\t%.5f\t%d\t%d\t%zu\t%zu\t%zu\t%zu\n",c.id.c_str(),vue,cote,i,p.s,avance,w,h,courant.liste().size(),utiles,diff,temoin);
      diffs+=diff;sans+=temoin;signaux+=temoin>0;mesures++;
     }
     fflush(stdout);
    }
   }
   r.lots=courant;
  }
  std::cerr<<mesures<<" images, "<<mesures*w*h<<" pixels, "<<diffs<<" différences, "<<sans<<" variations si herbe coupée, "<<signaux<<" témoins sensibles, "<<reprises<<" reprises\n";
  return diffs||mesures!=(limites?588:504)||signaux!=mesures?2:0;
 }catch(const std::exception& e){fprintf(stderr,"%s\n",e.what());return 1;}
 }
}
