(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Couronne en aluminium graphite, moyeu fixe et index ambre. Axe +y.
  // Les dimensions de fabrication ci-dessous sont en mm, export en m.
  const TAU = 2 * Math.PI, PAS = TAU / 48;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const angleNormalise = a => ((a % TAU) + TAU) % TAU;
  const distanceAngle = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  function angleEffectif(angle, crantee) {
    const a = angleNormalise(Number.isFinite(angle) ? angle : 0);
    return crantee ? angleNormalise(Math.round(a/PAS)*PAS) : a;
  }
  function piece(nom, mat, couleur, groupe) {
    return { nom: 'poste-molette-rotative-' + nom, tri: [], mat, couleur, groupe: 'molette-rotative-'+groupe };
  }
  // Normales pondérées par angle, indépendantes de la diagonale des quads.
  // Les seuls replis sont les angles très aigus de l'encoche et des dents.
  function maillage(p, points, faces) {
    const sums = points.map(() => [0,0,0]), normals = [];
    for (const f of faces) {
      const a = points[f[0]], b = points[f[1]], c = points[f[2]];
      const n = unit(cross(sub(b,a), sub(c,a))); normals.push(n);
      for (let j=0;j<3;j++) {
        const i=f[j], u=sub(points[f[(j+1)%3]],points[i]), v=sub(points[f[(j+2)%3]],points[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for (let k=0;k<3;k++) sums[i][k]+=n[k]*w;
      }
    }
    const ns=sums.map(unit);
    faces.forEach((f,i)=>{
      const n=normals[i], plat=Math.abs(n[1])>1-1e-10;
      const denture=p.groupe==='molette-rotative-rotatif'&&Math.abs(n[1])<1e-8&&f.every(j=>Math.hypot(points[j][0],points[j][2])>.009);
      p.tri.push([...f.map(j=>points[j]),...f.map(j=>{
        if(plat) return n;
        // Stries usinées : flancs verticaux francs, sommets légèrement adoucis.
        const lisse=denture?unit([.72*n[0]+.28*ns[j][0],0,.72*n[2]+.28*ns[j][2]]):ns[j];
        return dot(lisse,n)>1e-6?lisse:n;
      })]);
    });
  }
  const cercle = n => Array.from({length:n},(_,i)=>i*TAU/n);
  function revolution(p, angles, profil, rotation, ferme) {
    const n=angles.length, points=[], faces=[];
    for (const [rayon,y] of profil) for (let i=0;i<n;i++) {
      const a=angles[i]+rotation, r=typeof rayon==='function'?rayon(angles[i],i):rayon;
      points.push([r*Math.cos(a)/1000,y/1000,r*Math.sin(a)/1000]);
    }
    const m=profil.length;
    for (let k=0;k<(ferme?m:m-1);k++) for (let i=0;i<n;i++) {
      const j=(i+1)%n, a=k*n+i, d=k*n+j, b=((k+1)%m)*n+i, c=((k+1)%m)*n+j;
      faces.push([a,b,c],[a,c,d]);
    }
    if (!ferme) {
      const bas=points.push([0,profil[0][1]/1000,0])-1;
      const haut=points.push([0,profil[m-1][1]/1000,0])-1;
      for (let i=0;i<n;i++) {
        const j=(i+1)%n; faces.push([bas,i,j],[haut,(m-1)*n+j,(m-1)*n+i]);
      }
    }
    maillage(p,points,faces);
  }
  // Un prisme à coins coupés, avec chanfrein sur le verre/pigment ambre.
  function index(p, loin) {
    const contour=loin?[[3.85,-.43],[5.86,-.31],[5.86,.31],[3.85,.43]]:
      [[3.83,-.30],[3.98,-.45],[5.71,-.33],[5.86,-.21],[5.86,.21],[5.71,.33],[3.98,.45],[3.83,.30]];
    const points=[], faces=[], n=contour.length;
    const profil=loin?[[1,6.65],[1,6.94]]:[[1,6.65],[1,6.88],[.82,7.02]];
    for(const [s,y] of profil) for(const [x,z] of contour) points.push([(4.85+(x-4.85)*s)/1000,y/1000,z*s/1000]);
    for(let k=0;k<profil.length-1;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n,a=k*n+i,b=(k+1)*n+i,c=(k+1)*n+j,d=k*n+j;
      faces.push([a,b,c],[a,c,d]);
    }
    const t=(profil.length-1)*n;
    for(let i=1;i<n-1;i++) faces.push([0,i,i+1],[t,t+i+1,t+i]);
    maillage(p,points,faces);
  }
  B.poste['molette-rotative'] = {
    placement: { recul:[0,0], pas:.03, souplesse:0, rayon:.011, raccord:0 },
    // angle en radians, sens +x vers +z. crantee=true : 48 positions à 7,5°.
    // Le moyeu, l'embase et l'index sont immobiles ; seule la couronne tourne.
    // Pas de texte, ni état partagé. Saison et vent sans effet sur cette pièce.
    angleEffectif,
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const rotation=angleEffectif(o.angle,o.crantee===true);
      const base=piece('embase',7.375,[.035,.029,.024],'fixe');
      const moyeu=piece('moyeu',17,[.055,.041,.032],'fixe');
      const rotor=piece('couronne',1.125,[.092,.074,.058],'rotatif');
      const repere=piece('index-ambre',18.125,[1,.42,.035],'fixe');
      revolution(base,cercle(loin?12:24),loin?[[10.1,0],[10.45,1.65]]:
        [[9.75,0],[10.45,.32],[10.45,1.30],[10.10,1.65]],0,false);
      revolution(moyeu,cercle(loin?12:24),loin?[[6.25,1.7],[6.25,6.70]]:
        [[5.95,1.65],[6.25,1.95],[6.25,6.36],[5.95,6.70]],0,false);
      let angles;
      if(loin) angles=[0,.12,...cercle(12).slice(1),TAU-.12];
      else angles=Array.from({length:144},(_,i)=>(Math.floor(i/3)+[0,.24,.76][i%3])*PAS);
      const dent=(creux,crete)=>(a,i)=>loin?crete:i%3===0?creux:crete;
      const encoche=a=>6.85+1.65*Math.max(0,1-Math.max(0,distanceAngle(a)-.032)/.105);
      revolution(rotor,angles,loin?[[6.85,2.0],[10.45,2.0],[11,2.55],[10.45,7.0],[encoche,7.0]]:
        [[6.85,2.0],[dent(9.98,10.45),2.0],[dent(10.47,11),2.55],[dent(10.47,11),6.22],[dent(10.27,10.45),7.0],[encoche,7.0]],rotation,true);
      index(repere,loin);
      return [base,moyeu,rotor,repere];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
