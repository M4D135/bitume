(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // 40 x 25 mm, face vers +x, axe des rouleaux z, bas y=0.
  // Les chiffres sont des cavités du cylindre, pas des textures ni des polices.
  const NOM = 'compteur-mecanique', TAU = 2 * Math.PI, PAS = TAU / 10;
  const X = -.003, Y = .0125, R = .0081, PROF = .00026;
  const Z = [-.0101, 0, .0101], BORDS = [-.0048, -.0023, -.00165, .00165, .0023, .0048];
  const GLYPHES = [
    '111101101101111', '001001001001001', '111001111100111',
    '111001111001111', '101101111001001', '111100111001111',
    '111100111101111', '111001001001001', '111101111101111', '111101111001111'
  ];
  const LIGNES = [], ANGLES = [];
  const hauteurs = [.13, .23, .13, .23, .13, .15];
  for (let d = 0; d < 10; d++) {
    let t = d - .425;
    for (let i = 0; i < 6; i++) {
      ANGLES.push(t * PAS); t += hauteurs[i];
      const s = i === 5 ? '000' : GLYPHES[d].slice((4 - i) * 3, (5 - i) * 3);
      LIGNES.push([0, ...s.split('').map(Number), 0]);
    }
  }
  const mod = (x, n) => ((x % n) + n) % n;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v / Math.hypot(...a));
  const face = (a, b, c) => unit(cross(sub(b, a), sub(c, a)));
  const nombre = (v, d) => typeof v === 'number' && Number.isFinite(v) ? v : d;
  function graine(v) {
    if (typeof v === 'string') {
      let h = 2166136261;
      for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return nombre(v, 46) >>> 0;
  }
  function triangle(p, a, b, c, na, nb, nc) {
    const n = na || face(a, b, c);
    p.tri.push([a, b, c, n, nb || n, nc || n]);
  }
  function quad(p, a, b, c, d, na, nb, nc, nd) {
    triangle(p, a, b, c, na, nb, nc);
    triangle(p, a, c, d, na, nc, nd);
  }
  // Contour dans le plan yz, sens positif vu de la face avant.
  function contour(x, hy, hz, r, n) {
    const p = [];
    for (let j = 0; j < 4; j++) {
      const sy = j === 0 || j === 3 ? 1 : -1;
      const sz = j < 2 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = (j + i / (n - 1)) * Math.PI / 2;
        p.push([x, Y + sy * (hy - r) + r * Math.cos(a), sz * (hz - r) + r * Math.sin(a)]);
      }
    }
    return p;
  }
  // Profil fermé ; chaque bande lisse les arrondis, préserve ses plis usinés.
  function bande(p, a, b) {
    const n = a.length, fs = a.map((v, i) => face(v, a[(i+1)%n], b[(i+1)%n]));
    const ns = fs.map((v, i) => unit(add(v, fs[(i+n-1)%n])));
    for (let i = 0; i < n; i++) {
      const j = (i+1)%n;
      quad(p, a[i], a[j], b[j], b[i], ns[i], ns[j], ns[j], ns[i]);
    }
  }
  function cadre(p, profil, n, biseau) {
    const a = profil.map(v => contour(...v, n));
    for (let i = 0; i < a.length; i++) bande(i === 2 && biseau ? biseau : p, a[i], a[(i+1)%a.length]);
  }
  function plaque(p, x0, x1, hy, hz, r, n) {
    const a = contour(x0, hy, hz, r, n), b = contour(x1, hy, hz, r, n);
    bande(p, a, b);
    for (let i = 1; i < a.length - 1; i++) {
      triangle(p, a[0], a[i+1], a[i], [-1,0,0], [-1,0,0], [-1,0,0]);
      triangle(p, b[0], b[i], b[i+1], [1,0,0], [1,0,0], [1,0,0]);
    }
  }
  // Deux petites têtes hexagonales usinées, sans marquage ni texture.
  function fixation(p, z) {
    const anneau = x => Array.from({length:6}, (_, i) => {
      const a = i * TAU / 6; return [x, Y + .00072*Math.cos(a), z + .00072*Math.sin(a)];
    });
    const a=anneau(.00638), b=anneau(.00668);
    for(let i=0;i<6;i++) { const j=(i+1)%6; quad(p,a[i],a[j],b[j],b[i]); }
    for(let i=1;i<5;i++) { triangle(p,a[0],a[i+1],a[i]); triangle(p,b[0],b[i],b[i+1]); }
  }
  const coupes = l => [0, ...[1,2,3,4].filter(i => l[i] !== l[i-1]), 5];
  const union = (a,b) => [...new Set(a.concat(b))].sort((x,y) => x-y);
  // Vrai évidement : une grille polaire à deux rayons. On fusionne les
  // cellules contiguës et conserve les sommets de raccord de la bande voisine.
  // Le fond pigmenté et le tambour partagent exactement les arêtes du creux.
  function rouleau(p, encre, z, rotation) {
    const n = LIGNES.length, t = ANGLES.map(a => a - rotation);
    const normales = t.map(a => [Math.cos(a), Math.sin(a), 0]);
    const points = normales.map(v => [0,1].map(k => BORDS.map(b => [X+(R-k*PROF)*v[0], Y+(R-k*PROF)*v[1], z+b])));
    const cuts = LIGNES.map(coupes), get = (i,k,j) => points[mod(i,n)][k][j];
    for (let i = 0; i < n; i++) {
      const j = (i+1)%n, avant = (i+n-1)%n, l = LIGNES[i], m = LIGNES[j];
      const ca = cuts[i], cb = union(ca,cuts[avant]), cc = union(ca,cuts[j]);
      for (let k = 0; k < ca.length - 1; k++) {
        const a = ca[k], b = ca[k+1], creux = l[a], piece = creux ? encre : p;
        const bas = cb.filter(v => v >= a && v <= b), haut = cc.filter(v => v >= a && v <= b);
        const ni = normales[i], nj = normales[j];
        for (let q = 0; q < haut.length-1; q++) triangle(piece, get(i,creux,a), get(j,creux,haut[q]), get(j,creux,haut[q+1]), ni,nj,nj);
        for (let q = 0; q < bas.length-1; q++) triangle(piece, get(i,creux,bas[q]), get(j,creux,b), get(i,creux,bas[q+1]), ni,nj,ni);
      }
      // Parois latérales des traits, faces orientées vers la cavité.
      for (const k of ca.slice(1,-1)) {
        const a=get(i,0,k), b=get(j,0,k), c=get(j,1,k), d=get(i,1,k);
        if (l[k-1] === 0) quad(p,a,b,c,d); else quad(p,a,d,c,b);
      }
      // Parois en haut/bas des traits. Pas de joint ouvert au tour complet.
      for (let k=0;k<cc.length-1;k++) {
        const a=cc[k], b=cc[k+1];
        if (l[a] === m[a]) continue;
        const u=get(j,0,a), v=get(j,1,a), w=get(j,1,b), s=get(j,0,b);
        if (l[a] === 0) quad(p,u,v,w,s); else quad(p,u,s,w,v);
      }
      // Joues planes, raccordées aux bords non gravés.
      triangle(p,[X,Y,z+BORDS[0]],get(j,0,0),get(i,0,0));
      triangle(p,[X,Y,z+BORDS[5]],get(i,0,5),get(j,0,5));
    }
  }
  // LOD : décagone aux faces correspondant aux dix chiffres, marquage
  // vectoriel sans texture des trois chiffres proches de la fenêtre.
  // Le creux devient une incrustation coplanaire décalée de 25 microns.
  function rouleauLoin(p, encre, z, phase) {
    const points = [], normales = [];
    for (let i=0;i<10;i++) {
      const a = (i-.5-phase)*PAS, n = [Math.cos(a),Math.sin(a),0];
      normales.push(n); points.push([BORDS[0],BORDS[5]].map(b => [X+R*n[0],Y+R*n[1],z+b]));
    }
    for (let i=0;i<10;i++) {
      const j=(i+1)%10, a=points[i], b=points[j], ni=normales[i], nj=normales[j];
      quad(p,a[0],b[0],b[1],a[1],ni,nj,nj,ni);
      triangle(p,[X,Y,z+BORDS[0]],b[0],a[0]);
      triangle(p,[X,Y,z+BORDS[5]],a[1],b[1]);
      const delta=mod(i-phase+5,10)-5;
      if (Math.abs(delta)>1.01) continue;
      const t=(i-phase)*PAS, n=[Math.cos(t),Math.sin(t),0], c=R*Math.cos(PAS/2)+.000025;
      const point=(h,b)=>[X+c*n[0]-h*n[1],Y+c*n[1]+h*n[0],z+b];
      let h=-.425*R*PAS;
      for (let k=0;k<5;k++) {
        const suivant=h+hauteurs[k]*R*PAS;
        const l=LIGNES[6*i+k], cuts=coupes(l);
        for(let q=0;q<cuts.length-1;q++) if(l[cuts[q]]) {
          const u=BORDS[cuts[q]],v=BORDS[cuts[q+1]];
          quad(encre,point(h,u),point(suivant,u),point(suivant,v),point(h,v),n,n,n,n);
        }
        h=suivant;
      }
    }
  }
  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.045, souplesse:0, rayon:.023, raccord:0 },
    // valeur : nombre réel du compteur ; temps : secondes fournies par l'appelant,
    // vitesse : unités/s. Aucun état interne. Retenue continue sur le dernier
    // dixième/centième tour. L'appelant choisit la cadence de reconstruction.
    creer(options) {
      const o=options && typeof options==='object' ? options : {}, loin=o.niveau===1;
      const avance=nombre(nombre(o.temps,0)*nombre(o.vitesse,1),0);
      const valeur=mod(mod(nombre(o.valeur,123),1000)+mod(avance,1000),1000);
      const pieces=[], teinte=(graine(o.graine)%997)/997*.008;
      const piece=(nom,mat,couleur,extra)=>{
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM,...extra}; pieces.push(p);return p;
      };
      const corps=piece('boitier',17,[.048+teinte,.043+teinte,.039+teinte]);
      const n=loin?2:3;
      // Cavité arrière dégagée pour la rotation ; lèvre avant étroite.
      const profil=[[-.012,.0119,.0194,.0022],[-.0114,.0125,.020,.0025],[.0048,.0125,.020,.0025],
        [.0064,.0117,.0192,.0023],[.0064,.00295,.0165,.0011],[.00525,.00295,.0165,.0011],
        [.00515,.009,.0173,.0013],[-.0114,.009,.0173,.0013]];
      if(loin) { profil.splice(5,1); profil.splice(0,1); }
      const biseau=loin?null:piece('chanfrein',1.125,[.19,.155,.118]);
      cadre(corps,profil,loin?2:4,biseau);
      plaque(piece('fond',7,[.014,.011,.009]),-.0122,-.0115,.0118,.0193,.0021,2);
      if(!loin) {
        const vis=piece('fixations',1.125,[.105,.095,.082]);
        fixation(vis,-.0181); fixation(vis,.0181);
        // Filet chaud, optiquement distinct de la face graphite.
        cadre(piece('filet-ambre',1.125,[.79,.31,.047]),[[.00639,.00350,.01705,.00165],[.00664,.00350,.01705,.00165],
          [.00664,.00320,.01675,.00135],[.00639,.00320,.01675,.00135]],3);
      }
      const verre=piece('verre',1.25,[.69,.75,.78],{fx:true,alpha:.14,ior:1.52});
      plaque(verre,.00542,.00595,.00290,.01645,.00105,n);
      for(let i=0;i<3;i++) {
        const d=10**(2-i), phase=Math.floor(valeur/d)+Math.max(0,mod(valeur,d)-(d-1));
        const p=piece('rouleau-'+i,7.375,[.025+teinte,.024+teinte,.022+teinte]);
        const e=piece('gravure-'+i,18.125,[.58,.43,.27]);
        if(loin) rouleauLoin(p,e,Z[i],mod(phase,10)); else rouleau(p,e,Z[i],mod(phase,10)*PAS);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
