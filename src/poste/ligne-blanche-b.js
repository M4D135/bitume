(function(B){'use strict';
  B.poste=B.poste||{};
  // Peinture routière usée : x longitudinal, z transversal, y en mètres.
  const NOM='ligne-blanche-b';
  const palette={peinture:[18.125,[.72,.70,.65]],
    quartz:[23,[.32,.30,.27]],silice:[23,[.55,.52,.46]],
    basalte:[23,[.12,.111,.102]],silex:[23,[.24,.22,.20]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function entier(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hasard(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales partagées à l'intérieur d'une nappe, séparées aux plis francs.
  function nappe(piece,faces){
    const sommes=new Map();
    for(const f of faces){
      const n=unit(croix(sub(f[1],f[0]),sub(f[2],f[0])));
      for(const p of f){let s=sommes.get(p);if(!s){s=[0,0,0];sommes.set(p,s);}for(let k=0;k<3;k++)s[k]+=n[k];}
    }
    for(const [p,s] of sommes)sommes.set(p,unit(s));
    for(const f of faces){
      const n=unit(croix(sub(f[1],f[0]),sub(f[2],f[0])));
      piece.tri.push([...f,...f.map(p=>{const s=sommes.get(p);return (s.reduce((a,v,i)=>a+v*n[i],0)>.05?s:n).slice();})]);
    }
  }
  const quad=(f,a,b,c,d)=>f.push([a,b,c],[a,c,d]);
  function creer(options){
    const o=options&&typeof options==='object'?options:{};
    const g=entier(o.graine), loin=o.niveau===1, N=loin?12:73;
    const r=hasard(g), rg=hasard(g^0x9e3779b9), pieces=[], index=Object.create(null);
    function piece(nom){if(!index[nom]){const [mat,couleur]=palette[nom];const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};index[nom]=p;pieces.push(p);}return index[nom];}
    const lignes=[], fonds=[], dessus=[], gauche=[], droite=[], dessous=[], bouts=[];
    const phase=r()*6.283185307, phase2=r()*6.283185307;
    const stations=[];
    if(!loin)for(let k=0;k<24;k++){
      const x=-2+4*(k+.25+.5*r())/24, e=.003+.015*r();
      stations.push(x-e,x,x+e*(.5+.6*r()));
    }
    for(let i=0;i<=N;i++){
      const bout=i===0||i===N;
      const x=bout?(i===0?-2:2):loin?-2+4*(i+(r()-.5)*.8)/N:stations[i-1];
      const encoche=loin||i%3===2;
      // Érosion indépendante des deux lèvres, raccord strictement invariant.
      const a=bout?0:.0008+.003*(.5+.5*Math.sin(8*x+phase))+.0025*r()+(encoche&&r()<.60?.012*r():0);
      const b=bout?0:.0006+.0025*(.5+.5*Math.sin(11*x+phase2))+.003*r()+(encoche&&r()<.56?.011*r():0);
      const l=-.075+a, d=.075-b, c=bout?0:(r()-.5)*.012;
      const e=bout?.004:.002+.004*r(), f=bout?.004:.002+.004*r();
      const y=bout?.003:.00264+.00024*r();
      const row=[[x,bout?.0015:.00065+.00065*r(),l],[x,bout?.0028:y-.00024*r(),l+e],
        [x,y,c],[x,bout?.0028:y-.00022*r(),d-f],[x,bout?.0015:.00065+.00065*r(),d]];
      lignes.push(row);fonds.push([[x,0,l],[x,0,d]]);
      if(!i)continue;
      const A=lignes[i-1], B=lignes[i], F=fonds[i-1], G=fonds[i];
      for(let j=0;j<4;j++)quad(dessus,A[j],A[j+1],B[j+1],B[j]);
      quad(gauche,A[0],B[0],G[0],F[0]);
      quad(droite,A[4],F[1],G[1],B[4]);
      quad(dessous,F[0],G[0],G[1],F[1]);
    }
    for(const i of [0,N]){
      const [a,b]=fonds[i], t=lignes[i], faces=[[a,b,t[4]]];
      for(let j=4;j>0;j--)faces.push([a,t[j],t[j-1]]);
      for(const face of faces)bouts.push(i===0?face:face.slice().reverse());
    }
    const peinture=piece('peinture');
    for(const f of [dessus,gauche,droite,dessous,bouts])nappe(peinture,f);
    // Hauteur exacte de la nappe triangulée : les grains affleurent sans flotter.
    function hauteur(x,z){
      let i=0;while(i<N-1&&lignes[i+1][0][0]<x)i++;
      const a=lignes[i],b=lignes[i+1],t=(x-a[0][0])/(b[0][0]-a[0][0]);
      for(let j=0;j<4;j++){
        const A=a[j],D=a[j+1],C=b[j+1],B=b[j];
        const bas=A[2]+t*(B[2]-A[2]),haut=D[2]+t*(C[2]-D[2]);
        if(z<bas||z>haut)continue;
        const diag=A[2]+t*(C[2]-A[2]),yd=A[1]+t*(C[1]-A[1]);
        if(z<=diag){const yb=A[1]+t*(B[1]-A[1]);return yb+(yd-yb)*(z-bas)/(diag-bas||1);}
        const yh=D[1]+t*(C[1]-D[1]);return yd+(yh-yd)*(z-diag)/(haut-diag||1);
      }
      return null;
    }
    const centres=[], couleurs=['quartz','silice','basalte','silex'];
    const total=loin?8:96;
    const amas=Array.from({length:9},()=>[-1.85+3.7*rg(),(rg()-.5)*.105]);
    // Petits éclats de minéral, irréguliers et non alignés, certains groupés.
    for(let i=0;i<total;i++){
      const rx=.0024+.0105*Math.pow(rg(),1.35), rz=rx*(.34+.66*rg());
      let x,z,ok=false;
      for(let k=0;k<40&&!ok;k++){
        if(!loin&&rg()<.48){const c=amas[Math.floor(rg()*amas.length)];x=c[0]+(rg()-.5)*.22;z=c[1]+(rg()-.5)*.05;}
        else{x=-1.98+3.96*rg();const u=2*rg()-1;z=.059*Math.sign(u)*Math.pow(Math.abs(u),.69);}
        if(x<=-1.98||x>=1.98||Math.abs(z)>.061)continue;
        ok=centres.every(c=>Math.hypot(x-c[0],z-c[1])>rx+c[2]);
      }
      if(!ok)continue;
      const ring=[], n=loin?4:3+i%3, az=rg()*6.283185307;
      const rot=rg()*6.283185307, cs=Math.cos(rot), sn=Math.sin(rot);
      for(let j=0;j<n;j++){
        const t=az+(j+(rg()-.5)*.34)*6.283185307/n;
        const u=.68+.32*rg(), a=rx*u*Math.cos(t), b=rz*u*Math.sin(t);
        const dx=cs*a-sn*b, dz=sn*a+cs*b;
        const X=x+dx,Z=z+dz,h=hauteur(X,Z);
        if(h===null){ok=false;break;}
        ring.push([X,Math.min(.00298,h+.000035+.000045*rg()),Z]);
      }
      if(!ok)continue;
      const h=hauteur(x,z);if(h===null)continue;
      centres.push([x,z,rx]);
      const haut=[x,Math.min(.003,Math.max(h+.00012,...ring.map(p=>p[1]+.000045))),z],bas=[x,.00045,z];
      const cap=[],fond=[];
      for(let j=0;j<n;j++){const a=ring[j],b=ring[(j+1)%n];cap.push([haut,b,a]);fond.push([bas,a,b]);}
      const tir=rg(),p=piece(couleurs[tir<.27?0:tir<.41?1:tir<.68?2:3]);
      nappe(p,cap);nappe(p,fond);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:2.002,raccord:4},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
