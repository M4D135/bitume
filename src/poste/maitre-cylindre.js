(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'maitre-cylindre';
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,k) => a.map(v => v*k);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const palette = {
    corps:[1.125,[.47,.49,.50]], piston:[1.25,[.66,.68,.70]],
    joint:[7.25,[.021,.022,.023]], support:[1.125,[.34,.36,.37]],
    liquide:[17,[.62,.49,.25]], cuves:[17,[.72,.76,.70]],
    bouchons:[7.375,[.035,.037,.036]], raccords:[1.25,[.48,.49,.47]],
    purge:[1.25,[.51,.50,.46]], durites:[7.25,[.027,.029,.030]],
    vis:[1.25,[.53,.55,.56]]
  };
  // Prismes fermés, profil convexe ou succession de sections. Le sens de
  // parcours est antihoraire vu depuis le bout positif de l'axe.
  // Les flancs sont lissés, les fonds restent plans comme les faces usinées.
  function solide(piece, anneaux) {
    const n=anneaux[0].length, m=anneaux.length;
    const faces=[], normales=anneaux.map(r=>r.map(()=>[0,0,0]));
    const p=(a,b)=>anneaux[a][b];
    function face(a,b,c) {
      const v=[p(...a),p(...b),p(...c)], f=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));
      [a,b,c].forEach((q,i)=>{
        const u=sub(v[(i+1)%3],v[i]), w=sub(v[(i+2)%3],v[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        normales[q[0]][q[1]]=add(normales[q[0]][q[1]],mul(f,angle));
      });
      faces.push({ids:[a,b,c],f});
    }
    for(let k=0;k<m-1;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      face([k,i],[k,j],[k+1,j]); face([k,i],[k+1,j],[k+1,i]);
    }
    for(const {ids,f} of faces) {
      const ns=ids.map(([k,i])=>unit(normales[k][i]));
      // Au pli d'un épaulement aigu, ne jamais retourner une normale.
      const facette = piece.nom.endsWith('-raccords') || piece.nom.endsWith('-vis');
      piece.tri.push([...ids.map(q=>p(...q)),...ns.map(v=>!facette&&dot(v,f)>1e-8?v:f)]);
    }
    const plat=(a,b,c)=>{const f=unit(cross(sub(b,a),sub(c,a)));piece.tri.push([a,b,c,f,f,f]);};
    for(let i=1;i<n-1;i++) {
      plat(p(0,0),p(0,i+1),p(0,i)); plat(p(m-1,0),p(m-1,i),p(m-1,i+1));
    }
  }
  function repere(w) {
    const u=unit(cross(Math.abs(w[0])>.85?[0,0,1]:[1,0,0],w));
    return [u,cross(w,u)];
  }
  function rond(piece, depart, fin, profil, n, phase=0) {
    const w=unit(sub(fin,depart)), [u,v]=repere(w);
    solide(piece,profil.map(([t,r])=>{
      const c=add(depart,mul(sub(fin,depart),t));
      return Array.from({length:n},(_,i)=>{
        const a=phase+i*TAU/n;
        return add(c,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));
      });
    }));
  }
  // Coupe octogonale à coins rabattus (ou rectangle au LOD), axe +Y.
  function boite(piece,x,z,rx,rz,profil,detail) {
    const b=.74;
    const section=detail?[[1,b],[b,1],[-b,1],[-1,b],[-1,-b],[-b,-1],[b,-1],[1,-b]]:[[1,1],[-1,1],[-1,-1],[1,-1]];
    // Le plan x/z doit être parcouru dans le sens opposé pour l'axe +Y.
    solide(piece,profil.map(([y,s])=>section.map(([a,c])=>[x+a*rx*s,y,z-c*rz*s])));
  }
  function tuyau(piece,chemin,r,n) {
    solide(piece,chemin.map((c,k)=>{
      const w=unit(sub(chemin[Math.min(k+1,chemin.length-1)],chemin[Math.max(0,k-1)]));
      // Les courbes restent dans un demi-espace : le repère ne bascule pas.
      const u=unit(cross([0,1,0],w)),v=cross(w,u);
      return Array.from({length:n},(_,i)=>{
        const a=TAU*i/n; return add(c,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));
      });
    }));
  }
  function graineEntiere(g) {
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:.32,souplesse:0,rayon:.14,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const pieces=[], index=Object.create(null);
      const g=graineEntiere(o.graine), variation=((Math.imul(g^0x9e3779b9,0x85ebca6b)>>>0)/4294967296-.5)*.045;
      const piece=nom=>{
        if(!index[nom]){const [mat,c]=palette[nom];const couleur=c.map(v=>Math.max(0,Math.min(1,v*(1+(nom==='liquide'?variation:0)))));index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(index[nom]);}
        return index[nom];
      };
      const axeA=[-.075,.026,0],axeB=[.075,.026,0];
      // Le corps de tandem fait exactement 150 mm. Collerette à l'arrière,
      // alésage de sortie et chanfreins tournés. La collerette touche y=0.
      rond(piece('corps'),axeA,axeB,loin?[[0,.026],[1,.026]]:[[0,.023],[.025,.026],[.15,.026],[.19,.020],[.92,.020],[.98,.017],[1,.016]],loin?6:12);
      rond(piece('piston'),[-.105,.026,0],[-.074,.026,0],loin?[[0,.006],[1,.006]]:[[0,.0055],[.12,.0065],[.82,.0065],[1,.009]],loin?3:8);
      if(!loin){
        rond(piece('joint'),[-.081,.026,0],[-.073,.026,0],[[0,.011],[1,.011]],8);
        solide(piece('support'),[-.066,-.056].map(x=>[[.051,-.020],[.051,.020],[.026,.038],[0,.020],[0,-.020],[.026,-.038]].map(([y,z])=>[x,y,z])));
        for(const z of [-.031,.031])rond(piece('vis'),[-.069,.026,z],[-.065,.026,z],[[0,.0045],[1,.0045]],6);
      }
      for(const x of [-.032,.030]){
        // Liquide ambré sous le ménisque et plastique translucide simulé par
        // deux couleurs opaques : le registre ne possède pas de matière alpha.
        if(loin){
          boite(piece('cuves'),x,0,.021,.020,[[.050,1],[.085,1]],false);
          boite(piece('bouchons'),x,0,.017,.017,[[.085,1],[.092,1]],false);
        }else{
          rond(piece('raccords'),[x,.044,0],[x,.058,0],[[0,.009],[1,.009]],6);
          boite(piece('liquide'),x,0,.021,.020,[[.054,.60],[.060,1],[.069,1]],true);
          boite(piece('cuves'),x,0,.021,.020,[[.069,1],[.079,1],[.086,.73]],true);
          rond(piece('bouchons'),[x,.085,0],[x,.093,0],[[0,.0165],[1,.0155]],12);
        }
      }
      rond(piece('purge'),[.065,.042,.011],[.067,.065,.016],loin?[[0,.0045],[1,.0045]]:[[0,.006],[.35,.006],[1,.003]],loin?3:6);
      for(const x of [-.014,.042]){
        if(!loin)rond(piece('raccords'),[x,.026,.017],[x,.026,.034],[[0,.007],[1,.007]],6);
        const d=x<0?.024:.032;
        const chemin=loin?[[x,.026,.020],[x+d,.010,.073]]:[[x,.026,.032],[x,.026,.046],[x+.003,.025,.059],[x+d*.52,.016,.070],[x+d,.010,.073]];
        tuyau(piece('durites'),chemin,.0045,loin?3:6);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
