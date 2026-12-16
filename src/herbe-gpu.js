/* BITUME — prairie proche. Une maille décrit un pied, partagé par les feuilles de sa touffe.
   La surface découpée du décor fait autorité : même point d'échantillonnage sur CPU et GPU. */
(function (B) {
  'use strict';
  // Mission du 6 décembre 2026 : le tore passe à 512 × 512 cases (230 m) pour que la bande lointaine
  // de Fine atteigne 110 m sans que le repli toroïdal du shader ne lise une mauvaise case.
  const N = 512, MASQUE = N - 1, TUILES = (N >> 3) * (N >> 3), PAS = .45;
  function graine(x, z) {
    let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77);
    h = Math.imul(h ^ h >>> 16, 0x7feb352d);
    return (h ^ h >>> 15) >>> 0;
  }

  // David, 28/11 : « l'affichage de l'herbe a un retard qu'on perçoit de l'ordre de 300 ms au moins ». Le rectangle
  // valide ne gagnait que 4 cases (1,8 m) par image et par côté. Après une remise à zéro (départ, coupure de caméra,
  // et chaque bascule de la Route sans fin), la voiture avançant de 3 cases par image à 270 km/h, la portée devant
  // elle ne regagnait que 0,5 m par image : 0,8 s pour revenir à 34 m, 1,5 s pour 55 m, et à 30 images par seconde
  // plus rien au-delà de 195 km/h. Chaque image a maintenant un budget d'échantillons, dépensé d'abord du côté où
  // l'on regarde : le plus grand rayon que le budget couvre dans le cône de la caméra, l'herbe proche d'abord, sur
  // toute la largeur de l'image ; chaque côté garde au moins ses 4 cases. Une bascule ne vide plus la prairie : l'ancien et le
  // nouveau décor y donnent la même herbe à 99,7 % près (relevé en jeu du 28/11), et les cases sont rééchantillonnées
  // dans le nouveau, de la tuile la plus proche de l'œil à la plus lointaine.
  const BUDGET = 3072, AU_MOINS = 4, RAFRAICHIR = 1024;
  // Dix portées de brins, exprimées en cellules du descripteur GPU (0,215 m).
  // Chaque descripteur contient quatre brins. Le tapis et les surdensités partagent ces rayons.
  // Les dernières strates commencent assez loin pour être déjà pleines
  // devant le pilote. Même le brin le plus tardif atteint sa largeur à
  // 24,6 m en Extra (106 × 2 × 0,215 × 0,9 × 0,6), contre 6,7 m auparavant.
  // Les quatre brins du tapis ne prennent pas le multiplicateur des couches
  // denses, d'où les 212 cellules de son quatrième brin.
  const RAYONS_BRINS = [512, 354, 233, 212, 128, 123, 118, 113, 109, 106];
  const BORD_FONDU = 40;
  const BANDES = [0, 1, 3, 4];
  const RANGS_BRINS = [[0, 1, 2, 3], [4, 5, 6, 7], [6, 7, 8, 9], [7, 8, 9, 9]];
  const poidsBrins = rangs => 'vec4f(' + rangs.map(k => (RAYONS_BRINS[k] / RAYONS_BRINS[rangs[0]]).toFixed(7)).join(',') + ')';
  // Tuiles 8 × 8 autour de celle de l'œil, de la plus proche à la plus lointaine (65 × 65, calculé une fois) :
  // la spire couvre tout le tore de 512 cases pour qu'aucune tuile ne garde l'ancien décor après une bascule.
  const SPIRALE = (() => {
    const t = [];
    for (let dz = -32; dz <= 32; dz++) for (let dx = -32; dx <= 32; dx++) t.push([dx, dz, dx * dx + dz * dz]);
    t.sort((p, q) => p[2] - q[2] || p[1] - q[1] || p[0] - q[0]);
    const s = new Int8Array(2 * t.length);
    t.forEach((p, i) => { s[2 * i] = p[0]; s[2 * i + 1] = p[1]; });
    return s;
  })();

  // Rectangle valide en coordonnées monde, bornes supérieures exclues. À un cut on
  // repart près de l'œil ; le shader ne lit jamais les anciennes cases hors rectangle.
  function clipmap(decorInit, envoyer) {
    let decor = decorInit;
    const rect = new Int32Array(4), tampon = new Float32Array(4096 * 8);
    const occupe = new Uint8Array(N*N), comptes = new Uint8Array(TUILES);
    const bas = new Float32Array(TUILES), haut = new Float32Array(TUILES);
    const marque = new Uint8Array(TUILES), ordre = new Int8Array(4), score = new Float64Array(4);
    const ext = new Float64Array(4), etendue = new Int32Array(4), cible = new Int32Array(4), plancher = new Int32Array(4);
    let generation = 0, aRafraichir = false;
    // Portée du rectangle en cases par côté : 128 (57,6 m) en Légère et Moyenne comme autrefois ; Fine et Extra
    // montent à 240 (108 m) pour que le tapis de 110 m ait des cases sous les pieds. La moitié du tore (128 m)
    // n'est jamais franchie : le repli toroïdal du shader ne servirait qu'au-delà, hors de toute bande.
    let limite = 128, avance = 0;
    // L'eau littorale peut avoir une découpe supplémentaire hors des triangles :
    // dans ce cas garder la racine au point précisément interrogé.
    let sonde = decor.niveauEauA ? {} : {rayonPied:0};
    const habitat = {};
    let echantillons = 0;
    function remplir(x0, z0, x1, z1) {
      for (let x = x0; x < x1;) {
        const px = x & MASQUE, w = Math.min(x1 - x, N - px);
        for (let z = z0; z < z1;) {
          const pz = z & MASQUE, h = Math.min(z1 - z, N - pz, Math.floor(4096 / w));
          let i = 0;
          for (let b = z; b < z + h; b++) for (let a = x; a < x + w; a++, i += 8) {
            const g = graine(a, b);
            const X = (a + ((g & 255) + .5) / 256) * PAS, Z = (b + (((g >>> 8) & 255) + .5) / 256) * PAS;
            const s = decor.surfaceHerbe(X, Z, sonde);
            const cellule = (b & MASQUE) * N + (a & MASQUE), tuile = ((b & MASQUE) >> 3) * (N >> 3) + ((a & MASQUE) >> 3);
            comptes[tuile] -= occupe[cellule]; occupe[cellule] = 0;
            if (!s) { tampon[i + 7] = 0; continue; }
            tampon[i] = s.y; tampon[i + 1] = s.normal[0]; tampon[i + 2] = s.rayonPied || 0; tampon[i + 3] = s.normal[2];
            tampon[i + 4] = s.color[0]; tampon[i + 5] = s.color[1]; tampon[i + 6] = s.color[2];
            // Comme le semis d'origine (lot H) : un accotement n'est jamais chauve, même au milieu d'une clairière.
            const herbe = decor.ecologie ? decor.ecologie.echantillonner(X, Z, habitat).herbe : 1;
            tampon[i + 7] = s.type === 'accotement' ? Math.max(.26, herbe) : herbe;
            if (tampon[i+7] > .001) {
              bas[tuile] = comptes[tuile] ? Math.min(bas[tuile],s.y) : s.y;
              haut[tuile] = comptes[tuile] ? Math.max(haut[tuile],s.y) : s.y;
              comptes[tuile]++; occupe[cellule]=1;
            }
          }
          envoyer(px, pz, w, h, tampon); echantillons += w * h; z += h;
        }
        x += w;
      }
    }
    const dansArc = (t, demi, angle) => Math.abs(Math.atan2(Math.sin(angle - t), Math.cos(angle - t))) <= demi;
    // Part de chaque côté (0 vers -x, 1 vers -z, 2 vers +x, 3 vers +z) dans le cône de la vue au sol : direction
    // (ax, az), demi-angle `demi`. Sans direction, la prairie grandit en carré.
    function cone(ax, az, demi) {
      if (!(Math.abs(ax) + Math.abs(az) > 1e-6)) { ext[0] = ext[1] = ext[2] = ext[3] = 1; return; }
      const t = Math.atan2(az, ax), c0 = Math.cos(t - demi), c1 = Math.cos(t + demi), s0 = Math.sin(t - demi), s1 = Math.sin(t + demi);
      const cmax = dansArc(t, demi, 0) ? 1 : Math.max(c0, c1), cmin = dansArc(t, demi, Math.PI) ? -1 : Math.min(c0, c1);
      const smax = dansArc(t, demi, Math.PI / 2) ? 1 : Math.max(s0, s1), smin = dansArc(t, demi, -Math.PI / 2) ? -1 : Math.min(s0, s1);
      ext[0] = Math.max(0, -cmin); ext[1] = Math.max(0, -smin); ext[2] = Math.max(0, cmax); ext[3] = Math.max(0, smax);
    }
    // Étendues visées pour un rayon R (cases) : jamais en deçà de l'existant ni au-delà de la fenêtre de la porté.
    function viser(R) {
      for (let k = 0; k < 4; k++) cible[k] = Math.max(etendue[k], Math.min(limite, Math.ceil(ext[k] * R) + 2));
      return (cible[0] + cible[2]) * (cible[1] + cible[3]);
    }
    // Plus grand rayon dont les étendues visées tiennent dans le budget (dichotomie sur des aires exactes).
    function rayon(aire, budget) {
      if (viser(256) - aire <= budget) return 256;
      let bas = 0, haut = 256;
      for (let i = 0; i < 9; i++) { const m = (bas + haut) >> 1; if (viser(m) - aire <= budget) bas = m; else haut = m; }
      return bas;
    }
    // (ax, az) : direction de la vue au sol ; demi : demi-angle horizontal de la caméra (radians). Tous deux facultatifs.
    function maj(x, z, ax = 0, az = 0, demi = 1.05, extra = false, champComplet = false) {
      const cx = Math.floor(x / PAS), cz = Math.floor(z / PAS);
      let a = Math.max(rect[0], cx - limite), b = Math.max(rect[1], cz - limite);
      let c = Math.min(rect[2], cx + limite), d = Math.min(rect[3], cz + limite);
      echantillons = 0;
      const facteur = Math.min(1, B.budgetTriangles?.facteur() || 1);
      let budget = Math.round(BUDGET * facteur);
      if (cx < a || cz < b || cx >= c || cz >= d) {
        avance = 0;
        a = cx - 16; b = cz - 16; c = cx + 16; d = cz + 16;
        remplir(a, b, c, d);
        aRafraichir = false;   // le rectangle ne garde rien de l'ancien décor
        budget = Math.max(0, 2 * budget - 1024);   // noyau immédiat, coût de la coupe borné en surcharge
      }
      // étendues actuelles depuis la case de l'œil (côté +x et +z : case de l'œil comprise)
      etendue[0] = cx - a; etendue[1] = cz - b; etendue[2] = c - cx; etendue[3] = d - cz;
      cone(ax, az, Math.min(1.45, Math.max(.5, demi + .09)));
      // d'abord le cône de la vue, aussi loin que le budget le permet
      const aire = (etendue[0] + etendue[2]) * (etendue[1] + etendue[3]);
      const R = rayon(aire, budget);
      // En diagonale la voiture consomme deux bandes à la fois. Un budget fixe
      // finit alors par passer derrière l’œil. Réserver la portée du cône dans
      // le repère courant, même si le gouverneur réduit le travail hors champ.
      // Seules les bandes neuves sont semées, jamais le carré complet.
      if (limite > 128) {
        avance = Math.min(extra ? 216 : 176, avance ? avance + 6 : extra ? 100 : 76);
        viser(Math.max(R, avance));
      } else viser(R);
      if (R >= 256) {
        // le cône est plein : le reste du budget agrandit le carré entier, et chaque côté garde ses 4 cases comme
        // autrefois, si bien que toute la fenêtre finit toujours par se remplir
        const depense = (cible[0] + cible[2]) * (cible[1] + cible[3]) - aire;
        for (let k = 0; k < 4; k++) { plancher[k] = etendue[k] + AU_MOINS; etendue[k] = cible[k]; ext[k] = 1; }
        const aire2 = (cible[0] + cible[2]) * (cible[1] + cible[3]);
        viser(rayon(aire2, budget - depense));
        for (let k = 0; k < 4; k++) cible[k] = Math.min(limite, Math.max(cible[k], plancher[k]));
      }
      // La première vue de course est semée sous le voile de chargement.
      // Les 40 cases du fondu de bord entourent tout le champ, y compris
      // derrière l’œil. Sans cette marge, les brins proches s’épaississent
      // même à l’arrêt. Conserver cette couverture en tournant la caméra.
      if (champComplet && limite > 128) {
        cone(ax, az, Math.min(1.45, Math.max(.5, demi + .09)));
        const rayonBrins = Math.ceil(RAYONS_BRINS[0] * .215 / PAS) + 1;
        for (let k = 0; k < 4; k++)
          cible[k] = Math.max(cible[k], Math.min(limite, Math.ceil(ext[k] * rayonBrins) + BORD_FONDU + 1));
      }
      // côtés dans l'ordre du regard ; chacun s'étend sur la largeur déjà atteinte par les précédents
      score[0] = -ax; score[1] = -az; score[2] = ax; score[3] = az;
      ordre[0] = 0; ordre[1] = 1; ordre[2] = 2; ordre[3] = 3;
      for (let i = 1; i < 4; i++) for (let j = i; j > 0 && score[ordre[j]] > score[ordre[j - 1]]; j--) {
        const t = ordre[j]; ordre[j] = ordre[j - 1]; ordre[j - 1] = t;
      }
      for (let k = 0; k < 4; k++) {
        const cote = ordre[k];
        if (cote === 0) { const n = cx - cible[0]; if (n < a) { remplir(n, b, a, d); a = n; } }
        else if (cote === 1) { const n = cz - cible[1]; if (n < b) { remplir(a, n, c, b); b = n; } }
        else if (cote === 2) { const n = cx + cible[2]; if (n > c) { remplir(c, b, n, d); c = n; } }
        else { const n = cz + cible[3]; if (n > d) { remplir(a, d, c, n); d = n; } }
      }
      rect[0] = a; rect[1] = b; rect[2] = c; rect[3] = d;
      if (aRafraichir) rafraichir(cx, cz, Math.max(budget - echantillons, RAFRAICHIR), ax, az, Math.cos(Math.min(1.45, demi + .2)));
      return rect;
    }
    // Après un changement de décor : rééchantillonne les cases du rectangle tuile par tuile, d'abord celles du cône de
    // la vue (et les voisines de l'œil), puis les autres, chaque fois de la plus proche à la plus lointaine. Une tuile du
    // tore porte jusqu'à quatre morceaux du rectangle (ses deux bouts partiels sur chaque axe) : elle se refait d'un
    // coup et se marque une fois par génération. (cx, cz) : case de l'œil ; cosDemi : cosinus du demi-angle de la vue.
    function rafraichir(cx, cz, budget, ax, az, cosDemi) {
      const r0 = rect[0], r1 = rect[1], r2 = rect[2], r3 = rect[3], tx = cx >> 3, tz = cz >> 3;
      const na = Math.hypot(ax, az), dirige = na > 1e-6;
      for (let passe = 0; passe < 2; passe++) {
        for (let i = 0; i < SPIRALE.length; i += 2) {
          const X = tx + SPIRALE[i], Z = tz + SPIRALE[i + 1], k = (Z & 63) * 64 + (X & 63);
          if (marque[k] === generation) continue;
          if (Math.max(8 * X, r0) >= Math.min(8 * X + 8, r2) || Math.max(8 * Z, r1) >= Math.min(8 * Z + 8, r3)) continue;
          if (passe === 0 && dirige) {
            const dx = 8 * X + 4 - cx, dz = 8 * Z + 4 - cz, d = Math.hypot(dx, dz);
            if (d > 12 && dx * ax + dz * az < cosDemi * d * na) continue;   // hors du cône : à la seconde passe
          }
          if (budget <= 0) return;
          for (let j = -1; j <= 1; j++) for (let h = -1; h <= 1; h++) {
            const X2 = X + 64 * h, Z2 = Z + 64 * j;
            const x0 = Math.max(8 * X2, r0), x1 = Math.min(8 * X2 + 8, r2), z0 = Math.max(8 * Z2, r1), z1 = Math.min(8 * Z2 + 8, r3);
            if (x0 >= x1 || z0 >= z1) continue;
            remplir(x0, z0, x1, z1); budget -= (x1 - x0) * (z1 - z0);
          }
          marque[k] = generation;
        }
      }
      aRafraichir = false;
    }
    // Un descripteur pour 64 pieds. L'enveloppe englobe aussi les pointes couchées ;
    // une ancienne altitude dans une tuile recyclée ne peut que la rendre plus conservative.
    // `d2out` (facultatif) reçoit le carré de la distance tuile/œil de chaque entrée, pour le tri fovéal de
    // gpuColor ; `grand` (facultatif) porte la bande du tapis à 512 cases (110 m) en Fine et Extra.
    const etendueBrins = new Int32Array(4);
    // 0.2.511 : rayon d'une bande dont le fondu s'étend de `pas` mètres au-delà de 60 % de la portée (même règle que le WGSL).
    const etendre = (portee, pas) => Math.max(portee, .6 * portee + pas);
    function visibles(v, ultra, liste, d2out, grand, densite = 1, fonduPas = 0) {
      const m=v.vp, ex=v.oeil[0], ez=v.oeil[2];
      let n=0;
      const f0=grand?512:256;
      const nBandes = ultra ? 4 : 3;
      const portees = etendueBrins;
      portees[0] = f0;
      for (let b = 1; b < nBandes; b++) portees[b] = Math.round(RAYONS_BRINS[RANGS_BRINS[b][0]] * densite);
      for(let z=rect[1]>>3;z<=(rect[3]-1)>>3;z++) for(let x=rect[0]>>3;x<=(rect[2]-1)>>3;x++){
        const k=(z&63)*64+(x&63);
        if (!comptes[k]) continue;
        const X=(8*x+4)*PAS, Z=(8*z+4)*PAS, Y=(bas[k]+haut[k])*.5;
        const dx=Math.max(0,Math.abs(X-ex)-2.2), dz=Math.max(0,Math.abs(Z-ez)-2.2), d2=dx*dx+dz*dz;
        if(d2>etendre(f0*.215,fonduPas)**2) continue;
        const hy=(haut[k]-bas[k])*.5+.8;
        const w=m[3]*X+m[7]*Y+m[11]*Z+m[15];
        let visible=true;
        for(let j=0;j<3 && visible;j++){
          const p=m[j]*X+m[4+j]*Y+m[8+j]*Z+m[12+j], signe=p<0?-1:1;
          const rayon=2.6*(Math.abs(m[3]-signe*m[j])+Math.abs(m[11]-signe*m[8+j]))+hy*Math.abs(m[7]-signe*m[4+j]);
          visible=w+rayon>=Math.abs(p);
        }
        if(!visible) continue;
        // Les mêmes feuilles mondiales qu'en .334. Les bandes partagent leur portée
        // avec le fondu WGSL et non avec un seuil en pixels dépendant du rétroviseur.
        for(let b=0;b<nBandes;b++){
          const f=BANDES[b], taille=portees[b];
          if(d2>etendre(taille*.215,fonduPas)**2) continue;
          if(n+4>liste.length) break;
          if(d2out) d2out[n>>2]=d2;
          liste[n++]=x*8; liste[n++]=z*8; liste[n++]=f; liste[n++]=taille;
        }
      }
      return n;
    }
    function reinitialiser(nouveauDecor) {
      decor = nouveauDecor;
      sonde = decor.niveauEauA ? {} : {rayonPied:0};
      rect.fill(0); occupe.fill(0); comptes.fill(0);
      aRafraichir = false;
    }
    // Nouveau décor au même endroit (bascule de la Route sans fin) : la prairie reste affichée et se rééchantillonne.
    function changer(nouveauDecor) {
      decor = nouveauDecor;
      sonde = decor.niveauEauA ? {} : {rayonPied:0};
      if (++generation > 255) { generation = 1; marque.fill(0); }
      aRafraichir = true;
    }
    return { maj, visibles, reinitialiser, changer,
      // Fenêtre de cases de chaque côté de l'œil (128 = 57,6 m autrefois ; 240 = 108 m en Fine et Extra).
      fixerPortee(n) { limite = Math.max(16, Math.min(248, n | 0)); },
      get echantillons() { return echantillons; },
      get enRafraichissement() { return aRafraichir; } };
  }

  const shader = `
struct Source { pos:vec4f, flux:vec4f }
struct Vue {
  vp:mat4x4f, ombre:mat4x4f, oeil:vec4f, soleil:vec4f, direct:vec4f,
  ambiance:vec4f, brume:vec4f, rect:vec4f, vent:vec4f, ecran:vec4f, sources:array<Source,16>, pas:vec4f
}
@group(0) @binding(0) var<uniform> u:Vue;
@group(0) @binding(1) var sol:texture_2d<f32>;
@group(0) @binding(2) var atlas:texture_depth_2d;
@group(0) @binding(3) var<storage,read> tuiles:array<vec4i>;
struct V { @builtin(position) p:vec4f, @location(0) couleur:vec3f }
fn hash(c:vec2i)->u32 {
  var h = (u32(c.x)*0x9e3779b1u) ^ (u32(c.y)*0x85ebca77u);
  h = (h ^ (h >> 16u))*0x7feb352du; return h ^ (h >> 15u);
}
fn alea(h:u32)->vec2f { return (vec2f(f32(h&255u),f32((h>>8u)&255u))+.5)/256.; }
// Identité du centre de Voronoï le plus proche, en coordonnées monde.
fn colonie(p:vec2f)->vec2f {
  let q=p*.64; let cell=vec2i(floor(q)); var mieux=9.; var direction=vec2f(0.);
  for(var j=-1;j<=1;j++){for(var i=-1;i<=1;i++){
    let c=cell+vec2i(i,j); let h=hash(c);
    let delta=vec2f(c)+.12+.76*alea(h)-q; let d=dot(delta,delta);
    if(d<mieux){mieux=d; direction=delta*.6+alea(h>>16u)-.5;}
  }} return direction;
}
fn ombrage(r:vec3f)->f32 {
  if(u.soleil.w<.5){return 1.;}
  let s=u.ombre*vec4f(r+vec3f(0.,.018,0.),1.);
  let p=s.xyz/s.w*.5+.5;
  if(any(p<=vec3f(.001))||any(p>=vec3f(.999))){return 1.;}
  var uv=p.xy;
  if(u.direct.w<.5){uv=uv*.5+vec2f(.5,0.);}
  uv.y=1.-uv.y;
  let dim=vec2f(textureDimensions(atlas)); let tex=uv*dim-.5; let k=vec2i(floor(tex)); let f=fract(tex);
  let z=p.z-.0007;
  let a=step(z,textureLoad(atlas,k,0)); let b=step(z,textureLoad(atlas,k+vec2i(1,0),0));
  let c=step(z,textureLoad(atlas,k+vec2i(0,1),0)); let d=step(z,textureLoad(atlas,k+vec2i(1,1),0));
  return mix(.32,1.,mix(mix(a,b,f.x),mix(c,d,f.x),f.y));
}
// Une lame, six sommets. La passe de calcul et le chemin direct
// partagent les mêmes formules et les mêmes identifiants de brins.
struct Lame {
  racine:vec3f, hauteur:f32, normale:vec3f, lumiere:f32,
  pigment:vec3f, largeur:f32, direction:vec2f, graine:f32, distanceOeil:f32,
  pointe:vec2f, couche:f32, court:f32
}
@group(0) @binding(4) var<storage,read> brins:array<Lame>;
@group(0) @binding(5) var<storage,read_write> semis:array<Lame>;
fn preparerLame(id:u32)->Lame {
  // Les couches de détail rejoignent le tapis avant le premier plan.
  // Les identités ne dépendent pas de l'œil.
  let tuile=tuiles[id>>8u]; let taille=tuile.w;
  let sousBrin=i32(id&3u); let cellIdx=(id>>2u)&63u;
  let feuille=(tuile.z&255)*4+sousBrin;
  let cell=tuile.xy+vec2i(i32(cellIdx&7u),i32(cellIdx>>3u));
  var vide:Lame;
  if(any(cell<vec2i(u.rect.xy))||any(cell>=vec2i(u.rect.zw))){return vide;}
  let phys=(cell&vec2i(511))*vec2i(2,1);
  let teinte=textureLoad(sol,phys+vec2i(1,0),0);
  if(teinte.w<=.001){return vide;}
  let rnd=alea(hash(cell+vec2i(feuille*139+17,43+sousBrin*67)));
  let tsol=textureLoad(sol,phys,0);
  let n=vec3f(tsol.y,sqrt(max(.01,1.-dot(tsol.yw,tsol.yw))),tsol.w);
  let sub=(vec2f(f32(sousBrin&1),f32(sousBrin>>1))*.5+alea(hash(cell+vec2i(71+feuille*53,29+feuille*97)))*.5-.5)*.84*tsol.z;
  let ecart=sub+(alea(hash(cell+vec2i(457,73+feuille*97)))-.5)*.56*tsol.z;
  // Le pied est au point de la case sondé par graine() : au centre de la case, les touffes s'alignaient en rangs.
  let xz=(vec2f(cell)+alea(hash(cell)))*.45+ecart;
  let racine=vec3f(xz.x,tsol.x-dot(n.xz,ecart)/n.y,xz.y);
  let vers=u.oeil.xyz-racine; let dist=length(vers);
  let bande=tuile.z&255;
  var poids=${poidsBrins(RANGS_BRINS[0])};
  if(bande==1){poids=${poidsBrins(RANGS_BRINS[1])};}
  if(bande==3){poids=${poidsBrins(RANGS_BRINS[2])};}
  if(bande==4){poids=${poidsBrins(RANGS_BRINS[3])};}
  // Chaque lame s'épaissit à sa hauteur finale, avec un léger décalage permanent par graine.
  // Approche et recul parcourent exactement le même fondu, sans tirage par image.
  let portee=f32(taille)*.215*poids[sousBrin]*(.90+.10*rnd.x);
  let bordCarte=min(vec2f(cell)+.5-u.rect.xy,u.rect.zw-vec2f(cell)-.5);
  let fonduCarte=smoothstep(0.,u.ecran.w,min(bordCarte.x,bordCarte.y));
  // 0.2.511 : à basse cadence et grande vitesse, la voiture franchissait le fondu d'un sous-brin (40 % de sa portée,
  // 5 m pour les plus denses en Extra) en une seule image : des brins surgissaient à quelques mètres. Le fondu s'étend
  // alors au-delà de la portée sur quatre pas d'image (u.pas.x), sans se refermer brusquement au freinage.
  // Décaler les pointes longues vers le lointain, sans déplacer le seuil
  // de pleine largeur ni dépasser la couverture de leur bande (etendre).
  // La graine de hauteur reste attachée au pied, même au freinage.
  // La liste CPU et toutes les lames partagent la même avancée effective.
  // Retirer le retard avant le max évite de rétracter les longs brins.
  let plage=max(u.pas.x,u.pas.z)-u.pas.w;
  let debut=max(portee,.60*portee+plage);
  let limite=f32(taille)*.215;
  let entree=mix(debut,max(limite,.60*limite+plage),u.pas.y*(.98+.02*rnd.y));
  var largeurVue=1.-smoothstep(.60*portee,entree,dist);
  if(u.pas.y>.5){
    // Le premier plan reste plein à 22 m. Sur les petites portées, avancer le
    // plateau de pleine largeur d'une fraction du pas de référence (6 m).
    // Une rampe uniforme répartit alors la variation sur toute la distance.
    let pleine=max(22.,.60*portee);
    let proche=.95-.125*(pleine-22.);
    let plateau=pleine+6.*max(0.,proche);
    largeurVue=1.-clamp((dist-plateau)/(entree-plateau),0.,1.);

    // Entre 6,6 et 7,5 m par image, rejoindre la courbe de forte charge.
    // La condition est uniforme. Les 16 derniers mètres restent réservés
    // à la pointe quand un seul pas peut atteindre 12,86 m à 324 km/h.
    if(u.pas.x>26.4){
      let r=dist-pleine;
      let corps=entree-pleine-16.;
      let pointe=clamp((r-corps)/16.,0.,1.);
      let q=clamp(r/corps,0.,1.);
      let ease=max(.54,proche)*clamp((40.-corps)/16.,0.,1.);
      let ratio=mix(.35,.245,clamp((plage-36.)/12.,0.,1.));
      let charge=mix(1.-mix(q,q*q*(1.5-.5*q),ease),1.-pointe,ratio);
      largeurVue=mix(largeurVue,charge,clamp((u.pas.x-26.4)/3.6,0.,1.));
    }
  }
  let fade=largeurVue*smoothstep(.0,.32,teinte.w)*fonduCarte;
  if(fade<.001){return vide;}
  let proj=u.vp*vec4f(racine,1.);
  if(proj.w<-.7 || any(abs(proj.xy)>vec2f(proj.w+.85))){return vide;}
  let groupe=colonie(xz); let angle=6.283185*rnd.x;
  let dir=vec2f(cos(angle),sin(angle));
  let temps=u.oeil.w; let vent=u.vent.xy; let courant=vent/max(1.,length(vent));
  let onde=.5+.5*sin(dot(xz,vec2f(.24,.17))-temps*1.9+.7*sin(dot(xz,vec2f(-.11,.08))-temps*.7));
  var souffle=courant*(.09+.45*onde)*min(1.,length(vent)*.3); var couche=0.;
  // Grand vent : vent.zw porte la direction constante de la séance, longue de sa force. La prairie se couche par
  // nappes, sous le même front de rafale que les arbres (FERRO 0.3.73).
  let force=length(u.vent.zw);
  if(force>0.){
    let sens=u.vent.zw/force; let long=dot(xz,sens); let travers=dot(xz,vec2f(-sens.y,sens.x));
    let rafale=clamp(.5+.34*sin(long*.052-temps*.95+1.4*sin(travers*.031+temps*.11))+.22*sin(long*.121-temps*2.1+travers*.067),0.,1.);
    let fremi=sin(dot(xz,vec2f(2.3,1.7))-temps*(9.+4.*rnd.x)+6.283*rnd.y);
    souffle+=sens*force*(.45+.95*rafale+.16*fremi); couche=force*(.18+.62*rafale);
  }
  var sillages=u32(tuile.z)>>8u;
  while(sillages!=0u){
    let k=firstTrailingBit(sillages); sillages &= sillages-1u;
    let s=u.sources[k]; let delta=xz-s.pos.xz;
    let arriere=-dot(delta,s.flux.xy); let d=length(delta+s.flux.xy*max(arriere,0.));
    let force=s.flux.w*(1.-smoothstep(.2,s.pos.w,d))*(1.-smoothstep(0.,s.flux.z,max(arriere,0.)))*
      (1.-smoothstep(1.,4.,abs(racine.y-s.pos.y)));
    souffle-=s.flux.xy*force; couche=max(couche,force);
  }
  let court=1.-smoothstep(.40,1.,u.ambiance.w);
  let hauteur=(.19+.33*rnd.y+.12*length(groupe))*(.66+.34*teinte.w)*u.ambiance.w;
  let pointe=(groupe*.72+dir*.5)*(1.-.25*court)+souffle;
  return Lame(racine,hauteur,n,ombrage(racine),teinte.rgb,fade,dir,rnd.y,dist,pointe,couche,court);
}
@compute @workgroup_size(64)
fn preparer(@builtin(global_invocation_id) index:vec3u) {
  let id=index.x; let lame=preparerLame(id);
  if(lame.hauteur==0.){semis[id].hauteur=0.;return;}
  semis[id]=lame;
}
fn sommet(vi:u32,lame:Lame)->V {
  var v:V; v.p=vec4f(0.,0.,2.,1.);
  if(lame.hauteur==0.){return v;}
  let racine=lame.racine;let hauteur=lame.hauteur;let n=lame.normale;
  let pointe=lame.pointe;let couche=lame.couche;let court=lame.court;
  let dir=lame.direction;let cote=vec2f(-dir.y,dir.x);
  let fade=lame.largeur;let vers=u.oeil.xyz-racine;let dist=lame.distanceOeil;
  let t=f32(vi>>1u)/2.;
  // Sur l'accotement tondu, une lame de 6 cm gardait la largeur d'une
  // touffe de prairie. Adapter aussi sa section, de 8 à 18 mm au pied.
  // La pointe conserve sa hauteur pendant le fondu, même à grande vitesse.
  let baseLame=mix(.007+.009*lame.graine,.004+.005*lame.graine,court);
  let largeur=(1.-.36*t-.60*t*t)*max(baseLame,dist*u.ecran.x*.85)*fade;
  // Bézier quadratique : pied fixe, contrôle presque vertical, pointe libre.
  let centre=racine+n*hauteur*(t*(1.-.52*couche)-.22*t*t)+
    vec3f(pointe.x,0.,pointe.y)*hauteur*t*t;
  let bord=select(-largeur,largeur,(vi&1u)==1u);
  // La torsion autour de la nervure laisse la pointe visible même si
  // le pied est vu de profil. Même nombre de sommets par lame.
  let vrille=(lame.graine-.5)*t;
  let section=cote*(1.-.5*vrille*vrille)+dir*vrille;
  let monde=centre+vec3f(section.x,0.,section.y)*bord;
  v.p=u.vp*vec4f(monde,1.); v.p.z=(v.p.z+v.p.w)*.5;
  let sb=select(-1.,1.,(vi&1u)==1u);
  let normale=normalize(n+vec3f(dir.x,0.,dir.y)*(.20+.48*t)+vec3f(section.x,0.,section.y)*(sb*.32));
  let l=u.soleil.xyz; let ombre=lame.lumiere; let vue=vers/max(.01,dist);
  let transmission=pow(max(0.,dot(-vue,l)),3.)*(.25+.75*t)*.36;
  // Accord sol/herbe (mission du 6 décembre 2026) : ombre douce au pied et pointe éclairée tout en gardant
  // la radiance moyenne calée sur la teinte verte du sol pour fondre sans couture à 110 m.
  let chaume=mix(vec3f(.79,.66,.48),vec3f(1.32,.94,.52),lame.graine);
  let pigment=mix(vec3f(1.),chaume,court)*mix(lame.pigment*.82,lame.pigment*vec3f(1.24,1.14,.88),t*(.38+.62*lame.graine));
  let eclairage=u.ambiance.rgb+ombre*u.direct.rgb*(max(.0,dot(normale,l))+vec3f(1.,.78,.41)*transmission);
  let lin=mix(pigment*eclairage*mix(.38,1.32,t),u.brume.rgb,min(.86,1.-exp(-dist*u.brume.w)));
  // FERRO 0.3.39 : la scène WebGPU est en radiance linéaire ; courbe d'affichage et vignettage se font une seule fois
  // dans post.wgsl. L'herbe rend donc sa radiance, brume comprise.
  v.couleur=max(lin,vec3f(0.));
  return v;
}
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) id:u32)->V {
  return sommet(vi,preparerLame(id));
}
@vertex fn depuisSemis(@builtin(vertex_index) vi:u32,@builtin(instance_index) id:u32)->V {
  return sommet(vi,brins[id]);
}
@fragment fn fs(v:V)->@location(0) vec4f {
  return vec4f(v.couleur,1.);
}
`;
  // ——— Sélection fovéal (mission du 6 décembre 2026, zéro pop) ———
  // Les tuiles sont triées par distance au œil (seaux de 8 m jusqu'à 256 m, zéro allocation par image) puis
  // distribuées par couches : le tapis continu d'abord, du plus proche au plus lointain, puis les bandes de
  // surdensité dans le cône du regard. Garantie : aucune tuile du tapis à moins de 35 m devant la caméra (cône
  // large de 72°) n'est privée de sa couche, quel que soit le budget — c'est la ligne de pop du 6 décembre que
  // cette garantie supprime. Exportée pour les tests.
  const BACS = 33, PAS_BAC2 = 512, NEAR2 = 35*35, GARDE = 900, COS_GARDE = .30;
  const tri = {compte:new Int32Array(BACS), debut:new Int32Array(BACS), ordre:new Int32Array(8192), pris:new Uint8Array(8192)};
  function selectionner(liste, d2, mots, max, sortie, ox, oz, gx, gz, cosF3, cosF4, ultra) {
    const n = mots >> 2;
    if (!n) return 0;
    const {compte, debut, ordre, pris} = tri;
    compte.fill(0, 0, BACS); pris.fill(0, 0, n);
    for (let i = 0; i < n; i++) { let b = (d2[i] / PAS_BAC2) | 0; if (b > 32) b = 32; compte[b]++; }
    let s = 0;
    for (let b = 0; b < BACS; b++) { debut[b] = s; s += compte[b]; }
    compte.fill(0, 0, BACS);
    for (let i = 0; i < n; i++) { let b = (d2[i] / PAS_BAC2) | 0; if (b > 32) b = 32; ordre[debut[b] + compte[b]++] = i; }
    const avecRegard = gx !== 0 || gz !== 0;
    let ec = 0;
    const dansCone = (i, seuilCos, distMin2) => {
      if (!avecRegard) return true;
      const dx = (liste[i*4] + 4) * PAS - ox, dz = (liste[i*4+1] + 4) * PAS - oz, d2c = dx*dx + dz*dz;
      if (d2c <= distMin2) return true;
      const devant=dx*gx+dz*gz;
      if (devant >= seuilCos*Math.sqrt(d2c)) return true;
      // Une tuile fait 3,60 m de côté. En virage son bord entre dans le
      // champ avant son centre. Conserver les touffes dès que le disque
      // circonscrit touche le cône, sans changer le budget du tapis.
      if (!distMin2) return false;
      const lateral=Math.abs(dx*gz-dz*gx);
      return lateral*seuilCos-devant*Math.sqrt(1-seuilCos*seuilCos) <= 4*PAS*Math.SQRT2;
    };
    const ajoute = (i) => {
      sortie[ec*4] = liste[i*4]; sortie[ec*4+1] = liste[i*4+1]; sortie[ec*4+2] = liste[i*4+2]; sortie[ec*4+3] = liste[i*4+3];
      pris[i] = 1; ec++;
    };
    // 1) le tapis garanti : chaque tuile f0 à moins de 35 m devant le regard, dans la limite de sûreté GARDE.
    //    Le balayage est complet (pas d'arrêt sur seuil) : les seaux ne trient que la distance au moyen d'un
    //    entier, l'ordre exact à l'intérieur d'un seau n'est pas garanti.
    for (let j = 0; j < n && ec < GARDE; j++) {
      const i = ordre[j];
      if (liste[i*4+2] !== 0 || d2[i] > NEAR2) continue;
      if (dansCone(i, COS_GARDE, 0)) ajoute(i);
    }
    // 2) le reste du tapis, du plus proche au plus lointain, jusqu'au budget.
    for (let j = 0; j < n && ec < max; j++) {
      const i = ordre[j];
      if (liste[i*4+2] === 0 && !pris[i]) ajoute(i);
    }
    // 3) les bandes de surdensité, toujours du plus proche au plus lointain, dans le cône du pilote.
    for (let j = 0; j < n && ec < max; j++) {
      const i = ordre[j]; const f = liste[i*4+2];
      if (pris[i]) continue;
      if (f === 1) { if (dansCone(i, .48, 144)) ajoute(i); }
      else if (f === 3) { if (dansCone(i, cosF3, 49)) ajoute(i); }
      else if (ultra && f === 4) { if (dansCone(i, cosF4, 36)) ajoute(i); }
    }
    return ec * 4;
  }

  function creer(rendu, decor) {
    const {device, format, depthFormat} = rendu.gpu;
    // Herbier 1024 × 512 texels (8 Mio) : deux texels par case, tore de 512 × 512 cases.
    const texture = device.createTexture({label:'Herbier toroïdal', size:[1024,512], format:'rgba32float',
      usage:GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST});
    const vueSol = texture.createView(), u = new Float32Array(64 + 16 * 8 + 4);
    const uniform = device.createBuffer({size:u.byteLength, usage:GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST});
    // Carrés englobants des disques de bandes + une tuile de marge de chaque côté, au maximum du tore de 512 :
    // 64 × 64 tuiles de tapis (fenêtre de 240 cases par côté), 20 × 20 par bande intermédiaire, 12 × 12 par bande
    // courte. 8 192 descripteurs couvrent le pire cas (5 600 tuiles en Extra) sans allocation par image.
    // Une case du tore contient une tuile monde de huit cellules. La fenêtre active
    // est plus petite que le tore. Toutes les bandes de brins partagent son masque.
    const sillagesTuiles = new Uint16Array(TUILES);
    const CAPACITE = 8192;
    const liste = new Int32Array(4*CAPACITE);
    // Second tableau préalloué : la sélection fovéal se fait sans aucune allocation par image, à coût
    // d'enveloppe strictement constant. `dists` garde le carré de la distance de chaque descripteur.
    const listeTriee = new Int32Array(liste.length);
    const dists = new Float32Array(CAPACITE);
    const tuiles = device.createBuffer({size:liste.byteLength, usage:GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST});
    const map = clipmap(decor, (x,z,w,h,t) => device.queue.writeTexture({texture, origin:[x*2,z]}, t,
      {bytesPerRow:w*32}, [w*2,h]));
    const module = device.createShaderModule({label:'Brins de prairie', code:shader});
    const layout = device.createBindGroupLayout({entries:[
      {binding:0,visibility:GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,buffer:{}},
      {binding:1,visibility:GPUShaderStage.VERTEX,texture:{sampleType:'unfilterable-float'}},
      {binding:2,visibility:GPUShaderStage.VERTEX,texture:{sampleType:'depth'}},
      {binding:3,visibility:GPUShaderStage.VERTEX,buffer:{type:'read-only-storage'}}
    ]});
    const desc = {label:'Prairie proche', layout:device.createPipelineLayout({bindGroupLayouts:[layout]}),
      vertex:{module,entryPoint:'vs'}, fragment:{module,entryPoint:'fs',targets:[{format}]},
      primitive:{topology:'triangle-strip',cullMode:'none'}, depthStencil:{format:depthFormat,depthCompare:'less-equal',depthWriteEnabled:true}};
    const pipelines = new Map();
    function pipeline(count) {
      if (!pipelines.has(count)) pipelines.set(count,device.createRenderPipeline({...desc,multisample:{count}}));
      return pipelines.get(count);
    }
    let publicFx, sources, meteo, parPied, ombre, groupe, regard, enCockpit, grand, extra, champComplet;
    const compte = {}, mesure = {images:0,candidats:0,totalCandidats:0,picCandidats:0,echantillons:0};
    // Un creux isolé de cadence ne doit pas refermer le fondu pendant
    // les images rapides qui suivent. Mémoriser le plus grand pas récent.
    const pas = {pointe:0, garde:0, retard:0, temps:undefined, x:undefined, z:undefined};
    // Dès que le pas dépasse 6 m, ouvrir jusqu'à 7 m de marge avant
    // la prochaine image lente. Les pas de 15 à 60 i/s gardent 36 m.
    const reserveFondu = pointe => 36 + 7 * Math.min(1, Math.max(0, pointe - 6));
    function semer(v) {
      // demi-angle horizontal de l'image : la prairie grandit d'abord dans ce que la caméra voit
      const r = map.maj(v.oeil[0],v.oeil[2],v.avant ? v.avant[0] : 0,v.avant ? v.avant[2] : 0,
        Math.atan((v.tangente || .77) * (v.largeur || 16) / Math.max(1, v.hauteur || 9)), extra, champComplet);
      // En Extra, conserver la densité et la portée des touffes sur les
      // accotements, y compris en périphérie et à la sortie d'un virage.
      const densite = extra ? 2 : grand ? 1.70 : Math.max(0, Math.min(1, B.budgetTriangles?.densiteContinue?.() ?? 1));
      // À 324 km/h et 7 i/s, deux images peuvent être séparées de 12,86 m.
      // 36 m réservent une entrée progressive, sans déplacer la pleine largeur.
      let reserve = grand ? reserveFondu(pas.pointe) : 0;
      if (v.temps !== pas.temps) {
        const precedente = Math.max(reserve, 4 * pas.pointe);
        const d = pas.x === undefined ? 0 : Math.hypot(v.oeil[0] - pas.x, v.oeil[2] - pas.z);
        // À la décélération, le bord recule de 50 cm au plus par image
        // et de la moitié du trajet au plus. À l'arrêt, il reste fixe.
        // Un saut de caméra réinitialise la mesure.
        // Quand la cadence oscille, conserver le plus grand pas durant
        // les huit images suivantes au lieu de rouvrir le champ à chaque
        // à-coup. En Max le fondu peut atteindre 48 m (4 pas de 12 m).
        pas.garde = extra && d < 30 ? (d >= pas.pointe && d > 6 ? 8 : Math.max(0, pas.garde - 1)) : 0;
        pas.pointe = d >= 30 ? 0 : Math.max(Math.min(d, extra ? 12 : 10),
          pas.pointe - (pas.garde ? 0 : Math.min(1, d) * .125));
        // À 7 i/s constants, retrancher le trajet à 12,86 m ne laissait
        // que 3 mm par image pour rattraper 12 m. Répartir le rattrapage
        // sur le trajet suivant, avec au moins 50 cm si le pas est long.
        if (grand) reserve = reserveFondu(pas.pointe);
        const plage = Math.max(reserve, 4 * pas.pointe);
        // L'ouverture de la réserve ne doit pas ajouter 4,2 m au pas
        // de 6,6 m. La lisser de 50 cm par image jusqu'à ce pas,
        // sans changer la cible ni le rattrapage à 324 km/h et 7 i/s.
        const rattrapage = Math.min(6, d, Math.max(.5, 13.85 - d), Math.max(.5, d - 6.1));
        pas.retard = grand && d < 30 ? Math.max(0, plage - (precedente - pas.retard) - rattrapage) : 0;
        pas.x = v.oeil[0]; pas.z = v.oeil[2]; pas.temps = v.temps;
      }
      // À 324 km/h et 15 images/s on avance de 6 m. En Max réserver
      // quatre de ces pas dès le départ. Même une alternance 60/15
      // ne dilate plus tout le champ à chaque image lente.
      const fonduPas = Math.max(extra ? 24 : grand ? 20 : 0, 4 * pas.pointe);
      const porteeEffective = Math.max(fonduPas, reserve) - pas.retard;
      let mots=map.visibles(v,parPied===3,liste,dists,grand,densite,porteeEffective);
      // Rendu fovéal de la prairie (mission du 6 décembre 2026) : tapis continu trié du plus proche au plus
      // lointain, surdensité dans le cône du pilote ensuite ; aucune tuile à moins de 35 m devant la caméra
      // n'est privée de sa couche. Fenêtre de 240 cases (108 m) sous les pieds. Budget ×10 : 4 200 tuiles
      // en Fine, 5 600 en Extra, trois sous-brins par pied. Le gouverneur de triangles (budget-triangles.js)
      // module ce plafond en continu selon la position : jamais sous la moitié, au plus quart supérieur,
      // par pas de 1/16, sans pop.
      const gouv = B.budgetTriangles;
      const maxTuiles=Math.max(24,Math.round((grand?(extra?5600:4200):148)*(gouv&&!extra?gouv.facteur():1)));
      // La caméra a déjà éliminé les tuiles hors champ. En virage le
      // regard vise la corde, et non le bord extérieur encore à l'écran.
      // N'arbitrer entre les deux que si le budget exige une sélection.
      if (mots>maxTuiles*4) {
        mots=selectionner(liste,dists,mots,maxTuiles,listeTriee,v.oeil[0],v.oeil[2],
          regard?regard[0]:0,regard?regard[1]:0,enCockpit?.78:.70,enCockpit?.82:.74,parPied===3);
        liste.set(listeTriee.subarray(0,mots),0);
      }
      map.mots=mots; api.mots=mots;
      const k=mots*64;
      mesure.images++; mesure.candidats=k; mesure.totalCandidats+=k;
      mesure.picCandidats=Math.max(mesure.picCandidats,k); mesure.echantillons=map.echantillons;
      if (!mots) return 0;
      u.set(v.vp); u.set(v.ombre.matrice,16); u.set(v.oeil,32); u[35]=v.temps;
      u.set(v.soleil,36); u[39]=+v.ombre.active; u.set(v.couleurSoleil,40); u[43]=+v.ombre.plein;
      u.set(v.ambiance,44); u[47]=decor.tonteHerbe||1; u.set(v.brouillard,48); u[51]=v.densiteBrouillard;
      u.set(r,52);
      u[56]=meteo?.ventX || 0; u[57]=meteo?.ventZ || 0;
      const couche=meteo?.grandVent; u[58]=couche ? couche[0]*couche[2] : 0; u[59]=couche ? couche[1]*couche[2] : 0;
      sillagesTuiles.fill(0);
      let n=0;
      for (const s of sources || []) {
        if (!s.strength || Math.abs(s.p[0]-v.oeil[0])>96 || Math.abs(s.p[2]-v.oeil[2])>96) continue;
        const vit=Math.hypot(s.velocity[0],s.velocity[2]); if (vit<.5) continue;
        const i=64+n*8; u.set(s.p,i); u[i+3]=s.radius; u[i+4]=s.velocity[0]/vit; u[i+5]=s.velocity[2]/vit;
        u[i+6]=s.wake; u[i+7]=Math.min(1,vit/55)*s.strength;
        // La force du shader est nulle au-delà du segment arrière élargi du rayon.
        // Une cellule de marge couvre les décalages de racine (< 0,1 m) et les arrondis.
        const x=u[i], z=u[i+2], rayon=u[i+3]+PAS, pasTuile=8*PAS;
        const finX=x-u[i+4]*u[i+6], finZ=z-u[i+5]*u[i+6];
        const x0=Math.max(r[0]>>3,Math.floor((Math.min(x,finX)-rayon)/pasTuile));
        const z0=Math.max(r[1]>>3,Math.floor((Math.min(z,finZ)-rayon)/pasTuile));
        const x1=Math.min((r[2]-1)>>3,Math.floor((Math.max(x,finX)+rayon)/pasTuile));
        const z1=Math.min((r[3]-1)>>3,Math.floor((Math.max(z,finZ)+rayon)/pasTuile));
        for(let tz=z0;tz<=z1;tz++)for(let tx=x0;tx<=x1;tx++)
          sillagesTuiles[(tz&63)*64+(tx&63)]|=1<<n;
        if (++n===16) break;
      }
      if(n)for(let i=0;i<mots;i+=4){
        const tuile=((liste[i+1]>>3)&63)*64+((liste[i]>>3)&63);
        liste[i+2]|=sillagesTuiles[tuile]<<8;
      }
      device.queue.writeBuffer(tuiles,0,liste,0,mots);
      u[60]=1/Math.max(1,v.largeur); u[61]=1/Math.max(1,v.hauteur);
      u[62]=rendu.gpu.vignette ?? .59; u[63]=grand?BORD_FONDU:6; // fondu sur les 18 derniers mètres du rectangle en Fine et Extra
      u[192]=fonduPas; u[193]=grand?1:0; u[194]=reserve; u[195]=pas.retard;
      device.queue.writeBuffer(uniform,0,u);
      if (ombre!==v.ombre.textureView) {
        ombre=v.ombre.textureView; groupeCalcul=null;
        groupe=device.createBindGroup({layout,entries:[{binding:0,resource:{buffer:uniform}},
          {binding:1,resource:vueSol},{binding:2,resource:ombre},{binding:3,resource:{buffer:tuiles}}]});
      }
      return k;
    }
    // Une page de 512 tuiles, 256 brins de 80 octets par tuile. Grandir
    // seulement si la capacité est dépassée. Les vues sans calcul préalable
    // et les petites prairies utilisent directement le même code de sommet.
    let calcul, tamponBrins, groupeCalcul, groupeDessin, dessin;
    let capacite=0, prepares=-1;
    const dessins = new Map();
    function preparerBrins(encoder,v,k) {
      if(!calcul)calcul=device.createComputePipeline({label:'Semis prairie',layout:'auto',compute:{module,entryPoint:'preparer'}});
      const count=v.msaa||1;
      if(!dessins.has(count))dessins.set(count,device.createRenderPipeline({...desc,layout:'auto',
        vertex:{module,entryPoint:'depuisSemis'},multisample:{count}}));
      const cible=dessins.get(count);
      if(k>capacite){
        capacite=Math.ceil(k/131072)*131072;
        tamponBrins?.destroy();
        tamponBrins=device.createBuffer({label:'Brins préparés',size:80*capacite,usage:GPUBufferUsage.STORAGE});
        groupeCalcul=groupeDessin=null;
      }
      if(!groupeCalcul)groupeCalcul=device.createBindGroup({layout:calcul.getBindGroupLayout(0),entries:[
        {binding:0,resource:{buffer:uniform}},{binding:1,resource:vueSol},{binding:2,resource:ombre},
        {binding:3,resource:{buffer:tuiles}},{binding:5,resource:{buffer:tamponBrins}}]});
      if(!groupeDessin||dessin!==cible){
        dessin=cible;
        groupeDessin=device.createBindGroup({layout:dessin.getBindGroupLayout(0),entries:[
          {binding:0,resource:{buffer:uniform}},{binding:4,resource:{buffer:tamponBrins}}]});
      }
      const passe=encoder.beginComputePass({label:'Semis prairie'});
      passe.setPipeline(calcul);passe.setBindGroup(0,groupeCalcul);passe.dispatchWorkgroups(k/64);passe.end();
    }
    const fx = {
      gpuShadow(pass,v) { return publicFx?.gpuShadow?.(pass,v); },
      gpuPrepare(encoder,v) {
        prepares=-1;
        if(!grand||!champComplet||!device.createComputePipeline)return;
        prepares=semer(v);
        if(prepares)preparerBrins(encoder,v,prepares);
      },
      gpuColor(pass,v) {
        const publicVu=publicFx?.gpuColor?.(pass,v);
        const cache=prepares>=0, k=cache?prepares:semer(v);
        prepares=-1;
        if(!k)return publicVu;
        pass.setPipeline(cache?dessin:pipeline(v.msaa||1));pass.setBindGroup(0,cache?groupeDessin:groupe);
        pass.draw(6,k);
        compte.appels=(publicVu?.appels || 0)+1; compte.triangles=(publicVu?.triangles || 0)+4*k;
        compte.instances=(publicVu?.instances || 0)+k; return compte;
      }
    };
    const api = { mesure, preparer(pub,s,m,q,reg,cockpit,vueReelle=true) { publicFx=pub; sources=s; meteo=m; parPied=(q==='high'||q==='ultra')?3:2;
      grand=q==='high'||q==='ultra'; extra=q==='ultra'; champComplet=grand&&vueReelle; map.fixerPortee(grand?240:128); regard=extra?null:reg||null; enCockpit=!!cockpit; return fx; },
      changerDecor(nd) { if (nd) map.changer(nd); },
      liberer() { tamponBrins?.destroy(); dessins.clear();uniform.destroy(); texture.destroy(); tuiles.destroy(); pipelines.clear(); } };
    // Le compte de descripteurs sélectionnés à la dernière image voyage sur l'API : c'est ce que le
    // gouverneur de triangles (src/jeu.js) pèse à chaque position de la carte.
    return api;
  }
  B.herbeGPU = {creer,clipmap,selectionner};
})(globalThis.BITUME = globalThis.BITUME || {});
