// Vérifier sur le GPU la zone de lecture du reflet et l’ordre des ombres.
#define BITUME_TEST_REFLET
#define main LanceurBITUME
#include "BITUME.mm"
#undef main
#include <iostream>

int main(int argc,char**argv){
 @autoreleasepool{
 try{
  bool limites=argc==3&&std::string_view(argv[2])=="--complet";
  verifier(argc==2||limites,"Indiquer le répertoire Contents/Resources de BITUME.app et éventuellement --complet");
  const int vues[]={0,1,3,4,5,6,7};
  Options o(1,argv);o.ressources=argv[1];o.interactif=false;o.tours=1;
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
  printf("circuit\tvue\tchamp\tposition\tlignes\tecarts\n");
  size_t mesures=0,diffs=0,lignes=0;
  for(int n=0;n<(limites?9:1);n++){
   if(n)jeu.choisir(n);
   jeu.commencer();auto& c=jeu.piste();auto& p=jeu.course.pilotes[0];
   for(int vue:vues)for(int i=0;i<(limites?8:2);i++)@autoreleasepool{
    jeu.plan=vue;
    jeu.prefs.champ=i%3==0?58:i%3==1?105:45;
    jeu.prefs.saison=i%4;
    p.s=i==0?10.f:(c.longueur*(i+.33f)/8.5f);
    p.d=(i%2?1.f:-1.f)*(positionPiste(c,p.s).demiLargeur-.65f);
    p.vitesse=90.f;p.rotation=p.s/.345f;
    jeu.course.temps=jeu.course.tempsTour=6.+i*12.;
    r.refletEntier=r.ombresInitiales=true;dessiner(a);
    r.refletEntier=r.ombresInitiales=false;dessiner(b);
    size_t diff=ecarts();
    printf("%s\t%d\t%d\t%.3f\t%lu\t%zu\n",c.id.c_str(),vue,jeu.prefs.champ,p.s,r.hautIgnore,diff);
    lignes+=r.hautIgnore;diffs+=diff;mesures++;
    if(diff){
        r.ombresInitiales=true;dessiner(b);
        std::cerr<<c.id<<" vue "<<vue<<" essai "<<i<<" dont reflet seul "<<ecarts()<<"\n";
    }
    fflush(stdout);
   }
  }
  std::cerr<<mesures<<" images, "<<mesures*w*h<<" pixels, "<<diffs<<" différences, "<<lignes<<" lignes évitées\n";
  return diffs||!lignes?1:0;
 }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
 }
}
