(function(B){'use strict';
  B.poste=B.poste||{};
  // Pixels locaux : x droite, y bas, z vers l'observateur. Angles en degrés.
  // Matrice 4x4 colonne-major, centre du panneau à l'origine : P * Ry * Rx.
  const P=800, MAX=8, RAD=Math.PI/180;
  const borne=v=>Math.max(-1,Math.min(1,v));
  const axe=(v,d)=>Number.isFinite(v)&&Number.isFinite(d)&&d>0?borne(2*(v/d)-1):0;

  function creer(){
    const s={rotationX:0,rotationY:0,perspective:P,ombreX:0,ombreY:0,
      ombreFlou:0,ombreOpacite:0,ombreContactX:0,ombreContactY:0,
      ombreContactFlou:0,ombreContactOpacite:0,matrice:new Float64Array(16)};
    return calculer(s,0,0,0,0);
  }
  // Sortie fournie par l'appelant, réutilisable. Les dimensions et la souris
  // sont dans le même repère non transformé ; hors panneau, saturation progressive.
  function calculer(s,x,y,largeur,hauteur){
    const u=axe(x,largeur), v=axe(y,hauteur);
    // Courbe impaire à pente unitaire au centre et nulle au bord.
    const u2=u*u, v2=v*v;
    const a=borne(u*(1+.5*u2*(1-u2))), b=borne(v*(1+.5*v2*(1-v2)));
    s.rotationX=MAX*b; s.rotationY=a===0?0:-MAX*a; s.perspective=P;
    const rx=s.rotationX*RAD, ry=s.rotationY*RAD;
    const cx=Math.cos(rx), sx=Math.sin(rx), cy=Math.cos(ry), sy=Math.sin(ry);
    const m=s.matrice;
    m[0]=cy; m[1]=0; m[2]=-sy; m[3]=sy/P;
    m[4]=sy*sx; m[5]=cx; m[6]=cy*sx; m[7]=-m[6]/P;
    m[8]=sy*cx; m[9]=-sx; m[10]=cy*cx; m[11]=-m[10]/P;
    m[12]=0; m[13]=0; m[14]=0; m[15]=1;
    const t=Math.hypot(a,b)/Math.SQRT2;
    // Ombre portée opposée au contact, lumière principale en haut à gauche.
    s.ombreX=3-12*a; s.ombreY=15-8*b;
    s.ombreFlou=14+10*t; s.ombreOpacite=.38+.12*t;
    // Une pénombre large et une ombre de contact courte évitent le flottement.
    s.ombreContactX=-3*a; s.ombreContactY=4-2*b;
    s.ombreContactFlou=3+2*t; s.ombreContactOpacite=.32-.08*t;
    return s;
  }
  // Projette un point centré. Retour false si derrière/trop près de la caméra
  // ou non fini ; la sortie reste exploitable, sans NaN ni allocation.
  function projeter(out,s,x,y,z=0){
    const m=s.matrice;
    const w=1+m[3]*x+m[7]*y+m[11]*z;
    const px=(m[0]*x+m[4]*y+m[8]*z)/w;
    const py=(m[1]*x+m[5]*y+m[9]*z)/w;
    const pz=(m[2]*x+m[6]*y+m[10]*z)/w;
    if(w<=.001||!Number.isFinite(px)||!Number.isFinite(py)||!Number.isFinite(pz)){
      out[0]=0; out[1]=0; out[2]=0; return false;
    }
    out[0]=px; out[1]=py; out[2]=pz; return true;
  }
  B.poste['tilt-parallax']={creer,calculer,projeter};
})(globalThis.BITUME=globalThis.BITUME||{});
