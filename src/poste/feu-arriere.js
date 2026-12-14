(function(B){'use strict';
  B.poste=B.poste||{};
  // Feu de pluie autonome : x avant, face optique vers -x, cotes en mètres.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 165;
  }
  function alea(g){let s=seed(g);return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux CCW vus depuis +x. Le profil progresse dans le sens +x.
  // Les normales des flancs sont pondérées par angle, les bouchons restent plats.
  function loft(p,rings){
    const n=rings[0].length,k=rings.length,pts=rings.flat(),norm=pts.map(()=>[0,0,0]),faces=[];
    function face(a,b,c){
      const ids=[a,b,c],normal=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(pts[ids[(j+1)%3]],pts[i]),v=sub(pts[ids[(j+2)%3]],pts[i]);
        norm[i]=add(norm[i],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      faces.push(ids);
    }
    for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
      face(a,b,c);face(a,c,d);
    }
    const smooth=norm.map(unit);
    for(const f of faces)p.tri.push([...f.map(i=>pts[i]),...f.map(i=>smooth[i])]);
    for(const end of [0,k-1]){
      const r=rings[end],c=mul(r.reduce(add,[0,0,0]),1/n);
      for(let i=0;i<n;i++){
        const a=r[i],b=r[(i+1)%n],t=end?[c,a,b]:[c,b,a];
        const q=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        p.tri.push([...t,q,q,q]);
      }
    }
  }
  // Rectangle à quatre coins arrondis ; chaque profil a les mêmes correspondances.
  function rectangle(x,cy,cz,hy,hz,r,s){
    if(s===0)return [[x,cy+hy,cz+hz],[x,cy-hy,cz+hz],[x,cy-hy,cz-hz],[x,cy+hy,cz-hz]];
    const ring=[];
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2,yy=cy+(j===0||j===3?1:-1)*(hy-r),zz=cz+(j<2?1:-1)*(hz-r);
      for(let i=0;i<=s;i++){
        const t=a+i*Math.PI/(2*s);
        ring.push([x,yy+r*Math.cos(t),zz+r*Math.sin(t)]);
      }
    }
    return ring;
  }
  function plaque(p,cy,cz,profiles,s,transform){
    const rings=profiles.map(([x,hy,hz,r])=>rectangle(x,cy,cz,hy,hz,r,s));
    loft(p,transform?rings.map(r=>r.map(transform)):rings);
  }
  function rond(p,cy,cz,profiles,n,phase=0){
    loft(p,profiles.map(([x,r])=>Array.from({length:n},(_,i)=>{const a=phase+i*TAU/n;return [x,cy+r*Math.cos(a),cz+r*Math.sin(a)];})));
  }
  function cable(p,points,r,n){
    const rings=points.map((c,i)=>{
      const axis=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
      const u=unit(cross([0,0,1],axis)),v=cross(axis,u);
      return Array.from({length:n},(_,j)=>{const a=j*TAU/n;return add(c,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));});
    });
    loft(p,rings);
  }
  B.poste['feu-arriere']={
    placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.11,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine),e=clamp(o.emission);
      const pieces=[];
      function piece(nom,mat,couleur,lum=false){
        const p={nom:'poste-feu-arriere-'+nom,tri:[],mat,couleur,groupe:'feu-arriere'};
        // emission est le contrat de la pièce ; emissive est le champ du renderer FERRO.
        if(lum){p.emission=e;p.emissive=e;}
        pieces.push(p);return p;
      }
      const inox=piece('support-inox',1.125,[.47,.49,.50]);
      const corps=piece('boitier',7.375,[.018,.021,.024]);
      const joint=piece('joint',7.25,[.009,.010,.011]);
      const lentille=piece('lentille-rouge',16,[.32,.006,.010],true);
      const stries=piece('stries-optiques',16,[.39,.008,.012],true);
      const gaine=piece('cable',7.25,[.026,.028,.031]);
      const vis=piece('visserie-inox',1.25,[.56,.57,.58]);
      const s=loin?1:4;
      // Support plié : platine verticale et semelle au sol, attaches à gauche/droite.
      plaque(inox,.052,0,loin?[[.008,.048,.066,.007],[.013,.048,.066,.007]]:
        [[.008,.047,.065,.006],[.0087,.048,.066,.007],[.0123,.048,.066,.007],[.013,.047,.065,.006]],s);
      plaque(inox,0,0,loin?[[-.005,.020,.060,.005],[0,.020,.060,.005]]:
        [[-.005,.019,.059,.004],[-.0043,.020,.060,.005],[-.0007,.020,.060,.005],[0,.019,.059,.004]],loin?0:3,
        p=>[.028+p[1],-p[0],p[2]]);
      // Coque moulée et lèvre étanche, faces arrière maintenues dans la platine.
      plaque(corps,.061,0,loin?[[-.029,.041,.054,.010],[.009,.040,.053,.010]]:
        [[-.030,.039,.052,.009],[-.027,.041,.054,.011],[-.022,.042,.055,.012],[.005,.040,.053,.010],[.009,.037,.050,.009]],s);
      plaque(joint,.061,0,loin?[[-.033,.040,.053,.010],[-.028,.040,.053,.010]]:
        [[-.033,.039,.052,.010],[-.032,.0405,.0535,.011],[-.029,.0405,.0535,.011],[-.028,.040,.053,.010]],loin?1:3);
      // Polycarbonate rouge, bombé au bord ; les prismes sont des volumes, pas une texture.
      plaque(lentille,.061,0,loin?[[-.044,.035,.048,.009],[-.032,.039,.052,.010]]:
        [[-.044,.034,.047,.009],[-.043,.036,.049,.010],[-.040,.038,.051,.011],[-.034,.039,.052,.011],[-.032,.039,.052,.011]],s);
      const nb=loin?4:12;
      for(let i=0;i<nb;i++){
        const t=(i-(nb-1)/2)/((nb-1)/2),y=.061+.030*t,w=.044-.005*Math.pow(Math.abs(t),4);
        const h=loin?.0032:.00260;
        plaque(stries,y,0,loin?[[-.046,h,w,.001],[-.043,h,w,.001]]:
          [[-.046,h*.58,w-.0015,.001],[-.0458,h*.85,w-.0007,.0014],[-.045,h,w,.0018],[-.043,h,w,.0018]],loin?0:2);
      }
      // Têtes hexagonales visibles sur les oreilles de fixation, rondelles au LOD0.
      for(const z of [-.059,.059]){
        if(!loin)rond(vis,.057,z,[[.0045,.0058],[.0055,.0063],[.008,.0063]],12);
        rond(vis,.057,z,loin?[[.001,.004],[.008,.004]]:
          [[.001,.0035],[.002,.0045],[.005,.0045],[.006,.0035]],6,TAU*r());
        if(!loin){
          rond(vis,.057,z,[[.013,.0057],[.014,.0057]],10);
          rond(vis,.057,z,[[.014,.0038],[.015,.0045],[.018,.0045]],6,Math.PI/6);
        }
      }
      // Gaine avec sortie arrière et courbe libre ; les cotes d'ancrage ne varient pas.
      const dz=(r()-.5)*.009;
      const chemin=[[.012,.076,.022],[.020,.076,.022],[.030,.072,.022+dz*.15],[.041,.063,.022+dz*.35],[.051,.049,.022+dz*.60],[.061,.035,.022+dz*.83],[.072,.026,.022+dz],[.080,.024,.022+dz],[.086,.024,.022+dz]];
      if(!loin){
        rond(joint,.076,.022,[[.012,.006],[.015,.007],[.019,.0055],[.021,.0035]],12);
        cable(gaine,chemin,.0032,10);
        const connecteur=piece('connecteur',7.375,[.042,.045,.048]);
        rond(connecteur,.024,.022+dz,[[.083,.0032],[.085,.0045],[.087,.0045],[.088,.0055],[.096,.0055],[.098,.0047]],10,Math.PI/10);
      }else cable(gaine,[chemin[0],chemin[2],chemin[4],chemin[8]],.0032,5);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
