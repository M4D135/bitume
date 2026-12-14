(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='icon-anime-settings', TAU=2*Math.PI, R=.010, PERIODE=8000;
  const rayonRacine=.0072, rayonDent=.009, demiTrait=.00082, relief=.00024;
  const instances=new WeakMap();
  // Temps absolu en millisecondes, comme l'état de FerroView ; aucun cumul.
  function angle(temps){
    if(!Number.isFinite(temps)) return 0;
    return TAU*((temps%PERIODE+PERIODE)%PERIODE)/PERIODE;
  }
  function contour(loin){
    // Un seul chemin fermé, huit dents trapézoïdales et creux continus.
    const profil=[[-.30,rayonRacine],[-.16,rayonDent],[.16,rayonDent],[.30,rayonRacine]];
    const p=[];
    for(let i=0;i<8;i++) for(const [a,r] of profil){
      const t=(i+a)*TAU/8;
      p.push([r*Math.cos(t),r*Math.sin(t)]);
    }
    const n=p.length, rep=[];
    let maxi=0;
    for(let i=0;i<n;i++){
      const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n];
      const dy=b[0]-a[0],dz=b[1]-a[1], ey=c[0]-b[0],ez=c[1]-b[1];
      const l=Math.hypot(dy,dz),m=Math.hypot(ey,ez);
      // Bissectrice des normales extérieures ; distance de trait constante.
      const u=[dz/l,-dy/l],v=[ez/m,-ey/m];
      const ny=u[0]+v[0],nz=u[1]+v[1],d=Math.hypot(ny,nz);
      const y=ny/d,z=nz/d, mitre=demiTrait*(loin?.94:1)/(y*u[0]+z*u[1]);
      rep.push([b[0],b[1],y,z,mitre]);
      maxi=Math.max(maxi,Math.hypot(b[0]+y*mitre,b[1]+z*mitre),Math.hypot(b[0]-y*mitre,b[1]-z*mitre));
    }
    return [rep,R/maxi];
  }
  // Les références de sommets sont partagées dans une instance seulement.
  // animer() réécrit leurs coordonnées depuis la pose neutre, sans allocation.
  function animer(pieces,temps){
    const ref=instances.get(pieces);
    if(!ref) return pieces;
    const t=angle(temps),c=Math.cos(t),s=Math.sin(t);
    for(let i=0;i<ref.length;i++){
      const r=ref[i];
      r[0][1]=r[3]+r[1]*c-r[2]*s;
      r[0][2]=r[1]*s+r[2]*c;
    }
    return pieces;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const [rep,k]=contour(loin), n=rep.length;
    // d (largeur du trait), x (relief), puis normale transversale et frontale.
    const profil=loin?[[1,1,0,1],[-1,1,0,1]]:
      [[1,.4,.95,.3122498999199199],[.85,1,.3122498999199199,.95],[-.85,1,-.3122498999199199,.95],[-1,.4,-.95,.3122498999199199],
       [-1,-.4,-.95,-.3122498999199199],[-.85,-1,-.3122498999199199,-.95],[.85,-1,.3122498999199199,-.95],[1,-.4,.95,-.3122498999199199]];
    const q=profil.length, p=[],normales=[],ref=[];
    for(const [y,z,ny,nz,mitre] of rep) for(const [d,x,nt,nx] of profil){
      const py=(y+ny*mitre*d)*k,pz=(z+nz*mitre*d)*k;
      const point=[relief*x,R+py,pz],normale=[nx,ny*nt,nz*nt];
      p.push(point);normales.push(normale);
      ref.push([point,py,pz,R],[normale,normale[1],normale[2],0]);
    }
    const tri=[];
    function face(a,b,c){tri.push([p[a],p[b],p[c],normales[a],normales[b],normales[c]]);}
    for(let i=0;i<n;i++) for(let j=0;j<(loin?1:q);j++){
      const a=i*q+j,b=((i+1)%n)*q+j, h=(j+1)%q;
      const c=((i+1)%n)*q+h,d=i*q+h;
      face(a,b,c);face(a,c,d);
    }
    const pieces=[{nom:'poste-'+NOM+'-trait',tri,mat:17,couleur:[1,.36,.025],groupe:NOM}];
    instances.set(pieces,ref);
    return animer(pieces,o.temps);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.020,souplesse:0,rayon:R,raccord:0},
    periodeMs:PERIODE,angle,creer,animer};
})(globalThis.BITUME=globalThis.BITUME||{});
