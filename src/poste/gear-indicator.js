(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Façade +x, hauteur y, six positions de gauche à droite selon z.
  // Dimensions en mètres ; capot rigide, largeur hors tout 80 mm.
  const TAU = Math.PI * 2;
  const Y = .0085;
  const PAS = .012;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const rapport = (x, defaut) => clamp(Math.round(fini(x, defaut)), 1, 6);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const position = r => (r - 3.5) * PAS;

  // Profil convexe de sections successives, avec bouchons. Orientation
  // extérieure contrôlée et normales pondérées par angle, par volume.
  function volume(piece, sections, capPlat) {
    const n = sections[0].length, m = sections.length;
    const p = sections.flat(), f = [];
    for (let k = 0; k < m-1; k++) for (let i = 0; i < n; i++) {
      const a = k*n+i, b = k*n+(i+1)%n;
      f.push([a,b,b+n], [a,b+n,a+n]);
    }
    for (let i = 1; i < n-1; i++) f.push([0,i+1,i], [(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);
    const centre = [0,0,0];
    for (const v of p) for (let j=0;j<3;j++) centre[j] += v[j]/p.length;
    const normales = p.map(() => [0,0,0]);
    for (const t of f) {
      let face = cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if (dot(face,sub(p[t[0]],centre)) < 0) {
        [t[1],t[2]] = [t[2],t[1]];
        face = face.map(v=>-v);
      }
      const d = unit(face);
      for (let j=0;j<3;j++) {
        const a=t[j], u=sub(p[t[(j+1)%3]],p[a]), v=sub(p[t[(j+2)%3]],p[a]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for (let axe=0;axe<3;axe++) normales[a][axe]+=angle*d[axe];
      }
    }
    const lisses=normales.map(unit);
    for (let i=0;i<f.length;i++) {
      const t=f[i];
      // Les grandes surfaces planes ne doivent pas interpoler les reflets
      // des coins à travers la diagonale du bouchon.
      const cap=capPlat && i>=2*n*(m-1) ? [(i-2*n*(m-1))%2===0?-1:1,0,0] : null;
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],cap||lisses[t[0]],cap||lisses[t[1]],cap||lisses[t[2]]]);
    }
  }

  // Rectangle arrondi par quatre arcs. Les rayons sont mesurés dans yz.
  function cadre(piece, profil, segments) {
    volume(piece, profil.map(([x,w,h,r]) => {
      const p=[];
      for (let k=0;k<4;k++) {
        const a=k*Math.PI/2;
        const zc=(k===0||k===3?1:-1)*(w/2-r);
        const yc=Y+(k<2?1:-1)*(h/2-r);
        for (let i=0;i<=segments;i++) {
          const t=a+i*Math.PI/(2*segments);
          p.push([x,yc+r*Math.sin(t),zc+r*Math.cos(t)]);
        }
      }
      return p;
    }),true);
  }

  function pastille(piece,z,profil,n) {
    volume(piece,profil.map(([x,r])=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n;
      return [x,Y+r*Math.sin(a),z+r*Math.cos(a)];
    })));
  }

  // LOD distant : disque lenticulaire fermé (2n triangles), sans flanc
  // cylindrique. Le pôle avant donne un reflet doux, le pôle arrière est caché.
  function lentille(piece,z,x0,x1,x2,r,n) {
    const p0=[x0,Y,z], p1=[x2,Y,z], points=Array.from({length:n},(_,i)=>{
      const a=TAU*i/n;
      return [x1,Y+r*Math.sin(a),z+r*Math.cos(a)];
    });
    for (let i=0;i<n;i++) {
      const a=TAU*i/n, b=TAU*(i+1)/n, j=(i+1)%n;
      const radial=Math.sqrt(1-.12*.12);
      const na=[.12,radial*Math.sin(a),radial*Math.cos(a)], nb=[.12,radial*Math.sin(b),radial*Math.cos(b)];
      // Normales adoucies vers l’avant à la tranche, axiales aux pôles.
      // La dernière normale rejoint exactement la première.
      if(j===0) {nb[1]=0;nb[2]=radial;}
      piece.tri.push([p0,points[i],points[j],[-1,0,0],na,nb],
        [p1,points[j],points[i],[1,0,0],nb,na]);
    }
  }

  B.poste['gear-indicator'] = {
    placement: { recul:[0,0], pas:.10, souplesse:0, rayon:.041, raccord:0 },
    // rapport et rapportPrecedent : entiers 1 à 6.
    // tempsMs : temps depuis le changement, fourni par l'appelant.
    // Pas d'horloge ni d'état partagé ; sans temps explicite, position finale.
    creer(options) {
      const o=options && typeof options==='object'?options:{};
      const loin=o.niveau===1, r=rapport(o.rapport,1), ancien=rapport(o.rapportPrecedent,r);
      const t=clamp(fini(o.tempsMs,100)/100,0,1);
      const z=position(ancien)+(position(r)-position(ancien))*t*t*(3-2*t);
      const pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-gear-indicator-'+nom,tri:[],mat,couleur,groupe:'gear-indicator'};
        pieces.push(p); return p;
      };
      const carter=piece('carter',loin?17:1.125,loin?[.012,.016,.020]:[.085,.091,.098]);
      const sombre=piece('positions',17,[.022,.025,.028]);
      if (loin) {
        cadre(carter,[[0,.080,.017,.002],[.006,.080,.017,.002]],1);
        for(let i=1;i<=6;i++) lentille(sombre,position(i),.0058,.0071,.0077,.0038,10);
        lentille(piece('actif',16,[1,.30,.012]),z,.0078,.0091,.0101,.0044,12);
        return pieces;
      }
      cadre(carter,[[0,.078,.015,.0024],[.001,.080,.017,.0034],[.0048,.080,.017,.0034],[.006,.0778,.0148,.0023]],3);
      const facade=piece('facade',7.375,[.009,.012,.015]);
      cadre(facade,[[.0058,.0764,.0134,.0020],[.0065,.0764,.0134,.0020],[.0069,.0756,.0126,.0016]],3);
      const bagues=piece('bagues',1.125,[.043,.050,.056]);
      for(let i=1;i<=6;i++) {
        const centre=position(i);
        pastille(bagues,centre,[[.00685,.00455],[.00735,.00455]],16);
        pastille(sombre,centre,[[.00734,.00395],[.0076,.00395],[.0079,.00345]],16);
      }
      // Le joint sombre glisse au-dessus des six inserts fixes. La lentille
      // laquée ambre garde une couleur linéaire et des reflets de volume.
      pastille(piece('joint-mobile',7.25,[.047,.024,.009]),z,
        [[.0080,.00445],[.0084,.00465],[.0088,.00440]],16);
      pastille(piece('actif',16,[1,.30,.012]),z,
        [[.00875,.00422],[.00925,.00445],[.0098,.00395],[.0101,.0029]],20);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
