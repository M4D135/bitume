(function(B){'use strict';B.poste=B.poste||{};
  // Deux profils fermés, x vers l'avant, y vers le haut, z transversal.
  const NOM='aileron-avant-b', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 390;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Profil à nez arrondi et bord de fuite très fin mais non coupant.
  function demi(t){return Math.sqrt(t*(1-t))*(.012+.104*Math.exp(-3.8*t));}
  // Normalisation de l'épaisseur nominale, indépendante de la discrétisation.
  let sommet=0;for(let i=0;i<=2048;i++)sommet=Math.max(sommet,demi(i/2048));
  function profil(t,signe,ep){return signe*ep*.5*demi(t)/sommet;}
  function loft(nom,mat,couleur,stations,anneau,point){
    const p=[], faces=[], normales=[];
    for(let i=0;i<stations;i++)for(let j=0;j<anneau;j++){
      const a=TAU*j/anneau,t=(1-Math.cos(a))/2;
      p.push(point(i/(stations-1),t,j<anneau/2?1:-1));normales.push([0,0,0]);
    }
    for(let i=0;i<stations-1;i++)for(let j=0;j<anneau;j++){
      const a=i*anneau+j,b=i*anneau+(j+1)%anneau,c=b+anneau,d=a+anneau;
      // Alternance des diagonales sans changer les contours ni les normales.
      if((i+j)%2)faces.push([a,b,d],[b,c,d]);else faces.push([a,b,c],[a,c,d]);
    }
    for(const f of faces){
      const n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
      for(let j=0;j<3;j++){
        const k=f[j],u=sub(p[f[(j+1)%3]],p[k]),v=sub(p[f[(j+2)%3]],p[k]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let l=0;l<3;l++)normales[k][l]+=n[l]*w;
      }
    }
    const n=normales.map(unit);
    const tri=faces.map(f=>[...f.map(k=>p[k]),...f.map(k=>n[k])]);
    // Les coupes d'extrémité restent planes; le pli ne rabat pas le profil.
    for(const cote of [-1,1]){
      const o=cote<0?0:(stations-1)*anneau, nn=[0,0,cote];
      const emet=(a,b,c)=>tri.push(cote<0?[a,c,b,nn,nn,nn]:[a,b,c,nn,nn,nn]);
      for(let j=0;j<anneau/2;j++){
        const a=p[o+j],b=p[o+j+1],c=p[o+(anneau-j-1)%anneau],d=p[o+(anneau-j)%anneau];
        if(b!==c)emet(a,b,c);
        if(a!==d)emet(a,c,d);
      }
    }
    return {nom:'poste-'+NOM+'-'+nom,tri,mat,couleur:couleur.slice(),groupe:NOM};
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:2,souplesse:0,rayon:1.02,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const phases=Array.from({length:5},()=>r()*TAU);
      const amplitude=.7+.6*r();
      function forme(u,t,signe,volet){
        const v=2*u-1,tip=Math.pow(Math.abs(v),7);
        const s=(Math.sin(3.1*v+phases[0])+.37*Math.sin(7.7*v+phases[1]))*amplitude;
        const sweep=(.018+.003*s)*tip+.0017*s;
        const corde=(volet ? .17 : .30)-(volet ? .005 : .008)*tip*(1+.18*s),ep=volet ? .016 : .030;
        const x=(volet ? -.17 : .15)-corde*t-sweep;
        const cambrure=(volet ? .005 : .003)*Math.sin(Math.PI*t);
        const y=(volet ? .027 : .015)+(volet ? .050 : .002)*t-cambrure+profil(t,signe,ep*(1-.12*tip))
          +.0038*tip+.0012*Math.sin(2.4*v+phases[2])*amplitude+.0006*Math.sin(9*v+phases[3])*t+(volet ? .0009*Math.sin(4*v+phases[4])*t : 0);
        return [x,y,v*(volet ? .94 : .95)];
      }
      const p=[loft('plan-principal',16,[.72,.62,.50],loin?9:25,loin?16:36,(u,t,s)=>forme(u,t,s,false)),
        loft('volet',16,[.42,.022,.016],loin?9:25,loin?16:36,(u,t,s)=>forme(u,t,s,true))];
      // Ancrage exact au plan local y=0 sans modifier la fente.
      const vus=new Set();let bas=Infinity;
      for(const piece of p)for(const tr of piece.tri)for(let i=0;i<3;i++){vus.add(tr[i]);bas=Math.min(bas,tr[i][1]);}
      for(const v of vus)v[1]-=bas;
      return p;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
