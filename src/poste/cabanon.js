/* BITUME — cabanon de calanque, en mètres ; x avant, y haut, z droite.
   L'emprise de 6 × 5 m comprend le seuil, la treille et le bateau retourné.
   Couleurs converties du nuancier sRGB en linéaire ; aucun maillage au chargement.
   Les surfaces courbes ont des normales lissées ; les arêtes de maçonnerie
   et les chants conservent leurs cassures. Les deux niveaux restent autonomes. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const PI = Math.PI;
  const add = (a, b) => a.map((v, k) => v + b[k]);
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const linear = c => c.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  // Bruit de coordonnées fixe : aucune dépendance à l'ordre des appels.
  const noise = n => { const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };

  function creer(options) {
    const loin = !!(options && Number.isFinite(options.niveau) && options.niveau >= 1);
    const pieces = [], catalogue = Object.create(null);
    function piece(nom, mat, couleur) {
      if (!catalogue[nom]) {
        catalogue[nom] = { nom: 'poste-cabanon-' + nom, tri: [], mat, couleur: linear(couleur), groupe: 'cabanon' };
        pieces.push(catalogue[nom]);
      }
      return catalogue[nom];
    }
    function tri(p, a, b, c, na, nb, nc) {
      const n = cross(sub(b, a), sub(c, a));
      if (Math.hypot(...n) < 1e-12) return;
      na = na || unit(n); nb = nb || na; nc = nc || na;
      if (dot(n, add(add(na, nb), nc)) < 0) { const v = b; b = c; c = v; const w = nb; nb = nc; nc = w; }
      p.tri.push([a, b, c, na, nb, nc]);
    }
    function quad(p, a, b, c, d, n) { tri(p, a, b, c, n); tri(p, a, c, d, n); }
    function box(p, x0, y0, z0, x1, y1, z1) {
      quad(p, [x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1], [1,0,0]);
      quad(p, [x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0], [-1,0,0]);
      quad(p, [x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0], [0,1,0]);
      quad(p, [x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1], [0,-1,0]);
      quad(p, [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1], [0,0,1]);
      quad(p, [x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[x1,y0,z0], [0,0,-1]);
    }
    function mesh(p, vertices, faces, outward) {
      const normals = vertices.map(() => [0,0,0]), valid = [];
      for (let f of faces) {
        let n = cross(sub(vertices[f[1]], vertices[f[0]]), sub(vertices[f[2]], vertices[f[0]]));
        if (Math.hypot(...n) < 1e-12) continue;
        if (outward && dot(n, outward(mul(add(add(vertices[f[0]],vertices[f[1]]),vertices[f[2]]),1/3))) < 0) {
          f = [f[0],f[2],f[1]]; n = mul(n,-1);
        }
        valid.push(f);
        for (const i of f) normals[i] = add(normals[i],n);
      }
      const ns = normals.map(unit);
      for (const f of valid) tri(p, ...f.map(i => vertices[i]), ...f.map(i => ns[i]));
    }
    function surface(p, nu, nv, fn, outward) {
      const vertices = [], faces = [];
      for (let i=0;i<=nu;i++) for (let j=0;j<=nv;j++) vertices.push(fn(i/nu,j/nv));
      for (let i=0;i<nu;i++) for (let j=0;j<nv;j++) {
        const a=i*(nv+1)+j, b=a+nv+1;
        faces.push([a,b,b+1],[a,b+1,a+1]);
      }
      mesh(p,vertices,faces,outward);
    }
    function tube(p, points, radius, sides, caps = true) {
      const rings=[], normals=[];
      let precedent;
      for (let i=0;i<points.length;i++) {
        const t=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
        // Transport du repère : aucun retournement au passage vertical/horizontal.
        let u=precedent && sub(precedent,mul(t,dot(precedent,t)));
        if(!u || Math.hypot(...u)<1e-8) u=cross(t,Math.abs(t[1])>.92 ? [0,0,1] : [0,1,0]);
        u=unit(u); precedent=u;
        const v=cross(t,u);
        const r=Array.isArray(radius)?radius[i]:radius;
        rings[i]=[]; normals[i]=[];
        for (let j=0;j<sides;j++) {
          const n=add(mul(u,Math.cos(2*PI*j/sides)),mul(v,Math.sin(2*PI*j/sides)));
          rings[i].push(add(points[i],mul(n,r))); normals[i].push(n);
        }
      }
      for (let i=0;i<rings.length-1;i++) for(let j=0;j<sides;j++) {
        const k=(j+1)%sides;
        tri(p,rings[i][j],rings[i+1][j],rings[i+1][k],normals[i][j],normals[i+1][j],normals[i+1][k]);
        tri(p,rings[i][j],rings[i+1][k],rings[i][k],normals[i][j],normals[i+1][k],normals[i][k]);
      }
      if(caps) for(const end of [0,points.length-1]) {
        const n=unit(sub(points[end],points[end===0?1:end-1]));
        for(let j=1;j<sides-1;j++) tri(p,rings[end][0],rings[end][j],rings[end][j+1],n);
      }
    }
    const pierre=piece('socle-calcaire',23,[.64,.61,.54]);
    const murs=piece('murs-chaux',23,[.87,.855,.79]);
    const bois=piece('treille-bois-patine',18.125,[.35,.29,.21]);
    const sombre=piece('menuiseries-retraits',7,[.12,.145,.14]);
    const bleu=piece('porte-volets-bleu-grise',17,[.29,.43,.46]);
    const fer=piece('ferrures-oxydees',7,[.13,.115,.09]);
    const tuiles=Array.from({length:5},(_,i)=>piece('tuiles-terre-cuite-'+i,23,[.61+i*.027,.35+i*.023,.22+i*.021]));
    const toit=piece('tuiles-dessous-mortier',23,[.46,.38,.28]);
    const coque=piece('barque-coque-patinee',17,[.49,.62,.62]);
    const bord=piece('barque-bordages-bois',18.125,[.42,.34,.24]);
    const filet=piece('filets-cordage-chanvre',29.125,[.43,.41,.30]);
    const verts=Array.from({length:4},(_,i)=>piece('treille-feuilles-'+i,27,[.24+i*.022,.32+i*.027,.12+i*.012]));

    // Dalle au contact du terrain ; 6 m devant/derrière et 5 m de largeur.
    box(pierre,-3,0,-2.5,3,.10,2.5);
    box(murs,-2.7,.1,-2.2,-2.49,2.66,1.55);
    // Arrêt aux tableaux de façade : aucune face coplanaire doublée aux angles.
    box(murs,-2.49,.1,-2.2,.52,2.66,-2.0);
    box(murs,-2.49,.1,1.35,.52,2.66,1.55);
    // Réservations réelles : porte et fenêtre dans les 20 cm du mur avant.
    const pans=[[-2.2,-1.28,.1,2.66],[-1.28,-.35,2.18,2.66],[-.35,.35,.1,2.66],
      [.35,1.12,.1,1.23],[.35,1.12,1.98,2.66],[1.12,1.55,.1,2.66]];
    for (const [z0,z1,y0,y1] of pans) box(murs,.52,y0,z0,.72,y1,z1);
    for(const x of [-2.7,.72]) {
      const n=[x>0?1:-1,0,0];
      tri(murs,[x,2.66,-2.2],[x,3.23,-.325],[x,2.66,1.55],n);
    }
    if(!loin) {
      const platre=(axis,c,u0,u1,v0,v1,s,nu,nv)=>surface(murs,nu,nv,(u,v)=>{
        const a=u0+(u1-u0)*u,b=v0+(v1-v0)*v;
        const relief=.003+Math.sin(PI*u)*Math.sin(PI*v)*(.012+.008*(Math.sin(a*7+b*3)+.4*Math.cos(a*17-b*9)));
        return axis===0?[c+s*relief,b,a]:[a,b,c+s*relief];
      },()=>axis===0?[s,0,0]:[0,0,s]);
      platre(2,1.55,-2.7,.72,.10,2.66,1,12,8);
      platre(2,-2.2,-2.7,.72,.10,2.66,-1,12,8);
      platre(0,-2.7,-2.2,1.55,.1,2.66,-1,12,8);
      for(const [z0,z1,y0,y1] of pans) platre(0,.72,z0,z1,y0,y1,1,Math.max(2,Math.ceil((z1-z0)*4)),Math.max(2,Math.ceil((y1-y0)*3)));
    }

    // Bois des ouvertures en retrait, joints fins et seuil légèrement saillant.
    box(sombre,.535,.12,-1.28,.56,2.18,-.35);
    const planches=loin?1:7;
    for(let i=0;i<planches;i++) {
      const z=-1.24+i*.85/planches;
      box(bleu,.565,.16,z,.632,2.13,z+.85/planches-.006);
    }
    box(pierre,.45,.10,-1.37,1.02,.16,-.26);
    box(bois,.63,.14,-1.31,.76,2.18,-1.25);
    box(bois,.63,.14,-.38,.76,2.18,-.32);
    box(bois,.63,2.14,-1.31,.76,2.22,-.32);
    box(sombre,.54,1.23,.35,.57,1.98,1.12);
    box(pierre,.50,1.16,.29,.84,1.24,1.18);
    box(bleu,.585,1.25,.36,.66,1.96,.72);
    box(bleu,.585,1.25,.75,.66,1.96,1.11);
    if(!loin) {
      for(let j=0;j<7;j++) for(const z of [.365,.755])
        box(bleu,.66,1.28+j*.091,z,.688,1.315+j*.091,z+.35);
      for(const y of [.45,1.82]) box(fer,.634,y,-1.19,.649,y+.033,-.44);
      tube(fer,[[.66,1.15,-.49],[.71,1.15,-.49],[.71,1.05,-.49],[.66,1.05,-.49]],.013,6);
    }

    // Deux pans étanches, tuiles canal bombées, lèvres d'égout et faîtière.
    const ridge=-.325, rise=3.23, slope=.30, span=2.10;
    const roof=(x,d,s,h=0)=>[x,rise-slope*d+h,ridge+s*d];
    for(const s of [-1,1]) {
      quad(toit,roof(-2.87,0,s),roof(.94,0,s),roof(.94,span,s),roof(-2.87,span,s),unit([0,1,s*slope]));
      quad(toit,roof(-2.87,span,s),roof(.94,span,s),roof(.94,span,s,-.065),roof(-2.87,span,s,-.065),[0,0,s]);
      for(const x of [-2.87,.94]) quad(toit,roof(x,0,s),roof(x,span,s),roof(x,span,s,-.065),roof(x,0,s,-.065),[x<0?-1:1,0,0]);
      const colonnes=18, rangs=loin?1:5, sections=loin?2:4;
      const pas=3.56/(colonnes-1);
      for(let i=0;i<colonnes;i++) for(let j=0;j<rangs;j++) {
        const xc=-2.74+i*pas, d0=j*span/rangs, d1=Math.min(span,d0+span/rangs+(loin?0:.065));
        const r=loin?.115:.117, h=.065, variation=loin?0:(noise(i*19+j*7+s)-.5)*.009;
        const fn=(u,v)=>roof(xc+r*Math.cos(PI*u),d0+(d1-d0)*v,s,.014+h*Math.sin(PI*u)+variation);
        const tuile=tuiles[(i*7+j*3+(s>0?1:0))%tuiles.length];
        surface(tuile,sections,1,fn,()=>[0,1,0]);
        if(!loin) for(let k=0;k<sections;k++) {
          const a=fn(k/sections,1),b=fn((k+1)/sections,1);
          quad(tuile,a,b,add(b,[0,-.018,0]),add(a,[0,-.018,0]),unit([0,slope,s]));
        }
      }
    }
    const faitage=loin?3:9;
    for(let i=0;i<faitage;i++) surface(tuiles[0],loin?2:7,1,(u,v)=>{
      const a=PI*u;return[-2.86+(i+v)*3.79/faitage,rise+.10*Math.sin(a),ridge+.13*Math.cos(a)];
    },()=>[0,1,0]);

    // Treille : deux montants, traverses, branches liées, couronne discontinue.
    const sectionsBois=loin?4:7;
    for(const z of [-1.96,.72]) {
      tube(bois,[[2.63,.1,z],[2.65,1.25,z+.013],[2.62,2.34,z]],loin?.055:[.062,.054,.047],sectionsBois);
      tube(bois,[[.66,2.32,z],[2.69,2.32,z]],.045,sectionsBois);
    }
    tube(bois,[[2.63,2.32,-2.09],[2.63,2.32,.89]],.055,sectionsBois);
    const barres=loin?3:7;
    for(let i=0;i<barres;i++) {
      const x=.84+i*1.73/(barres-1);
      tube(bois,[[x,2.36,-2.08],[x,2.36,.88]],.022,loin?3:5);
    }
    if(!loin) for(const z of [-1.96,.72]) {
      tube(bois,[[2.64,1.91,z],[2.23,2.31,z]],.028,6);
      tube(bois,[[2.64,1.98,z],[2.64,2.31,z+(z<0?.35:-.35)]],.027,6);
    }
    const branches=loin?3:4;
    const cep=[[2.62,.16,-1.92],[2.65,.90,-1.94],[2.60,1.67,-1.92],[2.58,2.24,-1.90]];
    tube(bois,cep,loin?.027:.023,loin?3:5);
    const sarment=(b,t)=>[2.58-1.53*t,2.40+.035*Math.sin(t*7+b),-1.90+t*(.24+b*.74)];
    for(let b=0;b<branches;b++) {
      const points=[cep[cep.length-1]];
      // Le cep grimpe le montant ; les sarments se déploient ensuite sur le bois.
      for(let j=1;j<=(loin?2:6);j++) {
        const t=j/(loin?2:6);
        points.push(sarment(b,t));
      }
      tube(bois,points,loin?.027:.023,loin?3:5);
    }
    const feuilles=loin?10:54;
    for(let i=0;i<feuilles;i++) {
      const t=.12+.84*noise(i*5+101), b=i%branches, c=noise(i*3+47);
      const anchor=sarment(b,t), length=(loin?.28:.16)+c*(loin?.13:.10), angle=noise(i+64)*2*PI;
      const u=unit([Math.cos(angle),-.45+.6*noise(i+81),Math.sin(angle)]),v=unit(cross([0,1,0],u)),n=unit(cross(u,v));
      const center=add(anchor,mul(u,.65*length+.06)),mid=add(center,mul(n,.021));
      // Lobes opposés, limbe plié, pétiole attaché au sarment ; recto et verso.
      const contour=loin?[[-.65,0],[.08,.75],[1,0],[.08,-.75]]:
        [[-.65,0],[-.35,.72],[.10,.47],[.58,.65],[1,0],[.58,-.65],[.10,-.47],[-.35,-.72]];
      const ring=contour.map(([a,d])=>add(center,add(mul(u,a*length),mul(v,d*length))));
      const vertices=[mid,...ring],faces=[];
      for(let j=0;j<ring.length;j++) faces.push([0,j+1,(j+1)%ring.length+1]);
      const p=verts[i%verts.length];
      mesh(p,vertices,faces,()=>n);
      mesh(p,vertices,faces,()=>mul(n,-1));
      if(!loin) {
        const w=mul(v,.003),base=ring[0];
        quad(bois,add(anchor,w),add(base,w),sub(base,w),sub(anchor,w),n);
        quad(bois,add(anchor,w),add(base,w),sub(base,w),sub(anchor,w),mul(n,-1));
      }
    }

    // Barque retournée : coque cintrée, quille, deux plats-bords et bordés.
    const longueur=3.00, centreX=.65, centreZ=2.02;
    function hull(u,v,inner=false) {
      const t=2*u-1,theta=-PI/2+PI*v;
      // Arrière à tableau large, étrave fine : vraie coque et non fuseau symétrique.
      const beam=.02+.38*(Math.sin(PI*u)**.55)+.22*((1-u)**4);
      const depth=.04+.07*((1-u)**2)+.45*(Math.sin(PI*u)**.65);
      const rail=.19+.065*t*t;
      return[centreX+t*longueur/2,rail+(depth-(inner?.024:0))*(Math.max(0,Math.cos(theta))**.82),centreZ+(beam-(inner?.018:0))*Math.sin(theta)];
    }
    const longitud=loin?6:20, travers=loin?4:10;
    surface(coque,longitud,travers,(u,v)=>hull(u,v),p=>[0,.4,p[2]-centreZ]);
    for(const end of [0,1]) {
      const ring=Array.from({length:travers+1},(_,i)=>hull(end,i/travers));
      const center=mul(ring.reduce(add,[0,0,0]),1/ring.length);
      for(let j=0;j<ring.length;j++) tri(coque,center,ring[j],ring[(j+1)%ring.length],[end?1:-1,0,0]);
    }
    if(!loin) {
      surface(bord,10,6,(u,v)=>hull(u,v,true),p=>[0,-.4,centreZ-p[2]]);
      for(const v of [0,1]) {
        const points=[];for(let i=0;i<=12;i++) points.push(hull(i/12,v));
        tube(bord,points,.018,5);
      }
      for(const v of [.18,.33,.67,.82]) {
        const points=[];for(let i=0;i<=12;i++) points.push(add(hull(i/12,v),[0,.005,v<.5?-.004:.004]));
        tube(bord,points,.006,3);
      }
      for(let i=0;i<8;i++) {
        const u=.13+.70*noise(i+90),v=i%2?.79:.21;
        const ring=[[-.025,0],[-.013,.018],[.018,.012],[.035,0],[.008,-.015],[-.022,-.01]];
        const points=ring.map(([a,b])=>add(hull(u+a,v+b),[0,.004,v>.5?.003:-.003]));
        mesh(bord,points,[[0,1,2],[0,2,3],[0,3,4],[0,4,5]],()=>[0,1,v>.5?1:-1]);
      }
    }
    // Quille en bois saillante, avec chants plats et dessus suivant la courbure.
    const k=loin?6:12,quille=(u,v)=>add(hull(u,.5),[0,-.006+.069*v,0]);
    surface(bord,k,1,(u,v)=>add(quille(u,1),[0,0,(v-.5)*.05]),()=>[0,1,0]);
    for(const s of [-1,1]) surface(bord,k,1,(u,v)=>add(quille(u,v),[0,0,s*.025]),()=>[0,0,s]);
    for(const u of [0,1]) quad(bord,add(quille(u,0),[0,0,-.025]),add(quille(u,1),[0,0,-.025]),
      add(quille(u,1),[0,0,.025]),add(quille(u,0),[0,0,.025]),[u?1:-1,0,0]);
    for(const x of [-.22,1.52]) {
      const t=(x-centreX)/(longueur/2),appui=.19+.065*t*t;
      box(bord,x-.09,.10,1.59,x+.09,appui+.002,2.43);
    }

    // Filet suspendu à deux pitons, losanges réellement ajourés et festonnés.
    const nx=loin?3:9, ny=loin?2:6;
    const net=(u,v)=>[.785+.065*Math.sin(PI*u)*Math.sin(PI*v),
      2.11-1.11*v-.14*Math.sin(PI*u),-2.02+.65*u+.055*Math.sin(v*7)];
    for(let i=0;i<=nx;i++) {
      const points=[];
      for(let j=0;j<=ny;j++) points.push(net((i+.30*(j%2))/ (nx+.3),j/ny));
      tube(filet,points,loin?.010:.005,3,false);
    }
    for(let j=0;j<=ny;j++) {
      const points=[];for(let i=0;i<=nx;i++) points.push(net((i+.30*(j%2))/(nx+.3),j/ny));
      tube(filet,points,loin?.010:.005,3,false);
    }
    tube(filet,[net(0,0),net(.5,0),net(1,0)],loin?.012:.011,3);
    if(!loin) {
      for(const z of [-2.02,-1.37]) tube(fer,[[.73,2.11,z],[.82,2.11,z],[.82,2.15,z]],.012,5);
      const flotteur=piece('filets-flotteurs-liege',18.125,[.57,.43,.26]);
      for(let i=0;i<5;i++) {
        const q=net(i/4,.04);
        tube(flotteur,[add(q,[0,-.035,0]),add(q,[0,.035,0])],.025,7);
      }
      // Cordage roulé au sol, sans image ni texture.
      const corde=[];
      for(let i=0;i<=48;i++) {
        const t=i/48,a=t*PI*6,r=.12+.14*t;
        corde.push([1.66+Math.cos(a)*r,.12+.013*t,-1.30+Math.sin(a)*r]);
      }
      tube(filet,corde,.012,3);
    }
    if(!loin) {
      // Usure regroupée au pied du mur, teintes proches de la chaux, sans damier.
      const patines=[piece('murs-chaux-ancienne',23,[.80,.79,.72]),piece('murs-reprises-chaux',23,[.85,.83,.76])];
      const plages=[[-2.32,.31,.29,.16],[-2.03,.22,.21,.10],[-1.96,.43,.15,.13],[-.15,.23,.33,.11],[.31,.39,.18,.17]];
      for(let i=0;i<plages.length;i++) {
        const [cx,cy,rx,ry]=plages[i],ring=[];
        const point=(x,y)=>{
          const u=(x+2.7)/3.42,v=(y-.1)/2.56;
          const h=.003+Math.sin(PI*u)*Math.sin(PI*v)*(.012+.008*(Math.sin(x*7+y*3)+.4*Math.cos(x*17-y*9)));
          return[x,y,1.55+h+.0015];
        };
        for(let j=0;j<11;j++) {
          const a=j*2*PI/11,r=.72+.28*noise(i*23+j);
          ring.push(point(cx+rx*r*Math.cos(a),cy+ry*r*Math.sin(a)));
        }
        for(let j=0;j<ring.length;j++) tri(patines[i%2],point(cx,cy),ring[j],ring[(j+1)%ring.length],[0,0,1]);
      }
    }
    return pieces.filter(p=>p.tri.length);
  }
  B.poste['cabanon'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
