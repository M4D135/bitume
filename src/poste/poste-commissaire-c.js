(function(B){'use strict';B.poste=B.poste||{};
  const NOM='poste-commissaire-c';
  const palette={
    gris:[26,[.226,.215,.194]], argent:[26,[.270,.253,.225]], sombre:[26,[.153,.143,.126]],
    bout:[26,[.112,.096,.081]], fibre:[26,[.145,.132,.113]],
    zinc:[1.125,[.18,.19,.177]], pli:[1.125,[.145,.154,.144]],
    fer:[1.125,[.089,.083,.073]], socle:[23,[.16,.155,.143]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Primitives convexes, volumes fermés. Normales pondérées par angle et aire, même aux chanfreins.
  function mesh(p,pts,faces){
    const c=mul(pts.reduce(add,[0,0,0]),1/pts.length), n=pts.map(()=>[0,0,0]);
    for(const f of faces){let v=cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]));
      if(dot(v,sub(pts[f[0]],c))<0){[f[1],f[2]]=[f[2],f[1]];v=mul(v,-1);}
      const poids=Math.sqrt(Math.hypot(...v));v=unit(v);for(let j=0;j<3;j++){const i=f[j],a=sub(pts[f[(j+1)%3]],pts[i]),b=sub(pts[f[(j+2)%3]],pts[i]);
        n[i]=add(n[i],mul(v,poids*Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const normals=n.map(unit);for(const [a,b,c] of faces){
      const f=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));
      // Aux plis aigus, ne pas interpoler à travers le revers du volume.
      const normale=i=>dot(normals[i],f)>.04?normals[i]:f;
      p.tri.push([pts[a],pts[b],pts[c],normale(a),normale(b),normale(c)]);
    }
  }
  // 12 triangles sans chanfrein, 28 sur le profil, 60 avec chants haut/bas adoucis.
  function bloc(p,c,d,b=0,complet=false,trans=v=>v){
    const [x,y,z]=d.map(v=>v/2),r=Math.min(b,x*.35,y*.35,z*.35),pts=[],f=[];
    const niveaux=r&&complet?[[-y,r],[-y+r,0],[y-r,0],[y,r]]:[[-y,0],[y,0]];
    for(const [h,retrait] of niveaux){const X=x-retrait,Z=z-retrait,R=r?Math.min(r,X*.4,Z*.4):0;
      const ring=R?[[-X+R,-Z],[X-R,-Z],[X,-Z+R],[X,Z-R],[X-R,Z],[-X+R,Z],[-X,Z-R],[-X,-Z+R]]:[[-X,-Z],[X,-Z],[X,Z],[-X,Z]];
      for(const [u,v] of ring)pts.push(trans(add(c,[u,h,v])));}
    const k=r?8:4,m=niveaux.length;
    for(let j=0;j<m-1;j++)for(let i=0;i<k;i++){const a=j*k+i,b=j*k+(i+1)%k;f.push([a,b,b+k],[a,b+k,a+k]);}
    for(let i=1;i<k-1;i++){f.push([0,i,i+1]);const a=(m-1)*k;f.push([a,a+i,a+i+1]);}
    mesh(p,pts,f);
  }
  function poutre(p,a,b,largeur,epaisseur,relief){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[2])<.9?[0,0,1]:[1,0,0],w)),v=cross(w,u);
    const c=mul(add(a,b),.5);bloc(p,[0,0,0],[largeur,Math.hypot(...sub(b,a)),epaisseur],relief,false,q=>add(c,add(mul(u,q[0]),add(mul(w,q[1]),mul(v,q[2])))));}
  // Éclats de fil : lentilles effilées de très faible hauteur, non plaquées à plat.
  function eclat(p,x,y,z,long,larg,relief,axe,trans=v=>v){const u=axe==='z'?[0,0,long/2]:[long/2,0,0],v=axe==='z'?[larg/2,0,0]:[0,0,larg/2],c=[x,y,z];
    const pts=[sub(c,u),add(c,v),add(c,u),sub(c,v),add(c,[0,relief,0]),sub(c,[0,relief*.3,0])];
    mesh(p,pts.map(trans),[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[1,0,5],[2,1,5],[3,2,5],[0,3,5]]);}
  B.poste[NOM]={placement:{recul:[1.6,4.2],pas:35,souplesse:0,rayon:Math.SQRT2,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[],par=Object.create(null),p=n=>{if(!par[n]){const [mat,couleur]=palette[n];par[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[n]);}return par[n];};
      const bois=()=>['gris','argent','sombre'][Math.floor(r()*3)];
      const box=(n,c,d,b=.006,full=false,t)=>bloc(p(n),c,d,loin?0:b,full&&!loin,t);
      const beam=(n,a,b,w,e)=>poutre(p(n),a,b,w,e,loin?0:.005);
      // Plate-forme à 60 cm, assise de quatre pieds, avec plancher distinct du sol.
      for(const x of [-.80,.30])for(const z of [-.80,.80]){
        box('socle',[x,.025,z],[.18,.05,.18],.008);
        const h=2.53+.19*(x-.49);
        box('gris',[x,(h+.05)/2,z],[.115,h-.05,.115],.008,true);
      }
      box('sombre',[-.27,.45,0],[1.35,.17,1.77],.006);
      if(loin)box('gris',[-.265,.565,0],[1.35,.07,1.86],0);
      else for(let j=0;j<10;j++){
        const z=-.837+j*.186;box(bois(),[-.265,.565,z],[1.35,.07,.180],.003,true);
        for(let k=0;k<3;k++)eclat(p('fibre'),-.70+r()*.86,.6005,z+(r()-.5)*.11,.07+.14*r(),.003+.003*r(),.0016,'x');
      }
      // Façade arrière à claire ligne de joints, abri ouvert sur la piste (+x).
      if(loin)for(let j=0;j<4;j++)box(bois(),[-.862,.796+j*.393,0],[.065,.387,1.73],0);
      else for(let j=0;j<13;j++){
        const y=.659+j*.121;box(bois(),[-.862,y,0],[.065,.116,1.73],.004);
        if(j%2===0)box('fer',[-.898,y,-.75],[.008,.014,.014],0);
        for(let k=0;k<(j%2?1:2);k++){const z=-.60+r()*1.20,h=y+(r()-.5)*.064;
          eclat(p('fibre'),h,.895,z,.16+.26*r(),.004+.004*r(),.002,'z',v=>[-v[1],v[0],v[2]]);
          eclat(p('fibre'),h,-.829,z,.12+.17*r(),.0035,.0015,'z',v=>[v[1],v[0],v[2]]);}
      }
      // Rambardes latérales, deux traverses et montants intermédiaires.
      for(const z of [-.84,.84]){
        for(const y of [.80,1.04,1.48])box(y===1.48?'argent':'gris',[-.25,y,z],[1.17,y===1.48?.085:.10,.076],.006,true);
        if(!loin){for(const x of [-.43,-.05])box('sombre',[x,1.04,z],[.057,.86,.06],.004);
          beam('gris',[-.80,.16,z],[-.43,.49,z],.085,.08);
          beam('gris',[.30,.16,z],[-.07,.49,z],.085,.08);}
      }
      // Garde-corps frontal avec passage central libre de 70 cm.
      for(const z of [-.61,.61]){
        for(const y of [.80,1.48])box(y===1.48?'argent':'gris',[.34,y,z],[.08,.085,.47],.006,true);
        box('gris',[.34,1.04,Math.sign(z)*.36],[.085,.88,.085],.006,true);
      }
      // Quatre girons véritables, deux limons, vis de fixation et mains courantes.
      for(let j=0;j<4;j++){
        const x=.465+j*.15,y=.60-j*.15;
        box(bois(),[x,y-.032,0],[.17,.064,.66],.006,true);
        if(!loin){box('bout',[x+.075,y-.071,0],[.018,.07,.59],.002);
          for(const z of [-.24,.24])box('fer',[x,y+.001,z],[.012,.003,.012],0);
          for(let k=0;k<3;k++)eclat(p('fibre'),x+(r()-.5)*.09,y+.0005,(r()-.5)*.35,.065+.12*r(),.004,.0015,'z');}
      }
      for(const z of [-.28,.28])beam('sombre',[.39,.51,z],[.94,.075,z],.10,.095);
      box('sombre',[.913,.049,0],[.12,.098,.63],0);
      for(const z of [-.365,.365]){
        beam('argent',[.38,1.48,z],[.945,1.03,z],.062,.07);
        box('gris',[.92,.563,z],[.065,.93,.065],.005,true);
      }
      // Toit monopente, 19 % : tôle patinée, débords et larmiers aux chants.
      const pente=v=>[v[0],v[1]+.19*(v[0]-.49),v[2]];
      box('zinc',[-.255,loin?2.57:2.55,0],[1.49,.06,2],.006,true,pente);
      for(const z of [-.96,.96])box('sombre',[-.255,2.484,z],[1.45,.095,.07],.005,true,pente);
      for(const x of [-.96,.45])box('gris',[x,2.475,0],[.075,.095,1.87],.005,true,pente);
      if(!loin){
        for(let j=0;j<8;j++){const z=-.875+j*.25;box('pli',[-.255,2.59,z],[1.49,.02,.023],.003,false,pente);}
        for(const z of [-.78,.78]){beam('sombre',[-.78,2.20,z],[-.45,2.33,z],.07,.07);beam('sombre',[.29,2.39,z],[.02,2.43,z],.07,.07);}
        // Bouts d'assemblage et traces du fil sur les mains courantes.
        for(const z of [-.84,.84])for(let i=0;i<5;i++)eclat(p('fibre'),-.69+i*.20,1.523,z+(r()-.5)*.03,.06+.10*r(),.004,.0014,'x');
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
