(function(B){'use strict';B.poste=B.poste||{};
  // About de lisse galvanisée, côté chaussée vers -z ; le nez descend vers +x.
  const NOM='about-glissiere-b', P=[[-1,.020],[-.93,.012],[-.69,-.042],[-.52,-.047],[-.30,-.030],[-.13,.013],[0,.024],[.15,.016],[.32,-.024],[.50,-.047],[.70,-.043],[.92,.006],[1,.020]];
  const palette={acier:[1.125,[.34,.29,.25]],poteaux:[1.125,[.23,.205,.181]],entretoises:[1.125,[.27,.237,.207]],boulons:[1.25,[.30,.27,.24]],ancrage:[7,[.125,.105,.086]],reflet:[17,[.59,.48,.30]],patine:[18.125,[.226,.19,.154]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a));
  const lisse=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  function rng(g){let s=46;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Volumes fermés, orientation par volume signé (valable aussi pour les plis concaves).
  // Pondération angulaire et séparation des plis francs pour éviter le lissage à travers la tôle.
  function maille(piece,p,f){
    const o=p[0];let v=0;for(const [a,b,c] of f)v+=dot(sub(p[a],o),cross(sub(p[b],o),sub(p[c],o)));
    if(v<0)f=f.map(([a,b,c])=>[a,c,b]);
    const adj=p.map(()=>[]), ns=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    f.forEach((face,i)=>face.forEach((a,j)=>{const u=sub(p[face[(j+1)%3]],p[a]),w=sub(p[face[(j+2)%3]],p[a]);adj[a].push([i,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))]);}));
    f.forEach((face,i)=>{const n=ns[i], normals=face.map(a=>{let s=[0,0,0];for(const [j,w] of adj[a])if(dot(n,ns[j])>.54)s=add(s,mul(ns[j],w));return unit(s);});piece.tri.push([...face.map(a=>p[a]),...normals]);});
  }
  function bande(piece,ts,ids,point){
    const m=ids.length,k=2*m,p=[],f=[];
    for(const t of ts){for(const i of ids)p.push(point(t,i,0));for(const i of ids.slice().reverse())p.push(point(t,i,1));}
    for(let j=0;j<ts.length-1;j++)for(let i=0;i<k;i++){const a=j*k+i,b=j*k+(i+1)%k;f.push([a,b,b+k],[a,b+k,a+k]);}
    const e=(ts.length-1)*k;
    for(let i=0;i<m-1;i++){const a=i,b=i+1,c=k-2-i,d=k-1-i;f.push([a,d,c],[a,c,b],[e+a,e+c,e+d],[e+a,e+b,e+c]);}
    maille(piece,p,f);
  }
  function boite(piece,x,y,z,X,Y,Z,penche=0){
    const p=[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z],[x+penche,Y,z],[X+penche,Y,z],[X+penche,Y,Z],[x+penche,Y,Z]];
    const f=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]];maille(piece,p,f);
  }
  function boulon(piece,c,r,n,angle,ep=.011){
    const p=[],f=[],z=c[2];
    for(let j=0;j<2;j++)for(let i=0;i<n;i++){const a=angle+i*2*Math.PI/n,R=r*(j?.84:1);p.push([c[0]+R*Math.cos(a),c[1]+R*Math.sin(a),z-(j?ep:0)]);}
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);maille(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[.55,1.15],pas:4,souplesse:0,rayon:2.04,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],par=Object.create(null);
    const piece=nom=>{if(!par[nom]){const [mat,couleur]=palette[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[nom]);}return par[nom];};
    const a=(r()-.5)*.021,b=(r()-.5)*.012,c=(r()-.5)*.009, d1=.20+.22*r(),d2=.52+.16*r(), profondeur=.007+.010*r();
    const ts=loin?[0,.30,.62,.84,.88,.94,1]:[0,.045,.12,.19,.27,.34,.43,.50,.58,.65,.71,.75,.77,.80,.84,.88,.92,.94,.96,.98,1];
    const ids=loin?[0,2,4,6,8,10,12]:P.map((_,i)=>i);
    function profil(t,i,arriere=0){
      const [u,w]=P[i],nez=lisse((t-.72)/.28),fin=lisse((t-.86)/.14),e=Math.sin(Math.PI*t),s=1-.24*nez-.22*fin;
      const h=.15*s, garde=.50*(1-(.25*t+.75*lisse(t)))+b*e*e;
      const pli=.0055*Math.exp(-((t-.43)**2)/.003)-.004*Math.exp(-((t-.66)**2)/.0019);
      const y=garde+h*(1+u)+e*e*(c*(1-u*u)+pli*(.28+.72*u));
      const bosse=profondeur*Math.exp(-((t-d1)**2)/.0038)*(1-u*u)-.007*Math.exp(-((t-d2)**2)/.008)*(u+.24)*e;
      const z=w*(1-.66*nez)+a*e+.052*nez+e*(bosse+.0035*Math.exp(-((t-.57)**2)/.004)*(u+.4)*(u-.8))+arriere*.0045;
      return [-2+4*t-.155*fin*u*u,y,z];
    }
    bande(piece('acier'),ts,ids,profil);
    function surRail(t,i){let j=0;while(j<ts.length-2&&t>ts[j+1])j++;const a=profil(ts[j],i),b=profil(ts[j+1],i);return add(a,mul(sub(b,a),(t-ts[j])/(ts[j+1]-ts[j])));}
    // Trois appuis à hauteurs décroissantes, H ouverts visuellement (trois profils soudés).
    for(const [j,base] of [-1.43,-.12,1.08].entries()){
      const x=base+(r()-.5)*.065,t=(x+2)/4, p=surRail(t,6), h=p[1]+.077*(1-lisse((t-.79)/.21)), penche=(r()-.5)*.020,z=.115+(r()-.5)*.012;
      if(loin)boite(piece('poteaux'),x-.039,0,z,x+.039,h,z+.095,penche);
      else{
        boite(piece('poteaux'),x-.044,0,z,x+.044,h,z+.014,penche);
        boite(piece('poteaux'),x-.041,0,z+.079,x+.041,h-.003,z+.094,penche);
        boite(piece('poteaux'),x-.010,.002,z+.011,x+.010,h-.002,z+.082,penche);
      }
      boite(piece('entretoises'),x-.050,p[1]-.048,p[2]+.003,x+.050,p[1]+.047,z+.017,penche*.25);
      const nb=loin?1:2;
      for(let k=0;k<nb;k++){const bx=x+(k-(nb-1)/2)*.044,pt=surRail((bx+2)/4,6),angle=r()*2,rayon=.013+r()*.0015;if(!loin)boulon(piece('boulons'),[bx,pt[1],pt[2]+.001],rayon*1.35,10,angle,.004);boulon(piece('boulons'),[bx,pt[1],pt[2]-(loin?-.001:.002)],rayon,6,angle,.013);}
    }
    // Sabot discret au ras du sol ; la pointe ne constitue pas un bloc massif.
    boite(piece('ancrage'),1.73,0,.042,1.965,.025,.143,-.006);
    const tband=[.84,.88],iband=ids.filter(i=>i>=2&&i<=10);
    bande(piece('reflet'),tband,iband,(t,i,d)=>{const p=profil(t,i);p[2]-=.0025+d*.0018;return p;});
    // Petites écailles de zinc ternies, appuyées sur les triangles réels du flanc.
    if(!loin)for(let k=0;k<16;k++){
      const j=1+Math.floor(r()*14),i=[1,2,3,7,8,9][Math.floor(r()*6)],A=profil(ts[j],i),C=profil(ts[j+1],i+1),D=profil(ts[j],i+1);
      const U=sub(D,A),V=sub(C,A),n=unit(cross(U,V)),p0=.13+r()*.26,q0=.12+r()*.18;
      const p=[add(A,add(mul(U,p0),mul(V,q0))),add(A,add(mul(U,p0+.04+r()*.07),mul(V,q0+.015))),add(A,add(mul(U,p0+.015),mul(V,q0+.08+r()*.12)))];
      const q=p.map(v=>add(v,mul(n,.0009)));maille(piece('patine'),[...p,...q],[[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]]);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
