(function(B){'use strict';B.poste=B.poste||{};
  // Cartouche FERRO : x vers le lecteur, y haut, z droite. Unites : metres.
  const W=.1,H=.025,C=H/2;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const round=(w,h,r,k,z=0,y=C)=>{
    const p=[];
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,cz=z+(i===0||i===3?1:-1)*(w/2-r),cy=y+(i<2?1:-1)*(h/2-r);
      for(let j=0;j<k;j++){
        const t=a+j*Math.PI/2/(k-1);
        p.push([cz+r*Math.cos(t),cy+r*Math.sin(t)]);
      }
    }
    return p;
  };
  const xy=(x,p)=>[x,p[1],p[0]];
  // Contours antihoraires vus dans le plan (z,y). Les triangles du fond
  // et de la face ont donc les sens opposes. Lissage des flancs uniquement.
  function solide(piece,profils,lisse=true,cap){
    const n=profils[0].p.length, v=profils.flatMap(r=>r.p.map(p=>xy(r.x,p)));
    const f=[], somme=v.map(()=>[0,0,0]);
    for(let r=0;r<profils.length-1;r++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=r*n+i,b=r*n+j,c=a+n,d=b+n;
      f.push([a,c,d],[a,d,b]);
    }
    const normals=f.map(t=>unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]))));
    f.forEach((t,i)=>t.forEach(j=>{somme[j]=add(somme[j],normals[i]);}));
    const ns=somme.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>v[j]),...t.map(j=>lisse?ns[j]:normals[i])]));
    const base=cap||Array.from({length:n-2},(_,i)=>[0,i+1,i+2]);
    const off=(profils.length-1)*n;
    for(const [a,b,c] of base){
      piece.tri.push([v[a],v[b],v[c],[-1,0,0],[-1,0,0],[-1,0,0]]);
      piece.tri.push([v[off+a],v[off+c],v[off+b],[1,0,0],[1,0,0],[1,0,0]]);
    }
  }
  // Anneau ferme, avec normales radiales sur les flancs et plans nets.
  function anneau(piece,ex,intra,x0,x1){
    const n=ex.length;
    const a=ex.map(p=>xy(x0,p)),b=ex.map(p=>xy(x1,p));
    const c=intra.map(p=>xy(x0,p)),d=intra.map(p=>xy(x1,p));
    function quad(v,norm){
      piece.tri.push([v[0],v[1],v[2],norm[0],norm[1],norm[2]],
        [v[0],v[2],v[3],norm[0],norm[2],norm[3]]);
    }
    const face=(s)=>Array.from({length:4},()=>[s,0,0]);
    const lat=ex.map((p,i)=>unit([0,p[1]-intra[i][1],p[0]-intra[i][0]]));
    const inv=v=>v.map(t=>-t);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      quad([a[i],b[i],b[j],a[j]],[lat[i],lat[i],lat[j],lat[j]]);
      quad([c[i],c[j],d[j],d[i]],[inv(lat[i]),inv(lat[j]),inv(lat[j]),inv(lat[i])]);
      quad([b[i],d[i],d[j],b[j]],face(1));
      quad([a[i],a[j],c[j],c[i]],face(-1));
    }
  }
  const cercle=(r,n,z)=>Array.from({length:n},(_,i)=>[z+r*Math.cos(i*2*Math.PI/n),C+r*Math.sin(i*2*Math.PI/n)]);
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-toast-message-'+nom,tri:[],mat,couleur,groupe:'toast-message'};pieces.push(p);return p;};
    const corps=piece('coque',loin?17:1.125,loin?[.047,.033,.026]:[.155,.109,.075]);
    if(loin){const p=round(W,H,.0035,3);solide(corps,[{x:0,p},{x:.0047,p}]);}
    else{
      solide(corps,[{x:0,p:round(.0984,.0234,.0027,6)},
        {x:.0007,p:round(W,H,.0035,6)},{x:.0036,p:round(W,H,.0035,6)},
        {x:.0047,p:round(.0988,.0238,.0029,6)}]);
      const p=round(.0966,.0216,.0026,5);
      solide(piece('face',17,[.041,.029,.023]),[{x:.00465,p},{x:.00498,p}]);
      anneau(piece('filet',16,[.99,.36,.045]),round(.0978,.0228,.0030,4),round(.0965,.0215,.00235,4),.00468,.00507);
      anneau(piece('halo',1.125,[.44,.19,.053]),cercle(.0076,20,-.034),cercle(.00675,20,-.034),.00495,.00527);
    }
    // Pictogramme de confirmation sans glyphe, en deux segments a onglet.
    const zz=-.034;
    const p=[[-5.672,-.672],[-1,-5.344],[6.672,2.328],[5.328,3.672],[-1,-2.656],[-4.328,.672]]
      .map(([z,y])=>[zz+z*.00080,C+y*.00080]);
    const x=loin?.0047:.00498;
    solide(piece('icone',17,[1,.64,.25]),[{x:x-.00003,p},{x:x+.00065,p}],false,[[0,1,4],[0,4,5],[1,2,3],[1,3,4]]);
    const q=[[-.0232,.0067],[-.02255,.0067],[-.02255,.0183],[-.0232,.0183]];
    solide(piece('separateur',17,[.52,.23,.055]),[{x:x-.00003,p:q},{x:x+.0002,p:q}],false);
    return pieces;
  }
  // Temps ecoule en millisecondes depuis le declenchement. Translation monde
  // sur +y et alpha a appliquer au groupe entier (pas a sa couleur lineaire).
  // Le moteur peut reutiliser sortie pour ne faire aucune allocation par image.
  function etat(tempsMs,sortie){
    const t=Number.isFinite(tempsMs)?tempsMs:0, s=sortie||{};
    const u=clamp(t/200),v=clamp((t-2700)/300);
    s.decalageY=.03*(1-u)**3;
    s.opacite=t<0?0:1-v*v*(3-2*v);
    s.visible=t>=0&&t<3000;
    return s;
  }
  B.poste['toast-message']={placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.056,raccord:0},creer,etat};
})(globalThis.BITUME=globalThis.BITUME||{});
