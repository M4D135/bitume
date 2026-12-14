(function(B){'use strict';B.poste=B.poste||{};
  // Barre instrumentée : x avant (face visible), y haut, z droite. Mètres et RGB linéaire.
  const NOM='power-bar', clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const palette={coque:[7.375,[.018,.021,.025]],cadre:[1.125,[.105,.115,.125]],
    fond:[7,[.008,.010,.013]],ambre:[16,[.91,.29,.018]],rouge:[16,[.98,.024,.008]]};
  const piece=(nom,mat,couleur)=>({nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM});
  const p=(nom)=>piece(nom,...palette[nom]);

  // Contour dans le plan yz, sens positif autour de +x. Trois points par
  // angle à proximité, quatre sommets au LOD1. Pas de doublon aux coutures.
  function contour(x,y,h,w,r,loin){
    const hy=h/2,hz=w/2;
    if(loin)return [[x,y+hy,hz],[x,y-hy,hz],[x,y-hy,-hz],[x,y+hy,-hz]];
    const points=[];
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2,cy=y+(k===0||k===3?1:-1)*(hy-r),cz=(k<2?1:-1)*(hz-r);
      for(let j=0;j<3;j++){
        const t=a+j*Math.PI/4;
        points.push([x,cy+r*Math.cos(t),cz+r*Math.sin(t)]);
      }
    }
    return points;
  }
  // Chaque composante est un solide fermé. Les normales des flancs sont
  // pondérées par angle, les deux faces planes gardent leur pli optique.
  function volume(obj,x0,x1,y,h,w,r,b,loin){
    const rings=loin?[[x0,0],[x1,0]]:[[x0,b],[x0+b,0],[x1-b,0],[x1,b]];
    const pts=rings.flatMap(([x,d])=>contour(x,y,h-2*d,w-2*d,r-d,loin));
    const n=loin?4:12,last=(rings.length-1)*n;
    const centre=[(x0+x1)/2,y,0], normals=pts.map(()=>[0,0,0]), sides=[];
    function orient(a,b,c){
      let f=cross(sub(pts[b],pts[a]),sub(pts[c],pts[a]));
      if(dot(f,sub(pts[a],centre))<0){[b,c]=[c,b];f=f.map(v=>-v);}
      return {ids:[a,b,c],normal:unit(f)};
    }
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      for(const f of [orient(a,b,c),orient(a,c,d)]){
        sides.push(f);
        for(let j=0;j<3;j++){
          const ids=f.ids,idx=ids[j],u=sub(pts[ids[(j+1)%3]],pts[idx]),v=sub(pts[ids[(j+2)%3]],pts[idx]);
          const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
          for(let q=0;q<3;q++)normals[idx][q]+=f.normal[q]*angle;
        }
      }
    }
    const smooth=normals.map(unit);
    for(const f of sides){const [a,b,c]=f.ids;obj.tri.push([pts[a],pts[b],pts[c],loin?f.normal:smooth[a],loin?f.normal:smooth[b],loin?f.normal:smooth[c]]);}
    for(const start of [0,last])for(let i=1;i<n-1;i++){
      const f=orient(start,start+i,start+i+1),[a,b,c]=f.ids;
      obj.tri.push([pts[a],pts[b],pts[c],f.normal,f.normal,f.normal]);
    }
  }
  const finie=(v,d)=>typeof v==='number'&&Number.isFinite(v)?v:d;
  // Puissance normalisée [0,1] et temps absolu en secondes. Pas d'horloge
  // interne : un moteur peut actualiser uniquement les couleurs en place.
  function actualiser(pieces,options){
    const o=options&&typeof options==='object'?options:{};
    const puissance=clamp(finie(o.puissance,.94),0,1),temps=finie(o.temps,0);
    const pulse=.70+.30*Math.cos(2*Math.PI*2*(temps% .5));
    for(let i=0;i<pieces.length;i++){
      const part=pieces[i],nom=part.nom;
      if(!nom.startsWith('poste-power-bar-segment-'))continue;
      const j=nom.charCodeAt(24)-48,f=clamp(10*puissance-j,0,1),rouge=j===9;
      const c=part.couleur,brillance=rouge?f*pulse:f;
      c[0]=(rouge?.042:.020)+(rouge?.938:.890)*brillance;
      c[1]=(rouge?.004:.010)+(rouge?.020:.340)*brillance;
      c[2]=(rouge?.004:.004)+(rouge?.004:.014)*brillance;
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.016,souplesse:0,rayon:.041,raccord:0},actualiser,
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const coque=p('coque');pieces.push(coque);volume(coque,-.0032,-.0005,.04,.08,.012,.0013,.00024,loin);
      const cadre=p('cadre');if(loin){cadre.mat=17;cadre.couleur=[.027,.031,.036];}pieces.push(cadre);volume(cadre,-.0005,.00065,.04,.0788,.0114,.0011,.00015,loin);
      if(!loin){const fond=p('fond');pieces.push(fond);volume(fond,.00065,.00125,.04,.0768,.0100,.00085,.00013,false);}
      for(let j=0;j<10;j++){
        const [mat,couleur]=palette[j===9?'rouge':'ambre'],seg=piece('segment-'+j,mat,couleur);
        pieces.push(seg);volume(seg,loin?.00065:.00125,.00265,.0067+.0074*j,.0062,.0088,.00065,.00027,loin);
      }
      return actualiser(pieces,o);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
