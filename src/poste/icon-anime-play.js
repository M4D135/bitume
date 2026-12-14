(function(B){'use strict';B.poste=B.poste||{};
  // Rubans ambre en volume, plan yz (z à droite, y vers le haut), ancrés à y=0.
  // tempsMs : temps depuis le départ de la transition, de 0 à 200 ms.
  // inverse : pause -> lecture ; pause : état initial si tempsMs est absent.
  // À 1000 pixels/mètre (valeur par défaut), 2 px valent 2 mm.
  const H=.020, D=200, NOM='icon-anime-play', AMBRE=[1,.406,.047];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const unit=(a)=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function progression(tempsMs,inverse){
    const t=clamp(Number.isFinite(tempsMs)?tempsMs:0,0,D)/D;
    const e=t*t*(3-2*t);
    return inverse===true?1-e:e;
  }
  // Contours CCW en (z,y). Les côtés du chevron restent distants de w,
  // perpendiculairement à leur direction, jusque dans la barre verticale.
  function contours(p,w){
    const a0=Math.atan2(H/2,.018), a=lerp(a0,Math.PI/2,p);
    const q=w*(1+Math.sin(a0))/Math.cos(a0);
    const ouverture=p+.25*p*(1-p), cap=lerp(Math.atan2(q,w),Math.PI,ouverture);
    const u=Math.cos(cap),v=Math.sin(cap), k=w/(-u*Math.sin(a)+v*Math.cos(a));
    const dx=p===0?w:p===1?-w:k*u,dy=p===0?q:p===1?0:k*v;
    const l=lerp(-.009,-.006,p),r=l+w-dx+(.012-2*w)*p;
    const pointe=p===0?.009:p===1?r:r+H/2/Math.tan(a);
    const int=pointe-w/Math.sin(a), coupe=dy;
    const formes=[
      [[l,0],[l+w,coupe],[l+w,H-coupe],[l,H]],
      [[r,0],[pointe,H/2],[r,H],[r+dx,H-dy],[int,H/2],[r+dx,dy]]
    ];
    // Centre optique stable dans le repère du bouton pendant le changement.
    const zs=formes.flat().map(a=>a[0]), centre=(Math.min(...zs)+Math.max(...zs))/2;
    for(const forme of formes)for(const a of forme)a[0]-=centre;
    return formes;
  }
  // Décalage des droites du contour. Les deux coutures sont exactement
  // jointives au départ ; elles acquièrent leur biseau quand elles se séparent.
  function retrait(poly,d,p,coupes){
    const n=poly.length, normals=[], offsets=[];
    for(let i=0;i<n;i++){
      const a=poly[i],b=poly[(i+1)%n], x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y);
      normals.push([-y/l,x/l]);offsets.push(d*(coupes.includes(i)?p:1));
    }
    return poly.map((a,i)=>{
      const j=(i+n-1)%n, u=normals[j],v=normals[i],f=offsets[j],g=offsets[i];
      const det=u[0]*v[1]-u[1]*v[0];
      if(Math.abs(det)<1e-10)return [a[0]+v[0]*g,a[1]+v[1]*g];
      return [a[0]+(f*v[1]-u[1]*g)/det,a[1]+(u[0]*g-f*v[0])/det];
    });
  }
  function ruban(poly,p,w,loin,i){
    const n=poly.length, tri=[], d=Math.min(.00024,w*.15), h=Math.min(.00065,w*.4);
    const anneaux=[];
    const ajouter=(x,b)=>anneaux.push(retrait(poly,b,p,i===0?[0,2]:[2,5]).map(([z,y])=>[x,y,z]));
    if(loin){ajouter(-h,0);ajouter(h,0);}
    else{
      // Quatre facettes de quart de cercle par arête avant/arrière.
      for(let j=0;j<=4;j++){const a=j*Math.PI/8;ajouter(-h+d*(1-Math.cos(a)),j===4?0:d*(1-Math.sin(a)));}
      for(let j=4;j>=0;j--){const a=j*Math.PI/8;ajouter(h-d*(1-Math.cos(a)),j===4?0:d*(1-Math.sin(a)));}
    }
    const fin=anneaux.length-1, caps=i===0?[[0,1,2],[0,2,3]]:[[0,1,4],[0,4,5],[1,2,3],[1,3,4]];
    const face=(a,b,c,na,nb,nc)=>tri.push([a,b,c,na,nb,nc]);
    const moins=[-1,0,0],plus=[1,0,0];
    for(const [a,b,c] of caps){face(anneaux[0][a],anneaux[0][b],anneaux[0][c],moins,moins,moins);face(anneaux[fin][a],anneaux[fin][c],anneaux[fin][b],plus,plus,plus);}
    for(let j=0;j<n;j++){
      const k=(j+1)%n, faces=[];
      for(let a=0;a<fin;a++){
        const A=anneaux[a][j],B=anneaux[a+1][j],C=anneaux[a+1][k],E=anneaux[a][k];
        faces.push(unit(cross(sub(B,A),sub(C,A))));
      }
      // Normales interpolées le long du biseau, arêtes du pictogramme nettes.
      const normales=anneaux.map((_,a)=>a===0?faces[0]:a===fin?faces[fin-1]:unit(faces[a-1].map((v,b)=>v+faces[a][b])));
      for(let a=0;a<fin;a++){
        const A=anneaux[a][j],B=anneaux[a+1][j],C=anneaux[a+1][k],E=anneaux[a][k], u=normales[a],v=normales[a+1];
        face(A,B,C,u,v,v);face(A,C,E,u,v,u);
      }
    }
    return {nom:'poste-'+NOM+'-'+(i===0?'gauche':'droite'),tri,mat:17,couleur:AMBRE.slice(),groupe:NOM};
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.024,souplesse:0,rayon:.011,raccord:0},
    dureeMs:D, progression,
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const ppm=clamp(Number.isFinite(o.pixelsParMetre)?o.pixelsParMetre:1000,600,4000);
      const p=Number.isFinite(o.tempsMs)?progression(o.tempsMs,o.inverse):o.pause===true?1:0;
      const w=2/ppm;
      return contours(p,w).map((poly,i)=>ruban(poly,p,w,o.niveau===1,i));
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
