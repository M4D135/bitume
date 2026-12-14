(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'canal-diffuseur';
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v/Math.hypot(...a));
  const smooth = t => t*t*(3-2*t);
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h = Math.imul(h^g.charCodeAt(i),16777619);
    return h >>> 0;
  }
  function piece(suffix,couleur) {
    return {nom:'poste-'+NOM+'-'+suffix,tri:[],mat:7.125,couleur,groupe:NOM};
  }
  // Groupes de lissage distincts aux lèvres et aux chants de stratifié.
  // Les deux peaux d'une même paroi sont raccordées : volume fermé, conduit ouvert.
  function mesh(p, points, faces) {
    const sums = new Map(), norms = [];
    for (const [a,b,c,g] of faces) {
      const ids=[a,b,c], n=unit(cross(sub(points[b],points[a]),sub(points[c],points[a])));
      norms.push(n);
      for(let j=0;j<3;j++) {
        const i=ids[j], u=sub(points[ids[(j+1)%3]],points[i]), v=sub(points[ids[(j+2)%3]],points[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        const key=g+':'+i, s=sums.get(key)||[0,0,0];
        for(let k=0;k<3;k++) s[k]+=n[k]*w;
        sums.set(key,s);
      }
    }
    faces.forEach(([a,b,c,g],i) => {
      const ids=[a,b,c], n=norms[i];
      const ns=ids.map(j=>{ const v=unit(sums.get(g+':'+j)); return dot(n,v)>1e-8?v:n.slice(); });
      p.tri.push([points[a],points[b],points[c],...ns]);
    });
  }
  function quad(f,a,b,c,d,g) { f.push([a,b,c,g],[a,c,d,g]); }
  // Profil en U renversé, rayon de congé constant sur chaque section.
  function profil(x,bas,h,w,r,k,plat) {
    const a=[[x,bas,-w]];
    for(let i=0;i<=k;i++) {
      const t=i*Math.PI/(2*k);
      a.push([x,h-r+r*Math.sin(t),-w+r-r*Math.cos(t)]);
    }
    for(let i=1;i<=plat;i++) a.push([x,h,(w-r)*(2*i/(plat+1)-1)]);
    for(let i=k;i>=0;i--) {
      const t=i*Math.PI/(2*k);
      a.push([x,h-r+r*Math.sin(t),w-r+r*Math.cos(t)]);
    }
    a.push([x,bas,w]);
    return a;
  }
  function canal(p,loin,variation) {
    const stations=loin?[0,.075,.36,.72,.95,1]:[0,.015,.04,.075,.12,.19,.27,.36,.46,.56,.66,.76,.85,.92,.96,.985,1];
    const k=loin?2:8, plat=loin?0:3, n=2*(k+1)+plat+2;
    const v=[], f=[];
    for(const t of stations) {
      const x=.15-.30*t, s=smooth(t), q=Math.sin(Math.PI*t);
      const w=.125+.070*(.30*t+.70*s)+variation*.0015*q;
      const h=.105+.105*(.70*t+.30*s);
      const r=.024+.018*s;
      const bas=.008+.021*s;
      // Lèvres épaissies aux deux ouvertures, peau de 4.5 mm au milieu.
      const th=.0045+.006*Math.exp(-t*t/.0016)+.004*Math.exp(-(1-t)*(1-t)/.0016);
      // Chanfrein périphérique : dégage le flux, évite l'arête vive du moulage.
      const bord=t===0||t===1?.0018:0;
      v.push(...profil(x,bas,h+bord,w+bord,r+bord,k,plat),
        ...profil(x,bas,h+th-bord,w+th-bord,r+th-bord,k,plat));
    }
    for(let i=0;i<stations.length-1;i++) {
      const a=i*2*n,b=a+2*n;
      for(let j=0;j<n-1;j++) {
        quad(f,a+j,a+j+1,b+j+1,b+j,'interieur');
        quad(f,a+n+j,b+n+j,b+n+j+1,a+n+j+1,'exterieur');
      }
      quad(f,a,b,b+n,a+n,'chant-gauche');
      quad(f,a+n-1,a+2*n-1,b+2*n-1,b+n-1,'chant-droit');
    }
    const fin=(stations.length-1)*2*n;
    for(let j=0;j<n-1;j++) {
      quad(f,j,n+j,n+j+1,j+1,'entree');
      quad(f,fin+j,fin+j+1,fin+n+j+1,fin+n+j,'sortie');
    }
    mesh(p,v,f);
  }
  // Lame avant : section octogonale chanfreinée, nez arrondi en plan.
  // L'épaisseur maximale de 50 mm est maintenue aux deux LOD.
  function splitter(p,loin) {
    const sections=loin?[[.149,.128,.020],[.126,.131,.05],[.068,.144,.024]]:
      [[.149,.128,.020],[.148,.128,.025],[.142,.129,.039],[.134,.130,.047],[.126,.131,.05],[.112,.134,.047],[.094,.138,.039],[.068,.144,.024]];
    const v=[],f=[];
    for(const [x,w,h] of sections) {
      const b=.004;
      v.push([x,0,-w+b],[x,b,-w],[x,h-b,-w],[x,h,-w+b],
        [x,h,w-b],[x,h-b,w],[x,b,w],[x,0,w-b]);
    }
    for(let i=0;i<sections.length-1;i++) for(let j=0;j<8;j++) {
      const a=i*8,b=a+8,k=(j+1)%8;
      quad(f,a+j,b+j,b+k,a+k,'lame-'+j);
    }
    const last=(sections.length-1)*8;
    for(let j=1;j<7;j++) { f.push([0,j,j+1,'nez'],[last,last+j+1,last+j,'fin']); }
    mesh(p,v,f);
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:.44,souplesse:0,rayon:.27,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      let h=seed(o.graine); h=Math.imul(h^(h>>>16),0x7feb352d); h=Math.imul(h^(h>>>15),0x846ca68b);
      const variation=((h^(h>>>16))>>>0)/4294967295-.5;
      const coque=piece('canal',[.031+variation*.003,.035+variation*.003,.040+variation*.003]);
      const lame=piece('splitter',[.037,.040,.044]);
      canal(coque,loin,variation); splitter(lame,loin);
      return [coque,lame];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
