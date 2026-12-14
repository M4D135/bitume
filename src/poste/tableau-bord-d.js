(function(B){'use strict';B.poste=B.poste||{};
  const NOM='tableau-bord-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const PALETTE={
    email:[18.125,[.026,.023,.020]],
    roule:[7.375,[.032,.029,.026]], vis:[1.125,[.066,.058,.048]],
    fentes:[7,[.012,.011,.010]], ecrous:[1.125,[.113,.098,.079]],
    soufflets:[7.25,[.027,.025,.023]], leviers:[1.125,[.179,.157,.128]],
    craquelures:[7,[.011,.010,.009]], rides:[18.125,[.042,.037,.031]],
    poussiere:[18.125,[.073,.060,.045]], eclats:[1.125,[.117,.102,.083]]
  };
  function alea(graine){
    let s=46;
    if(typeof graine==='number'&&Number.isFinite(graine))s=graine>>>0;
    else if(typeof graine==='string'){s=2166136261;for(let i=0;i<graine.length;i++)s=Math.imul(s^graine.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function tri(p,a,b,c,na,nb,nc){
    const f=unit(cross(sub(b,a),sub(c,a)));
    if(dot(f,add(add(na,nb),nc))<0){[b,c]=[c,b];[nb,nc]=[nc,nb];}
    p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Face vers le pilote (-x), légèrement cintrée, épaisseur réelle 5 mm.
  const X=(z,y)=>.010*(z/.2705)**2+.005*y/.204;
  const bas=z=>.0045+.019*(z/.2705)**2;
  const haut=z=>.204-.085*(z/.2705)**2;
  const face=(z,y,e=0)=>[X(z,y)+e,y,z];
  const normal=(z,s)=>mul(unit([-1,.005/.204,.020*z/.2705**2]),s);
  const trous=[[-.153,.108,.028],[0,.112,.0555],[.153,.108,.028]];
  const limites=[-.2705,-.086,.086,.2705];
  const vis=[[-.239,.084],[-.186,.042],[-.077,.163],[-.079,.039],[.079,.039],[.077,.163],[.186,.042],[.239,.084]];
  const inter=[[-.218,.060],[.218,.060]];
  function bord(col,i,n){
    const k=i%n, cote=Math.floor(i/n), t=k/n, inv=(n-k)/n;
    const u=[t,1,inv,0][cote], v=[0,t,1,inv][cote];
    let z=u===0?limites[col]:u===1?limites[col+1]:limites[col]+(limites[col+1]-limites[col])*u;
    // Les extrémités suivent l'enveloppe du cockpit sans angles pointus.
    if(col===0)z+=.009*(1-u)**5*Math.abs(2*v-1)**6;
    if(col===2)z-=.009*u**5*Math.abs(2*v-1)**6;
    return [z,bas(z)+(haut(z)-bas(z))*v];
  }
  function panneau(p,n){
    const contour=[];
    for(let col=0;col<3;col++){
      const [zc,yc,r]=trous[col], b=[], h=[];
      // Echantillonnage angulaire régulier entre les quatre rayons de coin :
      // les cadrans restent circulaires au LOD, même dans les ailes effilées.
      const angles=Array.from({length:4},(_,j)=>{const [z,y]=bord(col,j*n,n);return Math.atan2(y-yc,z-zc);});
      for(let j=1;j<4;j++)while(angles[j]<=angles[j-1])angles[j]+=TAU;
      angles.push(angles[0]+TAU);
      for(let i=0;i<4*n;i++){
        const j=Math.floor(i/n), t=(i%n)/n, a=angles[j]+(angles[j+1]-angles[j])*t;
        b.push(bord(col,i,n));h.push([zc+r*Math.cos(a),yc+r*Math.sin(a)]);
      }
      for(let i=0;i<b.length;i++){
        const j=(i+1)%b.length, [z,y]=b[i],[Z,Y]=b[j],[u,v]=h[i],[U,V]=h[j];
        const A=face(u,v),B=face(z,y),C=face(Z,Y),D=face(U,V);
        const a=face(u,v,.005),b0=face(z,y,.005),c=face(Z,Y,.005),d=face(U,V,.005);
        quad(p,A,B,C,D,normal(u,1),normal(z,1),normal(Z,1),normal(U,1));
        quad(p,a,b0,c,d,normal(u,-1),normal(z,-1),normal(Z,-1),normal(U,-1));
        const ni=unit([0,yc-v,zc-u]),nj=unit([0,yc-V,zc-U]);
        quad(p,A,D,d,a,ni,nj,nj,ni);
        if(i<n||i>=2*n&&i<3*n||col===0&&i>=3*n||col===2&&i>=n&&i<2*n){
          const no=unit([0,z-Z,Y-y]);
          quad(p,B,b0,c,C,no,no,no,no);
        }
      }
    }
    // Contour unique : bas gauche-droite, droite, haut droite-gauche, gauche.
    for(let c=0;c<3;c++)for(let i=0;i<n;i++)contour.push(bord(c,i,n));
    for(let i=n;i<2*n;i++)contour.push(bord(2,i,n));
    for(let c=2;c>=0;c--)for(let i=2*n;i<3*n;i++)contour.push(bord(c,i,n));
    for(let i=3*n;i<4*n;i++)contour.push(bord(0,i,n));
    return contour;
  }
  function roule(p,path,m){
    const points=[], ns=[], N=path.length;
    for(let i=0;i<N;i++){
      const [z,y]=path[i], a=path[(i+N-1)%N],b=path[(i+1)%N];
      const no=unit([0,a[0]-b[0],b[1]-a[1]]), c=face(z,y,.002);
      for(let j=0;j<m;j++){
        const t=TAU*j/m,n=add([-Math.cos(t),0,0],mul(no,Math.sin(t)));
        points.push(add(c,mul(n,.0045)));ns.push(n);
      }
    }
    for(let i=0;i<N;i++)for(let j=0;j<m;j++){
      const k=i*m+j,l=i*m+(j+1)%m,u=((i+1)%N)*m+j,v=((i+1)%N)*m+(j+1)%m;
      quad(p,points[k],points[u],points[v],points[l],ns[k],ns[u],ns[v],ns[l]);
    }
  }
  // Profil de révolution fermé. Normales séparées aux bouchons et au flanc.
  function tour(p,a,b,profil,n,phase=0){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[0,0,1])),v=cross(w,u);
    const ring=[], radial=[], len=Math.hypot(...sub(b,a));
    for(let j=0;j<n;j++){const t=TAU*j/n+phase;radial.push(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))));}
    for(const [t,r] of profil)ring.push(radial.map(d=>add(add(a,mul(w,t*len)),mul(d,r))));
    const slope=profil.map((q,i)=>{const a=profil[Math.max(0,i-1)],b=profil[Math.min(profil.length-1,i+1)];return (b[1]-a[1])/((b[0]-a[0])*len);});
    const norm=(i,j)=>unit(sub(radial[j],mul(w,slope[i])));
    for(let i=0;i<ring.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;quad(p,ring[i][j],ring[i][k],ring[i+1][k],ring[i+1][j],norm(i,j),norm(i,k),norm(i+1,k),norm(i+1,j));
    }
    for(let j=1;j<n-1;j++){
      const d=mul(w,-1),last=ring.length-1;
      tri(p,ring[0][0],ring[0][j],ring[0][j+1],d,d,d);
      tri(p,ring[last][0],ring[last][j],ring[last][j+1],w,w,w);
    }
  }
  // Petit prisme fermé appliqué à la peinture, sans texture ni décalcomanie.
  function prism(p,poly,e,ep=.0012,plan=null){
    const area=poly.reduce((s,q,i)=>{const r=poly[(i+1)%poly.length];return s+q[0]*r[1]-q[1]*r[0];},0);
    if(area<0)poly=poly.slice().reverse();
    const point=(z,y,d)=>plan===null?face(z,y,d):[plan+d,y,z];
    const a=poly.map(([z,y])=>point(z,y,e)),b=poly.map(([z,y])=>point(z,y,e+ep));
    for(let i=1;i<poly.length-1;i++){
      tri(p,a[0],a[i],a[i+1],normal(poly[0][0],1),normal(poly[i][0],1),normal(poly[i+1][0],1));
      tri(p,b[0],b[i],b[i+1],normal(poly[0][0],-1),normal(poly[i][0],-1),normal(poly[i+1][0],-1));
    }
    for(let i=0;i<poly.length;i++){
      const j=(i+1)%poly.length, d=sub(a[j],a[i]),n=unit([0,-d[2],d[1]]);
      quad(p,a[i],b[i],b[j],a[j],n,n,n,n);
    }
  }
  function trait(p,z,y,Z,Y,l,e,plan=null){
    const d=Math.hypot(Z-z,Y-y),u=-(Y-y)/d*l,v=(Z-z)/d*l;
    prism(p,[[z,y],[Z+u,Y+v],[Z-u,Y-v]],e,plan===null?.0012:.00018,plan);
  }
  function libre(z,y,m){
    return Math.abs(z)<.257-m&&y>bas(z)+.008+m&&y<haut(z)-.008-m&&
      trous.every(([a,b,r])=>Math.hypot(z-a,y-b)>r+.004+m)&&
      vis.every(([a,b])=>Math.hypot(z-a,y-b)>.006+m)&&
      inter.every(([a,b])=>Math.hypot(z-a,y-b)>.014+m);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.55,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine),pieces=[],cache={};
      const piece=k=>{if(!cache[k]){const [mat,couleur]=PALETTE[k];cache[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(cache[k]);}return cache[k];};
      const contour=panneau(piece('email'),loin?3:8);
      roule(piece('roule'),contour,loin?4:8);
      for(const [z,y] of vis){
        const angle=r()*TAU, c=face(z,y,.0002),d=face(z,y,-.0026);
        tour(piece('vis'),c,d,loin?[[0,.0036],[1,.0032]]:[[0,.0041],[.65,.0041],[1,.0033]],loin?6:12,angle);
        if(!loin){
          const u=Math.cos(angle),v=Math.sin(angle),l=.00265,w=.00039;
          const poly=[[-l,-w],[l,-w],[l,w],[-l,w]].map(([a,b])=>[z+a*u-b*v,y+a*v+b*u]);
          prism(piece('fentes'),poly,-.00004,.00018,d[0]);
        }
      }
      for(let i=0;i<2;i++){
        const [z,y]=inter[i],a=face(z,y,.0001),b=face(z,y,-.0031),c=face(z,y,-.0065);
        tour(piece('ecrous'),a,b,[[0,.009],[1,.0085]],loin?4:8,Math.PI/4);
        tour(piece('soufflets'),b,c,[[0,.0063],[1,.0042]],loin?4:10);
        const d=add(c,[-.015,i===0?.013:-.010,.0015*(i?1:-1)]);
        tour(piece('leviers'),c,d,loin?[[0,.0026],[1,.0031]]:[[0,.0025],[.7,.0025],[.86,.0034],[1,.0030]],loin?4:10);
      }
      if(!loin){
        // Craquelure de retrait en petites cellules incomplètes ; les arêtes
        // légèrement plus claires sont des lèvres de peinture, non des traits imprimés.
        for(let i=0,poses=0;i<240&&poses<20;i++){
          const z=(r()-.5)*.49,y=bas(z)+r()*(haut(z)-bas(z));
          if(!libre(z,y,.010))continue;
          poses++;
          const a=r()*TAU,R=.0022+r()*.0032,points=[];
          for(let j=0;j<5;j++){
            const t=a+j*TAU/5+.65*(r()-.5),L=R*(.45+.9*r());
            points.push([z+Math.cos(t)*L,y+Math.sin(t)*L]);
          }
          // Des tronçons brisés, jonctions en Y et cellules ouvertes ; aucun motif répété.
          const l=.00008+r()*.00012;
          for(let j=0;j<4;j++){
            const A=points[j],B=points[j+1];
            trait(piece('craquelures'),...A,...B,l*(.65+.35*r()),-.00016);
          }
          const A=points[1],B=points[2],C=points[3];
          if(poses%3===0)trait(piece('craquelures'),...points[4],...points[0],l*.65,-.00017);
          const t=Math.atan2(A[1]-y,A[0]-z)+.7*(r()-.5);
          const k=.0015+r()*.0025;
          trait(piece('craquelures'),...A,A[0]+k*Math.cos(t),A[1]+k*Math.sin(t),l*.65,-.00015);
          const t2=Math.atan2(C[1]-y,C[0]-z)+.5*(r()-.5);
          if(poses%2===0)trait(piece('craquelures'),...C,C[0]+.002*Math.cos(t2),C[1]+.002*Math.sin(t2),l*.55,-.00015);
          else trait(piece('rides'),A[0]+.00024,A[1]+.00018,B[0]+.00024,B[1]+.00018,l*.65,-.00023);
        }
        // Poussière fine et ponctuelle, concentrée au pied du panneau.
        for(let i=0,poses=0;i<300&&poses<80;i++){
          const z=(r()-.5)*.51,y=bas(z)+r()*(haut(z)-bas(z))*(i%3===0?.35:1);
          if(!libre(z,y,.002))continue;
          poses++;
          const w=.00022+r()*.00065,h=w*(.4+r()*.55),a=r()*TAU;
          const poly=Array.from({length:3},(_,j)=>{const t=a+j*TAU/3;return [z+Math.cos(t)*w,y+Math.sin(t)*h];});
          prism(piece(i%11===0?'rides':'poussiere'),poly,-.00012,.0012);
        }
        for(const [z,y] of vis){
          const a=r()*TAU,Z=z+.0072*Math.cos(a),Y=y+.0072*Math.sin(a);
          if(libre(Z,Y,.0004))trait(piece('eclats'),Z,Y,Z+.0015*Math.cos(a+.6),Y+.0015*Math.sin(a+.6),.00022,-.00024);
        }
      }
      // Au LOD éloigné, recale le point bas malgré le contour moins échantillonné.
      if(loin){
        const points=new Set();let min=Infinity;
        for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){points.add(t[i]);min=Math.min(min,t[i][1]);}
        for(const p of points)p[1]-=min;
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
