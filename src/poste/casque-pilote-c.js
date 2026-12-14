(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='casque-pilote-c', TAU=2*Math.PI;
  const palette={coque:[16,[.72,.62,.50]],filets:[16,[.42,.022,.016]],visiere:[16,[.027,.033,.039]],joint:[7.25,[.022,.024,.027]],nuque:[7.375,[.035,.037,.039]],event:[17,[.29,.245,.19]],ouies:[7,[.009,.010,.011]],platine:[7.375,[.042,.045,.048]],axe:[1.125,[.34,.29,.25]],vis:[1.25,[.48,.46,.42]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  // y, demi-longueur, demi-largeur, centre longitudinal : mentonnière avancée,
  // tempes resserrées, front fuyant et calotte ovoïde. Toutes les cotes en m.
  const profil=[[.004,.094,.084,.009],[.010,.113,.099,.009],[.024,.134,.112,.009],[.047,.149,.121,.005],[.074,.157,.125,.009],[.100,.158,.128,.008],[.121,.151,.129,.003],[.136,.143,.129,-.002],[.159,.140,.130,-.004],[.184,.139,.129,-.006],[.206,.137,.126,-.007],[.220,.132,.122,-.009],[.235,.123,.114,-.010],[.252,.110,.102,-.012],[.269,.091,.084,-.014],[.282,.070,.065,-.015],[.292,.047,.045,-.016],[.298,.025,.025,-.016]];
  function maillage(piece,p,f){
    const volume=f.reduce((s,[a,b,c])=>s+dot(p[a],cross(p[b],p[c])),0);
    if(volume<0) f=f.map(([a,b,c])=>[a,c,b]);
    const normales=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),v=sub(p[t[(j+2)%3]],p[a]);
        normales[a]=add(normales[a],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      return n;
    });
    const lisses=normales.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(lisses[j],faces[i])>.05?lisses[j]:faces[i])]));
  }
  function anneaux(piece,rows,deb,fin,boucle=false){
    const n=rows[0].length,p=rows.flat(),f=[];
    for(let k=0;k<rows.length-(boucle?0:1);k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%rows.length)*n+(i+1)%n,d=((k+1)%rows.length)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    if(!boucle){const a=p.push(deb)-1,b=p.push(fin)-1,last=(rows.length-1)*n;
      for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a,j,i],[b,last+i,last+j]);}}
    maillage(piece,p,f);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const pieces=[],table=Object.create(null);
    const piece=k=>table[k]||(pieces.push(table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat:palette[k][0],couleur:palette[k][1].slice(),groupe:NOM}),table[k]);
    const pr=loin?profil.filter((_,i)=>[0,2,4,6,9,10,12,14,15,17].includes(i)):profil;
    const n=loin?12:36;
    function surface(t,h,d=0){
      let i=1;while(i<pr.length-1&&pr[i][0]<h)i++;
      const a=pr[i-1],b=pr[i],v=Math.max(0,Math.min(1,(h-a[0])/(b[0]-a[0])));
      const lerp=k=>a[k]+(b[k]-a[k])*v;
      const c=Math.cos(t),s=Math.sin(t),front=Math.max(0,c);
      // Léger méplat des joues, sans cassure à la jonction arrière.
      const rx=lerp(1),rz=lerp(2),cx=lerp(3),jaw=Math.max(0,1-Math.abs(h-.080)/.064);
      const lift=.023*Math.pow(Math.max(0,-c),2)*Math.max(0,1-h/.105);
      return [cx+(rx+d)*c+.008*jaw*front*front,h+lift,(rz+d)*s*(1+.035*jaw*front)];
    }
    const ring=(h,d=0)=>Array.from({length:n},(_,i)=>surface(i*TAU/n,h,d));
    // Coque fermée : cavité du cou remontant dans le calotin, pas de disque au sol.
    const externe=pr.map(r=>ring(r[0]));
    const entree=ring(.004,-.012).map(v=>[v[0],v[1]-.004,v[2]]);
    const interne=loin?[entree,ring(.100,-.037)]:[entree,ring(.024,-.022),ring(.100,-.037),ring(.184,-.055)];
    anneaux(piece('coque'),[...externe.reverse(),...interne],[-.016,.301,0],[-.012,.230,0]);
    // Bourrelet de nuque à section réellement arrondie.
    const basNuque=ring(.004,-.006).map(v=>[v[0],v[1]-.004,v[2]]);
    const bordNuque=ring(.004,.001).map(v=>[v[0],v[1]-.003,v[2]]);
    anneaux(piece('nuque'),loin?[basNuque,bordNuque,ring(.010,.001)]:[basNuque,bordNuque,ring(.010,.001),ring(.010,-.006)],null,null,true);
    // Deux filets continus : géométrie fermée submillimétrique, pas de texture.
    for(const h of [.223,.235]){
      const a=ring(h,.00045),b=ring(h+.0038,.00045);
      anneaux(piece('filets'),loin?[ring(h+.0019,-.0004),a,b]:[ring(h,-.0003),a,b,ring(h+.0038,-.0003)],null,null,true);
    }
    // Visière et joint sont deux volumes indépendants. Les coins sont arrondis
    // en plan et en hauteur ; la surface suit le bombé des tempes.
    function panneau(k,offset,extra,uN,vN){
      const p=[],f=[],w=uN+1,stride=w*(vN+1);
      for(let couche=0;couche<2;couche++)for(let j=0;j<=vN;j++)for(let i=0;i<=uN;i++){
        const u=2*i/uN-1,v=j/vN,coin=Math.pow(Math.abs(2*v-1),5);
        const t=u*(1.46+extra*3-.115*coin);
        const bas=.132-extra+.012*u*u,haut=.208+extra-.014*u*u;
        p.push(surface(t,bas+(haut-bas)*v,offset+(couche?-.002:0)));
      }
      for(let j=0;j<vN;j++)for(let i=0;i<uN;i++){
        const a=j*w+i,b=a+1,c=b+w,d=a+w;
        f.push([a,b,c],[a,c,d],[a+stride,c+stride,b+stride],[a+stride,d+stride,c+stride]);
      }
      const contour=[];for(let i=0;i<=uN;i++)contour.push(i);
      for(let j=1;j<=vN;j++)contour.push(j*w+uN);
      for(let i=uN-1;i>=0;i--)contour.push(vN*w+i);
      for(let j=vN-1;j>0;j--)contour.push(j*w);
      contour.forEach((a,i)=>{const b=contour[(i+1)%contour.length];f.push([b,a,a+stride],[b,a+stride,b+stride]);});
      maillage(piece(k),p,f);
    }
    panneau('joint',.0035,.0045,loin?8:24,loin?2:3);
    panneau('visiere',.0065,0,loin?8:28,loin?2:5);
    // Plaquettes moulées en superellipse, successivement embase, flanc et chanfrein.
    function plaquette(k,t,h,dt,dh,base,relief,seg,forme=1){
      const couches=loin?[[1,base],[.85,base+relief]]:[[.91,base],[1,base+relief*.28],[.88,base+relief],[.69,base+relief*1.07]];
      const rows=couches.map(([r,d])=>Array.from({length:seg},(_,i)=>{
        const a=i*TAU/seg,C=Math.cos(a),S=Math.sin(a),signe=(x)=>Math.sign(x)*Math.pow(Math.abs(x),forme);
        return surface(t+dt*r*signe(C),h+dh*r*signe(S),d);
      }));
      anneaux(piece(k),rows,surface(t,h,base),surface(t,h,base+relief*1.07));
    }
    // Les bouches ont un vrai rebord annulaire ; leur fond noir est en retrait.
    function bouche(t,h,dt,dh,forme){
      const seg=10;
      if(!loin){
        const rows=[[1,.0005],[1,.0021],[.88,.0035],[.66,.0035],[.61,.0005]].map(([r,d])=>
          Array.from({length:seg},(_,i)=>{const a=i*TAU/seg,C=Math.cos(a),S=Math.sin(a),signe=x=>Math.sign(x)*Math.pow(Math.abs(x),forme);return surface(t+dt*r*signe(C),h+dh*r*signe(S),d);}));
        anneaux(piece('event'),rows,null,null,true);
      }
      plaquette('ouies',t,h,dt*.72,dh*.72,loin?.003:.0007,loin?.0015:.0010,loin?6:10,forme);
    }
    for(const t of [-.40,0,.40])bouche(t,.079,.157,.010,.55);
    if(!loin)for(const t of [-.55,.55])bouche(t,.258,.115,.013,.60);
    // Pivots latéraux concentriques, caches en polymère, rondelles alu,
    // tête de vis centrale et deux micro-fixations sur chaque flasque.
    for(const s of [-1,1]){
      const t=s*1.43,h=.165;
      plaquette('platine',t,h,.194,.024,.005,.004,loin?8:16);
      plaquette('axe',t,h,.117,.014,.010,.003,loin?6:12);
      if(!loin){
        plaquette('vis',t,h,.042,.005,.013,.0017,10);
        plaquette('ouies',t,h,.026,.0009,.0146,.0005,6,.45);
        for(const dh of [-.017,.017])plaquette('vis',t+s*.025,h+dh,.021,.0025,.010,.0013,6);
      }
    }
    if(!loin)plaquette('platine',.16,.132,.062,.004,.0068,.0025,10,.55);
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.36,souplesse:0,rayon:.19,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
