(function(B){'use strict';
  B.poste=B.poste||{};
  // Vue 05 : cadran central, lecture depuis x négatif, centre à 55 mm du sol.
  const NOM='compte-tours-a', TAU=2*Math.PI, CY=.055;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function hasard(g){let s=seed(g);return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Méridien [x,rayon] de l'avant vers l'arrière ; boucle pour les bagues.
  // Les normales analytiques restent continues au raccord azimutal.
  function tour(p,n,profil,bague=false){
    const m=profil.length;
    const normale=(a,b)=>unit([a[1]-b[1],b[0]-a[0]]);
    const rings=profil.map(([x,r],j)=>{
      const a=profil[(j+m-1)%m], b=profil[(j+1)%m];
      let nr;
      if(!bague&&j===0)nr=[-1,0];
      else if(!bague&&j===m-1)nr=[1,0];
      else {const u=normale(a,profil[j]),v=normale(profil[j],b);nr=unit([u[0]+v[0],u[1]+v[1]]);}
      return Array.from({length:n},(_,i)=>{
        const t=TAU*i/n,c=Math.cos(t),s=Math.sin(t);
        return [[x,CY+r*c,r*s],[nr[0],nr[1]*c,nr[1]*s]];
      });
    });
    const tri=(a,b,c)=>p.tri.push([a[0],b[0],c[0],a[1],b[1],c[1]]);
    for(let j=0;j<(bague?m:m-1);j++){
      const k=(j+1)%m;
      for(let i=0;i<n;i++){
        const h=(i+1)%n,a=rings[j][i],b=rings[j][h],c=rings[k][h],d=rings[k][i];
        if(profil[j][1]>0)tri(a,b,c);
        if(profil[k][1]>0)tri(a,c,d);
      }
    }
  }
  // Solides convexes de petite taille ; plis francs des traits emboutis.
  function solide(p,pts,faces){
    const centre=[0,1,2].map(k=>pts.reduce((s,v)=>s+v[k],0)/pts.length);
    for(const f of faces){
      let [a,b,c]=f.map(i=>pts[i]),n=cross(sub(b,a),sub(c,a));
      if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=n.map(v=>-v);}
      n=unit(n);p.tri.push([a,b,c,n,n,n]);
    }
  }
  const point=(x,r,t,w=0)=>[x,CY+r*Math.cos(t)-w*Math.sin(t),r*Math.sin(t)+w*Math.cos(t)];
  function trait(p,t,ri,ro,w,loin){
    if(loin){
      const v=[];for(const r of [ri,ro])v.push(point(-.0038,r,t,-w),point(-.0038,r,t,w),point(-.0045,r,t));
      solide(p,v,[[0,1,2],[3,4,5],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);
      return;
    }
    const v=[],f=[];
    for(const [x,shrink] of [[-.0038,0],[-.00425,0],[-.00455,.00013]]){
      const a=ri+shrink,b=ro-shrink,h=w-shrink;
      v.push(point(x,a,t,-h),point(x,b,t,-h),point(x,b,t,h),point(x,a,t,h));
    }
    f.push([0,1,2],[0,2,3],[8,9,10],[8,10,11]);
    for(let k=0;k<2;k++)for(let i=0;i<4;i++){const a=4*k+i,b=4*k+(i+1)%4;f.push([a,b,b+4],[a,b+4,a+4]);}
    solide(p,v,f);
  }
  function lame(p,t,loin){
    // Longue pointe fine à 7 h 35, talon plus large dans la direction opposée.
    const contour=loin?[[-.018,-.00115],[.0385,-.00028],[.0385,.00028],[-.018,.00115]]:
      [[-.018,-.00110],[-.013,-.00138],[.004,-.00102],[.0385,-.00022],[.039,0],[.0385,.00022],[.004,.00102],[-.013,.00138],[-.018,.00110]];
    const m=contour.length,v=[],f=[];
    for(const x of [-.0051,-.00595])for(const [r,w] of contour)v.push(point(x,r,t,w));
    for(let i=1;i<m-1;i++)f.push([0,i,i+1],[m,m+i,m+i+1]);
    for(let i=0;i<m;i++){const j=(i+1)%m;f.push([i,j,j+m],[i,j+m,i+m]);}
    solide(p,v,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.055,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=hasard(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      tour(piece('boitier',7.375,[.018,.017,.016]),loin?12:48,loin?
        [[.001,0],[.001,.052],[.023,.052],[.023,0]]:
        [[.001,0],[.001,.050],[.003,.053],[.019,.053],[.022,.050],[.023,.043],[.023,0]]);
      tour(piece('lunette',1.25,[.58,.535,.47]),loin?12:80,loin?
        [[-.008,.0528],[-.007,.055],[.001,.055],[.001,.0528]]:
        [[-.0078,.0528],[-.0085,.0534],[-.0081,.0544],[-.0065,.055],[-.002,.055],[.001,.054],[.001,.0528],[-.0059,.0525]],true);
      tour(piece('fond',7,[.010,.0085,.007]),loin?12:48,loin?
        [[-.0039,0],[-.0039,.053],[.0005,.053],[.0005,0]]:
        [[-.0039,0],[-.0039,.0517],[-.0035,.053],[.0005,.053],[.0005,0]]);
      if(!loin)tour(piece('joint',7.25,[.025,.022,.018]),48,[[-.0072,.0516],[-.0075,.0525],[-.006,.0531],[-.004,.0518]],true);
      const majeurs=piece('graduations-majeures',18.125,[.47,.36,.25]),mineurs=piece('graduations-mineures',18.125,[.30,.235,.164]);
      for(let i=0;i<50;i++){
        const grand=i%5===0||i===49,t=(-135+270*i/49)*Math.PI/180;
        trait(grand?majeurs:mineurs,t,grand?.0424:.0458,.0491,grand?.00043:.00028,loin);
      }
      const a=(229+(r()-.5)*3)*Math.PI/180;
      lame(piece('aiguille',17,[.79,.115,.008]),a,loin);
      tour(piece('moyeu',7,[.037,.028,.022]),loin?8:24,loin?
        [[-.0068,0],[-.0068,.0043],[-.005,.0043],[-.005,0]]:
        [[-.007,0],[-.007,.0022],[-.0067,.0040],[-.006,.0044],[-.005,.0044],[-.005,0]]);
      const verre=piece('verre',1.25,[.72,.76,.80]);
      // Alpha du moteur FERRO (comme le saute-vent) : pièce optique séparée.
      // À envoyer dans la passe translucide, sans écriture de profondeur.
      verre.alpha=.085;
      tour(verre,loin?12:48,loin?
        [[-.0105,0],[-.0074,.0522],[-.0068,.0522],[-.0098,0]]:
        [[-.0105,0],[-.0101,.018],[-.0091,.035],[-.00749,.0515],[-.0074,.0522],[-.0068,.0522],[-.00689,.0515],[-.0084,.035],[-.0094,.018],[-.0098,0]]);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
