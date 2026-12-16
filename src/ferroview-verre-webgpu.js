/* BITUME — panneaux FerroView sur le périphérique WebGPU de la scène.
   Le décor reste sur le GPU, de la copie de la scène à la présentation du verre. */
(function (B) {
  'use strict';
  const { GENRES, POINTS, SEPARATEURS, FEUX, FLOU, FENETRES, POINTS_FENETRE, composer } = B.ferroviewVerre;
  // En WebGPU les textures et les coordonnées de fragment ont la même origine,
  // en haut à gauche. Le quadrilatère complet reste dans cet ordre sur les quatre passes.
  const WGSL_FLOU = `
@group(0) @binding(0) var<uniform> uPas: vec4f;
@group(0) @binding(1) var lineaire: sampler;
@group(0) @binding(2) var uImage: texture_2d<f32>;

struct Sommet {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn vs(@builtin(vertex_index) indice: u32) -> Sommet {
  let a = vec2f(f32(indice & 1u), f32(indice >> 1u));
  return Sommet(vec4f(a * vec2f(2., -2.) + vec2f(-1., 1.), 0., 1.), a);
}
@fragment fn fs(v: Sommet) -> @location(0) vec4f {
  let t = v.uv;
  var s = textureSampleLevel(uImage, lineaire, t, 0.).rgb * .1964;
  let poids = vec4f(.1747, .1210, .0655, .0406);
  for (var i = 0; i < 4; i++) {
    let d = uPas.xy * (f32(i) * 1.5 + 1.4);
    s += (textureSampleLevel(uImage, lineaire, t + d, 0.).rgb
        + textureSampleLevel(uImage, lineaire, t - d, 0.).rgb) * poids[i];
  }
  return vec4f(s, 1.);
}`;

  // Une passe tient dans 336 vec4f (5376 octets, multiple de 256).
  // En-tête 0..8, séparateurs 9..14, feux 15..22, fenêtres 23..102, contour 103..326.
  const WGSL_VERRE = `
@group(0) @binding(0) var<uniform> donnees: array<vec4f, 336>;
@group(0) @binding(1) var lineaire: sampler;
@group(0) @binding(2) var uScene: texture_2d<f32>;
@group(0) @binding(3) var uFlou: texture_2d<f32>;

@vertex fn vs(@builtin(vertex_index) indice: u32) -> @builtin(position) vec4f {
  let a = vec2f(f32(indice & 1u), f32(indice >> 1u));
  let p = mix(donnees[0].xy, donnees[0].zw, a);
  let ecran = donnees[2].xy;
  return vec4f(p.x / ecran.x * 2. - 1., 1. - p.y / ecran.y * 2., 0., 1.);
}

fn feux(q: vec2f, ouverture: f32) -> f32 {
  var s = 0.;
  for (var i = 0; i < i32(donnees[6].w); i++) {
    let feu = donnees[15 + i];
    let e = (q - feu.xy) / (feu.z * ouverture);
    s += feu.w * exp(-dot(e, e));
  }
  return s;
}

// Distance signée au bord et normale interpolée dans le repère du panneau.
fn contour(q: vec2f) -> vec3f {
  var meilleur = 1e9;
  var signe = 1.;
  var normale = vec2f(0., -1.);
  let nombre = i32(donnees[5].x);
  var a = donnees[103 + nombre - 1];
  for (var i = 0; i < nombre; i++) {
    let b = donnees[103 + i];
    let e = b.xy - a.xy;
    let w = q - a.xy;
    let h = clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.);
    let r = w - e * h;
    let d = dot(r, r);
    if (d < meilleur) {
      meilleur = d;
      normale = normalize(mix(a.zw, b.zw, h) + vec2f(1e-6));
    }
    let test = vec3<bool>(q.y >= a.y, (q.y < b.y), (e.x * w.y > e.y * w.x));
    if (all(test) || !any(test)) { signe = -signe; }
    a = b;
  }
  return vec3f(signe * sqrt(meilleur), normale);
}

fn scene(q: vec2f, flou: f32) -> vec3f {
  let t = clamp(q / donnees[2].xy, vec2f(.002), vec2f(.998));
  let brut = textureSampleLevel(uScene, lineaire, t, 0.).rgb;
  let doux = textureSampleLevel(uFlou, lineaire, t, 0.).rgb;
  let filtre = donnees[3].xyz;
  let c = (mix(brut, doux, flou) * filtre.x - vec3f(.5)) * filtre.y + vec3f(.5);
  return clamp(mix(vec3f(dot(c, vec3f(.2126, .7152, .0722))), c, filtre.z), vec3f(0.), vec3f(1.));
}
fn grain(q: vec2f) -> f32 {
  return fract(sin(dot(floor(q), vec2f(12.9898, 78.233))) * 43758.5453) - .5;
}
fn segment(q: vec2f, a: vec2f, b: vec2f) -> f32 {
  let e = b - a;
  let w = q - a;
  return length(w - e * clamp(dot(w, e) / dot(e, e), 0., 1.));
}
fn pointFenetre(i: i32) -> vec2f {
  let paire = donnees[23 + i / 2];
  return select(paire.xy, paire.zw, (i & 1) == 1);
}
fn fenetre(q: vec2f) -> f32 {
  var couvre = 0.;
  for (var f = 0; f < i32(donnees[8].x); f++) {
    var d = -1e9;
    let n = i32(donnees[7][f]);
    let debut = f * ${POINTS_FENETRE};
    for (var i = 0; i < n; i++) {
      let a = pointFenetre(debut + i);
      let b = pointFenetre(debut + (i + 1) % n);
      let e = b - a;
      d = max(d, dot(q - a, normalize(vec2f(e.y, -e.x))));
    }
    couvre = max(couvre, 1. - smoothstep(-.7, .7, d));
  }
  return couvre;
}
fn carre(x: f32) -> f32 { return x * x; }

@fragment fn fs(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let p = pixel.xy;
  let uCadre = donnees[1];
  let uEcran = donnees[2].xy;
  let s = donnees[2].z;
  let uOmbre = donnees[2].w;
  let uEteint = donnees[3].w;
  let uTon = donnees[4];
  let uGenre = i32(donnees[5].y);
  let uNbSeparateurs = i32(donnees[5].z);
  let uPasse = i32(donnees[5].w);
  let uTranche = donnees[6].x;
  let uTrancheDroite = donnees[6].y;
  let uSurvol = donnees[6].z;
  let uNbFeux = i32(donnees[6].w);
  let trou = fenetre(p);
  if (uPasse == 0) {
    // Ombre portée et ombre de contact au pied de la pièce.
    let large = contour(p - vec2f(1.5, uOmbre * .75) * s).x;
    let serre = contour(p - vec2f(0., uOmbre * .25) * s).x;
    let alpha = .39 * (1. - smoothstep(-uOmbre * .6 * s, uOmbre * 1.15 * s, large))
              + .29 * (1. - smoothstep(-s, uOmbre * .38 * s, serre));
    return vec4f(.048, .027, .015, 1.) * alpha * (1. - trou);
  }
  let bordPiece = contour(p);
  let d = bordPiece.x;
  let n = bordPiece.yz;
  let dedans = -d;
  let couvre = clamp(.5 - d, 0., 1.);
  let u = (p - uCadre.xy) / uCadre.zw;
  if (uPasse == 1) {
    if (d < -1.5) { discard; }
    let e = max(d, 0.);
    if (uNbFeux > 0) {
      let f = feux(p, 1.1);
      let l = exp(-e / (2.4 * s)) * .74 + exp(-e / (8. * s)) * .14;
      return vec4f(vec3f(1., .40, .07) * l * f * .65 * (1. - trou), 0.);
    }
    var lueur = exp(-e / (2.8 * s)) * .38 + exp(-e / (10. * s)) * .14;
    if (uGenre == ${GENRES.coulee} || uGenre == ${GENRES.allume}) { lueur *= .55; }
    return vec4f(vec3f(1., .365, .055) * lueur * (1. - trou), 0.);
  }
  if (couvre <= 0.) { discard; }
  let LUMIERE = vec2f(-.50, -.866);
  let haut = max(dot(n, LUMIERE), 0.);
  let bas = max(dot(n, vec2f(.42, .907)), 0.);
  var c: vec3f;
  var a = couvre;
  if (uGenre == ${GENRES.voile}) {   // ombre du sous-bois derrière les commandes : pleine au bord, éteinte avant la route
    return vec4f(0., 0., 0., uTon.x * (1. - smoothstep(uTon.y, 1., u.x)) * (1. - smoothstep(uTon.z, 1., u.y)) * (1. - trou));
  }
  if (uGenre == ${GENRES.eclat}) {   // soleil dans les branches : un cœur presque blanc, un halo d'or que les feuilles sombres retiennent
    let q = (p - uCadre.xy - uCadre.zw * .5) / s;
    let r = length(q);
    let t = atan2(q.y, q.x);
    let bord = 1. - smoothstep(.55, 1., 2. * r * s / uCadre.z);
    let clair = dot(scene(p, 1.), vec3f(.35, .5, .15));
    let rais = .80 + .20 * sin(t * 13. + 1.7 * sin(t * 5.)) * smoothstep(14., 60., r);
    let coeur = exp(-r / 17.) * 1.15;
    let halo = exp(-r / 58.) * .62 * rais;
    let large = exp(-r / 190.) * .17 * rais;
    let dore = vec3f(1., .90, .66) * coeur + vec3f(1., .66, .26) * halo + vec3f(1., .58, .24) * large;
    return vec4f(dore * uTon.x * bord * mix(.46, 1., clamp(clair * 2.2, 0., 1.)) * (1. - trou), 0.);
  }
  if (uGenre == ${GENRES.gomme}) {   // galbe des pneus de la Pause : jour sur le dessus, ombre au pied et sur le flanc
    let dans = dedans / s;
    let pied = smoothstep(.06, .96, u.y);
    let flanc = smoothstep(.60, .92, u.x);
    let jour = exp(-carre(abs(u.y - .115) / .116)) * (1. - .8 * flanc) * smoothstep(.02, .20, u.x) + .55 * exp(-dans / 9.) * haut * haut;
    var noir = clamp(.12 + .59 * pied + .22 * flanc * (1. - .4 * pied), 0., .84);
    c = vec3f(.37, .335, .335) * jour * .42 + vec3f(.62, .42, .26) * exp(-dans / 2.2) * (.12 + .39 * haut) + vec3f(grain(p) * .034);
    // Perles d'eau (ou de givre) : une goutte par case, posée au hasard, un éclat en haut à gauche et son ombre dessous.
    let pas = vec2f(5.4) * s;
    let ou = floor(p / pas);
    let alea = vec2f(grain(ou * 3. + vec2f(7.)), grain(ou * 5. + vec2f(31.)));
    let taille = grain(ou * 7. + vec2f(3.)) + .5;
    let e = (p - (ou + vec2f(.5) + alea * .62) * pas) / s;
    let r = .45 + 1.15 * taille * taille;
    let la = step(.46 - .18 * uTon.x, grain(ou * 11. + vec2f(17.)) + .5) * smoothstep(2., 7., dans) * (1. - .75 * flanc);
    let eclat = la * exp(-dot(e + vec2f(r * .30), e + vec2f(r * .30)) / (r * r * .30));
    let creux = la * exp(-dot(e - vec2f(r * .45), e - vec2f(r * .45)) / (r * r * .6));
    // Lumière de vitrine : la gomme déjà dessinée est relevée en tons chauds ; sur le pneu Neige, la poudre blanchit les pavés, pas les creux.
    let dessous = scene(p, 0.);
    let clair = dot(dessous, vec3f(.2126, .7152, .0722));
    // Deux lèvres polies guident la lumière sur le flanc. Les blocs et rainures
    // restent ceux de la géométrie, avec une ombre de contact sur la tablette.
    let volume = smoothstep(.019,.12,clair);
    let axe = vec2f((u.x - .824) / .173, (u.y - .514) / .49);
    let arc = length(axe);
    let bord = 1. - smoothstep(.45, .96, u.y);
    let poli = exp(-abs(arc - .70)*58.) + .42*exp(-abs(arc - .84)*49.);
    let liseron = exp(-abs(arc - .98)*42.) * (.3 + .7 * bord);
    let spot = (u - vec2f(.175, .236)) * vec2f(5.0, 6.7);
    let reflet = exp(-dot(spot, spot)) * (.78 + .45 * grain(p / s)) * volume;
    c *= .38 + .62 * volume;
    c += vec3f(.43,.285,.177) * (poli * (.26 + .71 * bord) + liseron * .58 + reflet * 1.04);
    c += vec3f(.93,.73,.47) * exp(-dans/3.) * smoothstep(.36, .86, u.x) * bord * .82;
    c += dessous * vec3f(.92, .74, .66) * (.38 + .48 * flanc) * (1. - .47 * pied);
    let poudre = uTon.x * smoothstep(.055, .16, clair) * (1. - .85 * flanc) * smoothstep(-.34, .30, grain(p / (1.7 * s)) + .55 * (1. - pied) - .10);
    c += vec3f(.32, .295, .28) * poudre * (1. - .63 * pied);
    c += mix(vec3f(.62, .52, .45), vec3f(.80, .74, .70), uTon.x) * eclat * volume * (.18 + .62 * (1. - pied));
    noir = min(.89, noir + .43 * creux + .14 * smoothstep(.83, .995, u.y));
    return vec4f(max(c, vec3f(0.)) * couvre, noir * (1. - .8 * jour) * couvre);
  }
  if (uGenre == ${GENRES.dessous}) {
    // Épaisseur de la pièce : flanc sombre, réchauffé là où il tourne vers la route éclairée.
    let dans = dedans / s;
    let flanc = mix(vec3f(.077, .055, .042), vec3f(.185, .116, .075), smoothstep(.60, 1., u.x));
    c = mix(scene(p - n * 10. * s, 1.) * .30, flanc, .89) + vec3f(.15, .076, .028) * exp(-dans / 4.) * bas * smoothstep(.65, 1., u.x);
  } else if (uGenre == ${GENRES.tranche} || uGenre == ${GENRES.liane}) {
    // Tranche : le verre y est nu. La scène y passe réfractée, puis la matière prend la lumière des points relevés.
    let dans = dedans / s;
    let f = feux(p, 1.5);
    let deviation = -n * (14. + 22. * exp(-dans / 9.)) * s;
    let fond = vec3f(scene(p + deviation * 1.12, .45).r, scene(p + deviation, .45).g, scene(p + deviation * .86, .45).b);
    var teinte = mix(vec3f(.145, .121, .106), vec3f(.322, .272, .248), .30 + .70 * haut) * (select(1., .86, uGenre == ${GENRES.liane})) * uTon.w;
    c = mix(fond * .72, teinte, .95) + vec3f(.50, .275, .135) * min(feux(p, 1.10), 2.2) * .44 + vec3f(.22, .13, .07) * min(f, 1.1) * .40;
    // Réflexion du ciel sur la partie qui se redresse à l'extrémité des lames.
    let ciel = smoothstep(.60, .98, u.x) * haut * haut;
    if (uGenre == ${GENRES.tranche}) { c += vec3f(.33, .237, .165) * ciel * (.48 + .52 * exp(-dans / 12.)); }
    c *= mix(.56, 1., smoothstep(0., 3., dans));
    c += vec3f(.60, .52, .46) * exp(-carre(abs(dans - 7.) / 3.6)) * haut * .16;
    c += vec3f(.55, .46, .42) * exp(-carre(abs(dans - 3.6) / 1.4)) * haut * .12;
    if (uGenre == ${GENRES.liane}) {
      let g = feux(p, 1.);
      let bord = 1. - smoothstep(.2, 3.1, dans);
      c += vec3f(1., .50, .13) * bord * max(bas, .35) * g * 1.1 + vec3f(1., .90, .70) * (1. - smoothstep(.2, 1.9, dans)) * max(bas, .35) * g * .75;
      c += vec3f(.80, .46, .24) * (1. - smoothstep(.2, 1.5, dans)) * bas * .34;
    }
  } else if (uGenre == ${GENRES.corps} || uGenre == ${GENRES.cartouche}) {
    // Corps : graphite chaud translucide, scène floutée derrière ; l'arête est un fil blanc dans une gaine ambre.
    let dans = dedans / s;
    let f = feux(p, 1.);
    let large = feux(p, 1.9);
    let deviation = -n * pow(1. - clamp(dans / 16., 0., 1.), 1.7) * 18. * s;
    let fond = vec3f(scene(p + deviation * 1.1, 1.).r, scene(p + deviation, 1.).g, scene(p + deviation * .9, 1.).b);
    let x = p.x / (uEcran.x * uTon.x);
    var teinte = mix(vec3f(.156, .131, .121), vec3f(.277, .220, .194), smoothstep(.10, 1., x));
    teinte *= mix(1.03, .90, u.y);
    if (uGenre == ${GENRES.cartouche}) {
      teinte = mix(vec3f(.215, .176, .156), vec3f(.305, .250, .222), smoothstep(0., 1., select(u.x, 1. - u.x, uTon.x < 0.)));
    } else {
      teinte *= mix(vec3f(1.), vec3f(1.10, .82, .52), clamp(uTon.w - 1., 0., 1.));
    }
    teinte *= uTon.y * mix(1., uTon.z, smoothstep(.66, .80, u.y));
    // Lame active : corps sombre, lumière serrée contre l'arête, puis une chaleur qui entre par le bout droit (profils mesurés sur 01 et 05).
    let elue = select(0., step(1.005, uTon.w), uGenre == ${GENRES.corps});
    let chaude = clamp(uTon.w - 1.02, 0., 1.);
    let bout = (1. - u.x) * uCadre.z / s;
    // La patine s'éclaircit vers le bout libre et profite du reflet du ciel sur l'arête haute.
    let cuivre = mix(vec3f(.175, .140, .126), vec3f(.292, .191, .128), chaude);
    c = mix(fond, mix(teinte, cuivre, elue), .955);
    c += vec3f(.044, .034, .024) * exp(-bout / 44.) * (1. - elue) + vec3f(.060, .040, .028) * haut * exp(-dans / 17.);
    c += mix(vec3f(1., .50, .09) * (exp(-dans / 4.4) * .58 + exp(-dans / 15.) * .20) * f + vec3f(1., .52, .20) * exp(-dans / 40.) * large * .085,
      vec3f(1., .42, .065) * (exp(-dans / 3.2) * .58 + exp(-dans / 14.) * .18) * f + mix(vec3f(.61, .38, .20) * exp(-bout / 73.), vec3f(.32, .14, .005) * exp(-bout / 100.), chaude), elue);
    let filet = 1. - smoothstep(.55, 1.95, dans);
    let gaine = exp(-carre(max(dans - .95, 0.) / 2.2));
    let vif = feux(p, 1.20);
    let eclat = mix(.38, 1.28, smoothstep(.04, .94, u.x));
    c += vec3f(.91, .78, .68) * filet * (.08 + .58 * haut * eclat) + vec3f(.75, .50, .36) * filet * bas * .21;
    c += vec3f(.62, .50, .42) * exp(-carre(abs(dans - 2.6) / 1.4)) * haut * .065;
    c = mix(c, vec3f(1., .59, .13), clamp(gaine * vif * 1.34, 0., 1.));
    c = mix(c, vec3f(1., .94, .80), clamp((1. - smoothstep(.75, 2.35, dans)) * f * 1.24, 0., 1.));
    c += vec3f(.76, .52, .28) * exp(-dans / 8.5) * max(0., f - .90) * haut;
    c -= vec3f(.035) * exp(-carre(abs(dans - 5.) / 3.2)) * bas;
  } else if (uGenre == ${GENRES.allume}) {   // voyant plein : case de jauge remplie, bouton d'interrupteur
    let dans = dedans / s;
    c = mix(vec3f(1., .80, .30), vec3f(1., .66, .16), smoothstep(0., 1., u.y)) + vec3f(.0, .10, .20) * exp(-dans / 2.2) * haut;
  } else if (uGenre == ${GENRES.creux}) {   // panneau en creux : l'ombre tombe du bord haut, la lumière se pose sur le bord bas
    let dans = dedans / s;
    let f = feux(p, 1.4);
    var teinte = mix(vec3f(.181, .144, .126), vec3f(.288, .229, .211), smoothstep(.02, .80, u.x)) * uTon.y * mix(.86, 1.32, u.y);
    c = mix(scene(p, 1.), teinte, .953);
    c -= vec3f(.060, .050, .044) * exp(-dans / 13.) * haut;
    let filet = 1. - smoothstep(.3, 1.5, dans);
    c += vec3f(.72, .48, .31) * filet * (.10 + .34 * haut) + vec3f(.96, .84, .76) * filet * bas * .74 + vec3f(1., .50, .12) * (filet * .7 + exp(-dans / 12.) * .10) * f;
  } else if (uGenre == ${GENRES.filet}) {   // pli du panneau : un fil de lumière qui naît et s'éteint aux deux bouts
    let f = feux(p, 1.);
    c = mix(vec3f(.66, .54, .47), vec3f(1., .62, .26), clamp(f, 0., 1.));
    a *= (.62 + .3 * min(f, 1.)) * smoothstep(0., .05, u.x) * (1. - smoothstep(.86, 1., u.x));
  } else if (uGenre == ${GENRES.coulee}) {   // Or en fusion, plus vif vers la poignée.
    let coeur = exp(-carre(abs(u.y - .42) / .24)) * smoothstep(.10, 1., u.x);
    c = mix(vec3f(.72, .36, .035), vec3f(1., .78, .13), smoothstep(0., 1., u.x)) * mix(1.05, .90, u.y) + vec3f(.10, .22, .46) * coeur;
  } else if (uGenre == ${GENRES.anneau}) {   // cercle de lumière au pied du pneu choisi
    let dans = dedans / s;
    let anneau = 1. - smoothstep(3.6, 5.4, dans);
    c = mix(vec3f(1., .66, .16), vec3f(1., .95, .80), exp(-carre((dans - 2.4) / 1.5)));
    c = mix(vec3f(1., .50, .10), c, anneau);
    a *= max(anneau, .34 * exp(-max(dans - 4., 0.) / 7.));
  } else if (uGenre == ${GENRES.trait}) {
    c = vec3f(1., .655, .13);
  } else if (uGenre == ${GENRES.ruban} || uGenre == ${GENRES.pied} || uGenre == ${GENRES.plein}) {
    // Tranche : large et bombée à gauche, réduite à un filet à droite, comme une lame de verre qui s'amincit.
    let w = max(mix(uTranche, uTrancheDroite, smoothstep(0., .30, u.x)), 1.5) * s;
    let t = clamp(dedans / w, 0., 1.);
    let pente = pow(1. - t, 1.6);
    let deviation = -n * pente * (w * 1.15 + 9. * s);
    let flou = mix(.35, 1., smoothstep(0., 1., t));
    let fond = vec3f(scene(p + deviation * 1.10, flou).r, scene(p + deviation, flou).g, scene(p + deviation * .88, flou).b);
    // Corps : graphite chaud translucide, sombre à gauche et plus clair vers la pointe droite.
    var teinte = mix(vec3f(.098, .078, .069), vec3f(.262, .213, .186), smoothstep(.05, .92, u.x));
    teinte *= mix(1.07, .80, smoothstep(0., 1., u.y));
    let densite = mix(.93, .88, smoothstep(.15, .95, u.x)) - .16 * pente;
    c = mix(fond * .92, teinte, densite);
    // Le bombé de la tranche prend la lumière jusqu'à l'arête intérieure.
    let large = smoothstep(5., 16., w / s);
    let tranche = mix(vec3f(.140, .105, .088), vec3f(.560, .395, .300), pow(t, 1.5)) * (.42 + .95 * haut);
    c = mix(c, tranche, (1. - smoothstep(.92, 1.02, t)) * large * .84);
    // Arête incandescente : un fil blanc dans une gaine ambre, là où la courbe regarde la lumière.
    let face = pow(clamp(dot(n, normalize(vec2f(-.60, -.80))), 0., 1.), 9.);
    let pointe = pow(clamp(dot(n, normalize(vec2f(-.66, -.75))), 0., 1.), 60.);
    let ecart = abs(dedans - w) / s;
    let vie = large * (1. - smoothstep(.16, .42, u.x));
    let retombee = exp(-abs(dedans - w) / (select(7., 13., dedans > w) * s));
    c += vec3f(1., .42, .10) * retombee * (face * .34 + pointe * .42) * vie;
    c += vec3f(1., .60, .26) * exp(-ecart * ecart * .32) * (face * .85 + .10) * vie;
    c += vec3f(1., .93, .78) * exp(-ecart * ecart * 1.3) * (face * .55 + pointe * .9) * vie;
    // Filet du bord : clair en haut, chaud et discret en bas ; deux traits donnent l'épaisseur du verre.
    let filet = 1. - smoothstep(.4 * s, 1.7 * s, dedans);
    let second = exp(-carre((dedans - 3.1 * s) / (1.1 * s)));
    c += vec3f(.86, .74, .66) * exp(-carre(dedans / (2.4 * s))) * (.04 + .36 * haut) + vec3f(.80, .42, .16) * filet * bas * .40;
    c += vec3f(.52, .42, .36) * second * (.05 + .22 * haut) * (1. - large);
    c -= vec3f(.085) * exp(-carre((dedans - 5.5 * s) / (3.2 * s))) * bas;
    c += vec3f(.62, .34, .15) * exp(-dedans / (9. * s)) * bas * smoothstep(.35, 1., u.x) * .34;
  } else if (uGenre == ${GENRES.choisi}) {
    // Choix actif : verre ambré, lumière qui entre par la tranche, liseré franc.
    let dans = dedans / s;
    let deviation = -n * pow(1. - clamp(dans / 12., 0., 1.), 1.7) * 11. * s;
    let fond = scene(p + deviation, .85);
    // La lumière rentre par les quatre côtés et se fond au centre, sans pli sur les diagonales.
    let v = abs(u * 2. - vec2f(1.));
    let dedansDoux = 1. - (1. - pow(v.x, 9.) * .75) * (1. - pow(v.y, 2.6) * .80);
    // Éclats opposés en haut à gauche et en bas à droite. Les côtés gardent leur teinte cuivre.
    let reflet = (.35 + .65 * haut) * exp(-carre(abs(u.x - .21) / .32))
                 + (.35 + .65 * bas) * exp(-carre(abs(u.x - .79) / .32));
    c = mix(fond * vec3f(.68, .47, .32), vec3f(.296, .171, .104) * uTon.y, .90);
    c += vec3f(1., .44, .042) * (exp(-dans / 4.8) * .31 + dedansDoux * .34) * (.78 + .62 * reflet) * uTon.z;
    let coeur = exp(-carre(abs(dans - 1.1) / .9));
    let gaine = exp(-carre(abs(dans - 1.45) / 1.92));
    c = mix(c, vec3f(1., .61, .095), clamp(gaine, 0., 1.));
    c = mix(c, vec3f(1., .95, .76), clamp(coeur * (.50 + .62 * reflet), 0., 1.));
    c += vec3f(1., .63, .29) * exp(-dans / 10.) * reflet * .14;
  } else if (uGenre == ${GENRES.rail}) {
    let dans = dedans / s;
    c = mix(scene(p, 1.) * .5, vec3f(.075, .062, .056), .82) + vec3f(.55, .45, .38) * (1. - smoothstep(.3, 1.5, dans)) * (.10 + .42 * bas + uTon.x * .8 * bas) + uTon.x * vec3f(.170, .140, .122) * smoothstep(.30, 1., u.y);
  } else {
    // Barre de commandes : une seule plaque de verre mince, posée sur le ruban, que des fils séparent.
    let dans = dedans / s;
    let deviation = -n * pow(1. - clamp(dans / 9., 0., 1.), 1.8) * 9. * s;
    let fond = scene(p + deviation, .9);
    let voile = mix(vec3f(.278, .231, .198), vec3f(.233, .192, .173), smoothstep(0., 1., u.y)) * uTon.y;
    let reflet = smoothstep(.10, 1., u.x);
    c = mix(fond, voile, .95) + vec3f(.048, .039, .035) * reflet - vec3f(.018) * (1. - reflet);
    a *= .91 + .08 * exp(-dans / 5.);
    let filet = 1. - smoothstep(.35, 1.55, dans);
    c += vec3f(.91, .79, .68) * filet * (.07 + .64 * haut * (.42 + .85 * reflet)) + vec3f(.70, .49, .36) * filet * bas * .14;
    c += vec3f(.60, .50, .44) * exp(-carre(abs(dans - 2.6) / 1.4)) * haut * .08;
    c -= vec3f(.037) * exp(-carre(abs(dans - 3.6) / 2.2)) * bas;
    for (var i = 0; i < uNbSeparateurs; i++) {
      let f = segment(p, donnees[9 + i].xy, donnees[9 + i].zw) / s;
      let g = segment(p - vec2f(1.3 * s, 0.), donnees[9 + i].xy, donnees[9 + i].zw) / s;
      c = mix(c, vec3f(.075, .060, .053), (1. - smoothstep(.2, 1.3, f)) * .72);
      c += vec3f(.62, .52, .45) * (1. - smoothstep(.1, 1.1, g)) * .30;
    }
  }
  // La scène éclaire le menu (David, 14/12/2026) : ce qui borde une pièce, pris flou au-delà de son arête, vient se poser sur
  // son chant. Un bout de lame tourné vers la route au couchant prend sa teinte dorée ; côté sous-bois, il reste sombre.
  if (uGenre == ${GENRES.corps} || uGenre == ${GENRES.cartouche} || uGenre == ${GENRES.tranche} || uGenre == ${GENRES.liane} || uGenre == ${GENRES.ruban} || uGenre == ${GENRES.pied} || uGenre == ${GENRES.plein} || uGenre == ${GENRES.barre} || uGenre == ${GENRES.dessous}) {
    let dehors = scene(p + n * 44. * s, 1.);
    let loin = scene(p + n * 110. * s, 1.);
    let chant = exp(-dedans / (3.8 * s));
    let nappe = exp(-dedans / (22. * s));
    let biseau = uGenre == ${GENRES.tranche} || uGenre == ${GENRES.liane};
    let contrejour = select(chant, exp(-dedans / (12. * s)) * .6, uGenre == ${GENRES.dessous});
    let retour = select(contrejour, exp(-carre(abs(dedans / s - 9.) / 9.)) * .55, biseau);
    c += (dehors * dehors * 1.9 * retour + loin * loin * .55 * nappe) * select(.13, .045, uGenre == ${GENRES.dessous});
  }
  c += vec3f(1., .62, .30) * uSurvol * (.055 + .20 * exp(-dedans / (6. * s)));
  c = mix(c, vec3f(dot(c, vec3f(.3, .6, .1))) * .62, uEteint);
  c *= 1. + grain(p / max(s * .62, 1.)) * .042;
  c += vec3f(grain(p) * .004);
  a *= 1. - trou;
  return vec4f(clamp(c, vec3f(0.), vec3f(1.)) * a, a);
}`;


  // Une passe par ombre, lueur ou face. Ces 336 vec4 incluent le contour et
  // réservent un bloc multiple de 256 octets pour les offsets dynamiques.
  const PASSE = 336 * 4, OCTETS = PASSE * 4;
  const ZERO = { r: 0, g: 0, b: 0, a: 0 };
  const NETTOYAGE = `
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 2. - 1., f32(i >> 1u) * 2. - 1., 0., 1.);
}
@fragment fn fs() -> @location(0) vec4f { return vec4f(0.); }`;

  B.verreWebGPU = function (gpu, source, toile, outils) {
    const { device, canvasFormat: format } = gpu, { queue } = device;
    const contexte = toile.getContext?.('webgpu');
    if (!contexte || !format) return null;
    const zones = outils.suivi();
    const U = GPUTextureUsage, F = GPUShaderStage.FRAGMENT;
    contexte.configure({ device, format, alphaMode: 'premultiplied', usage: U.RENDER_ATTACHMENT | U.COPY_DST });
    const schema = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: F | GPUShaderStage.VERTEX, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: OCTETS } },
      { binding: 1, visibility: F, sampler: { type: 'filtering' } },
      { binding: 2, visibility: F, texture: {} }, { binding: 3, visibility: F, texture: {} }
    ] });
    function programme(label, code, cible, layout = 'auto', melanger = false) {
      const module = device.createShaderModule({ label, code });
      const mode = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
      const target = { format: cible };
      if (melanger) target.blend = { color: mode, alpha: mode };
      return device.createRenderPipeline({ label, layout, vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [target] }, primitive: { topology: 'triangle-strip' } });
    }
    const flou = programme('FerroView · diffusion', WGSL_FLOU, 'rgba8unorm');
    const verre = programme('FerroView · verre', WGSL_VERRE, format, device.createPipelineLayout({ bindGroupLayouts: [schema] }), true);
    const gomme = programme('FerroView · effacement local', NETTOYAGE, format);
    const lineaire = device.createSampler({ minFilter: 'linear', magFilter: 'linear' });
    const creerTampon = size => device.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const directions = creerTampon(4 * 256), points = new Float32Array(POINTS * 4);
    let fond, calque, diffusion, passesFlou, groupe, tampon, valeurs, images = 0, dernieres = 0;
    let perdu = false, pret = false;
    device.lost.then(() => { perdu = true; });
    source.parentElement.insertBefore(toile, source.nextSibling);

    function liberer() {
      fond?.destroy(); calque?.destroy(); diffusion?.forEach(t => t.destroy());
      fond = calque = diffusion = passesFlou = groupe = null;
      pret = false; zones.oublier();
    }
    function reserver(l, h, maximum) {
      if (!fond || toile.width !== l || toile.height !== h || fond.width !== source.width || fond.height !== source.height) {
        liberer();
        toile.width = l; toile.height = h;
        fond = device.createTexture({ format, size: [source.width, source.height], usage: U.COPY_DST | U.TEXTURE_BINDING });
        calque = device.createTexture({ format, size: [l, h], usage: U.RENDER_ATTACHMENT | U.COPY_SRC });
        const w = Math.ceil(l / FLOU), k = Math.ceil(h / FLOU);
        diffusion = [0, 1].map(() => device.createTexture({ format: 'rgba8unorm', size: [w, k], usage: U.RENDER_ATTACHMENT | U.TEXTURE_BINDING }));
        const a = diffusion[0].createView(), b = diffusion[1].createView();
        passesFlou = [[1, 0], [0, 1], [2.1, 0], [0, 2.1]].map(([dx, dy], i) => {
          queue.writeBuffer(directions, i * 256, new Float32Array([dx / w, dy / k, 0, 0]));
          const entree = i === 0 ? fond.createView() : i % 2 ? a : b;
          return { cible: i % 2 ? b : a, groupe: device.createBindGroup({ layout: flou.getBindGroupLayout(0), entries: [
            { binding: 0, resource: { buffer: directions, offset: i * 256, size: 16 } },
            { binding: 1, resource: lineaire }, { binding: 2, resource: entree }
          ] }) };
        });
      }
      if (!tampon || valeurs.length < maximum * PASSE) {
        tampon?.destroy();
        valeurs = new Float32Array(Math.max(32, maximum) * PASSE);
        tampon = creerTampon(valeurs.byteLength);
        groupe = null;
      }
      if (!groupe) groupe = device.createBindGroup({ layout: schema, entries: [
        { binding: 0, resource: { buffer: tampon, size: OCTETS } },
        { binding: 1, resource: lineaire }, { binding: 2, resource: fond.createView() },
        { binding: 3, resource: diffusion[1].createView() }
      ] });
    }
    const attache = (view, garder = false) => ({ colorAttachments: [{ view, loadOp: garder ? 'load' : 'clear', storeOp: 'store', clearValue: ZERO }] });
    function dessiner(elements, vue, etat) {
      if (perdu || !source.width || !source.height) return false;
      const ratio = Math.max(1, Math.min(2, globalThis.devicePixelRatio || 1) * (etat.rapide ? .75 : 1));
      const l = Math.max(1, Math.round(vue.width * ratio)), h = Math.max(1, Math.round(vue.height * ratio));
      const echelle = etat.echelle * ratio, pieces = composer(elements, etat.echelle, etat);
      reserver(l, h, pieces.length * 3);
      const conserver = pret && etat.fondConserve;
      const zone = zones.zoneModifiee(pieces, vue, ratio, echelle, conserver, l, h);
      if (zone && (zone[2] <= zone[0] || zone[3] <= zone[1])) return true;
      const encodeur = device.createCommandEncoder({ label: 'FerroView · panneaux' });
      if (!conserver) {
        // Appel dans la tâche de dessin, avant la présentation de la scène.
        encodeur.copyTextureToTexture({ texture: gpu.context.getCurrentTexture() }, { texture: fond }, [fond.width, fond.height]);
        for (const p of passesFlou) {
          const passe = encodeur.beginRenderPass(attache(p.cible));
          passe.setPipeline(flou); passe.setBindGroup(0, p.groupe); passe.draw(4); passe.end();
        }
      }
      const { fenetres, tailles, bords } = outils.ouvertures(etat, vue, ratio);
      let nombre = 0;
      for (const p of pieces) {
        const cadre = outils.empreinte(p, vue, ratio, echelle, zone, l, h, points);
        if (!cadre) continue;
        const { x0, y0, x1, y1, n } = cadre, debut = nombre * PASSE;
        const feux = p.feux || [], barres = p.separateurs || [];
        const nf = Math.min(FEUX, feux.length), ns = Math.min(SEPARATEURS, barres.length);
        valeurs.set([x0, y0, x1 - x0, y1 - y0, l, h, echelle, p.ombre || 0,
          ...etat.filtre, p.eteint || 0, p.ton?.[0] ?? (p.genre === GENRES.rail ? 0 : .64),
          p.ton?.[1] ?? 1, p.ton?.[2] ?? 1, p.ton?.[3] ?? 1, n, p.genre, ns, 0,
          p.tranche, p.trancheDroite, p.survol || 0, nf, ...tailles, fenetres.length], debut + 4);
        for (let i = 0; i < ns; i++) {
          const q = barres[i];
          valeurs.set([(q[0] - vue.x) * ratio, (q[1] - vue.y) * ratio,
            (q[2] - vue.x) * ratio, (q[3] - vue.y) * ratio], debut + 4 * (9 + i));
        }
        for (let i = 0; i < nf; i++) {
          const q = feux[i];
          valeurs.set([(q[0] - vue.x) * ratio, (q[1] - vue.y) * ratio, q[2] * ratio, q[3]], debut + 4 * (15 + i));
        }
        valeurs.set(bords, debut + 23 * 4);
        valeurs.set(points.subarray(0, n * 4), debut + 103 * 4);
        const emettre = (type, marge) => {
          const base = nombre++ * PASSE;
          if (base !== debut) valeurs.copyWithin(base + 4, debut + 4, debut + (103 + n) * 4);
          valeurs.set([Math.max(0, x0 - marge), Math.max(0, y0 - marge), Math.min(l, x1 + marge), Math.min(h, y1 + marge)], base);
          valeurs[base + 23] = type;
        };
        if (p.ombre) emettre(0, p.ombre * 2.2 * echelle);
        if (p.lueur) emettre(1, 46 * echelle);
        emettre(2, 1);
      }
      if (nombre) queue.writeBuffer(tampon, 0, valeurs, 0, nombre * PASSE);
      const passe = encodeur.beginRenderPass(attache(calque.createView(), !!zone));
      if (zone) {
        passe.setScissorRect(zone[0], zone[1], zone[2] - zone[0], zone[3] - zone[1]);
        passe.setPipeline(gomme); passe.draw(4);
      }
      passe.setPipeline(verre);
      for (let i = 0; i < nombre; i++) {
        passe.setBindGroup(0, groupe, [i * OCTETS]); passe.draw(4);
      }
      passe.end();
      encodeur.copyTextureToTexture({ texture: calque }, { texture: contexte.getCurrentTexture() }, [l, h]);
      queue.submit([encodeur.finish()]);
      pret = true; images++; dernieres = pieces.length;
      return true;
    }
    return { toile, dessiner, effacer() {
      zones.oublier();
      if (!pret || perdu) return;
      pret = false;
      const cmd = device.createCommandEncoder();
      cmd.beginRenderPass(attache(contexte.getCurrentTexture().createView())).end();
      queue.submit([cmd.finish()]);
    }, detruire() {
      liberer(); tampon?.destroy(); directions.destroy(); contexte.unconfigure(); toile.remove?.();
    }, stats: () => ({ images, pieces: dernieres, erreur: perdu ? 1 : 0 }) };
  };
})(globalThis.BITUME = globalThis.BITUME || {});
