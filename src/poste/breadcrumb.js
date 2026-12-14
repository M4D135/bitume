(function(B){'use strict';
  B.poste=B.poste||{};
  // Fil d'Ariane sans texte, face +x, largeur z, hauteur y, en mètres.
  const W=.04, H=.01;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const quad=[[0,1,2],[0,2,3]];
  const fleche=[[0,1,2],[0,2,5],[5,2,3],[5,3,4]];
  function retrait(p,d){
    return p.map((a,i)=>{
      const u=unit(sub(a,p[(i+p.length-1)%p.length]));
      const v=unit(sub(p[(i+1)%p.length],a));
      const n=[-u[1],u[0]], m=[-v[1],v[0]], k=d/(1+dot(n,m));
      return [a[0]+k*(n[0]+m[0]),a[1]+k*(n[1]+m[1])];
    });
  }
  // Contours CCW dans (z,y). Le capot avant est donc inversé vers +x.
  function volume(piece,p,faces,x,profondeur,biseau){
    const n=p.length, anneaux=biseau?[[x,p],[x+profondeur-biseau,p],[x+profondeur,retrait(p,biseau)]]:[[x,p],[x+profondeur,p]];
    const pts=anneaux.flatMap(([a,contour])=>contour.map(([z,y])=>[a,y,z]));
    const f=[], dernier=(anneaux.length-1)*n;
    for(const [a,b,c] of faces) f.push([a,b,c],[dernier+a,dernier+c,dernier+b]);
    for(let k=0;k<dernier;k+=n)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      f.push([k+i,k+n+i,k+n+j],[k+i,k+n+j,k+j]);
    }
    const normes=pts.map(()=>[0,0,0]);
    const directions=f.map(t=>{
      const a=pts[t[0]], b=pts[t[1]], c=pts[t[2]], dir=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=t[j], u=sub(pts[t[(j+1)%3]],pts[i]), v=sub(pts[t[(j+2)%3]],pts[i]);
        const poids=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let l=0;l<3;l++) normes[i][l]+=dir[l]*poids;
      }
      return dir;
    });
    const lisses=normes.map(unit);
    f.forEach((t,i)=>{
      const dir=directions[i];
      // Une face plane reste plane, les chanfreins et chants sont interpolés.
      const normal=j=>Math.abs(dir[0])>1-1e-10||dot(lisses[j],dir)<.08?dir.slice():lisses[j].slice();
      piece.tri.push([...t.map(j=>pts[j]),...t.map(normal)]);
    });
  }
  const rect=(a,b,y,h)=>[[a,y-h/2],[b-.00055,y-h/2],[b,y+h/2],[a+.00055,y+h/2]];
  const chevron=(a,b,t)=>[[a,0],[a+t,0],[b,H/2],[a+t,H],[a,H],[b-t,H/2]];
  const actifValide=a=>Number.isInteger(a)&&a>=1&&a<=3?a:3;
  // Les trois zones de 40 x 18 mm ne se chevauchent pas ; indices 1..3.
  // La surface de clic dépasse de 4 mm en haut et en bas, sans mesh invisible.
  function cible(z,y){
    if(!Number.isFinite(z)||!Number.isFinite(y)||z<-.06||z>.06||y<-.004||y>.014)return 0;
    return z<-.02?1:z<.02?2:3;
  }
  B.poste['breadcrumb']={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.061,raccord:0},
    cible,
    creer(options){
      const o=options&&typeof options==='object'?options:{}, actif=actifValide(o.actif), loin=o.niveau===1;
      const pieces=[];
      for(let i=0;i<3;i++){
        const courant=i+1===actif, passe=i+1<actif;
        const gauche=-.06+i*W+(i? .002:0), droite=i===2?.06:-.06+(i+1)*W-.002;
        const a=droite-.009, t=courant?.0029:.00145, h=courant?.0024:.0014;
        const p={nom:'poste-breadcrumb-niveau-'+(i+1),tri:[],mat:courant?17:1.125,
          couleur:courant?[.94,.34,.026]:passe?[.185,.146,.103]:[.048,.043,.036],groupe:'breadcrumb'};
        const x=loin?0:.00045, prof=courant?.00145:.00105, b=loin?0:courant?.00024:.00015;
        volume(p,rect(gauche,a-.0012,.005,h),quad,x,prof,b);
        volume(p,chevron(a,droite,t),fleche,x,prof,b);
        if(!loin){
          const support={nom:'poste-breadcrumb-assise-'+(i+1),tri:[],mat:7.375,couleur:[.018,.017,.016],groupe:'breadcrumb'};
          volume(support,rect(gauche,a-.0012,.005,h+.0007),quad,0,.00045,.0001);
          volume(support,chevron(a-.00045,droite,t+.0007),fleche,0,.00045,.0001);
          pieces.push(support);
        }
        pieces.push(p);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
