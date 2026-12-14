(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'retro-ovale-a', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));

  // Révolution généralisée : u × v = -axe. Profil parcouru du fond
  // arrière vers le nez. La lèvre et le logement sont une seule coque fermée.
  // Moyenne des normales pondérée par angle, indépendante des diagonales.
  function surface(piece, profil, n, point, boucle = false) {
    const p=[], f=[], anneaux=[];
    for (const q of profil) {
      const a=[];
      for (let j=0;j<(q[1]===0?1:n);j++) {
        a.push(p.length); p.push(point(q,j*TAU/n));
      }
      anneaux.push(a);
    }
    for (let i=0;i<anneaux.length-(boucle?0:1);i++) {
      const a=anneaux[i], b=anneaux[(i+1)%anneaux.length];
      for (let j=0;j<n;j++) {
        const k=(j+1)%n;
        if (a.length===1) f.push([a[0],b[j],b[k]]);
        else if (b.length===1) f.push([a[j],b[0],a[k]]);
        else f.push([a[j],b[j],a[k]],[a[k],b[j],b[k]]);
      }
    }
    const normals=p.map(()=>[0,0,0]);
    for (const t of f) {
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for (let k=0;k<3;k++) {
        const i=t[k], u=sub(p[t[(k+1)%3]],p[i]), v=sub(p[t[(k+2)%3]],p[i]);
        normals[i]=add(normals[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const l=normals.map(unit);
    for (const t of f) {
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      // Au pli intérieur très serré du LOD, la moyenne peut dépasser
      // l’hémisphère de sa face. Corriger uniquement ce coin du pli.
      piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>{
        const n=l[i], a=dot(n,d);
        return a>.04?n:unit(add(n,mul(d,.04-a)));
      })));
    }
  }

  // Silhouette 05 : ovale à flancs un peu tendus, coins fondus, largeur 20 cm.
  // Le miroir regarde vers -x ; le montage décrit le rétroviseur droit.
  function contour(q,t) {
    const [x,r]=q, c=Math.cos(t), s=Math.sin(t), e=2+.85*Math.min(1,r/.78);
    const k=r/Math.pow(Math.pow(Math.abs(c),e)+Math.pow(Math.abs(s),e),1/e);
    return [.118+x,.117+.065*s*k,.137+.100*c*k];
  }
  function axe(origine,w,u,v,courbe=0,longueur=1) {
    return (q,t) => {
      const [h,r,s=r]=q;
      const c=add(origine,add(mul(w,h),mul(u,courbe*Math.sin(Math.PI*h/longueur))));
      return add(c,add(mul(u,r*Math.cos(t)),mul(v,s*Math.sin(t))));
    };
  }

  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.32, souplesse:0, rayon:.30, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const n=loin?12:48, pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};
        pieces.push(p); return p;
      };
      // Chromage : nez bombé vers +x, bord roulé vers -x et vraie cavité.
      surface(piece('coque',1.25,[.68,.66,.63]),loin?[
        [.012,0],[.010,.78],[.002,.90],[-.016,.944],[-.026,.974],[-.017,1],[.014,.90],[.036,.58],[.044,0]
      ]:[
        [.012,0],[.012,.45],[.008,.76],[-.006,.91],[-.016,.946],[-.023,.963],[-.026,.974],[-.024,.992],[-.018,1],[-.008,.996],[.006,.970],[.017,.902],[.029,.765],[.038,.56],[.043,.30],[.044,0]
      ],n,contour);
      // Face optique très peu convexe et indépendante, 4 mm sous la lèvre.
      surface(piece('miroir',1.25,[.85,.87,.88]),loin?[
        [-.022,0],[-.0207,.82],[-.0196,.924],[-.014,.90],[-.014,0]
      ]:[
        [-.022,0],[-.0218,.45],[-.0211,.79],[-.0206,.89],[-.0204,.912],[-.0196,.924],[-.0165,.924],[-.014,.90],[-.014,0]
      ],n,contour);
      // Joint en retrait, aucune carte de texture ni image de reflet peinte.
      surface(piece('joint-miroir',7.25,[.030,.032,.034]),loin?[
        [-.020,.910],[-.022,.935],[-.014,.954],[-.012,.920]
      ]:[
        [-.019,.910],[-.021,.918],[-.022,.937],[-.019,.951],[-.013,.950],[-.012,.920]
      ],n,contour,true);
      const pied=[0,.009,0], bout=[.130,.064,.075];
      const w=unit(sub(bout,pied)), u=unit(sub([1,0,0],mul(w,w[0]))), v=cross(u,w);
      // Bras profilé peint en rouge, axe de 160 mm, légèrement cintré.
      surface(piece('bras',16,[.42,.022,.016]),loin?[
        [0,0],[.006,.014,.009],[.065,.009,.006],[.132,.010,.007],[.156,.014,.009],[.16,0]
      ]:[
        [0,0],[.002,.010,.007],[.008,.014,.009],[.024,.012,.007],[.060,.009,.006],[.105,.009,.006],[.132,.010,.007],[.153,.014,.009],[.157,.013,.008],[.16,0]
      ],loin?6:16,axe(pied,w,u,v,.004,.16));
      const vertical=axe([0,0,0],[0,1,0],[1,0,0],[0,0,1]);
      surface(piece('semelle',7.25,[.040,.041,.043]),loin?[
        [0,0],[0,.023,.016],[.003,.023,.016],[.003,0]
      ]:[
        [0,0],[0,.021,.014],[.001,.023,.016],[.003,.023,.016],[.004,.020,.013],[.004,0]
      ],loin?6:16,vertical);
      surface(piece('embase',1.25,[.54,.53,.51]),loin?[
        [.003,0],[.003,.022,.015],[.008,.017,.012],[.011,.009,.007],[.013,0]
      ]:[
        [.003,0],[.003,.021,.014],[.005,.023,.015],[.007,.022,.014],[.009,.016,.011],[.011,.009,.007],[.013,0]
      ],loin?8:16,vertical);
      // Petit collet sous le boîtier : raccord métallique du pivot.
      const origine=add(pied,mul(w,.139));
      surface(piece('collet',1.25,[.54,.53,.51]),loin?[
        [0,0],[.003,.012,.009],[.019,.014,.010],[.022,0]
      ]:[
        [0,0],[.002,.012,.008],[.004,.014,.010],[.014,.014,.010],[.020,.012,.009],[.022,0]
      ],loin?6:12,axe(origine,w,u,v));
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
