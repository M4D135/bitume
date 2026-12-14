(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='petit-cadran-a', TAU=2*Math.PI, R=.0275;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  // Axe du boîtier +x, face lisible depuis le pilote (-x), centre à 27,5 mm.
  // Profil (x, rayon) parcouru du dos vers la face. Un anneau fermé revient
  // sur son premier point ; les profils pleins se terminent aux deux pôles.
  function tour(p,profil,n,ferme=false){
    const m=profil.length;
    const tangent=(a,b)=>unit([b[0]-a[0],b[1]-a[1]]);
    const anneaux=profil.map(([x,r],i)=>{
      let nr;
      if(!r) nr=[i===0?1:-1,0];
      else {
        const t=tangent(profil[(i+m-1)%m],profil[i]);
        const u=tangent(profil[i],profil[(i+1)%m]);
        nr=unit([t[1]+u[1],-t[0]-u[0]]);
      }
      return Array.from({length:n},(_,j)=>{
        const a=TAU*j/n,c=Math.cos(a),s=Math.sin(a);
        return [[x,R+r*c,r*s],[nr[0],nr[1]*c,nr[1]*s]];
      });
    });
    function tri(a,b,c){p.tri.push([a[0],b[0],c[0],a[1],b[1],c[1]]);}
    for(let i=0;i<m-(ferme?0:1);i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,l=(i+1)%m,a=anneaux[i][j],b=anneaux[i][k],c=anneaux[l][j],d=anneaux[l][k];
      if(profil[i][1])tri(a,c,b);
      if(profil[l][1])tri(b,c,d);
    }
  }
  // Petits volumes convexes : arêtes franches des index emboutis et de l'aiguille.
  function solide(p,v,f){
    const centre=[0,1,2].map(j=>v.reduce((s,a)=>s+a[j],0)/v.length);
    for(let [i,j,k] of f){
      let n=unit(cross(sub(v[j],v[i]),sub(v[k],v[i])));
      if(dot(n,sub(v[i],centre))<0){[j,k]=[k,j];n=n.map(a=>-a);}
      p.tri.push([v[i],v[j],v[k],n,n,n]);
    }
  }
  function prisme(p,a,contour,dos,face){
    const c=Math.cos(a),s=Math.sin(a),n=contour.length,v=[],f=[];
    for(const x of [dos,face])for(const [r,w] of contour)v.push([x,R+r*c-w*s,r*s+w*c]);
    for(let j=1;j<n-1;j++)f.push([0,j,j+1],[n,n+j,n+j+1]);
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,k+n],[j,k+n,j+n]);}
    solide(p,v,f);
  }
  function index(p,a,r0,r1,w,loin){
    if(!loin){prisme(p,a,[[r0,-w*.46],[r1,-w/2],[r1,w/2],[r0,w*.46]],.0039,.0035);return;}
    const c=Math.cos(a),s=Math.sin(a),v=[];
    for(const r of [r0,r1])for(const [x,t] of [[.0039,-w/2],[.0039,w/2],[.0035,0]])v.push([x,R+r*c-t*s,r*s+t*c]);
    solide(p,v,[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.055,souplesse:0,rayon:R,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?16:64;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const boitier=piece('boitier',7.375,[.018,.016,.014]);
      tour(boitier,loin?[[.023,0],[.023,.0246],[.006,.0254],[.006,0]]:[[.023,0],[.023,.0235],[.022,.025],[.019,.0254],[.007,.0254],[.006,.0248],[.006,0]],n);
      const lunette=piece('lunette',1.25,[.34,.29,.25]);
      tour(lunette,loin?[[.007,.0254],[.006,.0275],[.001,.0275],[.001,.0258]]:[[.007,.0254],[.007,.0264],[.006,.0272],[.004,.0275],[.002,.0275],[.0005,.0269],[.0006,.0263],[.0017,.0258],[.005,.0254]],n,true);
      const fond=piece('fond',7,[.015,.012,.009]);
      tour(fond,[[.007,0],[.007,.0257],[.0038,.0257],[.0038,0]],n);
      const traits=piece('graduations',18.125,[.36,.27,.18]);
      const longs=piece('graduations-longues',18.125,[.48,.37,.25]);
      // 20 traits, répartis sur 270 degrés ; cinq repères longs, sans chiffres.
      for(let i=0;i<20;i++){
        const a=(-135+270*i/19)*Math.PI/180,grand=i%5===0||i===19;
        index(grand?longs:traits,a,grand?.0195:.0212,.0233,grand?.00070:.00043,loin);
      }
      const aiguille=piece('aiguille',17,[.62,.105,.015]);
      const a=238*Math.PI/180;
      prisme(aiguille,a,loin?[[-.0045,-.0008],[.0185,-.00012],[.0185,.00012],[-.0045,.0008]]:
        [[-.0045,-.00065],[-.002,-.001],[.0185,-.00012],[.0185,.00012],[-.002,.001],[-.0045,.00065]],.0032,.0020);
      const moyeu=piece('moyeu',7,[.025,.021,.017]);
      tour(moyeu,loin?[[.0032,0],[.0023,.0025],[.0012,0]]:[[.0032,0],[.0032,.0024],[.0027,.0029],[.0018,.0028],[.0013,.0021],[.0012,0]],loin?8:24);
      if(!loin){
        const axe=piece('axe',1.125,[.11,.085,.06]);
        tour(axe,[[.0013,0],[.0013,.00095],[.0009,.00095],[.00075,.00065],[.00075,0]],16);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
