(function(B){'use strict';B.poste=B.poste||{};
  const NOM='glissiere-double-d', TAU=2*Math.PI;
  const palette={lisses:[1.125,[.34,.29,.25]],poteaux:[1.125,[.285,.25,.218]],entretoises:[1.125,[.30,.265,.23]],rondelles:[1.125,[.38,.34,.30]],boulons:[1.125,[.255,.232,.207]],poussiere:[7,[.30,.253,.212]],rayures:[1.125,[.40,.355,.31]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 567;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function tri(p,a,b,c,na,nb,nc){const n=na||normal(a,b,c);p.tri.push([a,b,c,n,nb||n,nc||n]);}
  function quad(p,a,b,c,d,ns){if(ns){tri(p,a,b,c,ns[0],ns[1],ns[2]);tri(p,a,c,d,ns[0],ns[2],ns[3]);}else{tri(p,a,b,c);tri(p,a,c,d);}}
  // Profil W, lèvres rabattues, deux crêtes côté route (z négatif).
  const PROF=[[-.160,.019],[-.151,.027],[-.137,.023],[-.113,-.008],[-.093,-.040],[-.077,-.054],[-.059,-.049],[-.028,-.006],[0,.014],[.028,-.006],[.059,-.049],[.077,-.054],[.093,-.040],[.113,-.008],[.137,.023],[.151,.027],[.160,.019]];
  function rail(p,cy,loin,r){
    const profil=loin?[0,2,4,5,8,11,12,14,16].map(i=>PROF[i]):PROF;
    const nx=loin?2:16, ny=profil.length-1, ep=.0032;
    const cx=-1.42+2.84*r(), dy=-.085+.17*r(), amp=.009+.010*r(), phase=TAU*r();
    const front=[],rear=[];
    for(let i=0;i<=nx;i++){
      const x=-2+4*i/nx, bord=i===0||i===nx?0:Math.sin(Math.PI*i/nx)**2;
      front[i]=profil.map(([y,z])=>[x,cy+y,z+bord*(amp*Math.exp(-((x-cx)**2)/.085-((y-dy)**2)/.005)+.0030*Math.sin(5*x+phase+8*y))]);
      rear[i]=front[i].map(([x,y,z])=>[x,y,z+ep]);
    }
    function ns(i,j,s){const dx=sub(front[Math.min(nx,i+1)][j],front[Math.max(0,i-1)][j]);const dy=sub(front[i][Math.min(ny,j+1)],front[i][Math.max(0,j-1)]);return unit(cross(dx,dy)).map(v=>v*s);}
    for(let i=0;i<nx;i++){
      for(let j=0;j<ny;j++){
        quad(p,front[i][j],front[i][j+1],front[i+1][j+1],front[i+1][j],[ns(i,j,-1),ns(i,j+1,-1),ns(i+1,j+1,-1),ns(i+1,j,-1)]);
        quad(p,rear[i][j],rear[i+1][j],rear[i+1][j+1],rear[i][j+1],[ns(i,j,1),ns(i+1,j,1),ns(i+1,j+1,1),ns(i,j+1,1)]);
      }
      quad(p,front[i][0],front[i+1][0],rear[i+1][0],rear[i][0]);
      quad(p,front[i][ny],rear[i][ny],rear[i+1][ny],front[i+1][ny]);
    }
    for(let j=0;j<ny;j++){
      quad(p,front[0][j],rear[0][j],rear[0][j+1],front[0][j+1]);
      quad(p,front[nx][j],front[nx][j+1],rear[nx][j+1],rear[nx][j]);
    }
    // Interpolation du triangle exact sous les taches, sans texture.
    return (x,y)=>{const u=(x+2)*nx/4,i=Math.min(nx-1,Math.max(0,Math.floor(u))),a=u-i;
      let j=0;while(j<ny-1&&y>front[i][j+1][1])j++;
      const b=(y-front[i][j][1])/(front[i][j+1][1]-front[i][j][1]);
      const A=front[i][j][2],D=front[i][j+1][2],C=front[i+1][j+1][2],B=front[i+1][j][2];
      return b>=a?A+(D-A)*b+(C-D)*a:A+(B-A)*a+(C-B)*b;};
  }
  // Extrusion d'un contour x,z antihoraire, oreilles pour les capots concaves.
  function prisme(p,contour,y0,y1){
    const n=contour.length,a=contour.map(([x,z])=>[x,y0,z]),b=contour.map(([x,z])=>[x,y1,z]);
    const orient=(i,j,k)=>{const A=contour[i],B=contour[j],C=contour[k];return(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);};
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,a[i],b[i],b[j],a[j]);}
    const ids=Array.from({length:n},(_,i)=>i);
    while(ids.length>2){let found=false;
      for(let k=0;k<ids.length;k++){const i=ids[(k+ids.length-1)%ids.length],j=ids[k],l=ids[(k+1)%ids.length];
        if(orient(i,j,l)<=1e-12||ids.some(v=>v!==i&&v!==j&&v!==l&&orient(i,j,v)>=-1e-12&&orient(j,l,v)>=-1e-12&&orient(l,i,v)>=-1e-12))continue;
        tri(p,a[i],a[j],a[l]);tri(p,b[i],b[l],b[j]);ids.splice(k,1);found=true;break;}
      if(!found)throw Error('Contour non triangulable');
    }
  }
  function box(p,x0,x1,y0,y1,z0,z1){prisme(p,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],y0,y1);}
  function poteau(p,x){const w=.066,d=.066,t=.010,s=.009,z=.157;
    prisme(p,[[-w,-d],[w,-d],[w,-d+t],[s,-d+t],[s,d-t],[w,d-t],[w,d],[-w,d],[-w,d-t],[-s,d-t],[-s,-d+t],[-w,-d+t]].map(([u,v])=>[x+u,z+v]),0,.962);}
  // Rondelle et tête hexagonale : axe z, biseau usiné côté chaussée.
  function cyl(p,x,y,z,n,rings,phase){const a=rings.map(([dz,r])=>Array.from({length:n},(_,i)=>{const t=phase+i*TAU/n;return[x+r*Math.cos(t),y+r*Math.sin(t),z+dz];}));
    for(let k=0;k<a.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,a[k][i],a[k][j],a[k+1][j],a[k+1][i]);}
    for(let i=1;i<n-1;i++){tri(p,a[0][0],a[0][i+1],a[0][i]);const t=a[a.length-1];tri(p,t[0],t[i],t[i+1]);}
  }
  function tache(p,surface,x,y,rx,ry){
    const xy=[[x-rx,y-ry*.25],[x+rx*.72,y-ry],[x+rx,y+ry*.75]];
    const a=xy.map(([x,y])=>[x,y,surface(x,y)-.0007]),b=xy.map(([x,y])=>[x,y,surface(x,y)+.0004]);
    tri(p,a[0],a[2],a[1]);tri(p,b[0],b[1],b[2]);for(let i=0;i<3;i++){const j=(i+1)%3;quad(p,a[i],a[j],b[j],b[i]);}
  }
  B.poste[NOM]={placement:{recul:[.55,1.2],pas:4,souplesse:0,rayon:2.05,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],m=Object.create(null);
    const piece=k=>{if(!m[k]){const [mat,couleur]=palette[k];m[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(m[k]);}return m[k];};
    for(const x of [-1,1])poteau(piece('poteaux'),x);
    for(const cy of [.35,.76]){
      const surface=rail(piece('lisses'),cy,loin,r);
      for(const x of [-1,1]){
        box(piece('entretoises'),x-.055,x+.055,cy-.057,cy+.057,.017,.101);
        for(const y of loin?[cy]:[cy-.022,cy+.022]){
          const z=surface(x,y),phase=r()*TAU;
          if(!loin)cyl(piece('rondelles'),x,y,z,10,[[-.004,.022],[.001,.022]],phase);
          cyl(piece('boulons'),x,y,z,6,loin?[[-.014,.016],[.001,.016]]:[[-.018,.012],[-.014,.016],[-.004,.016]],phase);
        }
      }
      if(!loin)for(const x of [-1.88,1.88]){
        // Boulons d'éclissage en retrait du plan de raccord x=±2.
        cyl(piece('boulons'),x,cy,surface(x,cy),6,[[-.017,.012],[-.013,.016],[.001,.018]],r()*TAU);
      }
      if(!loin)for(let i=0;i<18;i++){
        // Chaque éclat reste sur un seul triangle de tôle : ni scintillement ni décollage.
        const k=Math.floor(16*r()),j=1+Math.floor(14*r());
        const y0=PROF[j][0],h=PROF[j+1][0]-y0;
        const x=-2+.25*(k+.30+.13*r()),y=cy+y0+h*(.73+.08*r());
        const rx=.018+.027*r(),ry=h*(.04+.045*r());
        tache(piece(i%4===0?'rayures':'poussiere'),surface,x,y,rx,ry);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
