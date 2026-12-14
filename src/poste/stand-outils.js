(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function hasard(g) {
    let s = 118;
    if (typeof g === 'number' && Number.isFinite(g)) s = g>>>0;
    if (typeof g === 'string') {
      s = 2166136261;
      for (let i=0;i<g.length;i++) s = Math.imul(s^g.charCodeAt(i),16777619)>>>0;
    }
    return () => {
      s = (s+0x6d2b79f5)>>>0;
      let t = Math.imul(s^(s>>>15),1|s);
      t ^= t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Panneaux rigides : normales franches aux plis, faces vers l'extérieur.
  function face(p,a,b,c,n) {
    const f = unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,n||f,n||f,n||f]);
  }
  function quad(p,a,b,c,d) { face(p,a,b,c); face(p,a,c,d); }
  function boite(p,x,y,z,l,h,w,az=0) {
    const c=Math.cos(az),s=Math.sin(az);
    const v=(i,j,k)=>[x+i*l*c/2-k*w*s/2,y+j*h/2,z+i*l*s/2+k*w*c/2];
    const a=v(-1,-1,-1),b=v(1,-1,-1),c0=v(1,-1,1),d=v(-1,-1,1);
    const e=v(-1,1,-1),f=v(1,1,-1),g=v(1,1,1),h0=v(-1,1,1);
    quad(p,a,b,c0,d); quad(p,e,h0,g,f); quad(p,a,e,f,b);
    quad(p,b,f,g,c0); quad(p,c0,g,h0,d); quad(p,d,h0,e,a);
  }
  // Carters emboutis : section octogonale et petits chanfreins en haut/bas.
  function carter(p,x,y,z,l,h,w,r) {
    const rings=[];
    for (const [dy,inset] of [[-h/2,r/2],[-h/2+r,0],[h/2-r,0],[h/2,r/2]]) {
      const a=l/2-inset,b=w/2-inset,k=r/2;
      rings.push([[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]].map(([u,v])=>[x+u,y+dy,z+v]));
    }
    for(let j=0;j<3;j++) for(let i=0;i<8;i++) {
      const k=(i+1)%8; quad(p,rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][k]);
    }
    for(let i=1;i<7;i++) {
      face(p,rings[0][0],rings[0][i],rings[0][i+1]);
      face(p,rings[3][0],rings[3][i+1],rings[3][i]);
    }
  }
  // Cylindres et flexibles : normales radiales continues, bouchons à pli net.
  function tube(p,chemin,r,n,ferme=false,repere) {
    const points=[],normales=[],m=chemin.length;
    for(let j=0;j<m;j++) {
      const a=chemin[ferme?(j+m-1)%m:Math.max(0,j-1)];
      const b=chemin[ferme?(j+1)%m:Math.min(m-1,j+1)];
      const t=unit(sub(b,a));
      const u=unit(cross(repere||(Math.abs(t[1])>.97?[1,0,0]:[0,1,0]),t));
      const v=cross(t,u);
      const ns=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));
      normales.push(ns); points.push(ns.map(q=>add(chemin[j],mul(q,r))));
    }
    for(let j=0;j<(ferme?m:m-1);j++) for(let i=0;i<n;i++) {
      const k=(i+1)%n,l=(j+1)%m;
      const a=points[j][i],b=points[j][k],c=points[l][k],d=points[l][i];
      const na=normales[j][i],nb=normales[j][k],nc=normales[l][k],nd=normales[l][i];
      p.tri.push([a,b,c,na,nb,nc],[a,c,d,na,nc,nd]);
    }
    if(!ferme) for(let i=1;i<n-1;i++) {
      face(p,points[0][0],points[0][i+1],points[0][i]);
      face(p,points[m-1][0],points[m-1][i],points[m-1][i+1]);
    }
  }
  B.poste['stand-outils'] = {
    placement: { recul:[4,12], pas:8, souplesse:0, rayon:1.9, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1, rand=hasard(o.graine), n=loin?4:12;
      const palette=[['servante',17,[.33,.047,.027]],['crics',17,[.49,.28,.044]],['bidons',17,[.095,.128,.065]],
        ['groupe-electrogene',7.375,[.105,.125,.129]],['acier-outils',1.125,[.37,.39,.39]],['tuyaux-roues',7.25,[.027,.029,.026]]];
      const pieces=palette.map(([nom,mat,couleur])=>({nom:'poste-stand-outils-'+nom,mat,couleur,groupe:'stand-outils',tri:[]}));
      const [serv,crics,bidons,gen,acier,gomme]=pieces;
      const bloc=(p,x,y,z,l,h,w,r=.015)=>loin?boite(p,x,y,z,l,h,w):carter(p,x,y,z,l,h,w,r);
      const cyl=(p,a,b,r,c=n)=>tube(p,[a,b],r,c);
      const variation=(rand()-.5)*.09;
      // Servante roulante : tiroirs séparés, poignées et outils sur le plateau.
      const x=-.78,z=-.62;
      bloc(serv,x,.57,z,.56,.82,.76);
      boite(gomme,x,1.005,z,.59,.035,.80);
      for(let j=0;j<(loin?3:5);j++) {
        const y=.32+j*(loin?.24:.139);
        boite(serv,x+.287,y,z,.025,loin?.21:.12,.70);
        boite(acier,x+.31,y+.021,z,.024,.021,.44);
      }
      for(const dx of [-.20,.20]) for(const dz of [-.28,.28]) {
        const a=[x+dx,.07,z+dz-.027],b=[x+dx,.07,z+dz+.027];
        cyl(gomme,a,b,.07);
        if(!loin) {
          cyl(acier,[a[0],a[1],a[2]-.004],[b[0],b[1],b[2]+.004],.030);
          boite(acier,a[0],.145,z+dz,.065,.045,.065);
        }
      }
      if(!loin) {
        cyl(acier,[x-.31,.90,z-.25],[x-.40,.90,z-.25],.014);
        cyl(acier,[x-.40,.90,z-.25],[x-.40,.90,z+.25],.014);
        cyl(acier,[x-.40,.90,z+.25],[x-.31,.90,z+.25],.014);
        // Clés plates, douilles, tournevis et traces de métal découvert.
        for(let i=0;i<5;i++) {
          const tx=x-.17+i*.074,tz=z-.12+(rand()-.5)*.06;
          boite(acier,tx,1.033,tz,.025,.018,.20,variation+i*.11);
          const a=variation+i*.11, ex=tx-.087*Math.sin(a), ez=tz+.087*Math.cos(a);
          for(const signe of [-1,1]) boite(acier,ex+signe*.017*Math.cos(a),1.033,ez+signe*.017*Math.sin(a),.014,.018,.036,a+signe*.21);
        }
        for(let i=0;i<4;i++) cyl(acier,[x+.13,1.023,z-.27+i*.055],[x+.13,1.06,z-.27+i*.055],.018,8);
        boite(gomme,x-.12,1.04,z+.26,.12,.028,.028,-.22);
        boite(acier,x+.015,1.039,z+.23,.16,.012,.013,-.22);
        for(let j=0;j<9;j++) {
          const y=.25+rand()*.65,zz=z+.28+(rand()-.5)*.08;
          boite(acier,x+.302,y,zz,.005,.006+.003*rand(),.015+.025*rand());
        }
      }
      // Deux crics hydrauliques bas, semelles, roues et bras de levage.
      for(let i=0;i<2;i++) {
        const jx=.45+i*.08,jz=-.75+i*.52,dy=.04*i;
        if(loin) boite(crics,jx,.065,jz,.70,.09,.25);
        else {
          for(const s of [-1,1]) boite(crics,jx,.095,jz+s*.105,.70,.115,.045);
          boite(crics,jx-.23,.10,jz,.16,.09,.20);
          boite(crics,jx+.23,.07,jz,.12,.08,.20);
        }
        for(const s of [-1,1]) {
          const zz=jz+s*.13;
          cyl(gomme,[jx+.24,.055,zz-.025],[jx+.24,.055,zz+.025],.055,loin?4:10);
          if(!loin) cyl(acier,[jx-.25,.048,zz-.019],[jx-.25,.048,zz+.019],.048,10);
        }
        cyl(crics,[jx-.15,.15,jz],[jx+.20,.27+dy,jz],.052,loin?4:10);
        cyl(acier,[jx+.20,.30+dy,jz],[jx+.20,.335+dy,jz],.085,loin?4:16);
        cyl(acier,[jx-.27,.14,jz],[jx-.54,.70+dy,jz],.017,loin?4:10);
        cyl(gomme,[jx-.48,.58+dy,jz],[jx-.54,.70+dy,jz],.025,loin?4:10);
        if(!loin) {
          for(const s of [-1,1]) boite(crics,jx,.15,jz+s*.10,.62,.09,.028);
          cyl(acier,[jx-.18,.16,jz],[jx+.08,.22+dy,jz],.028,10);
          for(const xx of [jx-.16,jx+.16]) cyl(acier,[xx,.15,jz-.13],[xx,.15,jz+.13],.023,8);
        }
      }
      // Bidons métalliques à poignées ajourées, bouchons et nervures embouties.
      for(let i=0;i<2;i++) {
        const bx=-1.13+i*.08,bz=.30+i*.47+variation;
        bloc(bidons,bx,.215,bz,.30,.43,.20,.025);
        boite(bidons,bx,.494,bz,.19,.032,.035);
        for(const s of [-1,1]) boite(bidons,bx+s*.08,.458,bz,.032,.052,.035);
        if(!loin) {
          // Les diagonales du renfort sont dans le plan de la paroi (x/y).
          for(const s of [-1,1]) {
            cyl(bidons,[bx-.10,.12,bz+s*.102],[bx+.10,.31,bz+s*.102],.009,6);
            cyl(bidons,[bx-.10,.31,bz+s*.102],[bx+.10,.12,bz+s*.102],.009,6);
          }
        }
        cyl(acier,[bx+.10,.43,bz],[bx+.10,.475,bz],.043,loin?4:12);
      }
      // Groupe à châssis tubulaire, réservoir, alternateur et échappement.
      const gx=-.23,gz=.70;
      boite(gen,gx,.045,gz,.76,.09,.48);
      bloc(gen,gx-.12,.25,gz,.39,.33,.33,.018);
      bloc(gen,gx,.51,gz,.64,.14,.40,.021);
      cyl(acier,[gx+.04,.25,gz],[gx+.30,.25,gz],.135,loin?4:16);
      for(const s of [-1,1]) {
        const zz=gz+s*.27;
        if(loin) {
          boite(gen,gx-.35,.31,zz,.04,.62,.04); boite(gen,gx+.35,.31,zz,.04,.62,.04);
          boite(gen,gx,.61,zz,.74,.04,.04);
        } else {
          const path=[[gx-.35,.02,zz],[gx-.35,.55,zz],[gx-.31,.61,zz],[gx+.31,.61,zz],[gx+.35,.55,zz],[gx+.35,.02,zz]];
          // Un tube continu dans le plan x/y, sans bouchons internes.
          tube(gen,path,.019,8,false,[0,0,1]);
          cyl(gen,[gx-.35,.08,zz],[gx+.35,.08,zz],.019,8);
        }
      }
      if(!loin) {
        for(const xx of [gx-.35,gx+.35]) cyl(gen,[xx,.61,gz-.27],[xx,.61,gz+.27],.019,8);
        for(let j=0;j<6;j++) boite(gomme,gx-.12,.15+j*.043,gz-.171,.26,.013,.012);
        for(let j=0;j<5;j++) cyl(acier,[gx+.09+j*.040,.25,gz-.003],[gx+.095+j*.040,.25,gz-.003],.14,16);
        for(let j=0;j<7;j++) {
          const yy=(j-3)*.031, ww=2*Math.sqrt(.112*.112-yy*yy);
          boite(gomme,gx+.302,.25+yy,gz,.006,.010,ww);
        }
        cyl(acier,[gx-.22,.34,gz+.17],[gx-.22,.34,gz+.26],.055,12);
        cyl(acier,[gx-.22,.34,gz+.24],[gx-.34,.34,gz+.24],.025,10);
        cyl(acier,[gx-.11,.58,gz],[gx-.11,.605,gz],.044,12);
        boite(gomme,gx+.18,.36,gz-.184,.19,.11,.025);
        for(let j=0;j<2;j++) cyl(acier,[gx+.13+j*.09,.36,gz-.20],[gx+.13+j*.09,.36,gz-.215],.025,10);
      }
      // Flexibles lovés au sol : deux couches non confondues, embouts métalliques.
      for(let i=0;i<2;i++) {
        const cx=.87+i*.24,cz=.56+i*.30+variation;
        const m=loin?10:65,k=loin?3:7,r=.016+i*.003;
        const tours=loin?1.05:2.75, rr=.18-i*.035;
        const phase=variation+i*.7;
        const path=Array.from({length:m},(_,q)=>{
          const t=q/(m-1), a=t*tours*TAU+phase, rayon=rr+.012*t;
          return [cx+rayon*Math.cos(a),r+.004+(loin?.016:.105)*t,cz+rayon*.90*Math.sin(a)];
        });
        tube(gomme,path,r,k);
        if(!loin) {
          const a=path[m-1], d=unit(sub(a,path[m-2])), b=add(a,mul(d,.045));
          cyl(acier,a,b,.023,10);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
