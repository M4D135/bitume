(function(B){'use strict';B.poste=B.poste||{};
  // Réservoir sec, axe vertical ; cotes en mètres, couleurs linéaires.
  const TAU=2*Math.PI, Y=[0,1,0], X=[1,0,0], Z=[0,0,1];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const graineEntiere=g=>{if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;};
  // Repère orienté : u × v = axe. L'anneau est fermé sans sommet dupliqué.
  // Les fonds ont un pli net, les flancs des normales analytiques lissées.
  function balayage(p,anneaux,n,u,phase=0,crans=false){
    const rings=anneaux.map(({c,t,r,pente=0,grip=false})=>{
      const v=cross(t,u), points=[], normals=[];
      for(let i=0;i<n;i++){
        const a=phase+i*TAU/n, d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const rayon=r*(crans===true&&grip&&i%2?.89:1);
        points.push(add(c,mul(d,rayon)));normals.push(unit(add(d,mul(t,-pente))));
      }return {points,normals,grip};
    });
    const face=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n, a=rings[k],b=rings[k+1];
      const normales=(ring,t)=>{
        if(!crans||(crans===true&&!ring.grip))return [ring.normals[i],ring.normals[j]];
        const bord=unit(cross(sub(ring.points[j],ring.points[i]),t));
        return [i,j].map(q=>unit(add(ring.normals[q],mul(bord,crans==='plat'?5:1.8))));
      };
      const [ai,aj]=normales(a,anneaux[k].t),[bi,bj]=normales(b,anneaux[k+1].t);
      face(a.points[i],a.points[j],b.points[j],ai,aj,bj);
      face(a.points[i],b.points[j],b.points[i],ai,bj,bi);
    }
    const fin=rings.length-1, a=anneaux[0], b=anneaux[fin], na=mul(a.t,-1),nb=b.t;
    for(let i=0;i<n;i++){const j=(i+1)%n;
      face(a.c,rings[0].points[j],rings[0].points[i],na,na,na);
      face(b.c,rings[fin].points[i],rings[fin].points[j],nb,nb,nb);
    }
  }
  function profil(p,c,t,u,n,points,phase=0,crans=false){
    const anneaux=points.map(([h,r,grip],i)=>{
      const a=points[Math.max(0,i-1)], b=points[Math.min(points.length-1,i+1)];
      return {c:add(c,mul(t,h)),t,r,grip,pente:(b[1]-a[1])/(b[0]-a[0])};
    });balayage(p,anneaux,n,u,phase,crans);
  }
  B.poste['reserve-huile']={
    placement:{recul:[0,0],pas:.5,souplesse:0,rayon:.19,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const g=graineEntiere(o.graine), phase=(g/4294967296)*TAU;
      const pieces=[], piece=(nom,mat,couleur)=>{const p={nom:'poste-reserve-huile-'+nom,tri:[],mat,couleur,groupe:'reserve-huile'};pieces.push(p);return p;};
      const cuve=piece('cuve',1.25,[.64,.67,.70]);
      profil(cuve,[0,0,0],Y,X,loin?8:24,loin?[[0,.094],[.007,.1],[.293,.1],[.3,.094]]:[[0,.092],[.003,.097],[.009,.1],[.289,.1],[.297,.097],[.3,.092]]);
      if(!loin){
        const soudures=piece('soudures-circulaires',1.125,[.44,.46,.49]);
        for(const y of [.014,.283])profil(soudures,[0,y,0],Y,X,24,[[0,.1008],[.0018,.1008]]);
      }
      const bouchon=piece('bouchon-orange',17,[.95,.17,.009]);
      profil(bouchon,[.028,.298,-.024],Y,X,loin?6:32,loin?[[0,.024],[.027,.023]]:[[0,.018],[.005,.024,true],[.023,.024,true],[.027,.020]],phase,!loin);
      const jauge=piece('jauge-vissee',1.125,[.30,.33,.36]);
      if(loin)profil(jauge,[-.045,.298,.032],Y,X,5,[[0,.013],[.033,.013]],phase);
      else{
        profil(jauge,[-.045,.298,.032],Y,X,12,[[0,.009],[.022,.009]],phase);
        profil(jauge,[-.045,.316,.032],Y,X,6,[[0,.011],[.003,.015],[.015,.015]],phase,'plat');
      }
      let raccords;
      if(!loin){
        raccords=piece('raccords-hexagonaux',1.125,[.41,.44,.47]);
        profil(raccords,[-.045,.298,.032],Y,X,6,[[0,.015],[.008,.015]],phase,'plat');
      }
      const durites=piece('durites-noires',7.25,[.016,.018,.019]);
      for(const s of [-1,1]){
        const y=s===1?.218:.098,z=s*.026,t=[s,0,0],r=s===1?.010:.009;
        if(!loin)profil(raccords,[s*.085,y,z],t,Z,6,[[0,.015],[.033,.015],[.043,.012]],Math.PI/6,'plat');
        const depart=loin?.078:.124, milieu=.135, courbe=.034, finY=s===1?.070:.017;
        const anneaux=[{c:[s*depart,y,z],t,r}];
        if(loin){anneaux.push({c:[s*.157,y-.012,z],t:unit([s,-1,0]),r});}
        else{
          anneaux.push({c:[s*milieu,y,z],t,r});
          for(let j=1;j<=4;j++){const a=j*Math.PI/8;
            anneaux.push({c:[s*(milieu+courbe*Math.sin(a)),y-courbe*(1-Math.cos(a)),z],t:[s*Math.cos(a),-Math.sin(a),0],r});}
        }
        anneaux.push({c:[s*(milieu+courbe),finY,z],t:[0,-1,0],r});
        balayage(durites,anneaux,loin?4:10,Z);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
