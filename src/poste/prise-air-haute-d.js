(function(B){'use strict';B.poste=B.poste||{};
  const NOM='prise-air-haute-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle de coin ; les plis très aigus gardent une normale de face.
  function mesh(piece,p,f){const ns=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));fn.push(n);
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],fn[i])>.035?smooth[j]:fn[i])]));
  }
  function loft(piece,rings,closed){const n=rings[0].length,p=rings.flat(),f=[];
    for(let k=0;k<rings.length-(closed?0:1);k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=((k+1)%rings.length)*n+j,c=((k+1)%rings.length)*n+(j+1)%n,d=k*n+(j+1)%n;
      f.push([a,b,c],[a,c,d]);}
    if(!closed)for(let j=1;j<n-1;j++){let k=(rings.length-1)*n;f.push([0,j,j+1],[k,k+j+1,k+j]);}
    mesh(piece,p,f);
  }
  // Anneaux dans le plan yz : l'ordre des sections décrit la paroi extérieure,
  // le bord arrière, le retour intérieur et la lèvre avant. Aucun disque au fond.
  const oval=(q,n)=>Array.from({length:n},(_,i)=>{const a=i*TAU/n;return [q[0],q[1]+q[2]*Math.cos(a),q[3]*Math.sin(a)];});
  const horizontal=(x,y,z,rx,rz,n,phase=0)=>Array.from({length:n},(_,i)=>{const a=i*TAU/n+phase;return [x+rx*Math.cos(a),y,z-rz*Math.sin(a)];});
  // Éclats fermés, très peu saillants ; échantillonnage sur la vraie facette,
  // pas sur une approximation qui flotterait au-dessus de la coque.
  function eclat(piece,t,r,longueur,largeur){const [a,b,c]=t,n=unit(cross(sub(b,a),sub(c,a)));
    let u=.22+.40*r(),v=.12+.34*r();if(u+v>.84)v=.84-u;
    const p=add(add(a,mul(sub(b,a),u)),mul(sub(c,a),v));
    let d=sub([1,0,0],mul(n,n[0]));if(Math.hypot(...d)<.15)d=sub([0,0,1],mul(n,n[2]));d=unit(d);
    const e=unit(cross(n,d)),angle=(r()-.5)*.8,du=add(mul(d,Math.cos(angle)),mul(e,Math.sin(angle))),dv=cross(n,du);
    const q=add(p,mul(n,.00009)),a0=add(q,mul(du,-longueur*.5)),a1=add(add(q,mul(du,longueur*.48)),mul(dv,-largeur*.42)),a2=add(add(q,mul(du,longueur*.10)),mul(dv,largeur*.58));
    mesh(piece,[a0,a1,a2,add(q,mul(n,.00007))],[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.5,souplesse:0,rayon:.28,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),n=loin?12:32;
      const pieces=[],piece=(suffix,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+suffix,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const coque=piece('conduit-carbone',7.125,[.034,.036,.038]);
      // 500 mm hors tout ; bouche elliptique 238 x 164 mm, axe vers +x.
      // Le col descend progressivement vers le plénum moteur, derrière l'arceau.
      const ext=[[.244,.256,.082,.119],[.229,.256,.089,.125],[.181,.252,.098,.128],
        [.085,.238,.107,.120],[-.045,.197,.108,.103],[-.146,.136,.099,.080],[-.205,.091,.069,.061],[-.244,.072,.057,.055]];
      function section(i,t){const a=ext[i],b=ext[i+1],p=ext[Math.max(0,i-1)],q=ext[Math.min(ext.length-1,i+2)],dx=b[0]-a[0];
        return a.map((v,k)=>{if(!k)return v+dx*t;const m=(b[k]-p[k])/(b[0]-p[0])*dx,l=(q[k]-a[k])/(q[0]-a[0])*dx;
          return (2*t*t*t-3*t*t+1)*v+(t*t*t-2*t*t+t)*m+(-2*t*t*t+3*t*t)*b[k]+(t*t*t-t*t)*l;});}
      const profil=loin?[ext[0],ext[2],ext[4],ext[6],ext[7]]:ext.flatMap((q,i)=>i===ext.length-1?[q]:[q,section(i,.5)]);
      const inner=profil.map((q,i)=>[q[0],q[1],q[2]-(i===0?.005:.006),q[3]-(i===0?.005:.006)]);
      const debut=profil[0],fin=profil[profil.length-1];
      const anneaux=[...profil,[-.25,fin[1],fin[2]-.003,fin[3]-.003],...inner.reverse(),[.25,debut[1],debut[2]-.0025,debut[3]-.0025]];
      loft(coque,anneaux.map(q=>oval(q,n)),true);
      // Bande de raccord arrière, saillie de 1,3 mm et joint sombre.
      const joint=piece('jonction',7.375,[.018,.017,.016]);
      const raccord=t=>loin?ext[6].map((v,k)=>v+(ext[7][k]-v)*t):section(6,t);
      const j1=raccord(.34),j2=raccord(.46);
      const bordJoint=(q,delta)=>[q[0],q[1],q[2]+delta,q[3]+delta];
      loft(joint,[bordJoint(j1,.0013),bordJoint(j2,.0013),bordJoint(j2,-.002),bordJoint(j1,-.002)].map(q=>oval(q,n)),true);
      const pattes=piece('pattes-carbone',7.125,[.023,.024,.025]),vis=piece('vis-oxydees',1.125,[.20,.172,.143]);
      for(const s of [-1,1]){const x=-.182+(r()-.5)*.003;
        const m=loin?4:8,phase=Math.PI/4;
        const rings=loin?[[.053,.014,.005,.050],[0,.031,.027,.071]]:[[.053,.014,.005,.050],[.012,.030,.026,.069],[.003,.032,.028,.071],[0,.029,.025,.071]];
        loft(pattes,rings.map(q=>horizontal(x,q[0],s*q[3],q[1],q[2],m,phase)),false);
        const v=loin?4:6,zt=s*.089;
        const vr=loin?[[.018,.006],[.008,.006]]:[[.021,.0052],[.019,.007],[.011,.007],[.008,.0055]];
        loft(vis,vr.map(q=>horizontal(x,q[0],zt,q[1],q[1],v,Math.PI/8)),false);
      }
      if(!loin){
        const poussiere=piece('poussiere-fine',18.125,[.069,.059,.046]);
        const usure=piece('micro-eclats-laminage',7,[.112,.105,.093]);
        const candidates=coque.tri.slice(0,(profil.length-2)*2*n).filter(t=>t[3][1]>-.45);
        const bord=coque.tri.slice(-2*n);
        for(let i=0;i<64;i++){const t=candidates[Math.floor(r()*candidates.length)];eclat(poussiere,t,r,.0015+.0045*r(),.0009+.0020*r());}
        for(let i=0;i<24;i++){const t=bord[Math.floor(r()*bord.length)];eclat(usure,t,r,.0010+.0024*r(),.0006+.0011*r());}
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
