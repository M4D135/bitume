(function(B){'use strict';B.poste=B.poste||{};
  // Coaming monocoque, ouvert vers le siège. x avant, y haut, z droite.
  const NOM='bord-cockpit-e', T=2.30;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const face=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function bruit(g,i){let h=Math.imul(g^Math.imul(i+1,0x9e3779b1),0x85ebca6b);h=Math.imul(h^(h>>>16),0xc2b2ae35);return ((h^(h>>>13))>>>0)/4294967296;}
  const hauteur=d=>.034-.024*(d/.105)**2;
  function section(t,loin){
    const a=Math.abs(t)/T, large=Math.sin(Math.PI*a)**2;
    const s=.039-.014*large, e=s+.006+.052*large;
    if(loin)return [[-.006,-.045],[-.017,.020],[-.009,.030],[.010,hauteur(.010)],[s,hauteur(s)],[e,hauteur(e)],[.104,-.045]];
    return [[-.006,-.045],[-.013,-.012],[-.018,.010],[-.018,.019],[-.013,.028],[-.004,.033],[.012,hauteur(.012)],[s,hauteur(s)],[e,hauteur(e)],[.088,hauteur(.088)],[.104,.002],[.104,-.024],[.085,-.045]];
  }
  function repere(t){
    const c=Math.cos(t),s=Math.sin(t), dx=-.59*s,dz=.36*(c-.14*Math.cos(2*t));
    return [[.59*c-.10,.045+.060*(c-Math.cos(T))/(1-Math.cos(T)),.36*s*(1-.14*c)],unit([dz,0,-dx])];
  }
  function point(c,n,d,h){return [c[0]+n[0]*d,c[1]+h,c[2]+n[2]*d];}
  function triangle(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  function rivet(p,collerette,c,n,u,r,loin){
    u=unit(sub(u,mul(n,dot(u,n))));const v=cross(n,u), k=loin?4:8;
    const top=add(c,mul(n,.00062)), bottom=add(c,mul(n,-.00042));
    const base=[],bord=[],haut=[],rad=[];
    for(let i=0;i<k;i++){
      const a=i*2*Math.PI/k,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));rad.push(d);
      base.push(add(bottom,mul(d,r)));
      bord.push(add(add(c,mul(n,.00017)),mul(d,r)));
      haut.push(add(add(c,mul(n,.00020)),mul(d,r*(loin?.88:.76))));
    }
    const bas=mul(n,-1);
    for(let i=0;i<k;i++){
      const j=(i+1)%k;
      if(loin){triangle(p,top,haut[i],haut[j],n,n,n);triangle(p,bottom,haut[j],haut[i],bas,bas,bas);continue;}
      const ni=unit(add(n,mul(rad[i],.16))), nj=unit(add(n,mul(rad[j],.16)));
      triangle(p,top,haut[i],haut[j],n,ni,nj);
      triangle(collerette,base[i],base[j],bord[j],rad[i],rad[j],rad[j]);
      triangle(collerette,base[i],bord[j],bord[i],rad[i],rad[j],rad[i]);
      triangle(collerette,bord[i],bord[j],haut[j],n,n,n);
      triangle(collerette,bord[i],haut[j],haut[i],n,n,n);
      triangle(collerette,bottom,base[j],base[i],bas,bas,bas);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.72,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1,g=seed(o.graine);
      const piece=(nom,mat,couleur)=>({nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM});
      const rouge=piece('coque',16,[.42,.022,.016]), creme=piece('bande',16,[.72,.62,.50]);
      const jonc=piece('jonc-roule',1.125,[.29,.25,.21]), rivets=piece('rivets',1.125,[.14,.12,.10]), collerette=piece('collerettes',7,[.030,.025,.021]);
      const N=loin?10:40, M=loin?7:13, rang=loin?3:6, points=[], normales=[], faces=[];
      for(let i=0;i<=N;i++){
        const u=2*i/N-1,t=T*(loin?.72*u+.28*u*u*u:u),[c,n]=repere(t);
        for(const [d,h] of section(t,loin)){points.push(point(c,n,d,h));normales.push([0,0,0]);}
      }
      function flanc(p,a,b,c){
        const ids=[a,b,c],f=face(points[a],points[b],points[c]);faces.push([p,ids,f]);
        for(let i=0;i<3;i++){
          const x=ids[i],u=sub(points[ids[(i+1)%3]],points[x]),v=sub(points[ids[(i+2)%3]],points[x]);
          normales[x]=add(normales[x],mul(f,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
        }
      }
      for(let i=0;i<N;i++)for(let j=0;j<M;j++){
        const k=(j+1)%M,a=i*M+j,b=(i+1)*M+j,c=(i+1)*M+k,d=i*M+k,p=j===rang+1?creme:j===(loin?1:4)?jonc:rouge;
        flanc(p,a,b,c);flanc(p,a,c,d);
      }
      const lisses=normales.map(unit);
      for(const [p,ids,f] of faces){
        const ns=ids.map(i=>dot(lisses[i],f)>1e-8?lisses[i]:f);
        triangle(p,...ids.map(i=>points[i]),...ns);
      }
      // Fermetures de la tôle aux extrémités, normales du plan de coupe.
      for(const i of [0,N]){
        const [c,n]=repere(i===0?-T:T),centre=point(c,n,.043,-.014);
        const normal=mul([-n[2],0,n[0]],i===0?-1:1);
        for(let j=0;j<M;j++){
          const a=points[i*M+j],b=points[i*M+(j+1)%M];
          triangle(rouge,centre,i===0?a:b,i===0?b:a,normal,normal,normal);
        }
      }
      // Rivets ancrés sur les triangles réels (même en LOD), jamais flottants.
      for(let j=0;j<24;j++){
        const pos=(j+.5)/24*N,i=Math.floor(pos),u=pos-i,v=.47;
        const r=Math.abs(-T+2*T*pos/N)>1.25?(loin?0:1):rang;
        const a=points[i*M+r],b=points[(i+1)*M+r],c=points[(i+1)*M+r+1],d=points[i*M+r+1];
        const p=u>=v?add(add(mul(a,1-u),mul(b,u-v)),mul(c,v)):add(add(mul(a,1-v),mul(c,u)),mul(d,v-u));
        const n=u>=v?face(a,b,c):face(a,c,d),t=sub(b,a);
        rivet(rivets,collerette,p,n,t,.0050+.0003*bruit(g,j),loin);
      }
      return loin?[rouge,creme,jonc,rivets]:[rouge,creme,jonc,rivets,collerette];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
