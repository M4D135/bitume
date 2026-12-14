(function(B){'use strict';B.poste=B.poste||{};
  const NOM='casque-pilote-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>a+(b-a)*t;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  // Profil longitudinal : hauteur, extrémités avant/arrière, demi-largeur.
  const profil=[[.008,.078,-.090,.078],[.016,.106,-.105,.091],[.039,.141,-.126,.108],
    [.075,.166,-.138,.118],[.112,.170,-.147,.124],[.137,.158,-.149,.126],
    [.176,.151,-.150,.125],[.210,.143,-.147,.121],[.238,.131,-.139,.112],
    [.260,.112,-.121,.097],[.280,.084,-.093,.073],[.294,.047,-.056,.045],
    [.300,.022,-.032,.023],[.303,-.005,-.005,0]];
  function section(y){
    let i=0;while(i<profil.length-2&&y>profil[i+1][0])i++;
    const a=profil[i],b=profil[i+1],p=profil[Math.max(0,i-1)],q=profil[Math.min(profil.length-1,i+2)];
    const h=b[0]-a[0],t=clamp((y-a[0])/h,0,1),t2=t*t,t3=t2*t;
    return [1,2,3].map(k=>(2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*h*(b[k]-p[k])/(b[0]-p[0])+
      (-2*t3+3*t2)*b[k]+(t3-t2)*h*(q[k]-a[k])/(q[0]-a[0]));
  }
  function point(a,y,d=0){
    // La découpe de visière se resserre aux tempes, le menton remonte au centre.
    const front=Math.max(0,Math.cos(a));
    const b=.015*(1-front*front), t=-.013*(1-front*front);
    if(y>=.090&&y<=.137)y+=b*(y-.090)/.047;
    else if(y>.137&&y<=.210)y+=mix(b,t,(y-.137)/.073);
    else if(y>.210&&y<.252)y+=t*(.252-y)/.042;
    const [f,r,w]=section(y), c=(f+r)*.5, rx=(f-r)*.5;
    return [c+(rx+d)*Math.cos(a),y,(w+d)*Math.sin(a)];
  }
  function normal(a,y,d=0){
    return unit(cross(sub(point(a,y+.00001,d),point(a,y-.00001,d)),sub(point(a+.0001,y,d),point(a-.0001,y,d))));
  }
  function tri(p,a,b,c,na,nb,nc){
    const n=cross(sub(b,a),sub(c,a));
    if(dot(n,add(add(na,nb),nc))<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  function plat(p,a,b,c,n){tri(p,a,b,c,n,n,n);}
  function nappe(p,a0,a1,y0,y1,nu,nv,off,arrondi=0){
    const v=[],n=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const bord=arrondi*Math.pow(Math.abs(2*j/nv-1),4);
      const a=mix(a0+bord,a1-bord,i/nu),y=mix(y0,y1,j/nv),d=typeof off==='function'?off(i/nu,j/nv):off;
      v.push(point(a,y,d));n.push(normal(a,y,d));
    }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      const k=j*(nu+1)+i,l=k+nu+1;quad(p,v[k],v[l],v[l+1],v[k+1],n[k],n[l],n[l+1],n[k+1]);
    }
    return {v,n,nu,nv};
  }
  // Coque de visière à épaisseur réelle ; le bord n'est pas une feuille double-face.
  function lentille(p,lim,nu,nv){
    const off=(u,v)=>-.002+.0025*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
    const ext=nappe(p,-lim,lim,.141,.205,nu,nv,off,nv>1?.045:0);
    const dos={v:ext.v.map((v,i)=>sub(v,mul(ext.n[i],.002))),n:ext.n.map(n=>mul(n,-1))};
    const {v,n}=dos;
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      const k=j*(nu+1)+i,l=k+nu+1;quad(p,v[k],v[l],v[l+1],v[k+1],n[k],n[l],n[l+1],n[k+1]);
    }
    const bord=[];for(let i=0;i<=nu;i++)bord.push(i);
    for(let j=1;j<=nv;j++)bord.push(j*(nu+1)+nu);
    for(let i=nu-1;i>=0;i--)bord.push(nv*(nu+1)+i);
    for(let j=nv-1;j>0;j--)bord.push(j*(nu+1));
    for(let i=0;i<bord.length;i++){
      const a=bord[i],b=bord[(i+1)%bord.length];
      const m=unit(cross(ext.n[a],sub(ext.v[b],ext.v[a])));
      quad(p,ext.v[a],ext.v[b],v[b],v[a],m,m,m,m);
    }
  }
  // Disques biseautés et vis : axe arbitraire, anneaux continus et normales lissées.
  function disque(p,c,axe,rad,h,n){
    const u=unit(cross(axe,Math.abs(axe[1])<.9?[0,1,0]:[1,0,0])),v=cross(axe,u);
    const simple=n<=6,rr=simple?[1,1]:[.84,1,1,.84],zz=simple?[0,h]:[0,h*.22,h*.78,h],nn=simple?[[-.25,1],[.25,1]]:[[-.65,.76],[0,1],[0,1],[.65,.76]];
    const rings=rr.map((r,j)=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
      return [add(add(c,mul(axe,zz[j])),mul(d,rad*r)),unit(add(mul(axe,nn[j][0]),mul(d,nn[j][1])))];
    }));
    for(let i=0;i<n;i++){
      const k=(i+1)%n;for(let j=0;j<rr.length-1;j++){
        const [a,na]=rings[j][i],[b,nb]=rings[j][k],[d,nd]=rings[j+1][i],[e,ne]=rings[j+1][k];quad(p,a,b,e,d,na,nb,ne,nd);
      }
      plat(p,c,rings[0][i][0],rings[0][k][0],mul(axe,-1));plat(p,add(c,mul(axe,h)),rings[rr.length-1][i][0],rings[rr.length-1][k][0],axe);
    }
  }
  function tirage(g){
    let s=2166136261;const a=typeof g==='string'?g:String(Number.isFinite(g)?g:46);
    for(let i=0;i<a.length;i++)s=Math.imul(s^a.charCodeAt(i),16777619);
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.38,souplesse:0,rayon:.19,raccord:0},creer(o={}){
    o=o&&typeof o==='object'?o:{};
    const loin=o.niveau===1,N=loin?24:64,limI=loin?5:14,lim=TAU*limI/N;
    const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
    const creme=p('coque',16,[.72,.62,.50]),rouge=p('filets',16,[.42,.022,.016]);
    const joint=p('joint',7.25,[.027,.023,.020]),visiere=p('visiere',16,[.038,.047,.052]);
    const interieur=p('garniture',29.125,[.037,.033,.029]),meca=p('mecanisme',7.375,[.048,.043,.039]);
    const alu=p('axes',1.125,[.34,.29,.25]),vents=p('events',7,[.022,.019,.016]);
    const ys=loin?[.008,.039,.112,.137,.210,.224,.230,.236,.242,.260,.280,.300]:
      [.008,.016,.039,.075,.112,.125,.137,.153,.176,.194,.210,.218,.224,.230,.236,.242,.252,.260,.270,.280,.288,.294,.298,.300,.302];
    for(let j=0;j<ys.length-1;j++)for(let i=-N/2;i<N/2;i++){
      const a=TAU*i/N,b=TAU*(i+1)/N,y=ys[j],z=ys[j+1];
      if(i>=-limI&&i<limI&&y>=.137&&z<=.210)continue;
      const dst=(y===.224||y===.236)?rouge:creme;
      quad(dst,point(a,y),point(a,z),point(b,z),point(b,y),normal(a,y),normal(a,z),normal(b,z),normal(b,y));
    }
    for(let i=0;i<N;i++){
      const a=TAU*i/N,b=TAU*(i+1)/N,y=ys[ys.length-1];
      tri(creme,point(a,y),[-.005,.303,0],point(b,y),normal(a,y),[0,1,0],normal(b,y));
      const bas=a=>point(a,.008), dedans=a=>[-.006+.065*Math.cos(a),0,.065*Math.sin(a)];
      const fond=a=>[-.006+.059*Math.cos(a),.045,.059*Math.sin(a)];
      const nb=[0,-1,0],ni=a=>unit([-Math.cos(a),-.25,-Math.sin(a)]);
      quad(joint,bas(a),dedans(a),dedans(b),bas(b),nb,nb,nb,nb);
      quad(interieur,dedans(a),fond(a),fond(b),dedans(b),ni(a),ni(a),ni(b),ni(b));
      plat(interieur,fond(a),[-.006,.045,0],fond(b),nb);
    }
    // Fond noir et rebord comprimé autour de la visière.
    const fenetre=ys.filter(y=>y>=.137&&y<=.210);
    // Lèvre réelle, reliée aux arêtes de la coque et au fond du joint.
    function paroi(a,y,b,z,vers){
      const A=point(a,y),B=point(b,z),C=point(b,z,-.0038),D=point(a,y,-.0038);
      let n=unit(cross(sub(B,A),sub(D,A)));if(dot(n,vers)<0)n=mul(n,-1);
      quad(joint,A,B,C,D,n,n,n,n);
    }
    for(let i=-limI;i<limI;i++)for(const y of [.137,.210])paroi(i*TAU/N,y,(i+1)*TAU/N,y,[0,y===.137?1:-1,0]);
    for(const a of [-lim,lim])for(let j=0;j<fenetre.length-1;j++)paroi(a,fenetre[j],a,fenetre[j+1],[0,0,-Math.sign(a)]);
    for(let j=0;j<fenetre.length-1;j++)nappe(joint,-lim,lim,fenetre[j],fenetre[j+1],2*limI,1,-.0038);
    lentille(visiere,lim-.042,loin?10:26,loin?1:4);
    for(const s of [-1,1]){
      const a=s*(lim+.017),y=.179,ax=normal(a,y),c=point(a,y,.0005);
      disque(meca,c,ax,.016,.003,loin?6:14);
      disque(alu,add(c,mul(ax,.003)),ax,.0075,.002,loin?5:12);
      if(!loin)disque(meca,add(c,mul(ax,.005)),ax,.0023,.0009,8);
    }
    // Fentes noires du menton : petits volumes en retrait visuel, bords arrondis.
    function fente(a,y,l,h,n){
      const c=point(a,y,.0013),nc=normal(a,y);
      for(let i=0;i<n;i++){
        const t=i*TAU/n,u=(i+1)*TAU/n;
        const at=t=>a+l*Math.cos(t),yt=t=>y+h*Math.sin(t);
        const A=point(at(t),yt(t),.0013),B=point(at(u),yt(u),.0013);
        tri(vents,c,A,B,nc,normal(at(t),yt(t)),normal(at(u),yt(u)));
        if(!loin){const C=point(a+1.14*l*Math.cos(t),y+1.36*h*Math.sin(t),.00065),D=point(a+1.14*l*Math.cos(u),y+1.36*h*Math.sin(u),.00065);
          quad(meca,A,C,D,B,normal(at(t),yt(t)),normal(at(t),yt(t)),normal(at(u),yt(u)),normal(at(u),yt(u)));}
      }
    }
    for(const a of (loin?[0]:[-.29,-.10,.10,.29]))fente(a,.101,loin?.18:.077,.004,loin?6:10);
    if(!loin){
      for(const a of [-.35,.35])fente(a,.257,.105,.003,10);
      const poussiere=p('poussiere',18.125,[.29,.21,.135]),eclats=p('eclats',7,[.33,.27,.20]);
      const rnd=tirage(o.graine);
      // Les micro-éclats suivent les triangles porteurs plutôt qu'une sphère
      // idéale : pas de nuage suspendu ni de scintillement coplanaire.
      function surCoque(a,y){
        const k=Math.floor(a*N/TAU),u=a*N/TAU-k,aa=k*TAU/N,bb=(k+1)*TAU/N;
        let j=0;while(j<ys.length-2&&y>ys[j+1])j++;
        const yy=ys[j],zz=ys[j+1],v=(y-yy)/(zz-yy),A=point(aa,yy),C=point(bb,zz);
        const q=u<=v?add(add(mul(A,1-v),mul(point(aa,zz),v-u)),mul(C,u)):
          add(add(mul(A,1-u),mul(C,v)),mul(point(bb,yy),u-v));
        return add(q,mul(normal(a,y),.00036));
      }
      function marque(p,a,y,da,dy,penche){
        const coord=[[a-da,y-dy*.3],[a-da*.12,y+dy],[a+da,y+dy*penche],[a+da*.23,y-dy]];
        const pts=coord.map(([x,z])=>surCoque(x,z)),ns=coord.map(([x,z])=>normal(x,z));
        quad(p,...pts,...ns);
      }
      for(let i=0;i<116;i++){
        const a=i<86?(rnd()-.5)*2.5:(rnd()-.5)*TAU,y=.034+rnd()*.095,r=.00065+rnd()*.0022;
        marque(i%9===0?eclats:poussiere,a,y,r/.15,r*(.22+.27*rnd()),rnd()-.5);
      }
      // Quelques frottements longitudinaux, plus fins que les filets peints.
      for(let i=0;i<12;i++){
        const a=(i%2?1:-1)*(.35+rnd()*.85),y=.050+rnd()*.073;
        marque(eclats,a,y,.012+rnd()*.028,.00035+rnd()*.00033,rnd()-.5);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
