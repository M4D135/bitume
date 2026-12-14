(function(B){'use strict';
  B.poste=B.poste||{};
  // Pixels logiques, origine haut gauche. Coins : HG, HD, BD, BG (sens horaire).
  // Les sorties appartiennent à l'appelant ; aucun tableau créé après creer.
  const LIM=1e9, TAILLE=4;
  const AMBRE=Object.freeze([.82,.36,.045]); // RGB linéaire, alpha séparé
  const AMBRE_CLAIR=Object.freeze([1,.72,.28]);
  const fini=(v,d)=>Number.isFinite(v)?v:d;
  const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  const coord=v=>borne(fini(v,0),-LIM,LIM);
  function remplir(s,x,y,w,h){
    const r=s.rectangle,p=s.poignees;
    r[0]=x;r[1]=y;r[2]=w;r[3]=h;
    for(let i=0;i<4;i++){
      const j=i*4;
      p[j]=x+(i===1||i===2?w:0)-TAILLE/2;
      p[j+1]=y+(i>=2?h:0)-TAILLE/2;
      p[j+2]=TAILLE;p[j+3]=TAILLE;
    }
    return s;
  }
  function actualiser(s,x,y,largeur,hauteur){
    x=coord(x);y=coord(y);
    const ex=coord(x+borne(fini(largeur,0),-2*LIM,2*LIM));
    const ey=coord(y+borne(fini(hauteur,0),-2*LIM,2*LIM));
    const w=Math.max(s.minLargeur,Math.abs(ex-x));
    const h=Math.max(s.minHauteur,Math.abs(ey-y));
    return remplir(s,Math.min(Math.min(x,ex),LIM-w),Math.min(Math.min(y,ey),LIM-h),w,h);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{};
    const s={rectangle:new Float64Array(4),poignees:new Float64Array(16),
      depart:new Float64Array(7),couleur:AMBRE,couleurPoignees:AMBRE_CLAIR,opacite:.2,
      contour:1,opaciteContour:.95,opacitePoignees:1,
      minLargeur:borne(fini(o.minLargeur,8),TAILLE+2,2*LIM),
      minHauteur:borne(fini(o.minHauteur,8),TAILLE+2,2*LIM)};
    s.depart[6]=-1;
    return actualiser(s,o.x,o.y,o.largeur,o.hauteur);
  }
  // Zone de prise agrandie de 2 px ; les carrés visibles restent de 4 px.
  function toucher(s,x,y,tolerance){
    if(!Number.isFinite(x)||!Number.isFinite(y))return -1;
    const p=s.poignees,t=borne(fini(tolerance,2),0,32),rayon=TAILLE/2+t;
    let meilleur=-1,distance=Infinity;
    for(let i=0;i<4;i++){
      const j=i*4,dx=x-p[j]-TAILLE/2,dy=y-p[j+1]-TAILLE/2;
      if(Math.abs(dx)>rayon||Math.abs(dy)>rayon)continue;
      const d=dx*dx+dy*dy;
      if(d<distance){distance=d;meilleur=i;}
    }
    return meilleur;
  }
  // Capture explicite du rectangle initial : le déplacement ne s'accumule pas.
  function debuter(s,coin,x,y){
    const d=s.depart,r=s.rectangle;
    if(!Number.isInteger(coin)||coin<0||coin>3||!Number.isFinite(x)||!Number.isFinite(y))return false;
    d[0]=r[0];d[1]=r[1];d[2]=r[2];d[3]=r[3];
    d[4]=coord(x);d[5]=coord(y);d[6]=coin;return true;
  }
  function redimensionner(s,x,y){
    const d=s.depart,coin=d[6];
    if(coin<0||!Number.isFinite(x)||!Number.isFinite(y))return false;
    const dx=coord(x)-d[4],dy=coord(y)-d[5];
    let g=d[0],h=d[1],dr=g+d[2],b=h+d[3];
    // Le coin opposé reste ancré ; ne jamais retourner le rectangle.
    if(coin===0||coin===3)g=borne(g+dx,-LIM,dr-s.minLargeur);
    else dr=borne(dr+dx,g+s.minLargeur,LIM);
    if(coin===0||coin===1)h=borne(h+dy,-LIM,b-s.minHauteur);
    else b=borne(b+dy,h+s.minHauteur,LIM);
    remplir(s,g,h,dr-g,b-h);return true;
  }
  function terminer(s){s.depart[6]=-1;}
  B.poste['selection-highlight']={creer,actualiser,toucher,debuter,redimensionner,terminer};
})(globalThis.BITUME=globalThis.BITUME||{});
