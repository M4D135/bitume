(function(B){'use strict';B.poste=B.poste||{};
  const NOM='casque-pilote-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={coque:[16,[.72,.62,.50]],filets:[16,[.42,.022,.016]],visiere:[16,[.014,.022,.032]],joint:[7.25,[.019,.021,.024]],doublure:[29.125,[.035,.030,.025]],events:[7.375,[.018,.021,.024]],platines:[7.375,[.047,.048,.052]],axes:[1.125,[.32,.30,.27]]};
  // Sections : altitude, axe longitudinal, rayon longitudinal et transversal.
  const profil=[[.010,.000,.119,.099],[.027,.006,.132,.113],[.054,.014,.147,.122],[.083,.017,.151,.128],[.110,.008,.154,.130],[.129,.002,.150,.131],[.170,-.006,.145,.132],[.207,-.005,.145,.129],[.220,-.006,.137,.125],[.243,-.009,.122,.114],[.261,-.011,.101,.095],[.276,-.013,.071,.070],[.285,-.014,.038,.038],[.290,-.014,.019,.019]];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 411;}
  // Normales par sommet, avec rupture volontaire aux lèvres et aux biseaux.
  function emit(piece,p,f){const sums=p.map(()=>[0,0,0]), normals=[];for(const t of f){const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));normals.push(n);for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);sums[i]=add(sums[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=sums.map(a=>Math.hypot(...a)>1e-14?unit(a):[0,1,0]);f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],normals[i])>1e-6?smooth[j]:normals[i])]));}
  const quad=(f,a,b,c,d)=>f.push([a,b,c],[a,c,d]);
  // Deux peaux et fermeture de chaque arête libre, y compris le passage du cou.
  function peau(piece,p,q,f){const n=p.length,edges=new Map();for(const t of f)for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);if(edges.has(key))edges.delete(key);else edges.set(key,[a,b]);}
    emit(piece,p,f);emit(piece,q,f.map(([a,b,c])=>[a,c,b]));const r=[];for(const [a,b] of edges.values())quad(r,b,a,a+n,b+n);emit(piece,p.concat(q),r);}
  // Tube elliptique fermé, repère transporté par la tangente locale.
  function tube(piece,path,guide,n,ra,rb){const p=[],f=[],m=path.length;for(let i=0;i<m;i++){const t=unit(sub(path[(i+1)%m],path[(i+m-1)%m])),g=guide[i],u=unit(sub(g,mul(t,dot(g,t)))),v=cross(t,u);for(let j=0;j<n;j++){const a=TAU*j/n;p.push(add(path[i],add(mul(u,ra*Math.cos(a)),mul(v,rb*Math.sin(a)))));}}
    for(let i=0;i<m;i++)for(let j=0;j<n;j++)quad(f,i*n+j,i*n+(j+1)%n,((i+1)%m)*n+(j+1)%n,((i+1)%m)*n+j);emit(piece,p,f);}
  // Bouton/insert bombé, sans arêtes de cylindre brutalement facettées.
  function bouton(piece,c,w,rx,ry,h,n,detail){const u=unit(cross(w,[0,1,0])),v=cross(w,u),p=[],f=[],rows=detail?[[.90,-h*.5],[1,0],[.76,h*.55]]:[[1,-h*.35],[.78,h*.5]];
    for(const [r,d] of rows)for(let i=0;i<n;i++){const a=TAU*i/n;p.push(add(add(c,mul(w,d)),add(mul(u,rx*r*Math.cos(a)),mul(v,ry*r*Math.sin(a)))));}
    const bas=p.length;p.push(add(c,mul(w,-h*.5)));const haut=p.length;p.push(add(c,mul(w,h*.65)));for(let i=0;i<n;i++){const j=(i+1)%n;f.push([bas,j,i]);for(let k=0;k<rows.length-1;k++)quad(f,k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i);f.push([haut,(rows.length-1)*n+i,(rows.length-1)*n+j]);}emit(piece,p,f);}
  B.poste[NOM]={placement:{recul:[0,0],pas:.36,souplesse:0,rayon:.18,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,N=loin?12:40,L=N/4,R=3*N/4;
    const rows=loin?[0,2,5,7,9,11]:profil.map((_,i)=>i),phase=seed(o.graine)/4294967296*TAU;
    const pieces=[],dict=Object.create(null),piece=k=>dict[k]||(pieces.push(dict[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat:palette[k][0],couleur:palette[k][1].slice(),groupe:NOM}),dict[k]);
    const aG=-1.38,aD=1.30;
    const theta=i=>i<=L?-Math.PI+(Math.PI+aG)*i/L:i<=R?aG+(aD-aG)*(i-L)/(R-L):aD+(Math.PI-aD)*(i-R)/(N-R);
    const radial=a=>[Math.cos(a),0,Math.sin(a)];
    function ring(k,a){const [y,c,rx,rz]=profil[k],co=Math.cos(a),si=Math.sin(a),front=Math.max(0,co),flanc=Math.min(1,Math.abs(a)/(a<0?-aG:aD));
      const ond=.0013*Math.sin(a*2+phase+.38*k)+.00065*Math.sin(a*3-.7+phase*.6),env=Math.sin(Math.PI*(k+1)/15);
      let yy=y+env*(.00085*Math.sin(a+phase)+.00045*Math.sin(3*a+.3));
      if(k===5)yy+=.024*Math.pow(flanc,2.4)*Math.max(0,Math.cos(a*.65));
      if(k===7)yy-=.015*Math.pow(flanc,2.8)*Math.max(0,Math.cos(a*.65));
      const joue=Math.exp(-((k-4)**2)/3)*Math.max(0,Math.sin(a)**2)*front;
      return [c+rx*co+ond*co*env+.005*front**4*Math.exp(-((k-3)**2)/3),yy,rz*si*(1+.008*Math.sin(a+phase)*env)+ond*si*env-.006*si*joue];}
    function sample(t,a){let i=0;while(i+1<rows.length-1&&t>rows[i+1])i++;const l=rows[i],r=rows[i+1];return mix(ring(l,a),ring(r,a),(t-l)/(r-l));}
    function offset(p,a,d){return add(p,mul(radial(a),d));}
    // Point exact sur les triangles de la coque : les ouïes suivent la peau, sans bosse flottante.
    function surface(t,a){let j=0,i=0;while(j+1<rows.length-1&&t>rows[j+1])j++;while(i+1<N&&a>theta(i+1))i++;const u=(a-theta(i))/(theta(i+1)-theta(i)),v=(t-rows[j])/(rows[j+1]-rows[j]);const A=ring(rows[j],theta(i)),B=ring(rows[j+1],theta(i)),C=ring(rows[j+1],theta(i+1)),D=ring(rows[j],theta(i+1));return v>=u?add(A,add(mul(sub(B,A),v-u),mul(sub(C,A),u))):add(A,add(mul(sub(C,A),v),mul(sub(D,A),u-v)));}
    function fente(a,t,rx,ry,incl,n){const p=[],q=[],f=[];const pos=(a,t,d)=>offset(surface(t,a),a,d);p.push(pos(a,t,.0011));q.push(pos(a,t,-.0012));for(let i=0;i<n;i++){const c=Math.cos(TAU*i/n),s=Math.sin(TAU*i/n),da=rx*Math.sign(c)*Math.abs(c)**.63,dt=ry*Math.sign(s)*Math.abs(s)**.70+incl*da;p.push(pos(a+da,t+dt,.0012));q.push(pos(a+da,t+dt,-.0010));}for(let i=0;i<n;i++)f.push([0,1+(i+1)%n,1+i]);peau(piece('events'),p,q,f);}
    const p=[],q=[],f=[],lo=rows.indexOf(5),hi=rows.indexOf(7);
    rows.forEach(k=>{for(let i=0;i<N;i++){const a=theta(i),v=ring(k,a);p.push(v);q.push([v[0]*.955,v[1]-.0015*(k/13),v[2]*.94]);}});
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<N;i++){if(j>=lo&&j<hi&&i>=L&&i<R)continue;const k=(i+1)%N;quad(f,j*N+i,(j+1)*N+i,(j+1)*N+k,j*N+k);}
    const top=p.length;p.push([-.014,.292,0]);q.push([-.014,.286,0]);for(let i=0;i<N;i++)f.push([(rows.length-1)*N+i,top,(rows.length-1)*N+(i+1)%N]);peau(piece('coque'),p,q,f);
    // Deux filets peints, largeur et ligne légèrement distinctes, sans répétition mécanique.
    for(const [t,w] of [[7.67,.20],[8.29,.25]]){const a=[],b=[],ff=[];for(const sign of [-1,1])for(let i=0;i<N;i++){const az=theta(i),tt=t+sign*w*.5+.080*Math.sin(az+.6)+.035*Math.sin(2*az+phase);const v=sample(tt,az);a.push(offset(v,az,.00165));b.push(offset(v,az,.0003));}for(let i=0;i<N;i++){const j=(i+1)%N;quad(ff,i,N+i,N+j,j);}peau(piece('filets'),a,b,ff);}
    // Visière fumée indépendante, cintrée, épaisse de 1,8 mm.
    const vp=[],vq=[],vf=[],M=R-L+1,V=loin?1:3;for(let j=0;j<=V;j++)for(let i=L;i<=R;i++){const a=theta(i),s=j/V,v=mix(ring(5,a),ring(7,a),s),d=.0022+.009*Math.sin(Math.PI*s)*Math.max(.15,Math.cos(a));const x=offset(v,a,d);vp.push(x);vq.push(offset(x,a,-.0018));}for(let j=0;j<V;j++)for(let i=0;i<M-1;i++)quad(vf,j*M+i,(j+1)*M+i,(j+1)*M+i+1,j*M+i+1);peau(piece('visiere'),vp,vq,vf);
    const path=[],guides=[],bord=(k,i)=>{const a=theta(i);path.push(offset(ring(k,a),a,.0009));guides.push(radial(a));};
    for(let i=L;i<=R;i++)bord(5,i);for(let k=lo+1;k<hi;k++)bord(rows[k],R);for(let i=R;i>=L;i--)bord(7,i);for(let k=hi-1;k>lo;k--)bord(rows[k],L);
    tube(piece('joint'),path,guides,loin?4:6,.0029,.0034);
    const neck=[],ng=[];for(let i=0;i<N;i++){const a=theta(i),v=ring(0,a);neck.push([v[0],.005,v[2]]);ng.push(radial(a));}
    tube(piece('joint'),neck,ng,loin?4:8,.0048,.005);
    if(!loin)tube(piece('doublure'),neck.map(v=>[v[0]*.91,.014,v[2]*.89]),ng,4,.010,.009);
    // Platines et pivots latéraux, diamètre et hauteur non identiques au millimètre.
    for(const side of [-1,1]){const a=side*(side<0?1.44:1.39),w=radial(a),v=sample(6.1,a),c=offset(v,a,.0018);bouton(piece('platines'),c,w,.0215+(side>0?.0015:0),.019,.005,loin?6:14,!loin);bouton(piece('axes'),add(c,mul(w,.0035)),w,.010,.0105,.0035,loin?5:12,!loin);if(!loin)bouton(piece('events'),add(c,mul(w,.0065)),w,.0034,.0032,.0014,8,false);}
    // Ouïes noires peu saillantes, réparties de manière irrégulière sur le menton.
    const events=loin?[[-.29,3.55,.15,.13,.16],[.27,3.61,.14,.12,-.20]]:[[-.37,3.46,.16,.12,.19],[.04,3.42,.19,.15,-.06],[.46,3.60,.14,.13,-.22],[-.74,4.13,.09,.11,.14],[.82,4.19,.10,.10,-.16]];
    for(const [a,t,rx,ry,incl] of events)fente(a,t,rx,ry,incl,loin?4:12);
    if(!loin){
      fente(-.30,9.52,.111,.095,.15,10);fente(.34,9.64,.092,.10,-.18,10);
      // Petite prise de levage décentrée, solidaire du bord inférieur de la visière.
      const a=.19,w=radial(a),v=offset(ring(5,a),a,.0048);
      bouton(piece('platines'),add(v,[0,.002,0]),w,.0105,.0039,.0038,8,false);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
