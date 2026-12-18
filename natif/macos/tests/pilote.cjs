'use strict';
const assert = require('node:assert/strict');

// Coordonnées mesurées en mm sur le modèle de référence, dans le repère du joueur.
// Pour chaque pièce rigide : nombre de triangles, bornes X/Y/Z, moyenne des sommets.
// Le test ne connaît ni le décalage appliqué par l'export ni le calcul de la nuque.
const tete = {
  casque:   [996,364.16,668.59, 638,938, -138.29,138.29,492.04,774.65,0],
  bande:    [144,368.92,638.96, 653,854, -133.01,133.01,504.28,746.70,0],
  joint:    [176,421.81,668.59, 623,824, -129.95,129.95,554.43,714.87,0],
  attaches: [128,543.79,570.68, 769.68,793.82, -132.34,132.34,558.24,781.24,0],
  visage:  [1339,463.66,596.01, 678.5,905, -111,111,514.58,777.41,.01],
  visiere:   [48,566.36,638.09, 742,816, -119.45,119.45,611.56,780.30,.02]
};
const axes = [0,1,2];
const sub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const croix = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
// Axes séparateurs des triangles. Les normales aux arêtes dans chaque plan
// départagent aussi deux faces coplanaires dont les boîtes se chevauchent.
function intersection(a,b) {
  function separe(n) {
    const x=dot(n,a[0]), y=dot(n,a[1]), z=dot(n,a[2]);
    const u=dot(n,b[0]), v=dot(n,b[1]), w=dot(n,b[2]);
    return Math.max(x,y,z)<Math.min(u,v,w) || Math.max(u,v,w)<Math.min(x,y,z);
  }
  const aretes = t => axes.map(i=>sub(t[(i+1)%3],t[i]));
  const e=aretes(a), f=aretes(b), n=croix(e[0],e[1]), m=croix(f[0],f[1]);
  if (!dot(n,n) || !dot(m,m) || separe(n) || separe(m)) return false;
  for (const x of e) for (const y of f) if (separe(croix(x,y))) return false;
  return !e.some(x=>separe(croix(n,x))) && !f.some(y=>separe(croix(m,y)));
}

function arbre(tris) {
  const bas=axes.map(i=>Math.min(...tris.map(t=>t.bas[i])));
  const haut=axes.map(i=>Math.max(...tris.map(t=>t.haut[i])));
  if (tris.length<=12) return {bas,haut,tris};
  const k=axes.reduce((i,j)=>haut[j]-bas[j]>haut[i]-bas[i]?j:i);
  tris.sort((a,b)=>a.bas[k]+a.haut[k]-b.bas[k]-b.haut[k]);
  const m=tris.length>>1;
  return {bas,haut,g:arbre(tris.slice(0,m)),d:arbre(tris.slice(m))};
}
const proche = (a,b) => axes.every(i=>a.bas[i]<=b.haut[i] && a.haut[i]>=b.bas[i]);
function touche(t,noeud) {
  if (!proche(t,noeud)) return false;
  if (noeud.tris) return noeud.tris.some(u=>proche(t,u) && intersection(t.p,u.p));
  return touche(t,noeud.g) || touche(t,noeud.d);
}

module.exports = function verifierPilote(buffer, plages) {
  const point = i => [buffer.readFloatLE(i),buffer.readFloatLE(i+4),buffer.readFloatLE(i+8)];
  function* triangles({debut,fin}) {
    for (let i=debut;i<fin;i+=144) {
      const p=[point(i),point(i+48),point(i+96)];
      yield {p,bas:axes.map(k=>Math.min(p[0][k],p[1][k],p[2][k])),
               haut:axes.map(k=>Math.max(p[0][k],p[1][k],p[2][k]))};
    }
  }
  let fin=0;
  for (const p of plages) {
    assert(p.debut===fin && p.fin>fin && (p.fin-fin)%144===0, 'Plage de triangles invalide '+p.shape);
    fin=p.fin;
  }
  assert.equal(fin,buffer.length,'Maillage joueur incomplet');
  function piece(nom) {
    const lot=plages.filter(p=>p.shape==='bitume-'+nom);
    assert.equal(lot.length,1,'Pièce absente ou répétée '+nom);
    return lot[0];
  }
  function mesure(nom,x,mm,tolerance=.05) {
    assert(Math.abs(1000*x-mm)<=tolerance, nom+' attendu '+mm+' mm, obtenu '+1000*x);
  }
  const rigides=new Set(), faces=[];
  for (const [nom,[n,...ref]] of Object.entries(tete)) {
    const lot=piece('pilote-'+nom), tris=[...triangles(lot)];
    rigides.add(lot);
    assert.equal(tris.length,n,nom+' incomplet');
    const bornes=axes.flatMap(k=>[Math.min(...tris.map(t=>t.bas[k])),Math.max(...tris.map(t=>t.haut[k]))]);
    const points=tris.flatMap(t=>t.p), milieu=axes.map(k=>points.reduce((s,p)=>s+p[k],0)/points.length);
    [...bornes,...milieu].forEach((x,i)=>mesure(nom+' '+['x−','x+','y−','y+','z−','z+','x moyen','y moyen','z moyen'][i],x,ref[i]));
    if (nom==='visiere') mesure('Axe de la visière',(bornes[2]+bornes[3])/2,779);
    faces.push(...tris);
  }
  mesure('Haut de l’arceau',Math.max(...[...triangles(piece('robe-arceau'))].map(t=>t.haut[1])),1061,.5);
  for (const nom of ['cuve','robe-poste','jante','robe-appui','robe-jonc','ferroview-accueil-goutte-dedans']) piece(nom);
  const coussin=arbre([...triangles(piece('robe-appui'))]);
  assert([...triangles(piece('robe-garniture'))].some(t=>touche(t,coussin)),'Garniture décollée du coussin');
  assert([...triangles(piece('robe-poste'))].some(t=>touche(t,coussin)),'Coussin sans support');
  const cou=piece('pilote-cou-robe'), corps=piece('pilote-corps-robe'), casque=arbre(faces);
  const nuque=[...triangles(cou)], raccord=arbre(nuque);
  assert([...triangles(corps)].some(t=>touche(t,raccord)),'Cou détaché de la combinaison');
  const sommet=nuque.flatMap(t=>t.p).reduce((a,b)=>a[1]>b[1]?a:b);
  assert(sommet[1]>.74 && sommet[1]<.81 && Math.abs(sommet[2])<.044 &&
         sommet[0]>.43 && sommet[0]<.56, 'La nuque doit rejoindre l’intérieur du casque');
  // La nuque passe par l’ouverture sous le casque, sans traverser sa paroi.
  // Contrôler aussi les petites fixations et les primitives du poste.
  for (const lot of plages) {
    if (rigides.has(lot)) continue;
    for (const t of triangles(lot)) if (touche(t,casque)) assert.fail('Le casque traverse '+lot.shape);
  }
};
