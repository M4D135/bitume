(function(B){'use strict';B.poste=B.poste||{};
  const NOM='feu-pluie-b', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function alea(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Normales par angle de coin : pas de facette diagonale sur les surfaces moulées.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),v=sub(p[t[(j+2)%3]],p[a]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)n[a][k]+=d[k]*w;
      }
    }
    const l=n.map(unit);
    for(const t of f)piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>l[i])));
  }
  // Anneaux en plan YZ, ordre positif autour de +X. Les stations sont croissantes en X.
  function coque(piece,stations,coins,cy,cz,defaut){
    const p=[],f=[],m=4*coins;
    for(const [x,w,h,r] of stations){
      for(let q=0;q<4;q++)for(let j=0;j<coins;j++){
        const t=(q+(coins===1?.5:j/(coins-1)))*Math.PI/2;
        const sy=q===0||q===3?1:-1,sz=q<2?1:-1;
        p.push([x,cy+sy*(h-r)+r*Math.cos(t)+defaut*Math.sin(t),cz+sz*(w-r)+r*Math.sin(t)]);
      }
    }
    for(let k=0;k<stations.length-1;k++)for(let j=0;j<m;j++){
      const a=k*m+j,b=k*m+(j+1)%m,c=b+m,d=a+m;f.push([a,b,c],[a,c,d]);
    }
    const debut=p.length; p.push([stations[0][0],cy,cz],[stations.at(-1)[0],cy,cz]);
    const fin=(stations.length-1)*m;
    for(let j=0;j<m;j++){const k=(j+1)%m;f.push([debut,k,j],[debut+1,fin+j,fin+k]);}
    mesh(piece,p,f);
  }
  function boulon(piece,x,y,z,r,lon,n,angle){
    const p=[],f=[];
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){
      const t=angle+TAU*j/n;p.push([x+k*lon,y+r*Math.cos(t),z+r*Math.sin(t)]);
    }
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,k+n],[j,k+n,j+n]);}
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[n,n+j,n+j+1]);
    mesh(piece,p,f);
  }
  // Lentille pleine, moulée : rayures cylindriques réelles, pas de texture ni de cartes.
  // La grille arrière est fermée par un dos plan et une jupe périphérique.
  function optique(piece,loin,r,cy,cz){
    const w=.0515,h=.0255, nb=loin?5:13, seg=loin?2:4, ny=loin?2:6;
    const p=[],f=[],zs=[],ray=[];
    const bornes=[-1];for(let k=1;k<nb;k++)bornes.push(-1+2*(k+.12*(r()-.5))/nb);bornes.push(1);
    for(let k=0;k<nb;k++){
      const amp=(.0014+.0006*r())*(1-.12*Math.abs(k/(nb-1)*2-1));
      for(let j=0;j<seg;j++){
        const t=j/seg;zs.push(w*(bornes[k]+(bornes[k+1]-bornes[k])*t));ray.push(amp*Math.sin(Math.PI*t));
      }
    }
    zs.push(w);ray.push(0);
    const nz=zs.length;
    for(let j=0;j<=ny;j++)for(let k=0;k<nz;k++){
      const z=zs[k],u=z/w,v=loin?j-1:[-1,-.88,-.50,0,.48,.86,1][j];
      const coin=.0045, dz=Math.max(0,Math.abs(z)-(w-coin));
      const hauteur=h-coin+Math.sqrt(Math.max(0,coin*coin-dz*dz));
      const y=v*hauteur;
      const bombement=.0010*(1-u*u)+.0010*(1-v*v);
      const ourlet=!loin&&(j===1||j===5)?(.00042+.00008*Math.sin(6*u+2*v)):0;
      p.push([-.030-bombement-ourlet-ray[k]*(.30+.70*Math.min(1,5*(1-Math.abs(v)))),cy+y+.00035*u,cz+z+.00018*v*(1-u*u)]);
    }
    for(let j=0;j<ny;j++)for(let k=0;k<nz-1;k++){
      const a=j*nz+k,b=a+1,c=b+nz,d=a+nz;f.push([a,b,c],[a,c,d]);
    }
    const bord=[];for(let k=0;k<nz;k++)bord.push(k);
    for(let j=1;j<=ny;j++)bord.push(j*nz+nz-1);
    for(let k=nz-2;k>=0;k--)bord.push(ny*nz+k);
    for(let j=ny-1;j>0;j--)bord.push(j*nz);
    const b0=p.length;
    for(const i of bord)p.push([-.024,p[i][1],p[i][2]]);
    const centre=p.length;p.push([-.024,cy,cz]);
    for(let i=0;i<bord.length;i++){
      const j=(i+1)%bord.length,a=bord[i],b=bord[j],c=b0+j,d=b0+i;
      f.push([b,a,d],[b,d,c],[centre,c,d]);
    }
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.15,souplesse:0,rayon:.068,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine);
      const pieces=[],p=(suffixe,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+suffixe,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
      const cy=.043,cz=.0007*(r()-.5),d=.0007*(r()-.5);
      const c=loin?2:4;
      coque(p('boitier',7.375,[.018,.019,.022]),(loin?[[-.026,.053,.028,.004],[-.021,.055,.030,.005],[.007,.050,.026,.004]]:[[-.026,.053,.028,.004],[-.021,.055,.030,.005],[.003,.053,.028,.004],[.007,.050,.026,.004]]),c,cy,0,d);
      coque(p('joint',7.25,[.009,.008,.008]),[[-.030,.053,.027,.003],[-.026,.0535,.028,.003]],loin?1:c,cy,cz,d*.5);
      optique(p('lentille',16,[.36,.008,.006]),loin,r,cy,cz);
      coque(p('support',17,[.031,.033,.036]),[[.003,.027,.018,.002],[.017,.026,.019,.002]],loin?1:3,.020,.0005,d*.4);
      coque(p('embase',7.375,[.018,.019,.022]),[[.008,.022,.003,.001],[.026,.023,.003,.001]],loin?2:3,.003,0,0);
      if(!loin){
        const vis=p('fixations',1.125,[.18,.16,.14]);
        for(const z of [-.018,.019])boulon(vis,.017,.017,z,.003,.0022,8,r()*.45);
        const raid=p('raidisseurs',7.375,[.022,.023,.025]);
        for(const z of [-.035,.037])coque(raid,[[.006,.003,.016,.001],[.009,.0023,.014,.001]],2,.045,z,d*.4);
        boulon(p('passe-fil',7.25,[.012,.013,.014]),.007,.054,-.008,.005,.006,10,.1);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
