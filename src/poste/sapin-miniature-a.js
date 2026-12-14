(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'sapin-miniature-a', TAU = Math.PI * 2;
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, k) => a.map(v => v * k);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const mix = (a, b, t) => add(a, mul(sub(b, a), t));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // Teintes linéaires des aiguilles persistantes, jamais défoliées en hiver.
  const saisons = {
    printemps: [[.025,.045,.009],[.055,.083,.013],[.111,.149,.022],[.224,.254,.049]],
    ete:       [[.019,.032,.006],[.043,.061,.010],[.083,.112,.017],[.166,.196,.033]],
    automne:   [[.022,.031,.007],[.060,.064,.012],[.114,.105,.021],[.205,.133,.024]],
    hiver:     [[.024,.029,.012],[.046,.055,.022],[.078,.084,.030],[.125,.124,.045]]
  };
  const etages = [ // y d'insertion, portée, nombre de rameaux principaux
    [.272,.298,6],[.408,.281,6],[.540,.253,6],[.671,.215,5],
    [.791,.173,5],[.904,.125,4],[1.013,.078,3]
  ];
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i=0;i<g.length;i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(g) {
    let s = g >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Volume fermé : faces orientées, normales pondérées par angle, lissage
  // local à chaque rameau (pas entre deux rameaux qui se croisent).
  function maillage(piece, p, f, centre) {
    const n = p.map(() => [0,0,0]);
    const faces = f.map(ids => {
      const t = ids.slice();
      let v = cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if (centre && dot(v,sub(p[t[0]],centre)) < 0) {
        [t[1],t[2]] = [t[2],t[1]]; v = mul(v,-1);
      }
      const face = unit(v);
      for (let j=0;j<3;j++) {
        const i=t[j], a=sub(p[t[(j+1)%3]],p[i]), b=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(face,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return {t,face};
    });
    const lisses=n.map(unit);
    for (const {t,face} of faces) {
      // Une pointe très aiguë peut nécessiter un pli local afin de conserver
      // une normale du bon côté de chaque face.
      piece.tri.push([...t.map(i=>p[i]), ...t.map(i=>dot(face,lisses[i]) > 1e-6 ? lisses[i] : face)]);
    }
  }
  // Rameau fuselé, aplati verticalement, avec sommet et pointe distincts.
  // Les sections triangulaires libèrent le budget de la couronne pour les
  // ramules indépendantes : des volumes, pas des panneaux alpha croisés.
  function rameau(piece, a, b, largeur, epaisseur, n, ventre, phase) {
    const w=unit(sub(b,a));
    const u=unit(cross(w,Math.abs(w[1])<.94?[0,1,0]:[1,0,0]));
    const v=cross(u,w);
    const c=mix(a,b,ventre), p=[a,b], f=[];
    for(let i=0;i<n;i++) {
      const t=phase+i*TAU/n;
      p.push(add(c,add(mul(u,largeur*Math.cos(t)),mul(v,epaisseur*Math.sin(t)))));
    }
    for(let i=0;i<n;i++) {
      const j=2+i,k=2+(i+1)%n;
      f.push([0,j,k],[1,k,j]);
    }
    maillage(piece,p,f,c);
  }
  // LOD lointain : un tétraèdre effilé par rameau permet de conserver
  // 32 silhouettes retombantes au lieu de réduire à sept cônes réguliers.
  function touffeLointaine(piece, a, b, largeur, epaisseur, phase) {
    const w=unit(sub(b,a)), u=unit(cross(w,[0,1,0])), v=cross(u,w);
    const c=mix(a,b,.30), p=[b];
    for(let i=0;i<3;i++) {
      const t=phase+i*TAU/3;
      p.push(add(c,add(mul(u,largeur*Math.cos(t)),mul(v,epaisseur*Math.sin(t)))));
    }
    maillage(piece,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]],mix(c,b,.25));
  }
  function tronc(piece, axe, loin) {
    const n=loin?4:6, anneaux=loin?[[0,.025],[1.08,.005]]:[[0,.026],[.54,.014],[1.08,.0045]];
    const p=[], f=[];
    for(const [y,r] of anneaux) for(let j=0;j<n;j++) {
      const a=j*TAU/n;
      p.push(add(axe(y),[r*Math.cos(a),0,r*Math.sin(a)]));
    }
    for(let k=0;k<anneaux.length-1;k++) for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n;
      f.push([a,a+n,b+n],[a,b+n,b]);
    }
    const haut=(anneaux.length-1)*n;
    for(let i=1;i<n-1;i++) f.push([0,i,i+1],[haut,haut+i+1,haut+i]);
    maillage(piece,p,f);
  }
  B.poste[NOM] = {
    placement: { recul:[.40,3.2], pas:.76, souplesse:.20, rayon:.37, raccord:0 },
    creer(options) {
      const o=options && typeof options==='object'?options:{};
      const g=graineEntiere(o.graine), loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:'automne';
      const palette=saisons[saison], pieces=[], registre=Object.create(null);
      const piece=(nom,mat,couleur)=> {
        if(!registre[nom]) {registre[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(registre[nom]);}
        return registre[nom];
      };
      const aiguille=i=>piece('aiguilles-'+i,27,palette[i]);
      const bois=piece('tronc',26,[.050,.036,.026]);
      const r=alea(g), az=r()*TAU;
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const dx=(r()-.5)*.032+vent*.035, dz=(r()-.5)*.035;
      const axe=y=>[dx*(y/1.2)**2,y,dz*(y/1.2)**2];
      const radial=(y,a,d)=>add(axe(y),[d*Math.cos(a),0,d*Math.sin(a)]);
      tronc(bois,axe,loin);
      for(let k=0;k<etages.length;k++) {
        const [h,R,nb]=etages[k], nombre=loin?(k<4?5:4):nb;
        const tour=az+k*2.39996323+(r()-.5)*.32;
        for(let j=0;j<nombre;j++) {
          const q=alea(g^Math.imul(k+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
          const a=tour+j*TAU/nombre+(q()-.5)*.40;
          const y=h+(q()-.5)*.074;
          const L=R*(.83+.28*q());
          const chute=(.13+.16*q())*L+.026;
          const rac=radial(y+.067+.026*q(),a,.008), fin=radial(y-chute,a,L);
          const teinte=(k+j+Math.floor(q()*3))%3;
          if(loin) {
            touffeLointaine(aiguille(teinte),rac,fin,L*.35,.035+L*.20,.55+.24*q());
            continue;
          }
          const finCoeur=mix(rac,fin,.81);
          rameau(aiguille(teinte),rac,finCoeur,L*.28,.033+L*.19,3,.39,.45+.32*q());
          {
            // Ramule terminale fine, déportée, sur la partie exposée au soleil.
            const base=mix(rac,fin,.38+.13*q());
            const bout=radial(y-chute*(.78+.26*q()),a+(q()-.5)*.24,L*(.95+.09*q()));
            rameau(aiguille(q()<.58?2:3),base,bout,L*(.061+.035*q()),.010+L*.075,3,.43,.38);
          }
          for(const cote of [-1,1]) {
            const base=mix(rac,fin,.16+.26*q());
            const angle=a+cote*(.35+.38*q());
            const b=radial(y-chute*(.38+.80*q())+.038*(q()-.5),angle,L*(.62+.31*q()));
            const t=(teinte+(q()>.40?1:0))%4;
            rameau(aiguille(t),base,b,L*(.102+.066*q()),.020+L*(.080+.055*q()),3,.49,.30+cote*.12);
          }
        }
      }
      // Flèche fine, la hauteur nominale reste 1,20 m aux deux LOD.
      rameau(aiguille(2),axe(.925),axe(1.2),.039,.037,loin?4:6,.34,.15);
      // Deux cônes dressés, minuscules, réservés au niveau rapproché.
      if(!loin && (saison==='ete'||saison==='automne')) {
        const cones=piece('cones',26,saison==='ete'?[.090,.078,.026]:[.105,.056,.025]);
        for(let i=0;i<2;i++) {
          const a=az+2.7*i, y=.75+i*.095;
          const p=radial(y,a,.055);
          rameau(cones,p,add(p,[0,.047,0]),.010,.010,3,.43,.22);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
