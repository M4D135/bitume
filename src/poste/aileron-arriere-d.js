(function(B){'use strict';B.poste=B.poste||{};
  // 0578 D : aileron bas, x avant, y haut, z droite. Teintes linéaires.
  const NOM='aileron-arriere-d', TAU=2*Math.PI;
  const palette={blanc:[16,[.78,.74,.66]],rouge:[16,[.42,.022,.016]],
    filet:[16,[.46,.025,.018]],mat:[7.125,[.036,.039,.043]],
    acier:[1.125,[.34,.29,.25]],joint:[7,[.027,.023,.020]],
    poussiere:[18.125,[.28,.20,.14]],eclat:[7,[.079,.070,.062]],
    rougeUse:[17,[.31,.048,.031]],blancUse:[17,[.53,.47,.39]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Loft fermé : une section par station, caps séparés par un pli.
  // Normales par angle, lissées seulement entre faces de même orientation.
  function loft(p,anneaux){
    const k=anneaux[0].length,n=anneaux.length,pts=anneaux.flat(),f=[];
    const cap=(r)=>{const a=anneaux[r],c=[0,0,0];for(const v of a)for(let j=0;j<3;j++)c[j]+=v[j]/k;
      const idx=pts.push(c)-1;for(let j=0;j<k;j++){const a=r*k+j,b=r*k+(j+1)%k;f.push(r===0?[idx,b,a]:[idx,a,b]);}};
    for(let i=0;i<n-1;i++)for(let j=0;j<k;j++){const a=i*k+j,b=i*k+(j+1)%k,c=b+k,d=a+k;f.push([a,b,c],[a,c,d]);}
    cap(0);cap(n-1);
    const centre=[0,0,0];for(const v of pts)for(let j=0;j<3;j++)centre[j]+=v[j]/pts.length;
    // Le volume signé inverse tout le loft d'un bloc : pas de retournement
    // individuel sur un profil cambré, même si sa section n'est pas convexe.
    let volume=0;for(const [a,b,c] of f)volume+=dot(sub(pts[a],centre),cross(sub(pts[b],centre),sub(pts[c],centre)));
    if(volume<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    const adj=pts.map(()=>[]),ns=[];
    for(let i=0;i<f.length;i++){
      const t=f[i],nn=cross(sub(pts[t[1]],pts[t[0]]),sub(pts[t[2]],pts[t[0]]));
      const u=unit(nn);ns.push(u);
      for(let j=0;j<3;j++){const a=t[j],v=sub(pts[t[(j+1)%3]],pts[a]),w=sub(pts[t[(j+2)%3]],pts[a]);adj[a].push([i,Math.atan2(Math.hypot(...cross(v,w)),dot(v,w))]);}
    }
    for(let i=0;i<f.length;i++){
      const t=f[i],u=ns[i],norm=t.map(a=>{const s=[0,0,0];for(const [j,w] of adj[a])if(dot(u,ns[j])>.57)for(let c=0;c<3;c++)s[c]+=ns[j][c]*w;return unit(s);});
      p.tri.push([...t.map(a=>pts[a]),...norm]);
    }
  }
  // Profil dissymétrique, bord d'attaque arrondi, fuite affinée. Le filet
  // est une partie du profil, non une couche superposée (pas de z-fighting).
  function aile(p,x0,x1,y0,y1,ep,zs,na,t0=0,t1=1){
    const h=t=>Math.sqrt(Math.max(0,4*t*(1-t)))*ep*(.68-.24*t);
    const ts=Array.from({length:na+1},(_,i)=>t0+(t1-t0)*(1-Math.cos(i*Math.PI/na))/2);
    const haut=ts.map(t=>[t,h(t)*.66]);
    const bas=ts.slice().reverse().filter(t=>t!==0&&t!==1).map(t=>[t,-h(t)]);
    loft(p,zs.map(z=>haut.concat(bas).map(([t,d])=>[
      x0+(x1-x0)*t,y0+(y1-y0)*t-.009*Math.sin(Math.PI*t)+.002*(z/.509)**2+d,z])));
  }
  // Profil des dérives : 450 × 420 mm, angle avant inférieur chanfreiné.
  const contour=[[-.225,.154],[-.213,.14],[.102,.14],[.190,.159],[.225,.220],
    [.225,.527],[.211,.56],[-.185,.56],[-.216,.541],[-.225,.512]];
  function derive(p,sgn,loin){
    const c=contour;
    const layers=loin?[[-.006,1],[.006,1]]:[[-.006,.984],[-.0056,.994],[-.0045,1],[.0045,1],[.0056,.994],[.006,.984]];
    loft(p,layers.map(([d,s])=>c.map(([x,y])=>[x*s,.35+(y-.35)*s,sgn*(.515+d)])));
  }
  // Platine, mât profilé en goutte, rondelles et vis : volumes fermés.
  function ellipse(p,axis,c0,c1,r0,r1,k){
    const ring=(c,r)=>Array.from({length:k},(_,i)=>{const a=i*TAU/k,v=c.slice();v[(axis+1)%3]+=r[0]*Math.cos(a);v[(axis+2)%3]+=r[1]*Math.sin(a);return v;});
    loft(p,[ring(c0,r0),ring(c1,r1)]);
  }
  function mat(p,loin){
    const sections=[[.012,-.018,.081,.033],[.09,-.011,.064,.027],[.27,.011,.053,.025],[.386,.022,.049,.025]];
    loft(p,(loin?[sections[0],sections[3]]:sections).map(([y,x,l,w])=>Array.from({length:loin?8:16},(_,i)=>{const a=i*TAU/(loin?8:16);return [x+l*Math.cos(a),y,w*Math.sin(a)*(.85+.15*Math.cos(a))];})));
  }
  // Micro éclats plats en relief submillimétrique, non répétitifs.
  function ecaille(p,x,y,z,sgn,rx,ry,r){
    const a0=(r()-.5)*.8,formes=Array.from({length:5},(_,i)=>{const a=i*TAU/5+a0,k=.73+.27*r();return [rx*k*Math.cos(a),ry*k*Math.sin(a)];});
    const ring=d=>formes.map(([u,v])=>[x+u,y+v,z+sgn*d]);
    loft(p,[ring(0),ring(.00026+.0001*r())]);
  }
  // Projection sur le bord avant : le relief érodé reste sous le millimètre.
  function bordUse(p,y,z,r,ry,rz){
    const ring=d=>Array.from({length:5},(_,i)=>{const a=i*TAU/5;return [.2248+d,y+ry*Math.cos(a),z+rz*Math.sin(a)];});
    loft(p,[ring(0),ring(.00035+r()*.00012)]);
  }
  // Poussière et petits impacts sur le blanc ; placés sur la surface
  // réellement triangulée (interpolation des stations du profil). 
  function blancY(x,z){
    const t=(.225-x)/.29,ts=Array.from({length:17},(_,i)=>(1-Math.cos(i*Math.PI/16))/2);
    const h=t=>.375+.027*t-.009*Math.sin(Math.PI*t)+.035*Math.sqrt(4*t*(1-t))*(.68-.24*t)*.66;
    let i=1;while(i<16&&ts[i]<t)i++;
    const a=ts[i-1],b=ts[i],u=(t-a)/(b-a),zs=[0,.30,.47,.509],zz=Math.abs(z);
    let j=1;while(j<3&&zs[j]<zz)j++;
    const c=zs[j-1],d=zs[j],v=(zz-c)/(d-c);
    return h(a)+(h(b)-h(a))*u+.002*(c*c+(d*d-c*c)*v)/(.509*.509);
  }
  function trace(p,x,z,rx,rz,r){
    const ring=d=>Array.from({length:5},(_,i)=>{const a=i*TAU/5,u=x+rx*Math.cos(a),v=z+rz*Math.sin(a);return [u,blancY(u,v)+d,v];});
    loft(p,[ring(-.00018),ring(.00025+r()*.00010)]);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:.58,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[],table=Object.create(null),p=nom=>{if(!table[nom]){const [mat,couleur]=palette[nom];table[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[nom]);}return table[nom];};
      const zs=loin?[-.509,0,.509]:[-.509,-.47,-.30,0,.30,.47,.509];
      aile(p('blanc'),.225,-.065,.375,.402,.035,zs,loin?8:16);
      aile(p('filet'),-.081,-.221,.408,.530,.019,zs,loin?4:8,0,.18);
      aile(p('blanc'),-.081,-.221,.408,.530,.019,zs,loin?6:12,.18,1);
      for(const s of [-1,1])derive(p('rouge'),s,loin);
      mat(p('mat'),loin);
      ellipse(p('joint'),1,[-.018,0,0],[-.018,.012,0],[.048,.095],[.048,.095],loin?8:20);
      ellipse(p('mat'),1,[-.018,.012,0],[-.018,.019,0],[.043,.089],[.041,.087],loin?8:20);
      for(const s of [-1,1])for(const x of [-.13,.14]){
        const y=x<0?.447:.373;
        ellipse(p('acier'),2,[x,y,s*.521],[x,y,s*.5245],[.008,.008],[.006,.006],loin?6:12);
        if(!loin)ellipse(p('joint'),2,[x,y,s*.5245],[x,y,s*.525],[.0023,.0023],[.0021,.0021],6);
      }
      if(!loin){
        for(const z of [-.030,.030])for(const x of [-.075,.039])ellipse(p('acier'),1,[x,.019,z],[x,.024,z],[.006,.006],[.005,.005],8);
        for(const s of [-1,1]){
          for(let i=0;i<14;i++){const x=-.20+.39*r(),y=.159+.018*r();ecaille(p(i%3===0?'eclat':'rougeUse'),x,y,s*.5209,s,.002+.006*r(),.0007+.0016*r(),r);}
          for(let i=0;i<9;i++){const x=-.177+.36*r(),y=.53+.012*r();ecaille(p(i%3===0?'eclat':'poussiere'),x,y,s*.5209,s,.0014+.004*r(),.0006+.0011*r(),r);}
          for(let i=0;i<5;i++){const x=.15+.035*r(),y=.235+.10*r();ecaille(p('rougeUse'),x,y,s*.5209,s,.0009+.002*r(),.002+.004*r(),r);}
          // Rayures verticales localisées sur l'arête avant, comme sur la 01.
          for(let i=0;i<7;i++)bordUse(p(i%3===0?'eclat':'poussiere'),.475+.043*r(),s*(.515+.004*(r()-.5)),r,.002+.006*r(),.0004+.0007*r());
          for(let i=0;i<8;i++)ecaille(p(i%3===0?'eclat':'poussiere'),.208+.008*r(),.477+.039*r(),s*.5209,s,.0007+.0018*r(),.002+.008*r(),r);
          for(let i=0;i<9;i++)trace(p(i%3===0?'poussiere':'blancUse'),.153+.046*r(),s*(.40+.085*r()),.001+.003*r(),.0008+.0025*r(),r);
          // Fixations intérieures légèrement saillantes, à la racine des plans.
          for(const [x,y] of [[.14,.373],[-.13,.447]])ellipse(p('acier'),2,[x,y,s*.509],[x,y,s*.506],[.006,.006],[.0045,.0045],8);
        }
      }else{
        // Même graine : teinte géométrique de deux marques de bord au LOD.
        for(const s of [-1,1])ecaille(p('rougeUse'),-.11+.18*r(),.175,s*.5209,s,.005,.0015,r);
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
