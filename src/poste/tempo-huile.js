(function(B){'use strict';B.poste=B.poste||{};
  const N='tempo-huile', PI=Math.PI, C=.03;
  const palette={cadre:[7.375,[.018,.020,.023]],
    fond:[18.125,[.022,.025,.024]],
    traits:[18.125,[.72,.70,.60]],
    vert:[17,[.035,.32,.095]], rouge:[17,[.57,.026,.018]],
    aiguille:[16,[.91,.175,.018]], pivot:[17,[.032,.034,.036]], axe:[1.125,[.10,.105,.11]],
    cerclage:[17,[.029,.032,.035]], boitier:[7,[.023,.024,.026]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function mesh(p,pts,faces,smooth=false){
    const normals=pts.map(()=>[0,0,0]);
    const ns=faces.map(f=>{
      const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      if(smooth)for(let k=0;k<3;k++){
        const i=f[k],u=sub(pts[f[(k+1)%3]],pts[i]),v=sub(pts[f[(k+2)%3]],pts[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let j=0;j<3;j++)normals[i][j]+=w*n[j];
      }
      return n;
    });
    const sn=normals.map(n=>Math.hypot(...n)>1e-12?unit(n):null);
    faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>smooth&&sn[j]&&dot(sn[j],ns[i])>1e-6?sn[j]:ns[i])]));
  }
  // Contour dans le plan y,z, sens positif vu de l'avant (+x).
  function carre(h,r,m){
    const q=[];
    for(let k=0;k<4;k++)for(let j=0;j<m;j++){
      const t=(k+j/(m-1))*PI/2,a=(k+.5)*PI/2;
      q.push([Math.sign(Math.cos(a))*(h-r)+r*Math.cos(t),Math.sign(Math.sin(a))*(h-r)+r*Math.sin(t)]);
    }
    return q;
  }
  function point(x,yz){return [x,C+yz[0],yz[1]];}
  function anneau(p,profil,m){
    const pts=profil.flatMap(([x,h,r])=>carre(h,r,m).map(q=>point(x,q))),n=4*m,f=[];
    for(let k=0;k<profil.length;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,d=((k+1)%profil.length)*n+j,c=((k+1)%profil.length)*n+(j+1)%n;
      f.push([a,b,c],[a,c,d]);
    }
    mesh(p,pts,f,true);
  }
  function prisme(p,q,x0,x1,face,smooth=false){
    const n=q.length,pts=[...q.map(v=>point(x0,v)),...q.map(v=>point(x1,v))],f=[];
    for(let j=0;j<n;j++){
      const k=(j+1)%n;f.push([j,k,k+n],[j,k+n,j+n]);
    }
    if(!face){face=[];for(let j=1;j<n-1;j++)face.push([0,j,j+1]);}
    for(const [a,b,c] of face)f.push([a,c,b],[a+n,b+n,c+n]);
    mesh(p,pts,f,smooth);
  }
  const angle=v=>(v*27-135)*PI/180;
  const pol=(r,t,w=0)=>[r*Math.cos(t)-w*Math.sin(t),r*Math.sin(t)+w*Math.cos(t)];
  function secteur(p,v0,v1,r0,r1,n){
    const q=[],f=[];
    for(let i=0;i<=n;i++)q.push(pol(r1,angle(v0+(v1-v0)*i/n)));
    for(let i=n;i>=0;i--)q.push(pol(r0,angle(v0+(v1-v0)*i/n)));
    for(let i=0;i<n;i++)f.push([i,i+1,2*n-i],[i,2*n-i,2*n+1-i]);
    prisme(p,q,.00105,.00132,f);
  }
  function trait(p,v,r0,r1,w){
    const t=angle(v);prisme(p,[pol(r0,t,-w),pol(r1,t,-w),pol(r1,t,w),pol(r0,t,w)],.00104,.00139);
  }
  function rond(p,r,n,x0,x1){
    const q=Array.from({length:n},(_,i)=>pol(r,i*2*PI/n));
    const pts=[...q.map(v=>point(x0,v)),...q.map(v=>point(x1,v))],f=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}
    mesh(p,pts,f,true);
    const caps=[];for(let i=1;i<n-1;i++)caps.push([0,i+1,i],[n,n+i,n+i+1]);mesh(p,pts,caps);
  }
  function hash(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 42;
  }
  B.poste[N]={placement:{recul:[0,0],pas:.07,souplesse:0,rayon:.045,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const piece=k=>{const [mat,couleur]=palette[k],p={nom:'poste-'+N+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:N};pieces.push(p);return p;};
      // Cadre moulé, chanfreins extérieurs et ouverture en retrait.
      const m=loin?3:10;
      anneau(piece('cadre'),loin?[[-.014,.03,.004],[.004,.03,.004],[.005,.0255,.003],[-.014,.0255,.003]]:
        [[-.014,.0288,.004],[-.012,.03,.0045],[.0028,.03,.0045],[.0037,.0295,.0043],[.0046,.0288,.0041],[.005,.028,.0038],[.005,.0268,.0035],[.0046,.026,.0032],[.0038,.0255,.003],[-.014,.0255,.003]],m);
      prisme(piece('fond'),carre(.0257,.003,loin?3:8),-.014,.001);
      if(!loin){
        anneau(piece('cerclage'),[[.0011,.0248,.003],[.0025,.0248,.003],[.0027,.0241,.0028],[.0011,.0241,.0028]],8);
        prisme(piece('boitier'),carre(.025,.003,6),-.018,-.0141);
      }
      // Échelle de pression 0..10 bar : dix intervalles sans texte lisible.
      secteur(piece('vert'),3,5,.0191,.0215,loin?3:18);
      secteur(piece('rouge'),7,10,.0191,.0215,loin?4:27);
      const traits=piece('traits');
      for(let i=0;i<=10;i++)trait(traits,i,.0221,.0238,.00039);
      if(loin){for(let i=0;i<10;i++)trait(traits,i+.5,.02265,.0238,.00023);}
      else for(let i=1;i<40;i++)if(i%4)trait(traits,i/4,i%2?.02305:.02265,.0238,i%2?.00013:.00023);
      // Aiguille volontairement courte, valeur au repos reproductible ; option en bars.
      const v=Number.isFinite(o.pression)?Math.max(0,Math.min(10,o.pression)):4.05+(hash(o.graine)%997)/997*.40;
      const t=angle(v),q=[pol(-.0035,t,-.00095),pol(.002,t,-.0013),pol(.0156,t,-.00015),pol(.0156,t,.00015),pol(.002,t,.0013),pol(-.0035,t,.00095)];
      prisme(piece('aiguille'),q,.00165,.00245);
      rond(piece('pivot'),.00245,loin?6:32,.001,.00335);
      if(!loin)rond(piece('axe'),.00065,16,.00335,.00348);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
