(function(B){'use strict';B.poste=B.poste||{};
  // Ponton droit, x positif vers le nez. Coque et conduit traversants, en mètres.
  const NOM='ponton-radiateur-d', TAU=2*Math.PI;
  const palette={rouge:[16,[.42,.022,.016]],ivoire:[17,[.72,.62,.50]],
    conduit:[7.125,[.023,.024,.026]],ailettes:[1.125,[.24,.23,.21]],
    tubes:[1.125,[.39,.36,.31]],cadre:[7.375,[.049,.045,.040]],
    vis:[1.25,[.32,.30,.27]],poussiere:[18.125,[.24,.050,.030]],
    eclats:[18.125,[.25,.23,.20]],joint:[7,[.032,.023,.020]],
    salissure:[18.125,[.26,.205,.157]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const polar=t=>Math.sign(t)*Math.pow(Math.abs(t),.52);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 601;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque groupe de lissage sépare les plis des panneaux. Pondération angulaire.
  function mesh(piece,p,f){
    const norm=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    const adj=p.map(()=>[]);
    f.forEach((v,i)=>{for(let k=0;k<3;k++){const a=v[k],u=sub(p[v[(k+1)%3]],p[a]),w=sub(p[v[(k+2)%3]],p[a]);adj[a].push([i,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))]);}});
    f.forEach((v,i)=>{const ns=v.slice(0,3).map(a=>{let n=[0,0,0];for(const [j,w] of adj[a])if(v[3]===f[j][3]&&dot(norm[i],norm[j])>.45)n=add(n,mul(norm[j],w));return unit(n);});piece.tri.push([...v.slice(0,3).map(a=>p[a]),...ns]);});
  }
  function quad(f,a,b,c,d,g){f.push([a,b,c,g],[a,c,d,g]);}
  // Volumes convexes : les faces sont redressées par leur centre intérieur.
  function solide(piece,p,f){const c=mul(p.reduce(add,[0,0,0]),1/p.length);
    f.forEach(v=>{if(dot(cross(sub(p[v[1]],p[v[0]]),sub(p[v[2]],p[v[0]])),sub(p[v[0]],c))<0)[v[1],v[2]]=[v[2],v[1]];});mesh(piece,p,f);}
  function boite(piece,x0,x1,y0,y1,z0,z1,pente=0,penteZ=0){const p=[];
    for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1])p.push([x+pente*(y-.19)+penteZ*z,y,z]);
    const f=[];[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]].forEach((q,i)=>quad(f,...q,i));solide(piece,p,f);}
  function point(s,t,int=false,delta=0){return [s[0],s[1]+(s[int?4:2]+delta)*polar(Math.sin(t)),(s[int?5:3]+delta)*polar(Math.cos(t))*(Math.cos(t)<0?.87:1)];}
  // Anneau creux fermé : extérieur, intérieur inversé, retour de lèvre avant/arrière.
  function anneau(piece,stations,n,exter,inter){const p=[],f=[],m=stations.length;
    for(const fn of [exter,inter])for(const s of stations)for(let j=0;j<n;j++)p.push(fn(s,j*TAU/n));
    const h=m*n;
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;
      quad(f,a,a+n,b+n,b,0);quad(f,a+h,b+h,b+n+h,a+n+h,1);}
    for(let j=0;j<n;j++){const k=(j+1)%n,a=(m-1)*n+j,b=(m-1)*n+k;quad(f,j,k,k+h,j+h,2);quad(f,a,a+h,b+h,b,3);}
    mesh(piece,p,f);
  }
  function interp(prof,x){let i=0;while(i<prof.length-2&&x>prof[i+1][0])i++;return mix(prof[i],prof[i+1],(x-prof[i][0])/(prof[i+1][0]-prof[i][0]));}
  // Surface interpolée sur les vrais triangles, pas sur une coque analytique fantôme.
  function surface(prof,n,x,t,d=0){t=((t%TAU)+TAU)%TAU;let i=0;while(i<prof.length-2&&x>prof[i+1][0])i++;
    const a=prof[i],b=prof[i+1],u=(x-a[0])/(b[0]-a[0]),j=Math.floor(t*n/TAU),v=t*n/TAU-j;
    const p=point(a,j*TAU/n),q=point(b,j*TAU/n),r=point(b,(j+1)*TAU/n),s=point(a,(j+1)*TAU/n);
    const pos=u>=v?add(p,add(mul(sub(q,p),u-v),mul(sub(r,p),v))):add(p,add(mul(sub(r,p),u),mul(sub(s,p),v-u)));
    return add(pos,[0,d*Math.sin(t),d*Math.cos(t)]);
  }
  function peau(piece,prof,n,ia,ib,ja,jb,d0,d1){const p=[],f=[],w=jb-ja+1,m=ib-ia+1,h=w*m;
    for(const d of [d1,d0])for(let i=ia;i<=ib;i++)for(let j=ja;j<=jb;j++)p.push(point(prof[i],j*TAU/n,false,d));
    for(let i=0;i<m-1;i++)for(let j=0;j<w-1;j++){const a=i*w+j;quad(f,a,a+w,a+w+1,a+1,0);quad(f,a+h,a+1+h,a+w+1+h,a+w+h,1);}
    for(let i=0;i<m-1;i++){let a=i*w,b=a+w-1;quad(f,a,a+h,a+w+h,a+w,2);quad(f,b,b+w,b+w+h,b+h,3);}
    for(let j=0;j<w-1;j++){const a=(m-1)*w+j;quad(f,j,j+1,j+1+h,j+h,4);quad(f,a,a+h,a+1+h,a+1,5);}
    mesh(piece,p,f);
  }
  function marque(piece,prof,n,x,t,l,w,d){const a=[[x-l,t-w*.4],[x+l,t-w],[x+l*.55,t+w]];
    const p=[];for(const e of [d-.0007,d])for(const [u,v] of a)p.push(surface(prof,n,u,v,e));
    solide(piece,p,[[0,2,1,0],[3,4,5,1],[0,1,4,2],[0,4,3,2],[1,2,5,3],[1,5,4,3],[2,0,3,4],[2,3,5,4]]);}
  function fixation(piece,prof,n,x,t){const p=[],f=[],m=8;
    for(const d of [.0023,.0039])for(let i=0;i<m;i++){const a=i*TAU/m;p.push(surface(prof,n,x+.0038*Math.cos(a),t+.019*Math.sin(a),d));}
    for(let i=1;i<m-1;i++){f.push([0,i+1,i,0],[m,m+i,m+i+1,1]);}
    for(let i=0;i<m;i++){const j=(i+1)%m;quad(f,i,j,j+m,i+m,2+i);}
    solide(piece,p,f);
  }
  function creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?12:32,r=rng(seed(o.graine));
    const pieces=[],cache={};const piece=k=>{if(!cache[k]){const [mat,couleur]=palette[k];cache[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(cache[k]);}return cache[k];};
    // x, axe y, demi-hauteur et demi-largeur extérieures, puis utiles du conduit.
    const complet=[[-.55,.139,.090,.112,.063,.085],[-.50,.144,.111,.135,.078,.100],[-.38,.157,.142,.170,.095,.126],[-.22,.174,.174,.194,.115,.143],[-.04,.188,.188,.208,.130,.157],[.15,.190,.183,.209,.128,.159],[.32,.183,.169,.201,.128,.157],[.45,.177,.150,.207,.121,.170],[.515,.171,.143,.206,.118,.175],[.54,.170,.138,.203,.120,.177],[.55,.170,.130,.194,.122,.182]];
    const prof=loin?[complet[0],complet[2],complet[4],complet[7],complet[10]]:complet;
    anneau(piece('rouge'),prof,n,(s,t)=>point(s,t),(s,t)=>point(s,t,true));
    const conduit=prof.map(s=>s.slice());conduit[0]=interp(prof,-.546);conduit[conduit.length-1]=interp(prof,.546);
    anneau(piece('conduit'),conduit,n,(s,t)=>point(s,t,true,.0009),(s,t)=>point(s,t,true,-.003));
    // Panneau blanc cassé, épaisseur de peau ; joint sombre discret en bord de panneau.
    const ia=1,ib=prof.length-2,ja=loin?-1:-3,jb=loin?2:6;
    peau(piece('ivoire'),prof,n,ia,ib,ja,jb,-.0006,.0022);
    // Échangeur incliné : empilement de vraies lames, avec jours et collecteurs.
    const x=.405+(r()-.5)*.004,pente=.16,penteZ=-.34,y0=.083,y1=.278,z0=-.115,z1=.144;
    const nf=loin?8:42;
    for(let i=0;i<nf;i++){const y=y0+(i+.5)*(y1-y0)/nf,h=loin?.003:.00115;boite(piece('ailettes'),x-.025,x+.025,y-h,y+h,z0,z1,pente,penteZ);}
    const nt=loin?3:11;
    for(let i=0;i<nt;i++){const z=z0+(i+.5)*(z1-z0)/nt;boite(piece('tubes'),x-.029,x+.029,y0,y1,z-.0028,z+.0028,pente,penteZ);}
    for(const z of [z0-.008,z1])boite(piece('cadre'),x-.033,x+.032,y0-.010,y1+.010,z,z+.008,pente,penteZ);
    for(const y of [y0-.009,y1])boite(piece('cadre'),x-.033,x+.032,y,y+.009,z0-.001,z1+.001,pente,penteZ);
    if(!loin){
      // Agrafes et têtes affleurantes, petites variations de pose et de vieillissement.
      for(let i=0;i<8;i++){const xx=-.34+i*.113,tt=1.10+(r()-.5)*.02;fixation(piece('vis'),prof,n,xx,tt);}
      for(let i=0;i<30;i++){const xx=-.43+.88*r(),tt=-.70-.62*r();marque(piece('poussiere'),prof,n,xx,tt,.002+.006*r(),.008+.026*r(),.0009);}
      for(let i=0;i<14;i++){const xx=-.32+.69*r(),tt=-.43+1.48*r();marque(piece('eclats'),prof,n,xx,tt,.0013+.0038*r(),.007+.024*r(),.0031);}
      for(let i=0;i<7;i++){const xx=-.35+.115*i;marque(piece('joint'),prof,n,xx,1.187,.050,.004,.0013);}
      for(let i=0;i<18;i++){const xx=-.34+.84*r(),tt=1.25+.46*r();marque(piece('eclats'),prof,n,xx,tt,.001+.004*r(),.003+.013*r(),.0012);}
      for(let i=0;i<14;i++){const xx=-.34+.78*r(),tt=-.47+.40*r();marque(piece('salissure'),prof,n,xx,tt,.0018+.005*r(),.006+.021*r(),.0031);}
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.61,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
