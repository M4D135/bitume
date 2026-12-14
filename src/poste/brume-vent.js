(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, PAS = 9, MAX = 192;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const fini = (v, d) => Number.isFinite(v) ? v : d;
  const modulo = (v, l) => ((v % l) + l) % l;
  const repli = (v, l) => modulo(v + l / 2, l) - l / 2;
  const doux = v => { const t = borne(v, 0, 1); return t*t*t*(10 + t*(-15 + 6*t)); };
  function graineEntiere(g) {
    if (Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 16;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(g) {
    let s = g;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Densité locale normalisée (pas une couleur) : ellipsoïde à bord C1,
  // modulation intérieure douce, sans texture ni allocation. Le rendu peut
  // intégrer cette densité le long du rayon ou en reproduire le profil GPU.
  function densite(nappe, x, y, z) {
    const p = nappe.position, s = nappe.taille, a = nappe.angle;
    const dx = x-p[0], dz = z-p[2], c = Math.cos(a), t = Math.sin(a);
    const u = (dx*c+dz*t)/s[0], v = (y-p[1])/s[1], w = (-dx*t+dz*c)/s[2];
    const q = u*u+v*v+w*w;
    if (!(q < 1) || y < 0) return 0;
    const bord = 1-q;
    return nappe.opacite * bord*bord * (.79 + .15*Math.cos(5*u+3*w-2*v+nappe.phase) + .06*Math.cos(11*u-4*w+v-nappe.phase));
  }

  // Espace local en mètres, x avant, y haut, z droite. Une nappe = 9 floats
  // [x,y,z, demi-longueur,demi-hauteur,demi-largeur, angle Y (x vers z), opacité, phase].
  // Les vues position/taille et le tableau d'instances restent les mêmes.
  // Vent : {vx,vz} en m/s, ou {vitesse,direction} (rad), ou force scalaire 0..1.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const nombre = borne(Math.floor(fini(o.nombre, 60)), 0, MAX);
    const cote = borne(fini(o.cote, 160), 80, 512), demi = cote/2;
    const cx = borne(fini(o.x, 0), -1e6, 1e6), cz = borne(fini(o.z, 0), -1e6, 1e6);
    const force = borne(fini(o.opacite, 1), 0, 1);
    const marge = Math.min(26, cote*.28);
    const r = alea(graineEntiere(o.graine));
    const instances = new Float32Array(nombre*PAS), nappes = new Array(nombre);
    const groupes = Math.ceil(nombre/3), colonnes = Math.max(1, Math.ceil(Math.sqrt(groupes)));
    const lignes = Math.max(1, Math.ceil(groupes/colonnes));
    // [centreX,centreZ,phase, pulsation, amplitudeX, amplitudeZ].
    const bancs = new Float64Array(groupes*6);
    // [décalageX,Z, rx,ry,rz, alpha, phase, angle].
    const formes = new Float64Array(nombre*PAS);
    for (let g = 0; g < groupes; g++) {
      const j = g*6;
      bancs[j] = cote*((g%colonnes + .16 + .68*r())/colonnes-.5);
      bancs[j+1] = cote*((Math.floor(g/colonnes)+.16+.68*r())/lignes-.5);
      bancs[j+2] = TAU*r(); bancs[j+3] = .045+.055*r();
      bancs[j+4] = .7+2.2*r(); bancs[j+5] = .5+1.6*r();
    }
    for (let i = 0; i < nombre; i++) {
      const j = i*PAS, k = i%3;
      const a = TAU*r(), d = k ? 4+9*r() : 0;
      formes[j] = d*Math.cos(a); formes[j+1] = d*Math.sin(a)*.65;
      formes[j+2] = 8+8*r(); formes[j+3] = .48+1.25*r(); formes[j+4] = 2.6+3.6*r();
      formes[j+5] = (.032+.052*r())*(k ? .78 : 1)*force*12/formes[j+2];
      formes[j+6] = TAU*r(); formes[j+7] = .65*(r()-.5); instances[j+8] = formes[j+6];
      nappes[i] = {
        position: instances.subarray(j, j+3), taille: instances.subarray(j+3, j+6),
        get angle() { return instances[j+6]; }, get opacite() { return instances[j+7]; },
        get phase() { return instances[j+8]; }
      };
    }
    let vx = 0, vz = 0, angle = 0;
    function actualiser() {
      const f = borne(Math.hypot(vx,vz)/12,0,1), c = Math.cos(angle), s = Math.sin(angle);
      for (let i = 0; i < nombre; i++) {
        const j = i*PAS, g = Math.floor(i/3)*6, phase = bancs[g+2]+formes[j+6];
        const respiration = Math.sin(phase), ondulation = Math.cos(phase+formes[j+6]);
        const ox = formes[j]*(1+.12*respiration), oz = formes[j+1]+.65*ondulation;
        const x = repli(bancs[g]+ox*c-oz*s,cote), z = repli(bancs[g+1]+ox*s+oz*c,cote);
        const ry = formes[j+3]*(1+.08*respiration)*(1-.18*f);
        const bord = doux((demi-Math.abs(x))/marge)*doux((demi-Math.abs(z))/marge);
        instances[j] = cx+x; instances[j+1] = ry+.055+.10*(1+ondulation)+.09*(i%3); instances[j+2] = cz+z;
        instances[j+3] = formes[j+2]*(1+.42*f)*(1+.08*respiration);
        instances[j+4] = ry; instances[j+5] = formes[j+4]*(1-.12*f)*(1+.10*ondulation);
        instances[j+6] = angle+formes[j+7]+.09*respiration;
        instances[j+7] = formes[j+5]*bord*(.88+.12*ondulation);
      }
    }
    function pas(dt, vent) {
      if (!Number.isFinite(dt) || dt <= 0) return instances;
      dt = Math.min(dt,3600);
      let tx = 0, tz = 0;
      if (Number.isFinite(vent)) tx = 8*borne(vent,0,1);
      else if (vent && typeof vent === 'object') {
        if (Number.isFinite(vent.vx) || Number.isFinite(vent.vz)) {
          tx = borne(fini(vent.vx,0),-40,40); tz = borne(fini(vent.vz,0),-40,40);
        } else {
          const vitesse = borne(fini(vent.vitesse,8*borne(fini(vent.force,0),0,1)),0,40);
          const direction = fini(vent.direction,0);
          tx = vitesse*Math.cos(direction); tz = vitesse*Math.sin(direction);
        }
      }
      const norme = Math.hypot(tx,tz);
      if (norme > 40) { tx *= 40/norme; tz *= 40/norme; }
      // Intégrale exacte du filtre de vitesse (tau=2 s), même si dt varie.
      const a = -Math.expm1(-dt/2);
      const dx = tx*dt+(vx-tx)*2*a, dz = tz*dt+(vz-tz)*2*a;
      vx += (tx-vx)*a; vz += (tz-vz)*a;
      // Rotation non instantanée, axe non orienté (période pi).
      if (norme > .02) angle = repli(angle+repli(Math.atan2(tz,tx)-angle,Math.PI)*(-Math.expm1(-dt/5)),TAU);
      for (let g = 0; g < bancs.length; g += 6) {
        const p = bancs[g+2], q = modulo(p+bancs[g+3]*dt,TAU);
        // Petite dérive turbulente bornée même à vent nul, cohérente par banc.
        bancs[g] = repli(bancs[g]+dx+bancs[g+4]*(Math.sin(q)-Math.sin(p)),cote);
        bancs[g+1] = repli(bancs[g+1]+dz+bancs[g+5]*(Math.cos(q)-Math.cos(p)),cote);
        bancs[g+2] = q;
      }
      actualiser();
      return instances;
    }
    actualiser();
    return { nappes, instances, stride: PAS, cote, pas };
  }
  B.poste['brume-vent'] = { creer, densite };
})(globalThis.BITUME = globalThis.BITUME || {});
