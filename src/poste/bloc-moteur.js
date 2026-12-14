(function(B){'use strict';B.poste=B.poste||{};
  // V12 ouvert, 60 degrés, distribution à l'avant (+x). Mètres, couleurs linéaires.
  const T=2*Math.PI,C=Math.sqrt(3)/2,S=.5;
  const palette={carter:[1.125,[.32,.30,.275]],fonderie:[1.125,[.25,.25,.24]],
    plans:[1.125,[.53,.52,.49]],chemises:[1.25,[.24,.25,.26]],fonds:[7,[.025,.026,.025]],
    nervures:[1.125,[.30,.29,.27]],poulies:[1.125,[.27,.28,.29]],moyeux:[1.25,[.44,.43,.40]],
    courroies:[7.25,[.019,.018,.017]],vis:[1.25,[.37,.36,.33]],joints:[7,[.065,.054,.041]],
    stries:[1.125,[.39,.38,.35]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Les normales analytiques restent continues sur les cylindres et les lèvres.
  // Les arêtes usinées ou les plans de joint restent francs.
  function tri(p,a,b,c,na,nb,nc){
    const f=cross(sub(b,a),sub(c,a));
    if(!na)na=nb=nc=unit(f);else{nb=nb||na;nc=nc||na;}
    if(dot(f,add(add(na,nb),nc))<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){
    if(!na){na=nb=nc=nd=unit(cross(sub(b,a),sub(c,a)));}else{nb=nb||na;nc=nc||na;nd=nd||na;}
    tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);
  }
  function box(p,lo,hi){
    const [x,y,z]=lo,[X,Y,Z]=hi;
    const v=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]];
    for(const [a,b,c,d,n] of [[0,3,2,1,[0,0,-1]],[4,5,6,7,[0,0,1]],[0,4,7,3,[-1,0,0]],[1,2,6,5,[1,0,0]],[0,1,5,4,[0,-1,0]],[3,7,6,2,[0,1,0]]])quad(p,v[a],v[b],v[c],v[d],n);
  }
  // Prisme de carter à coins abattus, plans de joint nets et chanfreins réels.
  function carter(p,x0,x1,y0,y1,z,b,loin){
    if(loin){box(p,[x0,y0,-z],[x1,y1,z]);return;}
    const contour=(y,r,c)=>[[-r+c,y,-r],[r-c,y,-r],[r,y,-r+c],[r,y,r-c],[r-c,y,r],[-r+c,y,r],[-r,y,r-c],[-r,y,-r+c]];
    const ring=(y,d)=>{const a=contour(y,z-d,b*.65);return a.map((v,i)=>[i===0||i===5||i===6||i===7?x0+d+(i===0||i===5?b:0):x1-d-(i===1||i===4?b:0),y,v[2]]);};
    // Le rectangle longitudinal est plus long que large.
    const rs=[ring(y0,b*.65),ring(y0+b,0),ring(y1-b,0),ring(y1,b*.65)];
    for(let k=0;k<3;k++)for(let i=0;i<8;i++){const j=(i+1)%8,a=rs[k][i],d=rs[k][j],c=rs[k+1][j],bb=rs[k+1][i];
      const n=unit(cross(sub(bb,a),sub(c,a)));quad(p,a,bb,c,d,n);}
    for(let i=1;i<7;i++){tri(p,rs[0][0],rs[0][i],rs[0][i+1],[0,-1,0]);tri(p,rs[3][0],rs[3][i],rs[3][i+1],[0,1,0]);}
  }
  // Disque sur l'axe x. Les dents sont dans le profil, pas dans une texture.
  function disque(p,x0,x1,y,z,r,n,dente){
    const a=[],b=[],ns=[];
    for(let i=0;i<n;i++){const t=T*i/n,rr=r-(dente&&i%4<2?.0024:0);a.push([x0,y+rr*Math.cos(t),z+rr*Math.sin(t)]);b.push([x1,y+rr*Math.cos(t),z+rr*Math.sin(t)]);ns.push([0,Math.cos(t),Math.sin(t)]);}
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,a[i],a[j],b[j],b[i],ns[i],ns[j],ns[j],ns[i]);tri(p,[x0,y,z],a[i],a[j],[-1,0,0]);tri(p,[x1,y,z],b[i],b[j],[1,0,0]);}
  }
  // Deux boucles à tangentes communes, rayon de came supérieur au vilebrequin.
  function courroie(p,x,y,z,loin){
    const A=[.080,0],B=[y,z],ra=.025,rb=.043;
    const d=Math.hypot(y-A[0],z),alpha=Math.atan2(z,y-A[0]),beta=Math.acos((ra-rb)/d);
    const t0=alpha-beta,t1=alpha+beta,chemin=[];
    const point=(c,r,t)=>[c[0]+r*Math.cos(t),c[1]+r*Math.sin(t),Math.cos(t),Math.sin(t)];
    const arc=(c,r,a,b,n)=>{for(let i=0;i<=n;i++)chemin.push(point(c,r,a+(b-a)*i/n));};
    const ligne=(a,b,n)=>{for(let i=1;i<n;i++)chemin.push(mix(a,b,i/n));};
    const n=loin?2:12,m=loin?1:7;
    arc(B,rb,t0,t1,n);ligne(point(B,rb,t1),point(A,ra,t1),m);
    arc(A,ra,t1,t0+T,n);ligne(point(A,ra,t0),point(B,rb,t0),m);
    const w=loin?.009:.010,ext=[],int=[];
    chemin.forEach(([a,b,ny,nz],i)=>{const e=.0055,k=loin?.0005:(i%2?.0002:.0018);
      ext.push([[x-w/2,a+e*ny,b+e*nz],[x+w/2,a+e*ny,b+e*nz]]);
      int.push([[x-w/2,a+k*ny,b+k*nz],[x+w/2,a+k*ny,b+k*nz]]);});
    for(let i=0;i<chemin.length;i++){const j=(i+1)%chemin.length,n1=[0,chemin[i][2],chemin[i][3]],n2=[0,chemin[j][2],chemin[j][3]];
      quad(p,ext[i][0],ext[j][0],ext[j][1],ext[i][1],n1,n2,n2,n1);
      quad(p,int[i][0],int[j][0],int[j][1],int[i][1],mul(n1,-1),mul(n2,-1),mul(n2,-1),mul(n1,-1));
      quad(p,ext[i][0],int[i][0],int[j][0],ext[j][0],[-1,0,0]);
      quad(p,ext[i][1],int[i][1],int[j][1],ext[j][1],[1,0,0]);}
  }
  B.poste['bloc-moteur']={placement:{recul:[1,4],pas:2,souplesse:0,rayon:.37,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const pieces=[],parNom=Object.create(null),p=nom=>{if(!parNom[nom]){const [mat,couleur]=palette[nom];parNom[nom]={nom:'poste-bloc-moteur-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'bloc-moteur'};pieces.push(parNom[nom]);}return parNom[nom];};
    // Variation discrète de patine, aucune incidence sur les interfaces mécaniques.
    const patine=.94+.12*r();p('fonderie').couleur=p('fonderie').couleur.map(v=>v*patine);
    carter(p('carter'),-.280,.244,0,.108,.103,.012,loin);
    carter(p('joints'),-.285,.246,.100,.107,.111,.003,loin);
    carter(p('fonderie'),-.300,-.282,.032,.162,.116,.005,loin);
    const div=loin?1:5,N=4*div,dx=.084,hx=dx/2,hz=.054,x0=-.280;
    for(const s of [-1,1]){
      const n=[0,C,s*S],v=[0,-s*S,C];
      const P=(x,u,h)=>add([x,.238,s*.105],add(mul(v,u),mul(n,h)));
      const radial=(a)=>add([Math.cos(a),0,0],mul(v,Math.sin(a)));
      const bord=[];for(let c=0;c<6;c++){
        const x=x0+(c+.5)*dx,per=[];
        for(let e=0;e<4;e++)for(let k=0;k<div;k++){const t=k/div;const corners=[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]];per.push(mix(corners[e],corners[(e+1)%4],t));}
        const a=per.map(([u,w])=>Math.atan2(w,u)),outer=per.map(([u,w])=>P(x+u,w,0));
        const bore=(rad,h)=>a.map(t=>P(x+rad*Math.cos(t),rad*Math.sin(t),h));
        const lip=bore(.037,0),inter=loin?lip:bore(.032,-.004),bas=bore(loin?.037:.032,-.079);
        for(let i=0;i<N;i++){const j=(i+1)%N,ri=mul(radial(a[i]),-1),rj=mul(radial(a[j]),-1);
          quad(p('plans'),outer[i],outer[j],lip[j],lip[i],n);
          if(!loin)quad(p('chemises'),lip[i],lip[j],inter[j],inter[i],unit(add(n,ri)),unit(add(n,rj)),ri,rj);
          quad(p('chemises'),inter[i],inter[j],bas[j],bas[i],ri,rj,rj,ri);
          tri(p('fonds'),P(x,0,-.079),bas[i],bas[j],n);
        }
        // Bords externes du banc uniquement, aucune cloison entre cellules.
        for(let e=0;e<4;e++)if(e===0||e===2||(e===1&&c===5)||(e===3&&c===0)){
          for(let k=0;k<div;k++){const i=e*div+k,j=(i+1)%N;bord.push([per[i],per[j],x,e]);}
        }
      }
      for(const [a,b,x,e] of bord){const A=P(x+a[0],a[1],0),B=P(x+b[0],b[1],0),D=P(x+a[0],a[1]*.87,-.123),E=P(x+b[0],b[1]*.87,-.123);
        const normal=e===0?mul(v,-1):e===1?[1,0,0]:e===2?v:[-1,0,0];
        quad(p('fonderie'),A,B,E,D,normal);tri(p('fonderie'),P(x0+3*dx,0,-.123),D,E,mul(n,-1));}
      if(!loin){
        // Nervures de fonderie verticales, tirants, pions de centrage et stries d'usinage.
        for(let c=0;c<7;c++){
          const x=x0+c*dx+(c===0?.009:c===6?-.009:0),w=s*.054;
          const A=P(x-.004,w,-.013),B=P(x+.004,w,-.013),D=P(x-.004,w*.87,-.111),E=P(x+.004,w*.87,-.111);
          const F=add(A,mul(v,s*.008)),G=add(B,mul(v,s*.008)),H=add(D,mul(v,s*.003)),I=add(E,mul(v,s*.003));
          quad(p('nervures'),A,B,G,F,n);quad(p('nervures'),D,H,I,E,mul(n,-1));quad(p('nervures'),F,G,I,H,mul(v,s));
          quad(p('nervures'),A,F,H,D,[-1,0,0]);quad(p('nervures'),B,E,I,G,[1,0,0]);quad(p('nervures'),A,D,E,B,mul(v,-s));
        }
        for(let c=0;c<6;c++)for(const cote of [-1,1]){
          const x=x0+(c+.5)*dx+.034,u=cote*.044;
          const centre=P(x,u,.001),rad=.0045,Nb=6;
          const anneau=(h)=>Array.from({length:Nb},(_,i)=>add(add(centre,mul(n,h)),mul(radial(T*i/Nb),rad)));
          const A=anneau(0),B=anneau(.004);
          for(let i=0;i<Nb;i++){const j=(i+1)%Nb;quad(p('vis'),A[i],A[j],B[j],B[i],radial(T*(i+.5)/Nb));tri(p('vis'),centre,A[i],A[j],mul(n,-1));tri(p('vis'),add(centre,mul(n,.004)),B[i],B[j],n);}
        }
        // Fines traces parallèles sur les faces externes, sans décalque ni texture.
        for(let k=0;k<18;k++){const x=-.253+.43*r(),h=-.024-.076*r(),u=s*.054*(1+.13*h/.123)+s*.00015;
          const A=P(x,u,h),B=P(x+.012+.014*r(),u,h),D=add(A,mul(n,.00045)),E=add(B,mul(n,.00045));quad(p('stries'),A,B,E,D,mul(v,s));}
      }
      const x=s<0?.266:.287,cy=.218,cz=s*.105;
      if(!loin){disque(p('fonderie'),.220,x-.006,cy,cz,.023,12,false);}
      else box(p('fonderie'),[.220,cy-.012,cz-.012],[x-.006,cy+.012,cz+.012]);
      disque(p('poulies'),x-.006,x+.006,cy,cz,.043,loin?6:40,!loin);
      disque(p('poulies'),x-.006,x+.006,.080,0,.025,loin?6:32,!loin);
      if(!loin){
        disque(p('joints'),x+.0061,x+.0074,cy,cz,.033,12,false);
        disque(p('moyeux'),x-.007,x+.009,cy,cz,.019,16,false);disque(p('moyeux'),x-.007,x+.009,.080,0,.011,12,false);
        // Quatre nervures radiales sur chaque voile, contraste du métal usiné.
        for(let i=0;i<4;i++){
          const a=T*(i+.125)/4,c=Math.cos(a),d=Math.sin(a),q=(xx,rr,ww)=>[xx,cy+rr*c-ww*d,cz+rr*d+ww*c];
          const A=q(x+.0075,.018,-.003),B=q(x+.0075,.033,-.004),C=q(x+.0075,.033,.004),D=q(x+.0075,.018,.003);
          const lift=v=>add(v,[.0015,0,0]),E=lift(A),F=lift(B),G=lift(C),H=lift(D);
          quad(p('moyeux'),A,B,C,D,[-1,0,0]);quad(p('moyeux'),E,F,G,H,[1,0,0]);
          quad(p('moyeux'),A,E,F,B,[0,d,-c]);quad(p('moyeux'),D,C,G,H,[0,-d,c]);
          quad(p('moyeux'),B,F,G,C,[0,c,d]);quad(p('moyeux'),A,D,H,E,[0,-c,-d]);
        }
      }
      courroie(p('courroies'),x,cy,cz,loin);
    }
    if(!loin){
      disque(p('fonderie'),.239,.281,.080,0,.020,12,false);
      carter(p('fonderie'),-.275,.220,.108,.142,.054,.006,false);
      for(const s of [-1,1])for(const y of [.018,.086])box(p('nervures'),[-.263,y,Math.min(s*.101,s*.108)],[.226,y+.005,Math.max(s*.101,s*.108)]);
      // Renfort de semelle et bossages latéraux, attaches de transmission.
      for(const s of [-1,1])for(let i=0;i<4;i++){const x=-.222+i*.126,z=s*.105;box(p('nervures'),[x-.021,.028,Math.min(z,z+s*.017)],[x+.021,.071,Math.max(z,z+s*.017)]);}
      disque(p('moyeux'),.293,.300,.080,0,.012,16,false);
      disque(p('moyeux'),-.300,-.283,.083,0,.047,20,false);
    }else{disque(p('moyeux'),.293,.300,.080,0,.012,6,false);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
