(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Trait de façade : x profondeur, y hauteur, z droite. Un pixel logique
  // vaut 0,25 mm par défaut (600 pixels pour les 15 cm de largeur).
  // RGB linéaire uniquement : le fondu est simulé par teinte et couverture,
  // sans inventer de canal alpha ni de matière hors du contrat FERRO.
  const NOM = 'separator-trait', DEMI = .075;
  // Élément d'interface manufacturé : ni saison, ni vent, ni tirage visuel.
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v / Math.hypot(...a));

  // Cellules convexes fermées. Normales pondérées par angle, même si les
  // triangles d'une facette sont très allongés (trait vu de trois quarts).
  function cellule(piece, points, faces) {
    const centre = [0,1,2].map(i => points.reduce((s,p) => s+p[i],0)/points.length);
    const n = points.map(() => [0,0,0]);
    for (const f of faces) {
      let v = cross(sub(points[f[1]],points[f[0]]),sub(points[f[2]],points[f[0]]));
      if (dot(v,sub(points[f[0]],centre)) < 0) {
        [f[1],f[2]] = [f[2],f[1]];
        v = v.map(x => -x);
      }
      v = unit(v);
      for (let j=0;j<3;j++) {
        const a=sub(points[f[(j+1)%3]],points[f[j]]), b=sub(points[f[(j+2)%3]],points[f[j]]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for (let i=0;i<3;i++) n[f[j]][i] += angle*v[i];
      }
    }
    const lisses=n.map(unit);
    for (const f of faces) piece.tri.push([...f.map(i=>points[i]),...f.map(i=>lisses[i])]);
  }

  // Profil losange : profondeur très faible, tranche supérieure sans
  // bourrelet. Les pointes sont de vrais sommets, jamais des faces nulles.
  function volume(piece, profil, h, cotes) {
    const p=[], f=[], anneaux=[];
    for (const [z,w] of profil) {
      const a=[];
      if (w===0) { a.push(p.length); p.push([0,h,z]); }
      else for(let j=0;j<cotes;j++) {
        const t=j*2*Math.PI/cotes;
        const xy=cotes===3?[[-.12,-1],[-.12,1],[.24,0]][j]:[.24*Math.sin(t),Math.cos(t)];
        a.push(p.length); p.push([h*w*xy[0],h+h*w*xy[1],z]);
      }
      anneaux.push(a);
    }
    for(let i=1;i<anneaux.length;i++) {
      const a=anneaux[i-1], b=anneaux[i];
      for(let j=0;j<cotes;j++) {
        const k=(j+1)%cotes;
        if(a.length===1) f.push([a[0],b[j],b[k]]);
        else if(b.length===1) f.push([a[j],b[0],a[k]]);
        else f.push([a[j],b[j],b[k]],[a[j],b[k],a[k]]);
      }
    }
    for(const a of [anneaux[0],anneaux[anneaux.length-1]])
      for(let j=1;j<a.length-1;j++) f.push([a[0],a[j],a[j+1]]);
    cellule(piece,p,f);
  }

  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.15, souplesse:0, rayon:.075, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1, pointilles=o.pointilles===true;
      const px=Number.isFinite(o.metresParPixel)&&o.metresParPixel>=.0001&&o.metresParPixel<=.001?o.metresParPixel:.00025;
      const h=px/2, pieces=[], palette=Object.create(null);
      const piece=(id,lumiere)=> {
        if(!palette[id]) {
          palette[id]={nom:'poste-'+NOM+'-'+id,tri:[],mat:18.125,couleur:[lumiere,lumiere*(.32+.24*lumiere),lumiere*(.035+.085*lumiere)],groupe:NOM};
          pieces.push(palette[id]);
        }
        return palette[id];
      };
      // Couverture à 1 px sur les 40 % centraux ; les extrémités
      // s'effilent selon un smoothstep échantillonné par les cellules.
      const largeur=z=>Math.min(1,Math.max(0,(DEMI-Math.abs(z))/(DEMI*.60)));
      const douceur=z=>{ const t=largeur(z); return t*t*(3-2*t); };
      if(pointilles) {
        const n=5, longueur=.012, pas=(2*DEMI-longueur)/(n-1);
        for(let i=0;i<n;i++) {
          const a=-DEMI+i*pas,b=i===n-1?DEMI:a+longueur,m=(a+b)/2;
          const teinte=.12+.88*Math.pow(1-Math.abs(m)/DEMI,.8);
          const w=i===0||i===n-1?.58:1;
          const fondu=i===0||i===n-1?.004:.003;
          const profil=loin?[[a,0],[m,w],[b,0]]:[[a,0],[a+fondu,w],[m,w],[b-fondu,w],[b,0]];
          volume(piece('point-'+Math.min(i,n-1-i),teinte),profil,h,loin?3:4);
        }
      } else {
        const n=loin?3:13;
        for(let i=0;i<n;i++) {
          const bord=j=>j===0?-DEMI:j===n?DEMI:loin?(j===1?-.03:.03):-DEMI+2*DEMI*j/n;
          const a=bord(i), b=bord(i+1);
          const m=(a+b)/2, t=Math.min(1,Math.max(0,(DEMI-Math.abs(m))/DEMI));
          const v=Math.pow(t,1.35), id=Math.min(i,n-1-i);
          const intensite=loin&&id===0?.52:.018+.982*v;
          volume(piece('ambre-'+id,intensite),[[a,douceur(a)],[b,douceur(b)]],h,4);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
