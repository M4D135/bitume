(function(B){'use strict';B.poste=B.poste||{};
  // 05-pause : arche noire derrière le volant, gros cadran entre deux petits.
  // Les trois alésages sont traversants ; les instruments viennent en applique.
  // Face pilote vers -x, largeur suivant z, point bas y=0 (mètres).
  const NOM='tableau-bord-a', R=.0035, W=.275-R, TAU=2*Math.PI;
  const trous=[[0,.073,.0525],[-.089,.071,.026],[.089,.071,.026]];
  const vis=[[-.067,.121],[.067,.121],[-.078,.026],[.078,.026],[-.235,.065],[.235,.065],[-.153,.038],[.153,.038]];
  const bascules=[[-.174,.075],[.174,.075]];
  const palette={
    tole:[7.375,[.018,.017,.015]], relief:[7.375,[.023,.021,.018]],
    cretes:[7,[.027,.024,.021]], vis:[17,[.033,.030,.026]],
    fentes:[7,[.007,.007,.006]], rondelles:[7.25,[.019,.018,.016]],
    ecrous:[1.125,[.115,.102,.088]], leviers:[1.125,[.21,.19,.16]],
    embouts:[7.375,[.035,.031,.027]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>t===0?a:t===1?b:a+(b-a)*t;
  const bas=z=>R+.024*(z/W)**2;
  const haut=z=>.155-.081*(Math.abs(z)/W)**1.55;
  const xFace=(z,y)=>.12*y-.025*(z/W)**2;
  const normale=(z,s=1)=>unit([-s,.12*s,-.05*z/(W*W)*s]);
  const pt=(q,d=0)=>[xFace(q[0],q[1])+d,q[1],q[0]];
  const coupe=(z,t)=>[Math.abs(z)===W?z-Math.sign(z)*.006*(2*t-1)**6:z,mix(bas(z),haut(z),t)];
  function tri(p,a,b,c,na,nb,nc){
    const n=cross(sub(b,a),sub(c,a));
    if(dot(n,add(add(na,nb),nc))<0) p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  function face(p,a,b,c,d,arriere){
    const dep=arriere?2*R:0,s=arriere?-1:1;
    quad(p,pt(a,dep),pt(b,dep),pt(c,dep),pt(d,dep),normale(a[0],s),normale(b[0],s),normale(c[0],s),normale(d[0],s));
  }
  // Profils de révolution fermés. Normales du flanc distinctes de celles des plats.
  function tourne(p,a,axe,profil,n,phase=0){
    const w=unit(axe), u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[0,0,1])),v=cross(w,u);
    const rad=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(phase+i*TAU/n)),mul(v,Math.sin(phase+i*TAU/n))));
    const rings=profil.map(([t,r])=>rad.map(d=>add(add(a,mul(w,t)),mul(d,r))));
    const normals=profil.map((_,k)=>{
      const [t0,r0]=profil[Math.max(0,k-1)], [t1,r1]=profil[Math.min(profil.length-1,k+1)];
      return rad.map(d=>unit(add(d,mul(w,-(r1-r0)/(t1-t0)))));
    });
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n;quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],normals[k][i],normals[k][j],normals[k+1][j],normals[k+1][i]);
    }
    for(const k of [0,rings.length-1]){
      const nrm=mul(w,k?1:-1), q=rings[k];
      for(let j=1;j<n-1;j++)tri(p,q[0],q[j],q[j+1],nrm,nrm,nrm);
    }
  }
  function tetra(p,v){
    const c=mul(v.reduce(add,[0,0,0]),.25);
    for(const [i,j,k] of [[0,1,2],[0,3,1],[0,2,3],[1,3,2]]){
      let n=unit(cross(sub(v[j],v[i]),sub(v[k],v[i])));
      if(dot(n,sub(v[i],c))<0)n=mul(n,-1);
      tri(p,v[i],v[j],v[k],n,n,n);
    }
  }
  function boite(p,centre,u,v,w){
    const pts=[];for(const z of [-1,1])for(const y of [-1,1])for(const x of [-1,1])pts.push(add(centre,add(mul(u,x),add(mul(v,y),mul(w,z)))));
    for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]){
      const [a,b,c,d]=f.map(i=>pts[i]);let n=unit(cross(sub(b,a),sub(c,a)));if(dot(n,sub(a,centre))<0)n=mul(n,-1);
      quad(p,a,b,c,d,n,n,n,n);
    }
  }
  function rng(seed){let s=46;if(typeof seed==='number'&&Number.isFinite(seed))s=seed>>>0;
    else if(typeof seed==='string'){s=2166136261;for(let i=0;i<seed.length;i++)s=Math.imul(s^seed.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.55,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, hasard=rng(o.graine);
      const pieces=[], registre=Object.create(null);
      function piece(k){if(!registre[k]){const [mat,couleur]=palette[k];registre[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(registre[k]);}return registre[k];}
      const p=piece('tole'), cuts=[-W,-.136,-.06,.06,.136,W];
      const ns=loin?[2,3,4,3,2]:[8,8,12,8,8], m=loin?3:8;
      const xs=ns.map((n,k)=>Array.from({length:n+1},(_,i)=>mix(cuts[k],cuts[k+1],i/n)));
      // Trois cellules annulaires partageant exactement les arêtes verticales.
      // Les rayons sont projetés sur de vrais cercles, non sur des disques décoratifs.
      for(let k=1;k<=3;k++){
        const z=xs[k], a=z[0], b=z[z.length-1], contour=[];
        for(let i=0;i<z.length-1;i++)contour.push(coupe(z[i],0));
        for(let j=0;j<m;j++)contour.push(coupe(b,j/m));
        for(let i=z.length-1;i>0;i--)contour.push(coupe(z[i],1));
        for(let j=m;j>0;j--)contour.push(coupe(a,j/m));
        const [cz,cy,r]=trous[k===1?1:k===2?0:2];
        const n=contour.length, debut=Math.atan2(contour[0][1]-cy,contour[0][0]-cz);
        const angle=contour.map(([z,y])=>(Math.atan2(y-cy,z-cz)-debut+TAU)%TAU);angle[0]=0;
        const cercle=Array.from({length:n},(_,i)=>[cz+r*Math.cos(debut+i*TAU/n),cy+r*Math.sin(debut+i*TAU/n)]);
        // Fusion angulaire des deux boucles : alésages régulièrement échantillonnés,
        // même si les sommets du contour sont rapprochés aux raccords de cellules.
        for(let i=0,j=0;i<n||j<n;){
          const A=cercle[i%n],E=contour[j%n];let t;
          if(i<n&&(j===n||(i+1)*TAU/n<=(angle[j+1]??TAU))){t=[A,E,cercle[++i%n]];}
          else{t=[A,E,contour[++j%n]];}
          for(const s of [1,-1])tri(p,...t.map(q=>pt(q,s===1?0:2*R)),...t.map(q=>normale(q[0],s)));
        }
        for(let i=0;i<n;i++){
          const A=cercle[i],D=cercle[(i+1)%n];
          const na=[0,(cy-A[1])/r,(cz-A[0])/r],nd=[0,(cy-D[1])/r,(cz-D[0])/r];
          quad(p,pt(A),pt(D),pt(D,2*R),pt(A,2*R),na,nd,nd,na);
        }
      }
      for(const k of [0,4]){
        const z=xs[k];for(let i=0;i<z.length-1;i++)for(let j=0;j<m;j++){
          const q=[coupe(z[i],j/m),coupe(z[i+1],j/m),coupe(z[i+1],(j+1)/m),coupe(z[i],(j+1)/m)];
          for(const arriere of [false,true])face(p,...q,arriere);
        }
      }
      // La surface est linéarisée par triangle : les micro-reliefs suivent le
      // maillage réel et ne disparaissent pas dans la flèche de la tôle cintrée.
      const peau=p.tri.filter(t=>t.slice(3).every(n=>n[0]<-.9));
      function pointPeau(z,y,d){
        for(const [a,b,c] of peau){
          const u=b[2]-a[2],v=c[2]-a[2],r=b[1]-a[1],s=c[1]-a[1],det=u*s-v*r;
          if(Math.abs(det)<1e-14)continue;
          const k=((z-a[2])*s-(y-a[1])*v)/det,l=(u*(y-a[1])-r*(z-a[2]))/det;
          if(k>=-1e-8&&l>=-1e-8&&k+l<=1+1e-8)return [a[0]+k*(b[0]-a[0])+l*(c[0]-a[0])+d,y,z];
        }
        return pt([z,y],d);
      }
      // Roulé solidaire de la tôle : demi-section circulaire, aucune arête ouverte.
      const all=xs.flatMap((z,i)=>i===4?z:z.slice(0,-1)), bord=[];
      for(let i=0;i<all.length-1;i++)bord.push(coupe(all[i],0));
      for(let j=0;j<m;j++)bord.push(coupe(W,j/m));
      for(let i=all.length-1;i>0;i--)bord.push(coupe(all[i],1));
      for(let j=m;j>0;j--)bord.push(coupe(-W,j/m));
      const nb=bord.length,nr=loin?2:4;
      const directions=bord.map((q,i)=>{
        const a=bord[(i+nb-1)%nb],b=bord[(i+1)%nb];
        const ext=(a,b)=>{const dz=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dz,dy);return [dy/l,-dz/l];};
        const a1=ext(a,q),b1=ext(q,b),d=[a1[0]+b1[0],a1[1]+b1[1]],l=Math.hypot(...d);return d.map(v=>v/l);
      });
      const roule=bord.map((q,i)=>Array.from({length:nr+1},(_,k)=>{
        const a=Math.PI*k/nr,s=Math.sin(a),c=Math.cos(a),[dz,dy]=directions[i];
        if(k===0)return [pt(q),normale(q[0])];if(k===nr)return [pt(q,2*R),normale(q[0],-1)];
        return [[xFace(...q)+R*(1-c),q[1]+R*s*dy,q[0]+R*s*dz],unit(add(mul(normale(q[0]),c),[0,s*dy,s*dz]))];
      }));
      for(let i=0;i<nb;i++)for(let k=0;k<nr;k++){
        const j=(i+1)%nb,[a,na]=roule[i][k],[b,nn]=roule[j][k],[c,nc]=roule[j][k+1],[d,nd]=roule[i][k+1];quad(p,a,b,c,d,na,nn,nc,nd);
      }
      // Huit vis bombées, fentes noircies. La patine est discrète, pas de chrome neuf.
      for(let i=0;i<vis.length;i++){
        const [z,y]=vis[i],a=pointPeau(z,y,.0004),w=normale(z),angle=(i*2.39+.4);
        tourne(piece('vis'),a,w,loin?[[0,.0036],[.0017,.0034]]:[[0,.0037],[.0007,.0039],[.0018,.0032],[.0021,.0024]],loin?5:10,angle);
        if(!loin){const u=[0,Math.sin(angle),Math.cos(angle)],v=[0,Math.cos(angle),-Math.sin(angle)];boite(piece('fentes'),add(a,mul(w,.00213)),mul(u,.0023),mul(v,.00030),mul(w,.00013));}
      }
      // Deux interrupteurs mécaniques, écrou six pans, levier incliné et capuchon.
      for(let i=0;i<bascules.length;i++){
        const [z,y]=bascules[i],a=pointPeau(z,y,.0002),w=normale(z),b=add(a,mul(w,.004));
        tourne(piece('rondelles'),a,w,[[0,.007],[.0018,.007]],loin?5:12);
        tourne(piece('ecrous'),add(a,mul(w,.0015)),w,[[0,.0055],[.003,.0055]],6,Math.PI/6);
        const axe=unit(add(w,[0,i?.84:-.78,.07*(i?1:-1)]));
        tourne(piece('leviers'),b,axe,loin?[[0,.0027],[.015,.0018]]:[[0,.0031],[.004,.0024],[.012,.0019],[.015,.0019]],loin?5:8);
        tourne(piece('embouts'),add(b,mul(axe,.013)),axe,[[0,.0027],[.004,.0027],[.005,.0019]],loin?4:8);
      }
      // Peinture vermiculée : micro-plis irréguliers en relief, sans carte ni texture.
      // Les traces sont courtes, décentrées et de deux tons proches ; pas de réseau peint.
      if(!loin){
        const libre=(z,y)=>Math.abs(z)<W-.006&&y>bas(z)+.005&&y<haut(z)-.005&&trous.every(([a,b,r])=>Math.hypot(z-a,y-b)>r+.003)&&vis.every(([a,b])=>Math.hypot(z-a,y-b)>.006)&&bascules.every(([a,b])=>Math.hypot(z-a,y-b)>.010);
        let count=0;
        for(let k=0;k<1600&&count<330;k++){
          let z=(hasard()*2-1)*(W-.009),y=bas(z)+hasard()*(haut(z)-bas(z)),angle=hasard()*TAU;
          for(let j=0;j<3&&count<330;j++){
            const l=.0013+.0022*hasard(),ez=z+Math.cos(angle)*l,ey=y+Math.sin(angle)*l;
            const mz=(z+ez)/2,my=(y+ey)/2,largeur=.00020+.00017*hasard(),dz=-Math.sin(angle)*largeur,dy=Math.cos(angle)*largeur;
            if(libre(z,y)&&libre(ez,ey)&&libre(mz+dz,my+dy)&&libre(mz-dz,my-dy)){
              tetra(piece(hasard()<.22?'cretes':'relief'),[pointPeau(z,y,.00008),pointPeau(ez,ey,.00008),pointPeau(mz+dz,my+dy,.00010),pointPeau(mz-dz,my-dy,-.00019-.00016*hasard())]);count++;
            }
            z=ez;y=ey;angle+=(hasard()-.5)*2.1;
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
