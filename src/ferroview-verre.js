/* BITUME — verre liquide des menus FerroView (David, 14/12/2026 : « je veux pixel perfect notre modele d'interface et
   avec liquid glass »). Une toile transparente posée sur la scène reçoit tous les panneaux : le fond vient de l'image du
   jeu, floutée sous la face et réfractée dans la tranche. Contours, arêtes et lueurs sont calculés au pixel depuis la
   distance au bord ; aucune image, aucune police, aucun réseau. Le verre utilise le même moteur graphique que la scène. */
(function (B) {
  'use strict';
  const POINTS = 224, SEPARATEURS = 6, FENETRES = 4, POINTS_FENETRE = 40, FLOU = 4, FEUX = 8;
  const GENRES = Object.freeze({ ruban: 0, barre: 1, choisi: 2, pied: 3, rail: 4, plein: 5, tranche: 6, corps: 7, dessous: 8, cartouche: 9, trait: 10, liane: 11, allume: 12, creux: 13, filet: 14, coulee: 15, anneau: 16, gomme: 17, voile: 18, eclat: 19 });
  const SOMMET = `#version 300 es
in vec2 a; uniform vec4 uBoite; uniform vec2 uEcran; out vec2 p;
void main(){ p = mix(uBoite.xy, uBoite.zw, a); gl_Position = vec4(p.x / uEcran.x * 2. - 1., 1. - p.y / uEcran.y * 2., 0., 1.); }`;
  const SOMMET_PLEIN = `#version 300 es
in vec2 a; out vec2 t; void main(){ t = a; gl_Position = vec4(a * 2. - 1., 0., 1.); }`;
  // Flou séparable au quart de la définition : neuf prises, poids gaussiens, deux directions.
  const FLOUTER = `#version 300 es
precision highp float; in vec2 t; out vec4 c; uniform sampler2D uImage; uniform vec2 uPas;
void main(){ vec3 s = texture(uImage, t).rgb * .1964; float w[4] = float[4](.1747, .1210, .0655, .0406);
  for (int i = 0; i < 4; i++) { vec2 d = uPas * (float(i) * 1.5 + 1.4); s += (texture(uImage, t + d).rgb + texture(uImage, t - d).rgb) * w[i]; }
  c = vec4(s, 1.); }`;
  const VERRE = `#version 300 es
precision highp float; precision highp int;
in vec2 p; out vec4 sortie;
uniform sampler2D uScene, uFlou; uniform highp sampler2D uContour;
uniform vec2 uEcran; uniform vec4 uCadre, uSeparateurs[${SEPARATEURS}]; uniform vec3 uFiltre;
uniform int uNombre, uGenre, uNbSeparateurs, uPasse, uFenetres, uTailleFenetre[${FENETRES}];
uniform float uEchelle, uTranche, uTrancheDroite, uSurvol, uOmbre, uEteint;
uniform vec2 uFenetre[${FENETRES * POINTS_FENETRE}]; uniform vec4 uFeux[${FEUX}]; uniform int uNbFeux; uniform vec4 uTon;
// Points de lumière relevés sur la maquette : x, y, portée, force. Ils chauffent l'arête, la tranche et le verre autour.
float feux(vec2 q, float ouverture) { float s = 0.; for (int i = 0; i < uNbFeux; i++) { vec2 e = (q - uFeux[i].xy) / (uFeux[i].z * ouverture); s += uFeux[i].w * exp(-dot(e, e)); } return s; }
// Distance au bord (négative dedans) et normale lissée entre les sommets : aucune facette dans les reflets.
float contour(vec2 q, out vec2 normale) {
  float meilleur = 1e9, signe = 1.; normale = vec2(0., -1.);
  vec4 a = texelFetch(uContour, ivec2(uNombre - 1, 0), 0);
  for (int i = 0; i < uNombre; i++) {
    vec4 b = texelFetch(uContour, ivec2(i, 0), 0);
    vec2 e = b.xy - a.xy, w = q - a.xy; float h = clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.);
    vec2 r = w - e * h; float d = dot(r, r);
    if (d < meilleur) { meilleur = d; normale = normalize(mix(a.zw, b.zw, h) + 1e-6); }
    bvec3 c = bvec3(q.y >= a.y, q.y < b.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) signe = -signe;
    a = b;
  }
  return signe * sqrt(meilleur);
}
vec3 etalonner(vec3 c) {
  c = (c * uFiltre.x - .5) * uFiltre.y + .5;
  return clamp(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, uFiltre.z), 0., 1.);
}
vec3 scene(vec2 q, float flou) {
  vec2 t = clamp(q / uEcran, 0.002, .998);
  return etalonner(mix(texture(uScene, t).rgb, texture(uFlou, t).rgb, flou));
}
float grain(vec2 q) { return fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453) - .5; }
float trait(vec2 q, vec2 a, vec2 b) { vec2 e = b - a, w = q - a; return length(w - e * clamp(dot(w, e) / dot(e, e), 0., 1.)); }
float fenetre(vec2 q) {
  float couvre = 0.;
  for (int f = 0; f < uFenetres; f++) {
    float d = -1e9; int n = uTailleFenetre[f];
    for (int i = 0; i < n; i++) {
      vec2 a = uFenetre[f * ${POINTS_FENETRE} + i], b = uFenetre[f * ${POINTS_FENETRE} + (i + 1) % n], e = b - a;
      d = max(d, dot(q - a, normalize(vec2(e.y, -e.x))));
    }
    couvre = max(couvre, 1. - smoothstep(-.7, .7, d));
  }
  return couvre;
}
void main() {
  float s = uEchelle, trou = uFenetres > 0 ? fenetre(p) : 0.; vec2 n;
  if (uPasse == 0) {   // ombre portée : large et douce, plus un contact serré sous la pièce
    float d = contour(p - vec2(1.5, uOmbre * .75) * s, n), serre = contour(p - vec2(0., uOmbre * .25) * s, n);
    float a = .39 * (1. - smoothstep(-uOmbre * .6 * s, uOmbre * 1.15 * s, d)) + .29 * (1. - smoothstep(-1. * s, uOmbre * .38 * s, serre));
    sortie = vec4(.048, .027, .015, 1.) * a * (1. - trou); return;
  }
  float d = contour(p, n), dedans = -d, couvre = clamp(.5 - d, 0., 1.);
  vec2 u = (p - uCadre.xy) / uCadre.zw;
  if (uPasse == 1 && uNbFeux > 0) {   // l'arête chauffée déborde sur la tranche et sur la scène
    float f = feux(p, 1.1), e = max(d, 0.), l = exp(-e / (2.4 * s)) * .74 + exp(-e / (8. * s)) * .14;
    if (d < -1.5) discard;
    sortie = vec4(vec3(1., .40, .07) * l * f * .65 * (1. - trou), 0.); return;
  }
  if (uPasse == 1) {   // lueur du choix actif : elle déborde sur le verre voisin sans l'effacer
    if (d < -1.5) discard;
    float e = max(d, 0.), lueur = exp(-e / (2.8 * s)) * .38 + exp(-e / (10. * s)) * .14;
    if (uGenre == ${GENRES.coulee} || uGenre == ${GENRES.allume}) lueur *= .55;
    sortie = vec4(vec3(1., .365, .055) * lueur * (1. - trou), 0.); return;
  }
  if (couvre <= 0.) discard;
  const vec2 LUMIERE = vec2(-.50, -.866);
  float haut = max(dot(n, LUMIERE), 0.), bas = max(dot(n, vec2(.42, .907)), 0.);
  vec3 c; float a = couvre;
  if (uGenre == ${GENRES.voile}) {   // ombre du sous-bois derrière les commandes : pleine au bord, éteinte avant la route
    sortie = vec4(0., 0., 0., uTon.x * (1. - smoothstep(uTon.y, 1., u.x)) * (1. - smoothstep(uTon.z, 1., u.y)) * (1. - trou)); return;
  }
  if (uGenre == ${GENRES.eclat}) {   // soleil dans les branches : un cœur presque blanc, un halo d'or que les feuilles sombres retiennent
    vec2 q = (p - uCadre.xy - uCadre.zw * .5) / s; float r = length(q), t = atan(q.y, q.x), bord = 1. - smoothstep(.55, 1., 2. * r * s / uCadre.z);
    float clair = dot(scene(p, 1.), vec3(.35, .5, .15)), rais = .80 + .20 * sin(t * 13. + 1.7 * sin(t * 5.)) * smoothstep(14., 60., r);
    float coeur = exp(-r / 17.) * 1.15, halo = exp(-r / 58.) * .62 * rais, large = exp(-r / 190.) * .17 * rais;
    vec3 or = vec3(1., .90, .66) * coeur + vec3(1., .66, .26) * halo + vec3(1., .58, .24) * large;
    sortie = vec4(or * uTon.x * bord * mix(.46, 1., clamp(clair * 2.2, 0., 1.)) * (1. - trou), 0.); return;
  }
  if (uGenre == ${GENRES.gomme}) {   // galbe des pneus de la Pause : jour sur le dessus, ombre au pied et sur le flanc
    float dans = dedans / s, pied = smoothstep(.06, .96, u.y), flanc = smoothstep(.60, .92, u.x);
    float jour = exp(-pow(abs(u.y - .115) / .116, 2.)) * (1. - .8 * flanc) * smoothstep(.02, .20, u.x) + .55 * exp(-dans / 9.) * haut * haut;
    float noir = clamp(.12 + .59 * pied + .22 * flanc * (1. - .4 * pied), 0., .84);
    c = vec3(.37, .335, .335) * jour * .42 + vec3(.62, .42, .26) * exp(-dans / 2.2) * (.12 + .39 * haut) + grain(p) * .034;
    // Perles d'eau (ou de givre) : une goutte par case, posée au hasard, un éclat en haut à gauche et son ombre dessous.
    vec2 pas = vec2(5.4) * s, ou = floor(p / pas), alea = vec2(grain(ou * 3. + 7.), grain(ou * 5. + 31.)); float taille = grain(ou * 7. + 3.) + .5;
    vec2 e = (p - (ou + .5 + alea * .62) * pas) / s; float r = .45 + 1.15 * taille * taille, la = step(.46 - .18 * uTon.x, grain(ou * 11. + 17.) + .5) * smoothstep(2., 7., dans) * (1. - .75 * flanc);
    float eclat = la * exp(-dot(e + r * .30, e + r * .30) / (r * r * .30)), creux = la * exp(-dot(e - r * .45, e - r * .45) / (r * r * .6));
    // Lumière de vitrine : la gomme déjà dessinée est relevée en tons chauds ; sur le pneu Neige, la poudre blanchit les pavés, pas les creux.
    vec3 dessous = scene(p, 0.); float clair = dot(dessous, vec3(.2126, .7152, .0722));
    // Deux lèvres polies guident la lumière sur le flanc. Les blocs et rainures
    // restent ceux de la géométrie, avec une ombre de contact sur la tablette.
    float volume = smoothstep(.019,.12,clair);
    vec2 axe = vec2((u.x - .824) / .173, (u.y - .514) / .49);
    float arc = length(axe), bord = 1. - smoothstep(.45, .96, u.y);
    float poli = exp(-abs(arc - .70)*58.) + .42*exp(-abs(arc - .84)*49.);
    float liseron = exp(-abs(arc - .98)*42.) * (.3 + .7 * bord);
    vec2 spot = (u - vec2(.175, .236)) * vec2(5.0, 6.7);
    float reflet = exp(-dot(spot, spot)) * (.78 + .45 * grain(p / s)) * volume;
    c *= .38 + .62 * volume;
    c += vec3(.43,.285,.177) * (poli * (.26 + .71 * bord) + liseron * .58 + reflet * 1.04);
    c += vec3(.93,.73,.47) * exp(-dans/3.) * smoothstep(.36, .86, u.x) * bord * .82;
    c += dessous * vec3(.92, .74, .66) * (.38 + .48 * flanc) * (1. - .47 * pied);
    float poudre = uTon.x * smoothstep(.055, .16, clair) * (1. - .85 * flanc) * smoothstep(-.34, .30, grain(p / (1.7 * s)) + .55 * (1. - pied) - .10);
    c += vec3(.32, .295, .28) * poudre * (1. - .63 * pied);
    c += mix(vec3(.62, .52, .45), vec3(.80, .74, .70), uTon.x) * eclat * volume * (.18 + .62 * (1. - pied));
    noir = min(.89, noir + .43 * creux + .14 * smoothstep(.83, .995, u.y));
    sortie = vec4(max(c, 0.) * couvre, noir * (1. - .8 * jour) * couvre); return;
  }
  if (uGenre == ${GENRES.dessous}) {
    // Épaisseur de la pièce : flanc sombre, réchauffé là où il tourne vers la route éclairée.
    float dans = dedans / s;
    vec3 flanc = mix(vec3(.077, .055, .042), vec3(.185, .116, .075), smoothstep(.60, 1., u.x));
    c = mix(scene(p - n * 10. * s, 1.) * .30, flanc, .89) + vec3(.15, .076, .028) * exp(-dans / 4.) * bas * smoothstep(.65, 1., u.x);
  } else if (uGenre == ${GENRES.tranche} || uGenre == ${GENRES.liane}) {
    // Tranche : le verre y est nu. La scène y passe réfractée, puis la matière prend la lumière des points relevés.
    float dans = dedans / s, f = feux(p, 1.5); vec2 deviation = -n * (14. + 22. * exp(-dans / 9.)) * s;
    vec3 fond = vec3(scene(p + deviation * 1.12, .45).r, scene(p + deviation, .45).g, scene(p + deviation * .86, .45).b);
    vec3 teinte = mix(vec3(.145, .121, .106), vec3(.322, .272, .248), .30 + .70 * haut) * (uGenre == ${GENRES.liane} ? .86 : 1.) * uTon.w;
    c = mix(fond * .72, teinte, .95) + vec3(.50, .275, .135) * min(feux(p, 1.10), 2.2) * .44 + vec3(.22, .13, .07) * min(f, 1.1) * .40;
    // Réflexion du ciel sur la partie qui se redresse à l'extrémité des lames.
    float ciel = smoothstep(.60, .98, u.x) * haut * haut;
    if (uGenre == ${GENRES.tranche}) c += vec3(.33, .237, .165) * ciel * (.48 + .52 * exp(-dans / 12.));
    c *= mix(.56, 1., smoothstep(0., 3., dans)); c += vec3(.60, .52, .46) * exp(-pow(abs(dans - 7.) / 3.6, 2.)) * haut * .16;
    c += vec3(.55, .46, .42) * exp(-pow(abs(dans - 3.6) / 1.4, 2.)) * haut * .12;
    if (uGenre == ${GENRES.liane}) {
      float g = feux(p, 1.), bord = 1. - smoothstep(.2, 3.1, dans);
      c += vec3(1., .50, .13) * bord * max(bas, .35) * g * 1.1 + vec3(1., .90, .70) * (1. - smoothstep(.2, 1.9, dans)) * max(bas, .35) * g * .75;
      c += vec3(.80, .46, .24) * (1. - smoothstep(.2, 1.5, dans)) * bas * .34;
    }
  } else if (uGenre == ${GENRES.corps} || uGenre == ${GENRES.cartouche}) {
    // Corps : graphite chaud translucide, scène floutée derrière ; l'arête est un fil blanc dans une gaine ambre.
    float dans = dedans / s, f = feux(p, 1.), large = feux(p, 1.9);
    vec2 deviation = -n * pow(1. - clamp(dans / 16., 0., 1.), 1.7) * 18. * s;
    vec3 fond = vec3(scene(p + deviation * 1.1, 1.).r, scene(p + deviation, 1.).g, scene(p + deviation * .9, 1.).b);
    float x = p.x / (uEcran.x * uTon.x);
    vec3 teinte = mix(vec3(.156, .131, .121), vec3(.277, .220, .194), smoothstep(.10, 1., x));
    teinte *= mix(1.03, .90, u.y); if (uGenre == ${GENRES.cartouche}) teinte = mix(vec3(.215, .176, .156), vec3(.305, .250, .222), smoothstep(0., 1., uTon.x < 0. ? 1. - u.x : u.x)); else teinte *= mix(vec3(1.), vec3(1.10, .82, .52), clamp(uTon.w - 1., 0., 1.));
    teinte *= uTon.y * mix(1., uTon.z, smoothstep(.66, .80, u.y));
    // Lame active : corps sombre, lumière serrée contre l'arête, puis une chaleur qui entre par le bout droit (profils mesurés sur 01 et 05).
    float elue = uGenre == ${GENRES.corps} ? step(1.005, uTon.w) : 0., chaude = clamp(uTon.w - 1.02, 0., 1.), bout = (1. - u.x) * uCadre.z / s;
    // La patine s'éclaircit vers le bout libre et profite du reflet du ciel sur l'arête haute.
    vec3 cuivre = mix(vec3(.175, .140, .126), vec3(.292, .191, .128), chaude);
    c = mix(fond, mix(teinte, cuivre, elue), .955);
    c += vec3(.044, .034, .024) * exp(-bout / 44.) * (1. - elue) + vec3(.060, .040, .028) * haut * exp(-dans / 17.);
    c += mix(vec3(1., .50, .09) * (exp(-dans / 4.4) * .58 + exp(-dans / 15.) * .20) * f + vec3(1., .52, .20) * exp(-dans / 40.) * large * .085,
      vec3(1., .42, .065) * (exp(-dans / 3.2) * .58 + exp(-dans / 14.) * .18) * f + mix(vec3(.61, .38, .20) * exp(-bout / 73.), vec3(.32, .14, .005) * exp(-bout / 100.), chaude), elue);
    float filet = 1. - smoothstep(.55, 1.95, dans), gaine = exp(-pow(max(dans - .95, 0.) / 2.2, 2.)), vif = feux(p, 1.20);
    float eclat = mix(.38, 1.28, smoothstep(.04, .94, u.x));
    c += vec3(.91, .78, .68) * filet * (.08 + .58 * haut * eclat) + vec3(.75, .50, .36) * filet * bas * .21;
    c += vec3(.62, .50, .42) * exp(-pow(abs(dans - 2.6) / 1.4, 2.)) * haut * .065;
    c = mix(c, vec3(1., .59, .13), clamp(gaine * vif * 1.34, 0., 1.));
    c = mix(c, vec3(1., .94, .80), clamp((1. - smoothstep(.75, 2.35, dans)) * f * 1.24, 0., 1.));
    c += vec3(.76, .52, .28) * exp(-dans / 8.5) * max(0., f - .90) * haut;
    c -= vec3(.035) * exp(-pow(abs(dans - 5.) / 3.2, 2.)) * bas;
  } else if (uGenre == ${GENRES.allume}) {   // voyant plein : case de jauge remplie, bouton d'interrupteur
    float dans = dedans / s;
    c = mix(vec3(1., .80, .30), vec3(1., .66, .16), smoothstep(0., 1., u.y)) + vec3(.0, .10, .20) * exp(-dans / 2.2) * haut;
  } else if (uGenre == ${GENRES.creux}) {   // panneau en creux : l'ombre tombe du bord haut, la lumière se pose sur le bord bas
    float dans = dedans / s, f = feux(p, 1.4);
    vec3 teinte = mix(vec3(.181, .144, .126), vec3(.288, .229, .211), smoothstep(.02, .80, u.x)) * uTon.y * mix(.86, 1.32, u.y);
    c = mix(scene(p, 1.), teinte, .953);
    c -= vec3(.060, .050, .044) * exp(-dans / 13.) * haut;
    float filet = 1. - smoothstep(.3, 1.5, dans);
    c += vec3(.72, .48, .31) * filet * (.10 + .34 * haut) + vec3(.96, .84, .76) * filet * bas * .74 + vec3(1., .50, .12) * (filet * .7 + exp(-dans / 12.) * .10) * f;
  } else if (uGenre == ${GENRES.filet}) {   // pli du panneau : un fil de lumière qui naît et s'éteint aux deux bouts
    float f = feux(p, 1.);
    c = mix(vec3(.66, .54, .47), vec3(1., .62, .26), clamp(f, 0., 1.)); a *= (.62 + .3 * min(f, 1.)) * smoothstep(0., .05, u.x) * (1. - smoothstep(.86, 1., u.x));
  } else if (uGenre == ${GENRES.coulee}) {   // remplissage d'un curseur : or en fusion, plus vif vers la poignée
    float coeur = exp(-pow(abs(u.y - .42) / .24, 2.)) * smoothstep(.10, 1., u.x);
    c = mix(vec3(.72, .36, .035), vec3(1., .78, .13), smoothstep(0., 1., u.x)) * mix(1.05, .90, u.y) + vec3(.10, .22, .46) * coeur;
  } else if (uGenre == ${GENRES.anneau}) {   // cercle de lumière au pied du pneu choisi
    float dans = dedans / s, trait = 1. - smoothstep(3.6, 5.4, dans);
    c = mix(vec3(1., .66, .16), vec3(1., .95, .80), exp(-pow((dans - 2.4) / 1.5, 2.))); c = mix(vec3(1., .50, .10), c, trait);
    a *= max(trait, .34 * exp(-max(dans - 4., 0.) / 7.));
  } else if (uGenre == ${GENRES.trait}) {
    c = vec3(1., .655, .13);
  } else if (uGenre == ${GENRES.ruban} || uGenre == ${GENRES.pied} || uGenre == ${GENRES.plein}) {
    // Tranche : large et bombée à gauche, réduite à un filet à droite, comme une lame de verre qui s'amincit.
    float w = max(mix(uTranche, uTrancheDroite, smoothstep(0., .30, u.x)), 1.5) * s, t = clamp(dedans / w, 0., 1.);
    float pente = pow(1. - t, 1.6);
    vec2 deviation = -n * pente * (w * 1.15 + 9. * s);
    float flou = mix(.35, 1., smoothstep(0., 1., t));
    vec3 fond = vec3(scene(p + deviation * 1.10, flou).r, scene(p + deviation, flou).g, scene(p + deviation * .88, flou).b);
    // Corps : graphite chaud translucide, sombre à gauche et plus clair vers la pointe droite.
    vec3 teinte = mix(vec3(.098, .078, .069), vec3(.262, .213, .186), smoothstep(.05, .92, u.x));
    teinte *= mix(1.07, .80, smoothstep(0., 1., u.y));
    float densite = mix(.93, .88, smoothstep(.15, .95, u.x)) - .16 * pente;
    c = mix(fond * .92, teinte, densite);
    // Le bombé de la tranche prend la lumière jusqu'à l'arête intérieure.
    float large = smoothstep(5., 16., w / s);
    vec3 tranche = mix(vec3(.140, .105, .088), vec3(.560, .395, .300), pow(t, 1.5)) * (.42 + .95 * haut);
    c = mix(c, tranche, (1. - smoothstep(.92, 1.02, t)) * large * .84);
    // Arête incandescente : un fil blanc dans une gaine ambre, là où la courbe regarde la lumière.
    float face = pow(clamp(dot(n, normalize(vec2(-.60, -.80))), 0., 1.), 9.), pointe = pow(clamp(dot(n, normalize(vec2(-.66, -.75))), 0., 1.), 60.);
    float ecart = abs(dedans - w) / s, vie = large * (1. - smoothstep(.16, .42, u.x));
    float retombee = dedans > w ? exp(-(dedans - w) / (13. * s)) : exp(-(w - dedans) / (7. * s));
    c += vec3(1., .42, .10) * retombee * (face * .34 + pointe * .42) * vie;
    c += vec3(1., .60, .26) * exp(-ecart * ecart * .32) * (face * .85 + .10) * vie;
    c += vec3(1., .93, .78) * exp(-ecart * ecart * 1.3) * (face * .55 + pointe * .9) * vie;
    // Filet du bord : clair en haut, chaud et discret en bas ; deux traits donnent l'épaisseur du verre.
    float filet = 1. - smoothstep(.4 * s, 1.7 * s, dedans), second = exp(-pow((dedans - 3.1 * s) / (1.1 * s), 2.));
    c += vec3(.86, .74, .66) * exp(-pow(dedans / (2.4 * s), 2.)) * (.04 + .36 * haut) + vec3(.80, .42, .16) * filet * bas * .40;
    c += vec3(.52, .42, .36) * second * (.05 + .22 * haut) * (1. - large);
    c -= vec3(.085) * exp(-pow((dedans - 5.5 * s) / (3.2 * s), 2.)) * bas;
    c += vec3(.62, .34, .15) * exp(-dedans / (9. * s)) * bas * smoothstep(.35, 1., u.x) * .34;
  } else if (uGenre == ${GENRES.choisi}) {
    // Choix actif : verre ambré, lumière qui entre par la tranche, liseré franc.
    float dans = dedans / s;
    vec2 deviation = -n * pow(1. - clamp(dans / 12., 0., 1.), 1.7) * 11. * s;
    vec3 fond = scene(p + deviation, .85);
    // La lumière rentre par les quatre côtés et se fond au centre, sans pli sur les diagonales.
    vec2 v = abs(u * 2. - 1.); float dedansDoux = 1. - (1. - pow(v.x, 9.) * .75) * (1. - pow(v.y, 2.6) * .80);
    // Éclats opposés en haut à gauche et en bas à droite. Les côtés gardent leur teinte cuivre.
    float reflet = (.35 + .65 * haut) * exp(-pow(abs(u.x - .21) / .32, 2.))
                 + (.35 + .65 * bas) * exp(-pow(abs(u.x - .79) / .32, 2.));
    c = mix(fond * vec3(.68, .47, .32), vec3(.296, .171, .104) * uTon.y, .90);
    c += vec3(1., .44, .042) * (exp(-dans / 4.8) * .31 + dedansDoux * .34) * (.78 + .62 * reflet) * uTon.z;
    float coeur = exp(-pow(abs(dans - 1.1) / .9, 2.)), gaine = exp(-pow(abs(dans - 1.45) / 1.92, 2.));
    c = mix(c, vec3(1., .61, .095), clamp(gaine, 0., 1.));
    c = mix(c, vec3(1., .95, .76), clamp(coeur * (.50 + .62 * reflet), 0., 1.));
    c += vec3(1., .63, .29) * exp(-dans / 10.) * reflet * .14;
  } else if (uGenre == ${GENRES.rail}) {
    float dans = dedans / s;
    c = mix(scene(p, 1.) * .5, vec3(.075, .062, .056), .82) + vec3(.55, .45, .38) * (1. - smoothstep(.3, 1.5, dans)) * (.10 + .42 * bas + uTon.x * .8 * bas) + uTon.x * vec3(.170, .140, .122) * smoothstep(.30, 1., u.y);
  } else {
    // Barre de commandes : une seule plaque de verre mince, posée sur le ruban, que des fils séparent.
    float dans = dedans / s;
    vec2 deviation = -n * pow(1. - clamp(dans / 9., 0., 1.), 1.8) * 9. * s;
    vec3 fond = scene(p + deviation, .9), voile = mix(vec3(.278, .231, .198), vec3(.233, .192, .173), smoothstep(0., 1., u.y)) * uTon.y;
    float reflet = smoothstep(.10, 1., u.x);
    c = mix(fond, voile, .95) + vec3(.048, .039, .035) * reflet - vec3(.018) * (1. - reflet);
    a *= .91 + .08 * exp(-dans / 5.);
    float filet = 1. - smoothstep(.35, 1.55, dans);
    c += vec3(.91, .79, .68) * filet * (.07 + .64 * haut * (.42 + .85 * reflet)) + vec3(.70, .49, .36) * filet * bas * .14;
    c += vec3(.60, .50, .44) * exp(-pow(abs(dans - 2.6) / 1.4, 2.)) * haut * .08;
    c -= vec3(.037) * exp(-pow(abs(dans - 3.6) / 2.2, 2.)) * bas;
    for (int i = 0; i < uNbSeparateurs; i++) {
      float f = trait(p, uSeparateurs[i].xy, uSeparateurs[i].zw) / s, g = trait(p - vec2(1.3 * s, 0.), uSeparateurs[i].xy, uSeparateurs[i].zw) / s;
      c = mix(c, vec3(.075, .060, .053), (1. - smoothstep(.2, 1.3, f)) * .72);
      c += vec3(.62, .52, .45) * (1. - smoothstep(.1, 1.1, g)) * .30;
    }
  }
  // La scène éclaire le menu (David, 14/12/2026) : ce qui borde une pièce, pris flou au-delà de son arête, vient se poser sur
  // son chant. Un bout de lame tourné vers la route au couchant prend son or ; côté sous-bois, il reste sombre.
  if (uGenre == ${GENRES.corps} || uGenre == ${GENRES.cartouche} || uGenre == ${GENRES.tranche} || uGenre == ${GENRES.liane} || uGenre == ${GENRES.ruban} || uGenre == ${GENRES.pied} || uGenre == ${GENRES.plein} || uGenre == ${GENRES.barre} || uGenre == ${GENRES.dessous}) {
    vec3 dehors = scene(p + n * 44. * s, 1.), loin = scene(p + n * 110. * s, 1.);
    float chant = exp(-dedans / (3.8 * s)), nappe = exp(-dedans / (22. * s));
    bool biseau = uGenre == ${GENRES.tranche} || uGenre == ${GENRES.liane};
    c += (dehors * dehors * 1.9 * (biseau ? exp(-pow(abs(dedans / s - 9.) / 9., 2.)) * .55 : uGenre == ${GENRES.dessous} ? exp(-dedans / (12. * s)) * .6 : chant) + loin * loin * .55 * nappe) * (uGenre == ${GENRES.dessous} ? .045 : .13);
  }
  c += vec3(1., .62, .30) * uSurvol * (.055 + .20 * exp(-dedans / (6. * s)));
  c = mix(c, vec3(dot(c, vec3(.3, .6, .1))) * .62, uEteint);
  c *= 1. + grain(p / max(s * .62, 1.)) * .042; c += grain(p) * .004;
  a *= 1. - trou;
  sortie = vec4(clamp(c, 0., 1.) * a, a);
}`;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));

  // Quadrilatère aux coins arrondis : haut gauche, haut droit, bas droit, bas gauche, puis arcs échantillonnés.
  function arrondir(coins, rayon, pas = 7) {
    const sortie = [], n = coins.length;
    for (let i = 0; i < n; i++) {
      const a = coins[(i + n - 1) % n], b = coins[i], c = coins[(i + 1) % n];
      const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
      const r = Math.min(Array.isArray(rayon) ? rayon[i] ?? rayon[0] : rayon, lu * .46, lv * .46);
      const droit = Math.abs(u[0] * v[1] - u[1] * v[0]) < .035 * lu * lv;
      if (droit || !(r > .2)) { sortie.push(b.slice()); continue; }
      const p = [b[0] + u[0] / lu * r, b[1] + u[1] / lu * r], q = [b[0] + v[0] / lv * r, b[1] + v[1] / lv * r];
      for (let k = 0; k <= pas; k++) {
        const t = k / pas, s = 1 - t;
        sortie.push([s * s * p[0] + 2 * s * t * b[0] + t * t * q[0], s * s * p[1] + 2 * s * t * b[1] + t * t * q[1]]);
      }
    }
    return sortie;
  }
  function biais(x, y, w, h, pente = .29) {
    const d = Math.min(h * pente, w * .22);
    return [[x + d, y], [x + w, y], [x + w - d, y + h], [x, y + h]];
  }
  function normales(points) {
    const n = points.length; let aire = 0;
    for (let i = 0; i < n; i++) { const a = points[i], b = points[(i + 1) % n]; aire += a[0] * b[1] - b[0] * a[1]; }
    const sens = aire > 0 ? 1 : -1;
    return points.map((b, i) => {
      const a = points[(i + n - 1) % n], c = points[(i + 1) % n];
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
      const x = u[1] / lu + v[1] / lv, y = -(u[0] / lu + v[0] / lv), l = Math.hypot(x, y) || 1;
      return [x / l * sens, y / l * sens];
    });
  }

  // La commande choisie sort de son support et passe devant ses voisines (demande de David, 14/12/2026) : elle grandit autour de
  // son centre, monte d'un cran, montre sa paroi du dessous et allonge son ombre. Gain, décalages et paroi, en pixels du relevé ;
  // ferroview-ui.css porte les mêmes valeurs pour le texte et la zone de clic.
  const AVANCE = Object.freeze({ bouton: [.025, -1, -1, 4], lame: [.032, 3, -4, 7] });
  const devant = (points, c, k, [gain, dx, dy], e) => k !== 0 ? points.map(([x, y, ...q]) => [c[0] + (x - c[0]) * (1 + gain * k) + dx * k * e, c[1] + (y - c[1]) * (1 + gain * k) + dy * k * e, ...q]) : points;
  // Même origine que le bouton DOM : centre pour un onglet, milieu du bord gauche pour une lame.
  // Les flèches du carrousel sont décalées dans la composition, contrairement aux lames de l'accueil.
  function pivotDe(points, lame = false) {
    const x = points.map(p => p[0]), y = points.map(p => p[1]), gauche = Math.min(...x);
    return [lame ? gauche : (gauche + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2];
  }

  // Les commandes voisines d'un même groupe deviennent une barre continue ; le choix actif se pose dessus.
  function composer(elements, echelle, etats) {
    const pieces = [], groupes = new Map(), releve = etats.releve, repere = etats.repere, R = B.ferroviewReleves;
    if (releve) {
      const posees = liste => liste.map(q => R.porter(q, repere)), brutes = liste => liste.map(([x, y, r, f]) => [repere.x + x * repere.e, repere.y + y * repere.e, r * repere.e, f]);
      for (const l of releve.lames) {
        // Une lame peut être elle-même une commande : choisie, toute son arête s'allume.
        const porte = l.commande && elements.find(p => p.lame === l.commande), vive = porte && etats.selection(porte), k = porte && etats.avance?.(porte) || 0;
        const pivot = k !== 0 && R.porter(pivotDe(releve.commandes.find(c => c[0] === l.commande)?.[1] || l.corps || l.entier, true), repere);
        const poser = liste => devant(posees(liste), pivot, k, AVANCE.lame, repere.e), bruts = liste => devant(brutes(liste), pivot, k, AVANCE.lame, repere.e);
        const base = { couche: l.couche + .3 * k, tranche: 3, trancheDroite: 3, ton: l.ton, /* portée, force, bas, tranche */ feux: bruts((vive ? l.vifs : l.feux) || []), survol: porte && etats.survol(porte) ? 1 : 0, eteint: porte?.state?.disabled ? 1 : 0 };
        if (l.flanc) pieces.push({ ...base, feux: [], genre: GENRES.dessous, ombre: l.ombre || 15, contour: poser(l.flanc) });
        if (l.dessous || k > 0) pieces.push({ ...base, feux: [], genre: GENRES.dessous, ombre: Math.max(3, (l.ombre || 15) + 12 * k), contour: poser(l.entier.map(([x, y]) => [x - 2.5, y + (l.dessous || 0) + AVANCE.lame[3] * k])) });
        pieces.push({ ...base, ...(l.feuxTranche && !vive ? { feux: bruts(l.feuxTranche) } : {}), genre: l.creux ? GENRES.creux : l.liane ? GENRES.liane : l.cartouche ? GENRES.cartouche : GENRES.tranche, ombre: l.dessous || k > 0 || l.liane || l.creux ? 0 : l.ombre ?? 15, contour: poser(l.entier), lueur: !!l.liane || !!l.cartouche && !l.corps && !!l.commande });
        if (l.corps) pieces.push({ ...base, ton: [l.ton?.[0] ?? .64, l.ton?.[1] ?? 1, l.ton?.[2] ?? 1, vive ? 1.02 + (l.ambre || 0) : 1], genre: GENRES.corps, ombre: 0, contour: poser(l.corps), lueur: !!vive || !l.commande });
      }
      const poser = posees, bruts = brutes;
      for (const [g, h, d, b, ...ton] of releve.voiles || []) pieces.push({ genre: GENRES.voile, couche: -9, ombre: 0, tranche: 3, trancheDroite: 3, ton: [...ton, 1],
        contour: [[g, h], [d, h], [d, b], [g, b]].map(([x, y]) => [repere.x + x * repere.e, repere.y + y * repere.e]) });
      for (const [x, y, rayon, force] of releve.eclats || []) pieces.push({ genre: GENRES.eclat, couche: -8, ombre: 0, tranche: 3, trancheDroite: 3, ton: [force, 1, 1, 1],
        contour: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [repere.x + (x + i * rayon) * repere.e, repere.y + (y + j * rayon) * repere.e]) });
      for (const q of releve.plaques || []) pieces.push({ genre: GENRES.barre, couche: q.couche, ombre: 8, tranche: 3, trancheDroite: 3, contour: arrondir(poser(q.coins), q.rayon * repere.e) });
      for (const [couche, liste, lueurs] of releve.filets || []) pieces.push({ genre: GENRES.filet, couche, ombre: 0, tranche: 3, trancheDroite: 3, feux: bruts(lueurs || []), contour: poser([...liste.map(([x, y]) => [x, y - .65]), ...liste.slice().reverse().map(([x, y]) => [x, y + .65])]) });
      for (const [choix, x, y, pas, pente, w, h, n] of releve.jauges || []) {
        const pleines = Math.round(borne(etats.jauge?.(choix) ?? 0, 0, 1) * n);
        for (let i = 0; i < n; i++) { const a = x + i * pas, b = y + i * pente, k = pente / pas * w; pieces.push({ genre: i < pleines ? GENRES.allume : GENRES.barre, couche: 3.8, ombre: i < pleines ? 0 : 3, tranche: 3, trancheDroite: 3, ton: [1, .92], lueur: i < pleines, contour: arrondir(poser([[a + 1.6, b], [a + w + 3, b + k], [a + w - .6, b + k + h], [a - 2.6, b + h]]), 4 * repere.e) }); }
      }
      for (const [x0, y0, x1, y1, w = 1] of releve.traits || []) pieces.push({ genre: GENRES.trait, couche: 3.8, ombre: 0, tranche: 3, trancheDroite: 3, contour: poser([[x0 - w, y0], [x0 + w, y0], [x1 + w, y1], [x1 - w, y1]]) });
    }
    const coins = p => p.coins || biais(p.x, p.y, p.width, p.height);
    for (const p of elements) {
      if (['slider', 'curseur', 'tyre', 'pneu', 'circuit'].includes(p.type) || releve && (p.lame || !p.coins && !releve.libres?.some(x => p.element?.matches?.(x)))) continue;
      const couche = Number.isFinite(p.layer) ? p.layer : 3, actif = etats.selection(p), survol = etats.survol(p);
      if (p.type === 'bouton' || p.type === 'button' || p.coins) {
        const cle = p.groupe || p.element?.parentElement || p.id, g = groupes.get(cle) || groupes.set(cle, []).get(cle);
        // Coins relevés : le verre avance lui-même. Boîte lue sur la page : la feuille de style l'a déjà agrandie.
        const k = !p.allume && etats.avance?.(p) || 0, c = coins(p), avances = p.coins ? devant(c, pivotDe(c), k, AVANCE.bouton, echelle) : c;
        g.push({ p, k, coins: c, avances, couche: p.coins ? 3 : couche, actif, survol, rayons: p.rayons?.map(r => r * echelle) });
      } else {
        const grand = p.type === 'ribbon' || p.type === 'ruban', decor = p.element?.classList?.contains('fv-decoration');
        pieces.push({ genre: grand || decor ? GENRES.ruban : GENRES.barre, contour: p.points || arrondir(coins(p), (p.radius || 14) * echelle), couche,
          tranche: p.tranche?.[0] ?? (grand || decor ? 30 : 3), trancheDroite: p.tranche?.[1] ?? 3, ombre: p.ombre ?? (grand || decor ? 20 : 9),
          survol: survol && !decor ? 1 : 0, actif, eteint: 0 });
      }
    }
    for (const liste of groupes.values()) {
      // Une rangée se lit au milieu de ses commandes : leurs sommets ne sont pas alignés, la maquette les incline.
      const milieu = b => b.p.y + b.p.height / 2, lignes = [];
      for (const b of liste.slice().sort((a, c) => milieu(a) - milieu(c))) { const l = lignes.at(-1); if (l && milieu(b) - milieu(l[0]) < l[0].p.height * .5) l.push(b); else lignes.push([b]); }
      liste.length = 0; for (const l of lignes) liste.push(...l.sort((a, c) => a.p.x - c.p.x));
      const rangees = [];
      for (const b of liste) {
        const r = rangees.at(-1), avant = r?.at(-1);
        if (avant && !releve?.separees && Math.abs(avant.p.height - b.p.height) < 8 * echelle && b.coins[0][0] - avant.coins[1][0] < 16 * echelle &&
          b.coins[0][0] > avant.coins[0][0] && Math.abs(b.coins[0][1] - avant.coins[1][1]) < 14 * echelle) r.push(b);
        else rangees.push([b]);
      }
      for (const r of rangees) {
        const haut = [r[0].coins[0]], bas = [r[0].coins[3]], separateurs = [];
        for (let i = 1; i < r.length; i++) {
          const a = r[i - 1].coins, b = r[i].coins, h = [(a[1][0] + b[0][0]) / 2, (a[1][1] + b[0][1]) / 2], f = [(a[2][0] + b[3][0]) / 2, (a[2][1] + b[3][1]) / 2];
          haut.push(h); bas.push(f);
          if (!r[i].actif && !r[i - 1].actif) separateurs.push([h[0], h[1] + 2 * echelle, f[0], f[1] - 2 * echelle]);
        }
        haut.push(r.at(-1).coins[1]); bas.push(r.at(-1).coins[2]);
        if (r[0].p.allume) { pieces.push({ genre: GENRES.allume, couche: r[0].couche + .5, lueur: true, ombre: 0, tranche: 3, trancheDroite: 3, survol: r[0].survol ? 1 : 0, contour: arrondir(r[0].coins, r[0].rayons) }); continue; }
        const hauteur = r[0].p.height, rayon = r.length === 1 && r[0].rayons || [.36, .24, .30, .20].map(k => Math.min(20 * echelle, hauteur * k)), couche = r[0].couche, ton = releve?.tonPlaques;
        // Paroi et ombre de la pièce avancée, posées juste dessous.
        const socle = b => { if (b.k > 0) pieces.push({ genre: GENRES.dessous, couche: couche + .5 + .2 * b.k, ombre: 8 + 10 * b.k, tranche: 3, trancheDroite: 3, contour: arrondir(b.avances.map(([x, y]) => [x + AVANCE.bouton[1] * echelle * b.k, y + AVANCE.bouton[3] * b.k * echelle]), b.rayons || rayon) }); };
        const seule = r.length === 1 && !r[0].actif && r[0].k > 0;
        if (seule) { socle(r[0]); const a = r[0].avances; haut.splice(0, 2, a[0], a[1]); bas.splice(0, 2, a[3], a[2]); }
        if (!(r.length === 1 && (r[0].actif || r[0].p.posee && !r[0].survol))) pieces.push({ genre: GENRES.barre, contour: arrondir([...haut, ...bas.reverse()], [...haut.map((_, i) => i ? rayon[1] : rayon[0]), ...bas.map((_, i) => i === bas.length - 1 ? rayon[3] : rayon[2])]), couche: seule ? couche + .5 + .2 * r[0].k : couche, ombre: seule ? 0 : releve?.ombrePlaques || 7, tranche: 3, trancheDroite: 3, ton,
          separateurs, survol: r.length === 1 && r[0].survol ? 1 : 0, eteint: r.length === 1 && r[0].p.state?.disabled ? 1 : 0 });
        for (const b of r) if (b.actif || r.length > 1 && (b.survol || b.k > .02)) socle(b), pieces.push({ genre: b.actif ? GENRES.choisi : GENRES.barre, contour: arrondir(b.avances, b.rayons || [.36, .27, .34, .24].map(k => Math.min(20 * echelle, b.p.height * k))), ton: b.actif && releve?.tonChoisi || ton,
          couche: couche + .5 + .2 * b.k, ombre: b.actif && !b.k ? 9 : 0, tranche: 3, trancheDroite: 3, survol: b.survol ? 1 : 0, lueur: b.actif, eteint: 0 });
      }
    }
    if (releve) for (const f of etats.fenetres || []) {
      const aire = f.reduce((t, q, k) => { const r = f[(k + 1) % f.length]; return t + q[0] * r[1] - r[0] * q[1]; }, 0);
      pieces.push({ genre: GENRES.gomme, ton: [f.neige ? 1 : 0, 1, 1, 1], couche: 9, ombre: 0, tranche: 3, trancheDroite: 3, contour: aire < 0 ? f.slice().reverse() : f });
    }
    // Le pneu choisi se tient dans un cercle de lumière posé à plat sur la tablette.
    if (releve) for (const p of elements) if ((p.type === 'tyre' || p.type === 'pneu') && etats.selection(p)) {
      const e = repere.e, cx = p.x + p.width / 2, cy = p.y + p.height - 14.5 * e;
      pieces.push({ genre: GENRES.anneau, couche: 2.4, ombre: 0, tranche: 3, trancheDroite: 3, lueur: true, contour: Array.from({ length: 72 }, (_, i) => [cx + Math.cos(i / 36 * Math.PI) * 105 * e, cy + Math.sin(i / 36 * Math.PI) * 20.5 * e]) });
    }
    if (releve) for (const p of elements) if (p.type === 'slider' || p.type === 'curseur') {
      const el = p.element, mini = Number(el?.min) || 0, maxi = Number(el?.max) || 100, f = borne((Number(el?.value ?? mini) - mini) / Math.max(1e-6, maxi - mini), 0, 1), e = repere.e;
      const large = 69.5 * e, x = p.x + f * (p.width - large), y = p.y, boite = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], commun = { tranche: 3, trancheDroite: 3 }, vif = etats.survol(p) ? 1 : 0;
      const pilule = (x0, y0, x1, y1, r) => [[x0, y0, 1, 1, 2], [x1, y0, -1, 1, 3], [x1, y1, -1, -1, 0], [x0, y1, 1, -1, 1]].flatMap(([cx, cy, sx, sy, q], i) => Array.from({ length: 9 }, (_, k) => { const c = Math.min(Array.isArray(r) ? r[i] : r, (y1 - y0) / 2), a = (q + k / 8) * Math.PI / 2; return [cx + sx * c + Math.cos(a) * c, cy + sy * c + Math.sin(a) * c]; }));
      const poignee = d => pilule(x, y + d * e, x + large, y + (35 + d) * e, 15.5 * e);
      pieces.push({ ...commun, genre: GENRES.rail, couche: 4, ombre: 0, ton: [1, 1], contour: pilule(p.x, y + 10.7 * e, p.x + p.width, y + 33 * e, [11.1 * e, 11.1 * e, 11.1 * e, 8 * e]) });
      pieces.push({ ...commun, genre: GENRES.coulee, couche: 4.1, ombre: 0, lueur: f > .02, contour: arrondir(boite(p.x + 5 * e, y + 21 * e, x + large / 2, y + 31.2 * e), [9 * e, 1, 1, 2.5 * e]) });
      pieces.push({ ...commun, genre: GENRES.dessous, couche: 4.2, ombre: 11, feux: [[x + 14 * e, y + 38 * e, 44 * e, 1]], contour: poignee(4.6) });
      pieces.push({ ...commun, genre: GENRES.cartouche, couche: 4.3, ombre: 0, lueur: true, survol: vif, ton: [1, 1.34], feux: [[x + 1 * e, y + 20 * e, 13 * e, .95], [x + 22 * e, y + 36 * e, 16 * e, .70], [x + 20 * e, y - 1 * e, 17 * e, .62], [x + 48 * e, y - 1 * e, 15 * e, .30]], contour: poignee(0) });
    }
    if (!releve) for (const p of elements) if (p.type === 'slider' || p.type === 'curseur') {
      const el = p.element, mini = Number(el?.min) || 0, maxi = Number(el?.max) || 100, f = borne((Number(el?.value ?? mini) - mini) / Math.max(1e-6, maxi - mini), 0, 1);
      const e = echelle, large = Math.min(p.width, p.height * 62 / 35), x = p.x + f * (p.width - large), cy = p.y + p.height / 2, rh = Math.max(5 * e, p.height * .20);
      const boite = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      pieces.push({ genre: GENRES.rail, contour: arrondir(boite(p.x, cy - rh, p.x + p.width, cy + rh), rh), couche: 4, ombre: 0, tranche: 3, trancheDroite: 3 });
      if (f > .01) pieces.push({ genre: GENRES.choisi, contour: arrondir(boite(p.x, cy - rh * .62, x + large / 2, cy + rh * .62), rh * .6), couche: 4.2, ombre: 0, tranche: 3, trancheDroite: 3, lueur: true });
      pieces.push({ genre: GENRES.choisi, contour: arrondir(biais(x, p.y, large, p.height, .22), 8 * e), couche: 4.4, ombre: 8, tranche: 3, trancheDroite: 3, lueur: true, survol: etats.survol(p) ? 1 : 0 });
    }
    return pieces.map((p, i) => [p, i]).sort((a, b) => a[0].couche - b[0].couche || a[1] - b[1]).map(x => x[0]);
  }

  function suivi() {
    // À appeler dans la même tâche que le dessin de la scène : la toile du jeu n'est lisible qu'avant sa présentation.
    // Un mouvement de chevron ne doit pas relancer le shader de distance
    // sur les bandeaux entiers. Réunir les anciennes et nouvelles emprises,
    // y compris le débord des ombres. Le fond animé exige un dessin complet.
    let precedent = null;
    function zoneModifiee(pieces, vue, ratio, echelle, partiel, largeur, hauteur) {
      const suite = new Map(), ancien = precedent;
      let g = largeur, d = 0, h = hauteur, b = 0;
      function inclure(p) {
        const marge = 2 + Math.max((p.ombre || 0) * 2.2, p.lueur ? 46 : 0) * echelle;
        for (const [x, y] of p.contour) {
          const u = (x - vue.x) * ratio, v = (y - vue.y) * ratio;
          g = Math.min(g, u - marge); d = Math.max(d, u + marge);
          h = Math.min(h, v - marge); b = Math.max(b, v + marge);
        }
      }
      for (const piece of pieces) {
        const cle = JSON.stringify(piece);
        suite.set(cle, piece);
        if (partiel && !ancien?.has(cle)) inclure(piece);
      }
      precedent = suite;
      if (!partiel || !ancien) return null;
      for (const [cle, piece] of ancien) if (!suite.has(cle)) inclure(piece);
      return [Math.max(0, Math.floor(g)), Math.max(0, Math.floor(h)), Math.min(largeur, Math.ceil(d)), Math.min(hauteur, Math.ceil(b))];
    }
    return { zoneModifiee, oublier() { precedent = null; } };
  }
  function ouvertures(etat, vue, ratio) {
    const fenetres = (etat.fenetres || []).slice(0, FENETRES), tailles = new Int32Array(FENETRES), bords = new Float32Array(FENETRES * POINTS_FENETRE * 2);
    fenetres.forEach((f, i) => { if (f.reduce((t, q, k) => { const r = f[(k + 1) % f.length]; return t + q[0] * r[1] - r[0] * q[1]; }, 0) < 0) f = f.slice().reverse(); const n = tailles[i] = Math.min(POINTS_FENETRE, f.length); for (let k = 0; k < n; k++) { const q = f[Math.floor(k * f.length / n)]; bords[(i * POINTS_FENETRE + k) * 2] = (q[0] - vue.x) * ratio; bords[(i * POINTS_FENETRE + k) * 2 + 1] = (q[1] - vue.y) * ratio; } });
    return { fenetres, tailles, bords };
  }
  function empreinte(piece, vue, ratio, echelle, zone, l, h, donnees) {
    const brut = piece.contour, geometrie = B.ferroviewGeometrie;
    const contour = (brut.length > POINTS && geometrie?.echantillonnerContour ? geometrie.echantillonnerContour(brut, POINTS) : brut).map(q => [(q[0] - vue.x) * ratio, (q[1] - vue.y) * ratio]);
    const n = contour.length, nn = normales(contour); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) { const [x, y] = contour[i]; donnees.set([x, y, nn[i][0], nn[i][1]], i * 4); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0 || y1 < 0 || x0 > l || y0 > h) return null;
    if (zone) {
      const marge = 2 + Math.max((piece.ombre || 0) * 2.2, piece.lueur ? 46 : 0) * echelle;
      if (x1 + marge < zone[0] || y1 + marge < zone[1] || x0 - marge > zone[2] || y0 - marge > zone[3]) return null;
    }
    return { n, x0, y0, x1, y1 };
  }

  function creer(options = {}) {
    const doc = options.document, source = options.source;
    if (!doc?.createElement || !source?.parentElement) return null;
    const toile = doc.createElement('canvas'); toile.id = 'fv-verre'; toile.setAttribute?.('aria-hidden', 'true');
    if (options.gpu?.device) {
      // Ne pas ouvrir un second moteur ou rapatrier le décor sur le CPU.
      return B.verreWebGPU?.(options.gpu, source, toile, { suivi, ouvertures, empreinte }) || null;
    }
    const gl = toile.getContext?.('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const programme = (v, f) => {
      const q = gl.createProgram();
      for (const [type, texte] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(type); gl.shaderSource(s, texte); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error('Verre FerroView : ' + gl.getShaderInfoLog(s));
        gl.attachShader(q, s);
      }
      gl.bindAttribLocation(q, 0, 'a'); gl.linkProgram(q);
      if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw Error('Verre FerroView : ' + gl.getProgramInfoLog(q));
      const u = {}; for (let i = 0, n = gl.getProgramParameter(q, gl.ACTIVE_UNIFORMS); i < n; i++) { const nom = gl.getActiveUniform(q, i).name.replace('[0]', ''); u[nom] = gl.getUniformLocation(q, nom); }
      return { q, u };
    };
    const verre = programme(SOMMET, VERRE), flouter = programme(SOMMET_PLEIN, FLOUTER);
    const carre = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, carre);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = filtre => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filtre], [gl.TEXTURE_MAG_FILTER, filtre], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    const image = texture(gl.LINEAR), tampons = [0, 1].map(() => ({ t: texture(gl.LINEAR), f: gl.createFramebuffer() })), points = texture(gl.NEAREST);
    const donnees = new Float32Array(POINTS * 4); let tailleFlou = '', images = 0, dernieres = 0;
    source.parentElement.insertBefore(toile, source.nextSibling);

    function preparer(l, h) {
      const w = Math.max(1, Math.ceil(l / FLOU)), k = Math.max(1, Math.ceil(h / FLOU)), cle = w + 'x' + k;
      if (cle !== tailleFlou) {
        tailleFlou = cle;
        for (const b of tampons) {
          gl.bindTexture(gl.TEXTURE_2D, b.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, k, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.t, 0);
        }
      }
      gl.useProgram(flouter.q); gl.uniform1i(flouter.u.uImage, 0); gl.activeTexture(gl.TEXTURE0); gl.disable(gl.BLEND); gl.viewport(0, 0, w, k);
      let entree = image;
      for (const [vers, dx, dy] of [[0, 1, 0], [1, 0, 1], [0, 2.1, 0], [1, 0, 2.1]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, tampons[vers].f); gl.bindTexture(gl.TEXTURE_2D, entree);
        gl.uniform2f(flouter.u.uPas, dx / w, dy / k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); entree = tampons[vers].t;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    const zones = suivi();
    function dessiner(elements, vue, etat) {
      if (gl.isContextLost()) return false;
      // Pendant qu'un écran s'anime, le verre se dessine aux trois quarts de la définition ; l'image immobile reprend la pleine.
      const ratio = Math.max(1, Math.min(2, (globalThis.devicePixelRatio || 1)) * (etat.rapide ? .75 : 1)), l = Math.max(1, Math.round(vue.width * ratio)), h = Math.max(1, Math.round(vue.height * ratio));
      if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; }
      // En survol, le décor reste identique : conserver sa texture et ses
      // quatre passes de flou. La rotation de l'île passe sous ce verre.
      if (!etat.fondConserve) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, image); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        preparer(l, h);
      }
      const echelle = etat.echelle * ratio, pieces = composer(elements, etat.echelle, etat), u = verre.u;
      const zone = zones.zoneModifiee(pieces, vue, ratio, echelle, etat.fondConserve, l, h);
      if (zone) {
        const [g, haut, d, bas] = zone;
        if (d <= g || bas <= haut) return true;
        gl.enable(gl.SCISSOR_TEST); gl.scissor(g, h - bas, d - g, bas - haut);
      }
      gl.viewport(0, 0, l, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(verre.q); gl.uniform1i(u.uScene, 0); gl.uniform1i(u.uFlou, 1); gl.uniform1i(u.uContour, 2);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tampons[1].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, image);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, points);
      gl.uniform2f(u.uEcran, l, h); gl.uniform1f(u.uEchelle, echelle); gl.uniform3fv(u.uFiltre, etat.filtre);
      const { fenetres, tailles, bords } = ouvertures(etat, vue, ratio);
      gl.uniform1i(u.uFenetres, fenetres.length); gl.uniform1iv(u.uTailleFenetre, tailles); gl.uniform2fv(u.uFenetre, bords);
      for (const piece of pieces) {
        const limites = empreinte(piece, vue, ratio, echelle, zone, l, h, donnees);
        if (!limites) continue;
        const { n, x0, y0, x1, y1 } = limites;
        gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, POINTS, 1, 0, gl.RGBA, gl.FLOAT, donnees);
        gl.uniform1i(u.uNombre, n); gl.uniform1i(u.uGenre, piece.genre); gl.uniform4f(u.uCadre, x0, y0, x1 - x0, y1 - y0);
        gl.uniform1f(u.uTranche, piece.tranche); gl.uniform1f(u.uTrancheDroite, piece.trancheDroite); gl.uniform1f(u.uSurvol, piece.survol || 0); gl.uniform1f(u.uEteint, piece.eteint || 0); gl.uniform1f(u.uOmbre, piece.ombre || 0);
        const feux = piece.feux || []; gl.uniform4fv(u.uTon, [piece.ton?.[0] ?? (piece.genre === GENRES.rail ? 0 : .64), piece.ton?.[1] ?? 1, piece.ton?.[2] ?? 1, piece.ton?.[3] ?? 1]); gl.uniform1i(u.uNbFeux, Math.min(FEUX, feux.length));
        if (feux.length) { const v = new Float32Array(FEUX * 4); feux.slice(0, FEUX).forEach((q, i) => v.set([(q[0] - vue.x) * ratio, (q[1] - vue.y) * ratio, q[2] * ratio, q[3]], i * 4)); gl.uniform4fv(u.uFeux, v); }
        const s = piece.separateurs || []; gl.uniform1i(u.uNbSeparateurs, Math.min(SEPARATEURS, s.length));
        if (s.length) { const v = new Float32Array(SEPARATEURS * 4); s.slice(0, SEPARATEURS).forEach((q, i) => v.set([(q[0] - vue.x) * ratio, (q[1] - vue.y) * ratio, (q[2] - vue.x) * ratio, (q[3] - vue.y) * ratio], i * 4)); gl.uniform4fv(u.uSeparateurs, v); }
        const passe = (k, marge) => { gl.uniform1i(u.uPasse, k); gl.uniform4f(u.uBoite, Math.max(0, x0 - marge), Math.max(0, y0 - marge), Math.min(l, x1 + marge), Math.min(h, y1 + marge)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
        if (piece.ombre) passe(0, piece.ombre * 2.2 * echelle);
        if (piece.lueur) passe(1, 46 * echelle);
        passe(2, 1);
      }
      if (zone) gl.disable(gl.SCISSOR_TEST);
      images++; dernieres = pieces.length;
      return true;
    }
    return { toile, dessiner, effacer() { zones.oublier(); if (!gl.isContextLost()) { gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } },
      detruire() { toile.remove?.(); gl.getExtension('WEBGL_lose_context')?.loseContext(); }, stats: () => ({ images, pieces: dernieres, erreur: gl.getError() }) };
  }
  B.ferroviewVerre = { creer, composer, arrondir, biais, normales, GENRES, POINTS, SEPARATEURS, FENETRES, POINTS_FENETRE, FLOU, FEUX };
})(globalThis.BITUME = globalThis.BITUME || {});
