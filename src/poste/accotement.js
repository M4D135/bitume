/* BITUME — bord de route procédural, en mètres, couleurs linéaires.
 * largeur = largeur TOTALE de la chaussée ; cote = droite/1 ou gauche/-1.
 * niveau = 0 ou 'leger' : 2 500 triangles ; 1/'detaille'/omis : 22 000.
 * debut/fin sont les distances cumulées sur les points fournis (tronçons de 20 m).
 * La dernière entrée peut répéter la première pour fermer le circuit. Les normales,
 * joints et semis utilisent l'abscisse globale, jamais une origine par tronçon.
 * Les surfaces continues sont conservées en priorité ; les détails sont ajoutés
 * par objets entiers dans le budget. Aucune dépendance au navigateur ni à carene.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const PI = Math.PI, EPS = 1e-8;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, n) => [a[0] * n, a[1] * n, a[2] * n];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a, secours = [0, 1, 0]) => {
    const n = Math.hypot(...a);
    return n > 1e-12 ? mul(a, 1 / n) : secours.slice();
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const melange = (a, b, t) => a + (b - a) * t;
  const HAUT = [0, 1, 0];

  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    const s = String(g === undefined ? 1 : g);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function hasard(g, i, canal) {
    let h = g ^ Math.imul(i | 0, 0x9e3779b1) ^ Math.imul(canal | 0, 0x85ebca77);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function bruit(g, x, canal) {
    const i = Math.floor(x), t = x - i, q = t * t * (3 - 2 * t);
    return melange(hasard(g, i, canal), hasard(g, i + 1, canal), q);
  }

  // Hermite à tangentes communes : pas de facette de direction aux points de l'axe.
  // Les tangentes sont bornées par les cordes, sans extrapolation de grandes anses.
  function preparer(points) {
    if (!Array.isArray(points)) throw new TypeError('accotement : points doit être une liste');
    const p = [];
    for (const q of points) {
      if (!Array.isArray(q) || q.length !== 3 || !q.every(Number.isFinite))
        throw new TypeError('accotement : chaque point doit contenir trois nombres finis');
      if (!p.length || Math.hypot(...sub(q, p[p.length - 1])) > EPS) p.push(q.slice());
    }
    if (p.length < 2) return null;
    const s = [0], dirs = [];
    for (let i = 1; i < p.length; i++) {
      const d = sub(p[i], p[i - 1]), l = Math.hypot(...d);
      s.push(s[i - 1] + l); dirs.push(mul(d, 1 / l));
    }
    const longueur = s[s.length - 1], ferme = p.length > 3 && Math.hypot(...sub(p[0], p[p.length - 1])) < EPS;
    const tangentes = p.map((_, i) => {
      if (ferme && (i === 0 || i === p.length - 1)) return mul(add(dirs[0], dirs[dirs.length - 1]), .5);
      if (i === 0) return dirs[0];
      if (i === p.length - 1) return dirs[dirs.length - 1];
      return mul(add(dirs[i - 1], dirs[i]), .5);
    });
    function repere(abscisse) {
      let a = abscisse;
      if (ferme) a = ((a % longueur) + longueur) % longueur;
      else a = clamp(a, 0, longueur);
      let lo = 0, hi = s.length - 1;
      while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (s[mi] <= a) lo = mi; else hi = mi; }
      const l = s[lo + 1] - s[lo], t = (a - s[lo]) / l, t2 = t * t, t3 = t2 * t;
      const A = p[lo], C = p[lo + 1], u = tangentes[lo], v = tangentes[lo + 1];
      const pos = A.map((x, k) => (2 * t3 - 3 * t2 + 1) * x + (t3 - 2 * t2 + t) * l * u[k]
        + (-2 * t3 + 3 * t2) * C[k] + (t3 - t2) * l * v[k]);
      const d = A.map((x, k) => (6 * t2 - 6 * t) * x / l + (3 * t2 - 4 * t + 1) * u[k]
        + (-6 * t2 + 6 * t) * C[k] / l + (3 * t2 - 2 * t) * v[k]);
      const T = unit(d, dirs[lo]), R = unit([-T[2], 0, T[0]], [0, 0, 1]);
      return { p: pos, t: T, r: R };
    }
    return { longueur, ferme, repere };
  }

  function stations(a, b, pas) {
    const r = [a];
    for (let i = Math.floor(a / pas) + 1; i * pas < b - EPS; i++) r.push(i * pas);
    if (b > a + EPS) r.push(b);
    return r;
  }
  function triangle(liste, A, C, D, nA, nC, nD) {
    const f = cross(sub(C, A), sub(D, A));
    if (Math.hypot(...f) < 1e-12) return;
    if (!nA) nA = nC = nD = unit(f);
    const inverse = dot(f, add(add(nA, nC), nD)) < 0;
    const nf = unit(inverse ? mul(f, -1) : f);
    // À un pincement d'épingle, une normale interpolée peut passer derrière
    // la face : garder une arête franche locale au lieu d'éclairer son envers.
    const garde = n => dot(n, nf) > 1e-7 ? n : nf;
    nA = garde(nA); nC = garde(nC); nD = garde(nD);
    if (inverse) liste.push([A, D, C, nA, nD, nC]);
    else liste.push([A, C, D, nA, nC, nD]);
  }
  function doubler(faces) {
    const n = faces.length;
    for (let i = 0; i < n; i++) {
      const t = faces[i];
      faces.push([t[0], t[2], t[1], mul(t[3], -1), mul(t[5], -1), mul(t[4], -1)]);
    }
    return faces;
  }
  function lisserFeuille(faces) {
    const parSommet = new Map(), ns = faces.map(t => cross(sub(t[1],t[0]),sub(t[2],t[0])));
    faces.forEach((t,i) => { for(const p of t.slice(0,3)){ if(!parSommet.has(p))parSommet.set(p,[]);parSommet.get(p).push(i); } });
    faces.forEach((t,i) => {
      const nf=unit(ns[i]);
      for(let k=0;k<3;k++){
        let n=[0,0,0];
        for(const j of parSommet.get(t[k]))if(dot(nf,unit(ns[j]))>.6)n=add(n,ns[j]);
        t[k+3]=unit(n,nf);
      }
    });
    return faces;
  }
  function nappe(ss, uu, evaluer, vers) {
    const normale = (s, u) => {
      const ds = sub(evaluer(s + .001, u), evaluer(s - .001, u));
      const du = sub(evaluer(s, u + .0001), evaluer(s, u - .0001));
      let n = unit(cross(ds, du), vers(s, u));
      if (dot(n, vers(s, u)) < 0) n = mul(n, -1);
      return n;
    };
    const rangs = ss.map(s => uu.map(u => ({ p: evaluer(s, u), n: normale(s, u) })));
    const tris = [];
    for (let i = 0; i + 1 < ss.length; i++) for (let j = 0; j + 1 < uu.length; j++) {
      const a = rangs[i][j], b = rangs[i + 1][j], c = rangs[i + 1][j + 1], d = rangs[i][j + 1];
      triangle(tris, a.p, b.p, c.p, a.n, b.n, c.n);
      triangle(tris, a.p, c.p, d.p, a.n, c.n, d.n);
    }
    return tris;
  }

  function creer(options = {}) {
    const o = options || {}, largeur = o.largeur === undefined ? 10 : o.largeur;
    if (!Number.isFinite(largeur) || largeur <= 0) throw new RangeError('accotement : largeur positive et finie requise');
    const cote = o.cote === undefined ? 1 : o.cote;
    if (![1, -1, 'droite', 'gauche'].includes(cote)) throw new RangeError('accotement : cote gauche/-1 ou droite/1');
    const signe = cote === 'gauche' || cote === -1 ? -1 : 1;
    const axe = preparer(o.points === undefined ? [] : o.points);
    if (!axe) return [];
    const leger = o.niveau === 0 || o.niveau === 'leger' || o.niveau === 'léger';
    const budget = leger ? 2500 : 22000, g = graineEntiere(o.graine), demi = largeur / 2;
    const saison = String(o.saison === undefined ? 'automne' : o.saison).toLowerCase();
    const ete = saison === 'ete' || saison === 'été', hiver = saison === 'hiver', printemps = saison === 'printemps';
    const feuillesTaux = hiver ? .48 : printemps ? .14 : ete ? .25 : 1;
    const herbes = hiver ? [[.13,.14,.08],[.20,.19,.10],[.075,.09,.045],[.26,.24,.14]] :
      ete ? [[.17,.16,.045],[.26,.22,.07],[.09,.12,.028],[.32,.27,.11]] :
      printemps ? [[.065,.16,.027],[.12,.22,.047],[.035,.10,.018],[.19,.23,.06]] :
      [[.10,.13,.027],[.17,.19,.045],[.055,.084,.018],[.25,.23,.09]];
    const feuilles = [[.32,.115,.025],[.43,.235,.055],[.19,.064,.016],[.27,.15,.043]];
    const couleurSol = hiver ? [.15,.14,.10] : ete ? [.14,.13,.045] : printemps ? [.057,.095,.025] : [.08,.085,.027];
    const L = axe.longueur;
    // Pour une boucle fermée, le bruit retrouve aussi son origine à la couture.
    const sBruit = s => axe.ferme ? ((s % L) + L) % L : s;
    const noise = (s, e, canal) => {
      if (!axe.ferme) return bruit(g, s / e, canal);
      const n = Math.max(1, Math.round(L / e)), x = sBruit(s) / L * n, i = Math.floor(x), t = x - i;
      return melange(hasard(g, i % n, canal), hasard(g, (i + 1) % n, canal), t * t * (3 - 2 * t));
    };
    const monde = (s, d, h) => { const r = axe.repere(s); return [r.p[0] + signe * d * r.r[0], r.p[1] + h, r.p[2] + signe * d * r.r[2]]; };
    const dehors = s => mul(axe.repere(s).r, signe);
    const haut = () => HAUT;
    const profil = u => .006 + .034 * Math.sin(PI * clamp(u, 0, 1));
    const bordD = (s, u) => demi + u + .015 * noise(s, .18, 8) * Math.pow(1 - clamp(u, 0, 1), 8)
      - .018 * noise(s, .23, 9) * Math.pow(clamp(u, 0, 1), 8);
    const dessus = (s, u) => monde(s, bordD(s, u), profil(u));
    const solH = (s, d) => .002 + .013 * noise(s + d * 1.7, .85, 10) * clamp(d - demi - 1, 0, 1);
    const railD = demi + 3.15;
    const rail = (s, u, dos = false) => monde(s, railD - .05 * (1 - Math.cos(4 * PI * u)) + (dos ? .006 : 0), .54 + .36 * u);
    const sortie = [];

    for (let debut = 0; debut < L - EPS; debut += 20) {
      const fin = Math.min(L, debut + 20), index = Math.round(debut / 20), pieces = [], parNom = new Map();
      let compte = 0;
      function poser(nom, groupe, mat, couleur, tris) {
        if (!tris.length || compte + tris.length > budget) return false;
        let p = parNom.get(nom);
        if (!p) {
          p = { nom: 'accotement-' + (signe > 0 ? 'd' : 'g') + '-' + index + '-' + nom, tri: [], mat, couleur: couleur.slice(), groupe };
          parNom.set(nom, p); pieces.push(p);
        }
        for (const t of tris) p.tri.push(t);
        compte += tris.length; return true;
      }
      // Pavés : la phase de 1,5 m traverse les limites de 20 m sans redémarrage.
      const us = leger ? [0,.5,1] : [0,.08,.23,.5,.77,.92,1];
      for (let k = Math.floor(debut / 1.5); k * 1.5 < fin - EPS; k++) {
        const bord0 = k * 1.5, bord1 = Math.min(L, (k + 1) * 1.5);
        const a = Math.max(debut, bord0 + (k === 0 ? 0 : .007));
        const b = Math.min(fin, bord1 - (bord1 === L ? 0 : .007));
        if (b <= a + EPS) continue;
        const ss = stations(a, b, leger ? .75 : .25), rouge = k % 2 === 0;
        const nom = rouge ? 'vibreur-rouge' : 'vibreur-blanc';
        const c = rouge ? [.42,.035,.02] : [.58,.54,.47];
        poser(nom, 'vibreur', 7, c, nappe(ss, us, dessus, haut));
        for (const u of [0, 1]) {
          const face = (s, v) => monde(s, bordD(s, u), melange(-.025, profil(u), v));
          poser(nom, 'vibreur', 7, c, nappe(ss, [0,1], face, s => mul(dehors(s), u ? 1 : -1)));
        }
        // Fermer seulement les vrais bouts de pavé, pas les coupes de streaming.
        for (const [s, sens, vrai] of [[a,-1,a > debut + EPS || a === 0], [b,1,b < fin - EPS || b === L]]) if (vrai) {
          const t = [], bas = us.map(u => monde(s, bordD(s, u), -.025)), top = us.map(u => dessus(s, u));
          const n = mul(axe.repere(s).t, sens);
          for (let j = 0; j + 1 < us.length; j++) {
            triangle(t, bas[j], top[j], top[j + 1], n,n,n);
            triangle(t, bas[j], top[j + 1], bas[j + 1], n,n,n);
          }
          poser(nom, 'vibreur', 7, c, t);
        }
        poser(nom, 'vibreur', 7, c, nappe(ss, [0,1], (s,u) => monde(s,bordD(s,u),-.025), () => [0,-1,0]));
      }
      for (let k = Math.max(1, Math.ceil((debut - .007) / 1.5)); k * 1.5 - .007 < fin; k++) {
        const a = Math.max(debut, k * 1.5 - .007), b = Math.min(fin, k * 1.5 + .007, L);
        if (b > a + EPS) poser('joints', 'joints', 7, [.07,.061,.045], nappe([a,b], us, (s,u) => monde(s,bordD(s,u),profil(u)-.003), haut));
      }
      poser('ligne', 'ligne', 7, [.58,.54,.47], nappe(stations(debut,fin,leger ? 2 : .5), [0,1],
        (s,u) => monde(s,demi-.18+.12*u,.0025), haut));
      const terreS=stations(debut,fin,leger ? 2 : .5), terreU=leger ? [0,.5,1] : [0,.2,.5,.75,1];
      const terre=nappe(terreS,terreU,(s,u)=>{const d=demi+1+3.3*u;return monde(s,d,solH(s,d)-.003);},haut);
      if(leger)poser('terre','terre',7,couleurSol,terre);
      else for(let j=0;j<terre.length;j+=2){
        const cellule=j/2,rang=Math.floor(cellule/(terreU.length-1)),col=cellule%(terreU.length-1);
        const s=(terreS[rang]+terreS[rang+1])/2,teinte=Math.min(4,Math.floor(noise(s+col*.61,1.8,109)*5));
        poser('terre-'+teinte,'terre',7,couleurSol.map(v=>v*(.90+.05*teinte)),terre.slice(j,j+2));
      }

      const ru = leger ? [0,.125,.25,.375,.5,.625,.75,.875,1] : Array.from({length:17}, (_,i) => i/16);
      const rs = stations(debut,fin,leger ? 2 : .5);
      poser('glissiere-face', 'glissiere', 1.125, [.25,.255,.24], nappe(rs,ru,(s,u)=>rail(s,u),s=>mul(dehors(s),-1)));
      poser('glissiere-dos', 'glissiere', 1.125, [.18,.19,.175], nappe(rs,ru,(s,u)=>rail(s,u,true),dehors));
      for (const u of [0,1]) poser('glissiere-ourlets', 'glissiere', 1.125, [.31,.31,.285],
        nappe(rs,[0,1],(s,v)=>monde(s,railD+.006*v,.54+.36*u),()=>[0,u ? 1 : -1,0]));

      function boite(s, d, h, ls, ld, lh, decalage = 0) {
        const r = axe.repere(s), T = unit([r.t[0],0,r.t[2]], [1,0,0]), D = dehors(s);
        const c = add(monde(s,d,h),mul(T,decalage)), sommets = [];
        for (let i = 0; i < 8; i++) sommets.push(add(c,add(mul(T,(i&1 ? .5 : -.5)*ls),add(mul(D,(i&2 ? .5 : -.5)*ld),[0,(i&4 ? .5 : -.5)*lh,0]))));
        const tris = [];
        for (const f of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]]) {
          const a=sommets[f[0]],b=sommets[f[1]],z=sommets[f[2]],w=sommets[f[3]];
          let n=unit(cross(sub(b,a),sub(z,a))); if(dot(n,sub(a,c))<0)n=mul(n,-1);
          triangle(tris,a,b,z,n,n,n); triangle(tris,a,z,w,n,n,n);
        }
        return tris;
      }
      function boulon(s, h) {
        const d = railD - .102, centre = monde(s,d-.008,h), T = unit([axe.repere(s).t[0],0,axe.repere(s).t[2]], [1,0,0]);
        const N = mul(dehors(s),-1), tris = [], anneau=[];
        for(let j=0;j<6;j++){ const a=j*PI/3; anneau.push(add(centre,add(mul(T,.013*Math.cos(a)),[0,.013*Math.sin(a),0]))); }
        for(let j=0;j<6;j++){
          const a=anneau[j],b=anneau[(j+1)%6]; triangle(tris,centre,a,b,N,N,N);
          if(!leger){const c=add(b,mul(N,-.009)),d0=add(a,mul(N,-.009)); triangle(tris,a,b,c);triangle(tris,a,c,d0);}
        }
        return tris;
      }
      for(let k=Math.ceil(debut/2); k*2<fin-EPS; k++){
        const s=k*2;
        if(leger) poser('poteaux','poteaux',1.125,[.18,.19,.175],boite(s,railD+.08,.43,.12,.10,.90));
        else {
          poser('poteaux','poteaux',1.125,[.18,.19,.175],boite(s,railD+.10,.43,.12,.012,.90));
          for(const ds of [-.055,.055]) poser('poteaux','poteaux',1.125,[.18,.19,.175],boite(s,railD+.055,.43,.012,.10,.90,ds));
          poser('entretoises','poteaux',1.125,[.21,.21,.19],boite(s,railD+.028,.72,.10,.08,.10));
        }
        poser('boulons','boulons',1.125,[.34,.33,.29],boulon(s,.63));
        if(!leger) poser('boulons','boulons',1.125,[.34,.33,.29],boulon(s,.81));
      }
      // Éclats de peinture et petites éraflures : contours irréguliers en relief.
      const pasUsure=leger ? 1.5 : .20;
      for(let k=Math.ceil(debut/pasUsure); k*pasUsure<fin-EPS; k++){
        const s=k*pasUsure+.05, u=hasard(g,k,30)<.65 ? (hasard(g,k,31)<.5 ? .045 : .955) : hasard(g,k,32);
        if(s>=fin) continue;
        const abrasion=!leger && hasard(g,k,38)<.22;
        const ls=abrasion ? .06+.14*hasard(g,k,33) : .025+.10*hasard(g,k,33);
        const lu=abrasion ? .022+.06*hasard(g,k,34) : .006+.024*hasard(g,k,34), n=leger ? 3 : 7, tris=[];
        const pos=(ds,du)=> {const a=clamp(s+ds,debut,fin),b=clamp(u+du,.004,.996);return add(dessus(a,b),[0,.0007,0]);};
        const c=pos(0,0), contour=Array.from({length:n},(_,j)=>{const a=j*2*PI/n,r=.6+.4*hasard(g,k,35+j);return pos(ls*r*Math.cos(a),lu*r*Math.sin(a));});
        for(let j=0;j<n;j++)if(!abrasion || hasard(g,k,110+j)>.18)
          triangle(tris,c,contour[j],contour[(j+1)%n],HAUT,HAUT,HAUT);
        poser('eclats-'+(k%2),'usure',7,k%2 ? [.23,.20,.15] : [.45,.42,.35],tris);
      }
      if(!leger)for(let k=Math.ceil(debut/.7);k*.7<fin-EPS;k++){
        const s=k*.7+.09*hasard(g,k,39);if(s+.06>=fin)continue;
        const d=demi-.174+.075*hasard(g,k,37), t=[];
        triangle(t,monde(s,d,.0034),monde(s+.03,d+.012,.0034),monde(s+.06,d-.004,.0034),HAUT,HAUT,HAUT);
        poser('eclats-ligne','usure',7,[.16,.145,.12],t);
      }

      // Silhouettes originales : érable à cinq pointes et chêne à lobes arrondis.
      const erable=[[0,-.55],[.13,-.28],[.48,-.4],[.39,-.06],[.77,.04],[.43,.2],[.54,.56],[.19,.43],[0,.94],[-.19,.43],[-.54,.56],[-.43,.2],[-.77,.04],[-.39,-.06],[-.48,-.4],[-.13,-.28]];
      const pasFeuille=leger ? 2 : .25;
      for(let k=Math.ceil(debut/pasFeuille);k*pasFeuille<fin-EPS;k++){
        const s=k*pasFeuille+.11*hasard(g,k,40); if(s>=fin)continue;
        const amas=.35+.65*hasard(g,Math.floor(s/3),41);
        if(hasard(g,k,42)>feuillesTaux*amas)continue;
        const choix=hasard(g,k,43), d=demi+(choix<.045 ? -.25-.75*hasard(g,k,44) : choix<.18 ? .12+.73*hasard(g,k,44)
          : choix<.82 ? 1.01+.50*hasard(g,k,44) : 1.65+2*hasard(g,k,44));
        const taille=.075+.065*hasard(g,k,45), angle=2*PI*hasard(g,k,46), ca=Math.cos(angle),sa=Math.sin(angle);
        const chene=hasard(g,k,47)<.45;
        const forme=chene ? Array.from({length:leger ? 12 : 24},(_,j)=>{
          const a=j*2*PI/(leger ? 12 : 24),r=.76+.24*Math.cos(10*a);return [.48*r*Math.sin(a),.90*r*Math.cos(a)];
        }) : erable.filter((_,i)=>!leger || i%2===0);
        const pli=(x,z)=>.12*Math.abs(x)+.09*z*z+.045*(1-Math.abs(x));
        const pliBas=Math.min(pli(0,.1),...forme.map(p=>pli(p[0],p[1])));
        const pos=(x,z)=>{
          const ds=taille*(ca*z-sa*x),dd=taille*(sa*z+ca*x),ss=clamp(s+ds,debut,fin),dd0=d+dd;
          let h=dd0>=demi+1 ? solH(ss,dd0) : dd0>=demi ? profil(dd0-demi) : .0025;
          h+=.0008+taille*(pli(x,z)-pliBas);
          return monde(ss,dd0,h);
        };
        const centre=pos(0,.1), contour=forme.map(q=>pos(q[0],q[1])), tris=[];
        for(let j=0;j<contour.length;j++){
          const a=contour[j],b=contour[(j+1)%contour.length];let n=unit(cross(sub(a,centre),sub(b,centre)));if(n[1]<0)n=mul(n,-1);
          triangle(tris,centre,a,b,n,n,n);
        }
        lisserFeuille(tris);doubler(tris);
        const teinte=Math.floor(hasard(g,k,48)*feuilles.length);
        poser((chene?'chene-':'erable-')+teinte,'feuilles',27.25,feuilles[teinte],tris);
        if(!leger){
          const nervure=[], a=add(pos(-.012,-.52),[0,.001,0]),b=add(pos(.012,-.52),[0,.001,0]),c=add(pos(.005,.72),[0,.001,0]),d0=add(pos(-.005,.72),[0,.001,0]);
          triangle(nervure,a,b,c,HAUT,HAUT,HAUT);triangle(nervure,a,c,d0,HAUT,HAUT,HAUT);
          poser('nervures','feuilles',27.25,[.32,.22,.09],nervure);
        }
      }

      // Semis en bandes de densité croissante, déphasé et regroupé en touffes.
      const pasHerbe=leger ? 1 : .25, touffes=[];
      for(let k=Math.ceil(debut/pasHerbe);k*pasHerbe<fin-EPS;k++)for(let bande=0;bande<4;bande++){
        const id=k*4+bande, s=k*pasHerbe+pasHerbe*hasard(g,id,60); if(s>=fin)continue;
        if(hasard(g,id,61)>(bande===0 ? .32 : bande===1 ? .88 : 1))continue;
        const d=demi+1.03+[.08,.65,1.4,2.4][bande]+hasard(g,id,62)*(bande===0 ? .4 : .8);
        const hauteur=(.032+.10*hasard(g,id,63))*(hiver ? .65 : 1)*(1+.12*bande);
        const tris=[], nb=leger ? 2 : 8, teinte=Math.floor(hasard(g,id,64)*4);
        for(let brin=0;brin<nb;brin++){
          const canal=120+brin*8,etendue=leger ? .07 : .16;
          const ang=2*PI*hasard(g,id,canal),a=s+(hasard(g,id,canal+1)-.5)*etendue,b=d+(hasard(g,id,canal+2)-.5)*etendue;
          const rr=axe.repere(a),T=unit([rr.t[0],0,rr.t[2]],[1,0,0]),D=dehors(a);
          const sens=add(mul(T,Math.cos(ang)),mul(D,Math.sin(ang))),large=add(mul(T,-Math.sin(ang)),mul(D,Math.cos(ang)));
          const pied=monde(a,b,solH(a,b)),h=hauteur*(.65+.6*hasard(g,id,canal+3)),w=.0025+.0045*hasard(g,id,canal+4),penche=.35+.5*hasard(g,id,canal+5);
          const ts=[0,.55,1],rangs=[];
          for(const t of ts){
            const c=add(pied,add([0,h*t,0],mul(sens,h*penche*t*t))),ray=w*(1-t)*(.7+.6*t);
            const n=unit(cross(large,add([0,h,0],mul(sens,2*h*penche*t))));
            rangs.push({a:add(c,mul(large,-ray)),b:add(c,mul(large,ray)),n});
          }
          const faces=[];
          for(let j=0;j+1<rangs.length;j++){
            const a0=rangs[j],b0=rangs[j+1];triangle(faces,a0.a,a0.b,b0.a,a0.n,a0.n,b0.n);
            if(j+2<rangs.length)triangle(faces,a0.b,b0.b,b0.a,a0.n,b0.n,b0.n);
          }
          doubler(faces);for(const t of faces)tris.push(t);
        }
        touffes.push({tris,teinte,priorite:hasard(g,id,97)});
      }
      // Si une graine atteint le plafond, raréfaction répartie dans le tronçon,
      // sans laisser sa fin nue. On ne coupe jamais un brin ou une touffe.
      touffes.sort((a,b)=>a.priorite-b.priorite);
      for(const t of touffes)poser('herbe-'+t.teinte,'herbe',27.25,herbes[t.teinte],t.tris);
      sortie.push({debut,fin,pieces});
    }
    return sortie;
  }
  B.poste.accotement = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
