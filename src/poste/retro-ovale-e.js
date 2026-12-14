(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='retro-ovale-e', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  // Un volume fermé à deux pôles. Les anneaux partagent leurs sommets ;
  // normales pondérées par angle, indépendantes de la diagonale du maillage.
  function volume(piece,n,profil,point,glace){
    const p=[point(profil[0],0)], f=[];
    for(let k=1;k<profil.length-1;k++)for(let j=0;j<n;j++)p.push(point(profil[k],j*TAU/n));
    const bout=p.length; p.push(point(profil[profil.length-1],0));
    const anneaux=profil.length-2;
    for(let j=0;j<n;j++){
      const s=(j+1)%n; f.push([0,1+s,1+j]);
      for(let k=0;k<anneaux-1;k++){
        const a=1+k*n+j,b=1+k*n+s;
        f.push([a,b,b+n],[a,b+n,a+n]);
      }
      f.push([1+(anneaux-1)*n+j,1+(anneaux-1)*n+s,bout]);
    }
    let v=0; for(const [a,b,c] of f)v+=dot(sub(p[a],p[0]),cross(sub(p[b],p[0]),sub(p[c],p[0])));
    if(v<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    const ns=p.map(()=>[0,0,0]);
    for(const t of f){
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),w=sub(p[t[(j+2)%3]],p[a]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        for(let i=0;i<3;i++)ns[a][i]+=d[i]*angle;
      }
    }
    const normals=ns.map(unit);
    for(const [a,b,c] of f){
      // La glace garde un plan optique, sans rabattement des normales sur le chant.
      const cap=glace&&[a,b,c].includes(bout);
      piece.tri.push([p[a],p[b],p[c],cap?[-1,0,0]:normals[a],cap?[-1,0,0]:normals[b],cap?[-1,0,0]:normals[c]]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.25,souplesse:0,rayon:.13,raccord:0},
    creer(options){
      const loin=options?.niveau===1, pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const n=loin?16:48;
      // Axe optique arrière (-x), ellipse 200 x 130 mm ; le bras part de y=0. Portée entre appuis : 159 mm.
      const ovale=([x,r],t)=>[x,.203+.065*r*Math.sin(t),.1*r*Math.cos(t)];
      // Coque en chrome, dos profilé et vrai rebord rentrant devant la glace.
      volume(piece('coque',1.25,[.64,.66,.68]),n,loin?
        [[.050,0],[.031,.72],[.001,1],[-.021,1],[-.027,.935],[-.009,.91],[-.007,0]]:
        [[.050,0],[.047,.27],[.039,.53],[.028,.76],[.014,.91],[.001,.985],[-.014,1],[-.023,.993],[-.027,.963],[-.026,.927],[-.020,.910],[-.008,.910],[-.007,0]],ovale);
      // Glace plane en volume distinct, 7 mm en retrait de la lèvre.
      volume(piece('miroir',1.25,[.76,.79,.82]),n,loin?
        [[-.010,0],[-.012,.90],[-.020,.90],[-.020,0]]:
        [[-.010,0],[-.012,.90],[-.0175,.902],[-.0197,.895],[-.020,.885],[-.020,0]],ovale,true);
      // Pied de laque rouge, section elliptique étroite dans le vent latéral.
      const tige=([y,x,z,rx,rz],t)=>[x+rx*Math.cos(t),y,z+rz*Math.sin(t)];
      volume(piece('bras',16,[.42,.022,.016]),loin?6:12,loin?
        [[0,.018,-.075,0,0],[0,.018,-.075,.018,.012],[.138,-.008,0,.009,.007],[.142,-.009,0,0,0]]:
        [[0,.018,-.075,0,0],[0,.018,-.075,.017,.011],[.004,.017,-.074,.018,.012],[.018,.015,-.067,.015,.010],[.066,.008,-.042,.012,.0075],[.121,-.006,-.009,.009,.0065],[.138,-.008,0,.009,.007],[.142,-.009,0,0,0]],tige);
      if(!loin)volume(piece('joint',7.25,[.045,.047,.049]),10,
        [[.129,-.007,-.004,0,0],[.129,-.007,-.004,.010,.008],[.135,-.008,-.001,.011,.0085],[.142,-.009,0,.010,.008],[.145,-.009,0,0,0]],tige);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
