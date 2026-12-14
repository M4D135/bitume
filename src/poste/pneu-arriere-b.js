(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'pneu-arriere-b', TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i=0;i<g.length;i++) h = Math.imul(h ^ g.charCodeAt(i),16777619);
      return h >>> 0;
    }
    return 399;
  }
  function rng(s) {
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15),1 | s); t ^= t + Math.imul(t ^ (t >>> 7),61 | t); return ((t ^ (t >>> 14)) >>> 0)/4294967296; };
  }
  // Profil axial fermé (z, rayon) : portée de jante, talon, flanc bombé,
  // épaule progressive et bande de roulement large, presque cylindrique.
  // Les deux flancs ne sont pas des copies miroir.
  const PROFIL = [
    [-.176,.177],[-.193,.181],[-.195,.190],[-.210,.205],[-.217,.228],[-.220,.253],
    [-.217,.278],[-.207,.301],[-.195,.325],[-.174,.336],[-.142,.339],[-.073,.340],
    [.012,.340],[.094,.3398],[.145,.3385],[.180,.334],[.199,.322],[.209,.301],
    [.217,.280],[.220,.253],[.216,.229],[.210,.208],[.194,.191],[.188,.181],
    [.172,.177],[.010,.174]
  ];
  const PROFIL_LOD = [0,2,4,5,7,9,11,13,15,17,19,21,23,25];
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const loin = o.niveau === 1, r = rng(seed(o.graine)), pieces = [];
    function piece(nom, couleur) {
      const p = {nom:'poste-'+NOM+'-'+nom,tri:[],mat:7.25,couleur:couleur.slice(),groupe:NOM};
      pieces.push(p); return p;
    }
    const gomme = piece('carcasse',[.056,.060,.068]);
    const phases = [r()*TAU,r()*TAU,r()*TAU,r()*TAU];
    const n = loin ? 32 : 88, prof = loin ? PROFIL_LOD.map(i=>PROFIL[i]) : PROFIL;
    const m = prof.length, p = [], f = [], normales = [];
    // Ondulations de vulcanisation sous le millimètre, plus un grain fin non périodique.
    // Les extrema nominaux sont conservés sans rendre les deux côtés identiques.
    for (let i=0;i<n;i++) {
      const a = i*TAU/n, c = Math.cos(a), s = Math.sin(a);
      const amplitude = .00034*Math.sin(3*a+phases[0])+.00026*Math.sin(7*a+phases[1]);
      for (let j=0;j<m;j++) {
        const [z0,r0] = prof[j];
        const grain = .00072*(r()-.5);
        const micro = loin ? 0 : grain;
        let rad = Math.min(.340,r0+amplitude+micro);
        let z = z0 + .0007*Math.sin(5*a+phases[2]+j*.71)+.00035*Math.sin(11*a+phases[3]-j*.37)+micro*.6;
        z = Math.max(-.220,Math.min(.220,z));
        if (r0 >= .3398 && (i===n/4 || i===3*n/4 || i===0 || i===n/2)) rad=.340;
        if (z0===-.220 || z0===.220) { if(i===n/4 || i===n/2) z=z0; }
        p.push([rad*c,.340+rad*s,z]); normales.push([0,0,0]);
      }
    }
    // Le profil du tore n'est pas étoilé : orientation paramétrique, pas de test
    // contre le centre du pneu (qui inverserait les faces du passage de jante).
    for(let i=0;i<n;i++) for(let j=0;j<m;j++) {
      const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
      if ((i+j)%2) f.push([a,b,d],[b,c,d]); else f.push([a,b,c],[a,c,d]);
    }
    // Moyenne pondérée par angle : lissage du flanc jusqu'au talon, y compris la couture.
    for(const t of f) {
      const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let k=0;k<3;k++) {
        const i=t[k],u=sub(p[t[(k+1)%3]],p[i]),v=sub(p[t[(k+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let l=0;l<3;l++) normales[i][l]+=face[l]*w;
      }
    }
    const ns=normales.map(unit);
    for(const t of f) gomme.tri.push([...t.map(i=>p[i]),...t.map(i=>ns[i])]);
    if(loin) return pieces;
    // Très petits volumes d'usure affleurants, pas de rainure de pneu routier.
    // Ils sont projetés sur les triangles réels (évite les détails flottants).
    const usure=piece('gomme-arrachee',[.075,.074,.073]);
    const depot=piece('poussiere-talon',[.096,.082,.065]);
    const satine=piece('gomme-frottee',[.048,.051,.056]);
    function eclat(piece,i,j,u,v,l,w,h) {
      const t=f[2*(i*m+j)+(r()<.5?0:1)], a=p[t[0]],b=p[t[1]],c=p[t[2]];
      if(u+v>.91) {const k=.91/(u+v);u*=k;v*=k;}
      const q=a.map((x,k)=>x*(1-u-v)+b[k]*u+c[k]*v);
      const normal=unit(cross(sub(b,a),sub(c,a)));
      const tang=unit(sub(b,a)), bit=cross(normal,tang), phi=r()*TAU;
      const e=tang.map((x,k)=>x*Math.cos(phi)+bit[k]*Math.sin(phi));
      const d=cross(normal,e), centre=q.map((x,k)=>x-normal[k]*h*.06);
      // Lentille irrégulière fermée, sommet positif à la surface, base noyée.
      const s=[centre.map((x,k)=>x+normal[k]*h),centre.map((x,k)=>x-normal[k]*h)];
      const norm=[normal,normal.map(x=>-x)];
      for(let k=0;k<4;k++) {
        const alpha=k*TAU/4, v=.78+.36*r();
        s.push(centre.map((x,j)=>x+v*(e[j]*l*Math.cos(alpha)+d[j]*w*Math.sin(alpha))));
        norm.push(unit(e.map((x,j)=>x*Math.cos(alpha)/l+d[j]*Math.sin(alpha)/w)));
      }
      for(let k=0;k<4;k++) {
        const a=2+k,b=2+(k+1)%4;
        for(const t of [[0,a,b],[1,b,a]]) piece.tri.push([...t.map(i=>s[i]),...t.map(i=>norm[i])]);
      }
    }
    // Rares petites plages d'abrasion de longueur et d'orientation variables.
    // Réparties sans grille, avec des amas plus chargés sur une partie du flanc.
    for(let k=0;k<64;k++) {
      let i=Math.floor(r()*n); if(Math.abs(i-3*n/4)<3) i=(i+7)%n;
      const j=9+Math.floor(r()*7);
      eclat(k%3===0?satine:usure,i,j,.12+.53*r(),.1+.47*r(),.0024+.0060*r(),.0012+.0021*r(),.00032+.00050*r());
    }
    for(let k=0;k<48;k++) {
      const i=Math.floor((k<13 ? .17+.25*r() : r())*n),j=k%2===0?1+Math.floor(r()*3):21+Math.floor(r()*3);
      eclat(depot,i,j,.16+.55*r(),.12+.40*r(),.0015+.0038*r(),.00085+.0018*r(),.00024+.00042*r());
    }
    return pieces;
  }
  B.poste[NOM] = {placement:{recul:[0,0],pas:.68,souplesse:0,rayon:.34,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
