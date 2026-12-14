(function(B){
  'use strict';
  B.poste=B.poste||{};
  const NOM='feu-pluie-c', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  // Normales pondérées par angle, lissage limité aux raccords doux.
  function mesh(piece,p,f){
    const n=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    const voisins=p.map(()=>[]);
    f.forEach((t,i)=>t.forEach((k,j)=>{
      const a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
      voisins[k].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((t,i)=>piece.tri.push([...t.map(k=>p[k]),...t.map(k=>{
      const v=[0,0,0];
      for(const [j,w] of voisins[k])if(dot(n[i],n[j])>.54)for(let a=0;a<3;a++)v[a]+=n[j][a]*w;
      return unit(v);
    })]));
  }
  // Sections rectangulaires arrondies dans YZ, ordonnées de l'arrière vers l'avant (+X).
  function coque(piece,cy,cz,sections,n){
    const p=[],f=[],m=4*n;
    for(const [x,h,w,r] of sections){
      for(let q=0;q<4;q++)for(let j=0;j<n;j++){
        const a=(q+j/(n-1))*Math.PI/2;
        p.push([x,cy+(q===0||q===3?1:-1)*(h-r)+r*Math.cos(a),cz+(q<2?1:-1)*(w-r)+r*Math.sin(a)]);
      }
    }
    for(let k=0;k<sections.length-1;k++)for(let j=0;j<m;j++){
      const a=k*m+j,b=k*m+(j+1)%m;
      f.push([a,b,b+m],[a,b+m,a+m]);
    }
    const first=p.length,last=first+1,end=(sections.length-1)*m;
    p.push([sections[0][0],cy,cz],[sections.at(-1)[0],cy,cz]);
    for(let j=0;j<m;j++){
      const b=(j+1)%m;f.push([first,b,j],[last,end+j,end+b]);
    }
    mesh(piece,p,f);
  }
  // Surface optique : chaque strie est un véritable bombement cylindrique,
  // fondu dans le chanfrein périphérique. Le dos est fermé, non une carte alpha.
  function optique(piece,loin){
    const nz=loin?8:48,ys=loin?[-1,0,1]:[-1,-.87,-.57,0,.57,.87,1];
    const ny=ys.length,h=.023,w=.0485,r=.006,cy=.043,p=[],f=[];
    const id=(i,j)=>i*ny+j;
    for(let i=0;i<=nz;i++){
      const u=2*i/nz-1,z=w*u;
      const a=Math.max(0,Math.abs(z)-(w-r));
      const hauteur=h-r+Math.sqrt(Math.max(0,r*r-a*a));
      for(const v of ys){
        const t=Math.min(1,(1-Math.abs(v))/.25,(1-Math.abs(u))/.12);
        const bord=t*t*(3-2*t);
        const couronne=.0016*(1-u*u)*(1-v*v);
        const relief=loin?.0005:.00115*(.5+.5*Math.cos(TAU*12*i/nz));
        const x=-.026-bord*(.0018+couronne+relief);
        p.push([x,cy+v*hauteur,z]);
      }
    }
    for(let i=0;i<nz;i++)for(let j=0;j<ny-1;j++){
      const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
      f.push([a,b,c],[a,c,d]);
    }
    const contour=[];
    for(let i=0;i<nz;i++)contour.push(id(i,0));
    for(let j=0;j<ny-1;j++)contour.push(id(nz,j));
    for(let i=nz;i>0;i--)contour.push(id(i,ny-1));
    for(let j=ny-1;j>0;j--)contour.push(id(0,j));
    const base=p.length;
    for(const k of contour)p.push([-.0215,p[k][1],p[k][2]]);
    const centre=p.length;p.push([-.0215,cy,0]);
    for(let i=0;i<contour.length;i++){
      const j=(i+1)%contour.length,a=contour[i],b=contour[j];
      f.push([b,a,base+i],[b,base+i,base+j],[centre,base+j,base+i]);
    }
    mesh(piece,p,f);
  }
  // Patte pliée en L, véritable section de tôle et congé au coude.
  function patte(piece,loin){
    const contour=loin?[[.009,0],[.035,0],[.035,.004],[.013,.004],[.013,.048],[.009,.048]]:
      [[.009,.0015],[.0105,0],[.033,0],[.035,.0015],[.035,.004],[.016,.004],[.014,.005],[.013,.007],[.013,.047],[.0115,.048],[.009,.047]];
    const p=[],f=[],m=contour.length,cx=.011,cy=.002;
    const sections=loin?[[-.023,1],[.023,1]]:[[-.024,.98],[-.023,1],[.023,1],[.024,.98]];
    for(const [z,s] of sections)for(const [x,y] of contour)p.push([cx+s*(x-cx),cy+s*(y-cy),z]);
    for(let k=0;k<sections.length-1;k++)for(let j=0;j<m;j++){
      const a=k*m+j,b=k*m+(j+1)%m;f.push([a,b,b+m],[a,b+m,a+m]);
    }
    const a=p.length,b=a+1,k=(sections.length-1)*m;
    p.push([cx,cy,sections[0][0]],[cx,cy,sections.at(-1)[0]]);
    for(let j=0;j<m;j++){const h=(j+1)%m;f.push([a,h,j],[b,k+j,k+h]);}
    mesh(piece,p,f);
  }
  function vis(piece,y,z,arriere){
    const p=[],f=[],n=arriere?8:12;
    const sections=arriere?[[.0125,.0025],[.0148,.0025],[.0152,.0019]]:[[-.024,.00145],[-.0236,.00185],[-.020,.00185]];
    for(const [x,r] of sections)for(let j=0;j<n;j++){
      const a=TAU*j/n;p.push([x,y+r*Math.cos(a),z+r*Math.sin(a)]);
    }
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    p.push([sections[0][0],y,z],[sections[2][0],y,z]);
    for(let j=0;j<n;j++){const b=(j+1)%n;f.push([3*n,b,j],[3*n+1,2*n+j,2*n+b]);}
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.15,souplesse:0,rayon:.065,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?2:4;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const boitier=piece('boitier',7.375,[.022,.023,.025]);
      coque(boitier,.043,0,loin?[[-.021,.028,.054,.005],[.004,.029,.055,.006],[.011,.025,.051,.005]]:[[-.022,.027,.053,.005],[-.020,.029,.055,.006],[.004,.029,.055,.006],[.011,.025,.051,.005]],n);
      const joint=piece('joint',7.25,[.009,.010,.012]);
      coque(joint,.043,0,loin?[[-.023,.0245,.052,.006],[-.020,.025,.0525,.006]]:[[-.024,.0245,.0515,.006],[-.023,.025,.0525,.006],[-.020,.025,.0525,.006]],n);
      optique(piece('lentille',16,[.48,.012,.008]),loin);
      const support=piece('support',7,[.042,.039,.036]);
      patte(support,loin);
      if(!loin){
        const fix=piece('vis',1.125,[.19,.17,.15]);
        for(const z of [-.0515,.0515])vis(fix,.043,z,false);
        for(const z of [-.013,.013])vis(fix,.033,z,true);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
