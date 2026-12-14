(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'vibreur-courbe-b', R = 12, TAU = 2 * Math.PI;
  const PALETTE = {
    rouge: [18.125, [.34, .040, .028]],
    ivoire: [18.125, [.60, .52, .43]],
    rougePatine: [18.125, [.30, .047, .032]],
    ivoirePatine: [18.125, [.55, .47, .39]],
    joint: [7, [.052, .044, .036]],
    beton: [23, [.27, .23, .19]],
    granulat: [23, [.42, .37, .30]],
    gomme: [7, [.12, .102, .084]],
    rougeUse: [18.125, [.27, .068, .042]],
    blancUse: [18.125, [.48, .41, .34]]
  };
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const centre = p => [0,1,2].map(i => p.reduce((s,v) => s+v[i],0)/p.length);
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 378;
  }
  function alea(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Arc mesuré sur l'axe du vibreur ; côté route = z positif.
  const repere = (s,z,y) => [(R+z)*Math.sin(s/R),y,(R+z)*Math.cos(s/R)-R];

  // Lissage local, pondéré par l'angle au sommet. Les plis restent francs.
  function maillage(piece,p,f) {
    const faces=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    const voisins=p.map(()=>[]);
    f.forEach((t,i)=>t.forEach((id,j)=>{
      const a=sub(p[t[(j+1)%3]],p[id]), b=sub(p[t[(j+2)%3]],p[id]);
      voisins[id].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((t,i)=>{
      const n=faces[i];
      const ns=t.map(id=>{
        const somme=[0,0,0];
        for(const [k,w] of voisins[id]) if(dot(n,faces[k])>.65)
          for(let a=0;a<3;a++) somme[a]+=faces[k][a]*w;
        return unit(somme);
      });
      piece.tri.push([...t.map(id=>p[id]),...ns]);
    });
  }
  // Sections orientées de la lèvre routière vers le bord extérieur.
  // Courbe raccordable avec rotation de 4/12 rad à chaque extrémité.
  // Le béton ne réagit ni à la saison ni au vent.
  function balayage(piece,sections,profil,sommet) {
    const p=[],f=[], m=profil.length, n=sections.length, dessus=[];
    for(const section of sections) for(const [z,y] of section) p.push(repere(z[0],z[1],y));
    for(let i=0;i<n-1;i++) for(let j=0;j<m;j++) {
      const a=i*m+j,b=(i+1)*m+j,c=(i+1)*m+(j+1)%m,d=i*m+(j+1)%m;
      const t1=[a,b,c],t2=[a,c,d];
      f.push(t1,t2);
      if(sommet && j>=sommet[0] && j<sommet[1]) dessus.push(t1.map(k=>p[k]),t2.map(k=>p[k]));
    }
    const debut=p.length; p.push(centre(p.slice(0,m)),centre(p.slice((n-1)*m,n*m)));
    for(let j=0;j<m;j++) {
      const k=(j+1)%m, fin=(n-1)*m;
      f.push([debut,j,k],[debut+1,fin+k,fin+j]);
    }
    maillage(piece,p,f);
    return dessus;
  }
  // Hauteur de la surface réellement triangulée (pas de texture flottante).
  function hauteur(tops,x,z) {
    for(const [a,b,c] of tops) {
      const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2];
      const det=ux*vz-uz*vx;
      if(Math.abs(det)<1e-12) continue;
      const dx=x-a[0],dz=z-a[2],u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
      if(u>=-1e-8 && v>=-1e-8 && u+v<=1+1e-8) return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
    }
    return null;
  }
  // Petites écailles de peinture et inclusions minérales fermées, non circulaires.
  function ecaille(piece,tops,s,z,rx,rz,r,cotes,relief) {
    const c=repere(s,z,0), h=hauteur(tops,c[0],c[2]);
    if(h===null) return;
    const m=cotes, a0=r()*TAU, angle=(r()-.5)*.8;
    const p=[],f=[], contour=[];
    for(let j=0;j<m;j++) {
      const a=a0+TAU*(j+.26*(r()-.5))/m, k=.66+.34*r();
      const dx=rx*k*Math.cos(a), dz=rz*k*Math.sin(a);
      const q=repere(s+dx*Math.cos(angle)-dz*Math.sin(angle),z+dx*Math.sin(angle)+dz*Math.cos(angle),0);
      const y=hauteur(tops,q[0],q[2]);
      if(y===null) return;
      contour.push([q[0],y,q[2]]);
    }
    for(const q of contour) p.push([q[0],q[1]-.0015,q[2]]);
    for(const q of contour) p.push([q[0],q[1]+relief*(.35+.40*r()),q[2]]);
    p.push([c[0],h-.0015,c[2]],[c[0],h+relief,c[2]]);
    for(let j=0;j<m;j++) {
      const k=(j+1)%m;
      f.push([2*m,j,k],[2*m+1,m+k,m+j],[j,m+j,m+k],[j,m+k,k]);
    }
    maillage(piece,p,f);
  }

  B.poste[NOM] = {
    placement: { recul:[0,0], pas:4, souplesse:0, rayon:2.15, raccord:4 },
    creer(options) {
      const o=options && typeof options==='object'?options:{};
      const g=graineEntiere(o.graine), loin=o.niveau===1;
      const tirage=(famille,i)=>alea(g^Math.imul(famille,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const pieces=[], index=Object.create(null);
      const piece=nom=>{
        if(!index[nom]) {
          const [mat,couleur]=PALETTE[nom];
          index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};
          pieces.push(index[nom]);
        }
        return index[nom];
      };
      // Lit de mortier sombre : longueur exacte 4 m, largeur radiale 90 cm.
      const socle=[[.45,0],[.45,.006],[.427,.012],[-.427,.012],[-.45,.006],[-.45,0]];
      const ns=loin?6:14, fond=[];
      for(let i=0;i<=ns;i++) fond.push(socle.map(([z,y])=>[[-2+4*i/ns,z],y]));
      balayage(piece('joint'),fond,socle);
      // Six éléments, 5 x 70 cm + le dernier tronqué à 50 cm.
      // Les joints ont une légère obliquité et une largeur propre.
      const bords=[-2,-1.3,-.6,.1,.8,1.5,2], joints=bords.map((s,i)=>{
        const r=tirage(1,i); return i===0||i===6?[0,0]:[.004+.0035*r(),.016*(r()-.5)];
      });
      const profil=loin?
        [[.45,0],[.45,.011],[.426,.027],[.09,.055],[-.29,.086],[-.42,.080],[-.45,.058],[-.45,0]]:
        [[.45,0],[.45,.011],[.437,.023],[.405,.027],[.27,.040],[.09,.055],[-.09,.073],[-.27,.086],[-.39,.091],[-.43,.080],[-.45,.058],[-.45,0]];
      const debutH=2, finH=loin?6:10;
      for(let bloc=0;bloc<6;bloc++) {
        const r=tirage(2,bloc), n=loin?2:8, sections=[];
        const a=bords[bloc], b=bords[bloc+1], biais=(r()-.5)*.008;
        for(let i=0;i<=n;i++) {
          const t=i/n, section=[];
          for(let j=0;j<profil.length;j++) {
            const [zz,yy]=profil[j], bord=j===1||j===2||j===profil.length-2||j===profil.length-3;
            const r0=r(),r1=r(), r2=r();
            const z=zz-(bord && i!==0 && i!==n ? Math.sign(zz)*(.001+.014*r0*r0):0);
            const s0=a+joints[bloc][0]+joints[bloc][1]*zz/.45;
            const s1=b-joints[bloc+1][0]+joints[bloc+1][1]*zz/.45;
            const s=s0+(s1-s0)*t;
            const y=yy===0?0:Math.max(.003,yy+biais*(yy/.09)+(r1-.5)*(loin?.002:.0055)+(bord&&r2<.24?-.006:0));
            section.push([[s,z],y]);
          }
          sections.push(section);
        }
        const patine=tirage(5,bloc)()<.40;
        const tops=balayage(piece(bloc%2?(patine?'ivoirePatine':'ivoire'):(patine?'rougePatine':'rouge')),sections,profil,[debutH,finH]);
        const e=tirage(3,bloc), nb=loin?2:33;
        const foyers=Array.from({length:3},()=>[a+.12+(b-a-.24)*e(),-.30+.63*e()]);
        for(let i=0;i<nb;i++) {
          const f=foyers[i%3], s=clamp(i%4===0?a+.06+(b-a-.12)*e():f[0]+.25*(e()-.5),a+.055,b-.055);
          // L'usure est concentrée vers la trajectoire des pneus et les lèvres.
          const z=i%5===0?.29+.10*e():i%5===1?-.39+.10*e():f[1]+.28*(e()-.5);
          const grande=i%7===0, moyenne=i%3===0;
          const cotes=loin?4:grande?6:moyenne?4:3;
          const rx=(grande?.045+.057*e():moyenne?.018+.030*e():.005+.014*e())*(loin?1.5:1);
          const rz=(grande?.017+.031*e():moyenne?.012+.022*e():.004+.011*e())*(loin?1.3:1);
          const choix=e(), nom=grande?(choix<.26?'beton':bloc%2?'blancUse':'rougeUse'):choix<.37?'beton':choix<.55?'granulat':choix<.75?'gomme':bloc%2?'blancUse':'rougeUse';
          ecaille(piece(nom),tops,s,clamp(z,-.385,.385),rx,rz,e,cotes,.0016+.0017*e());
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
