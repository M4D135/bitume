(function(B){'use strict';
  B.poste=B.poste||{};
  // Coordonnées écran en pixels logiques : x droite, y bas.
  const TAILLE=6, SEGMENTS=4, CONTOUR=13, SOMMETS=CONTOUR+1;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const coord=v=>Number.isFinite(v)&&Math.abs(v)<=1e6;

  // Fan indexé, sens horaire à l’écran. Le contour visible est la chaîne
  // de sommets debutTrait..finTrait (inclus), sans la base enterrée.
  // Pour un panneau bordé, interrompre son liseré entre ces deux sommets
  // et prolonger le même liseré sur la chaîne : aucune couture à la base.
  function creer(){
    const indices=new Uint16Array(CONTOUR*3);
    for(let i=0;i<CONTOUR;i++){
      indices[3*i]=0; indices[3*i+1]=i+1; indices[3*i+2]=1+(i+1)%CONTOUR;
    }
    // Double précision pour conserver les raccords même loin de l’origine.
    return {sommets:new Float64Array(SOMMETS*2),indices,visible:false,
      nombreTriangles:0,nombreSommets:0,cote:null,angle:0,
      ancrageX:0,ancrageY:0,pointeX:0,pointeY:0,normaleX:0,normaleY:0,
      largeurBase:0,hauteur:0,debutTrait:2,finTrait:12};
  }
  function masquer(s){
    s.visible=false; s.nombreTriangles=0; s.nombreSommets=0; s.cote=null;
    s.angle=0; s.ancrageX=0; s.ancrageY=0; s.pointeX=0; s.pointeY=0;
    s.normaleX=0; s.normaleY=0; s.largeurBase=0; s.hauteur=0;
    s.sommets.fill(0); return s;
  }
  function point(a,i,x,y,tx,ty,nx,ny,u,v){
    a[i*2]=x+tx*u+nx*v; a[i*2+1]=y+ty*u+ny*v;
  }
  function quadratique(a,i,x,y,tx,ty,nx,ny,u0,v0,u1,v1,u2,v2,t){
    const k=1-t;
    point(a,i,x,y,tx,ty,nx,ny,k*k*u0+2*k*t*u1+t*t*u2,k*k*v0+2*k*t*v1+t*t*v2);
  }

  // Réutiliser la sortie de creer() à chaque image. Aucun état caché, aucune
  // allocation ici ; les indices et la capacité restent constants.
  function calculer(s,x,y,largeur,hauteur,cibleX,cibleY,rayon=8){
    if(!coord(x)||!coord(y)||!coord(cibleX)||!coord(cibleY)||
       !Number.isFinite(largeur)||!Number.isFinite(hauteur)||largeur<=0||hauteur<=0||
       !coord(x+largeur)||!coord(y+hauteur)) return masquer(s);
    const haut=y-cibleY,droite=cibleX-x-largeur,bas=cibleY-y-hauteur,gauche=x-cibleX;
    const distance=Math.max(haut,droite,bas,gauche);
    if(distance<.25) return masquer(s);
    let cote,ox,oy,tx,ty,nx,ny,longueur,profondeurPanneau;
    // En diagonale, le plus grand écart à la boîte désigne la face ; en
    // cas d'égalité, ordre fixe haut/droite/bas/gauche.
    if(distance===haut){cote='haut';ox=x;oy=y;tx=1;ty=0;nx=0;ny=-1;longueur=largeur;profondeurPanneau=hauteur;}
    else if(distance===droite){cote='droite';ox=x+largeur;oy=y;tx=0;ty=1;nx=1;ny=0;longueur=hauteur;profondeurPanneau=largeur;}
    else if(distance===bas){cote='bas';ox=x+largeur;oy=y+hauteur;tx=-1;ty=0;nx=0;ny=1;longueur=largeur;profondeurPanneau=hauteur;}
    else{cote='gauche';ox=x;oy=y+hauteur;tx=0;ty=-1;nx=-1;ny=0;longueur=hauteur;profondeurPanneau=largeur;}
    const r=clamp(Number.isFinite(rayon)?rayon:8,0,Math.min(largeur,hauteur)*.5);
    const disponible=longueur-2*r;
    if(disponible<1||profondeurPanneau<1) return masquer(s);
    // 6 px de saillie et 12 px de base au nominal. Ne pas franchir la
    // cible à courte distance, ni empiéter sur les arrondis du panneau.
    const profondeur=Math.min(TAILLE,distance);
    const demi=Math.min(TAILLE,disponible*.5,Math.max(.75,profondeur));
    const projection=(cibleX-ox)*tx+(cibleY-oy)*ty;
    const centre=clamp(projection,r+demi,longueur-r-demi);
    const ax=ox+centre*tx,ay=oy+centre*ty;
    // Projection vers la cible ; limiter le biais près des coins pour
    // conserver deux flancs lisibles et une silhouette non dégénérée.
    const biais=clamp((projection-centre)*profondeur/distance,-.65*demi,.65*demi);
    // Raccords quadratiques tangents au bord puis aux flancs.
    const joint=Math.min(1.15,demi*.24,profondeur*.55);
    const base=demi-joint;
    const fraction=.22;
    const lv=-base+(biais+base)*fraction,rv=base+(biais-base)*fraction;
    const h=profondeur*fraction, recouvrement=Math.min(.75,profondeurPanneau*.25);
    const a=s.sommets;
    point(a,0,ax,ay,tx,ty,nx,ny,0,-recouvrement*.5);
    point(a,1,ax,ay,tx,ty,nx,ny,-demi,-recouvrement);
    point(a,2,ax,ay,tx,ty,nx,ny,-demi,0);
    for(let j=1;j<=SEGMENTS;j++) quadratique(a,2+j,ax,ay,tx,ty,nx,ny,-demi,0,-base,0,lv,h,j/SEGMENTS);
    point(a,7,ax,ay,tx,ty,nx,ny,biais,profondeur);
    point(a,8,ax,ay,tx,ty,nx,ny,rv,h);
    for(let j=1;j<=SEGMENTS;j++) quadratique(a,8+j,ax,ay,tx,ty,nx,ny,rv,h,base,0,demi,0,j/SEGMENTS);
    point(a,13,ax,ay,tx,ty,nx,ny,demi,-recouvrement);
    s.visible=true;s.nombreTriangles=CONTOUR;s.nombreSommets=SOMMETS;s.cote=cote;
    s.ancrageX=ax;s.ancrageY=ay;s.pointeX=ax+tx*biais+nx*profondeur;s.pointeY=ay+ty*biais+ny*profondeur;
    s.normaleX=nx;s.normaleY=ny;s.angle=Math.atan2(s.pointeY-ay,s.pointeX-ax);
    s.largeurBase=2*demi;s.hauteur=profondeur;
    return s;
  }
  B.poste['tooltip-arrow']={creer,calculer};
})(globalThis.BITUME=globalThis.BITUME||{});
