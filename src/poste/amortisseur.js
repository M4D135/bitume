(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const Y=[0,1,0],Z=[0,0,1];
  const palette={inox:[1.125,[.44,.47,.49]],or:[1.125,[.68,.37,.075]],tige:[1.25,[.62,.65,.67]],ressort:[1.125,[.40,.43,.45]],joint:[7.25,[.024,.027,.030]],rotules:[1.25,[.47,.49,.50]],biellette:[1.125,[.30,.33,.36]],contreEcrou:[1.125,[.37,.19,.035]]};
  function repere(w){const u=unit(cross(Math.abs(w[1])>.9?Z:Y,w));return [u,cross(w,u)];}
  // Profil orienté dans le plan (rayon, longueur). Chaque tronçon garde
  // ses arêtes usinées, mais les normales sont lissées autour de l'axe.
  // Un rayon nul est un pôle : pas de triangle dégénéré.
  function tour(p,c,w,profil,n){
    const [u,v]=repere(w), rad=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(TAU*i/n)),mul(v,Math.sin(TAU*i/n))));
    const rings=profil.map(([r,y])=>rad.map(d=>add(add(c,mul(w,y)),mul(d,r))));
    for(let k=0;k<profil.length;k++){
      const l=(k+1)%profil.length,[r,y]=profil[k],[s,z]=profil[l],dr=s-r,dy=z-y;
      if(!r&&!s)continue;
      const ns=rad.map(d=>unit(add(mul(d,dy),mul(w,-dr))));
      for(let i=0;i<n;i++){
        const j=(i+1)%n,a=rings[k][i],b=rings[k][j],d=rings[l][i],e=rings[l][j];
        if(r)p.tri.push([a,b,e,ns[i],ns[j],ns[j]]);
        if(s)p.tri.push([a,e,d,ns[i],ns[j],ns[i]]);
      }
    }
  }
  const plein=(r,h)=>[[0,0],[r,0],[r,h],[0,h]];
  const anneau=(r,i,h)=>[[i,-h/2],[r,-h/2],[r,h/2],[i,h/2]];
  const chanfrein=(r,i,h,b)=>[[i,-h/2+b],[i+b,-h/2],[r-b,-h/2],[r,-h/2+b],[r,h/2-b],[r-b,h/2],[i+b,h/2],[i,h/2-b]];
  function cyl(p,a,b,r,n){const d=sub(b,a);tour(p,a,unit(d),plein(r,Math.hypot(...d)),n);}
  // Hélice à pas variable : spires terminales rapprochées, six tours et
  // diamètre du fil constant pendant la compression. Le repère de Frenet
  // évite le vrillage des sections ; les deux extrémités sont obturées.
  function ressort(p,bas,haut,phase,loin){
    const m=loin?30:144,n=loin?4:8,R=.057,r=.0075,pts=[],norm=[],centres=[],tang=[];
    function h(t){return t-.42*Math.sin(TAU*t)/TAU;}
    for(let k=0;k<=m;k++){
      const t=k/m,a=phase+6*TAU*t,rad=[Math.cos(a),0,Math.sin(a)];
      const c=[R*rad[0],bas+(haut-bas)*h(t),R*rad[2]];
      const w=unit([-R*6*TAU*Math.sin(a),(haut-bas)*(1-.42*Math.cos(TAU*t)),R*6*TAU*Math.cos(a)]);
      const v=cross(w,rad);centres.push(c);tang.push(w);
      const nn=Array.from({length:n},(_,j)=>add(mul(rad,Math.cos(TAU*j/n)),mul(v,Math.sin(TAU*j/n))));
      norm.push(nn);pts.push(nn.map(d=>add(c,mul(d,r))));
    }
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=pts[k][i],b=pts[k][j],c=pts[k+1][j],d=pts[k+1][i];
      p.tri.push([a,b,c,norm[k][i],norm[k][j],norm[k+1][j]],[a,c,d,norm[k][i],norm[k+1][j],norm[k+1][i]]);
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=mul(tang[0],-1),b=tang[m];
      p.tri.push([centres[0],pts[0][j],pts[0][i],a,a,a],[centres[m],pts[m][i],pts[m][j],b,b,b]);
    }
  }
  B.poste['amortisseur']={placement:{recul:[1.2,2.4],pas:1.2,souplesse:0,rayon:.20,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const course=Number.isFinite(o.course)?Math.max(0,Math.min(1,o.course)):0;
    const H=.64-.12*course;
    let g=0;if(typeof o.graine==='string'){for(let i=0;i<o.graine.length;i++)g=Math.imul(g^o.graine.charCodeAt(i),16777619);}else if(Number.isFinite(o.graine))g=o.graine>>>0;
    const phase=(g>>>0)%360*TAU/360;
    const pieces=[],p=(nom)=>{let q=pieces.find(a=>a.nom==='poste-amortisseur-'+nom);if(!q){const [mat,couleur]=palette[nom];q={nom:'poste-amortisseur-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'amortisseur'};pieces.push(q);}return q;};
    const n=loin?8:24;
    // Oeil inférieur fixe, oeil supérieur solidaire de la tige mobile.
    for(const y of [.04,H-.04]){
      tour(p('rotules'),[0,y,0],Z,loin?anneau(.04,.014,.027):chanfrein(.04,.024,.027,.003),loin?8:16);
      if(!loin)tour(p('inox'),[0,y,0],Z,[[.014,-.017],[.019,-.017],[.0238,-.010],[.0238,.010],[.019,.017],[.014,.017]],16);
    }
    // Corps hydraulique et tige chromée : l'emmanchement reste positif.
    tour(p('or'),[0,0,0],Y,loin?plein(.039,.25).map(([r,y])=>[r,y+.075]):[[0,.075],[.028,.075],[.039,.094],[.039,.156],[.041,.158],[.041,.161],[.039,.163],[.039,.295],[.033,.303],[.015,.303],[.015,.264],[0,.264]],n);
    cyl(p('tige'),[0,.27,0],[0,H-.065,0],.014,loin?6:20);
    const yb=.132,yt=H-.106;
    for(const y of [yb,yt]){
      const q=p('or');
      if(loin)tour(q,[0,y-.006,0],Y,plein(.069,.012),6);
      else tour(q,[0,y,0],Y,chanfrein(.069,.023,.016,.0025),20);
    }
    ressort(p('ressort'),yb+.013,yt-.013,phase,loin);
    // Biellette indépendante rigide, à deux articulations traversantes.
    // Présentée à côté du combiné, elle ne change pas de longueur.
    const a=[.122,.095,0],b=[.151,.425,0];
    for(const c of [a,b])tour(p('biellette'),c,Z,loin?anneau(.023,.009,.017):chanfrein(.023,.009,.017,.002),loin?6:12);
    cyl(p('biellette'),add(a,[.001,.018,0]),add(b,[-.001,-.018,0]),.008,loin?4:12);
    if(!loin){
      tour(p('inox'),[0,0,0],Y,[[.015,.303],[.033,.303],[.033,.313],[.026,.325],[.015,.325]],16);
      tour(p('joint'),[0,.324,0],Y,anneau(.022,.014,.007),16);
      tour(p('joint'),[0,yt+.009,0],Y,anneau(.026,.014,.011),16);
      // Contre-écrous de réglage, six pans et sillons usinés distincts.
      for(const y of [yb-.015,yb-.032])tour(p('contreEcrou'),[0,y,0],Y,anneau(.047,.039,.011),12);
      const d=unit(sub(b,a));
      cyl(p('contreEcrou'),add(a,mul(d,.035)),add(a,mul(d,.055)),.013,8);
      cyl(p('contreEcrou'),add(b,mul(d,-.055)),add(b,mul(d,-.035)),.013,8);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
