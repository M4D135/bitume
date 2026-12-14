(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  function graine(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return 46;
    let h = 2166136261;
    for (let i=0;i<v.length;i++) h = Math.imul(h^v.charCodeAt(i),16777619);
    return h >>> 0;
  }
  // Normales latérales pondérées par angle, discontinuité contrôlée aux coupes.
  function surface(piece,p,f,normales) {
    const n = p.map(() => [0,0,0]);
    if (!normales) for (const t of f) {
      const a = unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for (let j=0;j<3;j++) {
        const i=t[j], u=sub(p[t[(j+1)%3]],p[i]), v=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(a,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const ns = normales || n.map(unit);
    for (const [a,b,c] of f) piece.tri.push([p[a],p[b],p[c],ns[a],ns[b],ns[c]]);
  }
  function anneaux(piece,rings,bas,haut) {
    const n=rings[0].length, m=rings.length, p=rings.flat(), f=[];
    for (let k=0;k<m-1;k++) for (let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n;
      f.push([a,a+n,b+n],[a,b+n,b]);
    }
    surface(piece,p,f);
    // Les coupes utilisent les mêmes positions mais une normale plane.
    for (let i=1;i<n-1;i++) {
      piece.tri.push([rings[0][0],rings[0][i],rings[0][i+1],bas,bas,bas]);
      const r=rings[m-1];
      piece.tri.push([r[0],r[i+1],r[i],haut,haut,haut]);
    }
  }
  function profil(piece,n,sections,phase,plis) {
    const rings=sections.map(([y,rx,rz,x],k)=>Array.from({length:n},(_,i)=>{
      const a=phase+TAU*i/n;
      const r=plis && k>0 && k<sections.length-1 ? 1+plis*Math.cos(4*a+.57*k)+.35*plis*Math.sin(3*a-.7*k) : 1;
      const dy=plis && k>0 && k<sections.length-1 ? .0018*Math.sin(3*a+.9*k) : 0;
      return [x+rx*r*Math.cos(a),y+dy,rz*r*Math.sin(a)];
    }));
    anneaux(piece,rings,[0,-1,0],[0,1,0]);
  }
  function boule(piece,n,m,x) {
    const cy=.127, r=.023, p=[[x,cy-r,0]], f=[];
    for (let k=1;k<=m;k++) {
      const t=Math.PI*k/(m+1);
      for (let i=0;i<n;i++) {
        const a=TAU*i/n;
        p.push([x+r*Math.sin(t)*Math.cos(a),cy-r*Math.cos(t),r*Math.sin(t)*Math.sin(a)]);
      }
    }
    const h=p.length; p.push([x,.15,0]);
    for (let i=0;i<n;i++) {
      const j=(i+1)%n;
      f.push([0,1+i,1+j],[h,1+(m-1)*n+j,1+(m-1)*n+i]);
      for (let k=0;k<m-1;k++) {
        const a=1+k*n+i,b=1+k*n+j;
        f.push([a,a+n,b+n],[a,b+n,b]);
      }
    }
    surface(piece,p,f,p.map(v=>unit(sub(v,[x,cy,0]))));
  }
  // Fil traversant l'axe suivant z, replié à l'extérieur en épingle.
  function goupille(piece,n,points,r) {
    const axes=points.map((p,i)=>unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)])));
    const rings=points.map((p,k)=>{
      const u=[1,0,0],v=cross(u,axes[k]);
      return Array.from({length:n},(_,i)=>{
        const a=TAU*i/n;
        return add(p,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));
      });
    });
    anneaux(piece,rings,mul(axes[0],-1),axes[axes.length-1]);
  }
  B.poste['levier-vitesse'] = {
    placement: { recul:[0,0], pas:.12, souplesse:0, rayon:.047, raccord:0 },
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, h=graine(o.graine);
      const t=(Math.imul(h^0x9e3779b9,0x85ebca6b)>>>0)/4294967296;
      const phase=t*.38, x=.008+(t-.5)*.002;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-levier-vitesse-'+nom,tri:[],mat,couleur,groupe:'levier-vitesse'};
        pieces.push(p); return p;
      };
      if (!loin) profil(piece('embase',7.375,[.018,.019,.021]),12,[[0,.044,.036,0],[.005,.041,.033,0]],0,0);
      const cuir=piece('soufflet',28,[.018,.016,.015]);
      profil(cuir,loin?5:14,loin?[[0,.044,.036,0],[.025,.036,.030,0],[.049,.009,.008,x*.25]]:
        [[.004,.039,.031,0],[.009,.037,.031,0],[.014,.031,.026,.001],[.020,.035,.028,.001],[.026,.024,.020,.002],[.032,.026,.022,.002],[.039,.014,.012,.002],[.049,.009,.008,x*.25]],phase,loin?0:.105);
      const alu=piece('tige-alu',1.125,[.62,.65,.67]);
      profil(alu,loin?4:12,loin?[[.046,.007,.007,x*.25],[.113,.006,.006,x]]:
        [[.046,.007,.007,x*.25],[.052,.006,.006,x*.32],[.113,.006,.006,x]],0,0);
      boule(piece('boule-bakelite',17,[.28+.035*t,.016,.010]),loin?5:14,loin?3:7,x);
      const acier=piece('goupille',1.25,[.58,.60,.63]);
      const px=x*.52;
      const points=(loin?[[.073,-.010],[.073,.018]]:
        [[.073,-.010],[.073,.011],[.075,.016],[.079,.019],[.083,.016],[.084,.011],[.079,.007]])
        .map(([y,z])=>[px,y,z]);
      goupille(acier,loin?3:5,points,loin?.0019:.00135);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
