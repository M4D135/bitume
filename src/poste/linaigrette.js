(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Linaigrette vaginée (Eriophorum vaginatum) : un épi par hampe,
  // feuilles étroites et fascicules de soies (pas de billes blanches).
  // Repère métrique FERRO : x avant, y haut, z droite. Couleurs linéaires.
  const TAU = 2 * Math.PI;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const mix = (a, b, t) => add(a, mul(sub(b, a), t));
  const radiale = a => [Math.cos(a), 0, Math.sin(a)];

  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 67;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Faces orientées par la topologie des anneaux, normales pondérées par
  // angle sur chaque composante. Le fond des tiges reste dans le plan y=0.
  function maillage(piece, p, f) {
    const n = p.map(() => [0, 0, 0]);
    const faces = f.map(([a, b, c]) => unit(cross(sub(p[b], p[a]), sub(p[c], p[a]))));
    for (let k = 0; k < f.length; k++) {
      const t = f[k];
      for (let j = 0; j < 3; j++) {
        const i = t[j], u = sub(p[t[(j+1)%3]], p[i]), v = sub(p[t[(j+2)%3]], p[i]);
        n[i] = add(n[i], mul(faces[k], Math.atan2(Math.hypot(...cross(u,v)), dot(u,v))));
      }
    }
    const lisses = n.map(unit);
    for (let k = 0; k < f.length; k++) {
      const t = f[k], face = faces[k];
      const normal = i => {
        // Aux plis aigus, empêcher une normale interpolée de passer derrière
        // la surface. Ailleurs la normale est commune à toutes les faces.
        const d = dot(lisses[i], face);
        return d > .0001 ? lisses[i] : unit(add(lisses[i], mul(face, .03 - d)));
      };
      piece.tri.push([p[t[0]], p[t[1]], p[t[2]], normal(t[0]), normal(t[1]), normal(t[2])]);
    }
  }

  function repere(w, phase) {
    const u = unit(cross(w, Math.abs(w[1]) > .93 ? [1,0,0] : [0,1,0]));
    const v = cross(w,u);
    return [add(mul(u,Math.cos(phase)),mul(v,Math.sin(phase))),
      add(mul(v,Math.cos(phase)),mul(u,-Math.sin(phase)))];
  }
  function raccord(f, a, b, n) {
    for (let j=0;j<n;j++) {
      const k=(j+1)%n;
      f.push([a+j,a+k,b+k],[a+j,b+k,b+j]);
    }
  }
  function tube(piece, centres, rayons, n, phase) {
    const p=[], f=[];
    for (let k=0;k<centres.length;k++) {
      const w = k===0 ? [0,1,0] : unit(sub(centres[Math.min(k+1,centres.length-1)], centres[k-1]));
      // Transport continu d'un axe horizontal, plutôt qu'un repère qui saute
      // lorsque la hampe s'incline de quelques degrés.
      const ref=radiale(phase), u=unit(sub(ref,mul(w,dot(ref,w)))), v=cross(w,u);
      for (let j=0;j<n;j++) {
        const a=TAU*j/n;
        p.push(add(centres[k],add(mul(u,rayons[k]*Math.cos(a)),mul(v,rayons[k]*Math.sin(a)))));
      }
      if(k) raccord(f,(k-1)*n,k*n,n);
    }
    const fin=(centres.length-1)*n;
    for(let j=1;j<n-1;j++) f.push([0,j+1,j],[fin,fin+j,fin+j+1]);
    maillage(piece,p,f);
  }

  // Lame triangulaire pliée en V, section variable le long d'une courbe.
  // La pointe et la nervure sont géométriques, pas des plans alpha.
  function lame(piece, racine, angle, longueur, hauteur, largeur, retombe, loin, torsion, courte) {
    const d=radiale(angle), cote=radiale(angle+Math.PI/2);
    const centre=t=>add(racine,add(mul(d,longueur*t**1.65),[0,hauteur*(Math.sin(t*1.9)/Math.sin(1.9)-retombe*t*t),0]));
    const tip=centre(1), p=[], f=[];
    const ts=loin?[0]:courte?[0,.48]:[0,.27,.54,.79];
    for(let k=0;k<ts.length;k++) {
      const t=ts[k], c=centre(t);
      const w=k===0?[0,1,0]:unit(sub(centre(t+.01),centre(t-.01)));
      const v=cross(w,cote);
      const az=t*t*torsion, u=add(mul(cote,Math.cos(az)),mul(v,Math.sin(az)));
      const q=cross(w,u), l=largeur*(k===0?.58:Math.sin(Math.PI*(.16+.77*t)));
      p.push(add(c,mul(u,l)),add(c,mul(q,l*.38)),add(c,mul(u,-l)));
      if(k) raccord(f,(k-1)*3,k*3,3);
    }
    f.push([0,2,1]);
    const j=p.length-3, k=p.length; p.push(tip);
    for(let i=0;i<3;i++) f.push([j+i,j+(i+1)%3,k]);
    maillage(piece,p,f);
  }

  // Volume fuselé irrégulier à deux pôles et un ou deux anneaux.
  // Utilisé pour l'épi, et pour les minuscules faisceaux de soies rayonnants.
  function fuseau(piece, a, b, rx, rz, n, deux, phase, r) {
    const w=unit(sub(b,a)), [u,v]=repere(w,phase), p=[a], f=[];
    const ts=deux===3?[.17,.50,.82]:deux?[.29,.68]:[.5];
    for(const t of ts) {
      const c=mix(a,b,t), s=deux===3?(t===.5?1:t<.5?.69:.66):deux?(t<.5?.80:1):1;
      for(let j=0;j<n;j++) {
        const an=j*TAU/n, g=.88+.24*r();
        p.push(add(c,add(mul(u,rx*s*g*Math.cos(an)),mul(v,rz*s*g*Math.sin(an)))));
      }
    }
    for(let k=1;k<ts.length;k++) raccord(f,1+(k-1)*n,1+k*n,n);
    const dernier=p.length-n, sommet=p.length; p.push(b);
    for(let j=0;j<n;j++) {
      const k=(j+1)%n;
      f.push([0,1+k,1+j],[dernier+j,dernier+k,sommet]);
    }
    maillage(piece,p,f);
  }

  // Faisceau de soies en volume, base triangulaire et extrémité effilée.
  function soie(piece,a,b,rayon,phase) {
    const [u,v]=repere(unit(sub(b,a)),phase), p=[b];
    for(let i=0;i<3;i++) {
      const an=i*TAU/3;
      p.push(add(a,add(mul(u,rayon*Math.cos(an)),mul(v,rayon*.63*Math.sin(an)))));
    }
    maillage(piece,p,[[1,3,2],[1,2,0],[2,3,0],[3,1,0]]);
  }

  const palettes = {
    printemps: [[.075,.125,.032],[.115,.171,.044],[.052,.084,.026],[.16,.135,.066],[.17,.20,.075]],
    ete:       [[.052,.097,.027],[.083,.136,.039],[.039,.072,.022],[.20,.145,.060],[.20,.21,.084]],
    automne:   [[.088,.110,.036],[.145,.151,.049],[.067,.084,.026],[.24,.17,.077],[.22,.19,.075]],
    hiver:     [[.125,.103,.057],[.204,.166,.088],[.087,.071,.036],[.21,.147,.072],[.14,.095,.043]]
  };
  B.poste['linaigrette'] = {
    placement: { recul:[.65,3.2], pas:.85, souplesse:.86, rayon:.57, raccord:0 },
    creer(options) {
      const o=options && typeof options==='object'?options:{};
      const saison=typeof o.saison==='string' && Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const loin=o.niveau===1, graine=graineEntiere(o.graine);
      const vent=typeof o.vent==='number' && Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const p=palettes[saison], pieces=[], noms=Object.create(null);
      const teintes={
        feuille0:[27,p[0]], feuille1:[27,p[1]], feuille2:[27,p[2]], gaine:[27,p[3]],
        hampe0:[27,p[1]], hampe1:[27,p[0]], epi:[27,p[4]],
        coton0:[27,saison==='hiver'?[.59,.57,.48]:[.74,.76,.71]],
        coton1:[27,saison==='hiver'?[.74,.72,.63]:[.92,.93,.87]],
        coton2:[27,saison==='hiver'?[.46,.44,.36]:[.62,.65,.59]]
      };
      const piece=nom=>{
        if(!noms[nom]) {
          const [mat,couleur]=teintes[nom];
          noms[nom]={nom:'poste-linaigrette-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'linaigrette'};
          pieces.push(noms[nom]);
        }
        return noms[nom];
      };
      const tirage=(f,i)=>alea(graine^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const phase=tirage(1,0)()*TAU;
      const echelle=saison==='hiver'?.83:saison==='printemps'?.91:1;
      // Plusieurs petits pieds dans une touffe irrégulière, jamais une grille.
      const pieds=[[0,0],[-.10,.046],[.097,.058],[-.045,-.095],[.068,-.070]];
      const tourne=([x,z])=>[x*Math.cos(phase)-z*Math.sin(phase),0,x*Math.sin(phase)+z*Math.cos(phase)];
      for(let i=0;i<30;i++) {
        if(loin && i%2!==0) continue;
        const r=tirage(2,i), pied=tourne(pieds[i%pieds.length]);
        const a=phase+i*2.39996323+.65*(r()-.5)+vent*.32;
        const racine=add(pied,mul(radiale(a),.008+.025*r()));
        const longueur=(.11+.20*r())*(i%4===0?1.12:1);
        const h=(.13+.19*r())*echelle;
        const l=(.0028+.0027*r())*(loin?1.7:1);
        const retombe=.17+.38*r();
        lame(piece('feuille'+i%3),racine,a,longueur,h,l,retombe,loin && i!==0 && i!==6,(r()-.5)*1.25,loin);
      }
      // Gaines desséchées et anciennes lames rabattues autour du collet.
      for(let i=0;i<6;i++) {
        if(loin && i!==0 && i!==4) continue;
        const r=tirage(3,i), a=phase+i*2.39996323, pied=tourne(pieds[i%5]);
        lame(piece('gaine'),add(pied,mul(radiale(a),.012)),a,.055+.065*r(),.05+.055*r(),.0025+.0018*r(),.58,loin,.45,true);
      }
      // Le LOD conserve cinq des mêmes ancrages, inclinaisons et épis.
      const garder=[0,2,5,8,11];
      for(let i=0;i<13;i++) {
        if(loin && !garder.includes(i)) continue;
        const r=tirage(4,i), a=phase+i*2.39996323+.6*(r()-.5), d=radiale(a);
        const pied=tourne(pieds[i%5]);
        const racine=add(pied,mul(d,.009+.019*r()));
        const h=(i===0?.445:.276+.144*r())*echelle;
        const penche=.038+.077*r(), vx=vent*.047;
        const q=t=>add(racine,add(mul(d,penche*t*t*t),[vx*t*t,h*t,0]));
        const fin=q(1), w=unit(sub(fin,q(.78)));
        const rayon=.00105+.00048*r();
        const centres=loin?[racine,fin]:[racine,q(.38),q(.75),fin];
        tube(piece('hampe'+i%2),centres,loin?[rayon*1.65,rayon*.85]:[rayon,rayon*.91,rayon*.77,rayon*.61],loin?3:4,a+.32);
        const coton=saison==='printemps'?i%4===0:saison==='hiver'?i%4===0:true;
        const taille=(.045+.015*r())*(saison==='hiver'?.70:saison==='automne'&&i%5===3?.79:1);
        // Axe du coton distinct de celui de la tige : la tête retombe
        // légèrement dans la direction du vent, sous son propre poids.
        const axe=unit(add(w,add(mul(d,.46+.35*r()),[vent*.23,-.33,0])));
        if(!coton) {
          fuseau(piece('epi'),fin,add(fin,mul(axe,.022+.012*r())),.006,.0048,loin?5:6,true,a,r);
          continue;
        }
        const rx=taille*(.315+.045*r())*(loin?1.12:1), rz=rx*(.83+.14*r());
        const base=add(fin,mul(axe,-.004)), bout=add(fin,mul(axe,taille*.88));
        fuseau(piece('coton0'),base,bout,rx,rz,loin?5:6,loin?true:3,a,r);
        if(loin) continue;
        const [u,v]=repere(axe,a);
        // Faisceaux irréguliers : les soies émergent en éventail du cône
        // axial, se déploient puis s'effilent. Trois teintes sans texture.
        for(let j=0;j<12;j++) {
          const an=j*2.39996323+.5*(r()-.5), t=.14+.052*j+.07*r();
          const lat=add(mul(u,Math.cos(an)),mul(v,Math.sin(an)));
          const c=mix(base,bout,t), depart=add(c,add(mul(lat,rx*(.47+.13*r())),mul(axe,-taille*.07)));
          const radial=rx*(1.04+.28*r());
          const pointe=add(c,add(mul(lat,radial),mul(axe,taille*(.07+.14*r()))));
          soie(piece(j%4===0?'coton2':'coton1'),depart,pointe,.0015+.0015*r(),an);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
