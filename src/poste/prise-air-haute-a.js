(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'prise-air-haute-a', TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };

  // Couture fermée, normales pondérées par angle, y compris au retour de lèvre.
  // Ne pas orienter à partir du barycentre : ce volume creux est concave.
  function maillage(piece,p,f) {
    const n = p.map(() => [0,0,0]);
    for (const t of f) {
      const d = unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for (let j=0;j<3;j++) {
        const i=t[j], a=sub(p[t[(j+1)%3]],p[i]), b=sub(p[t[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for (let k=0;k<3;k++) n[i][k]+=d[k]*angle;
      }
    }
    const lisses=n.map(unit);
    for (const t of f) piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>lisses[i])));
  }
  function anneaux(piece, sections, n, point, boucle, centres) {
    const p=[], f=[];
    for (const s of sections) for(let j=0;j<n;j++) p.push(point(s,TAU*j/n));
    for(let k=0;k<sections.length-(boucle?0:1);k++) {
      const next=(k+1)%sections.length;
      for(let j=0;j<n;j++) {
        const h=(j+1)%n, a=k*n+j,b=k*n+h,c=next*n+j,d=next*n+h;
        f.push([a,c,d],[a,d,b]);
      }
    }
    if (!boucle) {
      const a=p.length,b=a+1,fin=(sections.length-1)*n;
      p.push(...centres);
      for(let j=0;j<n;j++) { const h=(j+1)%n; f.push([a,j,h],[b,fin+h,fin+j]); }
    }
    maillage(piece,p,f);
  }

  // x positif = entrée. Le profil passe de la peau externe au retour arrière,
  // remonte à l'intérieur du conduit et termine par le rayon de la lèvre avant.
  // [x, hauteur axe, demi-hauteur, demi-largeur, inclinaison de la section].
  const EXTERIEUR = [
    [.245,.174,.080,.112,.004], [.237,.174,.086,.119,.005],
    [.221,.173,.089,.120,.005], [.180,.165,.094,.116,.004],
    [.125,.151,.095,.105,.003], [.055,.132,.097,.094,.002],
    [-.025,.112,.091,.086,0], [-.105,.096,.075,.077,0],
    [-.180,.080,.059,.065,0], [-.240,.074,.049,.057,0],
    [-.247,.074,.047,.055,0], [-.250,.074,.044,.052,0]
  ];
  const INTERIEUR = [
    [-.247,.074,.041,.049,0], [-.240,.074,.040,.048,0],
    [-.180,.080,.047,.053,0], [-.105,.096,.061,.062,0],
    [-.025,.112,.077,.071,0], [.055,.132,.087,.083,.002],
    [.125,.151,.082,.091,.003], [.180,.165,.079,.102,.004],
    [.221,.173,.076,.107,.005], [.237,.174,.075,.106,.005],
    [.245,.174,.076,.108,.004], [.248,.174,.078,.110,.002]
  ];
  const pointConduit = (s,t) => {
    const c=Math.cos(t), v=Math.sin(t);
    // Ovale légèrement renflé sur ses épaules, non une simple ellipse extrudée.
    return [s[0]+s[4]*c,s[1]+s[2]*c,s[3]*v*(1-.045*c)];
  };
  function basCoque(x,z) {
    for(let i=1;i<EXTERIEUR.length;i++) {
      const a=EXTERIEUR[i-1], b=EXTERIEUR[i];
      if(x>=b[0] && x<=a[0]) {
        const t=(a[0]-x)/(a[0]-b[0]), s=a.map((v,j)=>v+(b[j]-v)*t);
        return s[1]-s[2]*Math.sqrt(Math.max(0,1-(z/s[3])**2));
      }
    }
    return .02;
  }

  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.50, souplesse:0, rayon:.28, raccord:0 },
    creer(options) {
      const loin=options && options.niveau===1, n=loin?12:32, pieces=[];
      const piece=(nom,mat,couleur)=> {
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};
        pieces.push(p); return p;
      };
      const coque=piece('coque-carbone',7.125,[.031,.033,.036]);
      const ext=loin?[0,2,5,8,11].map(i=>EXTERIEUR[i]):EXTERIEUR;
      const int=loin?[0,2,5,8,11].map(i=>INTERIEUR[i]):INTERIEUR;
      anneaux(coque,ext.concat(int),n,pointConduit,true);
      {
        // Fine chemise noire suivant le conduit, non un disque noir plaqué sur la bouche.
        const trajet=loin?int.slice(1,4):INTERIEUR.slice(1,9);
        const radial=(s,r)=>[s[0],s[1],s[2]+r,s[3]+r,s[4]];
        const chemise=piece('chemise-interieure',7,[.010,.011,.012]);
        anneaux(chemise,trajet.slice().reverse().map(s=>radial(s,.0007))
          .concat(trajet.map(s=>radial(s,-.0012))),n,pointConduit,true);
      }
      // Embase affleurante sur la carrosserie, le pied suit la courbure du conduit.
      const pied=piece('embase',17,[.022,.024,.026]);
      const sections=[[0,.158,.058],[.003,.160,.060],[.007,.142,.046],[-1,.130,.026]];
      const pt=(s,t)=> {
        const x=-.045+s[1]*Math.cos(t), z=s[2]*Math.sin(t);
        return [x,s[0]<0?basCoque(x,z)+.002:s[0],z];
      };
      anneaux(pied,sections,loin?8:24,pt,false,[[-.045,0,0],[-.045,basCoque(-.045,0)+.002,0]]);
      if (!loin) {
        // Quatre têtes de fixation à profil bas, sans empreinte décorative.
        const rivets=piece('fixations',1.125,[.105,.112,.117]);
        for (const x of [-.145,.055]) for (const z of [-.037,.037]) {
          const pt=(s,t)=>[x+s[1]*Math.cos(t),s[0],z+s[1]*Math.sin(t)];
          anneaux(rivets,[[.004,.0035],[.007,.004],[.009,.003]],8,pt,false,
            [[x,.004,z],[x,.009,z]]);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
