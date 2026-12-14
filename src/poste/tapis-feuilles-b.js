(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='tapis-feuilles-b', TAU=2*Math.PI;
  // Limbe sec en trois silhouettes : lobé dissymétrique, elliptique, lancéolé.
  // Les coordonnées suivent le périmètre dans le sens horaire vu d'en haut.
  const FORMES=[
    [[-.56,0],[-.28,.32],[-.13,.17],[.04,.49],[.20,.27],[.50,.025],[.19,-.43],[-.04,-.20],[-.31,-.38]],
    [[-.55,0],[-.30,.36],[.10,.48],[.50,.02],[.13,-.42],[-.23,-.33]],
    [[-.50,0],[-.14,.47],[.50,.025],[.12,-.38],[-.27,-.32]]
  ];
  // Pigments linéaires : feuilles de chêne, hêtre et érable vieillies.
  const TEINTES=[
    [.095,.044,.020],[.145,.073,.028],[.213,.088,.027],
    [.258,.128,.043],[.380,.165,.042],[.430,.249,.059],
    [.150,.096,.016],[.520,.313,.070],[.620,.360,.060],
    [.078,.073,.028],[.224,.170,.084],[.048,.030,.018]
  ];
  const POIDS=[13,14,13,12,10,7,9,5,3,5,6,3];
  const SAISONS={printemps:[.80,.88,.77],ete:[.91,.91,.80],automne:[1,1,1],hiver:[.63,.69,.76]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function entier(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 367;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function teinte(r){let t=r()*100;for(let i=0;i<POIDS.length;i++){t-=POIDS[i];if(t<0)return i;}return 11;}
  // Deux éventails de même contour, légèrement séparés au centre. Les bords
  // restent minces et fermés ; le pli n'est jamais lissé entre recto et verso.
  function limbe(piece,bord,centre,epaisseur){
    const n=bord.length;
    for(const sens of [1,-1]){
      const p=[centre[0],centre[1]+sens*epaisseur,centre[2]];
      const faces=bord.map((a,i)=>{const b=bord[(i+1)%n];return unit(cross(sub(a,p),sub(b,p)).map(v=>sens*v));});
      const somme=vs=>unit(vs.reduce((a,b)=>a.map((v,j)=>v+b[j]),[0,0,0]));
      const nc=somme(faces), nb=faces.map((f,i)=>somme([faces[(i+n-1)%n],f]));
      for(let i=0;i<n;i++){
        const j=(i+1)%n,f=faces[i], bon=v=>dot(v,f)>1e-6?v:f;
        const a=[bord[i],bon(nb[i])],b=[bord[j],bon(nb[j])];
        if(sens>0)piece.tri.push([p,a[0],b[0],bon(nc),a[1],b[1]]);
        else piece.tri.push([p,b[0],a[0],bon(nc),b[1],a[1]]);
      }
    }
  }
  B.poste[NOM]={
    placement:{recul:[.05,2.4],pas:2,souplesse:.025,rayon:Math.SQRT2,raccord:2},
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const g=entier(o.graine), loin=o.niveau===1;
      const saison=Object.hasOwn(SAISONS,o.saison)?o.saison:'automne';
      const filtre=SAISONS[saison], pieces=[], parTeinte=[], poses=[];
      const tirage=(i)=>alea(g^Math.imul(i+1,0x9e3779b1));
      const rac=tirage(701), amas=Array.from({length:9},()=>[1.65*(rac()-.5),1.65*(rac()-.5),.17+.28*rac()]);
      const piece=k=>{
        if(!parTeinte[k]){parTeinte[k]={nom:'poste-'+NOM+'-limbe-'+k,tri:[],mat:27,couleur:TEINTES[k].map((c,j)=>c*filtre[j]),groupe:NOM};pieces.push(parTeinte[k]);}
        return parTeinte[k];
      };
      // 250 feuilles distinctes, mélange de diffusion uniforme et de petits
      // dépôts de vent. Les 4 premières bornent le carré, sans dalle artificielle.
      for(let i=0;i<250;i++){
        const r=tirage(i), forme=i<90?0:i<215?1:2, k=teinte(r);
        let x=2*r()-1,z=2*r()-1;
        if(i>=4&&r()<.19){const a=amas[Math.floor(r()*amas.length)],t=TAU*r(),d=a[2]*Math.sqrt(r());x=a[0]+d*Math.cos(t);z=a[1]+d*Math.sin(t);}
        const longueur=.100+.146*Math.pow(r(),.56), largeur=longueur*(.43+.32*r());
        const angle=TAU*r(), c=Math.cos(angle),s=Math.sin(angle);
        const echelle=loin?1.58:1;
        const profil=FORMES[loin?2:forme];
        const vrille=(r()-.5)*.024, pointe=.003+.047*Math.pow(r(),3), cote=(r()-.5)*.028, coupe=.002+.009*r();
        const pli=(r()-.5)*.018, biais=(r()-.5)*.20;
        const hauteur=(u,v)=>pointe*Math.pow(Math.max(0,2*u),2)+coupe*v*v*4+cote*v+vrille*u*v*4+pli*Math.max(0,-2*u)**2;
        const contour=profil.map(([u,v])=>{
          u*=.91+.18*r();v*=.84+.32*r();v*=v>0?1+biais:1-biais;v+=.025*(r()-.5);
          const a=u*longueur*echelle,b=v*largeur*echelle;
          return [a*c-b*s,hauteur(u,v),a*s+b*c];
        });
        const minX=Math.min(...contour.map(p=>p[0])),maxX=Math.max(...contour.map(p=>p[0]));
        const minZ=Math.min(...contour.map(p=>p[2])),maxZ=Math.max(...contour.map(p=>p[2]));
        x=clamp(x,-1-minX,1-maxX);z=clamp(z,-1-minZ,1-maxZ);
        if(i===0)x=-1-minX;if(i===5)x=1-maxX;if(i===10)z=-1-minZ;if(i===15)z=1-maxZ;
        // Dépôts bas : les chevauchements proches soulèvent quelques limbes.
        let couche=0;
        for(const p of poses)if((x-p[0])**2+(z-p[1])**2<(.038+.15*(longueur+p[3]))**2)couche=Math.min(.028,Math.max(couche,p[2]+.0045));
        poses.push([x,z,couche,longueur]);
        if(loin&&i%5!==0)continue;
        const bas=Math.min(0,...contour.map(p=>p[1]));
        const y=couche-bas;
        const bord=contour.map(p=>[x+p[0],y+p[1],z+p[2]]);
        limbe(piece(k),bord,[x-.06*longueur*c,y+.0025+.004*r(),z-.06*longueur*s],.00065);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
