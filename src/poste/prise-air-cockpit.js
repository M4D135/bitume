(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'prise-air-cockpit', TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v=>v/Math.hypot(...a));
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  function empreinte(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 46;
    let h=2166136261;
    for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  // Profil annulaire fermé : lèvre extérieure, raccord arrière, conduit intérieur.
  // L'ordre des anneaux donne une normale sortante même dans le conduit concave.
  function conduit(p,z,profil,n) {
    const m=profil.length, points=[], faces=[], normales=[];
    for(const [x,y,a,b] of profil) for(let j=0;j<n;j++) {
      const t=TAU*j/n;
      points.push([x,y+b*Math.sin(t),z+a*Math.cos(t)]);
      normales.push([0,0,0]);
    }
    for(let k=0;k<m;k++) for(let j=0;j<n;j++) {
      const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%m)*n+(j+1)%n,d=((k+1)%m)*n+j;
      faces.push([a,b,d],[b,c,d]);
    }
    for(const f of faces) {
      const v=f.map(i=>points[i]), normal=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));
      for(let j=0;j<3;j++) {
        const u=sub(v[(j+1)%3],v[j]),w=sub(v[(j+2)%3],v[j]);
        const a=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        for(let l=0;l<3;l++) normales[f[j]][l]+=a*normal[l];
      }
    }
    const ns=normales.map(unit);
    for(const f of faces) p.tri.push([...f.map(i=>points[i]),...f.map(i=>ns[i])]);
  }
  // Prismes fermés, arêtes franches sur les tôles et extrémités de fils.
  // Les quatre sommets de chaque section se suivent dans le même sens.
  function prisme(p,a,b) {
    const v=a.concat(b),centre=[0,0,0],m=a.length;
    for(const q of v) for(let k=0;k<3;k++) centre[k]+=q[k]/v.length;
    const faces=[a.map((_,i)=>i),b.map((_,i)=>i+m)];
    for(let i=0;i<m;i++){const j=(i+1)%m;faces.push([i,i+m,j+m,j]);}
    for(let f of faces) {
      let n=unit(cross(sub(v[f[1]],v[f[0]]),sub(v[f[2]],v[f[0]])));
      if(dot(n,sub(v[f[0]],centre))<0){f=f.slice().reverse();n=n.map(x=>-x);}
      for(let i=1;i<f.length-1;i++) p.tri.push([v[f[0]],v[f[i]],v[f[i+1]],n,n,n]);
    }
  }
  function fil(p,a,b,r,n=4) {
    const w=unit(sub(b,a)),u=[1,0,0],v=unit(cross(w,u));
    const section=c=>Array.from({length:n},(_,j)=>{const t=TAU*j/n;return c.map((x,i)=>x+r*(Math.cos(t)*u[i]+Math.sin(t)*v[i]));});
    prisme(p,section(a),section(b));
  }
  function boite(p,x0,x1,y0,y1,z0,z1) {
    const s=x=>[[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]];
    prisme(p,s(x0),s(x1));
  }
  function guide(p,z,x0,x1,y0,y1,largeur,ep,loin=false,sortie=largeur*.76) {
    const s=(x,y,w)=>loin?[[x,y-ep,z-w],[x,y+ep,z],[x,y-ep,z+w]]:[[x,y-ep,z-w],[x,y+ep,z-w],[x,y+ep,z+w],[x,y-ep,z+w]];
    prisme(p,s(x0,y0,largeur),s(x1,y1,sortie));
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.44,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const h=empreinte(o.graine), patine=((h^(h>>>16))&255)/255;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const coque=piece('conduits',7.125,[.019+.004*patine,.022+.004*patine,.025+.004*patine]);
      const grille=piece('grilles',1.125,[.21,.23,.24]);
      const deflecteur=piece('guides-son',7.375,[.033,.035,.038]);
      const socle=loin?null:piece('fixations',1.125,[.18,.19,.20]);
      const centre=.145;
      // Demi-axes intérieurs de bouche : 150 × 100 mm ; débouché arrière rétréci.
      const profil=loin?[
        [.20,centre,.166,.116],[-.18,.065,.079,.065],
        [-.18,.065,.065,.051],[.20,centre,.150,.100]
      ]:[
        [.20,centre,.157,.107],[.191,centre,.166,.116],[-.075,.102,.115,.083],
        [-.18,.065,.079,.065],[-.18,.065,.065,.051],[-.075,.102,.101,.069],
        [.20,centre,.150,.100]
      ];
      for(const z of [-.23,.23]) {
        conduit(coque,z,profil,loin?8:24);
        if(loin) {
          fil(grille,[.178,.043,z],[.178,.237,z],.003,3);
          fil(grille,[.174,.140,z-.149],[.174,.140,z+.149],.003,3);
          guide(deflecteur,z,.125,-.105,.104,.080,.132,.0025,true,.085);
          continue;
        }
        // Deux nappes de fil métallique séparées en profondeur, découpées à l'ellipse.
        for(let i=-6;i<=6;i++) {
          const dz=i*.021,dy=.100*Math.sqrt(1-(dz/.150)**2);
          fil(grille,[.176,.141-dy,z+dz],[.176,.141+dy,z+dz],.0013);
        }
        for(let i=-3;i<=3;i++) {
          const dy=i*.025,dz=.150*Math.sqrt(1-(dy/.100)**2);
          fil(grille,[.174,.141+dy,z-dz],[.174,.141+dy,z+dz],.0013);
        }
        // Deux guides en chicane ; pas de bouchon opaque ni de son synthétisé.
        guide(deflecteur,z,.13,.025,.104,.131,.132,.0025,false,.113);
        guide(deflecteur,z,-.012,-.125,.159,.080,.091,.0025,false,.085);
        boite(socle,-.155,.10,0,.032,z-.055,z+.055);
        for(const x of [-.13,.075]) for(const d of [-.060,.060])
          boite(socle,x-.010,x+.010,.001,.010,z+d-.010,z+d+.010);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
