(function(B){'use strict';B.poste=B.poste||{};
  // Dalle carrée, joint invisible : périmètre indépendant de la graine et du LOD.
  const NOM='enrobe-relief-c', H=.012, TAU=2*Math.PI;
  const palette=[[7,[.075,.062,.055]],[7,[.028,.024,.022]],
    [23,[.100,.086,.075]],[23,[.145,.128,.110]],[23,[.052,.049,.047]],[23,[.191,.169,.145]]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const mix=(a,b,t)=>a+(b-a)*t;
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 477;}
  function rng(g){let s=g>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Lissage angulaire des sommets, pli franc au dessous ou au joint de la dalle.
  function mesh(piece,p,faces,fixe){const acc=p.map(()=>[0,0,0]), normals=[];
    for(const f of faces){const n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));normals.push(n);
      for(let j=0;j<3;j++){const i=f[j],a=sub(p[f[(j+1)%3]],p[i]),b=sub(p[f[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));for(let k=0;k<3;k++)acc[i][k]+=n[k]*w;}}
    const ns=acc.map((n,i)=>fixe&&fixe(i)||unit(n));
    faces.forEach((f,i)=>{const n=normals[i];piece.tri.push([...f.map(j=>p[j]),...f.map(j=>dot(ns[j],n)>1e-5?ns[j]:n)]);});
  }
  function orient(p,f,haut){const n=cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));return (n[1]>0)===haut?f:[f[0],f[2],f[1]];}
  B.poste[NOM]={placement:{recul:[0,0],pas:2,souplesse:0,rayon:Math.SQRT2,raccord:2},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const pieces=[],par=[];function piece(i){if(!par[i]){const [mat,couleur]=palette[i];par[i]={nom:'poste-'+NOM+'-'+['dalle','fond-fissures','granulat-gris','granulat-clair','granulat-sombre','granulat-mineral'][i],tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[i]);}return par[i];}
      const r=rng(g),phase=[r()*TAU,r()*TAU],decal=[(r()-.5)*.12,(r()-.5)*.12];
      const creux=Array.from({length:7},()=>[-.78+1.56*r(),-.78+1.56*r(),.035+.055*r(),.055+.065*r(),.0009+.0015*r()]);
      const nx=loin?10:24,parts=loin?[3,4,3]:[5,7,5],nz=parts.reduce((a,b)=>a+b,4);
      const p=[],top=[],bord=[],f=[],xrows=[],infos=[];
      function fissure(x,k){const t=(x-(k?-.68:-.84))/(k?1.36:1.55),e=t>0&&t<1?Math.pow(Math.sin(Math.PI*t),.7):0;
        const a=phase[k],z=(k?.37:-.33)+decal[k]+(k?-.14:.19)*x+.072*Math.sin((k?3.7:4.7)*x+a)+.027*Math.sin(13*x+a*2)+.012*Math.sin(37*x+a);
        return {z,w:.0015+e*(.0007+.00045*Math.sin(23*x+a)),d:e*(.0028+.0006*Math.sin(17*x+a))};}
      function fond(x,z){const e=Math.min(1,Math.max(0,(1-Math.max(Math.abs(x),Math.abs(z)))*16));
        let y=.00065*Math.sin(17*x+12*z+phase[0])+.00045*Math.sin(32*z-21*x+phase[1])+.00055*Math.sin(7*x-8*z+phase[1]);
        for(const [a,b,rx,rz,d] of creux)y-=d*Math.exp(-(((x-a)/rx)**2+((z-b)/rz)**2));
        return H+e*y;}
      for(let i=0;i<=nx;i++){const x=-1+2*i/nx,x1=fissure(x,0),x2=fissure(x,1),zs=[-1];xrows.push(x);infos.push([x1,x2]);
        function intervalle(z,n){const a=zs[zs.length-1];for(let j=1;j<=n;j++)zs.push(mix(a,z,j/n));}
        intervalle(x1.z-x1.w,parts[0]);zs.push(x1.z,x1.z+x1.w);
        intervalle(x2.z-x2.w,parts[1]);zs.push(x2.z,x2.z+x2.w);intervalle(1,parts[2]);
        for(let j=0;j<=nz;j++){const z=zs[j],d=j===parts[0]+1?x1.d:j===parts[0]+parts[1]+3?x2.d:0;
          p.push([x,fond(x,z)-d,z]);if(i===0||i===nx||j===0||j===nz)bord.push(p.length-1);}}
      const id=(i,j)=>i*(nz+1)+j;
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
        const fs=(i+j)%2?[[a,d,b],[b,d,c]]:[[a,d,c],[a,c,b]];top.push(...fs);}
      // Faces du dessous et chants, sans rabattre la normale de la surface.
      // Aux lèvres, la normale du bitume hors fissure suit son relief doux ;
      // une normale de pente est réservée aux faces réellement dans la gorge.
      const gorge=new Set([parts[0],parts[0]+1,parts[0]+parts[1]+2,parts[0]+parts[1]+3]);
      const normalesFond=p.map(([x,y,z],i)=>{if(bord.includes(i))return [0,1,0];
        const e=.0005;return unit([fond(x-e,z)-fond(x+e,z),2*e,fond(x,z-e)-fond(x,z+e)]);});
      for(const t of top){const j=Math.min(...t.map(i=>i%(nz+1))),n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
        piece(0).tri.push([...t.map(i=>p[i]),...t.map(i=>gorge.has(j)?n:normalesFond[i])]);}
      const loop=[];for(let i=0;i<nx;i++)loop.push(id(i,0));for(let j=0;j<nz;j++)loop.push(id(nx,j));
      for(let i=nx;i>0;i--)loop.push(id(i,nz));for(let j=nz;j>0;j--)loop.push(id(0,j));
      for(let i=0;i<loop.length;i++){const a=p[loop[i]],b=p[loop[(i+1)%loop.length]],c=[b[0],0,b[2]],d=[a[0],0,a[2]];
        const q=[a,b,c,d],n=unit(cross(sub(b,a),sub(c,a)));piece(0).tri.push([a,b,c,n,n,n],[a,c,d,n,n,n]);
        const bas=[0,0,0],nb=[0,-1,0];piece(0).tri.push([bas,d,c,nb,nb,nb]);}
      // Interpolation exacte sur les triangles du revêtement (pas sur un bruit indépendant).
      function altitude(x,z){const i=Math.max(0,Math.min(nx-1,Math.floor((x+1)*nx/2))),t=(x-xrows[i])/(xrows[i+1]-xrows[i]);
        for(let j=0;j<nz;j++){const a=p[id(i,j)],b=p[id(i+1,j)],c=p[id(i+1,j+1)],d=p[id(i,j+1)];
          if(z>mix(d[2],c[2],t)+1e-10)continue;
          for(const [u,v,w] of (i+j)%2?[[a,d,b],[b,d,c]]:[[a,d,c],[a,c,b]]){
            const det=(v[2]-w[2])*(u[0]-w[0])+(w[0]-v[0])*(u[2]-w[2]);
            const l=((v[2]-w[2])*(x-w[0])+(w[0]-v[0])*(z-w[2]))/det,m=((w[2]-u[2])*(x-w[0])+(u[0]-w[0])*(z-w[2]))/det;
            if(l>=-1e-7&&m>=-1e-7&&l+m<=1+1e-7)return l*u[1]+m*v[1]+(1-l-m)*w[1];}}
        return H;}
      // Deux fonds de fissure en bitume sombre, sous la lèvre, non posés sur la route.
      for(let k=0;k<2;k++){const q=[],faces=[];
        for(let i=1;i<nx;i++){const {z,w,d}=infos[i][k];if(d<.0005)continue;const x=xrows[i],y=altitude(x,z)+.00012,ww=w*.23;
          q.push([x,y-.00038,z-ww],[x,y+.00024,z-ww],[x,y+.00024,z+ww],[x,y-.00038,z+ww]);}
        const n=q.length/4;if(n<2)continue;
        for(let i=0;i<n-1;i++)for(let j=0;j<4;j++){const a=4*i+j,b=4*i+(j+1)%4;faces.push([a,a+4,b+4],[a,b+4,b]);}
        faces.push([0,1,2],[0,2,3],[4*n-4,4*n-2,4*n-3],[4*n-4,4*n-1,4*n-2]);
        mesh(piece(1),q,faces.map(f=>[f[0],f[2],f[1]]));}
      // Granulats enchâssés : anneau irrégulier, crête basse décentrée et facettes adoucies.
      const tir=rng(g^0xa3c59ac3),nb=loin?24:390,cols=loin?5:20,rows=Math.ceil(nb/cols);
      for(let i=0;i<nb;i++){let x,z;for(let essai=0;essai<20;essai++){
          x=-.985+1.97*((i%cols+(.10+.80*tir()))/cols);z=-.985+1.97*((Math.floor(i/cols)+(.10+.80*tir()))/rows);
          if([0,1].every(k=>Math.abs(z-fissure(x,k).z)>.016))break;
          if(essai===19)z=(fissure(x,0).z+fissure(x,1).z)*.5;}
        const n=loin?4:i%6===0?6:4,rad=.004+.003*tir(),az=TAU*tir(),aspect=.72+.25*tir(),h=.0014+.0019*tir(),q=[],faces=[];
        for(let j=0;j<n;j++){const a=j*TAU/n,s=j===0||j===n/2?1:.76+.22*tir(),u=rad*s*Math.cos(a),v=rad*s*aspect*Math.sin(a),xx=x+u*Math.cos(az)-v*Math.sin(az),zz=z+u*Math.sin(az)+v*Math.cos(az);
          q.push([xx,altitude(xx,zz)-.00042+.00065*tir(),zz]);}
        if(loin){q.push([x,altitude(x,z)+h,z]);for(let j=0;j<n;j++)faces.push(orient(q,[j,(j+1)%n,n],true));}
        else{for(const s of [-1,1]){const u=s*rad*(.20+.13*tir()),xx=x+u*Math.cos(az),zz=z+u*Math.sin(az);q.push([xx,altitude(xx,zz)+h*(.76+.24*tir()),zz]);}
          for(const t of (n===6?[[0,1,7],[1,2,6],[1,6,7],[2,3,6],[3,4,6],[4,5,7],[4,7,6],[5,0,7]]:[[0,1,5],[1,4,5],[1,2,4],[2,3,4],[3,5,4],[3,0,5]]))faces.push(orient(q,t,true));}
        for(let j=1;j<n-1;j++)faces.push(orient(q,[0,j,j+1],false));
        const couleur=tir();mesh(piece(couleur<.44?2:couleur<.69?3:couleur<.95?4:5),q,faces);}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
