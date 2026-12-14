(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Cadran mécanique de 90 mm, dressé sur y=0, visible depuis le pilote (-x).
  // Les couleurs sont linéaires ; aucune inscription, aucun matériau inventé.
  const CY = .045, TAU = 2 * Math.PI, DEG = Math.PI / 180;
  const PALETTE = {
    boitier: [7.375, [.022, .018, .015]],
    lunette: [1.125, [.115, .077, .044]],
    filet: [1.25, [.34, .24, .14]],
    cadran: [7, [.014, .012, .010]],
    traits: [18.125, [.73, .58, .38]],
    rouge: [17, [.62, .025, .012]],
    aiguille: [16, [.94, .30, .018]],
    moyeu: [1.125, [.10, .075, .05]]
  };
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const point = (x, r, a) => [x, CY + r*Math.cos(a), r*Math.sin(a)];
  const normal = (nx, nr, a) => unit([nx, nr*Math.cos(a), nr*Math.sin(a)]);
  function face(p, a, b, c) {
    const n = unit(cross(sub(b,a), sub(c,a)));
    p.tri.push([a,b,c,n,n,n]);
  }
  // Profil orienté du dos vers la face avant, puis retour si annulaire.
  // Les normales analytiques de révolution lissent les flancs ; aux arêtes
  // franches le profil ne fournit pas de normale et conserve le pli réel.
  function tour(p, profil, n, ferme) {
    const anneaux = profil.map(([x,r]) => r === 0 ? [[x,CY,0]] :
      Array.from({length:n}, (_,i) => point(x,r,TAU*i/n)));
    for (let k=0; k<profil.length-(ferme?0:1); k++) {
      const l=(k+1)%profil.length, a=profil[k], b=profil[l];
      const nx=b[1]-a[1], nr=a[0]-b[0];
      const norm=(v,i)=>normal(v.length===4?v[2]:nx,v.length===4?v[3]:nr,TAU*i/n);
      for (let i=0;i<n;i++) {
        const j=(i+1)%n, A=anneaux[k][a[1]===0?0:i], D=anneaux[k][a[1]===0?0:j];
        const C=anneaux[l][b[1]===0?0:j], E=anneaux[l][b[1]===0?0:i];
        if (b[1]!==0) p.tri.push([A,E,C,norm(a,i),norm(b,i),norm(b,j)]);
        if (a[1]!==0) p.tri.push([A,C,D,norm(a,i),norm(b,j),norm(a,j)]);
      }
    }
  }
  // Prisme fermé dans le plan du cadran, points (rayon, déport tangent).
  function prisme(p, pol, angle, dos, avant) {
    const c=Math.cos(angle), s=Math.sin(angle);
    const anneau=x=>pol.map(([r,t])=>[x,CY+r*c-t*s,r*s+t*c]);
    const a=anneau(dos), b=anneau(avant), n=pol.length;
    for(let i=1;i<n-1;i++) { face(p,a[0],a[i],a[i+1]); face(p,b[0],b[i+1],b[i]); }
    for(let i=0;i<n;i++) { const j=(i+1)%n; face(p,a[i],b[i],b[j]); face(p,a[i],b[j],a[j]); }
  }
  // Secteur rouge en relief, fermé à ses deux extrémités, sans texte.
  function secteur(p, n, debut, fin, ri, ro, dos, avant) {
    const sections=Array.from({length:n+1},(_,i)=>{
      const a=debut+(fin-debut)*i/n;
      return [point(dos,ri,a),point(dos,ro,a),point(avant,ro,a),point(avant,ri,a)];
    });
    for(let i=0;i<n;i++) for(let k=0;k<4;k++) {
      const j=(k+1)%4, a=sections[i], b=sections[i+1];
      face(p,a[k],a[j],b[j]); face(p,a[k],b[j],b[k]);
    }
    const a=sections[0], b=sections[n];
    face(p,a[0],a[2],a[1]); face(p,a[0],a[3],a[2]);
    face(p,b[0],b[1],b[2]); face(p,b[0],b[2],b[3]);
  }
  B.poste['tachymeter'] = {
    placement: { recul:[0,0], pas:.10, souplesse:0, rayon:.045, raccord:0 },
    creer(options) {
      const o=options && typeof options==='object'?options:{}, loin=o.niveau===1;
      // Fraction du régime maximal. Un appel suffit pour orienter l'aiguille ;
      // la pièce aiguille reste distincte, le pivot est (x, .045, 0).
      const regime=Number.isFinite(o.regime)?Math.max(0,Math.min(1,o.regime)):.58;
      const pieces=[], piece=nom=>{
        const [mat,couleur]=PALETTE[nom];
        const p={nom:'poste-tachymeter-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'tachymeter'};
        pieces.push(p); return p;
      };
      const n=loin?16:64;
      tour(piece('boitier'),loin?[[.008,0],[.008,.045],[-.004,.043],[-.004,0]]:
        [[.008,0],[.008,.042],[.006,.045,0,1],[-.002,.0438,.16,1],[-.004,.043],[-.004,0]],n,false);
      tour(piece('lunette'),loin?[[.001,.045],[-.0088,.043,-1,.6],[-.006,.0395,-1,-1]]:
        [[.001,.043],[.0005,.045,0,1],[-.004,.045,0,1],[-.008,.044,-1,.6],[-.009,.042,-1,0],[-.0085,.0404,-1,-.6],[-.006,.0395,0,-1],[-.003,.040]],n,true);
      if(!loin) tour(piece('filet'),[[-.0082,.0436],[-.0091,.0436],[-.0096,.0430,-1,0],[-.0091,.0425]],n,true);
      tour(piece('cadran'),[[ -.004,0],[-.004,.0412],[-.0057,.0412],[-.0057,0]],n,false);
      const traits=piece('traits'), rouge=piece('rouge');
      // Pas décroissant vers midi : lecture plus fine dans la zone centrale.
      const angles=loin?[-135,-93,-48,-15,-5,5,15,48,93,135]:
        [-135,-120,-106,-93,-80,-68,-57,-48,-40,-33,-27,-21,-15,-9,-3,3,9,15,21,27,33,40,48,57,68,80,93,106,120,135];
      const grands=new Set([-135,-93,-48,-15,15,48,93,135]);
      for(const deg of angles) {
        const grand=grands.has(deg), r0=grand?.0298:.0337, r1=.0378, w=grand?.00068:.00032;
        // LOD : prisme triangulaire fermé, 8 triangles par trait.
        const pol=loin?[[r0,0],[r1,-w],[r1,w]]:[[r0,-w*.82],[r1,-w],[r1,w],[r0,w*.82]];
        prisme(deg>=106?rouge:traits,pol,deg*DEG,-.00568,-.00608);
      }
      secteur(rouge,loin?3:12,100*DEG,135*DEG,.0383,.0400,-.00568,-.00622);
      const angle=(-135+270*regime)*DEG;
      prisme(piece('aiguille'),[[-.009,-.00115],[.004,-.00130],[.034,0],[.004,.00130],[-.009,.00115]],angle,-.0065,-.00825);
      tour(piece('moyeu'),loin?[[-.0079,0],[-.0079,.004],[-.009,.004],[-.009,0]]:
        [[-.0079,0],[-.0079,.0047],[-.0088,.0047,0,1],[-.0098,.0038,-1,.5],[-.010,.0032,-1,0],[-.010,0]],loin?8:24,false);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
