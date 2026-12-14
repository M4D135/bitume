(function(B){'use strict';B.poste=B.poste||{};
  // Durite flexible sans marque : longueur développée de 500 mm hors raccords.
  // Les spirales de protection sont concentrées aux deux zones de flexion.
  const TAU=2*Math.PI, R=.00435, H=.01/Math.sqrt(3), L=.5;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 199;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux ordonnés : produit vectoriel des deux axes locaux = tangente.
  // Les bouchons et arêtes d'écrou restent francs ; le flexible est lissé.
  function sweep(piece,rings,soft,micro){
    const n=rings[0].length,m=rings.length,pts=rings.flat(),norm=pts.map(()=>[0,0,0]),faces=[];
    function side(a,b,c){const f=cross(sub(pts[b],pts[a]),sub(pts[c],pts[a]));faces.push([a,b,c,unit(f)]);for(const i of [a,b,c])norm[i]=add(norm[i],f);}
    for(let k=0;k<m-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      if((j+k)%2){side(a,b,d);side(b,c,d);}else{side(a,b,c);side(a,c,d);}
    }
    const ns=norm.map((v,i)=>micro?micro(unit(v),i):unit(v));
    for(const [a,b,c,f] of faces)piece.tri.push([pts[a],pts[b],pts[c],...(soft?[a,b,c].map(i=>dot(ns[i],f)>0.05?ns[i]:f):[f,f,f])]);
    function cap(a,b,c){const f=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));piece.tri.push([pts[a],pts[b],pts[c],f,f,f]);}
    for(let j=1;j<n-1;j++){cap(0,j+1,j);const a=(m-1)*n;cap(a,a+j,a+j+1);}
  }
  B.poste['tuyau-frein']={
    placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const k=(.9+.35*r())/L,phase=r()*TAU,pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-tuyau-frein-'+nom,tri:[],mat,couleur,groupe:'tuyau-frein'};pieces.push(p);return p;};
      const tangent=s=>{const a=k*(s-L/2);return [Math.cos(a),0,-Math.sin(a)];};
      const centre=s=>{
        const t=Math.max(0,Math.min(L,s)),a=k*(t-L/2);
        return add([Math.sin(a)/k,H,(Math.cos(a)-Math.cos(k*L/2))/k],mul(tangent(t),s-t));
      };
      const up=[0,1,0],radial=(s,a)=>add(mul(up,Math.cos(a)),mul(cross(tangent(s),up),Math.sin(a)));
      const point=(s,a,rayon)=>add(centre(s),mul(radial(s,a),rayon));
      const metal=piece('tresse-inox',1.125,[.37,.39,.40]);
      const anneaux=[],n=loin?4:6,m=loin?5:24;
      for(let i=0;i<m;i++){
        const s=L*i/(m-1),tour=[];
        for(let j=0;j<n;j++){
          const a=j*TAU/n+(loin||i===0||i===m-1?0:(i%2?.15:-.15));
          // Microrelief alterné : reflets obliques plutôt que cylindres lisses.
          const relief=loin||i===0||i===m-1?0:.00032*Math.cos(i*Math.PI/2+j*Math.PI+phase);
          const decalage=loin||i===0||i===m-1?0:.0014*Math.sin(a+i*Math.PI/2);
          tour.push(point(s+decalage,a,R+relief));
        }anneaux.push(tour);
      }sweep(metal,anneaux,true,loin?null:(v,id)=>{
        const i=Math.floor(id/n),j=id%n,w=tangent(L*i/(m-1));
        if(i===0||i===m-1)return v;
        // Orientation alternée des microfacettes : l'éclairage révèle le chevron.
        const signe=(i+j)%2?1:-1;
        return unit(add(v,add(mul(cross(w,v),.32*signe),mul(w,.095*(j%2?1:-1)))));
      });
      const raccords=piece('raccords-hexagonaux',1.25,[.57,.58,.59]);
      // 10 mm sur plats, écrou à pans et collet serti côté flexible.
      for(const cote of [-1,1]){
        const base=cote<0?0:L;
        const profil=loin?[[-.005,H],[.018,H]]:[[-.006,.00475],[.001,H],[.015,H],[.018,.0048]];
        const p=profil.map(([s,rayon])=>[base+cote*s,rayon]).sort((a,b)=>a[0]-b[0]);
        sweep(raccords,p.map(([s,rayon])=>Array.from({length:6},(_,j)=>add(add(centre(base),mul(tangent(base),s-base)),mul(radial(base,j*TAU/6),rayon)))),false);
      }
      if(!loin){
        const spiral=piece('gaine-spiralee',1.25,[.52,.54,.55]);
        for(const debut of [.007,.469]){
          const tours=[],centres=[];
          for(let i=0;i<=15;i++){
            const s=debut+.019*i/15,a=phase+3*Math.PI*i/15;
            centres.push({p:point(s,a,.00418),u:radial(s,a)});
          }
          for(let i=0;i<centres.length;i++){
            const {p,u}=centres[i],w=unit(sub(centres[Math.min(i+1,15)].p,centres[Math.max(i-1,0)].p));
            const v=unit(cross(w,u)),a=unit(cross(v,w));
            tours.push(Array.from({length:3},(_,j)=>add(p,add(mul(a,.00069*Math.cos(j*TAU/3)),mul(v,.00056*Math.sin(j*TAU/3))))));
          }sweep(spiral,tours,true);
        }
        const huile=piece('traces-huile',7,[.17,.125,.082]);
        // Frottis polygonaux conformes aux faces réelles : épaisseur 55 µm.
        for(const s of [.09+.025*r(),.35+.025*r()]){
          const cible=centre(s);let face,score=Infinity;
          for(const t of metal.tri){
            const f=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
            if(f[1]<.55)continue;
            const milieu=mul(add(add(t[0],t[1]),t[2]),1/3),d=Math.hypot(...sub(milieu,cible));
            if(d<score){score=d;face=t;}
          }
          const f=unit(cross(sub(face[1],face[0]),sub(face[2],face[0])));
          const contours=[[.70,.17,.13],[.44,.42,.14],[.16,.66,.18],[.12,.43,.45],[.34,.24,.42],[.57,.14,.29]];
          const taille=.75+.2*r();
          const pts=contours.map(c=>c.reduce((p,v,i)=>add(p,mul(face[i],1/3+(v-1/3)*taille)),[0,0,0]));
          sweep(huile,[-.000025,.000030].map(h=>pts.map(p=>add(p,mul(f,h)))),false);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
