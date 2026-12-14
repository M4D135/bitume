(function(B){'use strict';B.poste=B.poste||{};
  const NOM='casque-pilote-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const quad=(f,a,b,c,d)=>f.push([a,b,c],[a,c,d]);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  // Chaque composante est un volume fermé. Normales pondérées par angle, repli
  // sur la face au droit des lèvres rentrantes, sans normale nulle ni inversée.
  function mesh(p,v,f,ext){
    let vol=0;const o=v[0];for(const [a,b,c] of f)vol+=dot(sub(v[a],o),cross(sub(v[b],o),sub(v[c],o)));
    if(vol<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    const n=v.map(()=>[]), fn=[];
    for(const t of f){const face=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));fn.push(face);
      for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);n[i].push([face,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b)),fn.length-1]);}}
    // Les plis francs de la peinture, du joint et du rebord de baie ne
    // contaminent pas les grandes surfaces convexes de la coque.
    f.forEach((t,i)=>p.tri.push([...t.map(j=>v[j]),...t.map(j=>{
      const a=n[j].reduce((s,[u,w,k])=>(ext===undefined?dot(u,fn[i])>.55:(i<ext)===(k<ext))?add(s,mul(u,w)):s,[0,0,0]);
      const l=Math.hypot(...a);return l>1e-12&&dot(a,fn[i])>1e-8?mul(a,1/l):fn[i];})]));
  }
  // Sections horizontales : hauteur, débord menton, arrière, demi-largeur.
  // Le bas est ouvert sous la garniture ; la visière couvre une baie creusée.
  const profil=[[.004,.094,.090,.076],[.013,.119,.108,.094],[.036,.141,.111,.106],
    [.074,.157,.123,.116],[.113,.153,.133,.119],[.157,.143,.138,.122],
    [.179,.137,.139,.123],[.203,.132,.135,.119],[.234,.116,.118,.108],
    [.263,.090,.092,.088],[.284,.053,.054,.053],[.293,.022,.022,.022]];
  function pt(i,t,d=0){
    if(i%1){const j=Math.floor(i),u=i-j,a=pt(j,t,d),b=pt(j+1,t,d),m=pt(Math.max(0,j-1),t,d),n=pt(Math.min(profil.length-1,j+2),t,d);
      // Interpolation cubique des sections, sans oscillation de la hauteur.
      return a.map((x,k)=>k===1?x+(b[k]-x)*u:(2*u*u*u-3*u*u+1)*x+(u*u*u-2*u*u+u)*(b[k]-m[k])*.5+(-2*u*u*u+3*u*u)*b[k]+(u*u*u-u*u)*(n[k]-x)*.5);}
    const [y,a,b,z]=profil[i],c=Math.cos(t),s=Math.sin(t),avant=Math.max(0,c);
    const h=y+(i===5?-.023*avant:i===7?.018*avant:0);
    return [(a-b)/2+((a+b)/2+d)*c,h,(z+d)*s];}
  function baie(t,u,d=0){const p=mix(pt(5,t,d),pt(7,t,d),u),b=.004*Math.sin(Math.PI*u)*(.65+.35*Math.cos(t));
    return add(p,[b*Math.cos(t),0,b*Math.sin(t)]);}
  function coque(p,N,loin){const rows=loin?[0,2,3,4,5,7,8,10]:[0,1,1.5,2,2.5,3,4,5,6,7,7.5,8,8.5,9,9.5,10,10.5,11],v=[],f=[];
    const idx=(k,j)=>k*N+(j+N)%N, a=rows.indexOf(5),b=rows.indexOf(7),m=N/4;
    for(const i of rows)for(let j=0;j<N;j++)v.push(pt(i,j*TAU/N));
    for(let k=0;k<rows.length-1;k++)for(let j=0;j<N;j++){
      if(k>=a&&k<b&&(j<m||j>=N-m))continue;
      quad(f,idx(k,j),idx(k+1,j),idx(k+1,j+1),idx(k,j+1));}
    let pole=v.push([0,.296,0])-1;for(let j=0;j<N;j++)f.push([idx(rows.length-1,j),pole,idx(rows.length-1,j+1)]);
    const ext=f.length;
    // Lèvre de col et cuvette intérieure, sans disque affleurant à y=0.
    let q=v.length;for(let j=0;j<N;j++){const p=v[j];v.push([p[0]*.78,.004,p[2]*.78]);}
    let r=v.length;for(let j=0;j<N;j++){const p=v[q+j];v.push([p[0]*.89,.044,p[2]*.89]);}
    let cap=v.push([0,.044,0])-1;
    for(let j=0;j<N;j++){let k=(j+1)%N;quad(f,j,k,q+k,q+j);quad(f,q+j,q+k,r+k,r+j);f.push([cap,r+j,r+k]);}
    // Contour de la baie : menton vers tempe droite, front, tempe gauche.
    const bord=[];for(let j=-m;j<=m;j++)bord.push(idx(a,j));
    for(let k=a+1;k<=b;k++)bord.push(idx(k,m));
    for(let j=m-1;j>=-m;j--)bord.push(idx(b,j));
    for(let k=b-1;k>a;k--)bord.push(idx(k,-m));
    q=v.length;for(const j of bord){const [x,y,z]=v[j];v.push([x*.68,.178+(y-.178)*.82,z*.75]);}
    cap=v.push([.026,.178,0])-1;
    for(let j=0;j<bord.length;j++){let k=(j+1)%bord.length;quad(f,bord[k],bord[j],q+j,q+k);f.push([q+k,q+j,cap]);}
    mesh(p,v,f,ext);
  }
  function bandes(p,N){for(const h of [.082,.095]){const v=[],f=[];
    for(let j=0;j<N;j++){const t=j*TAU/N;for(const [dy,d] of [[-.0021,N>20?.00055:.0019],[.0021,N>20?.00055:.0019],[0,-.0012]]){
      v.push(mix(pt(3,t,d),pt(4,t,d),(h+dy-.074)/.039));}}
    for(let j=0;j<N;j++)for(let k=0;k<3;k++)quad(f,j*3+k,((j+1)%N)*3+k,((j+1)%N)*3+(k+1)%3,j*3+(k+1)%3);
    mesh(p,v,f);}}
  function tube(p,path,r,sides){const v=[],f=[],n=path.length;
    for(let j=0;j<n;j++){const a=path[j],w=unit(sub(path[(j+1)%n],path[(j+n-1)%n])),rad=unit([a[0],0,a[2]]),u=unit(cross(w,cross(rad,w))),b=cross(w,u);
      for(let k=0;k<sides;k++){let t=k*TAU/sides;v.push(add(a,add(mul(u,r*Math.cos(t)),mul(b,r*Math.sin(t)))));}}
    for(let j=0;j<n;j++)for(let k=0;k<sides;k++)quad(f,j*sides+k,((j+1)%n)*sides+k,((j+1)%n)*sides+(k+1)%sides,j*sides+(k+1)%sides);
    mesh(p,v,f);
  }
  function vitre(p,joint,N,loin){const n=N/2,k=loin?2:5,v=[],f=[],w=n+1,L=w*(k+1),bord=[];
    const t=j=>-Math.PI/2+j*Math.PI/n;
    for(const d of [.0048,.0022])for(let i=0;i<=k;i++)for(let j=0;j<=n;j++)v.push(baie(t(j),i/k,d));
    for(let i=0;i<k;i++)for(let j=0;j<n;j++){const a=i*w+j,b=a+1,c=a+w,d=c+1;quad(f,a,c,d,b);quad(f,L+a,L+b,L+d,L+c);}
    for(let j=0;j<=n;j++)bord.push(j);for(let i=1;i<=k;i++)bord.push(i*w+n);
    for(let j=n-1;j>=0;j--)bord.push(k*w+j);for(let i=k-1;i>0;i--)bord.push(i*w);
    for(let j=0;j<bord.length;j++){const a=bord[j],b=bord[(j+1)%bord.length];quad(f,a,b,L+b,L+a);}
    mesh(p,v,f);tube(joint,bord.map(i=>baie(t(i%w),Math.floor(i/w)/k,.0030)),loin?.0032:.0035,loin?4:6);
  }
  // Ellipsoïdes orientés, utilisés pour les inserts et les axes de pivot.
  function ovale(p,c,u,v,w,rx,ry,rz,n,rings){const pts=[],f=[];
    for(let j=1;j<=rings;j++){const q=-Math.PI/2+j*Math.PI/(rings+1);for(let i=0;i<n;i++){const t=i*TAU/n;pts.push(add(c,add(mul(u,rx*Math.cos(q)*Math.cos(t)),add(mul(v,ry*Math.sin(q)),mul(w,rz*Math.cos(q)*Math.sin(t))))));}}
    const bas=pts.push(add(c,mul(v,-ry)))-1,haut=pts.push(add(c,mul(v,ry)))-1;
    for(let i=0;i<n;i++){const k=(i+1)%n;f.push([bas,i,k]);for(let j=0;j<rings-1;j++)quad(f,j*n+i,(j+1)*n+i,(j+1)*n+k,j*n+k);f.push([(rings-1)*n+i,haut,(rings-1)*n+k]);}
    mesh(p,pts,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.17,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,N=loin?12:48;
    const g=seed(o.graine),ton=((Math.imul(g^0x9e3779b9,0x85ebca6b)>>>0)/4294967296-.5)*.012;
    const pieces=[],piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const shell=piece('coque',16,[.72+ton,.62+ton,.50+ton]);coque(shell,N,loin);
    bandes(piece('filets-rouges',16,[.42,.022,.016]),N);
    const vis=piece('visiere-fumee',16,[.021,.027,.031]),joint=piece('joint-visiere',7.25,[.033,.036,.038]);vitre(vis,joint,N,loin);
    const col=piece('garniture-col',7.375,[.028,.027,.025]);tube(col,Array.from({length:N},(_,j)=>pt(0,j*TAU/N)),.004,loin?4:8);
    const pivot=piece('mecanismes',7.375,[.047,.048,.050]),visserie=piece('axes',1.125,[.34,.29,.25]);
    const X=[1,0,0],Y=[0,1,0];
    const vents=piece('entrees-air',7,[.023,.024,.024]);
    for(const s of [-1,1]){const axe=[0,0,s];
      ovale(pivot,[.007,.179,s*.123],X,axe,Y,.023,.006,.020,loin?8:18,loin?2:3);
      ovale(visserie,[.007,.179,s*.129],X,axe,Y,.009,.003,.009,loin?8:18,loin?1:2);
      if(!loin){const a=ton*90+s*.3,c=Math.cos(a),d=Math.sin(a);
        ovale(vents,[.007,.179,s*.1318],[c,d,0],axe,[-d,c,0],.0058,.0006,.0011,10,1);}}
    if(!loin){const t=-.42,c=Math.cos(t),s=Math.sin(t),p=baie(t,.035,.0055);
      ovale(pivot,p,[-s,0,c],Y,[c,0,s],.012,.003,.003,12,2);}
    for(const t of (loin?[0]:[-.17,0,.17])){const c=Math.cos(t),s=Math.sin(t),p=loin?mix(pt(2,t,.0017),pt(3,t,.0017),.70):mix(pt(2.5,t,.0017),pt(3,t,.0017),.40);
      ovale(vents,p,[-s,0,c],Y,[c,0,s],loin?.021:.010,.0025,.0018,loin?6:10,loin?1:2);}
    if(!loin){for(const t of [-.30,.30]){const c=Math.cos(t),s=Math.sin(t),p=mix(pt(8,t,.0015),pt(8.5,t,.0015),.48);
      ovale(vents,p,[-s,0,c],Y,[c,0,s],.014,.0019,.0015,10,2);}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
