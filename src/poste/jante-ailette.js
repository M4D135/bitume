(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, NOM = 'jante-ailette';
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
  const pt = (r,a,z) => [r*Math.cos(a),.2+r*Math.sin(a),z];
  function teinte(g) {
    let h=46;
    if(typeof g==='number' && Number.isFinite(g)) h=g>>>0;
    else if(typeof g==='string') { h=2166136261; for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619); }
    h=Math.imul(h^(h>>>16),0x7feb352d); h=Math.imul(h^(h>>>15),0x846ca68b);
    return .97+.06*((h^(h>>>16))>>>0)/4294967295;
  }
  // Chaque arête de la fonderie est partagée : le voile ajouré, le moyeu
  // et la jante forment un seul solide, sans faces internes ni pièces collées.
  function mesh() {
    const p=[], f=[];
    const v=a=>{p.push(a);return p.length-1;};
    const t=(a,b,c)=>f.push([a,b,c]);
    const q=(a,b,c,d,rev=false)=>{ if(rev){t(a,c,b);t(a,d,c);}else{t(a,b,c);t(a,c,d);} };
    function finir(piece, seuil=-1) {
      const nn=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
      const adj=p.map(()=>[]);
      f.forEach((face,k)=>face.forEach((i,j)=>{
        const a=sub(p[face[(j+1)%3]],p[i]), b=sub(p[face[(j+2)%3]],p[i]);
        adj[i].push([k,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
      }));
      // Normales par angle de coin, arêtes usinées préservées. Un coin de
      // transition ne doit jamais éclairer le revers de sa propre face.
      piece.tri=f.map((face,k)=>{
        const n=nn[k];
        return [...face.map(i=>p[i]),...face.map(i=>{
          const s=[0,0,0];
          for(const [j,w] of adj[i]) if(dot(n,nn[j])>=seuil) for(let d=0;d<3;d++) s[d]+=w*nn[j][d];
          const l=unit(s);
          return dot(l,n)>.06?l:n;
        })];
      });
    }
    return {p,v,t,q,finir};
  }
  function creer(options) {
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    const S=loin?4:12, K=loin?1:3, N=5*S, m=mesh(), c=teinte(o.graine);
    const metal={nom:'poste-'+NOM+'-magnesium',tri:[],mat:1.125,couleur:[.245*c,.247*c,.232*c],groupe:NOM};
    const ecrou={nom:'poste-'+NOM+'-ecrou',tri:[],mat:1.25,couleur:[.52,.54,.56],groupe:NOM};
    // Phase de la jante extérieure exacte : diamètre 400 mm, axe z,
    // contact inférieur à y=0. Le voile a un déport et un vrillage progressifs.
    function angle(i,w,phase) {
      const j=i%S, secteur=Math.floor(i/S), a=TAU/5;
      return -Math.PI/2+secteur*a+phase+(j<=K?w*j/K:w+(a-w)*(j-K)/(S-K));
    }
    function anneau(r,z,w,phase=0) {return Array.from({length:N},(_,i)=>m.v(pt(r,angle(i,w,phase),z)));}
    const W=.16, H=.68, PH=-.42, U=TAU*K/N;
    // [rayon, z, ouverture angulaire]. Talons de pneu, gorge, rebords
    // chanfreinés et fût à l'arrière. Les deux extrémités sont les ancrages.
    const profilJ=loin?[
      [.174,.043,W],[.200,.058,U],[.200,-.080,U],[.174,.008,W]
    ]:[
      [.174,.043,W],[.184,.052,W],[.193,.061,U],[.198,.061,U],
      [.200,.058,U],[.200,.048,U],[.193,.044,U],[.193,-.065,U],
      [.200,-.073,U],[.200,-.080,U],[.195,-.084,U],[.182,-.078,U],[.174,.008,W]
    ];
    const J=profilJ.map(([r,z,w])=>anneau(r,z,w));
    // Moyeu bombé, alésage traversant et face arrière conique.
    const profilH=loin?[[.054,.045],[.018,.068],[.018,-.017],[.054,.008]]:[
      [.054,.045],[.040,.063],[.030,.070],[.020,.071],
      [.018,.067],[.018,-.017],[.029,-.021],[.045,-.009],[.054,.008]
    ];
    const C=profilH.map(([r,z])=>anneau(r,z,H,PH));
    function profil(rows,rev) {
      for(let j=0;j<rows.length;j++) {
        const a=rows[j],b=rows[(j+1)%rows.length], fermeture=j===rows.length-1;
        for(let i=0;i<N;i++) {
          if(fermeture && i%S<K) continue;
          const k=(i+1)%N; m.q(a[i],b[i],b[k],a[k],rev);
        }
      }
    }
    profil(J,false);profil(C,true);
    // Cinq ailettes effilées. Section cambrée, bord d'attaque épais,
    // bord de fuite aminci. La face arrière suit le vrillage de la face avant.
    for(let s=0;s<5;s++) {
      const i=s*S, debut=C[0].slice(i,i+K+1), fin=J[0].slice(i,i+K+1);
      const debutAr=C[C.length-1].slice(i,i+K+1),finAr=J[J.length-1].slice(i,i+K+1);
      const av=[debut], ar=[debutAr];
      const sections=loin?[[.110,.29,-.23,.037,.020]]:[
        [.065,.59,-.41,.039,.013],[.080,.45,-.37,.036,.018],
        [.100,.34,-.30,.035,.021],[.122,.27,-.21,.035,.022],
        [.144,.21,-.12,.038,.019],[.161,.175,-.05,.041,.013]
      ];
      for(const [r,w,phase,zf,zb] of sections) {
        const a=[],b=[];
        for(let k=0;k<=K;k++) {
          const u=k/K, az=-Math.PI/2+s*TAU/5+phase+w*u;
          const torsion=.010*(.5-u), cambrure=.003*Math.sin(Math.PI*u);
          a.push(m.v(pt(r,az,zf+torsion+cambrure)));
          b.push(m.v(pt(r,az,zb+torsion*.65-cambrure*.25)));
        }
        av.push(a);ar.push(b);
      }
      av.push(fin);ar.push(finAr);
      for(let j=0;j<av.length-1;j++) {
        for(let k=0;k<K;k++) {
          m.q(av[j][k],av[j+1][k],av[j+1][k+1],av[j][k+1]);
          m.q(ar[j][k],ar[j+1][k],ar[j+1][k+1],ar[j][k+1],true);
        }
        m.q(av[j][0],ar[j][0],ar[j+1][0],av[j+1][0]);
        m.q(av[j][K],ar[j][K],ar[j+1][K],av[j+1][K],true);
      }
    }
    m.finir(metal);
    // Écrou central hexagonal, chanfreins périphériques usinés au LOD 0.
    const e=mesh(), hex=loin?[[.024,.066],[.024,.087]]:[[.022,.066],[.026,.070],[.026,.083],[.023,.087]];
    const rangs=hex.map(([r,z])=>Array.from({length:6},(_,i)=>e.v(pt(r,TAU*i/6+Math.PI/6,z))));
    for(let j=0;j<rangs.length-1;j++) for(let i=0;i<6;i++) {
      const k=(i+1)%6; e.q(rangs[j][i],rangs[j][k],rangs[j+1][k],rangs[j+1][i]);
    }
    const bas=rangs[0],haut=rangs[rangs.length-1];
    for(let i=1;i<5;i++){e.t(bas[0],bas[i+1],bas[i]);e.t(haut[0],haut[i],haut[i+1]);}
    e.finir(ecrou,.86);
    return [metal,ecrou];
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.45,souplesse:0,rayon:.20,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
