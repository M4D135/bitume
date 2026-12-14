(function(B){'use strict';B.poste=B.poste||{};
  const NOM='vis-chape-harbordee', R=.004, SOL=.0012, TAU=2*Math.PI;
  const palette={tole:[17,[.083,.103,.105]],contact:[7,[.017,.020,.021]],
    chrome:[1.25,[.57,.60,.63]],depot:[7,[.031,.028,.024]],eclats:[1.125,[.105,.115,.118]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function tirage(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // L'orientation est choisie par la normale extérieure de la surface, pas
  // par le centre du volume : la rainure concave reste correctement orientée.
  function tri(p,a,b,c,na,nb,nc){
    const f=cross(sub(b,a),sub(c,a));
    if(dot(f,na)+dot(f,nb)+dot(f,nc)<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  const haut=[0,1,0],bas=[0,-1,0];
  function disque(p,anneau,centre,n){for(let i=0;i<anneau.length;i++)tri(p,centre,anneau[i],anneau[(i+1)%anneau.length],n,n,n);}
  function cylindre(p,x,z,rx,rz,y0,y1,n,angle){
    const c=Math.cos(angle),s=Math.sin(angle),a=[],b=[],norm=[];
    for(let i=0;i<n;i++){const t=TAU*i/n,u=Math.cos(t),v=Math.sin(t),xx=rx*u,zz=rz*v;
      a.push([x+c*xx-s*zz,y0,z+s*xx+c*zz]);b.push([x+c*xx-s*zz,y1,z+s*xx+c*zz]);
      norm.push(unit([c*u/rx-s*v/rz,0,s*u/rx+c*v/rz]));}
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,a[i],a[j],b[j],b[i],norm[i],norm[j],norm[j],norm[i]);}
    disque(p,a,[x,y0,z],bas);disque(p,b,[x,y1,z],haut);
  }
  function tole(p,loin){
    const contour=(x,z,c,y)=>[[-x+c,y,-z],[x-c,y,-z],[x,y,-z+c],[x,y,z-c],[x-c,y,z],[-x+c,y,z],[-x,y,z-c],[-x,y,-z+c]];
    const a=contour(.033,.0155,.002,0),b=contour(.033,.0155,.002,loin?SOL:.00094),d=loin?b:contour(.03275,.01525,.0018,SOL);
    disque(p,a,[0,0,0],bas);disque(p,d,[0,SOL,0],haut);
    for(let i=0;i<8;i++){const j=(i+1)%8,dx=b[j][0]-b[i][0],dz=b[j][2]-b[i][2],n=unit([dz,0,-dx]);
      quad(p,a[i],a[j],b[j],b[i],n,n,n,n);
      if(!loin){const nn=unit([n[0],.95,n[2]]);quad(p,b[i],b[j],d[j],d[i],nn,nn,nn,nn);}}
  }
  function tete(p,x,z,angle,r,loin){
    const c=Math.cos(angle),s=Math.sin(angle),n=loin?3:20,k=loin?1:5;
    const w=.00052+.000055*r(),h=.00155+.00014*r(),y=SOL+.00055;
    const sphere=(R*R+h*h)/(2*h),origine=Math.sqrt(sphere*sphere-R*R),a0=Math.asin(w/R);
    const pos=(u,v,t)=>[x+c*u-s*v,t,z+s*u+c*v];
    const nor=(u,v,t)=>unit([c*u-s*v,t,s*u+c*v]);
    const hauteur=(u,v)=>y+Math.sqrt(Math.max(0,sphere*sphere-u*u-v*v))-origine;
    const arcs=[],interieurs=[];
    for(const signe of [1,-1]){
      const bord=[],fond=[],rang=[],norm=[];
      for(let j=0;j<=n;j++){
        const t=a0+(Math.PI-2*a0)*j/n,u=R*Math.cos(t),ext=signe*R*Math.sin(t),v=signe*w;
        const fin=j===0||j===n,ligne=[],nl=[];
        const usure=loin?0:(.000032+.000085*r())*(.25+.75*Math.sin(j*1.72)**2);
        for(let l=0;l<=k;l++){
          const vv=fin?v:v+(ext-v)*l/k;
          const yy=fin||l===k?y:hauteur(u,vv)-usure*(1-l/k)**2*Math.min(1,(Math.abs(ext-v)/.0007));
          ligne.push(pos(u,vv,yy));nl.push(nor(u,vv,Math.sqrt(Math.max(0,sphere*sphere-u*u-vv*vv))));
        }
        rang.push(ligne);norm.push(nl);bord.push(ligne[k]);fond.push(fin?ligne[0]:pos(u,v,y));
      }
      const paroi=nor(0,-signe,0);
      for(let j=0;j<n;j++){
        for(let l=0;l<k;l++){
          const a=rang[j][l],b=rang[j+1][l],d=rang[j][l+1],e=rang[j+1][l+1];
          if(j!==n-1)tri(p,a,b,e,norm[j][l],norm[j+1][l],norm[j+1][l+1]);
          if(j!==0)tri(p,a,e,d,norm[j][l],norm[j+1][l+1],norm[j][l+1]);
        }
        if(j!==n-1)tri(p,fond[j],fond[j+1],rang[j+1][0],paroi,paroi,paroi);
        if(j!==0)tri(p,fond[j],rang[j+1][0],rang[j][0],paroi,paroi,paroi);
      }
      arcs.push(bord);interieurs.push(fond);
    }
    const gauche=pos(-R,0,y),droite=pos(R,0,y);
    const unir=parties=>[...parties[0],gauche,...parties[1].slice().reverse(),droite];
    const contour=unir(arcs),fond=unir(interieurs);
    disque(p,fond,pos(0,0,y),haut);
    const pied=contour.map(q=>[x+(q[0]-x)*.91,SOL+.000045,z+(q[2]-z)*.91]);
    const milieu=contour.map(q=>[q[0],SOL+.00029,q[2]]);
    for(let i=0;i<contour.length;i++){
      const j=(i+1)%contour.length,a=contour[i],b=contour[j];
      const na=unit([a[0]-x,0,a[2]-z]),nb=unit([b[0]-x,0,b[2]-z]);
      if(loin)quad(p,pied[i],pied[j],b,a,na,nb,nb,na);
      else{
        const ba=unit([na[0],-.9,na[2]]),bb=unit([nb[0],-.9,nb[2]]);
        quad(p,pied[i],pied[j],milieu[j],milieu[i],ba,bb,nb,na);
        quad(p,milieu[i],milieu[j],b,a,na,nb,nb,na);
      }
    }
    disque(p,pied,pos(0,0,SOL+.000045),bas);
    return {y,w};
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.074,souplesse:0,rayon:.037,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=tirage(seed(o.graine)),pieces=[],index={};
      const piece=nom=>{if(!index[nom]){const [mat,couleur]=palette[nom];index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[nom]);}return index[nom];};
      tole(piece('tole'),loin);
      const centres=[[-.022,-.007],[0,-.007],[.022,-.007],[-.011,.007],[.011,.007]];
      for(const [x,z] of centres){const angle=r()*TAU;
        cylindre(piece('contact'),x+.00010,z+.00008,.00419,.00419,SOL,SOL+.000045,loin?8:20,angle);
        const {y,w}=tete(piece('chrome'),x,z,angle,r,loin);
        if(!loin){
          // Résidu terne au fond de la vraie fente, sans masquer ses parois.
          cylindre(piece('depot'),x,z,.00322,w*.75,y,y+.000018,12,angle);
          // Éclats de peinture minuscules aux abords des têtes, pas de motif imprimé.
          for(let j=0;j<2;j++){const az=angle+1.3+j*2.7+.3*r(),d=.0043+.0005*r();
            cylindre(piece('eclats'),x+d*Math.cos(az),z+d*Math.sin(az),.00026+.00019*r(),.000093,SOL,SOL+.000012,4,az+.6);}
        }
      }return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
