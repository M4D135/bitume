(function(B){'use strict';B.poste=B.poste||{};
  const NOM='volant-trois-branches-e', T=2*Math.PI, R=.137;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  // Vue pilote depuis -x ; centre à y=.15, axe de direction suivant x.
  const radial=(a)=>[0,Math.cos(a),Math.sin(a)];
  const point=(x,r,a)=>[x,.15+r*Math.cos(a),r*Math.sin(a)];
  function face(p,a,b,c,na,nb,nc){
    const n=cross(sub(b,a),sub(c,a));
    if(dot(n,add(add(na,nb),nc))<0) p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  // Corps de révolution autour de x ; profil ordonné du pilote vers la colonne.
  function tour(p,n,profil,cy=.15,cz=0,phase=0){
    const rings=profil.map(([x,r])=>Array.from({length:n},(_,i)=>[x,cy+r*Math.cos(phase+i*T/n),cz+r*Math.sin(phase+i*T/n)]));
    const seg=profil.slice(1).map(([x,r],i)=>unit([profil[i][1]-r,x-profil[i][0],0]));
    const normals=profil.map((_,j)=>{
      const a=j?seg[j-1]:[-1,0,0], b=j<seg.length?seg[j]:[1,0,0];
      return unit(add(a,b));
    });
    const norm=(j,i)=>{const a=phase+i*T/n;return [normals[j][0],normals[j][1]*Math.cos(a),normals[j][1]*Math.sin(a)];};
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;quad(p,rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],norm(j,i),norm(j,k),norm(j+1,k),norm(j+1,i));
    }
    for(const j of [0,rings.length-1]){
      const normal=[j===0?-1:1,0,0], c=[profil[j][0],cy,cz];
      for(let i=0;i<n;i++)face(p,c,rings[j][i],rings[j][(i+1)%n],normal,normal,normal);
    }
  }
  function jante(p,loin){
    const n=loin?20:56;
    const angles=loin?[0,60,90,180,270,300]:[0,30,60,90,120,150,180,210,219,225,231,270,300,330];
    const profil=angles.map(a=>{const t=a*Math.PI/180, creux=!loin&&a===225?.00025:0;return [( .0125-creux)*Math.cos(t),R+(.013-creux)*Math.sin(t),t];});
    const pts=Array.from({length:n},(_,i)=>profil.map(([x,r])=>point(x,r,i*T/n)));
    const ns=Array.from({length:n},(_,i)=>profil.map(([,,t])=>unit([Math.cos(t)/.0125,Math.sin(t)*Math.cos(i*T/n)/.013,Math.sin(t)*Math.sin(i*T/n)/.013])));
    for(let i=0;i<n;i++)for(let j=0;j<profil.length;j++){
      const k=(i+1)%n,l=(j+1)%profil.length;
      quad(p,pts[i][j],pts[k][j],pts[k][l],pts[i][l],ns[i][j],ns[k][j],ns[k][l],ns[i][l]);
    }
  }
  function branche(p,a,loin){
    // Les deux boucles homologues forment un vrai ajour traversant, pas une tache.
    const o=loin?[[.029,-.017],[.132,-.010],[.132,.010],[.029,.017]]:
      [[.028,-.014],[.037,-.020],[.105,-.015],[.132,-.011],[.132,.011],[.105,.015],[.037,.020],[.028,.014]];
    const h=loin?[[.053,-.006],[.110,-.004],[.110,.004],[.053,.006]]:
      [[.053,-.003],[.059,-.007],[.098,-.0055],[.111,-.0028],[.111,.0028],[.098,.0055],[.059,.007],[.053,.003]];
    const pos=([u,v],d)=>[.009-.073*u+d,.15+u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a)];
    const n=o.length, front=unit([-1,-.073*Math.cos(a),-.073*Math.sin(a)]), back=mul(front,-1);
    const blend=(v,w)=>v.map((x,i)=>x+.055*(w[i]-x));
    const of=o.map(v=>pos(v,loin?-.00165:-.00085)),hf=h.map(v=>pos(v,loin?-.00165:-.00085));
    const ob=o.map(v=>pos(v,.00165)),hb=h.map(v=>pos(v,.00165));
    const oc=loin?of:o.map((v,i)=>pos(blend(v,h[i]),-.00165));
    const hc=loin?hf:h.map((v,i)=>pos(blend(v,o[i]),-.00165));
    // Une seule bande de chanfrein côté pilote, pour les reflets des arêtes.
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      quad(p,oc[i],oc[k],hc[k],hc[i],front,front,front,front);
      quad(p,ob[i],ob[k],hb[k],hb[i],back,back,back,back);
      for(const [f,b,c,sgn] of [[of,ob,oc,1],[hf,hb,hc,-1]]){
        const s=mul(unit(cross(sub(f[k],f[i]),sub(b[i],f[i]))),sgn);
        quad(p,f[i],f[k],b[k],b[i],s,s,s,s);
        if(!loin){const v=unit(add(s,front));quad(p,c[i],c[k],f[k],f[i],v,v,v,v);}
      }
    }
  }
  function fil(p,a,delta){
    const phi=5*Math.PI/4, r=R+.013*Math.sin(phi), x=.0125*Math.cos(phi);
    const n=unit([Math.cos(phi),Math.sin(phi)*Math.cos(a),Math.sin(phi)*Math.sin(a)]);
    const centre=add(point(x,r,a),mul(n,.0008));
    const t=[0,-Math.sin(a),Math.cos(a)], q=unit(cross(n,t));
    const axe=unit(add(mul(t,.85),mul(q,delta*.53))), cote=unit(cross(n,axe));
    const v=[add(centre,mul(axe,-.0027)),add(centre,mul(axe,.0027))];
    const dirs=[n,cote,mul(n,-1),mul(cote,-1)];
    const ring=dirs.map(d=>add(centre,mul(d,.00070)));
    for(let i=0;i<4;i++){
      const j=(i+1)%4;face(p,v[0],ring[i],ring[j],mul(axe,-1),dirs[i],dirs[j]);
      face(p,v[1],ring[i],ring[j],axe,dirs[i],dirs[j]);
    }
  }
  function vis(p,loin,cy,cz,a){
    if(loin){ // Six petites têtes pyramidales, même cercle de fixation.
      const c=[-.0196,cy,cz], v=Array.from({length:3},(_,i)=>[-.0175,cy+.0034*Math.cos(a+i*T/3),cz+.0034*Math.sin(a+i*T/3)]);
      const bn=[1,0,0];face(p,v[0],v[1],v[2],bn,bn,bn);
      for(let i=0;i<3;i++){const j=(i+1)%3;const normal=unit(cross(sub(v[i],c),sub(v[j],c)));const n=normal[0]>0?mul(normal,-1):normal;face(p,c,v[i],v[j],n,n,n);}return;
    }
    // Tête six pans avec empreinte hexagonale réelle, fond en retrait.
    const n=6, profiles=[[-.017,.0035],[-.021,.0035],[-.022,.00285],[-.022,.00165],[-.0196,.00165]];
    const rings=profiles.map(([x,r])=>Array.from({length:n},(_,i)=>[x,cy+r*Math.cos(a+i*T/n),cz+r*Math.sin(a+i*T/n)]));
    for(let j=0;j<4;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n, u=unit([0,Math.cos(a+(i+.5)*T/n),Math.sin(a+(i+.5)*T/n)]);
      const s=j===0?u:j===1?unit(add(u,[-1,0,0])):j===2?[-1,0,0]:mul(u,-1);
      quad(p,rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],s,s,s,s);
    }
    for(const [j,norm] of [[0,[1,0,0]],[4,[-1,0,0]]])for(let i=0;i<n;i++)face(p,[profiles[j][0],cy,cz],rings[j][i],rings[j][(i+1)%n],norm,norm,norm);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.30,souplesse:0,rayon:.15,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    jante(piece('cuir',28,[.028,.025,.023]),loin);
    const alu=piece('branches-ajourees',1.125,[.44,.43,.40]);
    for(const a of [Math.PI/2,Math.PI,3*Math.PI/2])branche(alu,a,loin);
    tour(piece('moyeu',1.125,[.20,.195,.18]),loin?10:24,loin?[[-.017,.040],[.004,.041],[.017,.029]]:[[-.017,.038],[-.014,.042],[.004,.042],[.017,.029]]);
    if(!loin){
      tour(piece('cabochon',7.375,[.018,.017,.016]),16,[[-.024,.008],[-.023,.018],[-.020,.024],[-.0165,.024]]);
      const couture=piece('couture',29.125,[.090,.078,.064]);
      for(let i=0;i<56;i++)fil(couture,(i+.5)*T/56,i%2?1:-1);
    }
    const fixation=piece('six-vis',1.25,[.42,.41,.39]);
    for(let i=0;i<6;i++){const a=i*T/6+.1;vis(fixation,loin,.15+.031*Math.cos(a),.031*Math.sin(a),a);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
