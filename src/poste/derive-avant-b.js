(function(B){'use strict';B.poste=B.poste||{};
  // Dérive droite : x vers le nez, y vertical, z vers l'extérieur.
  // Tôle composite laquée, chanfreins en volume et deux vis à six pans creux.
  const NOM='derive-avant-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Toutes les primitives ont une topologie fermée et un ordre extérieur.
  // Moyenne angulaire, indépendante du découpage de chaque quadrilatère.
  function mesh(p,v,f,forcer){
    const n=v.map(()=>[0,0,0]), faces=f.map(t=>{
      const a=v[t[0]],b=v[t[1]],c=v[t[2]], d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const k=t[j],u=sub(v[t[(j+1)%3]],v[k]),w=sub(v[t[(j+2)%3]],v[k]);
        n[k]=add(n[k],mul(d,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
      return d;
    });
    const normals=n.map((a,i)=>forcer&&forcer(i)||unit(a));
    f.forEach((t,i)=>p.tri.push([...t.map(k=>v[k]),...t.map(k=>dot(normals[k],faces[i])>.015?normals[k]:faces[i])]));
  }
  function bandes(f,n,k){for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}}
  function panneau(p,r,loin){
    // Points d'appui gardés aux deux LOD, coins coupés et nez incliné vers l'arrière.
    const coins=[[-.260,.026],[-.253,.005],[-.234,0],[.239,0],[.260,.014],[.249,.041],[.116,.307],[.100,.320],[-.225,.320],[-.242,.307],[-.251,.182]];
    const contour=[];
    for(let i=0;i<coins.length;i++){
      const a=coins[i],b=coins[(i+1)%coins.length];contour.push(a);
      if(!loin&&Math.hypot(b[0]-a[0],b[1]-a[1])>.045){
        const nb=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.027);
        for(let j=1;j<nb;j++){
          const q=mix(a,b,(j+.36*(r()-.5))/nb),d=sub(b,a),n=unit([-d[1],d[0]]);
          const k=.00025+.00115*r()*r();contour.push(add(q,mul(n,k)));
        }
      }
    }
    const n=contour.length,v=[],f=[],centre=[-.037,.154];
    const ep=contour.map(()=>.00575+.00025*r());
    const z=([x,y])=>.00016*Math.sin(x*11+y*5)*Math.sin(y*17);
    // La peau reste plane au centre ; seuls le chant et le chanfrein ont du relief.
    for(let k=0;k<4;k++)for(let i=0;i<n;i++){
      const q=contour[i],inset=k===0||k===3;
      const xy=inset?mix(q,centre,.010):q;
      v.push([...xy,z(xy)+(k<2?-1:1)*(inset?.006:ep[i]-.00145)]);
    }
    for(let k=0;k<3;k++)bandes(f,n,k);
    v.push([...centre,z(centre)-.006],[...centre,z(centre)+.006]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([4*n,j,i],[4*n+1,3*n+i,3*n+j]);}
    mesh(p,v,f,i=>{
      const signe=i<n||i===4*n?-1:i>=3*n&&i!==4*n?1:0;
      if(!signe)return null;
      const [x,y]=v[i],a=x*11+y*5,b=y*17;
      const dx=.00176*Math.cos(a)*Math.sin(b),dy=.0008*Math.cos(a)*Math.sin(b)+.00272*Math.sin(a)*Math.cos(b);
      return mul(unit([-dx,-dy,1]),signe);
    });
    return z;
  }
  // Profil de révolution (axe z), avec logement hexagonal réellement creusé.
  function vis(p,x,y,z,profil,n,angle){
    const v=[],f=[];
    for(const [rayon,h,hex] of profil)for(let j=0;j<n;j++){
      const a=TAU*j/n+angle;
      const fac=hex?Math.cos(Math.PI/6)/Math.cos((TAU*j/n+Math.PI/6)%(Math.PI/3)-Math.PI/6):1;
      v.push([x+rayon*fac*Math.cos(a),y+rayon*fac*Math.sin(a),z+h]);
    }
    const m=profil.length;
    for(let k=0;k<m-1;k++)bandes(f,n,k);
    v.push([x,y,z+profil[0][1]],[x,y,z+profil[m-1][1]]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([m*n,j,i],[m*n+1,(m-1)*n+i,(m-1)*n+j]);}
    mesh(p,v,f);
  }
  // Éclats de peinture : lentilles irrégulières, micrométriques et enterrées
  // dans la peau, pas d'autocollants ni de motif périodique.
  function eclat(p,x,y,z,rx,ry,angle,r){
    const v=[],f=[],n=5,cs=Math.cos(angle),sn=Math.sin(angle);
    for(let j=0;j<n;j++){
      const a=j*TAU/n+.35*(r()-.5),k=.65+.35*r(),u=rx*k*Math.cos(a),w=ry*k*Math.sin(a);
      v.push([x+u*cs-w*sn,y+u*sn+w*cs,z-.000035]);
    }
    v.push([x,y,z+.00010],[x,y,z-.00036]);
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([n,j,k],[n+1,k,j]);}
    mesh(p,v,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.52,souplesse:0,rayon:.27,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
    const z=panneau(p('laque',16,[.42,.022,.016]),rng(g^0x43f17a12),loin);
    const r=rng(g^0xf1ba4c21);
    const rondelles=p('rondelles',1.125,[.19,.18,.16]),fonds=p('fonds-six-pans',7,[.026,.025,.023]);
    for(let i=0;i<2;i++){
      const x=(i? .128:-.158)+.002*(r()-.5),y=(i?.066:.079)+.003*(r()-.5),h=z([x,y])+.0055;
      vis(rondelles,x,y,h,loin?[[.0105,0],[.0102,.0014]]:[[.0105,0],[.0108,.00045],[.0102,.00145]],loin?6:18,r()*TAU);
      const angle=r()*TAU;
      vis(p('fixation-'+(i+1),1.125,[.32,.30,.27]),x,y,h+.001,loin?[[.0078,0],[.0075,.003],[.0033,.003,1],[.0030,.0013,1]]:[[.0076,0],[.008,.0006],[.008,.0018],[.0072,.0033],[.0035,.0033,1],[.0031,.0013,1]],loin?6:24,angle);
      vis(fonds,x,y,h+.001,[[.00282,.00125,1],[.00282,.00144,1]],loin?6:12,angle);
    }
    if(!loin){
      const sombre=p('appret-use',7,[.075,.067,.058]),clair=p('chant-egratigne',1.125,[.25,.21,.17]);
      for(let i=0;i<23;i++){
        const x=-.222+.448*r(),y=.004+.009*r()*r(),rx=.0015+.0055*r(),ry=.00035+.0015*r();
        eclat(i%5===0?clair:sombre,x,y,.00612+z([x,y]),rx,ry,.55*(r()-.5),r);
      }
      for(let i=0;i<8;i++){
        const y=.035+.243*r(),x=.249-(y-.041)*.50-.004-.006*r();
        eclat(i%4===0?clair:sombre,x,y,.00612+z([x,y]),.001+.0015*r(),.0006+.0007*r(),-1.08+.25*r(),r);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
