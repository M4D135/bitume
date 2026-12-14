(function(B){'use strict';B.poste=B.poste||{};
  // Pictogramme en relief : plan yz, face vers +x, dimensions en mètres.
  // Les tracés sont des volumes fermés ; aucun atlas ni police de caractères.
  const TAU=2*Math.PI, NOM='weather-icon';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const variante=v=>v==='pluie'||v==='nuage'?v:'soleil';
  function piece(nom,couleur){return {nom:'poste-'+NOM+'-'+nom,tri:[],mat:17,couleur:couleur.slice(),groupe:NOM};}
  // Normales pondérées par angle, indépendantes du découpage des quads.
  function maillage(p,pts,faces){
    const n=pts.map(()=>[0,0,0]);
    for(const f of faces){
      const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)n[i][k]+=angle*d[k];
      }
    }
    const nn=n.map(unit);
    for(const f of faces)p.tri.push(f.map(i=>pts[i]).concat(f.map(i=>nn[i])));
  }
  // Un contour fermé sans raccord visible. Les tangentes de la polyligne
  // définissent les sections elliptiques (petit chanfrein autour du trait).
  function tube(p,chemin,rayon,profondeur,cotes,ferme,profil){
    const m=chemin.length,pts=[],faces=[];
    for(let i=0;i<m;i++){
      const a=chemin[ferme?(i+m-1)%m:Math.max(0,i-1)],b=chemin[ferme?(i+1)%m:Math.min(m-1,i+1)];
      const [u,v]=unit(sub(b,a)),[z,y]=chemin[i],r=profil?profil[i]:1;
      for(let j=0;j<cotes;j++){
        const t=TAU*j/cotes,s=Math.sin(t)*rayon*r;
        pts.push([Math.cos(t)*profondeur*r,y+s*u,z-s*v]);
      }
    }
    for(let i=0;i<(ferme?m:m-1);i++)for(let j=0;j<cotes;j++){
      const a=i*cotes+j,b=i*cotes+(j+1)%cotes,c=((i+1)%m)*cotes+j,d=((i+1)%m)*cotes+(j+1)%cotes;
      faces.push([a,b,c],[b,d,c]);
    }
    if(!ferme)for(let j=1;j<cotes-1;j++){
      const k=(m-1)*cotes;faces.push([0,j+1,j],[k,k+j,k+j+1]);
    }
    maillage(p,pts,faces);
  }
  // Le LOD lointain utilise un diamant tétraédrique fermé par rayon/goutte.
  function trait(p,a,b,loin,r=.00067){
    const [u,v]=unit(sub(b,a)),z=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    if(!loin){tube(p,[a,[z,y],b],r,.00043,6,false,[.78,1,.78]);return;}
    const pts=[[-.00022,a[1],a[0]],[-.00022,b[1],b[0]], [.00046,y+u*r,z-v*r],[.00046,y-u*r,z+v*r]];
    const centre=[0,0,0];for(const q of pts)for(let i=0;i<3;i++)centre[i]+=q[i]/4;
    const faces=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
    for(const f of faces)if(dot(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])),sub(pts[f[0]],centre))<0)[f[1],f[2]]=[f[2],f[1]];
    maillage(p,pts,faces);
  }
  function cercle(n,r){return Array.from({length:n},(_,i)=>[r*Math.cos(TAU*i/n),r*Math.sin(TAU*i/n)]);}
  // Courbe de nuage : base légèrement galbée, trois lobes asymétriques.
  const contour=[[-7.6,-4.4],[-9,-1.7],[-7.3,1.3],[-4.5,2],[-2,5.5],[1.2,6.1],[4.3,3.8],[7.3,3],[9,-1],[7.6,-4.4],[2.5,-4.8],[-3.4,-4.8]];
  const contourLOD=[[-7.6,-4.4],[-9,-1.7],[-7.3,1.3],[-4.5,2],[-2,5.5],[1.2,6.1],[4.3,3.8],[7.3,3],[9,-1],[7.6,-4.4],[0,-4.8]];
  const contourPluieLOD=[[-7.6,-4.4],[-9,-.6],[-5,2],[-2,5.5],[1.5,6.1],[4.6,3.2],[8,2],[9,-2],[6.7,-4.6]];
  function nuage(loin,pluie){
    const p=loin?(pluie?contourPluieLOD:contourLOD):contour,points=[];
    for(let i=0;i<p.length;i++){
      const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],d=p[(i+2)%p.length];
      const pas=loin?1:3;
      for(let j=0;j<pas;j++){
        const t=j/pas,t2=t*t,t3=t2*t;
        const q=b.map((v,k)=>.5*(2*v+(-a[k]+c[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t2+(-a[k]+3*v-3*c[k]+d[k])*t3));
        points.push([q[0]*.001*(pluie?.86:1),q[1]*.001*(pluie?.72:1)+(pluie?.004:0)]);
      }
    }
    return points;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const cible=variante(o.variante),avant=variante(o.variantePrecedente);
    // Temps écoulé explicite en ms : pas d'horloge ni d'état partagé.
    // Extinction/rétraction puis apparition, au lieu de cumuler deux LOD.
    const t=typeof o.tempsTransition==='number'&&Number.isFinite(o.tempsTransition)?clamp(o.tempsTransition/300,0,1):1;
    const transition=o.variantePrecedente!==undefined&&avant!==cible;
    const etat=transition&&t<.5?avant:cible;
    const phase=transition?Math.abs(2*t-1):1,gain=phase*phase*(3-2*phase);
    const pieces=[];
    if(etat==='soleil'){
      const p=piece('soleil',[.95,.49,.11]);pieces.push(p);
      tube(p,cercle(loin?6:20,.0047),.00082,.00048,loin?3:6,true);
      for(let i=0;i<8;i++){
        const a=i*TAU/8,dx=Math.cos(a),dy=Math.sin(a);
        trait(p,[dx*.00655,dy*.00655],[dx*.0097,dy*.0097],loin,.00068);
      }
    }else{
      const pluie=etat==='pluie',p=piece('nuage',[.78,.74,.65]);pieces.push(p);
      tube(p,nuage(loin,pluie),pluie?.00070:.00082,.00048,loin?3:pluie?5:6,true);
      if(pluie){
        const gouttes=piece('pluie',[.39,.56,.67]);pieces.push(gouttes);
        for(let i=-1;i<=1;i++)trait(gouttes,[i*.004+.00095,-.00165],[i*.004-.00095,-.00625],loin,.00072);
      }
    }
    // Enveloppe commune de 20 mm au repos ; origine au bas du symbole.
    // Chaque sommet partagé est transformé exactement une fois.
    const pts=new Set();for(const p of pieces)for(const tri of p.tri)for(let i=0;i<3;i++)pts.add(tri[i]);
    let ymin=Infinity,ymax=-Infinity,zmin=Infinity,zmax=-Infinity;
    for(const q of pts){ymin=Math.min(ymin,q[1]);ymax=Math.max(ymax,q[1]);zmin=Math.min(zmin,q[2]);zmax=Math.max(zmax,q[2]);}
    const cote=.02/Math.max(ymax-ymin,zmax-zmin),centre=(zmin+zmax)/2,echelle=.035+.965*gain;
    for(const q of pts){q[0]*=cote*echelle;q[1]=.01+((q[1]-ymin)*cote-.01)*echelle;q[2]=(q[2]-centre)*cote*echelle;}
    for(const p of pieces)for(let i=0;i<3;i++)p.couleur[i]*=.025+.975*gain;
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.02,souplesse:0,rayon:.01,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
