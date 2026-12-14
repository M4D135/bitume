(function(B){'use strict';B.poste=B.poste||{};
  const NOM='about-glissiere-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=t=>Math.max(0,Math.min(1,t)), smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 476;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Sommets partages, lissage angulaire limite aux faces d'un meme pli.
  function mesh(piece,p,f){
    const adj=p.map(()=>[]), normals=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,i)=>t.forEach((v,j)=>{const a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    f.forEach((t,i)=>{const n=normals[i];piece.tri.push(t.map(v=>p[v]).concat(t.map(v=>unit(adj[v].reduce((s,[j,w])=>dot(n,normals[j])>.34?add(s,mul(normals[j],w)):s,[0,0,0])))));});
  }
  // Les anneaux sont dans le sens positif autour de leur axe de progression.
  function loft(piece,rings,cap){const n=rings[0].length,p=rings.flat(),f=[];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const end=p.length-n;
    for(const [a,b,c] of cap){f.push([a,c,b],[end+a,end+b,end+c]);}mesh(piece,p,f);}
  // Profil W, en metres (y,z). Deux cretes bombees, vallee et retours arrondis.
  const profil=[[-.155,-.020],[-.151,-.042],[-.135,-.049],[-.108,-.073],[-.080,-.084],[-.054,-.070],[-.028,-.033],[0,-.018],[.028,-.033],[.054,-.070],[.080,-.084],[.108,-.073],[.135,-.049],[.151,-.042],[.155,-.020]];
  const palette={acier:[1.125,[.34,.29,.25]],chant:[1.125,[.255,.238,.215]],poteaux:[1.125,[.205,.195,.179]],boulons:[1.125,[.45,.42,.37]],salissure:[18.125,[.19,.168,.143]],support:[7.375,[.048,.045,.039]],reflecteur:[17,[.55,.29,.065]]};
  // Profil epais (6 mm), bouchons triangules par bandes, pas de fan concave.
  function rail(piece,haut,loin,phase){
    const fin=haut?2:.38, debut=-2;
    const ts=loin?(haut?[0,.25,.5,.75,.93,1]:[0,.38,.72,.92,1]):haut?[0,.08,.16,.24,.32,.4,.48,.56,.64,.72,.78,.84,.9,.95,.98,1]:[0,.14,.28,.42,.56,.7,.8,.9,.96,1];
    const pr=loin?profil.filter((_,i)=>[0,2,4,7,10,12,14].includes(i)):profil;
    const N=pr.length, rings=[];
    const hauteur=haut?.665:.267;
    function ring(t){const x=debut+(fin-debut)*t;
      const pli=smooth((t-.68)/.32)*1.43;
      const largeur=1-.48*smooth((t-.88)/.12);
      const dent=.0045*Math.sin(Math.PI*t)*Math.sin(11*t+phase);
      const face=pr.map(([y,z])=>[y*largeur,z+dent*(1+.4*Math.cos(y*35))]);
      const section=face.concat(face.slice().reverse().map(([y,z])=>[y,z+.006]));
      const trans=section.map(([y,z])=>[y*Math.cos(pli)-z*Math.sin(pli),y*Math.sin(pli)+z*Math.cos(pli)]);
      const min=Math.min(...trans.map(v=>v[0]));
      const sol=hauteur*(1-smooth(t));
      return trans.map(([y,z],i)=>[x-.072*smooth((t-.94)/.06)*Math.pow(Math.abs(section[i][0])/(.155*largeur),2),sol+y-min,z+(haut?0:.012)]);
    }
    for(const t of ts)rings.push(ring(t));
    const caps=[];for(let j=0;j<N-1;j++){let a=j,b=j+1,c=2*N-2-j,d=2*N-1-j;caps.push([a,b,c],[a,c,d]);}
    // Le contour avant monte en y, le retour descend : normale +x.
    loft(piece,rings,caps);
    return {rings,N,fin,at(t,j){t=clamp(t);let i=0;while(i<ts.length-2&&t>ts[i+1])i++;return mix(rings[i][j],rings[i+1][j],(t-ts[i])/(ts[i+1]-ts[i]));}};
  }
  // Boite chanfreinee en XY, extrudee en z (vers +z).
  function plaque(piece,c,w,h,d,b,loin,pente=0){
    const x=w/2,y=h/2,k=Math.min(b,x*.45,y*.45);
    const q=loin?[[-x,-y],[x,-y],[x,y],[-x,y]]:[[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k],[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k]];
    const stages=!loin&&piece.nom.endsWith('-reflecteur')?[[-d/2,.87],[-d/2+.001,1],[d/2-.001,1],[d/2,.94]]:[[-d/2,1],[d/2,1]];
    const rings=stages.map(([z,s])=>q.map(([a,b])=>add(c,[a*s,(b+a*pente)*s,z]))),cap=[];
    for(let i=1;i<q.length-1;i++)cap.push([0,i,i+1]);loft(piece,rings,cap);
  }
  // Tete bombee de boulon, axe +z; trois anneaux pour les reflets.
  function boulon(piece,c,r,loin){const n=loin?4:8, rings=[];
    const stages=loin?[[-.009,.8],[.001,1]]:[[-.013,.55],[-.010,.89],[-.004,1],[.002,1]];
    for(const [z,s] of stages)rings.push(Array.from({length:n},(_,i)=>{const a=i*TAU/n;return add(c,[r*s*Math.cos(a),r*s*Math.sin(a),z]);}));
    const cap=[];for(let i=1;i<n-1;i++)cap.push([0,i,i+1]);loft(piece,rings,cap);
  }
  B.poste[NOM]={placement:{recul:[.55,1.2],pas:4,souplesse:0,rayon:2.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const pieces=[],table=Object.create(null),piece=k=>{if(!table[k]){const [mat,couleur]=palette[k];table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[k]);}return table[k];};
    const a=rail(piece('acier'),true,loin,r()*TAU),b=rail(piece('acier'),false,loin,r()*TAU);
    // Poteaux H derriere les lisses ; les pieds sont exactement au sol.
    for(const x of (loin?[-1.55,-.38]:[-1.55,-.38,.86])){
      const t=(x+2)/4, p=a.at(t,a.N>>1),h=p[1]+.065;
      if(loin)plaque(piece('poteaux'),[x,h/2,.085],.102,h,.19,.008,true);
      else{
        for(const z of [.085,.181])plaque(piece('poteaux'),[x,h/2,z],.112,h,.012,.005,false);
        plaque(piece('poteaux'),[x,h/2,.133],.017,h,.084,.004,false);
        plaque(piece('chant'),[x,p[1],.05],.17,.102,.12,.009,false);
      }
      boulon(piece('boulons'),add(p,[0,0,.001]),.014,loin);
      if(x<b.fin-.25){const q=b.at((x+2)/(b.fin+2),b.N>>1);if(!loin)plaque(piece('chant'),[x,q[1],.047],.14,.085,.105,.008,false);boulon(piece('boulons'),add(q,[0,0,.001]),.014,loin);}
    }
    // Bande ambree sobre sur la crete haute ; cadre sombre de faible epaisseur.
    const j=loin?4:10,q=a.at(.27,j),u=a.at(.23,j),v=a.at(.31,j),pente=(v[1]-u[1])/(v[0]-u[0]);
    plaque(piece('support'),add(q,[0,0,-.004]),.205,.047,.016,.008,loin,pente);
    plaque(piece('reflecteur'),add(q,[0,0,-.015]),.187,.033,.006,.006,loin,pente);
    if(!loin){
      // Traces de zinc oxide dans les deux creux : relief ferme de quelques dixiemes de mm.
      for(const rail of [a,b])for(let i=0;i<4;i++){
        const t=.10+.14*i+.025*r(),j=i%2?7:2,dt=.014+.018*r(),h=.08+.15*r();
        const rings=[0,.47,1].map((s,k)=>{const a=rail.at(t+dt*s,j),b=rail.at(t+dt*s,j+1);
          const l=mix(a,b,.30-h*(k===1?1:.25)),u=mix(a,b,.30+h*(k===1?1:.25));
          return [add(l,[0,0,-.0012]),add(u,[0,0,-.0012]),add(u,[0,0,.0004]),add(l,[0,0,.0004])];});
        loft(piece('salissure'),rings,[[0,1,2],[0,2,3]]);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
