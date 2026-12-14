(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'feu-pluie-a';
  const TAU = Math.PI * 2;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };

  // Sommets soudés dans chaque groupe de lissage ; les lèvres d'appui
  // restent nettes. Toutes les primitives sont des volumes fermés.
  function emettre(piece, p, f) {
    const n = new Map();
    const cle = (i, g) => i + ':' + g;
    for (const [a,b,c,g] of f) {
      const ids = [a,b,c], normal = unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      for (let j=0;j<3;j++) {
        const i=ids[j], u=sub(p[ids[(j+1)%3]],p[i]), v=sub(p[ids[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)), k=cle(i,g);
        const s=n.get(k)||[0,0,0];
        for (let h=0;h<3;h++) s[h]+=normal[h]*angle;
        n.set(k,s);
      }
    }
    for (const [k,v] of n) n.set(k,unit(v));
    for (const [a,b,c,g] of f) piece.tri.push([p[a],p[b],p[c],n.get(cle(a,g)),n.get(cle(b,g)),n.get(cle(c,g))]);
  }
  // Anneaux dans le plan yz, orientés vers +x. x négatif = arrière.
  function anneau(x, cy, cz, hy, hz, r, segments) {
    const p=[];
    for (let k=0;k<4;k++) {
      const sy=k<2 ? (k===0?1:-1) : (k===2?-1:1);
      const sz=k<2?1:-1;
      for (let j=0;j<=segments;j++) {
        const a=(k+j/segments)*Math.PI/2;
        p.push([x,cy+sy*(hy-r)+r*Math.cos(a),cz+sz*(hz-r)+r*Math.sin(a)]);
      }
    }
    return p;
  }
  function boitier(piece, cy, cz, profils, segments) {
    const p=profils.flatMap(q=>anneau(q[0],cy,cz,q[1],q[2],q[3],segments)), f=[];
    const n=4*(segments+1), last=p.length-n;
    for(let i=0;i<last;i+=n) for(let j=0;j<n;j++) {
      const k=(j+1)%n;
      f.push([i+j,i+k,i+n+k,0],[i+j,i+n+k,i+n+j,0]);
    }
    for(let j=1;j<n-1;j++) f.push([0,j+1,j,1],[last,last+j,last+j+1,2]);
    emettre(piece,p,f);
  }
  function bloc(piece,x0,x1,y0,y1,z0,z1) {
    const p=[[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],
      [x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]], f=[];
    const faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
    faces.forEach(([a,b,c,d],g)=>f.push([a,b,c,g],[a,c,d,g]));
    emettre(piece,p,f);
  }
  function rivet(piece,x0,x1,y,z,r,n,vertical) {
    const p=[],f=[];
    for(const x of [x0,x1]) for(let i=0;i<n;i++) {
      const a=i*TAU/n; p.push([x,y+r*Math.cos(a),z+r*Math.sin(a)]);
    }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n; f.push([i,j,n+j,0],[i,n+j,n+i,0]);
    }
    for(let i=1;i<n-1;i++) f.push([0,i+1,i,1],[n,n+i,n+i+1,2]);
    emettre(piece,vertical?p.map(a=>[-a[1],a[0],a[2]]):p,f);
  }
  // Équerre pliée monobloc : la semelle et le montant partagent le pli.
  function equerre(piece) {
    const profil=[[.010,0],[.043,0],[.043,.004],[.019,.004],[.019,.037],[.014,.037],[.014,.004],[.010,.004]];
    const p=[-.026,.026].flatMap(z=>profil.map(([x,y])=>[x,y,z])),f=[];
    for(let i=0;i<8;i++){const j=(i+1)%8; f.push([i,j,j+8,i],[i,j+8,i+8,i]);}
    for(const [a,b,c] of [[0,1,2],[0,2,3],[0,3,6],[0,6,7],[6,3,4],[6,4,5]])
      f.push([a,c,b,8],[a+8,b+8,c+8,9]);
    emettre(piece,p,f);
  }
  // Polycarbonate rouge : surface bombée et stries longitudinales moulées
  // directement dans la géométrie, sans texture ni fausse transparence.
  function lentille(piece,loin) {
    const cy=.045, hy=.024, hz=.049, r=.0045;
    const lignes=loin?[-1,0,1]:[-1,-.93,-.78,-.36,0,.36,.78,.93,1];
    const colonnes=loin?12:48, rainures=loin?3:12;
    const p=[],f=[], m=colonnes+1;
    for(const t of lignes) for(let j=0;j<=colonnes;j++) {
      const u=2*j/colonnes-1, y=hy*t;
      const coin=Math.max(0,Math.abs(y)-hy+r);
      const z=u*(hz-r+Math.sqrt(Math.max(0,r*r-coin*coin)));
      const bord=Math.max(0,Math.min(1,(1-Math.abs(t))*8,(1-Math.abs(u))*9));
      const strie=.5+.5*Math.cos(TAU*rainures*j/colonnes);
      const bombe=.00125*(1-u*u)+.0012*(1-t*t);
      const bande=loin?0:.00048*bord*Math.cos(3*Math.PI*t);
      p.push([-.0175-bombe-.00145*bord*strie-bande,cy+y,z]);
    }
    const nr=lignes.length;
    for(let i=0;i<nr-1;i++) for(let j=0;j<colonnes;j++) {
      const a=i*m+j,b=a+1,c=a+m,d=c+1;
      f.push([a,b,d,0],[a,d,c,0]);
    }
    // Périmètre CCW dans yz, puis tranche et dos plat. Pas de face ouverte.
    const bord=[];
    for(let i=0;i<nr;i++) bord.push(i*m);
    for(let j=1;j<=colonnes;j++) bord.push((nr-1)*m+j);
    for(let i=nr-2;i>=0;i--) bord.push(i*m+colonnes);
    for(let j=colonnes-1;j>0;j--) bord.push(j);
    const debut=p.length,n=bord.length;
    for(const i of bord) { const a=p[i]; p.push([-.011,cy+(a[1]-cy)*.99,a[2]*.99]); }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n; f.push([bord[i],bord[j],debut+j,1],[bord[i],debut+j,debut+i,1]);
    }
    const centre=p.length; p.push([-.011,cy,0]);
    for(let i=0;i<n;i++) f.push([centre,debut+i,debut+(i+1)%n,2]);
    emettre(piece,p,f);
  }
  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.14, souplesse:0, rayon:.069, raccord:0 },
    creer(options) {
      const loin=options?.niveau===1, pieces=[];
      const piece=(nom,mat,couleur)=>{ const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM}; pieces.push(p); return p; };
      const corps=piece('boitier',7.375,[.018,.019,.021]);
      boitier(corps,.045,0,[[-.010,.030,.052,.004],[-.006,.033,.055,.006],[.016,.032,.054,.006],[.019,.029,.051,.004]],loin?1:3);
      const joint=piece('joint',7.25,[.009,.008,.009]);
      boitier(joint,.045,0,[[-.014,.026,.051,.005],[-.008,.026,.051,.005]],loin?1:3);
      lentille(piece('lentille-striee',16,[.42,.012,.008]),loin);
      const support=piece('support',17,[.024,.025,.027]);
      equerre(support);
      if(!loin) {
        const vis=piece('vis',1.125,[.17,.16,.15]);
        const fente=piece('fentes',7,[.013,.014,.015]);
        for(const z of [-.0525,.0525]) {
          rivet(vis,-.012,-.008,.045,z,.00165,12);
          bloc(fente,-.0122,-.0119,.0448,.0452,z-.00125,z+.00125);
          rivet(vis,.0038,.006,-.034,z*.33,.003,6,true);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
