(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='tapis-feuilles-c', TAU=2*Math.PI;
  const couleurs=[
    [.150,.096,.016],[.290,.159,.036],[.52,.31,.045],
    [.245,.105,.034],[.135,.059,.022],[.084,.038,.019],
    [.192,.119,.067],[.082,.071,.032],[.315,.219,.119],
    [.116,.085,.055],[.052,.035,.022]
  ];
  const saisons={printemps:[.69,.75,.73],ete:[.93,.91,.79],automne:[1,1,1],hiver:[.65,.68,.72]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function semence(s){
    if(typeof s==='number'&&Number.isFinite(s))return s>>>0;
    if(typeof s==='string'){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
    return 460;
  }
  function tirage(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales lissées par surface, indépendantes au pli de la tranche.
  function peau(piece,p,faces){
    const n=p.map(()=>[0,0,0]);
    for(const f of faces){const a=croix(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));for(const i of f)for(let k=0;k<3;k++)n[i][k]+=a[k];}
    const l=n.map(a=>Math.hypot(...a)>0?unit(a):[0,1,0]);
    for(const f of faces)piece.tri.push([...f.map(i=>p[i]),...f.map(i=>l[i])]);
  }
  function terre(piece,n,r){
    const p=[],faces=[],bord=[];
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const x=-1+2*i/n,z=-1+2*j/n;
      const h=i===0||j===0||i===n||j===n?0:.0025+.014*r();
      p.push([x,h,z]);
    }
    const k=(i,j)=>j*(n+1)+i;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=k(i,j),b=k(i+1,j),c=k(i,j+1),d=k(i+1,j+1);
      faces.push([a,c,b],[b,c,d]);
    }
    peau(piece,p,faces);
    // Contour métrique commun à tous les carreaux ; aucune paroi de socle.
    for(let i=0;i<n;i++)bord.push(p[k(i,0)]);
    for(let j=0;j<n;j++)bord.push(p[k(n,j)]);
    for(let i=n;i>0;i--)bord.push(p[k(i,n)]);
    for(let j=n;j>0;j--)bord.push(p[k(0,j)]);
    const centre=[0,0,0],bas=[centre,...bord];
    peau(piece,bas,bord.map((_,i)=>[0,i+1,(i+1)%bord.length+1]));
    return (x,z)=>{
      const u=Math.max(0,Math.min(n,(x+1)*n/2)),v=Math.max(0,Math.min(n,(z+1)*n/2));
      const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v)),a=u-i,b=v-j;
      const A=p[k(i,j)][1],B=p[k(i+1,j)][1],C=p[k(i,j+1)][1],D=p[k(i+1,j+1)][1];
      return a+b<=1?A+(B-A)*a+(C-A)*b:D+(C-D)*(1-a)+(B-D)*(1-b);
    };
  }
  const contours=[
    [[1,0],[.54,-.74],[-.34,-1],[-1,0],[-.42,.88],[.50,.69]],
    [[1,0],[.57,-.77],[.02,-.48],[-.47,-.92],[-1,0],[-.48,.86],[.05,.51],[.55,.76]],
    [[1,0],[.31,-.34],[.48,-1],[-.17,-.63],[-.40,-.85],[-1,0],[-.40,.80],[-.10,.58],[.43,.95],[.29,.34]],
    [[1,0],[.04,-1],[-1,0],[-.12,.91]]
  ];
  function feuille(piece,x,z,long,larg,angle,type,r,sol,sec){
    const c=Math.cos(angle),s=Math.sin(angle),a=contours[type];
    const tordu=(r()-.5)*.030*sec, repli=r()<.36?.016+.025*r():.001+.006*r();
    const nervure=.003+.011*r(), cote=(r()-.5)*.018, base=.0015+.002*r();
    const p=a.map(([u,v])=>{
      u*=.91+.18*r();v*=.84+.32*r();
      const X=x+long*u*c-larg*v*s,Z=z+long*u*s+larg*v*c;
      const y=sol(X,Z)+base+repli*u*u*(u>0?1:.27)+Math.max(0,tordu*u+cote*v)+.004*v*v;
      return [X,y,Z];
    });
    // La nervure centrale soulève le limbe ; le dessous forme une vraie coque.
    const dessus=[x,sol(x,z)+base+nervure+.003,z],dessous=[x,sol(x,z)+base+.00025,z];
    const haut=[dessus,...p],bas=[dessous,...p];
    const f=p.map((_,i)=>[0,i+1,(i+1)%p.length+1]);
    if(type===0){
      // Une deuxième crête au milieu de la nervure : pas de détail peint.
      const k=haut.length,t=.46;
      haut.push(dessus.map((v,i)=>v+(p[0][i]-v)*t+(i===1?.003+.006*r():0)));
      f[0]=[0,k,2]; f[f.length-1]=[0,p.length,k];
      f.push([k,1,2],[k,p.length,1]);
    }
    peau(piece,haut,f);
    peau(piece,bas,p.map((_,i)=>[0,(i+1)%p.length+1,i+1]));
  }
  B.poste[NOM]={
    placement:{recul:[.12,3.8],pas:2,souplesse:.025,rayon:Math.SQRT2,raccord:2},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=semence(o.graine),loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:'automne',teinte=saisons[saison];
      const pieces=[],index=Object.create(null);
      function piece(i){
        if(!index[i]){const couleur=couleurs[i].map((v,k)=>v*teinte[k]);index[i]={nom:'poste-'+NOM+'-'+(i===10?'terre':'limbe-'+i),tri:[],mat:i===10?7:27,couleur,groupe:NOM};pieces.push(index[i]);}
        return index[i];
      }
      const sol=terre(piece(10),loin?4:8,tirage(g^0x9ea0e115));
      if(!loin){
        const r=tirage(g^0x1af02357);
        for(let i=0;i<10;i++){
          const x=(r()*2-1)*.92,z=(r()*2-1)*.92,h=.006+.009*r(),a=r()*TAU,d=.012+.014*r();
          const p=[[x,sol(x,z)+h,z]];
          for(let j=0;j<3;j++){const t=a-j*TAU/3,X=x+d*Math.cos(t),Z=z+d*Math.sin(t);p.push([X,sol(X,Z)+.0001,Z]);}
          peau(piece(10),p,[[0,1,2],[0,2,3],[0,3,1]]);
          peau(piece(10),p,[[1,3,2]]);
        }
      }
      // 250 ancrages : choix de candidats espacés, avec densités locales variées.
      // Le LOD garde un sous-ensemble des mêmes centres et des mêmes teintes.
      const r=tirage(g^0x3c6ef372),points=[];
      const phase=r()*TAU;
      for(let i=0;i<250;i++){
        let meilleur,score=-1;
        for(let j=0;j<5;j++){
          const x=(r()*2-1)*.975,z=(r()*2-1)*.975;
          let d=.20;
          for(const p of points)d=Math.min(d,(x-p[0])**2+(z-p[1])**2);
          const dens=.15+.85*(.5+.5*Math.sin(6*x+phase)*Math.cos(5*z-phase))**1.5;
          const s=d*dens*(.85+.30*r());if(s>score){score=s;meilleur=[x,z];}
        }
        points.push(meilleur);
      }
      for(let i=0;i<250;i++){
        const r=tirage(g^Math.imul(i+1,0x85ebca6b)),[x,z]=points[i];
        const famille=i%25<3?2:i%25<5?1:i%25<12?3:0; // 30 érables, 20 chênes, 70 feuilles étroites, 130 ovales.
        const choix=r(),teinte=choix<.19?0:choix<.34?1:choix<.42?2:choix<.57?3:choix<.69?4:choix<.79?5:choix<.87?6:choix<.93?7:choix<.97?8:9;
        const a=r()*TAU,L=(.045+.062*r())*(famille===2?1.18:famille===3?.93:1),W=L*(famille===2?.79+.20*r():famille===3?.36+.18*r():.43+.32*r());
        if(loin&&Math.floor(i*56/250)===Math.floor((i+1)*56/250))continue;
        const facteur=loin?1.74:1;
        // Déplacement minimal des centres au bord, sans miniaturiser les limbes.
        const dx=1.17*facteur*(L*Math.abs(Math.cos(a))+W*Math.abs(Math.sin(a)));
        const dz=1.17*facteur*(L*Math.abs(Math.sin(a))+W*Math.abs(Math.cos(a)));
        const X=Math.max(-1+dx,Math.min(1-dx,x)),Z=Math.max(-1+dz,Math.min(1-dz,z));
        feuille(piece(teinte),X,Z,L*facteur,W*facteur,a,loin?3:famille,r,sol,saison==='hiver'?.6:1);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
