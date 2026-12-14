(function(B){'use strict';B.poste=B.poste||{};
  // Pédalier de course au plancher. x avant, y haut, z droite, mètres.
  const NOM='pedalier-reglable', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const I=a=>a, X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
  function seed(g){if(Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function bruit(g){let h=Math.imul(g^0xa511e9b3,0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/4294967296;}
  function triangle(p,a,b,c,n,ns){
    const f=cross(sub(b,a),sub(c,a));
    if(dot(f,n)<0){[b,c]=[c,b];if(ns)ns=[ns[0],ns[2],ns[1]];}
    const normals=ns||[unit(n),unit(n),unit(n)];
    p.tri.push([a,b,c,...normals]);
  }
  function quad(p,a,b,c,d,n,ns){
    triangle(p,a,b,c,n,ns&&[ns[0],ns[1],ns[2]]);
    triangle(p,a,c,d,n,ns&&[ns[0],ns[2],ns[3]]);
  }
  function boite(p,a,b,T=I,R=I){
    const v=[];for(let i=0;i<8;i++)v.push(T(a.map((x,j)=>i&(1<<j)?b[j]:x)));
    for(const [ids,n] of [[[0,2,6,4],mul(X,-1)],[[1,5,7,3],X],[[0,4,5,1],mul(Y,-1)],[[2,3,7,6],Y],[[0,1,3,2],mul(Z,-1)],[[4,6,7,5],Z]])quad(p,...ids.map(i=>v[i]),R(n));
  }
  // Cylindres fermés, flanc lissé, assises à arête franche.
  function cyl(p,a,b,r,n,facette=false){
    const w=unit(sub(b,a)), u=unit(cross(w,Math.abs(w[1])<.9?Y:X)), v=cross(w,u);
    const A=[],C=[],N=[];
    for(let i=0;i<n;i++){const t=TAU*i/n,k=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));N.push(k);A.push(add(a,mul(k,r)));C.push(add(b,mul(k,r)));}
    for(let i=0;i<n;i++){const j=(i+1)%n,q=unit(add(N[i],N[j]));quad(p,A[i],A[j],C[j],C[i],q,facette?null:[N[i],N[j],N[j],N[i]]);}
    for(let i=1;i<n-1;i++){triangle(p,A[0],A[i],A[i+1],mul(w,-1));triangle(p,C[0],C[i],C[i+1],w);}
  }
  // Une cellule annulaire par perçage : aucune face ne recouvre le trou.
  // Les cellules partagent les arêtes du plateau ; seuls les bords externes
  // reçoivent une paroi. Chanfrein frontal et alésage ont leurs propres normales.
  function plaque(p,T,R,w,h,cy,rows,cols,loin){
    const ys=Array.from({length:rows+1},(_,i)=>cy-h/2+h*i/rows);
    const zs=Array.from({length:cols+1},(_,i)=>-w/2+w*i/cols);
    const xf=-.021, xb=-.015, xm=xf+.0012;
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const y0=ys[i],y1=ys[i+1],z0=zs[j],z1=zs[j+1],y=(y0+y1)/2,z=(z0+z1)/2;
      const n=loin?4:8, r=Math.min(y1-y0,z1-z0)*(loin?.25:.33);
      const outline=loin?[[y1,z1],[y0,z1],[y0,z0],[y1,z0]]:[[y1,z],[y1,z1],[y,z1],[y0,z1],[y0,z],[y0,z0],[y,z0],[y1,z0]];
      const f=[],b=[],a=[],m=[],c=[],rad=[];
      for(let k=0;k<n;k++){
        const t=TAU*k/n+(loin?Math.PI/4:0), dy=Math.cos(t),dz=Math.sin(t),s=loin?1.13:1;
        f.push(T([xf,...outline[k]]));b.push(T([xb,...outline[k]]));
        a.push(T([xf,y+dy*r*s,z+dz*r*s]));m.push(T([loin?xf:xm,y+dy*r*(loin?s:.79),z+dz*r*(loin?s:.79)]));c.push(T([xb,y+dy*r*(loin?s:.79),z+dz*r*(loin?s:.79)]));rad.push([0,-dy,-dz]);
      }
      for(let k=0;k<n;k++){
        const l=(k+1)%n, normal=unit(add(rad[k],rad[l])), guide=R(normal);
        quad(p,f[k],f[l],a[l],a[k],R(mul(X,-1)));quad(p,b[k],c[k],c[l],b[l],R(X));
        if(!loin){const cn=k=>R(unit(add(mul(X,-.8),rad[k])));quad(p,a[k],a[l],m[l],m[k],R(unit(add(mul(X,-.8),normal))),[cn(k),cn(l),cn(l),cn(k)]);}
        quad(p,m[k],m[l],c[l],c[k],guide,loin?null:[R(rad[k]),R(rad[l]),R(rad[l]),R(rad[k])]);
        const [u,v]=outline[k],[uu,vv]=outline[l];
        let ext=null;
        if(u===y1&&uu===y1&&i===rows-1)ext=Y;
        if(u===y0&&uu===y0&&i===0)ext=mul(Y,-1);
        if(v===z1&&vv===z1&&j===cols-1)ext=Z;
        if(v===z0&&vv===z0&&j===0)ext=mul(Z,-1);
        if(ext)quad(p,f[k],b[k],b[l],f[l],R(ext));
      }
    }
  }
  const pedales=[['embrayage',-.118,.080,.116,.195,12],['frein',0,.088,.104,.188,8],['accelerateur',.118,.060,.166,.183,16]];
  function angle(o,nom,i,d){const a=o.angles, v=Array.isArray(a)?a[i]:a&&a[nom];return (Number.isFinite(v)?Math.max(-8,Math.min(35,v)):d)*Math.PI/180;}
  B.poste[NOM]={placement:{recul:[0,0],pas:.42,souplesse:0,rayon:.27,raccord:0},
    // angles : degrés depuis la verticale, positifs vers l'avant ; chaque
    // pédale pivote autour de son axe et la tige suit sa propre articulation.
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const nuance=.97+.06*bruit(seed(o.graine));
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.map(v=>v*nuance),groupe:NOM};pieces.push(p);return p;};
      const base=piece('socle',17,[.035,.039,.043]);
      boite(base,[-.16,0,-.179],[.18,.009,.179]);
      const bras=piece('bras',17,[.12,.13,.14]), tiges=piece('tiges-inox',1.25,[.54,.56,.58]);
      const axes=loin?null:piece('axes-inox',1.25,[.43,.46,.49]);
      const supports=loin?null:piece('supports',1.125,[.28,.30,.32]);
      const manchons=loin?null:piece('manchons',1.125,[.36,.38,.40]);
      const ecrous=loin?null:piece('ecrous',1.25,[.51,.53,.55]);
      if(!loin){for(const z of [-.168,.168])boite(base,[-.147,.009,z-.008],[.167,.022,z+.008]);}
      pedales.forEach(([nom,z,w,h,cy,d],i)=>{
        const a=angle(o,nom,i,d), c=Math.cos(a),s=Math.sin(a),pivot=[-.105,.044,z];
        const R=([x,y,z])=>[x*c+y*s,-x*s+y*c,z],T=q=>add(pivot,R(q));
        const p=piece(nom+'-plateau',1.125,[.57,.60,.63]);
        plaque(p,T,R,w,h,cy,loin?1:i===2?4:2,loin?1:i===2?1:2,loin);
        // Accélérateur : bras excentré pour ne pas boucher la colonne de trous.
        const k=i===2?.020:0;
        boite(bras,[-.015,-.012,k-.008],[.013,cy+h*.35,k+.008],T,R);
        const A=[.151,.054,z+k], C=T([.012,.108,k]);
        cyl(tiges,A,C,.006,loin?4:8);
        if(!loin){
          for(const d of [-1,1]){const zz=z+k+d*.018;boite(supports,[-.124,.009,zz-.004],[-.086,.055,zz+.004]);}
          boite(supports,[.139,.009,z+k-.013],[.163,.057,z+k+.013]);
          cyl(axes,[-.105,.044,z+k-.025],[-.105,.044,z+k+.025],.010,8);
          cyl(manchons,mix(A,C,.06),mix(A,C,.48),.011,6,true);
          cyl(ecrous,mix(A,C,.53),mix(A,C,.61),.012,6,true);
          cyl(ecrous,T([-.023,cy,k]),T([-.021,cy,k]),.0048,6,true);
        }
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
