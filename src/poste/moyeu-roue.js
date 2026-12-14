(function(B){'use strict';B.poste=B.poste||{};
  // Moyeu de roue : axe de rotation z, face de montage côté +z.
  // Cotes en mètres, point inférieur du flasque à y=0.
  const TAU=2*Math.PI, nom='moyeu-roue';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const blend=(a,b)=>dot(a,b)>.6?unit(a.map((v,i)=>v+b[i])):a;
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Profil annulaire fermé (r,z) : arrière vers extérieur, puis avant
  // et alésage. Les normales suivent les nervures et gardent les plis nets.
  function anneau(p,profil,n,debut,arc,relief){
    const complet=arc===TAU, count=complet?n:n+1, m=profil.length;
    const angle=i=>debut+arc*i/n;
    const point=(k,i)=>{const a=angle(i),[r,z]=profil[k];return [r*Math.cos(a),.1+r*Math.sin(a),z+(relief?relief(k,a):0)];};
    const v=profil.map((_,k)=>Array.from({length:count},(_,i)=>point(k,i)));
    const suiv=k=>(k+1)%m, prec=k=>(k+m-1)%m;
    function normale(k,i,fin){
      const a=angle(i), [r]=profil[fin?suiv(k):k];
      const h=1e-4, k0=fin?suiv(k):k;
      const dz=relief?(relief(k0,a+h)-relief(k0,a-h))/(2*h):0;
      const tang=[-r*Math.sin(a),r*Math.cos(a),dz];
      return unit(cross(tang,sub(v[suiv(k)][i],v[k][i])));
    }
    function norm(k,i,fin){
      const a=normale(k,i,fin);
      return blend(a,fin?normale(suiv(k),i,false):normale(prec(k),i,true));
    }
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const j=(i+1)%count,l=suiv(k),a=v[k][i],b=v[k][j],c=v[l][j],d=v[l][i];
      const na=norm(k,i,false),nb=norm(k,j,false),nc=norm(k,j,true),nd=norm(k,i,true);
      p.tri.push([a,b,c,na,nb,nc],[a,c,d,na,nc,nd]);
    }
    if(!complet){ // secteurs rectangulaires de traces : deux bouts fermés
      for(const i of [0,n]){
        const a=angle(i), signe=i===0?-1:1, normal=[-Math.sin(a)*signe,Math.cos(a)*signe,0];
        for(let k=1;k<m-1;k++){
          const b=i===0?k:k+1,c=i===0?k+1:k;
          p.tri.push([v[0][i],v[b][i],v[c][i],normal,normal,normal]);
        }
      }
    }
  }
  // Goujon conique à collerette : extrémités planes triangulées sans centre.
  function goujon(p,x,y,profil,n,phase){
    const m=profil.length, v=profil.map(([r,z])=>Array.from({length:n},(_,i)=>{const a=phase+TAU*i/n;return [x+r*Math.cos(a),y+r*Math.sin(a),z];}));
    const nr=(k,i)=>{const [r,z]=profil[k], [s,w]=profil[k+1], a=phase+TAU*i/n;return unit([(w-z)*Math.cos(a),(w-z)*Math.sin(a),r-s]);};
    for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=v[k][i],b=v[k][j],c=v[k+1][j],d=v[k+1][i];
      const na=nr(k,i),nb=nr(k,j);
      const u=k?blend(na,nr(k-1,i)):na,w=k?blend(nb,nr(k-1,j)):nb;
      const q=k<m-2?blend(nb,nr(k+1,j)):nb,t=k<m-2?blend(na,nr(k+1,i)):na;
      p.tri.push([a,b,c,u,w,q],[a,c,d,u,q,t]);
    }
    for(let i=1;i<n-1;i++){
      const b=[0,0,-1],f=[0,0,1];
      p.tri.push([v[0][0],v[0][i+1],v[0][i],b,b,b],[v[m-1][0],v[m-1][i],v[m-1][i+1],f,f,f]);
    }
  }
  B.poste[nom]={
    placement:{recul:[0,0],pas:.2,souplesse:0,rayon:.11,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1,r=rng(o.graine),pieces=[];
      function piece(s,mat,couleur){const p={nom:'poste-'+nom+'-'+s,tri:[],mat,couleur,groupe:nom};pieces.push(p);return p;}
      const teinte=.93+.14*r(), metal=piece('forge',1.125,[.19*teinte,.205*teinte,.22*teinte]);
      const profil=loin?[[.024,-.027],[.1,-.027],[.1,.002],[.05,.008],[.024,.029]]:
        [[.024,-.027],[.060,-.027],[.096,-.019],[.100,-.015],[.100,-.002],[.097,.002],[.073,.002],[.054,.004],[.048,.019],[.040,.028],[.026,.030],[.024,.027]];
      const phase=-Math.PI/2, rib=(k,a)=>{const hauteur=({7:.007,8:.009,9:.003})[k]||0;return hauteur*Math.pow(.5-.5*Math.cos(5*(a-phase)),2.5);};
      anneau(metal,profil,loin?10:40,phase,TAU,loin?null:rib);
      const studs=piece('goujons',1.25,[.34,.36,.38]);
      for(let i=0;i<5;i++){
        const a=phase+i*TAU/5,x=.065*Math.cos(a),y=.1+.065*Math.sin(a);
        goujon(studs,x,y,loin?[[.01,.003],[.0045,.027]]:[[.0095,.001],[.01,.005],[.0075,.008],[.0045,.027]],loin?6:10,a);
      }
      if(!loin){
        const sombre=piece('freinage-sombre',7,[.125,.114,.104]), clair=piece('freinage-metal',1.125,[.28,.27,.25]);
        for(let i=0;i<8;i++){
          const a=phase+i*TAU/8+(r()-.5)*.24, longueur=.12+.48*r(), rayon=(i%2?.094:.089)+(r()-.5)*.0015, largeur=.00035+.001*r();
          anneau(i%3===0?clair:sombre,[[rayon,.0018],[rayon+largeur,.0018],[rayon+largeur,.00217],[rayon,.00217]],3,a,longueur,null);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
