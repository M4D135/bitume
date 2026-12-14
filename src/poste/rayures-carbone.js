(function(B){'use strict';B.poste=B.poste||{};
  // Décalque géométrique de vernis : plan tangent x/z, y=0 au contact.
  // Les fibres restent visibles dans les éclats, sans plaque support imposée.
  const NOM='rayures-carbone';
  const PALETTE={
    voile:[17,[.21,.22,.21]], blanc:[18.125,[.43,.44,.42]],
    fin:[17,[.10,.115,.12]], bord:[18.125,[.19,.18,.165]],
    brut:[7.125,[.025,.028,.032]], fibre:[7,[.078,.087,.094]], 'fibre-claire':[7,[.12,.13,.14]]
  };
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 148;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d);};
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  // Un ruban fermé en section triangulaire : deux versants du vernis et un fond.
  // Le sommet est lissé, les bords de contact conservent leur pli.
  function ruban(p,x,z,a,L,w,h,base,n,phase,bend){
    const dx=Math.cos(a),dz=Math.sin(a),sx=-dz,sz=dx;
    const pts=(t,d,y)=>[x+dx*L*(t-.5)+sx*d,y,z+dz*L*(t-.5)+sz*d];
    const debut=pts(0,0,base),fin=pts(1,0,base),sections=[];
    const bas=[0,-1,0];
    for(let i=1;i<=n;i++){
      const t=i/(n+1),env=Math.pow(Math.sin(Math.PI*t),.72),
        courbe=bend*Math.sin(Math.PI*t)+w*.42*Math.sin(phase+t*13)*env,
        demi=w*env*(.72+.25*Math.sin(phase+t*17)+.03*Math.sin(phase*2+t*31));
      const l=pts(t,courbe-demi,base),r=pts(t,courbe+demi,base),m=pts(t,courbe,base+h*env);
      // Normales des bords légèrement inclinées; interpolation vers la crête.
      const nl=unit([sx*-h*.35,demi,sz*-h*.35]),nr=unit([sx*h*.35,demi,sz*h*.35]);
      sections.push({l,r,m,nl,nr});
    }
    const haut=[0,1,0];
    const premier=sections[0],dernier=sections[n-1];
    face(p,debut,premier.m,premier.l,haut,haut,premier.nl);
    face(p,debut,premier.r,premier.m,haut,premier.nr,haut);
    face(p,debut,premier.l,premier.r,bas,bas,bas);
    for(let i=1;i<n;i++){
      const a=sections[i-1],b=sections[i];
      face(p,a.l,a.m,b.m,a.nl,haut,haut);face(p,a.l,b.m,b.l,a.nl,haut,b.nl);
      face(p,a.m,a.r,b.r,haut,a.nr,b.nr);face(p,a.m,b.r,b.m,haut,b.nr,haut);
      face(p,a.r,a.l,b.l,bas,bas,bas);face(p,a.r,b.l,b.r,bas,bas,bas);
    }
    face(p,dernier.l,dernier.m,fin,dernier.nl,haut,haut);
    face(p,dernier.m,dernier.r,fin,haut,dernier.nr,haut);
    face(p,dernier.r,dernier.l,fin,bas,bas,bas);
  }
  // Coque très mince fermée, irrégulière, pointe haute arrondie par les normales.
  function eclat(p,x,z,rx,rz,a,rad,base,h){
    const c=[x,base+h,z],b=[x,base,z],ring=[];
    for(let i=0;i<rad.length;i++){
      const t=a+2*Math.PI*i/rad.length;
      ring.push([x+rx*rad[i]*Math.cos(t),base+h*.25,z+rz*rad[i]*Math.sin(t)]);
    }
    for(let i=0;i<ring.length;i++){
      const u=ring[i],v=ring[(i+1)%ring.length];
      const nu=unit([(u[0]-x)*h,Math.max(rx,rz)**2,(u[2]-z)*h]);
      const nv=unit([(v[0]-x)*h,Math.max(rx,rz)**2,(v[2]-z)*h]);
      face(p,c,v,u,[0,1,0],nv,nu);face(p,b,u,v);
    }
  }
  // Anneau réellement creux : le fond de fibre est plus bas que le bord.
  function couronne(p,x,z,rx,rz,a,rad,inter){
    const ext=[],int=[],eb=[],ib=[];
    for(let i=0;i<rad.length;i++){
      const t=a+2*Math.PI*i/rad.length,u=rx*rad[i]*Math.cos(t),v=rz*rad[i]*Math.sin(t);
      ext.push([x+u,.000018,z+v]);int.push([x+u*inter[i],.000065+.000020*(1-inter[i]),z+v*inter[i]]);
      eb.push([x+u,0,z+v]);ib.push([x+u*inter[i],0,z+v*inter[i]]);
    }
    const h=[0,1,0],b=[0,-1,0];
    for(let i=0;i<rad.length;i++){
      const j=(i+1)%rad.length;
      face(p,ext[i],int[j],ext[j],h,h,h);face(p,ext[i],int[i],int[j],h,h,h);
      face(p,eb[i],eb[j],ib[j],b,b,b);face(p,eb[i],ib[j],ib[i],b,b,b);
      face(p,ext[i],ext[j],eb[j]);face(p,ext[i],eb[j],eb[i]);
      face(p,int[i],ib[j],int[j]);face(p,int[i],ib[i],ib[j]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.22,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},s=seed(o.graine),loin=o.niveau===1;
      const pieces=[],table=Object.create(null);
      const piece=k=>{if(!table[k]){const [mat,couleur]=PALETTE[k];table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[k]);}return table[k];};
      const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const groupes=[[-.064,-.037,-.35], [.057,.043,-.27], [.025,-.054,-.41]];
      for(let g=0;g<groupes.length;g++){
        const [cx,cz,az]=groupes[g],r=tirage(1,g),a=az+(r()-.5)*.12;
        for(let i=0;i<5;i++){
          const q=tirage(2,g*5+i),d=(i-2)*(.0021+.0029*q()),
            x=cx-Math.sin(a)*d+(q()-.5)*.018,z=cz+Math.cos(a)*d+(q()-.5)*.0015,
            L=.05+.10*q(),w=.00010+.00029*q(),phase=q()*6.283,bend=(q()-.5)*.0032;
          if(loin&&i!==1&&i!==3)continue;
          ruban(piece(i===1?'blanc':i===3?'voile':'fin'),x,z,a+(q()-.5)*.04,L,w,.000045,0,loin?2:9,phase,bend);
        }
      }
      const centres=[[-.104,-.055],[.076,.071],[.063,-.069]];
      for(let i=0;i<centres.length;i++){
        const r=tirage(3,i),x=centres[i][0]+(r()-.5)*.007,z=centres[i][1]+(r()-.5)*.007,
          rx=.0028+.0016*r(),rz=rx*(.5+.35*r()),a=r()*6.283;
        const rad=Array.from({length:10},()=>.48+.52*r());
        const inter=rad.map(()=>.68+.26*r());
        if(loin){
          const R=rad.filter((_,k)=>k%2===0),I=inter.filter((_,k)=>k%2===0);
          eclat(piece('bord'),x,z,rx,rz,a,R,0,.000045);
          eclat(piece('brut'),x,z,rx,rz,a,R.map((v,k)=>v*I[k]),.000046,.000020);
        }else{
          couronne(piece('bord'),x,z,rx,rz,a,rad,inter);
          eclat(piece('brut'),x,z,rx,rz,a,rad.map((v,k)=>v*inter[k]*1.015),0,.000031);
        }
        if(!loin){
          // Sept fibres courtes de deux orientations, tronquées au contour
          // irrégulier du fond pour éviter des brins flottant sur le vernis.
          const R=Math.min(...rad.map((v,k)=>v*inter[k]))*Math.min(rx,rz)*Math.cos(Math.PI/10);
          const contour=rad.map((v,k)=>{const t=a+2*Math.PI*k/rad.length;return [rx*v*inter[k]*Math.cos(t),rz*v*inter[k]*Math.sin(t)];});
          for(let k=0;k<7;k++){
            const az=.68+(k>=5?Math.PI/2:0)+(r()-.5)*.11,dx=Math.cos(az),dz=Math.sin(az),
              f=k<5?(k-2)*R*.35:(k-5.5)*R*.58,ox=-dz*f,oz=dx*f;
            let lo=-Infinity,hi=Infinity;
            for(let j=0;j<contour.length;j++){
              const u=contour[j],v=contour[(j+1)%contour.length],ex=v[0]-u[0],ez=v[1]-u[1],det=dx*ez-dz*ex;
              if(Math.abs(det)<1e-12)continue;
              const qx=u[0]-ox,qz=u[1]-oz,t=(qx*ez-qz*ex)/det,l=(qx*dz-qz*dx)/det;
              if(l<0||l>1)continue;
              if(t<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
            }
            // Les extrémités déchirées n'atteignent jamais le bord de l'éclat.
            const t0=lo*(.57+.32*r()),t1=hi*(.57+.32*r()),m=(t0+t1)*.5,L=(t1-t0)*(k<5?1:.49);
            ruban(piece(k%3===0?'fibre-claire':'fibre'),x+ox+dx*m,z+oz+dz*m,az,L,.000030+.000035*r(),.000010,.000032,2,r()*6.283,0);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
