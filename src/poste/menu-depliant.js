(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Panneau dans le plan yz ; x positif vers le spectateur. Cotes en mètres.
  const NOM = 'menu-depliant', LARGEUR = .12, HAUTEUR = .02, PAS = .023;
  const RETARD = 60, DUREE = 150;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const fini = (v, def) => Number.isFinite(v) ? v : def;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v / Math.hypot(...a));

  // Contour convexe arrondi, sens -x ; mêmes cotes aux deux LOD.
  function contour(p, x, w, h, r, subdivisions) {
    for (let k = 0; k < 4; k++) {
      const z = (k === 0 || k === 3 ? 1 : -1) * (w/2-r);
      const y = (k < 2 ? 1 : -1) * (h/2-r);
      for (let j = 0; j <= subdivisions; j++) {
        const a = (k + j/subdivisions)*Math.PI/2;
        p.push([x, y+r*Math.sin(a), z+r*Math.cos(a)]);
      }
    }
  }
  function quad(f, a, b, c, d) { f.push([a,b,c], [a,c,d]); }
  function relier(f, a, b, n) {
    for (let i=0; i<n; i++) {
      const j=(i+1)%n;
      quad(f, a+i, b+i, b+j, a+j);
    }
  }
  // Normales moyennées par angle, calculées sur la géométrie animée.
  function maillage(nom, mat, couleur, p, f, haut, ouverture) {
    const glisse = -.0018*(1-ouverture);
    for (const v of p) {
      v[0] += glisse;
      v[1] = haut + (v[1]-HAUTEUR/2)*ouverture;
    }
    const normales = p.map(() => [0,0,0]);
    for (const t of f) {
      const n = unit(cross(sub(p[t[1]],p[t[0]]), sub(p[t[2]],p[t[0]])));
      for (let j=0; j<3; j++) {
        const u=sub(p[t[(j+1)%3]],p[t[j]]), v=sub(p[t[(j+2)%3]],p[t[j]]);
        const a=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for (let k=0;k<3;k++) normales[t[j]][k]+=a*n[k];
      }
    }
    const lisses=normales.map(unit);
    return {nom:'poste-'+NOM+'-'+nom, mat, couleur:couleur.slice(), groupe:NOM,
      tri:f.map(t=>[...t.map(i=>p[i]),...t.map(i=>lisses[i])])};
  }
  function dalle(nom, mat, couleur, w,h,r, x0,x1,biseau,s,haut,o) {
    const p=[], f=[], n=4*(s+1);
    const anneau=(x,d)=>contour(p,x,w-2*d,h-2*d,r-d,s);
    if (s===1) { anneau(x0,0); anneau(x1,0); }
    else {
      anneau(x0,biseau); anneau(x0+biseau,0);
      anneau(x1-biseau,0); anneau(x1,biseau);
      // Bombé optique très faible, sans modifier la cote extérieure.
      if(mat===1.25) anneau(x1+.00018,.0012);
    }
    const dernier=p.length-n;
    for (let k=0;k<dernier;k+=n) relier(f,k,k+n,n);
    for (let i=1;i<n-1;i++) f.push([0,i,i+1],[dernier,dernier+i+1,dernier+i]);
    return maillage(nom,mat,couleur,p,f,haut,o);
  }
  // Liseré fermé : flanc externe, dessus, flanc interne et dessous.
  function liseré(nom,s,haut,o) {
    const p=[], f=[], n=4*(s+1), w=.119,h=.019,r=.0029,d=.00085;
    const anneau=(x,e)=>contour(p,x,w-2*e,h-2*e,r-e,s);
    anneau(.00065,0);
    if(s!==1) { anneau(.00192,0); anneau(.00205,.00013); anneau(.00205,d-.00013); anneau(.00192,d); }
    else { anneau(.00205,0); anneau(.00205,d); }
    anneau(.00065,d);
    const kMax=p.length/n;
    for (let k=0;k<kMax;k++) relier(f,k*n,((k+1)%kMax)*n,n);
    return maillage(nom,16,[.92,.34,.031],p,f,haut,o);
  }
  function ouverture(temps,i) {
    const t=borne((temps-i*RETARD)/DUREE,0,1);
    return 1-Math.pow(1-t,3);
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:.15,souplesse:0,rayon:.085,raccord:0},
    // tempsMs : temps écoulé depuis ouverture (défaut : entièrement ouvert).
    // actif : 0 à 4 de haut en bas, -1 désactive le liseré.
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const t=fini(o.tempsMs,390), actif=Number.isInteger(o.actif) && o.actif>=-1 && o.actif<=4 ? o.actif : 0;
      const s=o.niveau===1?1:5, pieces=[];
      for (let i=0;i<5;i++) {
        const a=ouverture(t,i);
        if(a<.0001) continue;
        const haut=(4-i)*PAS+HAUTEUR, nom='entree-'+i;
        pieces.push(dalle(nom+'-chant',17,[.022,.018,.015],LARGEUR,HAUTEUR,.003,-.002,.00065,.00045,s,haut,a));
        pieces.push(dalle(nom+'-verre',1.25,i===actif?[.076,.054,.034]:[.066,.052,.043],.1166,.0166,.0023,.00065,.0019,.00025,s,haut,a));
        if(i===actif) pieces.push(liseré(nom+'-ambre',s,haut,a));
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
