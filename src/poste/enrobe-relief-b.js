(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='enrobe-relief-b', TAU=2*Math.PI;
  const palette={liant:[7,[.075,.062,.055]],fissures:[7,[.025,.021,.018]],
    basalte:[23,[.092,.087,.080]],silex:[23,[.155,.137,.116]],
    gris:[23,[.118,.110,.101]],brun:[23,[.105,.086,.068]],
    lie:[23,[.062,.054,.047]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const l=Math.hypot(...a);return l?a.map(v=>v/l):[0,1,0];};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 384;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function normal(p,f){return cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));}
  // Les normales de surface ne sont jamais mélangées avec celles du fond.
  function mesh(piece,p,faces,fixe){
    const n=p.map(()=>[0,0,0]), fn=faces.map(f=>unit(normal(p,f)));
    faces.forEach((f,i)=>{for(let k=0;k<3;k++){
      const a=f[k],u=sub(p[f[(k+1)%3]],p[a]),v=sub(p[f[(k+2)%3]],p[a]);
      const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
      for(let j=0;j<3;j++)n[a][j]+=w*fn[i][j];
    }});
    const ns=n.map((v,i)=>fixe&&fixe(i)?[0,1,0]:unit(v));
    faces.forEach((f,i)=>piece.tri.push([...f.map(j=>p[j]),...f.map(j=>dot(ns[j],fn[i])>1e-5?ns[j]:fn[i])]));
  }
  function plat(piece,a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));piece.tri.push([a,b,c,n,n,n]);}
  // Petit volume convexe, enfoncé dans le liant, jamais un billboard.
  function grain(piece,x,y,z,d,r,loin){
    const forme=loin?0:r(), sides=forme<.65?3:4, az=r()*TAU, stretch=.64+.36*r();
    const p=[],f=[], fond=[], h=.0009+.0020*r();
    for(let i=0;i<sides;i++){
      const a=TAU*(i+.22*(r()-.5))/sides, q=d*.5*(.80+.20*r());
      const u=q*Math.cos(a),v=q*Math.sin(a)*stretch;
      p.push([x+u*Math.cos(az)-v*Math.sin(az),y-.00065,z+u*Math.sin(az)+v*Math.cos(az)]);
    }
    let diam=0;
    for(const a of p)for(const b of p)diam=Math.max(diam,Math.hypot(a[0]-b[0],a[2]-b[2]));
    for(const a of p){a[0]=x+(a[0]-x)*d/diam;a[2]=z+(a[2]-z)*d/diam;}
    for(let i=1;i<sides-1;i++)fond.push([0,i,i+1]);
    if(forme>.86){
      // Eclat à arête supérieure décentrée : deux sommets au lieu d'une pointe.
      const a=p[0],b=p[2];
      p.push([mix(x,a[0],.28),y+h,mix(z,a[2],.28)],
        [mix(x,b[0],.29),y+h*(.68+.25*r()),mix(z,b[2],.29)]);
      f.push([0,4,1],[1,4,5],[1,5,2],[2,5,3],[3,5,4],[3,4,0]);
    }else{
      p.push([x+d*.26*(r()-.5),y+h,z+d*.26*(r()-.5)]);
      for(let i=0;i<sides;i++)f.push([i,sides,(i+1)%sides]);
    }
    mesh(piece,p,f);
    for(const t of fond)plat(piece,...t.map(i=>p[i]));
  }
  const placement={recul:[0,0],pas:2,souplesse:0,rayon:Math.SQRT2,raccord:2};
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const r=rng(s^0x6751c32d), rP=rng(s^0xc88fd23a), rG=rng(s^0x7e1a98b3);
    const pieces=[],parNom=Object.create(null);
    function piece(k){if(!parNom[k]){const [mat,couleur]=palette[k];parNom[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[k]);}return parNom[k];}
    const liant=piece('liant'), nx=loin?10:40, repart=loin?[2,2,2]:[4,3,4];
    const phase=r()*TAU, phase2=r()*TAU, decal=.11*(r()-.5);
    const pits=Array.from({length:9},()=>[-.81+1.62*rP(),-.81+1.62*rP(),.037+.095*rP(),.0012+.0026*rP()]);
    function hauteur(x,z,jitter){
      const bord=smooth((1-Math.max(Math.abs(x),Math.abs(z)))/.075);
      let h=.0009*Math.sin(x*11+z*8+phase)+.00065*Math.sin(x*23-z*17+phase2)+jitter;
      for(const [a,b,rad,prof] of pits){const q=((x-a)**2+(z-b)**2)/(rad*rad);if(q<1)h-=prof*(1-q)**2;}
      return .014+bord*h;
    }
    const rows=[],p=[],faces=[[],[],[]],gouttieres=[[],[]];
    // Deux lézardes non parallèles, noyées avant le périmètre de raccord.
    const bornes=[[-.86+.09*r(),.53+.12*r()],[-.28+.17*r(),.80+.08*r()]];
    for(let i=0;i<=nx;i++){
      const x=i===0?-1:i===nx?1:-1+2*(i+.57*(r()-.5))/nx;
      const row=[], fiss=[];
      for(let k=0;k<2;k++){
        const [debut,fin]=bornes[k];
        const env=smooth((x-debut)/.14)*smooth((fin-x)/.14);
        let z=(k===0?-.37+.21*x+.034*Math.sin(x*13+phase)+.014*Math.sin(x*47+phase2)+decal:
          .32-.36*x+.05*Math.sin(x*9+phase2)+.011*Math.sin(x*53+phase)-decal)+.023*(r()-.5);
        if(k===1)z=Math.max(z,fiss[0].z+.075);
        const w=.00035+env*(.0007+.00155*r());
        fiss.push({z,w,depth:env*(.0024+.0011*r()),env});
      }
      const point=(z,h)=>{const j=p.length;p.push([x,h===undefined?hauteur(x,z,.00075*(r()-.5)):h,z]);row.push(j);return j;};
      const region=(a,b,n)=>{for(let j=1;j<n;j++)point(mix(a,b,(j+.62*(r()-.5))/n));};
      point(-1);let gauche=-1;
      fiss.forEach((f,k)=>{
        const {z,w,depth,env}=f;
        region(gauche,z-w,repart[k]);
        const h=hauteur(x,z,.00045*(r()-.5));
        const a=point(z-w,h), b=point(z-w*.37,h-depth), c=point(z+w*.37,h-depth),d=point(z+w,h);
        gouttieres[k].push({x,env,a,b,c,d});
        gauche=z+w;
      });
      region(gauche,1,repart[2]);point(1);rows.push(row);
    }
    const nz=rows[0].length-1, diagonales=[];
    for(let i=0;i<nx;i++){
      const flags=[];
      for(let j=0;j<nz;j++){
        const a=rows[i][j],b=rows[i][j+1],c=rows[i+1][j],d=rows[i+1][j+1];
        const flip=r()<.5;flags.push(flip);
        const col1=repart[0],col2=repart[0]+3+repart[1];
        const k=j-col1>=0&&j-col1<3?j-col1:j-col2>=0&&j-col2<3?j-col2:-1;
        const ff=faces[k===0||k===2?1:k===1?2:0];
        if(flip)ff.push([a,b,d],[a,d,c]);else ff.push([a,b,c],[b,d,c]);
      }
      diagonales.push(flags);
    }
    const creux=[], fondCreux=[], dehors=[], rC=rng(s^0x51cd8e29);
    // Petits cratères d'arrachement : lèvres coplanaires, fonds sous la surface.
    for(const f of faces[0]){
      const a=p[f[0]],b=p[f[1]],c=p[f[2]], d=Math.max(Math.hypot(...sub(a,b)),Math.hypot(...sub(b,c)),Math.hypot(...sub(c,a)));
      if(creux.length>=(loin?3:20)||rC()>(loin?.045:.032)||d<.035||Math.hypot(...normal(p,f))<.001){dehors.push(f);continue;}
      const w=.24+.13*rC(),v=.24+.13*rC(),q=a.map((x,j)=>x*w+b[j]*v+c[j]*(1-w-v));
      if(Math.max(Math.abs(q[0]),Math.abs(q[2]))>.94){dehors.push(f);continue;}
      const taille=(.014+.018*rC())/d;
      const ring=f.map(i=>{const idx=p.length;p.push(q.map((x,j)=>mix(x,p[i][j],taille)));return idx;});
      const centre=p.length;p.push([q[0],q[1]-(.0017+.0017*rC()),q[2]]);
      for(let j=0;j<3;j++){const k=(j+1)%3;dehors.push([f[j],f[k],ring[k]],[f[j],ring[k],ring[j]]);fondCreux.push([ring[j],ring[k],centre]);}
      creux.push([q[0],q[2],.034]);
    }
    faces[0]=dehors;faces.push(fondCreux);
    for(const ff of faces)mesh(liant,p,ff,i=>{const a=p[i];return Math.abs(a[0])===1||Math.abs(a[2])===1;});
    // Fermeture, dessous y=0, quatre arêtes supérieures rigoureusement coplanaires.
    const bord=[...rows[0],...rows.slice(1).map(a=>a[nz]),...rows[nx].slice(0,-1).reverse(),...rows.slice(1,-1).reverse().map(a=>a[0])];
    const bas=bord.map(i=>[p[i][0],0,p[i][2]]), centre=[0,0,0];
    for(let i=0;i<bord.length;i++){
      const j=(i+1)%bord.length,a=p[bord[i]],b=p[bord[j]];
      plat(liant,a,bas[i],bas[j]);plat(liant,a,bas[j],b);plat(liant,centre,bas[j],bas[i]);
    }
    // Une fine inclusion de bitume noir au fond de chaque fissure.
    const noir=piece('fissures');
    for(const g of gouttieres){
      const pp=[],ff=[];
      for(const e of g)if(e.env>.018){
        const b=p[e.b],c=p[e.c],z=(b[2]+c[2])*.5,y=(b[1]+c[1])*.5;
        pp.push([e.x,mix(b[1],c[1],.12)+.00006,mix(b[2],c[2],.12)],
          [e.x,mix(b[1],c[1],.88)+.00006,mix(b[2],c[2],.88)],[e.x,y-.00038,z]);
      }
      if(pp.length<6)continue;
      const k=pp.length-3;ff.push([0,2,1],[k,k+1,k+2]);
      for(let i=0;i<k;i+=3)for(let a=0;a<3;a++){
        const b=(a+1)%3;ff.push([i+a,i+b,i+b+3],[i+a,i+b+3,i+a+3]);
      }
      // Orientation du prisme suivant x positif (section dans le plan yz).
      mesh(noir,pp,ff);
    }
    // Interpolation barycentrique de la surface réellement triangulée.
    function sol(x,z){
      let i=0;while(i<nx-1&&p[rows[i+1][0]][0]<x)i++;
      const a=rows[i],b=rows[i+1],t=(x-p[a[0]][0])/(p[b[0]][0]-p[a[0]][0]);
      const zz=j=>mix(p[a[j]][2],p[b[j]][2],t);
      let j=0;while(j<nz-1&&zz(j+1)<z)j++;
      const aa=p[a[j]],bb=p[a[j+1]],cc=p[b[j]],dd=p[b[j+1]];
      const flip=diagonales[i][j],zd=flip?mix(aa[2],dd[2],t):mix(bb[2],cc[2],t);
      const yd=flip?mix(aa[1],dd[1],t):mix(bb[1],cc[1],t);
      const z0=zz(j),z1=zz(j+1),y0=mix(aa[1],cc[1],t),y1=mix(bb[1],dd[1],t);
      return z<zd?mix(y0,yd,(z-z0)/Math.max(1e-10,zd-z0)):mix(yd,y1,(z-zd)/Math.max(1e-10,z1-zd));
    }
    const teintes=['basalte','basalte','gris','gris','silex','brun','lie'];
    // Rejet spatial léger : groupes de gravillons et zones de liant plus lisse.
    const centres=[], nb=loin?55:760;
    const rA=rng(s^0x91ce7b42), amas=Array.from({length:18},()=>[1.84*(rA()-.5),1.84*(rA()-.5),.05+.19*rA()]);
    let total=pieces.reduce((s,p)=>s+p.tri.length,0);
    for(let i=0;i<nb;i++){
      let x,z;for(let essai=0;essai<24;essai++){
        x=1.96*(rG()-.5);z=1.96*(rG()-.5);
        const dens=.52+.19*Math.sin(x*9+z*13+phase)*Math.cos(z*11-x*5+phase2)+
          .31*(amas.some(a=>Math.hypot(x-a[0],z-a[1])<a[2])?1:0);
        if(rG()<dens&&centres.every(c=>(x-c[0])**2+(z-c[1])**2>.010**2))break;
      }
      const y=sol(x,z);
      // Eviter les fissures et les cratères : les reliefs ne masquent pas leurs fonds.
      if(y<hauteur(x,z,0)-.0018||creux.some(c=>Math.hypot(x-c[0],z-c[1])<c[2]))continue;
      if(gouttieres.some(g=>{
        let i=0;while(i<g.length-2&&g[i+1].x<x)i++;
        const a=g[i],b=g[i+1],t=(x-a.x)/(b.x-a.x);
        return mix(a.env,b.env,t)>.025&&Math.abs(z-mix((p[a.b][2]+p[a.c][2])*.5,(p[b.b][2]+p[b.c][2])*.5,t))<.010;
      }))continue;
      centres.push([x,z]);
      const d=.008+.006*rG();
      if(total+(loin?4:8)>(loin?700:5000))break;
      const roche=piece(teintes[Math.floor(rG()*teintes.length)]), avant=roche.tri.length;
      grain(roche,x,y,z,d,rng(s^Math.imul(i+1,0x9e3779b1)),loin);
      total+=roche.tri.length-avant;
    }
    return pieces;
  }
  B.poste[NOM]={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
