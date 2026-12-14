(function(B){'use strict';B.poste=B.poste||{};
  // Poche basculante sur palier, doublure réfractaire et chenal de coulée.
  // x = sens de la coulée, y = haut, z = côté. RGB linéaire.
  const T=2*Math.PI, C=Math.cos(.43), S=Math.sin(.43);
  const palette={
    socle:[23,[.095,.085,.075]], chassis:[17,[.045,.055,.057]],
    acier:[1.125,[.090,.078,.067]], cercles:[1.125,[.077,.083,.086]],
    rouille:[7,[.164,.061,.026]], refractaire:[23,[.252,.184,.116]],
    suie:[7,[.037,.028,.022]], scories:[23,[.081,.047,.027]],
    boulons:[1.125,[.22,.205,.18]],
    liquide:[1.25,[1,.205,.018],2.4], incandescent:[1.25,[1,.62,.17],3.7],
    gouttes:[1.25,[1,.34,.036],2.9]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const pose=([x,y,z])=>[-.96+C*x+S*y,2.95-S*x+C*y,z];
  const poche=([x,y,z])=>pose([x,y-.13*Math.pow(Math.max(0,x/Math.hypot(x,z)),18)*Math.max(0,(y-.75)/.38),z]);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 150;
  }
  function random(g){let s=g;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Primitives fermées, normales pondérées par angle, plis conservés aux arêtes.
  function mesh(p,v,f,smooth=true){
    let volume=0;for(const [a,b,c] of f)volume+=dot(v[a],cross(v[b],v[c]));
    if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);
    const normals=v.map(()=>[0,0,0]);
    const faces=f.map(t=>{const [a,b,c]=t.map(i=>v[i]);const n=unit(cross(sub(b,a),sub(c,a)));
      if(smooth)for(let k=0;k<3;k++){const i=t[k],u=sub(v[t[(k+1)%3]],v[i]),w=sub(v[t[(k+2)%3]],v[i]);normals[i]=add(normals[i],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return n;});
    f.forEach((t,i)=>{const n=faces[i];const ns=t.map(j=>{const q=normals[j],l=Math.hypot(...q);return smooth&&l>1e-12&&dot(n,q)/l>.10?mul(q,1/l):n;});p.tri.push([...t.map(j=>v[j]),...ns]);});
  }
  function quad(f,a,b,c,d){f.push([a,b,c],[a,c,d]);}
  // Les anneaux sont dans l'ordre de parcours extérieur puis intérieur.
  function rings(p,v,n,loop=false,smooth=true){
    const m=v.length/n,f=[];
    for(let k=0;k<(loop?m:m-1);k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+(i+1)%n,d=((k+1)%m)*n+i;quad(f,a,d,c,b);
    }
    if(!loop)for(let i=1;i<n-1;i++){f.push([0,i,i+1]);f.push([(m-1)*n,(m-1)*n+i+1,(m-1)*n+i]);}
    mesh(p,v,f,smooth);
  }
  function lathe(p,profile,n,transform=pose,loop=false){
    const v=[];for(const [y,r] of profile)for(let i=0;i<n;i++){const a=T*i/n;const x=r*Math.cos(a),z=r*Math.sin(a);v.push(transform([x,y,z]));}rings(p,v,n,loop);
  }
  function beam(p,a,b,w,d){
    const t=unit(sub(b,a)),u=unit(cross(t,Math.abs(t[2])<.9?[0,0,1]:[0,1,0])),v=cross(t,u),vs=[];
    for(const c of [a,b])for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])vs.push(add(c,add(mul(u,i*w/2),mul(v,j*d/2))));
    rings(p,vs,4,false,false);
  }
  function box(p,x,y,z,w,h,d){beam(p,[x,y,z],[x,y+h,z],w,d);}
  function tube(p,centres,radii,n,flat=1){
    const v=[];for(let k=0;k<centres.length;k++){
      const t=unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      const u=unit(cross(t,Math.abs(t[2])<.95?[0,0,1]:[0,1,0])),w=cross(t,u);
      for(let i=0;i<n;i++){const a=T*i/n;v.push(add(centres[k],add(mul(u,Math.cos(a)*radii[k]*flat),mul(w,Math.sin(a)*radii[k]))));}
    }rings(p,v,n);
  }
  function flake(p,c,rx,ry,rz,r,n=5){
    const v=[[c[0],c[1]-ry*.5,c[2]],[c[0]+rx*.13,c[1]+ry,c[2]-rz*.10]],f=[];
    const az=r()*T;
    for(let i=0;i<n;i++){const a=az+T*i/n,q=.78+.22*r();v.push([c[0]+rx*q*Math.cos(a),c[1]+ry*(r()-.5)*.4,c[2]+rz*q*Math.sin(a)]);}
    for(let i=0;i<n;i++){const a=i+2,b=(i+1)%n+2;f.push([0,a,b],[1,b,a]);}mesh(p,v,f);
  }
  // Section U fermée : capuchons triangulés en fond et deux joues, pas de faces flottantes.
  function trough(p,a,b,w,wall){
    const q=[[-w,-.13],[w,-.13],[w+wall,.22],[w-.025,.22],[w-.12,0],[-w+.12,0],[-w+.025,.22],[-w-wall,.22]];
    const v=[a,b].flatMap(c=>q.map(([z,y])=>[c[0],c[1]+y,c[2]+z]));const f=[];
    for(let i=0;i<8;i++)quad(f,i,i+8,(i+1)%8+8,(i+1)%8);
    const cap=[[0,1,4],[0,4,5],[1,2,3],[1,3,4],[0,5,6],[0,6,7]];
    for(const [i,j,k] of cap){f.push([i,j,k],[i+8,k+8,j+8]);}mesh(p,v,f,false);
  }
  function bain(p,n,g){
    // Intersection du plan horizontal avec le cône intérieur de la poche.
    const y=3.48,k=(.94-.66)/2.04,r0=.66+k*(.96+(y-2.95)/C),v=[];
    for(let j=0;j<3;j++)for(let i=0;i<n;i++){
      const a=T*i/n,r=r0/(1-k*S/C*Math.cos(a))*(j===0?.97:j===1?.995:.38),x=r*Math.cos(a),z=r*Math.sin(a);
      const world=pose([x,(y-2.95+S*x)/C,z]);world[1]=y+(j===0?-.065:j===1?-.012:.008+g()*.009);v.push(world);
    }rings(p,v,n);
  }
  B.poste['four-coulee']={placement:{recul:[4,14],pas:14,souplesse:0,rayon:3.1,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=random(seed(o.graine)),n=loin?10:40;
      const pieces=[],by={};const p=id=>{if(!by[id]){const [mat,couleur,emissive]=palette[id];const q={nom:'poste-four-coulee-'+id,tri:[],mat,couleur:couleur.slice(),groupe:'four-coulee'};if(emissive)q.emissive=emissive;pieces.push(q);by[id]=q;}return by[id];};
      // Assise 5 m, ancrages, deux chevalets et traverse basse.
      box(p('socle'),0,0,0,5,.18,2.65);
      for(const z of [-1.23,1.23]){
        beam(p('chassis'),[-1.85,.18,z],[-.96,2.95,z],.24,.24);
        beam(p('chassis'),[-.15,.18,z],[-.96,2.95,z],.24,.24);
        if(!loin){box(p('cercles'),-1.85,.18,z,.48,.10,.46);box(p('cercles'),-.15,.18,z,.48,.10,.46);beam(p('chassis'),[-1.58,1.1,z],[-.36,1.1,z],.16,.16);}
      }
      // Raidisseurs et semelles rivetées : profils en I plutôt que barres pleines.
      if(!loin)for(const z of [-1.23,1.23]){
        for(const [a,b] of [[[-1.85,.18,z],[-.96,2.95,z]],[[-.15,.18,z],[-.96,2.95,z]]]){
          for(const dz of [-.135,.135])beam(p('cercles'),add(a,[0,0,dz]),add(b,[0,0,dz]),.33,.047);
          for(const dx of [-.14,.14])for(const dz of [-.14,.14]){
            tube(p('boulons'),[[a[0]+dx,.28,z+dz],[a[0]+dx,.32,z+dz]],[.036,.036],6);
          }
        }
        for(const dz of [-.135,.135])beam(p('cercles'),[-.96,3.0,Math.sign(z)*1.34+dz],[-1.28,4.76,Math.sign(z)*1.34+dz],.26,.045);
      }
      // Corps de tôle fermé, ouvert en haut et réellement creux ; doublure distincte.
      lathe(p('acier'),loin?[[-1.10,.76],[-.88,.84],[1.10,1.12],[1.10,1.04],[-.89,.76]]:[[-1.10,.72],[-1.06,.79],[-.91,.84],[-.45,.90],[.35,1.01],[.99,1.11],[1.10,1.12],[1.13,1.10],[1.13,1.04],[1.04,1.02],[-.87,.76]],n,poche);
      lathe(p('refractaire'),loin?[[-.89,.75],[1.10,1.03],[1.10,.94],[-.96,.66]]:[[-.90,.75],[-.82,.78],[.10,.89],[1.07,1.025],[1.105,1.035],[1.105,.94],[1.04,.935],[-.92,.665],[-.96,.66]],n,poche);
      // Cerclage bas et bord roulé ; le haut suit l'inclinaison de la poche.
      lathe(p('cercles'),[[-.74,.866],[-.66,.880],[-.66,.858],[-.74,.846]],loin?10:32,pose,true);
      if(!loin){for(const [y,r] of [[.28,1.013],[.94,1.112]])lathe(p('cercles'),[[y-.055,r+.019],[y+.055,r+.025],[y+.055,r-.014],[y-.055,r-.014]],32,pose,true);}
      // Tourillons, bride et arceau de manutention : sommet à 5 m.
      for(const z of [-1,1]){
        tube(p('cercles'),[[-.96,2.95,z*.89],[-.96,2.95,z*1.40]],[.245,.245],loin?6:20);
        beam(p('chassis'),[-.96,3.0,z*1.34],[-1.28,4.76,z*1.34],.16,.22);
        if(!loin){tube(p('boulons'),[[-.96,2.95,z*1.40],[-.96,2.95,z*1.46]],[.17,.17],12);}
      }
      beam(p('chassis'),[-1.28,4.86,-1.34],[-1.28,4.86,1.34],.24,.28);
      if(!loin){for(const z of [-1.34,1.34])beam(p('cercles'),[-1.28,4.60,z],[-1.28,4.88,z*.70],.13,.14);}
      // Bec réfractaire, chute inclinée portée sur deux pieds et bac de réception.
      trough(p('refractaire'),[.34,3.25,0],[.83,3.18,0],.26,.055);
      const A=[.91,1.66,0],D=[2.29,.47,0];
      trough(p('acier'),A,D,.40,.09);
      for(const x of [1.04,2.05]){const y=1.66-(x-.91)*1.19/1.38-.12;box(p('chassis'),x,.18,0,.24,y-.18,.58);}
      if(!loin){for(const t of [.18,.52,.86]){const q=mix(A,D,t);beam(p('cercles'),add(q,[0,-.17,-.48]),add(q,[0,-.17,.48]),.15,.14);}}
      bain(p('liquide'),loin?10:36,g);
      tube(p('liquide'),[[.33,3.468,0],[.51,3.46,0],[.65,3.45,0],[.76,3.40,0]],[.16,.145,.12,.10],loin?6:10,.30);
      const centres=[],rr=[],segments=loin?3:12;
      for(let i=0;i<=segments;i++){const t=i/segments;centres.push([.67+.51*t,3.445-1.765*t*t,.016*Math.sin(t*T)]);rr.push(.125-.048*t+(!loin?.010*Math.sin(t*T*3):0));}
      tube(p('liquide'),centres,rr,loin?6:12);
      // Le métal épouse le fond du chenal, avec un ménisque et une langue terminale.
      const lit=[],ray=[];for(let i=0;i<=(loin?2:10);i++){const t=i/(loin?2:10);lit.push(add(mix(A,D,t),[0,.045,.02*Math.sin(t*T)]));ray.push(.19+.04*Math.sin(t*Math.PI));}
      tube(p('liquide'),lit,ray,loin?6:12,.20);
      // Le débouché alimente une petite fosse de laitier, contenue dans l'assise.
      tube(p('liquide'),[[2.27,.53,0],[2.38,.34,0],[2.41,.22,.025]],[.11,.075,.05],loin?5:10);
      flake(p('scories'),[2.26,.205,0],.22,.056,.38,g,loin?6:12);
      flake(p('incandescent'),[2.36,.25,.02],.12,.025,.20,g,loin?5:10);
      if(loin){flake(p('incandescent'),[1.13,1.67,0],.15,.025,.13,g,4);return pieces;}
      // Reliefs allongés sur le jet, plus chauds au cœur qu'aux bords.
      for(const z of [-1,1]){
        const path=[],r=[];
        for(let i=0;i<7;i++){const t=.09+.82*i/6;path.push([.67+.51*t,3.445-1.765*t*t,z*(.113-.043*t)+.016*Math.sin(t*T)]);r.push(.020+.005*Math.sin(i));}
        tube(p('incandescent'),path,r,6,.60);
      }
      for(let i=0;i<12;i++){
        const x=-2.1+3.9*g(),z=(i%2?1:-1)*(.60+.55*g());
        flake(p('scories'),[x,.189,z],.05+.10*g(),.012+.024*g(),.04+.06*g(),g,5);
      }
      // Coulures adhérentes à la coque ; écailles de laitier et rivets de réparation.
      for(let i=0;i<32;i++){
        const a=g()*T,y=-.67+1.55*g(),r=.835+(y+.91)*.140;
        const c=pose([r*Math.cos(a),y,r*Math.sin(a)]);
        const len=.06+.22*g(),r2=r-.14*len;
        const u=pose([r2*Math.cos(a+.009),y-len,r2*Math.sin(a+.009)]);
        tube(p(i%3?'rouille':'suie'),[u,c],[.012+.011*g(),.025+.015*g()],5,.28);
      }
      for(let i=0;i<36;i++){
        const a=T*i/36,y=i%2?.28:.94,r=i%2?1.034:1.142;
        const a0=pose([r*Math.cos(a),y,r*Math.sin(a)]),b0=pose([(r+.038)*Math.cos(a),y,(r+.038)*Math.sin(a)]);
        tube(p('boulons'),[a0,b0],[.035,.035],6);
      }
      for(let i=0;i<30;i++){
        const t=g(),sg=i%2?1:-1,q=mix(A,D,t);
        flake(p('scories'),add(q,[.026*(g()-.5),.09,sg*(.28+.07*g())]),.045+.08*g(),.025+.042*g(),.035+.035*g(),g);
      }
      for(let i=0;i<22;i++){
        const a=g()*T,r=.62+.17*g();flake(p('scories'),[-.70+r*Math.cos(a),3.466,r*Math.sin(a)],.045+.09*g(),.025,.04+.06*g(),g);
      }
      for(let i=0;i<12;i++){
        const t=g(),q=mix(A,D,t);flake(p('incandescent'),add(q,[0,.085,.13*(g()-.5)]),.045+.08*g(),.012,.025+.018*g(),g,6);
      }
      // Gouttes de métal, arcs courts autour du point d'impact ; aucune lumière externe requise par la géométrie.
      for(let i=0;i<22;i++){
        const a=g()*T,r=.07+.30*g(),x=1.12+r*Math.cos(a),z=r*Math.sin(a),y=1.70+.30*g();
        flake(p('gouttes'),[x,y,z],.014+.021*g(),.035+.035*g(),.016+.018*g(),g,5);
      }
      for(let i=0;i<12;i++){
        const z=(i%2?1:-1)*(.21+.08*g()),x=.57+.23*g();
        tube(p(i%3?'scories':'gouttes'),[[x,3.39,z],[x+.035,3.20-.16*g(),z+.026]],[.029,.012],5);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
