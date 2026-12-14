(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='derive-avant-a', TAU=2*Math.PI;
  const placement={recul:[0,0],pas:.52,souplesse:0,rayon:.31,raccord:0};
  const palette={
    ivoire:[16,[.72,.62,.50]],
    rondelles:[1.125,[.28,.25,.22]],
    tetes:[1.125,[.36,.32,.28]],
    empreintes:[7,[.035,.030,.025]],
    appret:[17,[.38,.33,.28]],
    usure:[7,[.115,.093,.076]],
    poussiere:[18.125,[.24,.19,.15]]
  };
  const unit=v=>{const h=Math.hypot(...v);return v.map(x=>x/h);};
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function alea(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Silhouette de l'Accueil : talon arrière haut, nez bas et bord inférieur droit.
  // Arrondis de fabrication, puis remise aux cotes hors tout (0,52 x 0,32).
  function contour(loin){
    const coins=[[-.26,0],[.26,0],[.26,.081],[-.225,.32]];
    const rayons=[.008,.012,.014,.010], p=[], n=loin?2:6;
    for(let i=0;i<4;i++){
      const a=coins[i], b=coins[(i+3)%4], c=coins[(i+1)%4];
      const u=mix(a,b,rayons[i]/Math.hypot(b[0]-a[0],b[1]-a[1]));
      const v=mix(a,c,rayons[i]/Math.hypot(c[0]-a[0],c[1]-a[1]));
      for(let j=0;j<=n;j++){const t=j/n;p.push(mix(mix(u,a,t),mix(a,v,t),t));}
    }
    const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
    const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
    return p.map(([x,y])=>[-.26+.52*(x-xmin)/(xmax-xmin),.32*(y-ymin)/(ymax-ymin)]);
  }
  // Prisme convexe fermé : profil de congé circulaire, normales analytiques
  // interpolées sur le chant, faces planes afin de garder la tôle parfaitement plate.
  function plaque(piece,p,z0,h,r,segments){
    const n=p.length, rep=p.map((q,i)=>{
      const a=p[(i+n-1)%n],b=p[(i+1)%n];
      const u=unit([q[1]-a[1],a[0]-q[0]]),v=unit([b[1]-q[1],q[0]-b[0]]);
      const d=unit([u[0]+v[0],u[1]+v[1]]);
      return {d,m:1/(d[0]*u[0]+d[1]*u[1])};
    });
    const rings=[];
    function ring(s,c,z){
      rings.push(p.map((q,i)=>{const {d,m}=rep[i],inset=r*(1-c)*m;
        return [[q[0]-d[0]*inset,q[1]-d[1]*inset,z0+z],[d[0]*c,d[1]*c,s]];
      }));
    }
    for(let i=0;i<=segments;i++){
      const a=(segments-i)*Math.PI/(2*segments),c=i===0?0:Math.cos(a),s=i===segments?0:-Math.sin(a);
      ring(s,c,-h+r*(1+s));
    }
    for(let i=0;i<=segments;i++){
      const a=i*Math.PI/(2*segments),c=i===segments?0:Math.cos(a),s=i===0?0:Math.sin(a);
      ring(s,c,h-r*(1-s));
    }
    const tri=(a,b,c)=>piece.tri.push([a[0],b[0],c[0],a[1],b[1],c[1]]);
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=rings[k][i],b=rings[k][j],c=rings[k+1][j],d=rings[k+1][i];
      tri(a,b,c);tri(a,c,d);
    }
    for(const k of [0,rings.length-1]){
      const l=rings[k],s=k?1:-1;
      const centre=[[l.reduce((a,q)=>a+q[0][0],0)/n,l.reduce((a,q)=>a+q[0][1],0)/n,l[0][0][2]],[0,0,s]];
      for(let i=0;i<n;i++){const j=(i+1)%n;if(s>0)tri(centre,l[i],l[j]);else tri(centre,l[j],l[i]);}
    }
  }
  const cercle=(x,y,r,n,angle=0)=>Array.from({length:n},(_,i)=>{const a=angle+i*TAU/n;return [x+r*Math.cos(a),y+r*Math.sin(a)];});
  // Petits éclats de peinture affleurants, irréguliers et non coplanaires.
  // Deux pyramides opposées forment un volume fermé très mince, sans décalque.
  function eclat(piece,x,y,z,rx,ry,angle,r){
    const n=5, points=[];
    for(let i=0;i<n;i++){
      const a=i*TAU/n, f=.82+.18*r(),u=rx*f*Math.cos(a),v=ry*f*Math.sin(a);
      points.push([x+u*Math.cos(angle)-v*Math.sin(angle),y+u*Math.sin(angle)+v*Math.cos(angle),z]);
    }
    const haut=[x,y,z+.000055],bas=[x,y,z-.000055];
    function face(a,b,c){const u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]);const d=unit([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);piece.tri.push([a,b,c,d,d,d]);}
    for(let i=0;i<n;i++){const j=(i+1)%n;face(haut,points[i],points[j]);face(bas,points[j],points[i]);}
  }
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine),pieces=[],par={};
    const piece=nom=>{if(!par[nom]){const [mat,couleur]=palette[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[nom]);}return par[nom];};
    plaque(piece('ivoire'),contour(loin),0,.006,.00145,loin?1:4);
    // Deux fixations traversantes, rondelles très basses et têtes acier affleurant.
    for(const x of [-.157,.143]){
      const y=.047;
      if(!loin)plaque(piece('rondelles'),cercle(x,y,.0066,10),0,.00645,.00035,2);
      plaque(piece('tetes'),cercle(x,y,.0048,loin?6:10,Math.PI/6),0,.0074,.0005,loin?1:2);
      if(!loin)for(const s of [-1,1])plaque(piece('empreintes'),cercle(x,y,.00185,6,Math.PI/6),s*.00738,.00007,.000025,1);
    }
    // Écailles concentrées dans la bande basse exposée aux gravillons.
    // Quelques ponctuations plus haut sur le flanc, comme sur la maquette 01.
    for(let i=0;i<(loin?4:48);i++){
      const x=-.232+.455*r(), bas=i<(loin?4:32),y=bas?(i%4===0?.0028+.0012*r():.006+.027*r()):.045+.10*r();
      const signe=i%2?1:-1,rx=(bas?.0010:.00045)+.0018*r(),ry=(y<.004?.00035:.00045)+.00065*r();
      if(y>.045&&y>.078+(.26-x)*.47-.008)continue;
      eclat(piece(i%7===0?'appret':i%3===0?'poussiere':'usure'),x,y,signe*.00599,rx,ry,(r()-.5)*1.5,r);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
