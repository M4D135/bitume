(function(B){'use strict';B.poste=B.poste||{};
  // Sonde 50 mm : face tournée vers le pilote (-x), centre à y=25 mm.
  // Echelle de 40 à 130 °C, sans caractères : 250 degrés, un trait par 5 °C.
  const R=.025, TAU=2*Math.PI, CY=R;
  const P=(x,r,a)=>[x,CY+r*Math.cos(a),r*Math.sin(a)];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    if(!na)na=nb=nc=n;
    if(dot(n,na)+dot(n,nb)+dot(n,nc)<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  // Profil fermé (x, rayon), parcouru de l'arrière vers l'avant à l'extérieur.
  // Normales analytiques lissées autour de l'axe, plis conservés entre sections.
  function anneau(p,profil,n){
    const rings=profil.map(([x,r])=>Array.from({length:n},(_,i)=>P(x,r,i*TAU/n)));
    for(let k=0;k<profil.length;k++){
      const l=(k+1)%profil.length,[x,r]=profil[k],[xx,rr]=profil[l];
      const nx=rr-r,nr=x-xx;
      const norm=i=>unit([nx,nr*Math.cos(i*TAU/n),nr*Math.sin(i*TAU/n)]);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;quad(p,rings[k][i],rings[l][i],rings[l][j],rings[k][j],norm(i),norm(i),norm(j),norm(j));
      }
    }
  }
  function disque(p,x0,x1,r,n){
    const A=Array.from({length:n},(_,i)=>P(x0,r,i*TAU/n)),D=Array.from({length:n},(_,i)=>P(x1,r,i*TAU/n));
    const a=P(x0,0,0),d=P(x1,0,0),norm=i=>[0,Math.cos(i*TAU/n),Math.sin(i*TAU/n)];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;face(p,a,A[j],A[i],[-1,0,0],[-1,0,0],[-1,0,0]);
      face(p,d,D[i],D[j],[1,0,0],[1,0,0],[1,0,0]);
      quad(p,A[i],A[j],D[j],D[i],norm(i),norm(j),norm(j),norm(i));
    }
  }
  // Secteur annulaire fermé, épaisseur réelle. Aucune superposition coplanaire.
  function secteur(p,x0,x1,r0,r1,a0,a1,n){
    const pts=Array.from({length:n+1},(_,i)=>{
      const a=a0+(a1-a0)*i/n;return [P(x0,r0,a),P(x0,r1,a),P(x1,r0,a),P(x1,r1,a)];
    });
    for(let i=0;i<n;i++){
      const [a,b,c,d]=pts[i],[e,f,g,h]=pts[i+1];
      quad(p,a,e,f,b);quad(p,c,d,h,g);quad(p,b,f,h,d);quad(p,a,c,g,e);
    }
    const [a,b,c,d]=pts[0],[e,f,g,h]=pts[n];quad(p,a,b,d,c);quad(p,e,g,h,f);
  }
  // Prisme d'un polygone convexe dans le plan du cadran, sens trigonométrique.
  function prisme(p,x0,x1,points){
    const a=points.map(([y,z])=>[x0,CY+y,z]),b=points.map(([y,z])=>[x1,CY+y,z]);
    for(let i=1;i<a.length-1;i++){face(p,a[0],a[i+1],a[i]);face(p,b[0],b[i],b[i+1]);}
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(p,a[i],a[j],b[j],b[i]);}
  }
  function biseau(p,x0,x1,points){
    const centre=points.reduce((s,v)=>[s[0]+v[0]/points.length,s[1]+v[1]/points.length],[0,0]);
    const a=points.map(([y,z])=>[x0,CY+centre[0]+(y-centre[0])*.78,centre[1]+(z-centre[1])*.78]);
    // Un chanfrein fin conserve la silhouette et capte les reflets.
    const b=points.map(([y,z])=>[x0+.00027,CY+y,z]),d=points.map(([y,z])=>[x1,CY+y,z]);
    for(let i=1;i<a.length-1;i++){face(p,a[0],a[i+1],a[i]);face(p,d[0],d[i],d[i+1]);}
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(p,a[i],a[j],b[j],b[i]);quad(p,b[i],b[j],d[j],d[i]);}
  }
  function repere(p,x0,x1,r0,r1,a,largeur){
    const c=Math.cos(a),s=Math.sin(a),q=(r,t)=>[r*c-t*s,r*s+t*c];
    prisme(p,x0,x1,[q(r0,-largeur/2),q(r1,-largeur/2),q(r1,largeur/2),q(r0,largeur/2)]);
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const angle=t=>(-125+(t-40)*250/90)*Math.PI/180;
  B.poste['sonde-eau']={
    placement:{recul:[0,0],pas:.065,souplesse:0,rayon:.025,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,rnd=alea(graine(o.graine)),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-sonde-eau-'+nom,tri:[],mat,couleur,groupe:'sonde-eau'};pieces.push(p);return p;};
      const n=loin?12:80;
      disque(piece('boitier',7.375,[.018,.021,.023]),.0015,.010,.023,loin?12:64);
      anneau(piece('cerclage',7.375,[.026,.028,.030]),loin?[[.002,.024],[-.001,.025],[-.005,.025],[-.006,.022],[-.002,.022]]:
        [[.002,.0237],[.001,.0246],[-.0005,.025],[-.0045,.025],[-.0058,.0243],[-.006,.0222],[-.004,.0217],[-.001,.0217]],n);
      disque(piece('fond',18.125,[.023,.027,.030]),-.0012,.0014,.022,loin?12:64);
      if(!loin)anneau(piece('liseret',1.125,[.20,.22,.24]),[[-.00565,.02315],[-.00622,.0230],[-.00624,.02255],[-.00578,.0224]],64);
      secteur(piece('froid',17,[.025,.20,.53]),-.00131,-.00121,.0191,.0206,angle(40),angle(60),loin?3:20);
      secteur(piece('chaud',17,[.60,.045,.025]),-.00131,-.00121,.0191,.0206,angle(110),angle(130),loin?3:20);
      const graduations=piece('graduations',18.125,[.76,.75,.66]);
      for(let t=40;t<=130;t+=loin?10:5){const majeur=(t-40)%30===0,entier=t%10===0;
        repere(graduations,-.00144,-.00133,majeur?.0147:entier?.0161:.0172,.01895,angle(t),majeur?.00066:entier?.00042:.00025);
      }
      const t=Number.isFinite(o.temperature)?Math.min(130,Math.max(40,o.temperature)):88+(rnd()-.5)*8;
      const a=angle(t),c=Math.cos(a),s=Math.sin(a),q=(r,w)=>[r*c-w*s,r*s+w*c];
      (loin?prisme:biseau)(piece('aiguille',17,[.018,.060,.23]),-.00345,-.00285,[q(-.004,-.001),q(.0146,-.00052),q(.0172,0),q(.0146,.00052),q(-.004,.001)]);
      disque(piece('pivot',1.125,[.16,.19,.23]),-.0041,-.0025,.00175,loin?8:32);
      if(!loin)anneau(piece('col-pivot',1.25,[.11,.14,.18]),[[-.0027,.00215],[-.00375,.00215],[-.00417,.00182],[-.0039,.00172],[-.0027,.00172]],24);
      // Verre plan : le moteur ne fournit pas de matière transparente dans la
      // palette poste. La tranche et deux reflets étroits figurent la vitre,
      // à x constant ; aucun disque opaque ne masque les graduations.
      const verre=piece('verre-plan',1.25,[.25,.31,.36]);
      secteur(verre,-.00535,-.00520,.0211,.02145,-1.02,-.20,loin?2:24);
      if(!loin)secteur(verre,-.00535,-.00520,.0211,.02135,2.1,2.6,14);
      if(!loin){
        // Pictogramme générique de liquide : thermomètre et deux ondes, sans texte.
        const picto=piece('liquide',18.125,[.30,.32,.31]);
        const trait=(y,z,yy,zz,w)=>{
          const l=Math.hypot(yy-y,zz-z),ny=-(zz-z)*w/(2*l),nz=(yy-y)*w/(2*l);
          prisme(picto,-.00140,-.00123,[[y-ny,z-nz],[yy-ny,zz-nz],[yy+ny,zz+nz],[y+ny,z+nz]]);
        };
        trait(-.0100,0,-.0060,0,.00048);
        for(const y of [-.0112,-.0125])for(let i=0;i<4;i++){
          const z=-.004+i*.002,yy=y+(i%2?.00052:0),yyy=y+(i%2?0:.00052);
          trait(yy,z+.00006,yyy,z+.00194,.00030);
        }
        const grain=piece('grain',18.125,[.040,.044,.047]);
        for(let i=0;i<80;i++){
          const a=rnd()*TAU,r=.003+Math.sqrt(rnd())*.0105;
          if(Math.abs(Math.sin(a-angle(t)))<.12)continue;
          const y=r*Math.cos(a),z=r*Math.sin(a),w=.000025+rnd()*.000045;
          prisme(grain,-.00122,-.001201,[[y-w,z-w],[y+w,z-w],[y,z+w]]);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
