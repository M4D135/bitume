(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'ailerons-braques';
  const INCIDENCE = 3 * Math.PI / 180;
  const C = Math.cos(INCIDENCE), S = Math.sin(INCIDENCE);
  const CORDE = .30, PORTEE = .60, RACINE = .32, JOINT = .055;
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, k) => a.map(v => v * k);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const rot = (x, y, z) => [C*x-S*y, S*x+C*y, z];
  const mix = (a, b, t) => a + (b-a)*t;
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i=0; i<g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function grain(g) {
    g = Math.imul(g ^ (g >>> 16), 0x7feb352d);
    g = Math.imul(g ^ (g >>> 15), 0x846ca68b);
    return ((g ^ (g >>> 16)) >>> 0) / 4294967296;
  }
  // Profil inversé : rayon d'attaque continu, ventre inférieur, fuite de 1,4 mm.
  // Les deux matériaux se rencontrent exactement sur la même section à 5,5 %.
  function profil(t, signe) {
    const ep = 5*.085*CORDE*(.2969*Math.sqrt(t)-.1260*t-.3516*t*t+.2843*t*t*t-.1036*t*t*t*t) + .0007*t;
    return -.006*Math.sin(Math.PI*t) + signe*ep;
  }
  function station(z, echelle, epaisseur, balayage) { return {z,echelle,epaisseur,balayage}; }
  function point(st, t, signe, cote) {
    return rot((.5-t)*CORDE*st.echelle + st.balayage, profil(t,signe)*st.epaisseur, cote*(RACINE+st.z));
  }
  function triangle(p, a,b,c, na,nb,nc) {
    const face = cross(sub(b,a),sub(c,a));
    if (dot(face,add(add(na,nb),nc)) < 0) p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd) {
    triangle(p,a,b,c,na,nb,nc); triangle(p,a,c,d,na,nc,nd);
  }
  function contour(avant, n) {
    const liste=[];
    for (let i=0;i<=n;i++) {
      const u=i/n, t=avant ? JOINT*u*u : mix(JOINT,1,(1-Math.cos(Math.PI*u))*.5);
      liste.push([t,1]);
    }
    for (let i=n;i>=(avant?1:0);i--) liste.push([liste[i][0],-1]);
    return liste;
  }
  function aile(p, st, cote, avant, n) {
    const section = contour(avant,n), m=section.length;
    const anneaux=st.map(a=>section.map(([t,s])=>point(a,t,s,cote)));
    function normale(k,j) {
      const [t,s]=section[j];
      const a=st[k], b=st[Math.max(0,k-1)], c=st[Math.min(st.length-1,k+1)];
      if (t===0) return rot(1,0,0);
      const t0=Math.max(0,t-1e-5),t1=Math.min(1,t+1e-5);
      const corde=sub(point(a,t1,s,cote),point(a,t0,s,cote));
      const envergure=sub(point(c,t,s,cote),point(b,t,s,cote));
      return mul(unit(cross(corde,envergure)),s*cote);
    }
    const normales=st.map((_,k)=>section.map((_,j)=>normale(k,j)));
    for (let k=0;k<st.length-1;k++) for (let j=0;j<m;j++) {
      const l=(j+1)%m, a=anneaux[k][j],b=anneaux[k][l],c=anneaux[k+1][l],d=anneaux[k+1][j];
      const fermeture=section[j][0]===section[l][0];
      if (fermeture) {
        // Joint inox/carbone interne ou tranche arrière : arête franche.
        const vers=avant || section[j][0]===1 ? -1 : 1;
        let n=unit(cross(sub(b,a),sub(d,a)));
        if(dot(n,rot(vers,0,0))<0)n=mul(n,-1);
        quad(p,a,b,c,d,n,n,n,n);
      } else {
        quad(p,a,b,c,d,normales[k][j],normales[k][l],normales[k+1][l],normales[k+1][j]);
      }
    }
    // Saumons fermés avec pli net ; pas de lissage transversal sur la tranche.
    for (const k of [0,st.length-1]) {
      const n=[0,0,cote*(k===0?-1:1)];
      const t=avant?JOINT*.55:.44;
      const centre=mul(add(point(st[k],t,1,cote),point(st[k],t,-1,cote)),.5);
      for(let j=0;j<m;j++)triangle(p,centre,anneaux[k][j],anneaux[k][(j+1)%m],n,n,n);
    }
  }
  // Têtes de fixation à épaulement arrondi et empreinte hexagonale creuse.
  function vis(p,cote,t,n,st) {
    const centre=point(st,t,1,cote), rayons=[.006,.006,.0048,.0025,.0020], hauteurs=[-.002,.0004,.0016,.0016,.00065];
    const anneaux=rayons.map((r,k)=>Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n;
      // Les milieux des six côtés de l'empreinte sont alignés sur leurs sommets.
      const rr=k>=3 && i%2 ? r*Math.cos(Math.PI/6) : r;
      return add(centre,rot(rr*Math.cos(a),hauteurs[k],rr*Math.sin(a)));
    }));
    const radial=(i,h)=>{const a=i*2*Math.PI/n;return unit(rot(Math.cos(a),h,Math.sin(a)));};
    for(let k=0;k<4;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n;
      let ns;
      if(k===0)ns=[radial(j,0),radial(l,0),radial(l,0),radial(j,0)];
      else if(k===1)ns=[radial(j,.3),radial(l,.3),radial(l,1.3),radial(j,1.3)];
      else if(k===2)ns=Array(4).fill(rot(0,1,0));
      else {
        let nrm=unit(cross(sub(anneaux[k][l],anneaux[k][j]),sub(anneaux[k+1][j],anneaux[k][j])));
        if(dot(nrm,rot(0,1,0))<0)nrm=mul(nrm,-1);
        ns=Array(4).fill(nrm);
      }
      quad(p,anneaux[k][j],anneaux[k][l],anneaux[k+1][l],anneaux[k+1][j],...ns);
    }
    for(const k of [0,4]){
      const nrm=rot(0,k===0?-1:1,0), a=add(centre,rot(0,hauteurs[k],0));
      for(let j=0;j<n;j++)triangle(p,a,anneaux[k][j],anneaux[k][(j+1)%n],nrm,nrm,nrm);
    }
  }
  B.poste[NOM] = {
    placement: { recul:[0,0], pas:1.9, souplesse:0, rayon:1, raccord:0 },
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, g=graineEntiere(o.graine);
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const st=loin?[station(0,.98,1.05,0),station(.30,1,1,0),station(PORTEE,.91,.80,-.006)]:[
        station(0,.98,1.05,0),station(.014,1,1.05,0),station(.055,1,1.02,0),station(.30,1,1,0),
        station(.54,1,.97,0),station(.586,.975,.87,-.002),station(PORTEE,.91,.80,-.006)];
      for(const cote of [-1,1]){
        const nom=cote<0?'gauche':'droite';
        const v=grain(g)*.003;
        const carbone=piece(nom+'-carbone',7.125,[.019+v,.021+v,.024+v]);
        const inox=piece(nom+'-attaque-inox',1.125,[.49,.51,.53]);
        aile(carbone,st,cote,false,loin?5:20);
        aile(inox,st,cote,true,loin?3:8);
        if(!loin){
          const fixation=piece(nom+'-fixations-inox',1.25,[.41,.43,.45]);
          for(const t of [.27,.70])vis(fixation,cote,t,12,station(.035,1,mix(1.05,1.02,(.035-.014)/(.055-.014)),0));
        }
      }
      // Origine locale sur le point bas, sans socle ni géométrie de carrosserie.
      const sommets=new Set(); let bas=Infinity;
      for(const p of pieces)for(const tr of p.tri)for(let i=0;i<3;i++){sommets.add(tr[i]);bas=Math.min(bas,tr[i][1]);}
      for(const p of sommets)p[1]-=bas;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
