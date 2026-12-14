(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Triangle de suspension arrière : x avant, y haut, z droite. Mètres.
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(mul(a,1-t),mul(b,t));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 222;
  }
  function sample(g) {
    g=Math.imul(g^(g>>>16),0x7feb352d); g=Math.imul(g^(g>>>15),0x846ca68b);
    return ((g^(g>>>16))>>>0)/4294967296;
  }
  // Sommets partagés topologiquement ; normale pondérée par angle.
  // Aux plis concaves, une normale qui se retournerait est remplacée par celle de la face.
  function mesh(piece,p,f,plis) {
    const n=p.map(()=>[0,0,0]),adj=p.map(()=>[]);
    const normals=f.map(t=>{
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        const poids=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        n[i]=add(n[i],mul(d,poids));
        if(plis) adj[i].push([d,poids]);
      }
      return d;
    });
    const smooth=n.map(v=>Math.hypot(...v)>1e-12?unit(v):[0,1,0]);
    f.forEach((t,i)=>{
      const d=normals[i];
      const lisses=t.map(j=>{
        const q=plis?unit(adj[j].reduce((s,[v,w])=>dot(v,d)>.58?add(s,mul(v,w)):s,[0,0,0])):smooth[j];
        return dot(q,d)>1e-5?q:d;
      });
      piece.tri.push([...t.map(j=>p[j]),...lisses]);
    });
  }
  function strips(f,rings,sides,closed) {
    for(let k=0;k<(closed?rings:rings-1);k++) for(let i=0;i<sides;i++) {
      const j=(i+1)%sides,a=k*sides+i,b=k*sides+j,c=((k+1)%rings)*sides+j,d=((k+1)%rings)*sides+i;
      f.push([a,b,c],[a,c,d]);
    }
  }
  // Profil axial orienté de la face inférieure vers la face supérieure.
  // Profil fermé annulaire = véritable alésage, profil ouvert = deux fonds pleins.
  function lathe(piece,centre,axis,u,profil,sides,closed) {
    const v=cross(axis,u),p=[],f=[];
    for(const [h,r] of profil) for(let j=0;j<sides;j++) {
      const t=TAU*j/sides;
      p.push(add(add(centre,mul(axis,h)),add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));
    }
    strips(f,profil.length,sides,closed);
    if(!closed) {
      const a=p.length,b=a+1,last=(profil.length-1)*sides;
      p.push(add(centre,mul(axis,profil[0][0])),add(centre,mul(axis,profil[profil.length-1][0])));
      for(let j=0;j<sides;j++) {const k=(j+1)%sides;f.push([a,k,j],[b,last+j,last+k]);}
    }
    mesh(piece,p,f,true);
  }
  // Cadre monocoque évidé : trois coins raccordés par des quadratiques tangentes.
  function triangle(piece,centres,loin) {
    const plane=unit(cross(sub(centres[1],centres[0]),sub(centres[2],centres[0])));
    const steps=loin?1:5,straight=loin?1:3,sides=loin?6:12;
    const entra=centres.map((c,i)=>mix(c,centres[(i+2)%3],loin?.105:.19));
    const exit=centres.map((c,i)=>mix(c,centres[(i+1)%3],loin?.105:.19));
    const path=[];
    for(let i=0;i<3;i++) {
      for(let j=0;j<=steps;j++) {
        const t=j/steps,a=mix(entra[i],centres[i],t),b=mix(centres[i],exit[i],t);
        path.push([mix(a,b,t),loin?.018:.014,.009]);
      }
      for(let j=1;j<straight;j++) {
        const t=j/straight;
        path.push([mix(exit[i],entra[(i+1)%3],t),i===0?.018:.025,.0105]);
      }
    }
    const p=[],f=[];
    for(let i=0;i<path.length;i++) {
      const [c,r,h]=path[i],a=path[(i+path.length-1)%path.length][0],b=path[(i+1)%path.length][0];
      const tangent=unit(add(unit(sub(c,a)),unit(sub(b,c))));
      const u=unit(cross(plane,tangent));
      for(let j=0;j<sides;j++) {
        const t=TAU*j/sides;
        p.push(add(c,add(mul(u,r*Math.cos(t)),mul(plane,h*Math.sin(t)))));
      }
    }
    strips(f,path.length,sides,true); mesh(piece,p,f);
  }
  B.poste['devers-triangle'] = {
    placement: {recul:[0,0],pas:.4,souplesse:0,rayon:.24,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const t=sample(seed(o.graine)),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-devers-triangle-'+nom,tri:[],mat,couleur,groupe:'devers-triangle'};pieces.push(p);return p;};
      const carbone=piece('monocoque',7.125,[.040+.004*t,.042+.004*t,.045+.004*t]);
      const alu=piece('paliers',1.125,[.31,.33,.35]);
      const pivotA=[-.175,.024,-.092],pivotB=[.175,.024,-.092];
      const rotule=[.048+.004*(t-.5),.096,.147];
      triangle(carbone,[pivotA,pivotB,rotule],loin);
      for(const c of [pivotA,pivotB]) lathe(alu,c,[1,0,0],[0,-1,0],loin?
        [[-.025,.024],[.025,.024],[.025,.010],[-.025,.010]]:
        [[-.023,.020],[-.019,.024],[.019,.024],[.023,.020],[.023,.010],[-.023,.010]],loin?5:12,true);
      if(!loin) {
        const silent=piece('silentblocs',7.25,[.019,.020,.021]);
        for(const c of [pivotA,pivotB]) lathe(silent,c,[1,0,0],[0,-1,0],
          [[-.025,.016],[-.023,.016],[-.019,.010],[.019,.010],[.023,.016],[.025,.016],[.025,.0065],[-.025,.0065]],10,true);
      }
      const axe=unit([0,1,.19]),u=[1,0,0];
      const corps=piece('cuvette-rotule',1.125,[.24,.26,.28]);
      lathe(corps,rotule,axe,u,loin?[[-.010,.026],[.014,.021]]:
        [[-.014,.019],[-.011,.025],[.004,.026],[.012,.022],[.016,.019]],loin?5:12,false);
      const boot=piece('gaiter',7.25,[.027,.028,.030]);
      lathe(boot,rotule,axe,u,loin?[[.012,.021],[.024,.018],[.043,.010]]:
        [[.012,.019],[.015,.023],[.019,.023],[.022,.015],[.026,.021],[.030,.013],[.033,.018],[.037,.0105],[.040,.013],[.043,.010]],loin?5:12,false);
      if(!loin) {
        const collier=piece('collier-gaiter',1.125,[.18,.19,.20]);
        lathe(collier,rotule,axe,u,[[.016,.022],[.016,.024],[.019,.024]],12,true);
      }
      const metal=piece('axe-rotule',1.25,[.40,.42,.44]);
      lathe(metal,rotule,axe,u,loin?[[.040,.008],[.057,.006]]:
        [[.039,.009],[.044,.009],[.047,.0065],[.055,.0065],[.059,.005]],loin?4:12,false);
      if(!loin) {
        const ecrou=piece('ecrou',1.125,[.30,.31,.32]);
        lathe(ecrou,rotule,axe,u,[[.048,.008],[.049,.010],[.054,.010],[.055,.008]],6,false);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
