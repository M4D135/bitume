(function(B){'use strict';B.poste=B.poste||{};
  // Tachymètre de 80 mm, face pilote vers -x, axe à y=40 mm.
  const TAU=Math.PI*2, CY=.04, NOM='compteur-tourbillon';
  const palette={boitier:[7.375,[.018,.019,.021]],lunette:[1.25,[.30,.26,.21]],
    fond:[7,[.009,.010,.011]],joint:[7.25,[.018,.019,.020]],
    index:[18.125,[.84,.85,.82]],aiguille:[17,[.91,.035,.012]],
    axe:[1.125,[.075,.069,.061]],reflet:[16,[.085,.095,.102]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const point=(x,r,t)=>[x,CY+r*Math.cos(t),r*Math.sin(t)];
  const face=(p,a,b,c,na,nb,nc)=>{if(!na)na=nb=nc=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na,nb,nc]);};

  // Révolution d'un profil (x,r), du fond vers la face, ou d'un anneau fermé.
  // Les pôles uniques suppriment les triangles nuls. Normales du profil moyen,
  // indépendantes de la diagonale et exactement radiales sur les cylindres.
  function tour(p,profil,n,ferme=false){
    const m=profil.length, anneaux=profil.map(([x,r],j)=>{
      const a=profil[j===0?(ferme?m-1:0):j-1],b=profil[j===m-1?(ferme?0:m-1):j+1];
      const tangent=(u,v)=>{const dx=v[0]-u[0],dr=v[1]-u[1],h=Math.hypot(dx,dr);return h?[dx/h,dr/h]:[0,0];};
      const u=tangent(a,profil[j]),v=tangent(profil[j],b),dx=u[0]+v[0],dr=u[1]+v[1];
      if(!r)return {p:[point(x,0,0)],n:[[j===0?1:-1,0,0]]};
      const pos=[],nor=[];
      for(let i=0;i<n;i++){const t=TAU*i/n;pos.push(point(x,r,t));nor.push(unit([dr,-dx*Math.cos(t),-dx*Math.sin(t)]));}
      return {p:pos,n:nor};
    });
    for(let j=0;j<m-(ferme?0:1);j++){
      const a=anneaux[j],b=anneaux[(j+1)%m];
      for(let i=0;i<n;i++){const k=(i+1)%n;
        if(a.p.length===1)face(p,a.p[0],b.p[i],b.p[k],a.n[0],b.n[i],b.n[k]);
        else if(b.p.length===1)face(p,a.p[i],b.p[0],a.p[k],a.n[i],b.n[0],a.n[k]);
        else {face(p,a.p[i],b.p[i],b.p[k],a.n[i],b.n[i],b.n[k]);face(p,a.p[i],b.p[k],a.p[k],a.n[i],b.n[k],a.n[k]);}
      }
    }
  }
  // Prisme fermé de contour convexe dans le plan y,z (coins francs d'index).
  function prisme(p,contour,arriere,avant){
    const aire=contour.reduce((s,a,i)=>{const b=contour[(i+1)%contour.length];return s+a[0]*b[1]-b[0]*a[1];},0);
    const c=aire>0?contour:contour.slice().reverse(),a=c.map(([y,z])=>[arriere,CY+y,z]),b=c.map(([y,z])=>[avant,CY+y,z]);
    for(let i=1;i<c.length-1;i++){face(p,a[0],a[i],a[i+1]);face(p,b[0],b[i+1],b[i]);}
    for(let i=0;i<c.length;i++){const k=(i+1)%c.length;face(p,a[i],b[i],b[k]);face(p,a[i],b[k],a[k]);}
  }
  const yz=(r,w,t)=>[r*Math.cos(t)-w*Math.sin(t),r*Math.sin(t)+w*Math.cos(t)];
  const angle=v=>(-135+270*v/10000)*Math.PI/180;
  function index(p,t,r0,r1,w){prisme(p,[yz(r0,-w,t),yz(r1,-w,t),yz(r1,w,t),yz(r0,w,t)],-.00315,-.00330);}

  // Reflet géométrique fermé sur une calotte parabolique. Le registre de
  // matériaux ne dispose pas de verre transparent : ne jamais masquer le cadran
  // par un disque opaque. La bande simule le reflet rasant de la calotte.
  function reflet(p,n,t0,t1,r0,r1){
    const x=r=>-.0108+.0034*(r/.037)**2;
    const profil=[];const debut=p.tri.length;
    for(let i=0;i<=n;i++){const t=t0+(t1-t0)*i/n,fin=.22+.78*Math.sin(Math.PI*i/n),r=r1-(r1-r0)*fin;
      profil.push([point(x(r1)+.0001,r1,t),point(x(r)+.0001,r,t),point(x(r1),r1,t),point(x(r),r,t)]);
    }
    for(let i=0;i<n;i++){const a=profil[i],b=profil[i+1];
      // Bord extérieur puis intérieur, sous-face + face tournée vers le pilote.
      face(p,a[0],b[0],b[2]);face(p,a[0],b[2],a[2]);
      face(p,a[1],a[3],b[3]);face(p,a[1],b[3],b[1]);
      face(p,a[0],a[1],b[1]);face(p,a[0],b[1],b[0]);
      face(p,a[2],b[2],b[3]);face(p,a[2],b[3],a[3]);
    }
    const a=profil[0],b=profil[n];face(p,a[0],a[2],a[3]);face(p,a[0],a[3],a[1]);face(p,b[0],b[1],b[3]);face(p,b[0],b[3],b[2]);
    for(let i=debut;i<p.tri.length;i++){
      const [a,b,c]=p.tri[i],n=unit(cross(sub(c,a),sub(b,a))),v=[a,c,b];
      const surCalotte=v.every(q=>Math.abs(q[0]-x(Math.hypot(q[1]-CY,q[2])))<1e-10);
      p.tri[i]=[...v,...(surCalotte?v.map(q=>unit([-1,2*.0034*(q[1]-CY)/(.037**2),2*.0034*q[2]/(.037**2)])):[n,n,n])];
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.10,souplesse:0,rayon:.04,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?12:64,pieces=[];
      const piece=nom=>{const [mat,couleur]=palette[nom],p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
      const regime=Number.isFinite(o.regime)?Math.max(0,Math.min(10000,o.regime)):6500,t=angle(regime);
      tour(piece('boitier'),[[.025,0],[.025,.034],[.023,.037],[.001,.037],[.001,0]],n);
      tour(piece('lunette'),loin?[[.002,.037],[.001,.040],[-.006,.040],[-.008,.037],[-.005,.0355]]:
        [[.002,.0368],[.001,.0392],[0,.040],[-.005,.040],[-.007,.0398],[-.008,.0390],[-.008,.0378],[-.006,.0355],[-.004,.0355]],n,true);
      tour(piece('fond'),loin?[[.001,0],[.001,.0356],[-.003,.0356],[-.003,0]]:[[.001,0],[.001,.0356],[-.0027,.0356],[-.003,.0353],[-.003,.0347],[-.003,0]],n);
      if(!loin)tour(piece('joint'),[[-.004,.0361],[-.0066,.0362],[-.0073,.0354],[-.0065,.0349],[-.004,.0349]],n,true);
      const traits=piece('index');
      for(let i=0;i<=50;i++){
        const majeur=i%5===0;if(loin&&!majeur)continue;
        index(traits,angle(i*200),majeur?.0278:.0312,.0343,majeur?.00032:.00015);
      }
      prisme(piece('aiguille'),[yz(-.008,-.00095,t),yz(.003,-.0010,t),yz(.029,0,t),yz(.003,.0010,t),yz(-.008,.00095,t)],-.00375,-.0048);
      tour(piece('axe'),loin?[[-.0031,0],[-.0031,.0027],[-.0057,.0027],[-.0062,0]]:[[-.0031,0],[-.0031,.0029],[-.0054,.0029],[-.0059,.0026],[-.0062,.0023],[-.0062,0]],loin?8:32);
      const verre=piece('reflet');
      if(loin)reflet(verre,5,-1.05,.5,.0248,.0254);
      else {reflet(verre,16,-1.10,.65,.03445,.0355);reflet(verre,10,1.8,2.65,.03465,.0355);reflet(verre,20,-1.05,.5,.0248,.0254);}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
