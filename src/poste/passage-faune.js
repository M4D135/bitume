(function(B){'use strict';B.poste=B.poste||{};
  // Piste suivant x, traversée suivant z. Bois en couleurs linéaires.
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 106;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={
    ossature:[26,[.145,.105,.067]], grise:[26,[.184,.157,.121]],
    miel:[26,[.224,.168,.111]], sombre:[26,[.113,.081,.052]],
    platelage:[26,[.204,.155,.104]], garde:[26,[.159,.133,.097]],
    beton:[23,[.221,.218,.193]], acier:[7,[.065,.071,.068]],
    boulon:[1.125,[.155,.155,.140]], veine:[26,[.090,.065,.044]],
    noeud:[26,[.076,.054,.037]], mousse:[27,[.064,.087,.033]]
  };
  // Prisme fermé. Pans principaux plans, chanfreins à normales interpolées,
  // coupes d'extrémité nettes. Les cylindres utilisent des normales radiales.
  function prisme(p,a,b,u,v,contour,lisse){
    const w=unit(sub(b,a)), n=contour.length;
    const ring=c=>contour.map(([x,y])=>add(c,add(mul(u,x),mul(v,y))));
    const A=ring(a),C=ring(b),norm=A.map((q,i)=>unit(cross(sub(A[(i+1)%n],q),w)));
    const tri=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    const nw=mul(w,-1);
    for(let i=1;i<n-1;i++){tri(A[0],A[i+1],A[i],nw,nw,nw);tri(C[0],C[i],C[i+1],w,w,w);}
    for(let i=0;i<n;i++){
      const j=(i+1)%n, normal=norm[i];
      const na=lisse===2?unit(add(norm[(i+n-1)%n],normal)):lisse===1&&i%2?norm[i-1]:normal;
      const nb=lisse===2?unit(add(normal,norm[j])):lisse===1&&i%2?norm[j]:normal;
      tri(A[i],A[j],C[j],na,nb,nb);tri(A[i],C[j],C[i],na,nb,na);
    }
  }
  function cadre(a,b){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.98?[0,0,1]:[0,1,0],w));return [u,cross(w,u)];}
  function bois(p,a,b,largeur,haut,bevel){
    const [u,v]=cadre(a,b),x=largeur/2,y=haut/2,c=Math.min(bevel||0,x*.30,y*.30);
    const q=c? [[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x,-y+c]]:[[-x,-y],[x,-y],[x,y],[-x,y]];
    prisme(p,a,b,u,v,q,c?1:0);
  }
  function rond(p,a,b,rx,ry,n){const [u,v]=cadre(a,b);prisme(p,a,b,u,v,Array.from({length:n},(_,i)=>[rx*Math.cos(i*2*Math.PI/n),ry*Math.sin(i*2*Math.PI/n)]),2);}
  B.poste['passage-faune']={
    // Recul nul : l'intégrateur doit centrer et orienter sur l'axe de la piste.
    placement:{recul:[0,0],pas:150,souplesse:0,rayon:9.55,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const pieces=[],par=Object.create(null);
      function p(n){if(!par[n]){const [mat,col]=palette[n],couleur=col.slice();if(n==='mousse'){const teintes={printemps:[.071,.115,.036],ete:[.054,.078,.024],automne:[.064,.087,.033],hiver:[.040,.049,.026]};couleur.splice(0,3,...teintes[saison]);}par[n]={nom:'poste-passage-faune-'+n,tri:[],mat,couleur,groupe:'passage-faune'};pieces.push(par[n]);}return par[n];}
      const beam=(n,a,b,w,h,c=.012)=>bois(p(n),a,b,w,h,loin?0:c);
      const teinte=()=>['grise','miel','platelage','platelage'][Math.floor(r()*4)];
      // Quatre fûts à z=+-9 m. Sabots de pierre, contreventements et sommiers.
      for(const z of [-9,9]){
        for(const x of [-1.22,1.22]){
          beam('beton',[x,0,z],[x,.38,z],.66,.66,.055);
          beam('acier',[x,.37,z],[x,.54,z],.43,.43,.018);
          beam('ossature',[x,.50,z],[x,4.84,z],.34,.34,.018);
          beam('sombre',[x,3.54,z],[x,4.70,z-Math.sign(z)*1.95],.25,.25);
          if(!loin){
            // Fentes de retrait longitudinales, dans le sens des fibres.
            for(let k=0;k<4;k++){
              const side=k%2?-1:1,yy=.68+r()*2.2,zz=z+(r()-.5)*.24;
              beam('veine',[x+side*.171,yy,zz],[x+side*.171,yy+.55+r()*1.08,zz+.012*(r()-.5)],.004,.009,0);
            }
            for(const yy of [.47,4.43])for(const side of [-1,1]){
              const a=[x+side*.164,yy,z],b=[x+side*.206,yy,z];rond(p('boulon'),a,b,.045,.045,6);
            }
          }
        }
        beam('ossature',[-1.60,4.74,z],[1.60,4.74,z],.40,.32,.018);
        beam('sombre',[-1.08,1.25,z-.11],[1.08,3.40,z-.11],.20,.20);
        if(!loin)beam('sombre',[1.08,1.25,z+.11],[-1.08,3.40,z+.11],.20,.20);
      }
      // Deux poutres continues sous le tablier : aucun appui dans la piste.
      for(const x of [-1.22,1.22])beam('ossature',[x,4.86,-9.20],[x,4.86,9.20],.38,.60,.019);
      if(!loin)for(let j=-4;j<=4;j++)beam('sombre',[-1.57,5.055,j*1.82],[1.57,5.055,j*1.82],.20,.23,.012);
      // Travée centrale exacte 14 m, puis deux tronçons d'accès de 2 m.
      // Planches de 25 cm espacées, extrémités légèrement irrégulières.
      for(const [a,b] of [[-9,-7],[-7,7],[7,9]]){
        if(loin){beam('platelage',[0,5.23,a+.001],[0,5.23,b-.001],3.24,.18,0);continue;}
        const n=Math.round((b-a)*4);
        for(let i=0;i<n;i++){
          const z=a+(i+.5)*(b-a)/n, y=5.23+(r()-.5)*.008;
          beam(teinte(),[-1.62+r()*.011,y,z],[1.62-r()*.011,y,z],(b-a)/n-.006,.18,.009);
          if(i%3===0){const x=(r()-.5)*1.9;beam('veine',[x,y+.0907,z-.045],[x+.26+r()*.27,y+.0907,z-.043],.005,.002,0);}
        }
      }
      // Garde-corps à écran bas, ossature triangulée visible depuis la piste.
      for(const s of [-1,1]){
        const x=s*1.52;
        beam('garde',[x,6.53,-9.04],[x,6.53,9.04],.20,.18,.016);
        if(!loin)beam('garde',[x,5.46,-9.04],[x,5.46,9.04],.17,.20);
        const stations=[-9,-7,-5.25,-3.5,-1.75,0,1.75,3.5,5.25,7,9];
        for(let i=0;i<stations.length;i++){
          const z=stations[i];
          beam('ossature',[x,5.02,z],[x,6.62,z],.16,.17,.011);
          if(i<10){
            const z2=stations[i+1],za=z+.075,zb=z2-.075;
            const aa=i%2?6.39:5.54,bb=i%2?5.54:6.39;
            beam('sombre',[x+s*.095,aa,za],[x+s*.095,bb,zb],.115,.14,.010);
            if(!loin){
              for(let k=0;k<3;k++)beam(k===1?'grise':'garde',[x-s*.085,5.63+k*.205,za],[x-s*.085,5.63+k*.205,zb],.052,.194,0);
              const yy=4.86+(r()-.5)*.36,xx=s*1.411;
              beam('veine',[xx,yy,za+.11],[xx,yy+.002,za+.34+r()*.35],.003,.006,0);
              rond(p('boulon'),[x+s*.073,6.48,z],[x+s*.108,6.48,z],.038,.038,6);
              if(i%2===0)rond(p('noeud'),[x-s*.111,5.83,z+.52],[x-s*.115,5.83,z+.52],.016,.043,8);
            }
          }
        }
        if(loin)beam('garde',[x-s*.085,5.835,-8.99],[x-s*.085,5.835,8.99],.052,.60,0);
      }
      // Mousse en petites plaques au pied des fûts, hors piste.
      for(const z of [-9,9])for(const x of [-1.22,1.22]){
        const n=loin?1:4;
        for(let i=0;i<n;i++){
          const xx=x+(r()-.5)*.47,zz=z+(r()-.5)*.47;
          rond(p('mousse'),[xx,.379,zz],[xx,.389+r()*.015,zz],.037+r()*.06,.027+r()*.04,loin?4:6);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
