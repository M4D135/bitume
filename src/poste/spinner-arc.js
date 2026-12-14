(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, ARC=3*Math.PI/2, R=.0135, W=.0015, D=.00045, Y=.015;
  // 1 mm/px à la résolution de référence : 30 px de diamètre, trait de 3 px.
  // Plan yz, axe x vers l'avant ; rotation horaire vue de face, en secondes.
  const angle=temps=>Number.isFinite(temps)?TAU*((temps%1.2+1.2)%1.2)/1.2:0;
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function face(p,a,b,c,na,nb,nc){
    if(dot(cross(sub(b,a),sub(c,a)),na)<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  B.poste['spinner-arc']={
    placement:{recul:[0,0],pas:.04,souplesse:0,rayon:.015,raccord:0},
    angle,
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1, bandes=loin?5:13, total=loin?15:39, profil=loin?3:8;
      const phase=angle(o.temps), pieces=[], anneaux=[];
      for(let j=0;j<=total;j++){
        const a=phase+ARC*j/total, c=Math.cos(a), s=Math.sin(a), pts=[], ns=[];
        for(let k=0;k<profil;k++){
          // LOD1 : coin triangulaire ; LOD0 : section octogonale lissée.
          const t=TAU*k/profil;
          const u=loin?1-k:Math.cos(t);
          const v=loin?(k===1?1:-1):Math.sin(t);
          // Adoucir les deux bouts dans l'enveloppe des 270 degrés,
          // sans sacrifier les 3 mm nominaux du reste du trait.
          const bout=j===0||j===total, f=bout?(loin?.82:.55):1;
          const r=R+W*u*f;
          pts.push([D*v*f,Y+r*c,r*s]);
          const pente=bout?(j===0?1:-1)*(1-f)/(ARC/total):0;
          const n=loin?(k===1?[1,0,0]:[-D/W,u*c,u*s]):
            [v/D,u*c/W+pente*s/r,u*s/W-pente*c/r];
          ns.push(unit(n));
        }
        anneaux.push({pts,ns,a});
      }
      for(let i=0;i<bandes;i++){
        const debut=Math.floor(i*total/bandes), fin=Math.floor((i+1)*total/bandes);
        const opacite=.018+.982*Math.pow(i/(bandes-1),1.45);
        // RGB linéaire prémultiplié : même sur un pipeline opaque, la queue
        // s'efface sur graphite. Pour un compositeur alpha, utiliser opacite
        // et un mélange prémultiplié (ONE, ONE_MINUS_SRC_ALPHA).
        const p={nom:'poste-spinner-arc-bande-'+i,tri:[],mat:17,
          couleur:[.98*opacite,.34*opacite,.022*opacite],groupe:'spinner-arc',opacite};
        for(let j=debut;j<fin;j++){
          const a=anneaux[j],b=anneaux[j+1];
          for(let k=0;k<profil;k++){
            const l=(k+1)%profil;
            face(p,a.pts[k],a.pts[l],b.pts[l],a.ns[k],a.ns[l],b.ns[l]);
            face(p,a.pts[k],b.pts[l],b.pts[k],a.ns[k],b.ns[l],b.ns[k]);
          }
        }
        // Fermeture de chaque bande. Les anneaux communs ont exactement les
        // mêmes positions et normales latérales, sans fente entre matières.
        for(const [j,signe] of [[debut,-1],[fin,1]]){
          const a=anneaux[j], n=[0,-signe*Math.sin(a.a),signe*Math.cos(a.a)];
          for(let k=1;k<profil-1;k++)face(p,a.pts[0],a.pts[k],a.pts[k+1],n,n,n);
        }
        pieces.push(p);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
