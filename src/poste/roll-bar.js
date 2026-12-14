(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Arceau transversal, cotes en mètres, assise de référence à y=.32.
  const TAU = 2 * Math.PI, R = .0125, DEMI = .25, COUDE = .095, HAUT = .6075;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,k) => a.map(v => v*k);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function rng(s) {
    return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  function face(p,a,b,c,na,nb,nc) {
    if(!na) na=nb=nc=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na,nb,nc]);
  }
  // Anneaux orientés selon leur tangente : le raccord du tube est continu.
  function bande(p,a,b,na,nb) {
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length;
      face(p,a[i],a[j],b[j],na&&na[i],na&&na[j],nb&&nb[j]);
      face(p,a[i],b[j],b[i],na&&na[i],nb&&nb[j],nb&&nb[i]);
    }
  }
  function bouchons(p,a,b) {
    for(let i=1;i<a.length-1;i++) {
      face(p,a[0],a[i+1],a[i]); face(p,b[0],b[i],b[i+1]);
    }
  }
  function tube(p,loin) {
    const n=loin?8:16, k=loin?2:9, h=HAUT-COUDE, z=DEMI-COUDE;
    const chemin=[[[0,.0055,-DEMI],[0,1,0]]];
    for(let i=0;i<=k;i++) {
      const a=i*Math.PI/(2*k);
      chemin.push([[0,h+COUDE*Math.sin(a),-z-COUDE*Math.cos(a)],[0,Math.cos(a),Math.sin(a)]]);
    }
    for(let i=0;i<=k;i++) {
      const a=i*Math.PI/(2*k);
      chemin.push([[0,h+COUDE*Math.cos(a),z+COUDE*Math.sin(a)],[0,-Math.sin(a),Math.cos(a)]]);
    }
    chemin.push([[0,.0055,DEMI],[0,-1,0]]);
    let premier, avant, normales;
    for(const [c,t] of chemin) {
      const v=cross(t,[1,0,0]), anneau=[], nn=[];
      for(let j=0;j<n;j++) {
        const a=j*TAU/n, d=add([Math.cos(a),0,0],mul(v,Math.sin(a)));
        nn.push(d); anneau.push(add(c,mul(d,R)));
      }
      if(avant) bande(p,avant,anneau,normales,nn); else premier=anneau;
      avant=anneau; normales=nn;
    }
    bouchons(p,premier,avant);
  }
  // Platines chanfreinées et têtes hexagonales : arêtes franches, pas de fausse rondeur.
  function extrusion(p,contour,profils,x,z,lisse) {
    let premier, avant, nn;
    for(const [y,s] of profils) {
      const a=contour.map(([u,v])=>[x+u*s,y,z+v*s]);
      const normales=lisse?contour.map(([u,v])=>unit([u,0,v])):null;
      if(avant) bande(p,avant,a,nn,normales); else premier=a;
      avant=a; nn=normales;
    }
    bouchons(p,premier,avant);
  }
  function cercle(n,r,phase=0) {
    return Array.from({length:n},(_,i)=>[r*Math.cos(phase-i*TAU/n),r*Math.sin(phase-i*TAU/n)]);
  }
  // Cordon annulaire TIG, relief régulier des bains successifs avec petites variations.
  function soudure(p,z,loin,tirage) {
    const n=loin?4:24, m=loin?3:6, anneaux=[], normales=[], phase=tirage()*TAU;
    for(let i=0;i<n;i++) {
      const a=i*TAU/n, d=[Math.cos(a),0,Math.sin(a)],
        pulsation=loin?0:.00023*Math.cos(11*a+phase)+.0001*(tirage()-.5),
        rayon=.0139+pulsation, section=.0030+pulsation*.25;
      const points=[], nn=[];
      for(let j=0;j<m;j++) {
        const b=j*TAU/m, normale=add(mul(d,Math.cos(b)),[0,Math.sin(b),0]);
        points.push(add([rayon*d[0],.0077,z+rayon*d[2]],mul(normale,section)));
        nn.push(normale);
      }
      anneaux.push(points); normales.push(nn);
    }
    // La tangente du grand cercle est opposée à celle d'un anneau d'extrusion.
    for(let i=0;i<n;i++) {
      const k=(i+1)%n;
      bande(p,anneaux[i],anneaux[k],normales[i],normales[k]);
    }
  }
  B.poste['roll-bar']={
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.30,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, hasard=rng(seed(o.graine));
      const pieces=[];
      function piece(nom,mat,couleur) {
        const p={nom:'poste-roll-bar-'+nom,tri:[],mat,couleur,groupe:'roll-bar'};
        pieces.push(p); return p;
      }
      tube(piece('tube-inox',1.25,[.63,.65,.66]),loin);
      const platine=piece('platines',1.125,[.44,.46,.47]);
      const soud=piece('cordons-tig',1.125,[.46,.37,.27]);
      const boulons=piece('boulons',1.25,[.54,.56,.58]);
      const rondelles=loin?null:piece('rondelles',1.125,[.32,.34,.35]);
      const teinte=loin?null:piece('zone-chauffee',1.125,[.56,.52,.45]);
      const X=.041,Z=.037,c=.006;
      const contour=loin?[[X,-Z],[-X,-Z],[-X,Z],[X,Z]]:
        [[X,-Z+c],[X,Z-c],[X-c,Z],[-X+c,Z],[-X,Z-c],[-X,-Z+c],[-X+c,-Z],[X-c,-Z]].reverse();
      for(const z of [-DEMI,DEMI]) {
        extrusion(platine,contour,loin?[[0,1],[.006,1]]:[[0,.96],[.001,1],[.005,1],[.006,.95]],0,z,false);
        if(teinte) extrusion(teinte,cercle(16,.01268),[[.008,1],[.013,.981]],0,z,true);
        soudure(soud,z,loin,hasard);
        for(const x of [-.027,.027]) for(const dz of [-.022,.022]) {
          if(loin&&Math.sign(x)!==Math.sign(dz)) continue;
          if(rondelles) extrusion(rondelles,cercle(10,.0057),[[.006,1],[.0073,1]],x,z+dz,true);
          const phase=hasard()*TAU;
          extrusion(boulons,cercle(6,.0048,phase),loin?[[.006,1],[.012,1]]:
            [[.0073,.96],[.008,1],[.0118,1],[.0126,.81]],x,z+dz,false);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
