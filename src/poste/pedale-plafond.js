(function(B){'use strict';
  B.poste=B.poste||{};
  // Pédalier suspendu : x avant, y haut, z droite. Le sol de référence
  // touche le bas du patin ; la fixation au tablier est à 0,30 m.
  const TAU=2*Math.PI, ANG=.16, C=Math.cos(ANG), S=Math.sin(ANG);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
  const face=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  const plat=(p,a,b,c)=>{const n=face(a,b,c);p.tri.push([a,b,c,n,n,n]);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function melange(g){g=Math.imul(g^(g>>>16),0x7feb352d);g=Math.imul(g^(g>>>15),0x846ca68b);return ((g^(g>>>16))>>>0)/4294967296;}
  // Anneaux CCW vus depuis l'extrémité positive. Les couvercles ont
  // une normale indépendante : pas d'arrondi artificiel du métal usiné.
  function loft(p,rings,lisse,normales){
    const k=rings.length,n=rings[0].length,pts=rings.flat(),sides=[];
    for(let i=0;i<k-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
      sides.push([a,b,c],[a,c,d]);
    }
    let ns=normales&&normales.flat();
    if(lisse&&!ns){
      ns=pts.map(()=>[0,0,0]);
      for(const f of sides){const normal=face(...f.map(i=>pts[i]));
        for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);
          ns[i]=add(ns[i],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
      ns=ns.map(unit);
    }
    for(const f of sides){const [a,b,c]=f.map(i=>pts[i]);if(lisse)p.tri.push([a,b,c,...f.map(i=>ns[i])]);else plat(p,a,b,c);}
    const r=rings[0],t=rings[k-1];
    for(let j=1;j<n-1;j++){plat(p,r[0],r[j+1],r[j]);plat(p,t[0],t[j],t[j+1]);}
  }
  function prisme(p,xy,z0,z1){loft(p,[z0,z1].map(z=>xy.map(([x,y])=>[x,y,z])),false);}
  function biseau(p,xy,z,ep){
    const interieur=xy.map((a,i)=>{
      const b=xy[(i+xy.length-1)%xy.length],c=xy[(i+1)%xy.length];
      const norm=(u,v)=>{const x=v[0]-u[0],y=v[1]-u[1],l=Math.hypot(x,y);return [-y/l,x/l];};
      const u=norm(b,a),v=norm(a,c),d=ep/(1+dot(u,v));
      return add(a,mul(add(u,v),d));
    });
    loft(p,[[-z,interieur],[-z+ep,xy],[z-ep,xy],[z,interieur]].map(([h,q])=>q.map(([x,y])=>[x,y,h])),true);
  }
  function boite(p,x0,x1,y0,y1,z0,z1){prisme(p,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z0,z1);}
  function tube(p,path,r,n){
    const rings=[],normals=[];let u;
    for(let i=0;i<path.length;i++){
      const w=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]));
      if(!u)u=unit(cross(Math.abs(w[2])<.9?[0,0,1]:[0,1,0],w));
      else u=unit(sub(u,mul(w,dot(w,u))));
      const v=cross(w,u),ns=[];
      for(let j=0;j<n;j++){const a=TAU*j/n;ns.push(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))));}
      normals.push(ns);rings.push(ns.map(q=>add(path[i],mul(q,r))));
    }
    loft(p,rings,true,normals);
  }
  function patin(x,y,z){return [-.05+x*C+y*S,.05*C+.002*S-x*S+y*C,z];}
  function oct(h,w,c){return [[h-c,-w],[h,-w+c],[h,w-c],[h-c,w],[-h+c,w],[-h,w-c],[-h,-w+c],[-h+c,-w]];}
  function cadre(h,w){return [[h,-w],[h,w],[-h,w],[-h,-w]];}
  function plaque(p,profils,loin=false){
    loft(p,profils.map(([x,h,w,c])=>(loin?cadre(h,w):oct(h,w,c)).map(([y,z])=>patin(x,y,z))),!loin);
  }
  function ressort(p,loin,phase){
    const a=[.044,.286,-.027],b=[.0125,.221,-.027],w=unit(sub(b,a));
    const u=unit(cross(w,[0,0,1])),v=cross(w,u),path=[];
    const n=loin?5:29,tours=loin?1:4;
    for(let i=0;i<=n;i++){
      const t=i/n,angle=phase+TAU*tours*t;
      const r=.0105*Math.min(1,i/(loin?1:2),(n-i)/(loin?1:2));
      path.push(add(lerp(a,b,t),add(mul(u,r*Math.cos(angle)),mul(v,r*Math.sin(angle)))));
    }
    tube(p,path,loin?.0024:.0018,loin?3:4);
  }
  B.poste['pedale-plafond']={
    placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.15,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-pedale-plafond-'+nom,tri:[],mat,couleur,groupe:'pedale-plafond'};pieces.push(p);return p;};
      const ton=.022+.004*melange(g),phase=TAU*melange(g^0x9e3779b9);
      const support=piece('fixation',17,[.092,.099,.103]);
      boite(support,-.004,.054,.290,.300,-.032,.032);
      const bras=piece('bras',1.125,[.235,.252,.263]);
      const gomme=piece('patin',7.25,[ton,ton*.96,ton*.9]);
      const tige=piece('tige-chromee',1.25,[.66,.68,.70]);
      const r=piece('ressort-tare',1.125,[.31,.327,.35]);
      if(loin){
        plaque(gomme,[[-.010,.05,.04,0],[.002,.05,.04,0]],true);
        prisme(bras,[[-.050,.075],[-.016,.057],[.024,.298]],-.008,.008);
        tube(tige,[[.008,.211,0],[.108,.238,0]],.0048,3);
        tube(bras,[[.0125,.221,-.031],[.0125,.221,-.004]],.0036,3);
        ressort(r,true,phase);
        return pieces;
      }
      const dos=piece('semelle-alu',1.125,[.30,.322,.337]);
      plaque(dos,[[-.003,.0485,.0385,.004],[.002,.05,.04,.004],[.005,.047,.037,.004]]);
      plaque(gomme,[[-.010,.044,.034,.004],[-.008,.047,.037,.004],[-.004,.047,.037,.004],[-.003,.045,.035,.004]]);
      const relief=piece('reliefs-antiderapants',7.25,[ton*1.60,ton*1.53,ton*1.44]);
      for(let i=0;i<5;i++){
        const y=-.032+i*.016,w=.0315-.0012*Math.abs(i-2),h=.003;
        loft(relief,[-.013,-.0095].map(x=>[[y+h,-w],[y+h,w],[y-h,w],[y-h,-w]].map(([v,z])=>patin(x,v,z))),false);
      }
      biseau(bras,[[-.037,.061],[-.020,.060],[.033,.274],[.008,.280],[-.042,.080]],.008,.0012);
      const oreille=[[.002,.290],[.002,.264],[.017,.250],[.037,.260],[.048,.290]];
      for(const z of [-.025,.025])prisme(support,oreille,z-.003,z+.003);
      const axe=piece('axe-pivot',1.25,[.44,.46,.48]);
      tube(axe,[[.022,.268,-.035],[.022,.268,.035]],.006,8);
      const rondelle=piece('rondelles',1.125,[.19,.20,.21]);
      for(const z of [-.030,.030])tube(rondelle,[[.022,.268,z-.0015],[.022,.268,z+.0015]],.009,5);
      tube(tige,[[.008,.211,0],[.108,.238,0]],.0048,8);
      const embout=piece('embout-poussoir',17,[.15,.16,.17]);
      tube(embout,[[.082,.231,0],[.111,.239,0]],.008,6);
      tube(axe,[[.0125,.221,-.032],[.0125,.221,-.005]],.0036,4);
      ressort(r,false,phase);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
