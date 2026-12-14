(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Canevas 24 x 24, origine en haut à gauche, traits continus sans remplissage.
  // Un trait est une polyligne ouverte ou fermée ; les courbes sont échantillonnées
  // une seule fois au chargement. Extrémités et jonctions rondes via distance().
  const TAU = 2 * Math.PI;
  function arc(x, y, rx, ry, debut, fin, n = 24) {
    const p = [];
    for (let i = 0; i <= n; i++) {
      const a = debut + (fin - debut) * i / n;
      p.push(x + rx * Math.cos(a), y + ry * Math.sin(a));
    }
    if (Math.abs(Math.abs(fin - debut) - TAU) < 1e-8) {
      p[p.length - 2] = p[0]; p[p.length - 1] = p[1];
    }
    return p;
  }
  const rond = (x, y, r) => arc(x, y, r, r, 0, TAU, 40);
  const boite = (x, y, X, Y, r) => {
    const p = [];
    for (const [cx, cy, a] of [[X-r,y+r,-Math.PI/2],[X-r,Y-r,0],
      [x+r,Y-r,Math.PI/2],[x+r,y+r,Math.PI]]) {
      p.push(...arc(cx,cy,r,r,a,a+Math.PI/2,6));
    }
    return p.concat(p.slice(0,2));
  };
  const catalogue = Object.create(null);
  function ajouter(nom, traits) {
    const segments = [];
    for (const t of traits) {
      Object.freeze(t);
      for (let i=2;i<t.length;i+=2) segments.push(t[i-2],t[i-1],t[i],t[i+1]);
    }
    catalogue[nom] = Object.freeze({nom, traits:Object.freeze(traits),
      segments:Object.freeze(segments), nombreSegments:segments.length/4});
  }
  ajouter('fleche', [[3,12,20,12],[13,5,20,12],[20,12,13,19]]);
  ajouter('drapeau', [[5,21,5,3],[5,4,19,4,17,8,19,12,5,12],
    [10,4,10,12],[15,4,15,12],[5,8,17,8]]);
  ajouter('caution', [[12,3,21,20,3,20,12,3],[12,9,12,14],rond(12,17,.6)]);
  ajouter('essence', [boite(4,3,14,20,1),boite(6,5,12,10,.65),[3,21,15,21],
    [14,12,16,12,17,13,17,18,18,19,20,19,21,18,21,8,18,5],[19,6,19,10,21,12]]);
  const bande = [rond(12,12,9),rond(12,12,5)];
  for (let i=0;i<6;i++) {
    const a=TAU*i/6-.25,b=a+.32;
    bande.push([12+9*Math.cos(a),12+9*Math.sin(a),12+5*Math.cos(b),12+5*Math.sin(b)]);
  }
  ajouter('pneu',bande);
  ajouter('chronometre', [rond(12,13,8),[12,5,12,2],[9,2,15,2],[18,7,20,5],[12,8,12,13,15,15]]);
  ajouter('tour', [arc(12,12,8.5,8.5,.25,5.75,38),[17,3,19.5,7.7],[19.5,7.7,14,8],
    boite(8.5,10,15.5,14.5,1.8)]);
  ajouter('radio', [boite(3,10,21,21,1.5),[5,10,17,3],rond(8,15.5,2.4),
    [13.5,13,18,13],[13.5,16,18,16],[13.5,19,18,19]]);
  ajouter('volant', [rond(12,12,9),rond(12,12,2.5),[3.5,9,9.7,11],
    [20.5,9,14.3,11],[12,14.5,12,21]]);
  ajouter('frein', [rond(12,12,6.8),arc(12,12,10,10,2.3,4,16),
    arc(12,12,10,10,-.85,.85,16),[12,8.5,12,12.5],rond(12,15.5,.5)]);
  ajouter('moteur', [[3,8,7,8,9,5,15,5,17,8,20,8,20,17,16,17,14,19,7,19,5,16,3,16,3,8],
    [10,5,10,3,15,3],[3,12,1.8,12],[20,10,22,10,22,15,20,15],[8,12,11,12,12,10,14,14,16,12]]);
  ajouter('batterie', [boite(3,6,21,19,1.2),[6,6,6,3,9,3,9,6],[15,6,15,3,18,3,18,6],
    [6,12.5,10,12.5],[14,12.5,18,12.5],[16,10.5,16,14.5]]);
  ajouter('temperature', [[10,14,10,5,10.6,3.6,12,3,13.4,3.6,14,5,14,14],
    arc(12,17,4,4,-Math.PI/3,4*Math.PI/3,28),[12,8,12,17],rond(12,17,1),
    [17,6,20,6],[17,10,19,10]]);
  ajouter('phare', [[11,5,8,5,5,7,4,10,4,14,5,17,8,19,11,19,11,5],
    [14.5,7,21,5],[14.5,11,21,9],[14.5,15,21,13],[14.5,19,21,17]]);
  ajouter('pluie', [[5,13,3.8,12.3,3,11,2.8,9.5,3.3,8,4.4,6.9,6,6.4,8,6.5,9,4.6,10.6,3.5,12.5,3,14.4,3.4,16,4.6,17,6.5,19,6.4,20.7,7.3,21.5,8.7,21.7,10.2,21,11.8,19.5,12.8,18,13,5,13],
    [8,16,6,20],[13,16,11,20],[18,16,16,20]]);
  ajouter('soleil', [rond(12,12,5),[12,2,12,5],[12,19,12,22],[3.34,7,5.94,8.5],[18.06,15.5,20.66,17],
    [3.34,17,5.94,15.5],[18.06,8.5,20.66,7]]);
  ajouter('vent', [[3,8,15,8,17,7,18,5,17,3,15,3,14,4],
    [2,12,19,12,21,11,22,9,21,7,19,7],[5,16,15,16,17,17,18,19,17,21,15,21,14,20]]);
  ajouter('route', [[4,21,9,3],[20,21,15,3],[12,4,12,8],[12,11,12,15],[12,18,12,21]]);
  ajouter('carte', [[3,5,9,3,15,5,21,3,21,19,15,21,9,19,3,21,3,5],
    [9,3,9,19],[15,5,15,21],[5,14,7,11,11,13,13,9,18,10,19,7]]);
  ajouter('casque', [[4,15,4,11,5,7,8,4,12,3,16,4,19,7,21,12,21,17,17,20,7,20,4,17,4,15],
    [4,12,10,12,12,15,21,15],[12,15,10,18,7,18],[15,7,18,9]]);
  ajouter('cle', [arc(16,7,4.7,4.7,.1,4.15,32),[13.5,3,14.5,7,18,8,20.7,7.5],
    [12,9.5,3,18.5,5.5,21,14.5,12],[5,16.5,7.5,19]]);
  ajouter('son', [[3,9,7,9,12,5,12,19,7,15,3,15,3,9],
    arc(12,12,5,5,-.9,.9,16),arc(12,12,9,9,-.9,.9,24)]);
  ajouter('reglages', [[3,6,21,6],[3,12,21,12],[3,18,21,18],
    [8,3.5,8,8.5],[16,9.5,16,14.5],[10,15.5,10,20.5]]);
  ajouter('camera', [boite(3,6,21,20,1.5),[7,6,9,3,15,3,17,6],rond(12,13,4),[17.5,9,19,9]]);

  Object.freeze(catalogue);
  const noms = Object.freeze(Object.keys(catalogue));
  function obtenir(nom) { return typeof nom === 'string' ? catalogue[nom] || null : null; }
  // Ecrit les segments XYXY dans un tampon déjà réservé ; résultat = nombre de segments.
  // Aucun changement en cas de paramètres invalides ou de capacité insuffisante.
  function tracer(nom, sortie, x=0, y=0, taille=24, offset=0) {
    const p = obtenir(nom);
    if (!p || !sortie || !Number.isSafeInteger(offset) || offset<0 ||
      !Number.isFinite(taille) || taille<=0 || !Number.isFinite(x) || !Number.isFinite(y) ||
      Math.abs(x)+taille>1e30 || Math.abs(y)+taille>1e30 ||
      !(Array.isArray(sortie) || (ArrayBuffer.isView(sortie) &&
        (Object.prototype.toString.call(sortie)==='[object Float32Array]' ||
         Object.prototype.toString.call(sortie)==='[object Float64Array]'))) ||
      offset+p.segments.length>sortie.length) return 0;
    const s = taille/24, a=p.segments;
    for (let i=0;i<a.length;i+=4) {
      sortie[offset+i]=x+a[i]*s; sortie[offset+i+1]=y+a[i+1]*s;
      sortie[offset+i+2]=x+a[i+2]*s; sortie[offset+i+3]=y+a[i+3]*s;
    }
    return p.nombreSegments;
  }
  // Distance au trait en unités du canevas, bornée à 24. Pas de vecteur temporaire.
  function distance(nom,x,y) {
    const p=obtenir(nom);
    if (!p || !Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x)>48 || Math.abs(y)>48) return 24;
    let meilleur=576;
    const a=p.segments;
    for (let i=0;i<a.length;i+=4) {
      const dx=a[i+2]-a[i],dy=a[i+3]-a[i+1],px=x-a[i],py=y-a[i+1];
      const l=dx*dx+dy*dy;
      const t=l>0 ? Math.max(0,Math.min(1,(px*dx+py*dy)/l)) : 0;
      const ex=px-t*dx,ey=py-t*dy,d=ex*ex+ey*ey;
      if(d<meilleur) meilleur=d;
    }
    return Math.sqrt(meilleur);
  }
  function couverture(nom,x,y,epaisseur=1.5,adouci=.65) {
    if (!obtenir(nom) || !Number.isFinite(x) || !Number.isFinite(y) ||
        !Number.isFinite(epaisseur) || epaisseur<=0 || !Number.isFinite(adouci) || adouci<0 || epaisseur>8) return 0;
    const d=distance(nom,x,y)-epaisseur/2;
    if(adouci===0) return d<=0 ? 1:0;
    const t=Math.max(0,Math.min(1,.5-d/Math.min(2,adouci)));
    return t*t*(3-2*t);
  }
  const api=Object.freeze({noms,catalogue,obtenir,tracer,distance,couverture,creer:()=>api});
  B.poste['pictogrammes-trace']=api;
})(globalThis.BITUME = globalThis.BITUME || {});
