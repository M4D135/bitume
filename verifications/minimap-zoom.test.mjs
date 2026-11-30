// Minimap façon télé (0.2.359) : carte entière des circuits fermés, vue de zone défilante des parcours ouverts, de la
// Route sans fin et des tracés trop grands. Le test exerce les vraies fonctions de jeu.js avec un canvas 2D simulé ;
// il ne qualifie pas la mise en page réelle, seulement le choix du mode, le suivi s, le défilement, les repères utiles,
// l'absence de noms et l'indépendance des affichages.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../src/circuit.js';
import '../src/rallye.js';
import '../src/virages.js';
import '../src/conduite.js';
import '../src/degats.js';
import '../src/contacts.js';
import '../src/course.js';

const B = globalThis.BITUME;
const source = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
function extrait(debut, fin) {
  const a = source.indexOf(debut), b = source.indexOf(fin, a);
  assert.ok(a >= 0 && b > a, 'bloc de production disponible : ' + debut);
  return source.slice(a, b);
}
const code = extrait('const couleursCss = new WeakMap();', 'const aDeux =');
const charger = new Function('B', 'clamp', `"use strict"; ${code};
  return { dessinerCarte, dessinerCarteZoom, dessinerCarteEntiere, modeCarte, cadrageCarte, taillesCarte };`);
const carte = charger(B, (v, a, b) => Math.max(a, Math.min(b, v)));
const { dessinerCarte, dessinerCarteZoom, dessinerCarteEntiere, modeCarte, cadrageCarte } = carte;

function contexte(largeur = 220) {
  const ctx = {
    appels: [], chemins: [], courant: null, lineWidth: 1, font: '', textAlign: '', textBaseline: '',
    strokeStyle: '', fillStyle: '', globalCompositeOperation: 'source-over', lineJoin: '', lineCap: '',
    clearRect(...a) { this.appels.push(['clearRect', ...a]); },
    beginPath() { this.courant = []; this.chemins.push(this.courant); },
    moveTo(x, y) { this.courant.push(['moveTo', x, y]); },
    lineTo(x, y) { this.courant.push(['lineTo', x, y]); },
    arc(x, y, r) { this.appels.push(['arc', x, y, r]); },
    closePath() {},
    fill() { this.appels.push(['fill', this.fillStyle]); },
    fillRect(...a) { this.appels.push(['fillRect', this.fillStyle, ...a]); },
    fillText(t, x, y) { this.appels.push(['fillText', t, x, y, this.font]); },
    strokeText(t, x, y) { this.appels.push(['strokeText', t, x, y]); },
    measureText(t) { return { width: t.length * 4.2 }; },
    stroke() { this.appels.push(['stroke', this.strokeStyle, this.lineWidth, this.globalCompositeOperation, this.chemins.length - 1]); },
    drawImage() { this.appels.push(['drawImage']); },
    save() {}, restore() {}, translate() {}, rotate() {},
  };
  return { width: largeur, height: largeur, ctx, getContext: () => ctx };
}
function hud(largeur) { const carte = contexte(largeur); return { h: { carte }, carte }; }
function course(humains = 1, rivaux = 1) {
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const co = B.course.creer(c, {
    graine: 2048, rivaux,
    humains: { noms: Array.from({ length: humains }, (_, k) => 'J' + (k + 1)), locaux: Array.from({ length: humains }, (_, k) => k), hote: true, enLigne: false }
  });
  return { c, co, j: co.voitures[0], rival: co.voitures[humains] };
}
function placer(v, s, progression = s) {
  v.etat.s = s; v.etat.v = 40; v.progression = progression;
}
// distance d'un point à la ligne brisée d'un chemin enregistré
function distanceChemin(chemin, X, Y) {
  let d = Infinity;
  for (let i = 1; i < chemin.length; i++) {
    const [, x0, y0] = chemin[i - 1], [, x1, y1] = chemin[i];
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((X - x0) * dx + (Y - y0) * dy) / l2)) : 0;
    d = Math.min(d, Math.hypot(x0 + t * dx - X, y0 + t * dy - Y));
  }
  return d;
}

let controles = 0;
const verifier = async (nom, fn) => { await fn(); controles++; };

await verifier('circuit fermé : carte entière ; parcours ouvert, Route sans fin et tracé démesuré : vue de zone', () => {
  const { c, co } = course();
  assert.equal(modeCarte(c, co), 'entiere', 'un circuit fermé de 4,2 km se lit en entier');
  assert.equal(modeCarte({ ...c, ouvert: true }, co), 'zone', 'un parcours ouvert passe en vue de zone');
  assert.equal(modeCarte(c, { ...co, mode: 'sans-fin' }), 'zone', 'la Route sans fin passe en vue de zone');
  assert.equal(modeCarte({ ...c, sansFinFenetre: { sOrigine: 0 } }, co), 'zone', 'une fenêtre de Route sans fin aussi');
  const geant = { ...c, x: Float64Array.from(c.x, v => v * 12), z: Float64Array.from(c.z, v => v * 12) };
  assert.ok(cadrageCarte(geant, 220, 220).e < .05, 'le tracé agrandi tombe sous 0,05 px/m');
  assert.equal(modeCarte(geant, co), 'zone', 'un circuit fermé trop grand pour la case passe en vue de zone');
});

await verifier('carte entière : tube télé évidé, pastilles sur le tracé, pilote cerclé, aucun nom', () => {
  const { c, co, j, rival } = course();
  placer(j, 900, 900); placer(rival, 2600, 2600);
  const x = hud();
  dessinerCarte(x, { retardImage: 0 }, co, j, false);
  assert.equal(x.modeVue, 'entiere');
  const { appels, chemins } = x.carte.ctx;
  const trace = chemins[0];
  assert.ok(trace.length > 400, 'le tour entier est tracé finement (' + trace.length + ' points)');
  const traits = appels.filter(a => a[0] === 'stroke' && a[4] === 0);
  assert.deepEqual(traits.map(a => a[3]), ['source-over', 'source-over', 'destination-out', 'source-over'], 'halo, bord blanc, âme évidée puis voilée');
  assert.ok(traits[0][2] > traits[1][2] && traits[1][2] > traits[2][2], 'halo plus large que le blanc, plus large que l\'âme');
  for (const [, X, Y] of appels.filter(a => a[0] === 'arc' && a[3] < 6))
    assert.ok(distanceChemin(trace, X, Y) < 1.5, 'chaque pastille est posée sur le tube');
  const rayons = appels.filter(a => a[0] === 'arc').map(a => +a[3].toFixed(2));
  assert.ok(rayons.includes(3.4), 'le rival est une pastille de 3,4 px');
  assert.ok(rayons.includes(4.6) && rayons.includes(6.3), 'le pilote est plus gros et cerclé');
  const textes = appels.filter(a => a[0] === 'fillText').map(a => a[1]);
  for (const v of co.voitures) assert.ok(!textes.includes(v.nom) && !textes.some(t => /^J\d$/.test(t)), 'aucun nom de pilote sur la carte');
  assert.equal(textes[0], '1', 'le premier virage porte son seul numéro (David : « ecris pas virage, juste les numeros mm le 1 »)');
  assert.ok(textes.every(t => /^\d+$/.test(t)), 'rien que des numéros');
  const virages = B.virages.planifier(c);
  assert.ok(textes.length >= Math.min(4, virages.length), textes.length + ' numéros posés sur ' + virages.length + ' virages');
});

await verifier('la carte affiche les branches et les voitures à leur position monde sur le chemin', () => {
  const {co,c,j} = course();
  const chemin = B.rallye.installer(c).chemins[0], q = chemin.trace[Math.floor(chemin.trace.length / 2)];
  placer(j,q.s,q.s);
  j.etat._physx = {x:q.x,z:q.z,rallye:{chemin}};
  const x = hud(220);
  dessinerCarteEntiere(x,{},co,j,false);
  const f = cadrageCarte(c,220,220), X = f.ox+q.x*f.e, Y = f.oz+q.z*f.e;
  const {appels, chemins} = x.carte.ctx;
  const traits = appels.filter(a=>a[0]==='stroke' && a[1]==='#cf9565');
  assert.equal(traits.length,c.rallye.chemins.length);
  assert(traits.some(t=>distanceChemin(chemins[t[4]],X,Y)<1e-6),'la voie passe au point monde');
  assert(appels.some(a=>a[0]==='arc' && a[3]===4.6 && Math.hypot(a[1]-X,a[2]-Y)<1e-6),'pilote sur la terre');
  const z = hud(220);
  dessinerCarteZoom(z,{},co,j,false);
  assert(z.carte.ctx.appels.some(a=>a[0]==='arc' && a[3]===4.6 && Math.hypot(a[1]-110,a[2]-220*.64)<1e-5),'la caméra de carte suit la branche');
});

await verifier('carte entière : chaque numéro de virage est hors du tube et dans la case', () => {
  const { co, j } = course();
  placer(j, 100, 100);
  for (const largeur of [220, 320, 440]) {
    const x = hud(largeur);
    dessinerCarte(x, { retardImage: 0 }, co, j, false);
    const { appels, chemins } = x.carte.ctx, u = largeur / 220;
    for (const [, t, X, Y] of appels.filter(a => a[0] === 'fillText')) {
      assert.ok(distanceChemin(chemins[0], X, Y) > 4.25 * u, t + ' (' + largeur + ' px) ne recouvre pas le tracé');
      assert.ok(X > 0 && X < largeur && Y > 0 && Y < largeur, t + ' reste dans la case');
    }
  }
});

await verifier('carte entière : le fond est le même d\'une image à l\'autre, seules les pastilles bougent', () => {
  const { co, j, rival } = course();
  placer(j, 500, 500); placer(rival, 700, 700);
  const x = hud();
  dessinerCarte(x, { retardImage: 0 }, co, j, false);
  const fond = x.fond, premier = x.carte.ctx.chemins[0].slice();
  placer(rival, 1400, 1400);
  x.carte.ctx.chemins.length = 0; x.carte.ctx.appels.length = 0;
  dessinerCarte(x, { retardImage: 0 }, co, j, false);
  assert.strictEqual(x.fond, fond, 'le cadrage est retenu par l\'affichage');
  assert.deepEqual(x.carte.ctx.chemins[0], premier, 'même tracé');
});

await verifier('case carte à trois : tous les pilotes humains sont cerclés, le leader IA reste une pastille', () => {
  const { co, j, rival } = course(3, 3);
  assert.ok(rival && !rival.humain, 'un leader IA en plus des trois pilotes');
  placer(co.voitures[0], 400, 400); placer(co.voitures[1], 800, 800); placer(co.voitures[2], 1200, 1200); placer(rival, 1600, 1600);
  const x = hud(440);
  dessinerCarte(x, { retardImage: 0 }, co, rival, true);
  const rayons = x.carte.ctx.appels.filter(a => a[0] === 'arc').map(a => +a[3].toFixed(2));
  assert.equal(rayons.filter(r => r === 9.2).length, 3, 'trois pilotes cerclés (4,6 px × 2)');
  assert.equal(rayons.filter(r => r === 6.8).length, co.voitures.length - 3, 'les autres voitures, dont le leader IA');
  assert.ok(j.humain, 'le pilote 1 est humain');
});

await verifier('vue de zone : le pilote reste ancré et le tracé défile avec sa progression', () => {
  const { co, j } = course();
  placer(j, 100, 100);
  const x = hud();
  dessinerCarteZoom(x, { retardImage: 0 }, co, j, false);
  assert.equal(x.planProg, 100);
  assert.ok(x.carte.ctx.appels.some(a => a[0] === 'clearRect'), 'la toile est effacée');
  const trace = x.carte.ctx.chemins[0];
  assert.ok(trace && trace.length > 12, 'le tracé local est dessiné avec assez de points');
  const pilote = x.carte.ctx.appels.filter(a => a[0] === 'arc' && Math.abs(a[3] - 4.6) < 1e-9);
  assert.equal(pilote.length, 1, 'une seule pastille de pilote');
  assert.ok(Math.abs(pilote[0][1] - 110) < 1e-9 && Math.abs(pilote[0][2] - 220 * .64) < 1e-9, 'la pastille du pilote est ancrée dans sa zone stable');

  placer(j, 1000, 1000);
  for (let i = 0; i < 20; i++) dessinerCarteZoom(x, { retardImage: 0 }, co, j, false);
  assert.ok(Math.abs(x.planProg - 1000) < 1, 'le centre suit la progression continue');
});

await verifier('vue de zone : la portée devant grandit avec la vitesse pour voir venir les virages', () => {
  const { co, j } = course();
  const longueurDevant = v => {
    placer(j, 1000, 1000); j.etat.v = v;
    const x = hud();
    dessinerCarteZoom(x, { retardImage: 0 }, co, j, false);
    const trace = x.carte.ctx.chemins[0];
    let l = 0;
    for (let i = 1; i < trace.length; i++) l += Math.hypot(trace[i][1] - trace[i - 1][1], trace[i][2] - trace[i - 1][2]);
    return { points: trace.length, ecran: l };
  };
  const lent = longueurDevant(0), vite = longueurDevant(80);
  assert.ok(lent.points > 12 && vite.points > 12);
  assert.ok(lent.ecran > 100 && vite.ecran > 100, 'le tracé occupe la case à toute vitesse');
});

await verifier('vue de zone : un rival proche est attaché à son abscisse curviligne, sans nom', () => {
  const { co, j, rival } = course();
  placer(j, 1000, 1000);
  placer(rival, 1020, 1020);
  const x = hud();
  dessinerCarteZoom(x, { retardImage: 0 }, co, j, false);
  const arcs = x.carte.ctx.appels.filter(a => a[0] === 'arc');
  assert.ok(arcs.some(a => Math.abs(a[3] - 3.4) < 1e-6), 'la pastille du rival a la taille attendue');
  const textes = x.carte.ctx.appels.filter(a => a[0] === 'fillText').map(a => a[1]);
  assert.ok(!textes.includes(rival.nom), 'pas de nom sur la pastille');
});

await verifier('vue de zone : les virages serrés et les épingles teintent l\'âme du tube', () => {
  const { c, co, j } = course();
  const v = B.virages.planifier(c).find(v => v.difficulte >= 2 && v.debut > 200);
  assert.ok(v, 'le circuit de test a un virage serré');
  placer(j, v.debut - 120, v.debut - 120);
  const x = hud();
  dessinerCarteZoom(x, { retardImage: 0 }, co, j, false);
  const teinte = v.difficulte >= 3 ? '#e0301e' : '#eab261';
  assert.ok(x.carte.ctx.appels.some(a => a[0] === 'stroke' && a[1] === teinte), 'le virage à venir est teinté (' + v.libelle + ')');
});

await verifier('vue de zone : stands, départ et arrivée apparaissent comme repères utiles', () => {
  const { c, co, j } = course();
  assert.ok(c.stands, 'le circuit de test possède des stands');
  placer(j, Math.max(0, c.stands.sBox - 80), Math.max(0, c.stands.sBox - 80));
  const x = hud();
  dessinerCarteZoom(x, { retardImage: 0 }, co, j, false);
  assert.ok(x.carte.ctx.appels.some(a => a[0] === 'fillText' && a[1] === 'P'), 'le stand est marqué P');
  const ouvert = { ...c, ouvert: true, arrivee: c.longueur - 50 };
  const coOuvert = { ...co, c: ouvert };
  placer(j, ouvert.arrivee - 100, ouvert.arrivee - 100);
  const y = hud();
  dessinerCarteZoom(y, { retardImage: 0 }, coOuvert, j, false);
  assert.ok(y.carte.ctx.appels.filter(a => a[0] === 'fillRect').length >= 12, 'l\'arrivée d\'un parcours ouvert est un damier');
});

await verifier('chaque affichage garde son propre état de défilement', () => {
  const { co, j } = course(2);
  const a = hud(), b = hud();
  placer(j, 500, 500);
  dessinerCarteZoom(a, { retardImage: 0 }, co, j, false);
  placer(j, 1500, 1500);
  dessinerCarteZoom(b, { retardImage: 0 }, co, j, false);
  assert.equal(a.planProg, 500);
  assert.equal(b.planProg, 1500);
});

await verifier('le passage par la ligne d\'un circuit fermé ne casse pas le suivi', () => {
  const { c, co, j } = course();
  placer(j, c.longueur - 10, c.longueur - 10);
  const x = hud();
  dessinerCarteZoom(x, { retardImage: 0 }, co, j, false);
  placer(j, 10, c.longueur + 10);
  for (let i = 0; i < 20; i++) dessinerCarteZoom(x, { retardImage: 0 }, co, j, false);
  assert.ok(Math.abs(x.planProg - (c.longueur + 10)) < 1, 'la progression continue suit le tour bouclé');
});

await verifier('la toile prend la taille relevée par le ResizeObserver, épaisseurs à l\'échelle', () => {
  const { co, j } = course();
  placer(j, 300, 300);
  const x = hud();
  carte.taillesCarte.set(x.carte, { cote: 320, densite: 2 });
  dessinerCarte(x, { retardImage: 0 }, co, j, false);
  assert.equal(x.carte.width, 320); assert.equal(x.carte.height, 320);
  const halo = x.carte.ctx.appels.find(a => a[0] === 'stroke');
  assert.ok(Math.abs(halo[2] - 8.5 * 320 / 220) < 1e-9, 'le halo suit la taille de la toile');
  const police = x.carte.ctx.appels.find(a => a[0] === 'fillText')[4];
  assert.match(police, /^700 14\.0px /, 'au moins 7 px affichés pour les numéros (densité 2)');
});

console.log(`${controles} contrôles minimap façon télé réussis (canvas simulé, mise en page non qualifiée).`);
