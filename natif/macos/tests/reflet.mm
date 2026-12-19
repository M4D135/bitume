// Vérifier sur le GPU la zone de lecture du reflet, le masque de l’habitacle,
// l’ordre des ombres et le tri des lanceurs dont l’ombre ne se voit pas.
#define BITUME_TEST_REFLET
#define main LanceurBITUME
#include "BITUME.mm"
#undef main
#include <iostream>

// Sans GPU : les polygones du masque, avant leur marge, doivent tomber sur des
// triangles opaques de cockpit.bin à toutes les poses où ils servent.
static size_t masqueDecouvert(Rendu& r,const fs::path& ressources){
 const auto sommets=flux<Sommet>(ressources/"cockpit.bin");
 const int w=960,h=w*r.hauteur/r.largeur;
 using Grille=std::vector<uint8_t>;using Place=MasqueReflet::Place;
 auto remplir=[&](Grille& g,Place a,Place b,Place c){
  auto cote=[](Place p,Place q,float x,float y){return (q.x-p.x)*(y-p.y)-(q.y-p.y)*(x-p.x);};
  if(cote(a,b,c.x,c.y)<0)std::swap(b,c);
  const int x0=std::max(0.f,std::floor(std::min({a.x,b.x,c.x}))),x1=std::min(w-1.f,std::ceil(std::max({a.x,b.x,c.x})));
  const int y0=std::max(0.f,std::floor(std::min({a.y,b.y,c.y}))),y1=std::min(h-1.f,std::ceil(std::max({a.y,b.y,c.y})));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++)
   if(cote(a,b,x+.5f,y+.5f)>=0&&cote(b,c,x+.5f,y+.5f)>=0&&cote(c,a,x+.5f,y+.5f)>=0)g[size_t(y)*w+x]=1;
 };
 auto pixel=[&](float x,float y){return Place{(x*.5f+.5f)*w,(.5f-.5f*y)*h};};
 const Cadre cadre{.p={0,0,0},.d={0,0,1},.h={0,1,0},.a={1,0,0}};
 size_t poses=0,couverts=0,decouverts=0;
 for(int champ:{45,58,80,105})for(float temps:{.0245f,.0736f}){
  r.fov=champ;
  const Vue v=r.camera(cadre,temps,1,0,90);
  // Voiture sans ses pièces mobiles, ou une seule roue avant.
  auto silhouette=[&](Grille& g,int roue,const Objet& o){
   for(size_t i=0;i+2<sommets.size();i+=3){
    std::array<V,3> p;bool garde=true;
    for(int k=0;k<3&&garde;k++){
     const auto& s=sommets[i+k];const int n=int(s.groupe);
     garde=s.a>=.99999f&&(roue?n==roue:!((n>=1&&n<=6)||n==10||(n>=15&&n<=18)));
     V q={s.x,s.y,s.z};
     if(garde&&roue){
      q-=V{1.35f,.345f,roue==1?-.85f:.85f};
      const float ct=cosf(o.pilote.x),st=sinf(-o.pilote.x),cb=cosf(o.pilote.y),sb=sinf(o.pilote.y);
      q=V{q.x*ct-q.y*st,q.y*ct+q.x*st,q.z};
      q=V{q.x*cb-q.z*sb,q.y,q.z*cb+q.x*sb};
      q+=V{1.35f,.345f+o.debattement[roue-1],roue==1?-.85f:.85f};
     }
     q-=v.oeil.xyz;
     p[k]=V{simd_dot(q,v.droit.xyz)*v.droit.w,simd_dot(q,v.haut.xyz)*v.haut.w,simd_dot(q,v.axe.xyz)};
    }
    if(!garde)continue;
    std::array<Place,4> e;int n=0;
    for(int k=0;k<3;k++){
     const V a=p[k],b=p[(k+1)%3];
     if(a.z>=.045f)e[n++]=pixel(a.x/a.z,a.y/a.z);
     if((a.z>=.045f)!=(b.z>=.045f)){const V c=a+(b-a)*((.045f-a.z)/(b.z-a.z));e[n++]=pixel(c.x/c.z,c.y/c.z);}
    }
    for(int k=2;k<n;k++)remplir(g,e[0],e[k-1],e[k]);
   }
  };
  Objet o{vec(cadre.p,0),vec(cadre.a,0),vec(cadre.d,0),vec(cadre.h,0),{},{}};
  Grille coque(size_t(w)*h);silhouette(coque,0,o);
  for(int b=-4;b<=4;b++)for(float ressort:{-.08f,.0f,.08f}){
   o.pilote=V4{.17f*float(poses%3),.05f*b,0,0};o.debattement={ressort,-ressort,0,0};
   Grille tout=coque,polygones(size_t(w)*h);
   silhouette(tout,1,o);silhouette(tout,2,o);
   MasqueReflet m;m.preparer(v,o,{0,0});
   for(size_t i=0;i+2<m.nombre;i+=3)remplir(polygones,pixel(m.sommets[i].x,m.sommets[i].y),
       pixel(m.sommets[i+1].x,m.sommets[i+1].y),pixel(m.sommets[i+2].x,m.sommets[i+2].y));
   for(size_t i=0;i<tout.size();i++){couverts+=polygones[i];decouverts+=polygones[i]&&!tout[i];}
   poses++;
  }
 }
 std::cerr<<"masque : "<<poses<<" poses, "<<100.*couverts/(double(poses)*w*h)<<" % de l’image, "
          <<decouverts<<" pixels à découvert\n";
 verifier(couverts>0,"Masque du reflet vide");
 return decouverts;
}

int main(int argc,char**argv){
 @autoreleasepool{
 try{
  bool limites=argc==3&&std::string_view(argv[2])=="--complet";
  verifier(argc==2||limites,"Indiquer le répertoire Contents/Resources de BITUME.app et éventuellement --complet");
  const int vues[]={0,1,3,4,5,6,7};
  Options o(1,argv);o.ressources=argv[1];o.interactif=false;o.tours=1;
  Jeu jeu(o);
  auto& r=jeu.rendu;
  // La Route sans fin a son propre ruban, avec ses côtes et ses dévers.
  Options infinie=o;infinie.route=true;
  Jeu route(infinie);
  const int w=o.largeur,h=o.hauteur,pas=(w*4+255)&~255;
  auto cible=r.cible(format,w,h,1);
  size_t instables=0;
  Tampon a=[r.gpu newBufferWithLength:pas*h options:MTLResourceStorageModeShared];
  Tampon b=[r.gpu newBufferWithLength:pas*h options:MTLResourceStorageModeShared];
  verifier(a!=nil&&b!=nil,"Allocation impossible");
  auto dessiner=[&](Jeu& jeu,Tampon dest){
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
  // Quand d'autres programmes occupent le GPU, quelques pixels varient entre
  // deux rendus identiques. Une lecture hors de la zone écrite, elle, se
  // répète : ne garder que les pixels différents à chaque reprise.
  auto ecarts=[&](Jeu& jeu,bool reflet,bool ombres){
   auto& r=jeu.rendu;
   std::vector<uint32_t> suspects;
   for(int essai=0;essai<5&&(!essai||!suspects.empty());essai++){
    r.refletEntier=r.ombresInitiales=true;dessiner(jeu,a);
    r.refletEntier=!reflet;r.ombresInitiales=!ombres;dessiner(jeu,b);
    auto pixel=[&](Tampon t,uint32_t i){return ((const uint32_t*)((const char*)t.contents+size_t(i/w)*pas))[i%w];};
    if(essai)std::erase_if(suspects,[&](uint32_t i){return pixel(a,i)==pixel(b,i);});
    else for(int y=0;y<h;y++){
     auto p=(const uint32_t*)((const char*)a.contents+y*pas);
     auto q=(const uint32_t*)((const char*)b.contents+y*pas);
     if(std::memcmp(p,q,w*4))for(int x=0;x<w;x++)if(p[x]!=q[x])suspects.push_back(uint32_t(y*w+x));
    }
    if(!essai)instables+=!suspects.empty();
   }
   return suspects.size();
  };
  // Au ras de l'horizon, un triangle vu par la tranche ne couvre qu'une part du
  // pixel. Sa position, extrapolée au centre du pixel, passe derrière la caméra
  // et l'ombre s'y lit au hasard. Admettre trois de ces pixels par image, mais
  // aucun écart dans le reflet.
  size_t isoles=0;
  auto juger=[&](Jeu& jeu,const std::string& lieu){
   const size_t tous=ecarts(jeu,true,true);
   if(!tous)return tous;
   const size_t reflet=ecarts(jeu,true,false);
   if(!reflet&&tous<=3){isoles+=tous;return size_t(0);}
   std::cerr<<lieu<<" : "<<tous<<" pixels, dont "<<reflet<<" pour le reflet seul\n";
   return tous;
  };
  printf("circuit\tvue\tchamp\tposition\treflet\tlignes\tecarts\n");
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
    p.braquage=(i%4-1.5f)*.12f;p.volant=-2.f*p.braquage;
    p.debattement={.03f*(i%3-1),.03f*((i+1)%3-1),0,0};
    jeu.course.temps=jeu.course.tempsTour=6.+i*12.;
    // Reflet à 100, 75 et 50 % de l'image. Les réductions ne changent que la
    // marge de découpe : deux positions par vue suffisent.
    for(int taille=2;taille>=(i<2?0:2);taille--){
        jeu.prefs.reflets=taille;
        const size_t diff=juger(jeu,c.id+" vue "+std::to_string(vue)+" essai "+std::to_string(i)+" reflet "+std::to_string(50+25*taille)+" %");
        printf("%s\t%d\t%d\t%.3f\t%d\t%lu\t%zu\n",c.id.c_str(),vue,jeu.prefs.champ,p.s,50+25*taille,r.hautIgnore,diff);
        lignes+=r.hautIgnore;diffs+=diff;mesures++;
        fflush(stdout);
    }
    jeu.prefs.reflets=2;
   }
  }
  route.commencer();
  for(int i=0;i<(limites?60:6)&&!route.course.fini;i++)@autoreleasepool{
   for(int k=0;k<240;k++)route.pas(true);
   for(int vue:{0,1}){
    route.plan=vue;route.prefs.champ=i%3==0?58:i%3==1?105:45;
    const float s=route.course.pilotes[0].s;
    const size_t diff=juger(route,"route-sans-fin vue "+std::to_string(vue)+" essai "+std::to_string(i));
    printf("route-sans-fin\t%d\t%d\t%.3f\t100\t%lu\t%zu\n",vue,route.prefs.champ,s,route.rendu.hautIgnore,diff);
    diffs+=diff;mesures++;
    fflush(stdout);
   }
  }
  const size_t decouverts=masqueDecouvert(r,argv[1]);
  std::cerr<<mesures<<" images, "<<mesures*w*h<<" pixels, "<<diffs<<" différences, "<<isoles<<" pixels isolés, "<<lignes<<" lignes évitées, "
           <<r.ombresEcartees+route.rendu.ombresEcartees<<" ombres écartées, "<<instables<<" images reprises\n";
  return diffs||decouverts||!lignes||!r.ombresEcartees||!route.rendu.ombresEcartees?1:0;
 }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
 }
}
