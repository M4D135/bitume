/* BITUME — gants, contours relevés sur 05-pause.png (1672 × 941). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/gants.js', import.meta.url), 'utf8');
const interdit = () => { throw new Error('Dépendance interdite dans le générateur pur'); };
function charger() {
  const contexte = vm.createContext({ Math: Object.assign(Object.create(Math), { random: interdit }) });
  for (const nom of ['document', 'window', 'fetch', 'XMLHttpRequest', 'Image', 'WebSocket', 'Date'])
    Object.defineProperty(contexte, nom, { get: interdit });
  vm.runInContext(source, contexte, { filename: 'src/poste/gants.js', timeout: 5000 });
  assert.equal(typeof contexte.BITUME?.poste?.gants?.creer, 'function');
  return contexte.BITUME.poste.gants.creer;
}
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const creer = charger(), pieces = creer();
assert.ok(Array.isArray(pieces) && pieces.length > 0);
assert.equal(empreinte(pieces), empreinte(creer({})), 'déterminisme dans une instance');
assert.equal(empreinte(pieces), empreinte(charger()()), 'déterminisme sans cache préalable');
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = a => a.map(v => v / Math.hypot(...a));
const noms = new Set(), groupes = new Set(), cuirs = new Set(), volumes = new Map();
const corps = nom => nom.match(/^gant-[gd]-(dos|index|majeur|annulaire|auriculaire|pouce|manche)-[^-]+$/)?.[1];
let triangles = 0;
for (const piece of pieces) {
  const label = `${piece.groupe}/${piece.nom}`, partie = corps(piece.nom);
  assert.ok(typeof piece.nom === 'string' && !noms.has(piece.nom), `nom : ${label}`); noms.add(piece.nom);
  assert.ok(['main-g', 'main-d'].includes(piece.groupe), label); groupes.add(piece.groupe);
  assert.ok(Number.isFinite(piece.mat), `matière : ${label}`);
  assert.equal(piece.couleur.length, 3, label);
  assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `couleur : ${label}`);
  if (piece.nom.endsWith('-cuir')) cuirs.add(piece.couleur.join(','));
  assert.ok(!partie || !/-(frotte|patine|usure)$/.test(piece.nom), `tache de couleur sur la peau : ${label}`);
  assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, label);
  triangles += piece.tri.length;
  for (const tri of piece.tri) {
    assert.equal(tri.length, 6, label);
    for (const v of tri) {
      assert.equal(v.length, 3, label);
      assert.ok(v.every(Number.isFinite), `NaN/Infini : ${label}`);
    }
    const n = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])), aire2 = Math.hypot(...n);
    assert.ok(aire2 > 1e-14, `face dégénérée : ${label}`);
    for (const normale of tri.slice(3)) {
      assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6, `normale non unitaire : ${label}`);
      assert.ok(dot(n, normale) / aire2 > 0, `normale opposée au triangle : ${label}`);
    }
    if (partie) {
      const cle = `${piece.groupe}/${partie}`;
      volumes.set(cle, (volumes.get(cle) || 0) + dot(tri[0], cross(tri[1], tri[2])) / 6);
    }
  }
}
assert.equal(groupes.size, 2);
assert.equal(cuirs.size, 1, 'une seule teinte de cuir pour les deux mains');
for (const [partie, volume] of volumes) assert.ok(volume > 0, `enroulement extérieur : ${partie}`);

const oeil = [-.61, .779, 0], p = .02245, c = Math.cos(p), s = Math.sin(p);
function projeter(q) {
  const X = q[0] + .61, Y = q[1] - .779, d = X*c + Y*s;
  assert.ok(d > 0, 'géométrie devant la caméra');
  return [840 + 1314*q[2]/d, 470.5 - 1314*(-X*s + Y*c)/d];
}
function rayon(pixel) {
  const u = (470.5 - pixel[1]) / 1314;
  return [c-u*s, s+u*c, (pixel[0]-840)/1314];
}
// Un fil ou un empiècement ajouté devant le gant ne peut servir de repère.
// La silhouette est celle des volumes de peau ; toutes leurs faces participent
// aux occultations, y compris les faces d'une autre phalange.
const faces = pieces.filter(q => corps(q.nom)).flatMap(q => q.tri.map(t => {
  const uv = t.slice(0, 3).map(projeter);
  return { groupe:q.groupe, partie:corps(q.nom), a:t[0], e1:sub(t[1],t[0]), e2:sub(t[2],t[0]), uv,
    minX:Math.min(...uv.map(v=>v[0])), maxX:Math.max(...uv.map(v=>v[0])),
    minY:Math.min(...uv.map(v=>v[1])), maxY:Math.max(...uv.map(v=>v[1])) };
}));
// Möller–Trumbore sur les triangles produits, avec tolérance aux arêtes communes.
function premierImpact(pixel, direction) {
  let proche = null, profondeur = Infinity;
  for (const f of faces) {
    if (pixel[0]<f.minX-1e-7 || pixel[0]>f.maxX+1e-7 || pixel[1]<f.minY-1e-7 || pixel[1]>f.maxY+1e-7) continue;
    const h=cross(direction,f.e2), det=dot(f.e1,h);
    if (Math.abs(det)<1e-15) continue;
    const v=sub(oeil,f.a), u=dot(v,h)/det;
    if (u < -1e-7 || u > 1+1e-7) continue;
    const k=cross(v,f.e1), w=dot(direction,k)/det;
    if (w < -1e-7 || u+w > 1+1e-7) continue;
    const d=dot(f.e2,k)/det;
    if (d>0 && d<profondeur) { profondeur=d; proche=f; }
  }
  return proche && { ...proche, profondeur };
}
// Distance signée exacte au tore de la jante. Le parcours du rayon est borné
// par sa sphère englobante ; le seuil correspond à moins de 0,01 pixel.
const O = [.308,.513,0], N = unit([-.9605,.2783,0]), R = .126, r = .0149;
// Vérifier l'intérieur des faces aussi : deux sommets dégagés de côtés
// opposés du boudin peuvent former une arête qui traverse sa matière.
let jeuMinimal=Infinity;
for (const piece of pieces) for (const t of piece.tri) {
  for (let i=0;i<=6;i++) for (let j=0;j<=6-i;j++) {
    const q=[0,1,2].map(k=>(t[0][k]*i+t[1][k]*j+t[2][k]*(6-i-j))/6-O[k]);
    const a=dot(q,N), radial=Math.sqrt(Math.max(0,dot(q,q)-a*a));
    jeuMinimal=Math.min(jeuMinimal,Math.hypot(a,radial-R)-r);
  }
}
assert.ok(jeuMinimal>=0, `pénétration de la jante entre sommets : ${(-jeuMinimal*1000).toFixed(4)} mm`);
function janteDevant(direction, profondeur) {
  const longueur=Math.hypot(...direction), D=direction.map(v=>v/longueur), q=sub(oeil,O);
  const b=dot(q,D), disc=b*b-dot(q,q)+(R+r)**2;
  if (disc<0) return false;
  let t=Math.max(0,-b-Math.sqrt(disc));
  const fin=Math.min(-b+Math.sqrt(disc), profondeur*longueur-2e-6);
  for (let i=0; i<256 && t<fin; i++) {
    const v=q.map((x,k)=>x+t*D[k]), a=dot(v,N);
    const distance=Math.hypot(a,Math.sqrt(Math.max(0,dot(v,v)-a*a))-R)-r;
    if (distance<2e-6) return true;
    t+=Math.max(distance*.9,1e-6);
  }
  return false;
}
// Chaque cible provient du contour de 05-pause.png agrandi ×6, vérifié sur
// la transition du pixel original (~1 px d'incertitude), jamais du modèle.
// [nom, groupe, partie, axe fixe, extrême sur l'autre axe, x, y].
// La référence est asymétrique : aucun miroir des cibles n'est utilisé.
const cibles = [
  ['g-index-haut','main-g','index','x','min',640,786.5],
  ['g-index-exterieur','main-g','main','y','min',618,800],
  ['g-dos-exterieur','main-g','main','y','min',586.7,840],
  ['g-carpe-exterieur','main-g','main','y','min',575.4,880],
  ['g-poignet-exterieur','main-g','main','y','min',564.5,920],
  ['g-poignet-interieur','main-g','main','y','max',674.4,920],
  ['g-carpe-interieur','main-g','main','y','max',688,880],
  ['g-pouce-dessous','main-g','main','y','max',699.8,850],
  ['g-pouce-bout','main-g','main','y','max',719.3,830],
  ['g-pouce-dessus','main-g','pouce','x','min',695,805.8],
  ['d-index-haut','main-d','index','x','min',1030,800.8],
  ['d-index-exterieur','main-d','main','y','max',1051.7,810],
  ['d-dos-exterieur','main-d','main','y','max',1080.7,840],
  ['d-carpe-exterieur','main-d','main','y','max',1094.4,880],
  ['d-poignet-exterieur','main-d','main','y','max',1099.2,920],
  ['d-poignet-interieur','main-d','main','y','min',997,920],
  ['d-carpe-interieur','main-d','main','y','min',984,880],
  ['d-pouce-dessous','main-d','main','y','min',972.8,850],
  ['d-pouce-bout','main-d','main','y','min',958.5,830],
  ['d-pouce-dessus','main-d','pouce','x','min',979,808.6]
];
function mesurer([nom,groupe,partie,axe,extreme,x,y]) {
  const fixe=axe==='x'?0:1, mobile=1-fixe, cible=[x,y], valeur=cible[fixe], candidats=[];
  for (const f of faces) {
    if (f.groupe!==groupe || (partie!=='main' && f.partie!==partie)) continue;
    for (let i=0; i<3; i++) {
      const a=f.uv[i], b=f.uv[(i+1)%3];
      if (a[fixe]===b[fixe] || valeur<Math.min(a[fixe],b[fixe]) || valeur>Math.max(a[fixe],b[fixe])) continue;
      candidats.push(a[mobile]+(b[mobile]-a[mobile])*(valeur-a[fixe])/(b[fixe]-a[fixe]));
    }
  }
  candidats.sort((a,b)=>extreme==='min'?a-b:b-a);
  for (const candidat of candidats) {
    const pixel=fixe===0?[valeur,candidat]:[candidat,valeur], direction=rayon(pixel);
    const visible=premierImpact(pixel,direction);
    if (!visible || visible.groupe!==groupe || (partie!=='main' && visible.partie!==partie)) continue;
    if (janteDevant(direction,visible.profondeur)) continue;
    return { nom, pixel:pixel.map(v=>+v.toFixed(3)), cible, ecart:Math.abs(candidat-cible[mobile]) };
  }
  return { nom, pixel:null, cible, ecart:Infinity };
}
const mesures=cibles.map(mesurer);
console.log(`Repères de contour visibles (px) : ${JSON.stringify(mesures)} ; triangles : ${triangles}.`);
assert.ok(triangles<=26000, `${triangles} triangles pour un budget de 26000`);
for (const m of mesures) assert.ok(m.ecart<=3, `${m.nom} : écart ${m.ecart.toFixed(3)} px > 3 px`);
const ecartMax=Math.max(...mesures.map(m=>m.ecart));
const ecartRms=Math.sqrt(mesures.reduce((s,m)=>s+m.ecart*m.ecart,0)/mesures.length);
console.log(`poste-gants : ${pieces.length} pièces, ${triangles}/26000 triangles ; 20 repères ≤3 px (max ${ecartMax.toFixed(3)}, RMS ${ecartRms.toFixed(3)}) ; jeu jante ${(jeuMinimal*1000).toFixed(3)} mm ; pureté, déterminisme, NaN, normales et enroulement conformes.`);
