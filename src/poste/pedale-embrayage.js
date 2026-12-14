(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'pedale-embrayage', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 253;
    let h=2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Anneaux CCW vus depuis l'extrémité positive de l'axe ; capots plans,
  // normales des flancs pondérées par angle, y compris les chanfreins.
  function anneaux(p,rings,facettes=false) {
    const n=rings[0].length, m=rings.length, v=rings.flat(), f=[];
    for(let k=0;k<m-1;k++) for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      f.push([a,b,c],[a,c,d]);
    }
    const sides=f.length;
    for(let i=1;i<n-1;i++) f.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);
    const normals=v.map(()=>[0,0,0]);
    const fn=f.map(t=>unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]))));
    for(let j=0;j<sides;j++) for(let k=0;k<3;k++) {
      const t=f[j], a=t[k], u=sub(v[t[(k+1)%3]],v[a]), w=sub(v[t[(k+2)%3]],v[a]);
      normals[a]=add(normals[a],mul(fn[j],Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
    }
    const smooth=normals.map(unit);
    for(let j=0;j<f.length;j++) {
      const t=f[j], a=fn[j];
      p.tri.push([...t.map(i=>v[i]),...t.map(i=>facettes||j>=sides||dot(smooth[i],a)<.08?a:smooth[i])]);
    }
  }
  function tube(p,path,r,sides,phase=0,flat=false) {
    const rings=path.map((c,i)=>{
      const w=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      // z reste orthogonal aux tangentes du ressort, presque dans le plan xy.
      const u=unit(cross(Math.abs(w[2])<.94?[0,0,1]:[0,1,0],w)), v=cross(w,u);
      return Array.from({length:sides},(_,j)=>{
        const a=phase+TAU*j/sides, rr=Array.isArray(r)?r[i]:r;
        return add(c,add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));
      });
    });
    anneaux(p,rings,flat);
  }
  function cyl(p,a,b,r,n,phase=0,flat=false) {tube(p,[a,b],r,n,phase,flat);}
  // Prisme dans le plan yz, bords arrondis en huit segments.
  function contour(h,bas,haut,coin,yc,zc) {
    return [[-h/2,-bas+coin],[-h/2+coin,-bas],[h/2-coin,-haut],[h/2,-haut+coin],
      [h/2,haut-coin],[h/2-coin,haut],[-h/2+coin,bas],[-h/2,bas-coin]].map(([y,z])=>[y+yc,z+zc]);
  }
  function plaque(p,shape,xs,scales,cy,cz,flat=false) {
    anneaux(p,xs.map((x,k)=>shape.map(([y,z])=>[x,cy+(y-cy)*scales[k],cz+(z-cz)*scales[k]])),flat);
  }
  function boite(p,x0,x1,y0,y1,z0,z1) {
    anneaux(p,[x0,x1].map(x=>[[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]]),true);
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.14,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, r=rng(seed(o.graine));
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      // Patin de 90 x 70 mm (hauteur y, largeur z), face vers le conducteur (-x).
      const patin=piece('patin',1.125,[.19,.20,.205]);
      const shape=contour(.09,.029,.035,.004,.067,0);
      plaque(patin,shape,loin?[-.004,.003]:[-.004,-.003,.002,.003],loin?[1,1]:[.97,1,1,.97],.067,0);
      const poli=piece('usure-polie',1.25,[.255,.270,.277]);
      const decal=(r()-.5)*.003;
      const largeurUsure=.94+.025*r();
      const wear=Array.from({length:loin?8:24},(_,i)=>{
        const a=TAU*i/(loin?8:24),y=Math.cos(a),z=Math.sin(a),k=largeurUsure;
        return [.066+.035*Math.sign(y)*Math.pow(Math.abs(y),.62),decal+(.024+.003*y)*Math.sign(z)*Math.pow(Math.abs(z),.62)*k];
      });
      plaque(poli,wear,[-.00407,-.00398],[.99,1],.066,decal);
      const bras=piece('bras',17,[.075,.080,.083]);
      // Bras embouti, le coude ramène l'effort vers le pivot haut.
      const path=[[.003,.047,0],[.019,.051,0],[.048,.080,0],[.075,.103,0]];
      anneaux(bras,path.map((c,i)=>{
        const w=unit(sub(path[Math.min(i+1,3)],path[Math.max(i-1,0)]));
        const u=[-w[1],w[0],0],v=[0,0,1];
        const section=loin?[[-.007,-.009],[.007,-.009],[.007,.009],[-.007,.009]]:[[-.007,-.007],[-.005,-.009],[.005,-.009],[.007,-.007],[.007,.007],[.005,.009],[-.005,.009],[-.007,.007]];
        return section.map(([a,b])=>add(c,add(mul(u,a),mul(v,b))));
      }));
      const support=piece('support',17,[.040,.044,.048]);
      const pied=contour(.009,.021,.021,.0015,.0045,0);
      plaque(support,pied,loin?[.069,.088]:[.069,.070,.087,.088],loin?[1,1]:[.9,1,1,.9],.0045,0);
      const platine=contour(.109,.015,.017,.003,.0635,0);
      plaque(support,platine,loin?[.080,.088]:[.080,.081,.087,.088],loin?[1,1]:[.97,1,1,.97],.0635,0);
      const axe=piece('axe',1.25,[.37,.39,.40]);
      cyl(axe,[.075,.103,-.021],[.075,.103,.021],.006,loin?6:20);
      const ancrage=piece('ancrages',1.125,[.15,.16,.17]);
      boite(ancrage,.006,.014,.025,.040,-.004,.004);
      boite(ancrage,.070,.080,.018,.036,-.005,.005);
      const ressort=piece('ressort-helicoidal',1.25,[.31,.33,.35]);
      const a=[.012,.030,0],b=[.072,.026,0],w=unit(sub(b,a)),u=[-w[1],w[0],0],v=[0,0,1];
      const turns=5, steps=loin?30:132, phase=r()*.4;
      const spiral=Array.from({length:steps+1},(_,i)=>{
        const t=i/steps,ang=phase+TAU*turns*t;
        return add(mix(a,b,t),add(mul(u,.0075*Math.cos(ang)),mul(v,.0075*Math.sin(ang))));
      });
      tube(ressort,spiral,.0015,loin?3:10);
      // Goupilles transversales aux deux extrémités, ressort captif.
      for(const q of [spiral[0],spiral[spiral.length-1]])
        cyl(axe,[q[0],q[1],-.006],[q[0],q[1],.006],.0023,loin?5:12);
      const contact=piece('contact',7.375,[.035,.037,.039]);
      cyl(contact,[.066,.083,.008],[.080,.083,.008],.005,loin?6:16);
      const filetage=piece('tige-reglable',1.125,[.22,.23,.24]);
      cyl(filetage,[.055,.083,.008],[.080,.083,.008],.0032,loin?6:16);
      const ecrou=piece('ecrou-hexagonal',1.25,[.36,.37,.38]);
      if(loin) cyl(ecrou,[.066,.083,.008],[.072,.083,.008],.0063,6,Math.PI/6,true);
      else tube(ecrou,[[.066,.083,.008],[.0668,.083,.008],[.0712,.083,.008],[.072,.083,.008]],[.0054,.0063,.0063,.0054],6,Math.PI/6,true);
      if(!loin) {
        // Relief du filet et rondelles, traces allongées à ras du patin.
        const filet=piece('filets',1.125,[.30,.31,.32]);
        const helice=Array.from({length:65},(_,i)=>{
          const t=i/64,ang=TAU*8*t;
          return [.055+.011*t,.083+.0032*Math.cos(ang),.008+.0032*Math.sin(ang)];
        });
        tube(filet,helice,.00032,5);
        const rond=piece('rondelles',1.125,[.26,.27,.28]);
        for(const z of [-.018,.018]) cyl(rond,[.075,.103,z-.001],[.075,.103,z+.001],.008,20);
        const rayures=piece('frottements',1.125,[.225,.237,.241]);
        for(let i=0;i<18;i++) {
          const y=.042+.046*r(),z=decal+(r()-.5)*.032,l=.003+.011*r(),e=.00012+.00015*r();
          const s=[[y-l/2,z],[y,z-e],[y+l/2,z],[y,z+e]];
          plaque(rayures,s,[-.004095,-.004065],[.5,1],y,z);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
