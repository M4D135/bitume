(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='pedale-frein', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function tri(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d){tri(p,a,b,c);tri(p,a,c,d);}
  // Repère direct de la semelle : u vers la droite, v vers le haut, t vers le conducteur.
  const C=Math.sqrt(1-.32*.32), S=.32;
  const face=(u,v,t)=>[.065+S*v-C*t,C*v+S*t,u];
  // Grille topologique : chaque trou traverse les deux peaux et possède ses quatre parois.
  // Les chanfreins du LOD 0 sont intégrés au même volume, sans surfaces de recouvrement.
  function semelle(p,loin){
    const nx=4,ny=2, xs=[-.060], ys=[0];
    const axes=(a,depart,fin,n,largeur)=>{for(let k=0;k<n;k++){const c=depart+(fin-depart)*(k+.5)/n;a.push(c-largeur/2,c+largeur/2);}a.push(fin);};
    axes(xs,-.051,.051,nx,.014);axes(ys,.010,.070,ny,.014);
    // axes ajoute la limite utile : remplacer par la cote extérieure.
    xs[xs.length-1]=.060;ys[ys.length-1]=.080;
    const X=xs.length-1,Y=ys.length-1;
    const plein=(i,j)=>i>=0&&j>=0&&i<X&&j<Y&&!(i%2===1&&j%2===1);
    function point(i,j,t,b){
      let u=xs[i],v=ys[j];
      if(i===0)u+=b;else if(i===X)u-=b;
      if(j===0)v+=t===0?0:b;else if(j===Y)v-=b;
      if(i>0&&i<X&&j>0&&j<Y){u+=(i%2?-1:1)*b*.65;v+=(j%2?-1:1)*b*.65;}
      return face(u,v,t);
    }
    const e=loin?0:.00115, bas=0,haut=.0085;
    for(let j=0;j<Y;j++)for(let i=0;i<X;i++)if(plein(i,j)){
      const ij=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
      const anneau=(t,b)=>ij.map(([a,c])=>point(a,c,t,b));
      const A=anneau(bas,e),D=anneau(haut,e);
      quad(p,...D);quad(p,A[3],A[2],A[1],A[0]);
      const voisins=[[i,j-1],[i+1,j],[i,j+1],[i-1,j]];
      const niveaux=loin?[A,D]:[A,anneau(e,0),anneau(haut-e,0),D];
      for(let k=0;k<4;k++)if(!plein(...voisins[k])){
        const l=(k+1)%4;for(let h=0;h<niveaux.length-1;h++){
          const a=niveaux[h],b=niveaux[h+1];quad(p,a[k],a[l],b[l],b[k]);
        }
      }
    }
  }
  // Prisme à section polygonale convexe dans le plan xy, extrudé suivant z.
  function prisme(p,pol,z0,z1){
    const a=pol.map(([x,y])=>[x,y,z0]),b=pol.map(([x,y])=>[x,y,z1]);
    for(let i=1;i<a.length-1;i++){tri(p,a[0],a[i+1],a[i]);tri(p,b[0],b[i],b[i+1]);}
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(p,a[i],a[j],b[j],b[i]);}
  }
  // Bras monobloc : sections octogonales à talon étroit, épaule et tête élargies.
  function brasMoule(p,loin){
    const stations=loin?[[.038,.086,.009,.005],[.082,.114,.011,.014],[.174,.145,.010,.014],[.191,.148,.009,.014]]:
      [[.038,.086,.009,.005],[.045,.090,.011,.006],[.073,.108,.012,.010],[.092,.120,.012,.014],[.165,.143,.010,.013],[.181,.148,.011,.014],[.194,.148,.009,.013]];
    const R=stations.map(([y,x,d,w])=>{
      const e=loin?0:.0023;
      const pol=loin?[[-w,-d],[w,-d],[w,d],[-w,d]]:[[-w+e,-d],[w-e,-d],[w,-d+e],[w,d-e],[w-e,d],[-w+e,d],[-w,d-e],[-w,-d+e]];
      return pol.map(([u,v])=>[x+v,y,u]);
    });
    const n=R[0].length,A=R[0],B=R[R.length-1];
    for(let i=1;i<n-1;i++){tri(p,A[0],A[i+1],A[i]);tri(p,B[0],B[i],B[i+1]);}
    // Normales interpolées sur les changements de section et les arêtes adoucies.
    const N=R.map(row=>row.map(()=>[0,0,0])),faces=[];
    function f(k,i,l,j,m,h){
      const a=R[k][i],b=R[l][j],c=R[m][h],v=unit(cross(sub(b,a),sub(c,a)));
      const ids=[[k,i],[l,j],[m,h]];
      for(const [x,y] of ids)N[x][y]=add(N[x][y],v);
      faces.push(ids);
    }
    for(let k=0;k<R.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;f(k,i,k,j,k+1,j);f(k,i,k+1,j,k+1,i);}
    for(const ids of faces)tri(p,...ids.map(([k,i])=>R[k][i]),...ids.map(([k,i])=>unit(N[k][i])));
  }
  function barre(p,a,b,w0,w1,z0,z1){
    const d=unit(sub(b,a)),n=[-d[1],d[0]],v=(q,s)=>add(q,mul(n,s));
    prisme(p,[v(a,-w0),v(b,-w1),v(b,w1),v(a,w0)],z0,z1);
  }
  // Cylindre de révolution, normales analytiques lissées sur les flancs et plates aux bouts.
  function cyl(p,a,b,r0,r1,n){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u);
    const h=Math.hypot(...sub(b,a)),s=(r0-r1)/h;
    const ring=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));
    const A=ring.map(d=>add(a,mul(d,r0))),B=ring.map(d=>add(b,mul(d,r1))),N=ring.map(d=>unit(add(d,mul(w,s))));
    for(let i=0;i<n;i++){const j=(i+1)%n;tri(p,A[i],A[j],B[j],N[i],N[j],N[j]);tri(p,A[i],B[j],B[i],N[i],N[j],N[i]);tri(p,a,A[j],A[i]);tri(p,b,B[i],B[j]);}
  }
  // Petit crampon tronconique à sommet plat et chanfrein périphérique, dans le repère de la pédale.
  function crampon(p,u,v,w,h,t){
    const R=(a,b,z)=>[face(u-a,v-b,z),face(u+a,v-b,z),face(u+a,v+b,z),face(u-a,v+b,z)];
    const A=R(w,h,.00825),B=R(w*.72,h*.63,.0085+t);
    quad(p,A[3],A[2],A[1],A[0]);quad(p,...B);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(p,A[i],A[j],B[j],B[i]);}
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.14,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      semelle(piece('semelle-perforee',7,[.027,.028,.029]),loin);
      const bras=piece('bras-fonte',7,[.018,.019,.020]);
      // Bras trapu : talon fixé derrière la semelle, épaule inclinée et palier cylindrique.
      brasMoule(bras,loin);
      const nervures=piece('nervures',7,[.023,.024,.025]);
      const d=(r()-.5)*.002;
      for(const s of [-1,1])barre(nervures,[.117+d,.094],[.146+d,.175],.005,.003,s<0?-.019:.012,s<0?-.012:.019);
      const axe=piece('axe',1.125,[.17,.18,.19]);
      const n=loin?8:28;
      cyl(axe,[.148,.187,-.030],[.148,.187,.030],.007,.007,n);
      const goupilles=piece('double-goupille',1.25,[.32,.34,.36]);
      for(const s of [-1,1]){
        const z=s*.027;
        cyl(goupilles,[.138,.187,z],[.158,.187,z],.0018,.0018,loin?6:16);
        if(!loin){
          cyl(goupilles,[.136,.187,z],[.138,.187,z],.0032,.0027,16);
          for(const k of [-1,1])cyl(goupilles,[.1578,.187+k*.00085,z],[.161,.187+k*.0024,z],.00078,.00064,8);
        }
      }
      const bagues=piece('bagues-acier',1.125,[.10,.105,.11]);
      for(const s of [-1,1])cyl(bagues,[.148,.187,s*.015],[.148,.187,s*.021],.011,.010,loin?8:24);
      if(loin){
        const grip=piece('relief-antiderapant',7,[.043,.044,.045]);
        for(const v of [.009,.040,.071])crampon(grip,0,v,.052,.0026,.00065);
      }else{
        const grip=piece('relief-antiderapant',7,[.043,.044,.045]);
        const use=piece('relief-patine',7,[.056,.057,.058]);
        // Reliefs courts sur les ponts pleins, sans obturer les ouvertures de 14 mm.
        for(const v of [.009,.040,.071])for(let i=0;i<11;i++){
          const u=(i-5)*.0095+(r()-.5)*.0004;
          crampon(r()<.22?use:grip,u,v,.0039,.0026,.00045+.00045*r());
        }
        if(!use.tri.length)pieces.splice(pieces.indexOf(use),1);
        if(!grip.tri.length)pieces.splice(pieces.indexOf(grip),1);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
