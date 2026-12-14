(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 203;
  }
  function rng(g){let s=seed(g);return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Triangles orientés ; les volumes cylindriques lissent leurs flancs,
  // tandis que les bouchons et les plis de tôle gardent une arête franche.
  function tri(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d){tri(p,a,b,c);tri(p,a,c,d);}
  function box(p,x0,x1,y0,y1,z0,z1){
    const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
    for(const f of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])quad(p,...f.map(i=>v[i]));
  }
  // Sections circulaires dans un repère transporté le long du trajet.
  // Les normales des flancs sont calculées par moyenne des faces adjacentes.
  function tube(p,centres,rayons,n,relief){
    const pts=[],norm=[],faces=[],axes=[];
    for(let k=0;k<centres.length;k++){
      const w=unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      const u=unit(cross(Math.abs(w[2])<.9?[0,0,1]:[0,1,0],w)),v=cross(w,u);
      axes.push(w);
      for(let j=0;j<n;j++){
        const a=TAU*j/n,r=rayons[k]*(relief?relief(k,j):1);
        pts.push(add(centres[k],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),r)));norm.push([0,0,0]);
      }
    }
    for(let k=0;k<centres.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      if(relief && (j+k)%2===0)faces.push([a,b,d],[b,c,d]);else faces.push([a,b,c],[a,c,d]);
    }
    for(const f of faces){const [a,b,c]=f.map(i=>pts[i]);const normal=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);norm[i]=add(norm[i],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const ns=norm.map(unit);
    for(const f of faces)tri(p,...f.map(i=>pts[i]),...f.map(i=>ns[i]));
    const end=pts.length-n;
    for(let j=1;j<n-1;j++){
      tri(p,pts[0],pts[j+1],pts[j],mul(axes[0],-1),mul(axes[0],-1),mul(axes[0],-1));
      tri(p,pts[end],pts[end+j],pts[end+j+1],axes[axes.length-1],axes[axes.length-1],axes[axes.length-1]);
    }
  }
  // Secteur denté, polygonal et fermé, extrudé en z ; contour antihoraire.
  function secteur(p,xy,z0,z1){
    const a=xy.map(v=>[...v,z0]),b=xy.map(v=>[...v,z1]);
    for(let i=1;i<xy.length-1;i++){tri(p,a[0],a[i+1],a[i]);tri(p,b[0],b[i],b[i+1]);}
    for(let i=0;i<xy.length;i++){const j=(i+1)%xy.length;quad(p,a[i],a[j],b[j],b[i]);}
  }
  // Le trajet de l'âme est identique aux deux LOD : quatre segments,
  // dont 40 mm de câble nu et 960 mm de gaine noire.
  function trajet(){
    const p0=[-.006,.029,0],p1=[-.046,.029,0],p=[p1];
    for(const [l,angle] of [[.14,-.36],[.36,-.13],[.46,.06]]){
      p.push(add(p[p.length-1],[-l*Math.cos(angle),0,l*Math.sin(angle)]));
    }return [p0,...p];
  }
  B.poste['frein-main']={
    placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:1.01,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-frein-main-'+nom,tri:[],mat,couleur,groupe:'frein-main'};pieces.push(p);return p;};
      const acier=piece('socle',7,[.055,.061,.064]);box(acier,-.043,.038,0,.007,-.026,.026);
      if(!loin){box(acier,-.025,.022,.006,.052,-.023,-.017);box(acier,-.025,.022,.006,.052,.017,.023);}
      const pivot=[0,.043,0],d=[Math.cos(.43),Math.sin(.43),0],at=s=>add(pivot,mul(d,s));
      const tige=piece('levier-inox',1.125,[.47,.49,.50]);
      tube(tige,loin?[at(0),at(.111)]:[at(0),at(.023),at(.111)],loin?[.009,.008]:[.014,.009,.008],loin?3:8);
      const poignee=piece('poignee-moletee',1.125,[.105+.014*r(),.116,.122]);
      const stations=loin?[.097,.200]:[.097,.103,.117,.131,.145,.159,.173,.187,.193];
      tube(poignee,stations.map(at),loin?[.013,.012]:[.012,.015,.015,.015,.015,.015,.015,.015,.012],loin?4:12,
        loin?null:(k,j)=>k===0||k===8?1:((k+j)%2===0?1.065:.90));
      const cran=piece('secteur-crante',1.125,[.27,.28,.29]);
      if(loin){secteur(cran,[[0,.043],[.043,.008],[.057,.042]],.023,.028);}
      else{
        const xy=[[0,.043]],a0=-.72,step=.096;
        for(let i=0;i<13;i++){const a=a0+i*step,rr=i%2?.052:.047;xy.push([rr*Math.cos(a),.043+rr*Math.sin(a)]);}
        secteur(cran,xy,.023,.028);
        const cliquet=piece('cliquet',1.25,[.43,.44,.45]);
        secteur(cliquet,[[.033,.056],[.053,.052],[.045,.067]],.006,.034);
        const axe=piece('axe-articulation',1.25,[.57,.58,.59]);
        tube(axe,[[0,.043,-.026],[0,.043,.033]],[.009,.009],8);
        const bouton=piece('bouton-deverrouillage',1.25,[.62,.63,.64]);
        tube(bouton,[at(.192),at(.200)],[.008,.0075],10);
      }
      const chemin=trajet(),ame=piece('ame-acier',1.125,[.34,.35,.36]);
      tube(ame,chemin.slice(0,2),[.0018,.0018],loin?3:6);
      const gaine=piece('gaine-noire',7.375,[.018,.021,.023]);
      tube(gaine,chemin.slice(1),[.005,.005,.005,.005],loin?3:6);
      if(!loin){const embout=piece('embout-serti',1.125,[.37,.38,.39]);const a=chemin[1],b=add(a,mul(unit(sub(chemin[2],a)),.018));tube(embout,[a,b],[.007,.0065],6);}
      return pieces;
    },
    // Son de cran facultatif, à déclencher par le contrôleur du frein à main.
    // Transitoire sec ressort/acier, synthèse seule, sans lecture automatique.
    creerSonCran(options){
      const o=options&&typeof options==='object'?options:{},taux=Number.isFinite(o.taux)?Math.max(8000,Math.min(96000,Math.round(o.taux))):48000;
      const force=Number.isFinite(o.force)?Math.max(0,Math.min(1,o.force)):.75,r=rng(o.graine);
      const n=Math.round(taux*.065),gauche=new Float32Array(n),droite=new Float32Array(n);
      let prev=0,somme=0,poids=0;
      const fenetre=i=>Math.min(1,i/(.001*taux))*Math.min(1,(n-1-i)/(.005*taux));
      for(let i=0;i<n;i++){
        const t=i/taux,w=fenetre(i),bruit=r()*2-1,sec=bruit-prev;prev=bruit;
        const e=Math.exp(-110*t),t2=t-.008;
        const v=force*w*(e*(.33*Math.sin(TAU*1700*t)+.18*Math.sin(TAU*3100*t)+.30*sec)+(t2>0?.16*Math.exp(-180*t2)*Math.sin(TAU*1050*t2):0));
        gauche[i]=v;somme+=gauche[i];poids+=w;
      }
      let max=0;for(let i=0;i<n;i++){gauche[i]-=somme/poids*fenetre(i);max=Math.max(max,Math.abs(gauche[i]));}
      const s=max>.8?.8/max:1;for(let i=0;i<n;i++){gauche[i]*=s;droite[i]=gauche[i]*.93;}
      return {gauche,droite};
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
