(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Face visible +x, y haut, z droite. Largeur totale 100 mm.
  const R = .006, H = R, D = .088 / 3, TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v/Math.hypot(...a));
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const fin = (v,d) => typeof v === 'number' && Number.isFinite(v) ? v : d;
  const centre = i => -.044+i*D;

  // Normales pondérées par angle, indépendantes de la diagonale des facettes.
  function piece(nom, mat, couleur, p, f) {
    const n = p.map(() => [0,0,0]);
    for (const t of f) {
      const face = unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for (let j=0;j<3;j++) {
        const i=t[j], a=sub(p[t[(j+1)%3]],p[i]), b=sub(p[t[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for (let k=0;k<3;k++) n[i][k]+=face[k]*angle;
      }
    }
    const l=n.map(unit);
    return {nom:'poste-stepper-'+nom,tri:f.map(t=>[...t.map(i=>p[i]),...t.map(i=>l[i])]),
      mat,couleur:couleur.slice(),groupe:'stepper'};
  }

  // Le contour tourne de +z vers +y. Le profil de révolution parcourt
  // l'extérieur de l'arrière vers l'avant ; un anneau revient par l'intérieur.
  function tour(nom,z,n,profil,anneau,mat,couleur) {
    const p=[], f=[], m=profil.length;
    for (const [x,r] of profil) for (let j=0;j<n;j++) {
      const a=j*TAU/n;
      p.push([x,H+r*Math.sin(a),z+r*Math.cos(a)]);
    }
    for (let k=0;k<m-(anneau?0:1);k++) for (let j=0;j<n;j++) {
      const a=k*n+j,b=((k+1)%m)*n+j,c=((k+1)%m)*n+(j+1)%n,d=k*n+(j+1)%n;
      f.push([a,b,c],[a,c,d]);
    }
    if (!anneau) {
      const k=(m-1)*n;
      if(n>4) {
        const a=p.length,b=a+1;
        p.push([profil[0][0],H,z],[profil[m-1][0],H,z]);
        for(let j=0;j<n;j++) { const l=(j+1)%n; f.push([a,j,l],[b,k+l,k+j]); }
      } else for(let j=1;j<n-1;j++) f.push([0,j,j+1],[k,k+j+1,k+j]);
    }
    return piece(nom,mat,couleur,p,f);
  }

  function disque(nom,z,n,r,loin,mat,couleur) {
    return tour(nom,z,n,loin?[[0,r],[.0018,r]]:
      [[0,r],[.00128,r],[.0018,r-.00042]],false,mat,couleur);
  }

  function bague(nom,z,n,ri,loin,mat,couleur) {
    const profil=loin?[[0,R],[.0018,R],[.0018,ri],[0,ri]]:
      [[0,R-.00028],[.00028,R],[.00136,R],[.0018,R-.00044],[.0018,ri],[0,ri]];
    return tour(nom,z,n,profil,true,mat,couleur);
  }

  // Rail à section octogonale (chanfrein), réduit à un prisme au LOD 1.
  function liaison(i,loin,active) {
    const h=.00049, x=.00112, b=.00014;
    const s=loin?[[0,-h],[x,-h],[x,h],[0,h]]:
      [[0,-h+b],[b,-h],[x-b,-h],[x,-h+b],[x,h-b],[x-b,h],[b,h],[0,h-b]];
    const z0=centre(i)+R-.00022,z1=centre(i+1)-R+.00022;
    const p=[z0,z1].flatMap(z=>s.map(([x,y])=>[x,H+y,z]));
    const n=s.length,f=[];
    for (let j=0;j<n;j++) {
      const k=(j+1)%n;
      f.push([j,k,k+n],[j,k+n,j+n]);
    }
    for (let j=1;j<n-1;j++) f.push([0,j+1,j],[n,n+j,n+j+1]);
    return piece('liaison-'+i,active?17:7.375,active?[.56,.19,.018]:[.12,.085,.057],p,f);
  }

  B.poste['stepper'] = {
    placement:{recul:[0,0],pas:.1,souplesse:0,rayon:.051,raccord:0},
    // etape : indice courant 0..3 ; temps : secondes, cycle de 1,2 s.
    // Le temps est fourni par l'appelant, jamais par une horloge interne.
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1,n=loin?4:20;
      const etape=clamp(Math.trunc(fin(o.etape,1)),0,3);
      const phase=((fin(o.temps,0)%1.2)+1.2)%1.2/1.2;
      const pulse=.5-.5*Math.cos(TAU*phase);
      const ambre=[.84,.285,.025], futur=[.27,.18,.105];
      const vif=[.72+.28*pulse,.245+.22*pulse,.018+.043*pulse];
      const pieces=[];
      for (let i=0;i<3;i++) pieces.push(liaison(i,loin,i<etape));
      for (let i=0;i<4;i++) {
        const z=centre(i),nom='point-'+i+'-';
        if(i<etape) pieces.push(disque(nom+'atteint',z,n,R,loin,17,ambre));
        else if(i>etape) pieces.push(bague(nom+'futur',z,n,.00472,loin,1.125,futur));
        else if(loin) pieces.push(disque(nom+'courant',z,n,R,loin,16,vif));
        else {
          pieces.push(bague(nom+'courant',z,n,.00455,false,16,vif));
          pieces.push(disque(nom+'coeur',z,n,.00305+.00048*pulse,false,16,
            [.54+.42*pulse,.17+.28*pulse,.015+.045*pulse]));
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
