(function(B){'use strict';B.poste=B.poste||{};
  const NOM='portique-depart-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const frame=(a,b)=>{const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w));return [u,cross(w,u),w];};
  const palette={acier:[1.125,[.34,.29,.25]],contrevent:[1.125,[.195,.180,.159]],platines:[17,[.14,.134,.119]],beton:[23,[.22,.195,.16]],boulons:[1.25,[.39,.37,.33]],boitier:[7.375,[.035,.032,.029]],visieres:[7,[.022,.021,.020]],lentilles:[17,[.42,.022,.016]],cables:[7.25,[.041,.039,.037]],colliers:[1.125,[.26,.24,.21]],patine:[17,[.105,.075,.048]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Prismes fermés, normales plates aux arêtes de tôles et tubes carrés.
  function box(p,a,b,du,dv){const [u,v,w]=frame(a,b), pts=[];for(const c of [a,b])for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])pts.push(add(c,add(mul(u,i*du/2),mul(v,j*dv/2))));
    const quad=(i,j,k,l)=>{const n=unit(cross(sub(pts[j],pts[i]),sub(pts[k],pts[i])));p.tri.push([pts[i],pts[j],pts[k],n,n,n],[pts[i],pts[k],pts[l],n,n,n]);};
    quad(0,3,2,1);quad(4,5,6,7);for(let i=0;i<4;i++){const j=(i+1)%4;quad(i,j,j+4,i+4);}}
  // Profil de révolution fermé. Le contour suit l'extérieur puis l'intérieur.
  // Les normales angulaires sont lissées ; les ressauts du profil restent nets.
  function rev(p,a,b,profil,n,ferme=false){const [u,v,w]=frame(a,b), rings=[], dirs=[];for(let i=0;i<n;i++)dirs.push(add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));
    for(const [t,r] of profil)rings.push(dirs.map(d=>add(a,add(mul(w,t),mul(d,r)))));
    for(let k=0;k<profil.length-(ferme?0:1);k++){const l=(k+1)%profil.length,dt=profil[l][0]-profil[k][0],dr=profil[l][1]-profil[k][1];const normals=dirs.map(d=>unit(add(mul(d,dt),mul(w,-dr))));for(let i=0;i<n;i++){const j=(i+1)%n;const A=rings[k][i],C=rings[l][j],B=rings[k][j],D=rings[l][i];p.tri.push([A,B,C,normals[i],normals[j],normals[j]],[A,C,D,normals[i],normals[j],normals[i]]);}}
    if(!ferme){const end=profil.length-1;for(let i=1;i<n-1;i++){p.tri.push([rings[0][0],rings[0][i+1],rings[0][i],mul(w,-1),mul(w,-1),mul(w,-1)],[rings[end][0],rings[end][i],rings[end][i+1],w,w,w]);}}}
  function cyl(p,a,b,r,n){rev(p,a,b,[[0,r],[Math.hypot(...sub(b,a)),r]],n);}
  B.poste[NOM]={placement:{recul:[0,0],pas:250,souplesse:0,rayon:7.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;let s=seed(o.graine);
    const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
    const pieces=[],m={};const piece=k=>{if(!m[k]){const [mat,couleur]=palette[k];m[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(m[k]);}return m[k];};
    const barre=(a,b,d=.064)=>box(piece('contrevent'),a,b,d,d);
    const corde=(a,b,r=.075)=>loin?box(piece('acier'),a,b,2*r,2*r):cyl(piece('acier'),a,b,r,8);
    const X=.34,Z=6.48,Y=5.46,H=6.36,R=.29;
    for(const signe of [-1,1]){
      const z=signe*Z;
      box(piece('beton'),[0,0,z],[0,.18,z],1.04,1.04);
      box(piece('platines'),[0,.18,z],[0,.23,z],.85,.85);
      for(const x of [-X,X])for(const dz of [-R,R])corde([x,.23,z+dz],[x,H,z+dz],.066);
      const n=loin?2:5;
      for(const x of [-X,X])for(let i=0;i<n;i++){
        const y=.28+(Y-.28)*i/n, y2=.28+(Y-.28)*(i+1)/n, dir=i%2?-1:1;
        barre([x,y,z-dir*R],[x,y2,z+dir*R]);
        if(!loin)barre([x,y,z-R],[x,y,z+R],.049);
      }
      if(!loin){for(const dz of [-R,R])for(let i=0;i<n;i++){
        const y=.28+(Y-.28)*i/n,y2=.28+(Y-.28)*(i+1)/n,dir=i%2?-1:1;
        barre([-dir*X,y,z+dz],[dir*X,y2,z+dz],.054);barre([-X,y,z+dz],[X,y,z+dz],.046);
      }}
      for(const y of (loin?[.29]:[.29,Y,H]))barre([-X,y,z],[X,y,z],.075);
      if(!loin){for(const x of [-.38,.38])for(const dz of [-.38,.38])cyl(piece('boulons'),[x,.23,z+dz],[x,.275,z+dz],.035,6);
        // Équerres basses, brides de jonction et boîte électrique latérale.
        for(const y of [2.83,Y])for(const x of [-X,X])box(piece('platines'),[x-.04,y,z-R],[x+.04,y,z-R],.19,.24);
        box(piece('boitier'),[-.43,1.12,z],[-.65,1.12,z],.28,.42);
      }
    }
    const L=Z+R;
    for(const x of [-X,X])for(const y of [Y,H])corde([x,y,-L],[x,y,L],.085);
    const nb=loin?4:10;
    for(let i=0;i<nb;i++){
      const a=-L+2*L*i/nb,b=-L+2*L*(i+1)/nb,dir=i%2?-1:1;
      for(const x of [-X,X]){barre([x,dir>0?Y:H,a],[x,dir>0?H:Y,b],.067);if(!loin)barre([x,Y,a],[x,H,a],.052);}
      if(!loin)for(const y of [Y,H]){barre([-dir*X,y,a],[dir*X,y,b],.05);barre([-X,y,a],[X,y,a],.047);}
      if(!loin&&i%5===0)for(const x of [-X,X])for(const y of [Y,H]){
        box(piece('colliers'),[x,y,a-.045],[x,y,a+.045],.19,.19);
      }
    }
    for(const z of [-L,L]){for(const x of [-X,X])barre([x,Y,z],[x,H,z],.074);for(const y of [Y,H])barre([-X,y,z],[X,y,z],.074);}
    // Bloc cinq feux au centre, optiques orientées vers les voitures (-x).
    const cy=5.02;
    box(piece('boitier'),[.01,cy,0],[-.32,cy,0],3.28,.48);
    for(const z of [-1.12,1.12])box(piece('platines'),[.04,cy+.18,z],[.04,Y,z],.10,.10);
    for(let i=0;i<5;i++){
      const z=(i-2)*.62,A=[-.32,cy,z],B=[-.82,cy,z],n=loin?6:14;
      if(loin){cyl(piece('visieres'),A,[-.48,cy,z],.208,n);cyl(piece('lentilles'),[-.48,cy,z],[-.50,cy,z],.172,8);}
      else{
        // Visière annulaire véritable, ouverte devant le verre bombé.
        rev(piece('visieres'),A,B,[[.005,.211],[.026,.229],[.143,.229],[.158,.215],[.158,.187],[.026,.187]],n,true);
        rev(piece('lentilles'),A,B,[[.045,.186],[.105,.183],[.14,.148],[.151,.069]],n);
        // Anneau de fixation et petits vis métalliques autour de l'optique.
        rev(piece('colliers'),A,B,[[.005,.228],[.029,.232],[.029,.217],[.005,.217]],n,true);
        for(const dz of [-.22,.22])cyl(piece('boulons'),[-.32,cy,z+dz],[-.352,cy,z+dz],.013,6);
      }
    }
    // Faisceau sur la face arrière, descente vers le coffret : câble et attaches.
    if(loin){box(piece('cables'),[.20,Y,0],[.20,Y,Z],.035,.035);}
    else{
      const z=Z+.29, path=[[.01,cy+.16,-1.30],[.17,5.37,-1.18],[.29,5.48,-.90],[.29,5.50,0],[.29,5.50,z-.25],[.35,5.32,z],[.35,1.20,z],[-.48,1.20,z-.29]];
      for(let j=1;j<path.length;j++)cyl(piece('cables'),path[j-1],path[j],.023,6);
      for(let i=0;i<7;i++){const z=.7+i*.87;box(piece('colliers'),[.29,5.46,z],[.29,5.54,z],.07,.046);}
      // Discrètes taches de reprise de peinture sur les platines, jamais de texte.
      for(const z of [-Z,Z])for(let i=0;i<4;i++){const x=-.22+rand()*.44,y=.25+rand()*.022;box(piece('patine'),[x-.025,y,z-.43],[x+.025,y,z-.43],.012,.025);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
