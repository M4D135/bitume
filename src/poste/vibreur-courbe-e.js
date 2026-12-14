(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='vibreur-courbe-e', R=12;
  const PALETTE={
    joint:[23,[.075,.062,.050]],
    rouge0:[18.125,[.32,.050,.033]], rouge1:[18.125,[.37,.063,.041]],
    blanc0:[18.125,[.58,.51,.43]], blanc1:[18.125,[.65,.57,.48]],
    beton:[23,[.24,.205,.168]], eclat:[23,[.40,.35,.29]],
    rougeUse:[18.125,[.26,.078,.050]], blancUse:[18.125,[.45,.38,.30]],
    trace:[7,[.145,.116,.090]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 657;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // s est l'abscisse curviligne du milieu ; z positif du côté chaussée.
  const arc=(s,z,y)=>[(R-z)*Math.sin(s/R),y,R-(R-z)*Math.cos(s/R)];
  // Normales par sommet pondérées par angle, avec pli aux arêtes franches.
  function mesh(piece,p,f){
    const n=[],adj=p.map(()=>[]);
    f.forEach((t,i)=>{
      const a=p[t[0]],b=p[t[1]],c=p[t[2]];
      n[i]=unit(cross(sub(b,a),sub(c,a)));
      t.forEach((k,j)=>{const u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);adj[k].push([i,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);});
    });
    f.forEach((t,i)=>{
      const ns=t.map(k=>{const v=[0,0,0];for(const [j,w] of adj[k])if(dot(n[i],n[j])>.38)for(let q=0;q<3;q++)v[q]+=n[j][q]*w;return unit(v);});
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],...ns]);
    });
  }
  // Anneaux : profil orienté de la rive haute vers la chaussée, caps fermés.
  function sweep(piece,rings){
    const m=rings[0].length,n=rings.length,p=rings.flat(),f=[];
    for(let i=0;i<n-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;f.push([a,b,c],[a,c,d]);
    }
    for(let j=1;j<m-1;j++)f.push([0,j+1,j],[(n-1)*m,(n-1)*m+j,(n-1)*m+j+1]);
    mesh(piece,p,f);
  }
  // Interpolation sur les vrais triangles du dessus, sans texture ni décalage sur la courbe.
  function surface(rings,stations,profil,s,z){
    let i=0,j=1;while(i<stations.length-2&&s>stations[i+1])i++;
    while(j<profil.length-3&&z>profil[j+1][0])j++;
    const u=(s-stations[i])/(stations[i+1]-stations[i]),v=(z-profil[j][0])/(profil[j+1][0]-profil[j][0]);
    const a=rings[i][j],b=rings[i][j+1],c=rings[i+1][j+1],d=rings[i+1][j];
    return v>=u?a.map((x,k)=>x+(b[k]-x)*(v-u)+(c[k]-x)*u):a.map((x,k)=>x+(c[k]-x)*v+(d[k]-x)*(u-v));
  }
  // Peinture arrachée, relief millimétrique fermé, silhouette irrégulière.
  function ecaille(piece,point,s,z,rx,rz,r,nb,relief,orientation){
    const p=[],f=[],ang=orientation===undefined?r()*Math.PI*2:orientation;
    for(let i=0;i<nb;i++){
      const a=i*2*Math.PI/nb,rad=.73+.27*r();
      const x=rx*rad*Math.cos(a),q=rz*rad*Math.sin(a);
      p.push(point(s+x*Math.cos(ang)-q*Math.sin(ang),z+x*Math.sin(ang)+q*Math.cos(ang)));
    }
    // Le contour tourne de x vers z : face haute dans le sens inverse.
    const haut=p.map(v=>[v[0],v[1]+relief,v[2]]),bas=p.map(v=>[v[0],v[1]-.0015,v[2]]);
    const pts=haut.concat(bas);
    for(let i=1;i<nb-1;i++)f.push([0,i+1,i],[nb,nb+i,nb+i+1]);
    for(let i=0;i<nb;i++){const j=(i+1)%nb;f.push([i,j,j+nb],[i,j+nb,i+nb]);}
    mesh(piece,pts,f);
  }
  B.poste[NOM]={placement:{recul:[.45,.45],pas:4,souplesse:0,rayon:2.1,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[],par=Object.create(null);
    const piece=k=>{if(!par[k]){const [mat,couleur]=PALETTE[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];};
    // Fond sombre continu : il garde les joints creux au lieu de fentes dans le terrain.
    const fond=[],nf=loin?6:12;
    for(let i=0;i<=nf;i++)fond.push([[-.45,0],[-.45,.007],[.45,.007],[.45,0]].map(([z,y])=>arc(-2+4*i/nf,z,y)));
    sweep(piece('joint'),fond);
    const limites=[-2,-1.4,-.7,0,.7,1.4,2];
    const profil=loin?[[-.445,.007],[-.445,.080],[-.365,.093],[.445,.019],[.445,.007]]:
      [[-.445,.007],[-.445,.069],[-.420,.086],[-.345,.094],[-.12,.083],[.29,.044],[.415,.022],[.445,.012],[.445,.007]];
    for(let k=0;k<6;k++){
      const r=rng(g^Math.imul(k+1,0x9e3779b1)),rouge=k%2===0;
      const a=limites[k]+.0035,b=limites[k+1]-.0035;
      const stations=loin?[a,b]:[a,a+.018+.008*r(),(a+b)/2,b-.018-.008*r(),b];
      const rings=stations.map((s,i)=>profil.map(([z,y],j)=>{
        const bord=i===0||i===stations.length-1,haut=j>0&&j<profil.length-1;
        let yy=y,ss=s,zz=z;
        if(haut){yy+=.0018*(r()-.5);if(!loin){if(bord){yy-=.004+.004*r();ss+=(i===0?1:-1)*.005*r();}
          // Petits arrachements du nez et du chanfrein, sans dépasser le gabarit.
          if(j===1||j===2){zz+=.002+.008*r();yy-=.003*r();}
          if(j===profil.length-2){zz-=.002+.006*r();yy-=.002*r();}}}
        return arc(ss,zz,yy);
      }));
      sweep(piece((rouge?'rouge':'blanc')+(k%4<2?0:1)),rings);
      const point=(s,z)=>surface(rings,stations,profil,s,z);
      // Les zones de pneus sont sur la rive basse, les éclats de gravier aux joints.
      const compte=loin?2:22;
      for(let j=0;j<compte;j++){
        const trace=j%7===0&&j!==21,large=j%5===0;
        const rx=j===21?.022:loin?.026:trace?.04+.035*r():large?.025+.020*r():.007+.025*r();
        const rz=j===21?.013:loin?.014:trace?.006+.005*r():large?.019+.009*r():.006+.012*r();
        const marge=Math.max(rx,rz)+.004;
        const s=j<7&&!loin?(j%2?a+1.6*marge:b-1.6*marge):a+marge+(b-a-2*marge)*r();
        const z=trace?.25+.10*r():j===21?-.39: -.34+marge+(.75-2*marge)*r();
        const teinte=j===21?'beton':trace?'trace':j%3===0?'beton':j%3===1?(rouge?'rougeUse':'blancUse'):'eclat';
        ecaille(piece(teinte),point,s,z,rx,rz,r,loin?3:4,.0012+.0013*r(),trace?.06*(r()-.5):undefined);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
