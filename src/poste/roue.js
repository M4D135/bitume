(function(B){
  'use strict';
  B.poste=B.poste||{};

  // Roue originale, mètres. Axe y, centre (0,0,0), deux faces utilisables.
  // Les couleurs restent linéaires ; aucune conversion ni ressource extérieure.
  const TAU=2*Math.PI;
  const MAT={
    gomme:[7.25,[0.19,0.176,0.16]],
    jante:[7,[0.045,0.043,0.04]],
    levre:[1.125,[0.20,0.19,0.18]],
    ecrou:[1.25,[0.42,0.40,0.37]]
  };

  function unitaire(v){
    const l=Math.hypot(v[0],v[1],v[2]);
    return [v[0]/l,v[1]/l,v[2]/l];
  }
  function croix(a,b,c){
    const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
    const v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  }
  function triangle(tri,a,b,c,na,nb,nc){
    // Les pôles d'une révolution deviennent des éventails, sans faces nulles.
    if(Math.hypot(...croix(a,b,c))>1e-14) tri.push([a,b,c,na,nb,nc]);
  }

  // Profil [rayon,y], parcouru de la face négative vers le roulement.
  // Dérivées tangentes normalisées : lissage indépendant du pas des anneaux.
  function revolution(profil,segments,ferme=true){
    const m=profil.length,points=[],normales=[],tri=[];
    for(let j=0;j<m;j++){
      const p=profil[j];
      const avant=profil[j===0?(ferme?m-1:0):j-1];
      const apres=profil[j===m-1?(ferme?0:m-1):j+1];
      const la=Math.hypot(p[0]-avant[0],p[1]-avant[1]);
      const lb=Math.hypot(apres[0]-p[0],apres[1]-p[1]);
      let dr=(la?(p[0]-avant[0])/la:0)+(lb?(apres[0]-p[0])/lb:0);
      let dy=(la?(p[1]-avant[1])/la:0)+(lb?(apres[1]-p[1])/lb:0);
      if(p[0]===0){dy=0;dr=j===0?1:-1;}
      const len=Math.hypot(dr,dy);
      const nr=dy/len,ny=-dr/len;
      for(let i=0;i<segments;i++){
        const a=TAU*i/segments,cs=Math.cos(a),sn=Math.sin(a);
        points.push([p[0]*cs,p[1],p[0]*sn]);
        normales.push([nr*cs,ny,nr*sn]);
      }
    }
    for(let j=0;j<(ferme?m:m-1);j++){
      const suivant=(j+1)%m;
      for(let i=0;i<segments;i++){
        const k=(i+1)%segments,a=j*segments+i,b=suivant*segments+i;
        const c=suivant*segments+k,d=j*segments+k;
        triangle(tri,points[a],points[b],points[c],normales[a],normales[b],normales[c]);
        triangle(tri,points[a],points[c],points[d],normales[a],normales[c],normales[d]);
      }
    }
    return tri;
  }

  function profilPneu(r,h,niveau){
    const e=h-0.020,epaule=0.060,rs=r-epaule-0.003,t=h-epaule;
    const demi=[[0.201,e-0.003]];
    if(niveau<2){
      demi.push([0.205,e],[0.209,e+0.0026]);
      const pas=niveau===0?[0.12,0.23,0.25,0.27,0.46,0.48,0.50,1]:[0.20,0.44,0.48,0.52,1];
      for(const u of pas){
        // Deux fines nervures moulées, 0,65 mm, intégrées à la peau.
        const bosse=niveau===0?(u===0.25||u===0.48?0.00065:0):(u===0.48?0.00065:0);
        demi.push([0.209+(rs-0.209)*u,e+(h-e)*Math.sin(u*Math.PI/2)+bosse]);
      }
    }else demi.push([rs,h]);
    // Quart de cercle de 60 mm : raccord tangent au flanc et au roulement.
    const arcs=niveau===0?6:niveau===1?3:2;
    for(let i=1;i<=arcs;i++){
      const a=i*Math.PI/(2*arcs);
      demi.push([rs+epaule*Math.sin(a),t+epaule*Math.cos(a)]);
    }
    if(niveau<2) demi.push([r-0.00075,t/2]);
    demi.push([r,0]);
    const profil=demi.map(p=>[p[0],-p[1]]);
    for(let i=demi.length-2;i>=0;i--) profil.push(demi[i]);
    return profil;
  }

  function maillage(points,faces){
    const normales=points.map(()=>[0,0,0]);
    for(const f of faces){
      const n=unitaire(croix(points[f[0]],points[f[1]],points[f[2]]));
      // Pondération par angle : une longue diagonale ne déforme pas le reflet.
      for(let j=0;j<3;j++){
        const i=f[j],p=points[i],a=points[f[(j+1)%3]],b=points[f[(j+2)%3]];
        const u=unitaire(a.map((x,k)=>x-p[k])),v=unitaire(b.map((x,k)=>x-p[k]));
        const angle=Math.acos(Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1]+u[2]*v[2])));
        for(let k=0;k<3;k++) normales[i][k]+=n[k]*angle;
      }
    }
    for(let i=0;i<normales.length;i++) normales[i]=unitaire(normales[i]);
    return faces.map(f=>[points[f[0]],points[f[1]],points[f[2]],normales[f[0]],normales[f[1]],normales[f[2]]]);
  }

  function branche(angle,signe,voile,niveau){
    const longueur=niveau===0?4:niveau===1?2:1;
    const tour=niveau===0?8:niveau===1?4:3;
    const points=[],faces=[];
    for(let j=0;j<=longueur;j++){
      const t=j/longueur,r=0.043+0.153*t;
      const a=angle+0.055*Math.sin(Math.PI*t)+0.018*t;
      const c=Math.cos(a),s=Math.sin(a);
      const y=signe*(voile+(niveau===0?0.048:0.011)*t*t-0.007*Math.sin(Math.PI*t));
      const largeur=0.016+0.008*t*t,epaisseur=0.008-0.002*Math.sin(Math.PI*t);
      for(let k=0;k<tour;k++){
        const q=TAU*k/tour,lat=largeur*Math.cos(q);
        points.push([r*c-lat*s,y+epaisseur*Math.sin(q),r*s+lat*c]);
      }
    }
    for(let j=0;j<longueur;j++) for(let k=0;k<tour;k++){
      const next=(k+1)%tour,a=j*tour+k,b=(j+1)*tour+k;
      const c=(j+1)*tour+next,d=j*tour+next;
      faces.push([a,b,c],[a,c,d]);
    }
    // Les bouchons cachés gardent leurs propres normales, sans pincer le galbe.
    const debut=points.length;
    for(let k=0;k<tour;k++) points.push(points[k].slice());
    const fin=points.length;
    for(let k=0;k<tour;k++) points.push(points[longueur*tour+k].slice());
    for(let k=1;k<tour-1;k++){
      faces.push([debut,debut+k,debut+k+1]);
      faces.push([fin,fin+k+1,fin+k]);
    }
    return maillage(points,faces);
  }

  B.poste['roue']={
    creer(options){
      options=options||{};
      const niveau=options.niveau===1?1:options.niveau===2?2:0;
      const ar=options.essieu==='ar',r=ar?0.410:0.345;
      // Le train arrière de course est plus étroit que la roue d'exposition.
      // Le talon et les branches suivent sa largeur réelle jusque dans les LOD.
      const h=Number.isFinite(options.largeur)&&options.largeur>=.32?options.largeur/2:ar?.260:.170;
      // La lèvre dépasse le talon de 2 mm : son filet usiné reste visible.
      const segments=[72,32,12][niveau],e=h-0.018,voile=e-0.078;
      const pieces=[];
      function ajouter(nom,tri,matiere){
        const m=MAT[matiere];
        pieces.push({nom:'poste-roue-'+nom,tri,mat:m[0],couleur:m[1].slice(),groupe:'roue'});
      }
      ajouter('pneu',revolution(profilPneu(r,h,niveau),segments),'gomme');

      // Barillet ouvert jusqu'au moyeu : aucun disque ne bouche les six jours.
      let barillet;
      if(niveau===0) barillet=[[0.201,-e],[0.201,e],[0.198,e],[0.193,e-0.006],[0.185,voile],[0.185,-voile],[0.193,-e+0.006],[0.198,-e]];
      else if(niveau===1) barillet=[[0.201,-e],[0.201,e],[0.193,e],[0.185,voile],[0.185,-voile],[0.193,-e]];
      else barillet=[[0.196,e],[0.196,-e]];
      ajouter('jante',revolution(barillet,segments,niveau<2),'jante');

      const levres=[];
      for(const signe of [-1,1]){
        const y=signe*e;
        // Seulement six millimètres de métal, le flanc garde sa présence.
        let profil=[[0.199,y-0.0015],[0.205,y-0.001],[0.205,y+0.001],[0.199,y+0.0015]];
        if(niveau===2) profil=signe<0?[[0.196,y],[0.205,y]]:[[0.205,y],[0.196,y]];
        levres.push(...revolution(profil,segments,niveau<2));
        for(let i=0;i<6;i++) ajouter('branche-'+(signe<0?'g':'d')+'-'+(i+1),branche(i*TAU/6,signe,voile,niveau),'jante');
      }
      ajouter('levres',levres,'levre');

      const q=voile+0.006;
      const moyeu=niveau===0?[[0,-q],[0.046,-q],[0.052,-q+0.006],[0.052,q-0.006],[0.046,q],[0,q]]:[[0,-q],[0.052,-q],[0.052,q],[0,q]];
      ajouter('moyeu',revolution(moyeu,niveau===0?32:niveau===1?16:6,false),'jante');
      for(const signe of [-1,1]){
        const bas=signe*(q+0.005)-0.011,haut=bas+0.022;
        let profil=[[0,bas],[0.026,bas],[0.030,bas+0.003],[0.030,haut-0.003],[0.026,haut],[0,haut]];
        if(niveau===2) profil=[[0,bas],[0.030,bas],[0.030,haut],[0,haut]];
        ajouter('ecrou-'+(signe<0?'g':'d'),revolution(profil,6,false),'ecrou');
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
