(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='muret-pierre-c';
  const PALETTE=[ [.154,.143,.120],[.192,.174,.144],[.139,.137,.126],
    [.211,.191,.161],[.123,.125,.116],[.169,.151,.128],[.141,.135,.119],
    [.118,.109,.092] ];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 482;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales moyennées par angle, indépendantes d'un bloc à l'autre.
  function maille(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let k=0;k<3;k++)n[i][k]+=d[k]*w;
      }
    }
    const u=n.map(unit);
    for(const t of f)piece.tri.push([p[t[0]],p[t[1]],p[t[2]],u[t[0]],u[t[1]],u[t[2]]]);
  }
  // Taille sèche : dix pans, cinq lits de sommets, épaufrures et bombement
  // réellement sculptés. Les deux bouts du module gardent leur plan de raccord.
  function bloc(piece,b,loin,r){
    const [x0,x1,y0,y1,z0,z1,angle=0]=b;
    const cx=(x0+x1)/2,cz=(z0+z1)/2,rx=(x1-x0)/2,rz=(z1-z0)/2,h=y1-y0;
    const co=Math.cos(angle),si=Math.sin(angle);
    const c=()=>.53+.37*r(),d=()=>.48+.40*r();
    const bordA=.82+.17*r(),bordB=.85+.14*r();
    const contour=loin?[[-1,-1],[1,-1],[1,1],[-1,1]]:
      [[-1,-d()],[-c(),-1],[.32*(r()-.5),-bordA],[c(),-1],[1,-d()],[1,d()],[c(),1],[.32*(r()-.5),bordB],[-c(),1],[-1,d()]];
    const profil=loin?[[0,.96],[1,.92]]:[[0,.88+.07*r()],[.13,1],[.47,1],[.80,.99],[1,.85+.11*r()]];
    const n=contour.length,p=[],f=[];
    const asym=contour.map(()=>[.975+.025*r(),.94+.06*r(),r()-.5]);
    const incl=(r()-.5)*.22, devers=(r()-.5)*.17;
    const feuillet=(r()-.5)*.11;
    const boutG=x0===-1.5,boutD=x1===1.5;
    const point=(u,v,t)=>[cx+rx*u*co-rz*v*si,y0+h*t,cz+rx*u*si+rz*v*co];
    for(let k=0;k<profil.length;k++){
      const [t,s]=profil[k];
      for(let j=0;j<n;j++){
        const [u,v]=contour[j], [ax,az,dy]=asym[j];
        let a=u*s*ax+(r()-.5)*(loin?.035:.055),z=v*s*az+(r()-.5)*.07;
        if(!loin&&k>0&&k<4){
          a+=feuillet*(t-.5)*(1-Math.abs(u));
          z+=feuillet*(t-.5)*Math.abs(v);
        }
        let y=t+(k===0||k===profil.length-1?0:dy*.045+(r()-.5)*.016);
        if(y0>0&&k===0)y+=.035*Math.abs(u+devers);
        if(k>0&&k<profil.length-1)y+=incl*u*.18+devers*v*.12;
        if(k===profil.length-1)y-=.36*Math.abs(incl*u+devers*v)+.018*r();
        if((boutG&&u===-1)||(boutD&&u===1))a=u;
        a=Math.max(-1,Math.min(1,a));z=Math.max(-1,Math.min(1,z));
        p.push(point(a,z,y));
      }
    }
    const top=(profil.length-1)*n;
    for(let k=0;k<profil.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      f.push([a,d,c],[a,c,b]);
    }
    if(loin){
      // Une diagonale par chapeau ; le sommet à la cote exacte est partagé.
      p[top][1]=y1;f.push([0,1,2],[0,2,3],[top,top+2,top+1],[top,top+3,top+2]);
    }else{
      const bas=p.push(point(0,0,0))-1,haut=p.push(point(.13*(r()-.5),.13*(r()-.5),1))-1;
      for(let j=0;j<n;j++){const k=(j+1)%n;f.push([bas,j,k],[haut,top+k,top+j]);}
    }
    maille(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[.8,2.4],pas:3,souplesse:0,rayon:1.75,raccord:3},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const tirage=(famille,i)=>rng(g^Math.imul(famille,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const pieces=[],par=Object.create(null);
      function piece(nom,c){
        if(!par[nom]){par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat:23,couleur:PALETTE[c].slice(),groupe:NOM};pieces.push(par[nom]);}
        return par[nom];
      }
      // Les joints verticaux sont alternés et les pierres longues assurent le
      // blocage du mur. Aucun noyau en béton ni mortier. x suit la route.
      const cales=[];
      const assises=[
        {y0:0,y1:.255,demi:.302,largeurs:[.38,.73,.32,.61,.29,.67]},
        {y0:.209,y1:.479,demi:.273,largeurs:[.24,.42,.54,.23,.44,.25,.58,.30]},
        {y0:.428,y1:.704,demi:.246,largeurs:[.63,.24,.46,.54,.25,.55,.33]},
        {y0:.652,y1:.900,demi:.221,largeurs:[.27,.49,.21,.43,.30,.23,.53,.25,.29]}
      ];
      assises.forEach((a,k)=>{
        const r=tirage(1,k),w=a.largeurs.map(v=>v*(.83+.34*r())),sum=w.reduce((x,y)=>x+y,0);
        let x=-1.5;
        const sommet=k===3?Math.floor(r()*w.length):-1;
        w.forEach((v,i)=>{
          const debut=x; x=i===w.length-1?1.5:x+3*v/sum;
          const t=tirage(2,k*20+i),gap=.0015+.0025*t();
          const x0=i===0?-1.5:debut+gap,x1=i===w.length-1?1.5:x-gap;
          const y0=k===0?0:a.y0+.045*(t()-.5);
          const y1=k===3?(i===sommet?.9:.855+.035*t()):a.y1+.057*(t()-.5);
          const z0=-a.demi*(.84+.16*t()),z1=a.demi*(.84+.16*t());
          const col=Math.floor(t()*7);
          bloc(piece('calcaire-'+col,col),[x0,x1,y0,y1,z0,z1],loin,t);
          if(k<3&&i===Math.floor(w.length*(k===1?.71:.37)))cales.push([x,a.y1-.038,-a.demi]);
        });
      });
      // Cales sèches dans quelques joints horizontaux, pas de fausse couche
      // continue. Deux blocs déchaussés reposent au sol côté route.
      cales.forEach(([x,y,z],i)=>{
        const r=tirage(4,i),l=.085+.035*r(),h=.036+.026*r();
        bloc(piece('cales',7),[x-l/2,x+l/2,y-.025,y+h,z+.041,z+.19],loin,r);
      });
      for(let i=0;i<2;i++){
        const r=tirage(3,i),x=i? .77:-.94,z=i?-.56:-.47;
        const l=.23+.09*r(),w=.145+.035*r(),h=.11+.07*r();
        bloc(piece('tombee-'+(i+1),i?2:5),[x-l/2,x+l/2,0,h,z-w/2,z+w/2,i?.56:-.38],loin,r);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
