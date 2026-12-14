(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='derive-avant-c', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function alea(g){
    let s=484;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Surfaces indexées : normale pondérée par l'angle, par volume indépendant.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const l=n.map(unit);
    for(const t of f)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>l[i])]);
  }
  // Anneaux CCW vus depuis z positif ; profil du dessous vers le dessus.
  function anneaux(piece,rings,boucle=false){
    const p=rings.flat(),n=rings[0].length,f=[];
    for(let k=0;k<rings.length-(boucle?0:1);k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%rings.length)*n+(i+1)%n,d=((k+1)%rings.length)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    if(!boucle){
      for(const k of [0,rings.length-1]){
        const c=p.length;p.push(mul(rings[k].reduce(add,[0,0,0]),1/n));
        for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;f.push(k===0?[c,b,a]:[c,a,b]);}
      }
    }
    mesh(piece,p,f);
  }
  function contour(loin){
    // Le sommet arrière est haut, le nez est court ; aucune symétrie avant/arrière.
    const v=[[-.26,0,0],[.26,0,0],[.166,.125,0],[-.205,.32,0]],p=[];
    for(let i=0;i<4;i++){
      const a=v[i],b=v[(i+3)%4],c=v[(i+1)%4],r=[.006,.010,.008,.009][i];
      const u=add(a,mul(unit(sub(b,a)),r)),w=add(a,mul(unit(sub(c,a)),r));
      const m=loin?1:5;
      for(let j=0;j<=m;j++){const t=j/m;p.push(mix(mix(u,a,t),mix(a,w,t),t));}
    }
    // Retient les cotes nominales après arrondissement des quatre angles.
    const xmin=Math.min(...p.map(a=>a[0])),xmax=Math.max(...p.map(a=>a[0]));
    const ymax=Math.max(...p.map(a=>a[1]));
    return p.map(a=>[(a[0]-xmin)*.52/(xmax-xmin)-.26,a[1]*.32/ymax,0]);
  }
  function panneau(piece,p,loin){
    const centre=mul(p.reduce(add,[0,0,0]),1/p.length);
    // Anneaux homothétiques : pas de croisement aux coins les plus serrés.
    const rentrant=p.map(a=>mul(sub(centre,a),1/.15));
    const profils=loin?[[.0026,-.006],[0,-.0034],[0,.0034],[.0026,.006]]:
      [[.0055,-.006],[.0026,-.006],[.00072,-.00525],[0,-.0034],[0,.0034],[.00072,.00525],[.0026,.006],[.0055,.006]];
    anneaux(piece,profils.map(([d,z])=>p.map((a,i)=>add(add(a,mul(rentrant[i],d)),[0,0,z]))));
  }
  function rond(piece,x,y,profils,n,angle,boucle=false){
    anneaux(piece,profils.map(([r,z,hex])=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n+angle;
      const h=hex?Math.cos(Math.PI/6)/Math.cos(((i*TAU/n+Math.PI/6)%(Math.PI/3))-Math.PI/6):1;
      return [x+r*h*Math.cos(a),y+r*h*Math.sin(a),z];
    })),boucle);
  }
  // Petit éclat lenticulaire fermé : vraie épaisseur, pas de décalcomanie.
  function eclat(piece,x,y,z,rx,ry,angle,n,pente=0){
    const p=[],f=[],c=Math.cos(angle),s=Math.sin(angle),k=Math.cos(pente),l=Math.sin(pente);
    for(let i=0;i<n;i++){
      const a=i*TAU/n,u=rx*Math.cos(a),v=ry*Math.sin(a),dy=s*u+c*v;
      p.push([x+c*u-s*v,y+k*dy,z+l*dy]);
    }
    p.push([x,y+l*.00007,z-k*.00007],[x,y-l*.00013,z+k*.00013]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([n,j,i],[n+1,i,j]);}
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.54,souplesse:0,rayon:.27,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
      const p=contour(loin);
      panneau(piece('laque-creme',16,[.72,.62,.50]),p,loin);
      const rondelle=piece('rondelles',1.125,[.32,.29,.26]);
      const vis=piece('vis',1.125,[.43,.39,.33]);
      const fond=loin?null:piece('fond-des-empreintes',7,[.050,.043,.036]);
      // Deux attaches M6 sur la semelle de l'aileron. La cavité hexagonale
      // est creusée dans la tête (et non peinte). Les rondelles sont annulaires.
      for(const [x,y] of [[-.157,.052],[.133,.043]]){
        const a=r()*TAU,n=loin?6:18;
        rond(rondelle,x,y,[[.0036,.00595],[.0078,.00595],[.0084,.00645],[.0077,.00725],[.0036,.00725]],loin?6:12,a,true);
        rond(vis,x,y,loin?[[.0049,.0065],[.0054,.0080],[.0034,.0093],[.0022,.0081,true]]:
          [[.0046,.0065],[.00545,.0075],[.00545,.0081],[.0048,.0091],[.0035,.0095],[.00255,.0095,true],[.00225,.00815,true]],n,a);
        if(fond)rond(fond,x,y,[[.00197,.00814,true],[.00205,.00818,true]],6,a);
      }
      const usure=piece('eclats-de-bord',18.125,[.32,.265,.205]);
      if(!loin){
        const depot=piece('poussiere-incrustee',7,[.125,.094,.068]);
        // Accumulation basse et impacts le long de l'arête avant fuyante.
        for(let i=0;i<29;i++){
          const t=r(),x=-.235+.455*t,y=.007+.018*r()*r();
          eclat(i%4?usure:depot,x,y,.00603,.0008+.0025*r(),.00035+.0007*r(),.30*(r()-.5),5);
        }
        for(let i=0;i<13;i++){
          const t=.13+.70*r(),x=.248-.094*t-.014*r(),y=.117*t+.004;
          eclat(i%3?depot:usure,x,y,.00603,.0005+.0014*r(),.0004+.0006*r(),r()*TAU,5);
        }
        // Des reprises de peinture sur le chanfrein inférieur lui-même.
        const cy=p.reduce((s,a)=>s+a[1],0)/p.length;
        const y0=cy*.00072/.15,y1=cy*.0026/.15,pente=Math.atan2(.00075,y1-y0);
        for(let i=0;i<9;i++){
          const x=-.22+.43*(i+r()*.65)/9,t=.35+.26*r();
          eclat(usure,x,y0+(y1-y0)*t,.00525+.00075*t,.002+.003*r(),.00018+.00012*r(),.025*(r()-.5),5,pente);
        }
        for(let i=0;i<8;i++){
          const x=-.22+.35*r(),y=.04+.07*r();
          eclat(depot,x,y,.00603,.00045+.00065*r(),.00035+.0004*r(),r()*TAU,4);
        }
        for(let i=0;i<3;i++)eclat(usure,.075+.035*i,.021+.012*r(),.00602,.003+.002*r(),.00032,.19+.1*r(),4);
      }else{
        for(let i=0;i<2;i++)eclat(usure,-.18+i*.31,.012,.00603,.008,.0012,.08*(r()-.5),4);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
