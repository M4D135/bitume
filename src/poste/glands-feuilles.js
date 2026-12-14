(function(B){'use strict';
  B.poste=B.poste||{};
  // Litière de chênaie, coordonnées en mètres, couleurs linéaires.
  const NOM='glands-feuilles', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 77;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces orientées explicitement. Les groupes de lissage séparent les plis
  // du sol et le recto/verso des feuilles très minces, sans ouvrir les volumes.
  function mesh(p,pv,faces){
    const ns=new Map(), normals=[], keys=[];
    for(const [a,b,c,g=0] of faces){
      const ids=[a,b,c], n=unit(cross(sub(pv[b],pv[a]),sub(pv[c],pv[a])));normals.push(n);
      keys.push(ids.map((id,j)=>{
        const k=g+':'+id, u=sub(pv[ids[(j+1)%3]],pv[id]),v=sub(pv[ids[(j+2)%3]],pv[id]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        ns.set(k,add(ns.get(k)||[0,0,0],mul(n,angle)));return k;
      }));
    }
    for(const [k,n] of ns)ns.set(k,unit(n));
    faces.forEach(([a,b,c],i)=>{const n=normals[i];p.tri.push([pv[a],pv[b],pv[c],...keys[i].map(k=>{
      const v=ns.get(k);return dot(v,n)>.001?v:n;
    })]);});
  }
  const palettes={
    printemps:[[.065,.038,.020],[.105,.056,.025],[.18,.098,.041],[.12,.071,.032],[.23,.154,.064]],
    ete:[[.085,.048,.022],[.15,.082,.030],[.23,.128,.045],[.125,.055,.022],[.31,.187,.062]],
    automne:[[.12,.068,.028],[.245,.117,.037],[.385,.216,.068],[.21,.075,.035],[.46,.292,.097]],
    hiver:[[.052,.032,.019],[.095,.055,.028],[.145,.092,.047],[.105,.046,.026],[.22,.15,.080]]
  };
  // Hauteur des extrémités indépendante de la graine : même profil pour
  // deux plaques jointives, sans mur visible. La section z est identique aux LOD.
  function sol(p,loin,r){
    const nx=loin?3:8,nz=4,v=[],f=[],h=[];
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=-1.5+3*i/nx,z=-.6+1.2*j/nz,t=1-(z/.6)**2;
      const y=.002+.020*t+(i===0||i===nx?0:Math.sin(Math.PI*i/nx))*t*(.007+.012*r());
      v.push([x,y,z]);h.push(y);
    }
    const at=(i,j)=>i*(nz+1)+j;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);f.push([a,d,c,0],[a,c,b,0]);
    }
    const b=[];for(let i=0;i<nx;i++)b.push(at(i,0));for(let j=0;j<nz;j++)b.push(at(nx,j));
    for(let i=nx;i>0;i--)b.push(at(i,nz));for(let j=nz;j>0;j--)b.push(at(0,j));
    const k=v.length;b.forEach(id=>v.push([v[id][0],0,v[id][2]]));const centre=v.length;v.push([0,0,0]);
    b.forEach((a,i)=>{const j=(i+1)%b.length;f.push([a,b[j],k+j,1+i],[a,k+j,k+i,1+i],[centre,k+i,k+j,999]);});
    mesh(p,v,f);
    return (x,z)=>{const u=clamp((x+1.5)*nx/3,0,nx),w=clamp((z+.6)*nz/1.2,0,nz),i=Math.min(nx-1,Math.floor(u)),j=Math.min(nz-1,Math.floor(w)),s=u-i,t=w-j;
      const a=h[at(i,j)],c=h[at(i+1,j+1)];return t>=s?a*(1-t)+h[at(i,j+1)]*(t-s)+c*s:a*(1-s)+h[at(i+1,j)]*(s-t)+c*t;};
  }
  // Contours lobés du chêne, alterne lobes et sinus. Les autres contours sont
  // des éclats et des feuilles ovales. Les deux faces partagent le bord recourbé.
  const contour=[[-.5,0],[-.37,.28],[-.25,.12],[-.12,.49],[.01,.22],[.19,.44],[.5,0],[.19,-.45],[.01,-.21],[-.12,-.48],[-.25,-.13],[-.37,-.29]];
  const simple=[[-.5,0],[-.29,.34],[.10,.48],[.5,0],[.08,-.47],[-.28,-.35]];
  const plie=[[-.5,0],[-.24,.42],[.25,.25],[.5,0],[.04,-.48],[-.30,-.20]];
  const eclat=[[-.5,0],[0,.5],[.5,0],[-.08,-.42]];
  function feuille(p,x,z,L,W,a,haut,forme,r,terrain,veine){
    const c=Math.cos(a),s=Math.sin(a),pts=[],f=[],n=forme.length,rayon=.5*Math.hypot(L,W);
    x=clamp(x,-1.5+rayon,1.5-rayon);z=clamp(z,-.6+rayon,.6-rayon);
    const torsion=(r()-.5)*.034,courbe=.005+.017*r();
    for(const [u,v] of forme){const dv=v*(.85+.30*r()),du=u*(.94+.06*r());const X=x+L*du*c-W*dv*s,Z=z+L*du*s+W*dv*c;
      const ond=(r()-.5)*.004+torsion*u*v*4+courbe*(Math.abs(u)*1.5+v*v);
      pts.push([X,Math.max(terrain(X,Z)+.0008,terrain(x,z)+haut+ond),Z]);}
    const y=pts.reduce((s,q)=>s+q[1],0)/n;
    pts.push([x,y+.004+L*.045,z],[x,y-.0015,z]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([n,i,j,0],[n+1,j,i,1]);}
    mesh(p,pts,f);
    if(veine){const C=add(pts[n],[0,.0013,0]),A=add(pts[0],[0,.001,0]),D=add(pts[n/2],[0,.001,0]);brindille(veine,A,C,.00065);brindille(veine,C,D,.00055);}
  }
  // Surface fermée de révolution autour d'un axe incliné. Le gland est ovale,
  // la cupule a son bourrelet et ses écailles suggérées par des rayons alternés.
  function profil(p,c,w,L,anneaux,n,r,ecaille){
    const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const pts=[add(c,mul(w,L*anneaux[0][0]))],f=[];
    for(let j=1;j<anneaux.length-1;j++){
      const [t,rad]=anneaux[j];for(let i=0;i<n;i++){
        const a=i*TAU/n,rr=rad*(1+(ecaille?.09*((i+j)%2?1:-1):.025*(r()-.5)));
        pts.push(add(add(c,mul(w,L*t)),add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));
      }
    }
    const end=pts.length,m=anneaux.length-2;pts.push(add(c,mul(w,L*anneaux[anneaux.length-1][0])));
    for(let i=0;i<n;i++){
      const j=(i+1)%n;f.push([0,1+j,1+i]);
      for(let k=0;k<m-1;k++){const a=1+k*n+i,b=1+k*n+j;f.push([a,b,b+n],[a,b+n,a+n]);}
      f.push([end,1+(m-1)*n+i,1+(m-1)*n+j]);
    }
    mesh(p,pts,f);
  }
  function brindille(p,a,b,r){
    const w=unit(sub(b,a)),u=unit(cross(w,[0,1,0])),v=cross(w,u),pts=[],f=[[0,2,1],[3,4,5]];
    for(let k=0;k<2;k++)for(let i=0;i<3;i++){const t=TAU*i/3;pts.push(add(k?b:a,add(mul(u,r*(k?.62:1)*Math.cos(t)),mul(v,r*(k?.62:1)*Math.sin(t)))));}
    for(let i=0;i<3;i++){const j=(i+1)%3;f.push([i,j,j+3],[i,j+3,i+3]);}mesh(p,pts,f);
  }
  B.poste[NOM]={placement:{recul:[.05,1.2],pas:3,souplesse:.04,rayon:Math.hypot(1.5,.6),raccord:3},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne',pal=palettes[saison];
      const pieces=[],parNom=Object.create(null),tir=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const piece=(nom,mat,couleur)=>parNom[nom]||(pieces.push(parNom[nom]={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]}),parNom[nom]);
      const terrain=sol(piece('humus',7,pal[0].map(x=>x*.56)),loin,tir(1,0));
      const feuilles=(i)=>piece('feuille-'+i,27,pal[i]);
      // Couche tassée, stratifiée et décalée, puis feuilles lobées superposées.
      const perte={printemps:5,ete:4,automne:0,hiver:8}[saison];
      for(let i=0;i<112;i++){
        if(loin&&i%4!==Math.floor(i/16)%4)continue;
        if(perte&&i%perte===perte-1)continue;
        const r=tir(2,i),x=-1.5+3*((i%16)+.04+.92*r())/16,z=-.6+1.2*(Math.floor(i/16)+.04+.92*r())/7;
        const l=.134+.105*r(),w=l*(.55+.28*r()),a=TAU*r(),teinte=Math.floor(r()*5);
        feuille(feuilles(teinte),x,z,l,w,a,.001+.004*r(),loin?eclat:i%3===0?plie:simple,r,terrain);
      }
      if(!loin)for(let i=0;i<56;i++){
        if(perte&&i%perte===perte-1)continue;
        const r=tir(3,i),x=-1.5+3*((i%14)+.04+.92*r())/14,z=-.6+1.2*(Math.floor(i/14)+.04+.92*r())/4;
        const l=.145+.065*r(),w=l*(.63+.18*r()),a=TAU*r();
        feuille(feuilles(1+Math.floor(r()*4)),x,z,l,w,a,.005+.008*r(),contour,r,terrain,i%11===0&&i<55?piece('nervures',27,[.18,.117,.051]):null);
      }
      if(!loin)for(let i=0;i<20;i++){
        const r=tir(6,i),x=-1.5+3*r(),z=-.6+1.2*r(),l=.07+.085*r();
        feuille(feuilles(Math.floor(r()*5)),x,z,l,l*(.4+.42*r()),TAU*r(),.003+.012*r(),eclat,r,terrain);
      }
      // Quelques glands persistent sous la litière hors automne ; la germination
      // réduit leur nombre au printemps. Les mêmes ancrages survivent au LOD.
      const saisonNb={printemps:5,ete:3,automne:12,hiver:8}[saison];
      const noix=piece('glands',17,saison==='ete'?[.16,.19,.055]:[.30,.145,.052]);
      const cupule=piece('cupules',26,[.115,.067,.034]);
      for(let i=0;i<(loin?Math.min(saisonNb,2):saisonNb);i++){
        const r=tir(4,i),centre=tir(7,Math.floor(i/3)),x=clamp(-1.22+2.44*centre()+.22*(r()-.5),-1.34,1.34),z=clamp(-.36+.72*centre()+.22*(r()-.5),-.46,.46),a=r()*TAU,L=.028+.015*r(),rad=L*(.29+.05*r());
        const c=[x,terrain(x,z)+rad+.006,z],w=unit([Math.cos(a),.04+.18*r(),Math.sin(a)]),n=loin?3:6;
        profil(noix,c,w,L,[[-.31,0],[-.12,rad*.96],[.27,rad*.81],[.65,0]],n,r,false);
        profil(cupule,c,w,L,[[-.56,0],[-.43,rad*.80],[-.16,rad*1.16],[-.10,0]],n,r,true);
      }
      const bois=piece('brindilles',26,[.088,.054,.030]);
      for(let i=0;i<(loin?3:16);i++){
        const r=tir(5,i),x=-1.24+2.48*r(),z=-.365+.73*r(),a=TAU*r(),l=.09+.13*r(),rad=.002+.002*r();
        const A=[x,terrain(x,z)+rad+.003,z],X=x+l*Math.cos(a),Z=z+l*Math.sin(a),C=[X,terrain(X,Z)+rad+.008,Z];
        brindille(bois,A,C,rad);
        if(!loin&&i%4===0){const Q=mul(add(A,C),.5),T=add(Q,[.038*Math.cos(a+.8),.013,.038*Math.sin(a+.8)]);brindille(bois,Q,T,rad*.58);}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
