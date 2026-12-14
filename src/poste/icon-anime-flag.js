(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'icon-anime-flag', TAU = 2 * Math.PI;
  const ANCRE = -.009, LARGEUR = .018, PERIODE = 2.4, AMPLITUDE = .00095;
  const etats = new WeakMap();
  const fini = (v, d) => typeof v === 'number' && Number.isFinite(v) ? v : d;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const unit = (x, y, z) => { const l = Math.hypot(x, y, z); return [x/l, y/l, z/l]; };
  // Face visible depuis +x, hauteur y, horizontale z. Profil chanfreiné
  // en niveau 0 ; section rectangulaire en niveau 1. Pas de fond ni de texture.
  function ruban(nom, chemin, largeur, loin) {
    const r = largeur / 2, d = .00038, b = Math.min(.00012, r * .24);
    const profil = loin ? [[-d,-r],[d,-r],[d,r],[-d,r]] :
      [[-d,-r+b],[-d+b,-r],[d-b,-r],[d,-r+b],[d,r-b],[d-b,r],[-d+b,r],[-d,r-b]];
    const n = profil.length, anneaux = [], normales = [], tri = [], sommets = [], dirs = [];
    const direction = (a, c) => unit(0, c[0]-a[0], c[1]-a[1]);
    for (let i=0; i<chemin.length; i++) {
      const p=chemin[i], a=direction(chemin[Math.max(0,i-1)], chemin[i===0?1:i]);
      const c=direction(chemin[i===chemin.length-1?i-1:i], chemin[Math.min(chemin.length-1,i+1)]);
      const t=unit(0,a[1]+c[1],a[2]+c[2]), ly=-t[2], lz=t[1];
      const m=1/(ly*(-a[2])+lz*a[1]);
      dirs.push(t);
      const ring=[], ns=[];
      for(let j=0;j<n;j++) {
        const [x,w]=profil[j], prev=profil[(j+n-1)%n], next=profil[(j+1)%n];
        const u=unit(w-prev[1],prev[0]-x,0), v=unit(next[1]-w,x-next[0],0);
        const q=unit(u[0]+v[0],u[1]+v[1],0);
        const point=[x,p[0]+ly*w*m,p[1]+lz*w*m], normale=[q[0],q[1]*ly,q[1]*lz];
        ring.push(point); ns.push(normale); sommets.push(point);
      }
      anneaux.push(ring); normales.push(ns);
    }
    function face(i,j,k,l,m,o) {
      tri.push([anneaux[i][j],anneaux[k][l],anneaux[m][o],normales[i][j],normales[k][l],normales[m][o]]);
    }
    for(let i=0;i<anneaux.length-1;i++) for(let j=0;j<n;j++) {
      const k=(j+1)%n;
      face(i,j,i+1,j,i+1,k); face(i,j,i+1,k,i,k);
    }
    const dernier=anneaux.length-1, a=dirs[0], c=dirs[dernier];
    const debut=[-a[0],-a[1],-a[2]], fin=c.slice();
    for(let j=1;j<n-1;j++) {
      tri.push([anneaux[0][0],anneaux[0][j],anneaux[0][j+1],debut,debut,debut]);
      tri.push([anneaux[dernier][0],anneaux[dernier][j+1],anneaux[dernier][j],fin,fin,fin]);
    }
    return {piece:{nom:'poste-'+NOM+'-'+nom,tri,mat:17,couleur:[.92,.36,.045],groupe:NOM},sommets,
      normales:normales.flat().concat([debut,fin])};
  }
  function cheminDrapeau(loin) {
    const haut=.0177, bas=.0085, bout=.009, rayon=.00165, centre=bout-rayon;
    if(loin) return [[haut,ANCRE],[haut,centre],[haut-rayon,bout],[bas+rayon,bout],[bas,centre],[bas,ANCRE]];
    const p=[], n=7, arcs=3;
    for(let i=0;i<=n;i++) p.push([haut,ANCRE+(centre-ANCRE)*i/n]);
    for(let i=1;i<=arcs;i++) {const a=i*Math.PI/(2*arcs);p.push([haut-rayon+rayon*Math.cos(a),centre+rayon*Math.sin(a)]);}
    p.push([bas+rayon,bout]);
    for(let i=1;i<=arcs;i++) {const a=i*Math.PI/(2*arcs);p.push([bas+rayon-rayon*Math.sin(a),centre+rayon*Math.cos(a)]);}
    for(let i=1;i<=n;i++) p.push([bas,centre+(ANCRE-centre)*i/n]);
    return p;
  }
  // Déformation verticale analytique, appliquée depuis les coordonnées de repos.
  // Le mât n'est jamais modifié ; y et dy/dz nuls au point d'attache.
  function onde(z, phase) {
    const u=(z-ANCRE)/LARGEUR;
    return u<=0?0:AMPLITUDE*u*u*Math.sin(5.1*u-phase);
  }
  function pente(z, phase) {
    const u=(z-ANCRE)/LARGEUR;
    return u<=0?0:AMPLITUDE/LARGEUR*(2*u*Math.sin(5.1*u-phase)+5.1*u*u*Math.cos(5.1*u-phase));
  }
  function animer(pieces, temps) {
    const e=etats.get(pieces);
    if(!e) return pieces;
    const t=fini(temps,0), phase=TAU*((t%PERIODE)/PERIODE)+e.phase;
    for(let i=0;i<e.points.length;i++) {const p=e.points[i], r=e.repos[i];p[1]=r[1]+onde(r[2],phase);}
    for(let i=0;i<e.ns.length;i++) {
      const n=e.ns[i], r=e.nrepos[i], z=r[2]-pente(e.zs[i],phase)*r[1], l=Math.hypot(r[0],r[1],z);
      n[0]=r[0]/l;n[1]=r[1]/l;n[2]=z/l;
    }
    return pieces;
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.022,souplesse:0,rayon:.011,raccord:0},
    periode:PERIODE,
    animer,
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      // 2 px dans le repère logique nominal 20 px/20 mm ; densité optionnelle.
      const densite=clamp(fini(o.pixelsParMetre,1000),800,4000), largeur=2/densite;
      const mat=ruban('mat',[[0,-.009],[.020,-.009]],largeur,loin);
      const drapeau=ruban('panache',cheminDrapeau(loin),largeur,loin);
      const pieces=[mat.piece,drapeau.piece];
      const ns=drapeau.normales, points=drapeau.sommets, zs=points.map(p=>p[2]);
      zs.push(ANCRE,ANCRE); // Les normales des bouchons restent au mât.
      let g=0;
      if(typeof o.graine==='number'&&Number.isFinite(o.graine))g=o.graine>>>0;
      else if(typeof o.graine==='string')for(let i=0;i<o.graine.length;i++)g=Math.imul(g^o.graine.charCodeAt(i),16777619)>>>0;
      etats.set(pieces,{points,repos:points.map(p=>p.slice()),ns,nrepos:ns.map(n=>n.slice()),zs,phase:TAU*(g%4096)/4096});
      return animer(pieces,o.temps);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
